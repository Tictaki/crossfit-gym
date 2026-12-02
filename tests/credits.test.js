import { describe, it, expect, beforeEach } from 'vitest';
import {
  getCreditBalance,
  getCreditState,
  grantCreditBatch,
  deductCredit,
} from '@/lib/credits';

const NOW = new Date('2026-12-02T10:00:00Z');
const DAY = 86400000;

function makeTx(initial = []) {
  let batches = initial.map((b) => ({ creditsUsed: 0, ...b }));
  let seq = initial.length;

  const matches = (b, where) =>
    b.memberId === where.memberId &&
    (!where.expiresAt?.gt || b.expiresAt > where.expiresAt.gt);

  return {
    batches: () => batches,
    memberCreditBatch: {
      aggregate: async ({ where }) => {
        const list = batches.filter((b) => matches(b, where));
        return {
          _sum: {
            creditsGranted: list.reduce((n, b) => n + b.creditsGranted, 0),
            creditsUsed: list.reduce((n, b) => n + b.creditsUsed, 0),
          },
        };
      },
      findMany: async ({ where }) =>
        batches.filter((b) => matches(b, where)).sort((a, b) => a.expiresAt - b.expiresAt),
      findFirst: async ({ where }) => {
        const list = batches
          .filter((b) => matches(b, where) && b.creditsUsed < b.creditsGranted)
          .sort((a, b) => a.expiresAt - b.expiresAt);
        return list[0] || null;
      },
      update: async ({ where, data }) => {
        const batch = batches.find((b) => b.id === where.id);
        if (data.creditsUsed?.increment) batch.creditsUsed += data.creditsUsed.increment;
        return batch;
      },
      create: async ({ data }) => {
        seq += 1;
        const batch = { id: `b${seq}`, creditsUsed: 0, ...data };
        batches.push(batch);
        return batch;
      },
    },
  };
}

const batch = (overrides = {}) => ({
  id: 'b1',
  memberId: 'm1',
  creditsGranted: 10,
  creditsUsed: 0,
  expiresAt: new Date(NOW.getTime() + 10 * DAY),
  source: 'PAYMENT',
  ...overrides,
});

describe('credits — balance', () => {
  let tx;
  beforeEach(() => {
    tx = makeTx();
  });

  it('sums granted minus used across valid batches', async () => {
    tx = makeTx([
      batch({ id: 'a', creditsGranted: 10, creditsUsed: 4 }),
      batch({ id: 'b', creditsGranted: 5, creditsUsed: 1 }),
    ]);
    expect(await getCreditBalance(tx, 'm1', NOW)).toBe(10);
  });

  it('ignores expired batches', async () => {
    tx = makeTx([
      batch({ id: 'valid', creditsGranted: 4 }),
      batch({ id: 'expired', creditsGranted: 50, expiresAt: new Date(NOW.getTime() - DAY) }),
    ]);
    expect(await getCreditBalance(tx, 'm1', NOW)).toBe(4);
  });
});

describe('credits — getCreditState', () => {
  it('reports balance and the earliest expiry that still has credits', async () => {
    const tx = makeTx([
      batch({ id: 'a', creditsGranted: 3, expiresAt: new Date(NOW.getTime() + 5 * DAY) }),
      batch({ id: 'b', creditsGranted: 7, expiresAt: new Date(NOW.getTime() + 20 * DAY) }),
    ]);
    const state = await getCreditState(tx, 'm1', NOW);
    expect(state.balance).toBe(10);
    expect(state.validUntil).toEqual(new Date(NOW.getTime() + 5 * DAY));
  });

  it('returns zero and no expiry when there are no valid credits', async () => {
    const tx = makeTx([batch({ creditsUsed: 10 })]);
    const state = await getCreditState(tx, 'm1', NOW);
    expect(state.balance).toBe(0);
    expect(state.validUntil).toBeNull();
  });
});

describe('credits — grantCreditBatch', () => {
  it('uses the plan credit count and validity window', async () => {
    const tx = makeTx();
    const created = await grantCreditBatch(tx, {
      memberId: 'm1',
      plan: { creditsPerPeriod: 12, creditValidityDays: 45 },
      paymentId: 'p1',
      source: 'PAYMENT',
      now: NOW,
    });
    expect(created.creditsGranted).toBe(12);
    expect(created.expiresAt).toEqual(new Date(NOW.getTime() + 45 * DAY));
    expect(created.paymentId).toBe('p1');
  });

  it('falls back to 12 credits / 30 days when the plan has no values', async () => {
    const tx = makeTx();
    const created = await grantCreditBatch(tx, { memberId: 'm1', plan: {}, now: NOW });
    expect(created.creditsGranted).toBe(12);
    expect(created.expiresAt).toEqual(new Date(NOW.getTime() + 30 * DAY));
  });
});

describe('credits — deductCredit', () => {
  it('consumes the soonest-expiring batch first', async () => {
    const tx = makeTx([
      batch({ id: 'later', expiresAt: new Date(NOW.getTime() + 20 * DAY) }),
      batch({ id: 'sooner', expiresAt: new Date(NOW.getTime() + 5 * DAY) }),
    ]);
    const result = await deductCredit(tx, 'm1', NOW);
    expect(result.batchId).toBe('sooner');
    expect(result.balanceAfter).toBe(19);
    expect(tx.batches().find((b) => b.id === 'sooner').creditsUsed).toBe(1);
    expect(tx.batches().find((b) => b.id === 'later').creditsUsed).toBe(0);
  });

  it('returns null when every valid batch is exhausted', async () => {
    const tx = makeTx([batch({ creditsGranted: 2, creditsUsed: 2 })]);
    expect(await deductCredit(tx, 'm1', NOW)).toBeNull();
  });

  it('returns null when batches are expired', async () => {
    const tx = makeTx([batch({ expiresAt: new Date(NOW.getTime() - DAY) })]);
    expect(await deductCredit(tx, 'm1', NOW)).toBeNull();
  });
});
