/**
 * Training-credit helpers.
 *
 * Credits are granted in batches ("lotes") with their own expiry. The usable
 * balance is the sum of (creditsGranted - creditsUsed) across batches whose
 * expiresAt is still in the future. Deductions consume the batch that expires
 * soonest (FEFO), so no valid credit is wasted while an older one is unused.
 */

export function startOfUtcDay(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/** Sum of remaining credits in all currently valid batches. */
export async function getCreditBalance(tx, memberId, now = new Date()) {
  const result = await tx.memberCreditBatch.aggregate({
    where: { memberId, expiresAt: { gt: now } },
    _sum: { creditsGranted: true, creditsUsed: true },
  });
  const granted = result._sum?.creditsGranted ?? 0;
  const used = result._sum?.creditsUsed ?? 0;
  return Math.max(0, granted - used);
}

/** Full, human-readable credit state for cards and check-in responses. */
export async function getCreditState(tx, memberId, now = new Date()) {
  const batches = await tx.memberCreditBatch.findMany({
    where: { memberId, expiresAt: { gt: now } },
    orderBy: { expiresAt: 'asc' },
    select: { id: true, creditsGranted: true, creditsUsed: true, expiresAt: true, source: true },
  });
  const balance = batches.reduce(
    (sum, b) => sum + Math.max(0, b.creditsGranted - b.creditsUsed),
    0
  );
  const nextExpiry = batches.find((b) => b.creditsGranted > b.creditsUsed)?.expiresAt ?? null;
  return { balance, validUntil: nextExpiry, batches: batches.length };
}

/**
 * Grant a fresh batch. `paymentId` is unique in the DB, so calling this twice
 * for the same payment cannot duplicate credits.
 */
export async function grantCreditBatch(
  tx,
  { memberId, plan, paymentId = null, source = 'MANUAL', now = new Date() }
) {
  const credits = Math.max(0, Number(plan?.creditsPerPeriod ?? 12) || 12);
  const days = Math.max(1, Number(plan?.creditValidityDays ?? 30) || 30);
  const expiresAt = new Date(now.getTime() + days * 86400000);
  return tx.memberCreditBatch.create({
    data: { memberId, creditsGranted: credits, expiresAt, source, paymentId },
  });
}

/**
 * Atomically consume one credit from the soonest-expiring valid batch.
 * Requires a per-member lock (or transaction isolation) from the caller.
 * Returns null when there is no valid credit left.
 */
export async function deductCredit(tx, memberId, now = new Date()) {
  const batch = await tx.memberCreditBatch.findFirst({
    where: {
      memberId,
      expiresAt: { gt: now },
    },
    orderBy: { expiresAt: 'asc' },
  });
  if (!batch || batch.creditsUsed >= batch.creditsGranted) return null;

  const updated = await tx.memberCreditBatch.update({
    where: { id: batch.id },
    data: { creditsUsed: { increment: 1 } },
  });
  const balance = await getCreditBalance(tx, memberId, now);
  return { batchId: updated.id, balanceAfter: balance, expiresAt: updated.expiresAt };
}
