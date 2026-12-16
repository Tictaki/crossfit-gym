export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { guardStaff } from '@/lib/auth';

export async function DELETE() {
  const auth = await guardStaff();
  if (auth instanceof NextResponse) return auth;
  const user = auth;
  try {
    await prisma.notificationRecipient.deleteMany({ where: { userId: user.id } });
    return NextResponse.json({ success: true, message: 'All notifications deleted' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to clear notifications' }, { status: 500 });
  }
}
