import { describe, it, expect, beforeEach, vi } from 'vitest';
import { registerCheckin, REJECT_REASONS } from '@/lib/checkin';
import { hashQrToken } from '@/lib/qr-security';
import prisma from '@/lib/prisma';

vi.mock('@/lib/prisma', () => ({ default: { $transaction: vi.fn() } }));

const TOKEN = 'a'.repeat(64);
const OPERATOR = { id: 'u1', role: 'RECEPTIONIST' };
const KEY = 'idem-key-1';

const baseMember = (overrides = {}) => ({
  id: 'm1',
  name: 'Ana Silva',
  status: 'ACTIVE',
  photo: null,
  expirationDate: new Date(Date.now() + 30 * 86400000),
  plan: { name: 'Mensal' },
  ...overrides,
});

const baseCredential = (overrides = {}) => ({
  id: 'c1',
  memberId: 'm1',
  tokenHash: hashQrToken(TOKEN),
  type: 'PERMANENT',
  active: true,
  revokedAt: null,
  expiresAt: null,
  usedAt: null,
  ...overrides,
});

const baseBatch = (overrides = {}) => ({
  id: 'b1',
  memberId: 'm1',
  creditsGranted: 12,
  creditsUsed: 0,
  expiresAt: new Date(Date.now() + 30 * 86400000),
  source: 'PAYMENT',
  ...overrides,
});

const validBatchFilter = (batch, where) =>
  batch.memberId === where.memberId &&
  (!where.expiresAt?.gt || batch.expiresAt > where.expiresAt.gt);

function buildTx(store) {
  return {
    $queryRaw: vi.fn(async () => []),
    qrCredential: {
      findUnique: vi.fn(async ({ where }) =>
        store.credentials.find((c) => c.tokenHash === where.tokenHash) || null
      ),
      updateMany: vi.fn(async ({ where, data }) => {
        store.credentials = store.credentials.map((c) =>
          c.id === where.id ? { ...c, ...data } : c
        );
        return { count: 1 };
      }),
    },
    member: {
      findUnique: vi.fn(async ({ where }) =>
        store.members.find((m) => m.id === where.id) || null
      ),
      update: vi.fn(async ({ data }) => {
        store.members[0] = { ...store.members[0], ...data };
        return store.members[0];
      }),
    },
    checkin: {
      findUnique: vi.fn(async ({ where }) =>
        store.checkins.find((c) => c.idempotencyKey === where.idempotencyKey) || null
      ),
      findFirst: vi.fn(async ({ where }) => {
        const matches = store.checkins
          .filter(
            (c) =>
              c.memberId === where.memberId &&
              (!where.checkinDatetime?.gte || c.checkinDatetime >= where.checkinDatetime.gte) &&
              (!where.checkinDatetime?.lt || c.checkinDatetime < where.checkinDatetime.lt)
          )
          .sort((a, b) => b.checkinDatetime - a.checkinDatetime);
        return matches[0] || null;
      }),
      create: vi.fn(async ({ data }) => {
        const checkin = { id: `chk-${store.checkins.length + 1}`, checkinDatetime: new Date(), ...data };
        store.checkins.push(checkin);
        return checkin;
      }),
    },
    memberCreditBatch: {
      findMany: vi.fn(async ({ where }) =>
        store.batches.filter((b) => validBatchFilter(b, where)).sort((a, b) => a.expiresAt - b.expiresAt)
      ),
      aggregate: vi.fn(async ({ where }) => {
        const list = store.batches.filter((b) => validBatchFilter(b, where));
        return {
          _sum: {
            creditsGranted: list.reduce((n, b) => n + b.creditsGranted, 0),
            creditsUsed: list.reduce((n, b) => n + b.creditsUsed, 0),
          },
        };
      }),
      findFirst: vi.fn(async ({ where }) => {
        const list = store.batches
          .filter((b) => validBatchFilter(b, where) && b.creditsUsed < b.creditsGranted)
          .sort((a, b) => a.expiresAt - b.expiresAt);
        return list[0] || null;
      }),
      update: vi.fn(async ({ where, data }) => {
        const batch = store.batches.find((b) => b.id === where.id);
        if (batch && data.creditsUsed?.increment) batch.creditsUsed += data.creditsUsed.increment;
        return batch;
      }),
      create: vi.fn(async ({ data }) => {
        const batch = { id: `b-${store.batches.length + 1}`, creditsUsed: 0, ...data };
        store.batches.push(batch);
        return batch;
      }),
    },
  };
}

