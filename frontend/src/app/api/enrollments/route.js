export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth, guardStaff, getMemberIdForEmail, isStaff } from '@/lib/auth';
import { PENDING_ENROLLMENTS_KEY, safeJsonParse } from '@/lib/publicSiteDefaults';
import { grantCreditBatch } from '@/lib/credits';
import { ensureQrCredential } from '@/lib/qr-card';
import { notify } from '@/lib/notifier';

const MAX_ITEMS = 300;

async function readEnrollments() {
  const row = await prisma.setting.findUnique({
    where: { key: PENDING_ENROLLMENTS_KEY },
    select: { value: true },
  });
  const list = safeJsonParse(row?.value, []);
  return Array.isArray(list) ? list : [];
}

async function writeEnrollments(list) {
  const trimmed = list.slice(0, MAX_ITEMS);
  await prisma.setting.upsert({
    where: { key: PENDING_ENROLLMENTS_KEY },
    update: { value: JSON.stringify(trimmed) },
    create: { key: PENDING_ENROLLMENTS_KEY, value: JSON.stringify(trimmed) },
  });
  return trimmed;
}

export async function GET() {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }

  try {
    const items = await readEnrollments();
    if (user.role === 'MEMBER') {
      const ownMemberId = await getMemberIdForEmail(user.email);
      if (!ownMemberId) return NextResponse.json([]);
      return NextResponse.json(items.filter((e) => e.memberId === ownMemberId));
    }
    if (!isStaff(user)) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
    return NextResponse.json(items);
  } catch (error) {
    console.error('Error fetching enrollments:', error);
    return NextResponse.json({ error: 'Falha ao carregar pedidos de inscrição' }, { status: 500 });
  }
}

