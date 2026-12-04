import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

/**
 * Returns the 32-byte encryption key derived from QR_SECRET.
 * In production a real secret is required; in development a stable
 * development-only fallback keeps the app runnable without env setup.
 */
function getSecret() {
  if (!process.env.QR_SECRET) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('QR_SECRET environment variable is required in production');
    }
    return crypto.createHash('sha256').update('dev-only-qr-secret-do-not-use-in-prod').digest();
  }
  const raw = process.env.QR_SECRET;
  const asBuffer = Buffer.from(raw, 'base64');
  if (asBuffer.length === 32) return asBuffer;
  // Accept hex/utf8 secrets of any length, normalized to 32 bytes.
  return crypto.createHash('sha256').update(raw).digest();
}

/**
 * Generates a new cryptographically-secure QR token (64 hex chars = 256 bits).
 */
export function generateQrToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * One-way hash used to look up and validate credentials without storing the raw token.
 */
export function hashQrToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Encrypts a token at rest so the card can be re-displayed by authorized staff.
 */
export function encryptToken(token) {
  const key = getSecret();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

/**
 * Decrypts a token previously encrypted with encryptToken.
 */
export function decryptToken(payload) {
  const key = getSecret();
  const buf = Buffer.from(payload, 'base64');
  if (buf.length <= IV_LENGTH + TAG_LENGTH) {
    throw new Error('Invalid encrypted payload');
  }
  const iv = buf.subarray(0, IV_LENGTH);
  const tag = buf.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const encrypted = buf.subarray(IV_LENGTH + TAG_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

/**
 * Basic format guard — rejects tokens that are clearly forged or malformed
 * before they reach the database.
 */
export function isValidTokenFormat(token) {
  return typeof token === 'string' && token.length >= 20 && token.length <= 256 && /^[a-f0-9]+$/i.test(token);
}

/**
 * Creates a signed, expiring token used to share a member's digital card
 * through a public link (for example via WhatsApp). The signature prevents
 * anyone from forging a link for another member.
 */
export function createCardShareToken(memberId, ttlSeconds = 60 * 60 * 24 * 7) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ m: memberId, e: exp }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt: new Date(exp * 1000) };
}

/**
 * Verifies a card share token and returns the member id, or null when the
 * token is malformed, tampered with or expired.
 */
export function verifyCardShareToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  let expected;
  try {
    expected = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  } catch {
    return null;
  }

  const provided = Buffer.from(signature, 'utf8');
  const computed = Buffer.from(expected, 'utf8');
  if (provided.length !== computed.length || !crypto.timingSafeEqual(provided, computed)) {
    return null;
  }

  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (!data || typeof data.m !== 'string' || typeof data.e !== 'number') return null;
  if (data.e < Math.floor(Date.now() / 1000)) return null;
  return data.m;
}