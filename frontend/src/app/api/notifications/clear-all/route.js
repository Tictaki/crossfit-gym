export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { MEMBER_NOTIFICATION_TYPES } from '@/lib/notifier';

export async function DELETE() {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }
  try {
    const memberTypeFilter = user.role === 'MEMBER' ? { notification: { is: { type: { in: Array.from(MEMBER_NOTIFICATION_TYPES) } } } } : {};
    await prisma.notificationRecipient.deleteMany({ where: { userId: user.id, ...memberTypeFilter } });
    return NextResponse.json({ success: true, message: 'All notifications deleted' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to clear notifications' }, { status: 500 });
  }
}
