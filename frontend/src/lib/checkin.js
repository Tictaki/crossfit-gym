import prisma from '@/lib/prisma';
import { hashQrToken } from '@/lib/qr-security';

export const DEDUP_WINDOW_SECONDS = parseInt(process.env.CHECKIN_DEDUP_SECONDS || '60', 10);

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
};

export function rejected(reason, message, member = null) {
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
  };
}

function accepted(member, checkin) {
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
    },
  };
}

/**
 * Validates a QR token and registers the presence atomically.
 *
 * @param {string} token Raw QR token presented by the member.
 * @param {string} idempotencyKey Unique key per operation (client-generated UUID).
 * @param {object} operator Staff ({ id, role }) performing the check-in.
 * @param {'QR'|'REMOTE'} method Registration method.
 */
export async function registerCheckin({ token, idempotencyKey, operator, method = 'QR' }) {
  if (typeof token !== 'string' || !token || typeof idempotencyKey !== 'string' || !idempotencyKey) {
    return rejected(REJECT_REASONS.INVALID_CREDENTIAL, 'Credencial ou chave de idempotência inválida.');
  }

  const calcMethod = method === 'REMOTE' ? 'REMOTE' : 'QR';
  const tokenHash = hashQrToken(token);

  try {
    return await prisma.$transaction(async (tx) => {
      // Serialize all attempts for the same member against a single identifier.
      // The token is opaque, so we first resolve the credential reading-only.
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

      // Take a per-member advisory lock so concurrent scans cannot double-register.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${credential.memberId}))`;

      const member = await tx.member.findUnique({ where: { id: credential.memberId }, include: { plan: true } });
      if (!member) return rejected(REJECT_REASONS.MEMBER_NOT_FOUND, 'Membro não encontrado.');

      // Idempotency — if this exact operation was already recorded, return the existing result.
      const existing = await tx.checkin.findUnique({ where: { idempotencyKey } });
      if (existing && existing.memberId === member.id) {
        return accepted(member, existing);
      }

      if (member.status === 'SUSPENDED') {
        await tx.qrCredential.updateMany({ where: { id: credential.id }, data: { active: false, revokedAt: new Date() } });
        return rejected(REJECT_REASONS.MEMBER_SUSPENDED, 'Membro suspenso. Contacte a administração.', member);
      }

      const now = new Date();
      if (member.expirationDate && member.expirationDate.getTime() < now.getTime()) {
        // Bring member status in line with the existing expiry rule, without
        // touching payments or subscriptions.
        if (member.status !== 'INACTIVE') {
          await tx.member.update({ where: { id: member.id }, data: { status: 'INACTIVE' } });
        }
        return rejected(
          REJECT_REASONS.SUBSCRIPTION_EXPIRED,
          'Subscrição expirada. Por favor, regularize o pagamento.',
          { ...member, status: 'INACTIVE' }
        );
      }

      if (member.status === 'INACTIVE') {
        return rejected(REJECT_REASONS.MEMBER_INACTIVE, 'Membro com pagamento em atraso. Regularize o pagamento.', member);
      }

      if (member.status !== 'ACTIVE') {
        return rejected(REJECT_REASONS.MEMBER_INACTIVE, 'Membro sem acesso ativo.', member);
      }

      // Deduplication window — reject a second entry within the configured interval.
      const windowStart = new Date(now.getTime() - DEDUP_WINDOW_SECONDS * 1000);
      const recent = await tx.checkin.findFirst({
        where: {
          memberId: member.id,
          checkinDatetime: { gte: windowStart },
        },
        orderBy: { checkinDatetime: 'desc' },
      });
      if (recent && recent.id !== existing?.id) {
        return rejected(REJECT_REASONS.DUPLICATE, 'Entrada já registada recentemente.', member);
      }

      let checkin;
      try {
        checkin = await tx.checkin.create({
          data: {
            memberId: member.id,
            method: calcMethod,
            qrCredentialId: credential.id,
            registeredBy: operator.id,
            idempotencyKey,
          },
        });
      } catch (insertError) {
        // Unique constraint on idempotencyKey — a concurrent request already used it.
        if (insertError?.code === 'P2002') {
          const concurrent = await tx.checkin.findUnique({ where: { idempotencyKey } });
          if (concurrent && concurrent.memberId === member.id) return accepted(member, concurrent);
          return rejected(REJECT_REASONS.IDEMPOTENCY_CONFLICT, 'Chave de idempotência já utilizada.', member);
        }
        throw insertError;
      }

      return accepted(member, checkin);
    });
  } catch (error) {
    console.error('[checkin] registration failed:', error);
    return rejected(REJECT_REASONS.INVALID_CREDENTIAL, 'Falha ao registar a presença. Tente novamente.');
  }
}