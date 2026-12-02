import prisma from '@/lib/prisma';
import { hashQrToken } from '@/lib/qr-security';
import { deductCredit, getCreditState } from '@/lib/credits';
import { dayBoundsInZone } from '@/lib/timezone';

export const DEDUP_WINDOW_SECONDS = parseInt(process.env.CHECKIN_DEDUP_SECONDS || '60', 10);
const CHECKIN_TIMEZONE = process.env.CHECKIN_TIMEZONE || 'Africa/Maputo';

export const REJECT_REASONS = {
  UNKNOWN_CREDENTIAL: 'UNKNOWN_CREDENTIAL',
  INVALID_CREDENTIAL: 'INVALID_CREDENTIAL',
  REVOKED_CREDENTIAL: 'REVOKED_CREDENTIAL',
  EXPIRED_CREDENTIAL: 'EXPIRED_CREDENTIAL',
  ALREADY_USED: 'ALREADY_USED',
  MEMBER_NOT_FOUND: 'MEMBER_NOT_FOUND',
  MEMBER_INACTIVE: 'MEMBER_INACTIVE',
  MEMBER_SUSPENDED: 'MEMBER_SUSPENDED',
  SUBSCRIPTION_EXPIRED: 'SUBSCRIPTION_EXPIRED',
  DUPLICATE: 'DUPLICATE',
  IDEMPOTENCY_CONFLICT: 'IDEMPOTENCY_CONFLICT',
  NO_CREDITS: 'NO_CREDITS',
};

function creditsPayload(state) {
  if (!state) return null;
  return {
    balance: state.balance,
    validUntil: state.validUntil,
  };
}

export function rejected(reason, message, member = null, credits = null) {
  return {
    result: 'rejected',
    reason,
    message,
    member: member
      ? {
          id: member.id,
          name: member.name,
          photo: member.photo || null,
          plan: member.plan ? { name: member.plan.name } : null,
          expirationDate: member.expirationDate || null,
          status: member.status,
        }
      : null,
    checkin: null,
    credits: creditsPayload(credits),
  };
}

function accepted(member, checkin, credits = null) {
  return {
    result: 'accepted',
    reason: null,
    message: `Bem-vindo, ${member.name}!`,
    member: {
      id: member.id,
      name: member.name,
      photo: member.photo || null,
      plan: member.plan ? { name: member.plan.name } : null,
      expirationDate: member.expirationDate || null,
      status: member.status,
    },
    checkin: {
      id: checkin.id,
      checkinDatetime: checkin.checkinDatetime,
      creditBalanceAfter: checkin.creditBalanceAfter ?? credits?.balance ?? null,
    },
    credits: creditsPayload(credits),
  };
}

async function ensureActiveMember(tx, member, now) {
  if (member.status === 'SUSPENDED') {
    return { reject: rejected(REJECT_REASONS.MEMBER_SUSPENDED, 'Membro suspenso. Contacte a administração.', member) };
  }

  if (member.expirationDate && member.expirationDate.getTime() < now.getTime()) {
    if (member.status !== 'INACTIVE') {
      await tx.member.update({ where: { id: member.id }, data: { status: 'INACTIVE' } });
    }
    return {
      reject: rejected(
        REJECT_REASONS.SUBSCRIPTION_EXPIRED,
        'Subscrição expirada. Por favor, regularize o pagamento.',
        { ...member, status: 'INACTIVE' }
      ),
    };
  }

  if (member.status === 'INACTIVE') {
    return rejectedState(REJECT_REASONS.MEMBER_INACTIVE, 'Membro com pagamento em atraso. Regularize o pagamento.', member);
  }

  if (member.status !== 'ACTIVE') {
    return rejectedState(REJECT_REASONS.MEMBER_INACTIVE, 'Membro sem acesso ativo.', member);
  }

  return { reject: null };
}

function rejectedState(reason, message, member) {
  return { reject: rejected(reason, message, member) };
}

