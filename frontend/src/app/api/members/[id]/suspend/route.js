export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { guardStaff } from '@/lib/auth';
import { notify } from '@/lib/notifier';

export async function PUT(request, { params }) {
  let user;
  { const auth = await guardStaff(); if (auth instanceof NextResponse) return auth; user = auth; }

  try {
    const member = await prisma.member.update({
      where: { id: params.id },
      data: { status: 'SUSPENDED' },
      include: { plan: true }
    });

    await notify({ action: 'WARNING', message: `Membro suspenso: ${member.name}`, actorId: user.id, entity: 'MEMBER', entityId: member.id });
    return NextResponse.json(member);
  } catch (error) {
    console.error('Error suspending member:', error);
    return NextResponse.json({ error: 'Failed to suspend member' }, { status: 500 });
  }
}
