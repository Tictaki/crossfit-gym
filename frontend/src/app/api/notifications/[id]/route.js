export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { MEMBER_NOTIFICATION_TYPES } from '@/lib/notifier';

async function getOwnedRecipient(id, user) {
  const recipient = await prisma.notificationRecipient.findUnique({
    where: { id },
    include: { notification: { select: { type: true } } },
  });
  if (!recipient || recipient.userId !== user.id) return null;
  if (user.role === 'MEMBER' && !MEMBER_NOTIFICATION_TYPES.has(recipient.notification?.type)) return null;
  return recipient;
}

// Mark single as read
export async function PUT(request, { params }) {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }
  try {
    const recipient = await getOwnedRecipient(params.id, user);
    if (!recipient) return NextResponse.json({ error: 'Notification not found' }, { status: 404 });
    await prisma.notificationRecipient.update({ where: { id: params.id }, data: { read: true } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update notification' }, { status: 500 });
  }
}

// Delete single
export async function DELETE(request, { params }) {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }
  try {
    const recipient = await getOwnedRecipient(params.id, user);
    if (!recipient) return NextResponse.json({ error: 'Notification not found' }, { status: 404 });
    await prisma.notificationRecipient.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete notification' }, { status: 500 });
  }
}