async function finalizeCheckin(tx, { member, idempotencyKey, method, operator, credentialId = null, now }) {
  // Idempotency — same operation already recorded for this member.
  const existing = await tx.checkin.findUnique({ where: { idempotencyKey } });
  if (existing) {
    if (existing.memberId === member.id) {
      const credits = await getCreditState(tx, member.id, now);
      return accepted(member, existing, credits);
    }
    // The key belongs to another member — reject before deducting any credit.
    return rejected(REJECT_REASONS.IDEMPOTENCY_CONFLICT, 'Chave de idempotência já utilizada.', member);
  }

  const state = await ensureActiveMember(tx, member, now);
  if (state.reject) return state.reject;

  // One check-in per training day (gym local calendar). A second scan on the
  // same day is rejected and does not deduct another credit.
  const { start: dayStart, end: dayEnd } = dayBoundsInZone(now, CHECKIN_TIMEZONE);
  const sameDay = await tx.checkin.findFirst({
    where: {
      memberId: member.id,
      checkinDatetime: { gte: dayStart, lt: dayEnd },
    },
    orderBy: { checkinDatetime: 'desc' },
  });
  if (sameDay) {
    const credits = await getCreditState(tx, member.id, now);
    return rejected(REJECT_REASONS.DUPLICATE, 'Entrada já registada hoje para este membro.', member, credits);
  }

  // Short dedup window as an extra guard against accidental double taps.
  const windowStart = new Date(now.getTime() - DEDUP_WINDOW_SECONDS * 1000);
  const recent = await tx.checkin.findFirst({
    where: { memberId: member.id, checkinDatetime: { gte: windowStart } },
    orderBy: { checkinDatetime: 'desc' },
  });
  if (recent) {
    const credits = await getCreditState(tx, member.id, now);
    return rejected(REJECT_REASONS.DUPLICATE, 'Entrada já registada recentemente.', member, credits);
  }

  const deduction = await deductCredit(tx, member.id, now);
  if (!deduction) {
    const credits = await getCreditState(tx, member.id, now);
    return rejected(
      REJECT_REASONS.NO_CREDITS,
      'Sem créditos válidos. Renove o plano para voltar a entrar.',
      member,
      credits
    );
  }

  let checkin;
  try {
    checkin = await tx.checkin.create({
      data: {
        memberId: member.id,
        method,
        qrCredentialId: credentialId,
        registeredBy: operator?.id || null,
        idempotencyKey,
        creditBatchId: deduction.batchId,
        creditBalanceAfter: deduction.balanceAfter,
      },
    });
  } catch (insertError) {
    if (insertError?.code === 'P2002') {
      const concurrent = await tx.checkin.findUnique({ where: { idempotencyKey } });
      const credits = await getCreditState(tx, member.id, now);
      if (concurrent && concurrent.memberId === member.id) return accepted(member, concurrent, credits);
      return rejected(REJECT_REASONS.IDEMPOTENCY_CONFLICT, 'Chave de idempotência já utilizada.', member, credits);
    }
    throw insertError;
  }

  return accepted(member, checkin, { balance: deduction.balanceAfter, validUntil: deduction.expiresAt });
}

/**
 * Validates a QR token and registers the presence atomically.
 */
export async function registerCheckin({ token, idempotencyKey, operator, method = 'QR' }) {
  if (typeof token !== 'string' || !token || typeof idempotencyKey !== 'string' || !idempotencyKey) {
    return rejected(REJECT_REASONS.INVALID_CREDENTIAL, 'Credencial ou chave de idempotência inválida.');
  }

  const calcMethod = method === 'REMOTE' ? 'REMOTE' : 'QR';
  const tokenHash = hashQrToken(token);

  try {
    return await prisma.$transaction(async (tx) => {
      const credential = await tx.qrCredential.findUnique({ where: { tokenHash } });
      if (!credential) return rejected(REJECT_REASONS.UNKNOWN_CREDENTIAL, 'Credencial não reconhecida.');

      if (!credential.active || credential.revokedAt) {
        return rejected(REJECT_REASONS.REVOKED_CREDENTIAL, 'Credencial revogada. Contacte a recepção.');
      }

      if (credential.type === 'DYNAMIC') {
        if (credential.usedAt) return rejected(REJECT_REASONS.ALREADY_USED, 'Credencial já utilizada.');
        if (!credential.expiresAt || credential.expiresAt.getTime() <= Date.now()) {
          return rejected(REJECT_REASONS.EXPIRED_CREDENTIAL, 'Credencial expirada.');
        }
      }

      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${credential.memberId}))`;

      const member = await tx.member.findUnique({ where: { id: credential.memberId }, include: { plan: true } });
      if (!member) return rejected(REJECT_REASONS.MEMBER_NOT_FOUND, 'Membro não encontrado.');

      const now = new Date();
      if (member.status === 'SUSPENDED') {
        await tx.qrCredential.updateMany({ where: { id: credential.id }, data: { active: false, revokedAt: now } });
      }

      return finalizeCheckin(tx, {
        member,
        idempotencyKey,
        method: calcMethod,
        operator,
        credentialId: credential.id,
        now,
      });
    });
  } catch (error) {
    console.error('[checkin] registration failed:', error);
    return rejected(REJECT_REASONS.INVALID_CREDENTIAL, 'Falha ao registar a presença. Tente novamente.');
  }
}

/**
 * Manual/staff check-in by member id. Uses the same transaction, per-member
 * lock, same-day rule and credit deduction as QR check-in.
 */
export async function registerManualCheckin({ memberId, idempotencyKey, operator, method = 'MANUAL' }) {
  if (typeof memberId !== 'string' || !memberId || typeof idempotencyKey !== 'string' || !idempotencyKey) {
    return rejected(REJECT_REASONS.INVALID_CREDENTIAL, 'Identificador ou chave de idempotência inválida.');
  }

  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${memberId}))`;
      const member = await tx.member.findUnique({ where: { id: memberId }, include: { plan: true } });
      if (!member) return rejected(REJECT_REASONS.MEMBER_NOT_FOUND, 'Membro não encontrado.');
      return finalizeCheckin(tx, {
        member,
        idempotencyKey,
        method: method === 'MANUAL' ? 'MANUAL' : method,
        operator,
        credentialId: null,
        now: new Date(),
      });
    });
  } catch (error) {
    console.error('[checkin] manual registration failed:', error);
    return rejected(REJECT_REASONS.INVALID_CREDENTIAL, 'Falha ao registar a presença. Tente novamente.');
  }
}
