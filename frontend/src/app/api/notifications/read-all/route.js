export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { MEMBER_NOTIFICATION_TYPES } from '@/lib/notifier';

export async function PUT() {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }
  try {
    const memberTypeFilter = user.role === 'MEMBER' ? { notification: { is: { type: { in: Array.from(MEMBER_NOTIFICATION_TYPES) } } } } : {};
    await prisma.notificationRecipient.updateMany({ where: { userId: user.id, read: false, ...memberTypeFilter }, data: { read: true } });
    return NextResponse.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update notifications' }, { status: 500 });
  }
}
