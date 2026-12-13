export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import { guardStaff } from '@/lib/auth';
import { randomUUID } from 'crypto';

// Issues a fresh, unpredictable and short-lived pairing token for the remote
// scanner. Rooms keyed by user id (predictable) are no longer used.
const ROOM_TTL_MS = 30 * 60 * 1000;

export async function GET() {
  const auth = await guardStaff();
  if (auth instanceof NextResponse) return auth;
  const user = auth;

  return NextResponse.json({
    roomId: randomUUID(),
    expiresAt: new Date(Date.now() + ROOM_TTL_MS).toISOString(),
    issuedTo: user.id,
  });
}