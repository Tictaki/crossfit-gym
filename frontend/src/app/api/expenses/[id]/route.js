export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { guardStaff } from '@/lib/auth';
import { notify } from '@/lib/notifier';

export async function DELETE(request, { params }) {
  let user;
  { const auth = await guardStaff(); if (auth instanceof NextResponse) return auth; user = auth; }
  if (user.role !== 'ADMIN') return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  try {
    await prisma.expense.delete({ where: { id: params.id } });
    await notify({ action: 'DELETE', message: `Despesa removida: ID #${params.id.substring(0, 8)}`, actorId: user.id, entity: 'EXPENSE', entityId: params.id });
    return NextResponse.json({ message: 'Expense deleted successfully' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete expense' }, { status: 500 });
  }
}
