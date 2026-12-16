import prisma from '@/lib/prisma';

export const MEMBER_NOTIFICATION_TYPES = new Set(['PLAN_APPROVED', 'PLAN_REJECTED', 'PROMOTION', 'ADVERTISEMENT']);

/**
 * Creates a notification for an action performed by a user.
 * Default audience is staff (ADMIN/RECEPTIONIST) for administrative notifications.
 */
export const notify = async ({
  action,
  message,
  actorId = null,
  entity = null,
  entityId = null,
  audience = 'STAFF',
  recipientUserIds = null,
  type = null,
}) => {
  try {
    let recipients = [];

    if (Array.isArray(recipientUserIds) && recipientUserIds.length > 0) {
      recipients = await prisma.user.findMany({
        where: { id: { in: recipientUserIds }, ...(actorId ? { NOT: { id: actorId } } : {}) },
        select: { id: true },
      });
    } else if (audience === 'MEMBER') {
      recipients = await prisma.user.findMany({
        where: { role: 'MEMBER', ...(actorId ? { NOT: { id: actorId } } : {}) },
        select: { id: true },
      });
    } else if (audience === 'ALL') {
      recipients = await prisma.user.findMany({
        where: { ...(actorId ? { NOT: { id: actorId } } : {}) },
        select: { id: true },
      });
    } else {
      recipients = await prisma.user.findMany({
        where: {
          ...(actorId ? { NOT: { id: actorId } } : {}),
          role: { in: ['ADMIN', 'RECEPTIONIST'] },
        },
        select: { id: true },
      });
    }

    if (recipients.length === 0) return;

    await prisma.$transaction(async (tx) => {
      const notification = await tx.notification.create({
        data: { type: type || action || 'INFO', message, performedBy: actorId, entity, entityId },
      });

      await tx.notificationRecipient.createMany({
        data: recipients.map((user) => ({
          notificationId: notification.id,
          userId: user.id,
          read: false,
        })),
      });
    });
  } catch (error) {
    console.error('[Notifier] Failed to send notification:', error);
  }
};
