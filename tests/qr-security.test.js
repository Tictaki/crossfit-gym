import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  generateQrToken,
  hashQrToken,
  encryptToken,
  decryptToken,
  isValidTokenFormat,
} from '@/lib/qr-security';

const OLD_ENV = { ...process.env };

beforeEach(() => {
  process.env = { ...OLD_ENV };
  delete process.env.QR_SECRET;
  delete process.env.NODE_ENV;
});

afterEach(() => {
  process.env = { ...OLD_ENV };
});

describe('generateQrToken', () => {
  it('produces a 64-character hex token (256 bits)', () => {
    const token = generateQrToken();
    expect(token).toMatch(/^[a-f0-9]{64}$/);
  });

  it('never repeats', () => {
    const seen = new Set();
    for (let i = 0; i < 1000; i += 1) seen.add(generateQrToken());
    expect(seen.size).toBe(1000);
  });

  it('passes format validation', () => {
    expect(isValidTokenFormat(generateQrToken())).toBe(true);
  });
});

describe('hashQrToken', () => {
  it('is deterministic', () => {
    const token = generateQrToken();
    expect(hashQrToken(token)).toBe(hashQrToken(token));
  });

  it('is one-way: a different token hashes differently', () => {
    expect(hashQrToken('a')).not.toBe(hashQrToken('b'));
  });

  it('never contains the raw token', () => {
    const token = generateQrToken();
    expect(hashQrToken(token)).not.toContain(token);
  });

  it('matches a reference SHA-256 hex digest', () => {
    const { createHash } = require('crypto');
    expect(hashQrToken('abc')).toBe(createHash('sha256').update('abc').digest('hex'));
  });
});

describe('encryptToken / decryptToken', () => {
  it('round-trips a token', () => {
    const token = generateQrToken();
    const payload = encryptToken(token);
    expect(decryptToken(payload)).toBe(token);
  });

  it('uses a fresh IV: two encryptions of the same token differ', () => {
    const token = generateQrToken();
    expect(encryptToken(token)).not.toBe(encryptToken(token));
  });

  it('does not leak the token in the ciphertext (UTF-8 encode check)', () => {
    const token = generateQrToken();
    const payload = encryptToken(token);
    const buffered = Buffer.from(payload, 'base64').toString('utf8');
    expect(buffered.includes(token.slice(0, 16))).toBe(false);
  });

  it('rejects tampered payloads', () => {
    const payload = Buffer.from(encryptToken(generateQrToken()), 'base64');
    payload[payload.length - 1] ^= 0xff; // flip a bit in the ciphertext
    expect(() => decryptToken(payload.toString('base64'))).toThrow();
  });

  it('rejects truncated payloads', () => {
    expect(() => decryptToken('aGVsbG8=')).toThrow();
    expect(() => decryptToken('')).toThrow();
  });

  it('throws when QR_SECRET is missing in production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => encryptToken(generateQrToken())).toThrow(/QR_SECRET/);
    expect(() => decryptToken(Buffer.from('x').toString('base64'))).toThrow(/QR_SECRET/);
  });

  it('accepts a 32-byte base64 secret verbatim', () => {
    process.env.QR_SECRET = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
    const token = generateQrToken();
    expect(decryptToken(encryptToken(token))).toBe(token);
  });

  it('accepts an arbitrary secret normalized to 256 bits', () => {
    process.env.QR_SECRET = 'uma-frase-secreta-muito-longa-e-complexa-para-teste';
    const token = generateQrToken();
    expect(decryptToken(encryptToken(token))).toBe(token);
  });
});

describe('isValidTokenFormat', () => {
  it('accepts real tokens', () => {
    expect(isValidTokenFormat(generateQrToken())).toBe(true);
  });

  it('rejects malformed input', () => {
    expect(isValidTokenFormat('')).toBe(false);
    expect(isValidTokenFormat(null)).toBe(false);
    expect(isValidTokenFormat(123)).toBe(false);
    expect(isValidTokenFormat(undefined)).toBe(false);
    expect(isValidTokenFormat('short')).toBe(false);
    expect(isValidTokenFormat('a'.repeat(300))).toBe(false);
    expect(isValidTokenFormat('xyz'.repeat(20))).toBe(false); // non-hex
    expect(isValidTokenFormat(`/${'ab'.repeat(20)}`)).toBe(false); // URL-looking
  });
});