export async function POST(request) {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }

  try {
    const body = await request.json();
    let { memberId, planId, paymentMethod } = body || {};

    if (!planId || !paymentMethod) {
      return NextResponse.json({ error: 'Plano e método de pagamento são obrigatórios.' }, { status: 400 });
    }

    const allowedMethods = ['CASH', 'MPESA', 'EMOLA', 'TRANSFER', 'MKESH', 'POS', 'CONTAMOVEL', 'BIM', 'BCI'];
    if (!allowedMethods.includes(paymentMethod)) {
      return NextResponse.json({ error: 'Método de pagamento inválido.' }, { status: 400 });
    }

    if (user.role === 'MEMBER') {
      const ownMemberId = await getMemberIdForEmail(user.email);
      if (!ownMemberId) return NextResponse.json({ error: 'Perfil de membro não encontrado.' }, { status: 403 });
      if (memberId && memberId !== ownMemberId) return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
      memberId = ownMemberId;
    } else if (!isStaff(user)) {
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
    }

    if (!memberId) return NextResponse.json({ error: 'Membro é obrigatório.' }, { status: 400 });

    const [plan, member] = await Promise.all([
      prisma.plan.findUnique({ where: { id: planId } }),
      prisma.member.findUnique({ where: { id: memberId }, select: { id: true, name: true, email: true, phone: true, status: true } }),
    ]);

    if (!plan || !plan.status) return NextResponse.json({ error: 'Plano não encontrado ou inativo.' }, { status: 404 });
    if (!member) return NextResponse.json({ error: 'Membro não encontrado.' }, { status: 404 });

    const existing = await readEnrollments();
    const duplicate = existing.find((e) => e.memberId === memberId && e.planId === planId && e.status === 'PENDING');
    if (duplicate) {
      return NextResponse.json({ error: 'Já existe um pedido pendente para este plano. Aguarda validação.', enrollment: duplicate }, { status: 409 });
    }

    const enrollment = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      memberId: member.id,
      memberName: member.name,
      memberEmail: member.email || user.email || '',
      memberPhone: member.phone || '',
      planId: plan.id,
      planName: plan.name,
      planPrice: Number(plan.price),
      planDurationDays: plan.durationDays,
      paymentMethod,
      status: 'PENDING',
      requestedByRole: user.role,
      requestedById: user.id,
      createdAt: new Date().toISOString(),
      reviewedAt: null,
      reviewedBy: null,
      reviewNote: null,
      paymentId: null,
    };

    await writeEnrollments([enrollment, ...existing]);

    await notify({
      action: 'CREATE',
      message: `Pedido de inscrição: ${member.name} solicitou ${plan.name} (${Number(plan.price).toLocaleString()} MZN) - aguarda validação`,
      actorId: user.id,
      entity: 'PAYMENT',
      entityId: enrollment.id,
      audience: 'STAFF',
    });

    return NextResponse.json(enrollment, { status: 201 });
  } catch (error) {
    console.error('Error creating enrollment request:', error);
    return NextResponse.json({ error: 'Falha ao registar pedido de inscrição.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }
  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Apenas o administrador pode validar pedidos.' }, { status: 403 });
  }

  try {
    const { id, action, note } = await request.json();
    if (!id || !['APPROVE', 'REJECT'].includes(action)) {
      return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
    }

    const existing = await readEnrollments();
    const idx = existing.findIndex((e) => e.id === id);
    if (idx === -1) return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 });

    const enrollment = existing[idx];
    if (enrollment.status !== 'PENDING') {
      return NextResponse.json({ error: 'Este pedido já foi processado.' }, { status: 400 });
    }

    if (action === 'REJECT') {
      const updated = { ...enrollment, status: 'REJECTED', reviewedAt: new Date().toISOString(), reviewedBy: user.id, reviewNote: note || null };
      const next = [...existing];
      next[idx] = updated;
      await writeEnrollments(next);
      const memberUser = enrollment.memberEmail ? await prisma.user.findFirst({ where: { email: { equals: enrollment.memberEmail, mode: 'insensitive' } }, select: { id: true } }) : null;
      await notify({ action: 'UPDATE', message: `Pedido de inscrição rejeitado: ${enrollment.memberName} - ${enrollment.planName}`, actorId: user.id, entity: 'PAYMENT', entityId: id, audience: 'STAFF' });
      if (memberUser?.id) {
        await notify({
          action: 'UPDATE',
          type: 'PLAN_REJECTED',
          message: `O seu pedido de inscrição no plano ${enrollment.planName} foi rejeitado.${note ? ' Motivo: ' + note : ''}`,
          actorId: user.id,
          entity: 'ENROLLMENT',
          entityId: id,
          recipientUserIds: [memberUser.id],
        });
      }
      return NextResponse.json({ success: true, enrollment: updated });
    }

    const [plan, member] = await Promise.all([
      prisma.plan.findUnique({ where: { id: enrollment.planId } }),
      prisma.member.findUnique({ where: { id: enrollment.memberId } }),
    ]);
    if (!plan) return NextResponse.json({ error: 'Plano não encontrado.' }, { status: 404 });
    if (!member) return NextResponse.json({ error: 'Membro não encontrado.' }, { status: 404 });

    const today = new Date();
    const startDate = member.expirationDate && member.expirationDate > today ? member.expirationDate : today;
    const expirationDate = new Date(startDate);
    expirationDate.setDate(expirationDate.getDate() + plan.durationDays);

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          memberId: member.id,
          planId: plan.id,
          amount: parseFloat(plan.price),
          paymentMethod: enrollment.paymentMethod,
          processedBy: user.id,
        },
        include: { member: true, plan: true, user: { select: { name: true } } },
      });

      await tx.invoice.create({ data: { paymentId: payment.id, invoiceNumber: payment.receiptNumber, issuedBy: user.id, status: 'ISSUED' } });
      await tx.paymentAudit.create({ data: { paymentId: payment.id, action: 'CREATED', details: `Pagamento aprovado (autoinscrição): ${Number(plan.price)} MZN via ${enrollment.paymentMethod}`, performedBy: user.id } });
      await tx.member.update({ where: { id: member.id }, data: { planId: plan.id, startDate: member.startDate || today, expirationDate, status: 'ACTIVE' } });

      await grantCreditBatch(tx, { memberId: member.id, plan, paymentId: payment.id, source: 'PAYMENT', now: today });
      await ensureQrCredential(tx, member.id);

      return payment;
    });

    const updated = { ...enrollment, status: 'APPROVED', reviewedAt: new Date().toISOString(), reviewedBy: user.id, reviewNote: note || null, paymentId: result.id };
    const next = [...existing];
    next[idx] = updated;
    await writeEnrollments(next);

    await notify({ action: 'CREATE', message: `Inscrição aprovada: ${member.name} - ${plan.name} (${Number(plan.price).toLocaleString()} MZN)`, actorId: user.id, entity: 'PAYMENT', entityId: result.id, audience: 'STAFF' });
    const memberUser = (member.email || enrollment.memberEmail) ? await prisma.user.findFirst({ where: { email: { equals: (member.email || enrollment.memberEmail), mode: 'insensitive' } }, select: { id: true } }) : null;
    if (memberUser?.id) {
      await notify({
        action: 'CREATE',
        type: 'PLAN_APPROVED',
        message: `O seu pedido foi aprovado! Plano ${plan.name} ativo.`,
        actorId: user.id,
        entity: 'PAYMENT',
        entityId: result.id,
        recipientUserIds: [memberUser.id],
      });
    }

    return NextResponse.json({ success: true, enrollment: updated, paymentId: result.id });
  } catch (error) {
    console.error('Error reviewing enrollment:', error);
    return NextResponse.json({ error: 'Falha ao processar pedido.', details: error.message }, { status: 500 });
  }
}