let store;
let tx;

beforeEach(() => {
  store = { credentials: [], members: [], checkins: [], batches: [] };
  tx = buildTx(store);
  prisma.$transaction.mockImplementation(async (fn) => fn(tx));
});

describe('registerCheckin — input validation', () => {
  it('rejects missing token', async () => {
    const result = await registerCheckin({ token: '', idempotencyKey: KEY, operator: OPERATOR });
    expect(result.result).toBe('rejected');
    expect(result.reason).toBe(REJECT_REASONS.INVALID_CREDENTIAL);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects missing idempotencyKey', async () => {
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: '', operator: OPERATOR });
    expect(result.result).toBe('rejected');
    expect(result.reason).toBe(REJECT_REASONS.INVALID_CREDENTIAL);
  });

  it('rejects non-string inputs', async () => {
    const result = await registerCheckin({ token: null, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.INVALID_CREDENTIAL);
  });
});

describe('registerCheckin — credential validation', () => {
  it('rejects unknown credentials', async () => {
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.result).toBe('rejected');
    expect(result.reason).toBe(REJECT_REASONS.UNKNOWN_CREDENTIAL);
  });

  it('rejects revoked credentials (active=false)', async () => {
    store.credentials = [baseCredential({ active: false, revokedAt: new Date() })];
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.REVOKED_CREDENTIAL);
  });

  it('rejects revoked credentials (revokedAt set)', async () => {
    store.credentials = [baseCredential({ revokedAt: new Date(Date.now() - 1000) })];
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.REVOKED_CREDENTIAL);
  });

  it('rejects dynamic credentials already used', async () => {
    store.credentials = [baseCredential({ type: 'DYNAMIC', usedAt: new Date() })];
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.ALREADY_USED);
  });

  it('rejects expired dynamic credentials', async () => {
    store.credentials = [
      baseCredential({ type: 'DYNAMIC', expiresAt: new Date(Date.now() - 1000), usedAt: null }),
    ];
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.EXPIRED_CREDENTIAL);
  });

  it('accepts valid dynamic credentials', async () => {
    store.credentials = [
      baseCredential({ type: 'DYNAMIC', expiresAt: new Date(Date.now() + 60000), usedAt: null }),
    ];
    store.members = [baseMember()];
    store.batches = [baseBatch()];
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.result).toBe('accepted');
  });
});

describe('registerCheckin — member state', () => {
  it('rejects when the member does not exist', async () => {
    store.credentials = [baseCredential()];
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.MEMBER_NOT_FOUND);
  });

  it('rejects suspended members and revokes the credential', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember({ status: 'SUSPENDED' })];
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.MEMBER_SUSPENDED);
    expect(tx.qrCredential.updateMany).toHaveBeenCalled();
    expect(store.credentials[0].active).toBe(false);
  });

  it('rejects expired subscriptions and flips the member to INACTIVE', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember({ expirationDate: new Date(Date.now() - 1000) })];
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.SUBSCRIPTION_EXPIRED);
    expect(tx.member.update).toHaveBeenCalled();
    expect(store.members[0].status).toBe('INACTIVE');
  });

  it('rejects inactive members', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember({ status: 'INACTIVE', expirationDate: new Date(Date.now() + 86400000) })];
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.MEMBER_INACTIVE);
  });

  it('rejects members in any unrecognized status', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember({ status: 'PENDING', expirationDate: new Date(Date.now() + 86400000) })];
    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.MEMBER_INACTIVE);
  });
});

