export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { updateMemberStatuses } from '@/lib/autoUpdateStatus';
import { registerCheckin } from '@/lib/checkin';
import { v4 as uuidv4 } from 'uuid';

function requireOperator(user) {
  if (!user || (user.role !== 'ADMIN' && user.role !== 'RECEPTIONIST')) {
    return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
  }
  return null;
}

export async function GET(request) {
  try {
    await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  try {
    const { searchParams } = request.nextUrl;
    const memberId = searchParams.get('memberId');
    const date = searchParams.get('date');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const search = searchParams.get('search')?.trim();
    const where = {};
    if (memberId) where.memberId = memberId;
    if (search) {
      where.member = { is: { name: { contains: search, mode: 'insensitive' } } };
    }
    if (date) {
      const targetDate = new Date(date);
      where.checkinDatetime = { gte: new Date(targetDate.setHours(0, 0, 0, 0)), lte: new Date(targetDate.setHours(23, 59, 59, 999)) };
    }
    const skip = (page - 1) * limit;
    const [checkins, total] = await Promise.all([
      prisma.checkin.findMany({
        where,
        include: {
          member: { select: { name: true, photo: true, status: true, plan: { select: { name: true } } } },
        },
        orderBy: { checkinDatetime: 'desc' },
        skip,
        take: limit,
      }),
      prisma.checkin.count({ where }),
    ]);
    return NextResponse.json({ checkins, pagination: { total, page, limit, pages: Math.ceil(total / limit) } });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch check-ins' }, { status: 500 });
  }
}

export async function POST(request) {
  let operator;
  try {
    operator = await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  const denied = requireOperator(operator);
  if (denied) return denied;

  try {
    const body = await request.json().catch(() => ({}));
    const { qrToken, memberId, idempotencyKey, method } = body;

    // -------------------------------------------------------------------
    // Secure path — presence registered through an opaque QR credential.
    // The client can never authorize an entry by sending a raw member id.
    // -------------------------------------------------------------------
    if (qrToken != null) {
      const result = await registerCheckin({
        token: qrToken,
        idempotencyKey: idempotencyKey || uuidv4(),
        operator,
        method,
      });
      return NextResponse.json(result);
    }

    // -------------------------------------------------------------------
    // Legacy manual path (staff-interactive) — kept for CheckinPanel.
    // -------------------------------------------------------------------
    if (memberId != null) {
      await updateMemberStatuses();
      const member = await prisma.member.findUnique({ where: { id: memberId }, include: { plan: true } });
      if (!member) return NextResponse.json({ error: 'Member not found' }, { status: 404 });
      if (member.status === 'INACTIVE')
        return NextResponse.json(
          { error: 'Check-in denied', message: 'Membro com pagamento em atraso.', member: { name: member.name, status: member.status, expirationDate: member.expirationDate } },
          { status: 403 }
        );
      if (member.status === 'SUSPENDED')
        return NextResponse.json(
          { error: 'Check-in denied', message: 'Membro suspenso.', member: { name: member.name, status: member.status } },
          { status: 403 }
        );

      const checkin = await prisma.checkin.create({
        data: {
          memberId,
          method: 'MANUAL',
          registeredBy: operator.id,
          idempotencyKey: idempotencyKey || uuidv4(),
        },
        include: { member: { select: { name: true, photo: true, plan: true, expirationDate: true } } },
      });
      return NextResponse.json({ checkin, message: `Bem-vindo, ${member.name}!` }, { status: 201 });
    }

    return NextResponse.json({ error: 'A QR credential is required' }, { status: 400 });
  } catch (error) {
    console.error('Error creating check-in:', error);
    return NextResponse.json({ error: 'Failed to create check-in' }, { status: 500 });
  }
}