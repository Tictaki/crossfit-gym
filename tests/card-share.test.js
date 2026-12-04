import { describe, it, expect } from 'vitest';
import { createCardShareToken, verifyCardShareToken } from '@/lib/qr-security';

describe('card share token', () => {
  it('creates a token that verifies back to the member id', () => {
    const { token, expiresAt } = createCardShareToken('member-123');
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(verifyCardShareToken(token)).toBe('member-123');
  });

  it('rejects a tampered signature', () => {
    const { token } = createCardShareToken('member-123');
    const [payload, signature] = token.split('.');
    const tampered = `${payload}.${signature.slice(0, -1)}${signature.slice(-1) === 'A' ? 'B' : 'A'}`;
    expect(verifyCardShareToken(tampered)).toBeNull();
  });

  it('rejects a token for a different member when the payload is changed', () => {
    const { token } = createCardShareToken('member-123');
    const [, signature] = token.split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ m: 'member-999', e: Math.floor(Date.now() / 1000) + 60 }), 'utf8').toString('base64url');
    expect(verifyCardShareToken(`${forgedPayload}.${signature}`)).toBeNull();
  });

  it('rejects an expired token', () => {
    const { token } = createCardShareToken('member-123', -10);
    expect(verifyCardShareToken(token)).toBeNull();
  });

  it('rejects malformed input', () => {
    expect(verifyCardShareToken(null)).toBeNull();
    expect(verifyCardShareToken('')).toBeNull();
    expect(verifyCardShareToken('onlypayload')).toBeNull();
    expect(verifyCardShareToken('a.b.c')).toBeNull();
  });
});
