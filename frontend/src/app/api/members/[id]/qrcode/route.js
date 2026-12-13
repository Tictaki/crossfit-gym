export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth, isStaff } from '@/lib/auth';
import { generateQrToken, hashQrToken, encryptToken, decryptToken } from '@/lib/qr-security';
import QRCode from 'qrcode';
import { getCreditState } from '@/lib/credits';

function forbidden(user) {
  if (!user || (user.role !== 'ADMIN' && user.role !== 'RECEPTIONIST')) {
    return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
  }
  return null;
}

async function renderQr(credential) {
  if (credential.tokenEnc) {
    const token = decryptToken(credential.tokenEnc);
    const qrCode = await QRCode.toDataURL(token);
    return { qrCode, hasCredential: true, issuedAt: credential.createdAt, active: credential.active };
  }
  return { qrCode: null, hasCredential: false, issuedAt: null, active: false };
}

// View the member's active permanent QR card (does NOT re-issue automatically).
export async function GET(request, { params }) {
  let user;
  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const member = await prisma.member.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        name: true,
        photo: true,
        email: true,
        plan: { select: { name: true } },
        expirationDate: true,
        status: true,
      },
    });
    if (!member) return NextResponse.json({ error: 'Member not found' }, { status: 404 });
    if (!isStaff(user) && member.email?.toLowerCase() !== user.email?.toLowerCase()) {
      return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
    }

    const credits = await getCreditState(prisma, member.id);
    const cardMember = { ...member, credits };

    const credential = await prisma.qrCredential.findFirst({
      where: { memberId: member.id, type: 'PERMANENT', active: true },
      orderBy: { createdAt: 'desc' },
    });

    if (!credential) {
      return NextResponse.json({
        memberId: member.id,
        memberName: member.name,
        hasCredential: false,
        qrCode: null,
        member: cardMember,
        credits,
      });
    }

    const card = await renderQr(credential);
    return NextResponse.json({
      memberId: member.id,
      memberName: member.name,
      ...card,
      member: cardMember,
      credits,
    });
  } catch (error) {
    console.error('Error viewing QR code:', error);
    return NextResponse.json({ error: 'Failed to load QR code' }, { status: 500 });
  }
}

// Issue a new permanent credential for the member. Any previous active
// credential is revoked. Authorized operation — never triggered implicitly.
export async function POST(request, { params }) {
  let user;
  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  const denied = forbidden(user);
  if (denied) return denied;

  try {
    const member = await prisma.member.findUnique({ where: { id: params.id }, select: { id: true, name: true } });
    if (!member) return NextResponse.json({ error: 'Member not found' }, { status: 404 });

    const token = generateQrToken();

    await prisma.$transaction(async (tx) => {
      await tx.qrCredential.updateMany({
        where: { memberId: member.id, active: true },
        data: { active: false, revokedAt: new Date() },
      });
      await tx.qrCredential.create({
        data: {
          memberId: member.id,
          tokenHash: hashQrToken(token),
          tokenEnc: encryptToken(token),
          type: 'PERMANENT',
        },
      });
    });

    const qrCode = await QRCode.toDataURL(token);
    const credits = await getCreditState(prisma, member.id);
    return NextResponse.json({
      memberId: member.id,
      memberName: member.name,
      hasCredential: true,
      qrCode,
      issuedAt: new Date(),
      credits,
    });
  } catch (error) {
    console.error('Error issuing QR code:', error);
    return NextResponse.json({ error: 'Failed to issue QR code' }, { status: 500 });
  }
}

// Revoke the member's active permanent credential. Authorized operation.
export async function DELETE(request, { params }) {
  let user;
  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  const denied = forbidden(user);
  if (denied) return denied;

  try {
    const result = await prisma.qrCredential.updateMany({
      where: { memberId: params.id, active: true },
      data: { active: false, revokedAt: new Date() },
    });
    return NextResponse.json({ revoked: result.count > 0 });
  } catch (error) {
    console.error('Error revoking QR code:', error);
    return NextResponse.json({ error: 'Failed to revoke QR code' }, { status: 500 });
  }
}