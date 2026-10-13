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