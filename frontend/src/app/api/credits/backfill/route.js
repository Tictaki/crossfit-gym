export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 60;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { getCreditBalance, grantCreditBatch } from '@/lib/credits';
import { ensureQrCredential } from '@/lib/qr-card';

/**
 * One-time (idempotent) backfill: give every currently active member a QR
 * card and a batch of valid credits if they do not have one yet.
 * Safe to call repeatedly — members with an existing BACKFILL batch or a
 * positive balance are skipped.
 */
export async function POST(request) {
  let user;
  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!user || user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  try {
    const now = new Date();
    const members = await prisma.member.findMany({
      where: {
        status: 'ACTIVE',
        OR: [{ expirationDate: null }, { expirationDate: { gte: now } }],
      },
      include: { plan: true },
    });

    let cardsIssued = 0;
    let batchesGranted = 0;
    let skipped = 0;

    for (const member of members) {
      await prisma.$transaction(async (tx) => {
        await ensureQrCredential(tx, member.id).then(({ token }) => {
          if (token) cardsIssued += 1;
        });

        const balance = await getCreditBalance(tx, member.id, now);
        const alreadyBackfilled = await tx.memberCreditBatch.findFirst({
          where: { memberId: member.id, source: 'BACKFILL' },
        });
        if (balance > 0 || alreadyBackfilled) {
          skipped += 1;
          return;
        }
        await grantCreditBatch(tx, {
          memberId: member.id,
          plan: member.plan,
          source: 'BACKFILL',
          now,
        });
        batchesGranted += 1;
      });
    }

    return NextResponse.json({
      message: 'Backfill concluído',
      activeMembers: members.length,
      cardsIssued,
      batchesGranted,
      skipped,
    });
  } catch (error) {
    console.error('[credits] backfill failed:', error);
    return NextResponse.json({ error: 'Failed to backfill credits' }, { status: 500 });
  }
}
