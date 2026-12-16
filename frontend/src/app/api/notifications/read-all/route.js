export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { guardStaff } from '@/lib/auth';

export async function PUT() {
  const auth = await guardStaff();
  if (auth instanceof NextResponse) return auth;
  const user = auth;
  try {
    await prisma.notificationRecipient.updateMany({ where: { userId: user.id, read: false }, data: { read: true } });
    return NextResponse.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update notifications' }, { status: 500 });
  }
}