describe('registerCheckin — idempotency & deduplication', () => {
  it('returns the existing check-in when the same idempotency key repeats', async () => {
    const previous = {
      id: 'chk-0',
      idempotencyKey: KEY,
      memberId: 'm1',
      checkinDatetime: new Date(),
    };
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    store.checkins = [previous];

    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.result).toBe('accepted');
    expect(result.checkin.id).toBe('chk-0');
    expect(tx.checkin.create).not.toHaveBeenCalled();
  });

  it('rejects a second scan within the deduplication window', async () => {
    const earlier = {
      id: 'chk-1',
      idempotencyKey: 'previous-key',
      memberId: 'm1',
      checkinDatetime: new Date(),
    };
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    store.checkins = [earlier];

    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.DUPLICATE);
    expect(tx.checkin.create).not.toHaveBeenCalled();
  });

  it('resolves idempotency conflicts on concurrent insert', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    store.batches = [baseBatch()];
    tx.checkin.create.mockRejectedValueOnce({ code: 'P2002' });
    store.checkins = [
      { id: 'chk-concurrent', idempotencyKey: KEY, memberId: 'm1', checkinDatetime: new Date() },
    ];

    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.result).toBe('accepted');
    expect(result.checkin.id).toBe('chk-concurrent');
  });

  it('rejects idempotency conflicts issued for a different member', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    store.batches = [baseBatch()];
    tx.checkin.create.mockRejectedValueOnce({ code: 'P2002' });
    store.checkins = [
      { id: 'chk-other', idempotencyKey: KEY, memberId: 'm-OTHER', checkinDatetime: new Date() },
    ];

    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.IDEMPOTENCY_CONFLICT);
  });
});

describe('registerCheckin — success paths', () => {
  it('registers a QR check-in and deducts one credit', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    store.batches = [baseBatch()];

    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.result).toBe('accepted');
    expect(result.message).toContain('Ana Silva');
    expect(result.member.plan.name).toBe('Mensal');
    expect(result.credits).toEqual({ balance: 11, validUntil: store.batches[0].expiresAt });
    expect(store.batches[0].creditsUsed).toBe(1);
    expect(tx.checkin.create).toHaveBeenCalledWith({
      data: {
        memberId: 'm1',
        method: 'QR',
        qrCredentialId: 'c1',
        registeredBy: 'u1',
        idempotencyKey: KEY,
        creditBatchId: 'b1',
        creditBalanceAfter: 11,
      },
    });
  });

  it('records REMOTE method when present', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    store.batches = [baseBatch()];

    const result = await registerCheckin({
      token: TOKEN,
      idempotencyKey: KEY,
      operator: OPERATOR,
      method: 'REMOTE',
    });
    expect(result.result).toBe('accepted');
    expect(tx.checkin.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ method: 'REMOTE' }) })
    );
  });

  it('blocks entry when the member has no valid credits', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    store.batches = [baseBatch({ creditsUsed: 12 })];

    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.result).toBe('rejected');
    expect(result.reason).toBe(REJECT_REASONS.NO_CREDITS);
    expect(tx.checkin.create).not.toHaveBeenCalled();
  });

  it('ignores expired credit batches', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    store.batches = [baseBatch({ expiresAt: new Date(Date.now() - 1000) })];

    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.NO_CREDITS);
  });

  it('consumes the batch that expires first (FEFO)', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    const sooner = baseBatch({ id: 'b-sooner', expiresAt: new Date(Date.now() + 5 * 86400000) });
    const later = baseBatch({ id: 'b-later', expiresAt: new Date(Date.now() + 20 * 86400000) });
    store.batches = [later, sooner];

    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.result).toBe('accepted');
    expect(store.batches.find((b) => b.id === 'b-sooner').creditsUsed).toBe(1);
    expect(store.batches.find((b) => b.id === 'b-later').creditsUsed).toBe(0);
  });
});

describe('registerCheckin — one entry per training day', () => {
  it('rejects a second entry on the same day without deducting again', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    store.batches = [baseBatch()];
    store.checkins = [
      {
        id: 'chk-today',
        idempotencyKey: 'earlier-today',
        memberId: 'm1',
        checkinDatetime: new Date(),
        creditBalanceAfter: 11,
      },
    ];

    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.reason).toBe(REJECT_REASONS.DUPLICATE);
    expect(tx.checkin.create).not.toHaveBeenCalled();
    expect(store.batches[0].creditsUsed).toBe(0);
  });

  it('allows a new entry the next day', async () => {
    store.credentials = [baseCredential()];
    store.members = [baseMember()];
    store.batches = [baseBatch()];
    store.checkins = [
      {
        id: 'chk-yesterday',
        idempotencyKey: 'yesterday-key',
        memberId: 'm1',
        checkinDatetime: new Date(Date.now() - 2 * 86400000),
      },
    ];

    const result = await registerCheckin({ token: TOKEN, idempotencyKey: KEY, operator: OPERATOR });
    expect(result.result).toBe('accepted');
    expect(store.batches[0].creditsUsed).toBe(1);
  });
});