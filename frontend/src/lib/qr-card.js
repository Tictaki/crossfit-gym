import { generateQrToken, hashQrToken, encryptToken } from '@/lib/qr-security';

/**
 * Make sure an active member has a permanent QR card. An existing active card
 * is kept — rotating/revoking is always an explicit staff action.
 * Returns `{ credential, token }`; `token` is null when nothing was issued.
 */
export async function ensureQrCredential(tx, memberId) {
  const existing = await tx.qrCredential.findFirst({
    where: { memberId, type: 'PERMANENT', active: true },
    orderBy: { createdAt: 'desc' },
  });
  if (existing) return { credential: existing, token: null };

  const token = generateQrToken();
  const credential = await tx.qrCredential.create({
    data: {
      memberId,
      tokenHash: hashQrToken(token),
      tokenEnc: encryptToken(token),
      type: 'PERMANENT',
    },
  });
  return { credential, token };
}
