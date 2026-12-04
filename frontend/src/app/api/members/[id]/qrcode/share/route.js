export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { createCardShareToken } from '@/lib/qr-security';

function getPublicOrigin(request) {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '');
  if (configured) return configured;

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto') || 'https';
  if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    return `${proto}://${host}`;
  }
  return new URL(request.url).origin;
}

// Creates a short-lived, signed link to the member's public digital card.
// The link is meant to be sent to the member (for example via WhatsApp).
export async function GET(request, { params }) {
  let user;
  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!user || (user.role !== 'ADMIN' && user.role !== 'RECEPTIONIST')) {
    return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
  }

  try {
    const member = await prisma.member.findUnique({
      where: { id: params.id },
      select: { id: true, name: true, phone: true, whatsapp: true },
    });
    if (!member) return NextResponse.json({ error: 'Member not found' }, { status: 404 });

    const credential = await prisma.qrCredential.findFirst({
      where: { memberId: member.id, type: 'PERMANENT', active: true },
      select: { id: true },
    });
    if (!credential) {
      return NextResponse.json({ error: 'Member has no active card' }, { status: 409 });
    }

    const { token, expiresAt } = createCardShareToken(member.id);
    const origin = getPublicOrigin(request);

    return NextResponse.json({
      url: `${origin}/card/${token}`,
      expiresAt,
      memberId: member.id,
      memberName: member.name,
      phone: member.whatsapp || member.phone || null,
    });
  } catch (error) {
    console.error('Error creating card share link:', error);
    return NextResponse.json({ error: 'Failed to create share link' }, { status: 500 });
  }
}
