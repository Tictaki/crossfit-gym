export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { randomUUID } from 'crypto';

// Issues a fresh, unpredictable and short-lived pairing token for the remote
// scanner. Rooms keyed by user id (predictable) are no longer used.
const ROOM_TTL_MS = 30 * 60 * 1000;

export async function GET() {
  let user;
  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  return NextResponse.json({
    roomId: randomUUID(),
    expiresAt: new Date(Date.now() + ROOM_TTL_MS).toISOString(),
    issuedTo: user.id,
  });
}