export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { notify } from '@/lib/notifier';
import { replaceFile, deleteFile } from '@/lib/storage';
import { getCreditState } from '@/lib/credits';

export async function GET(request, { params }) {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }

  try {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

    const [member, creditState, monthCheckinsCount, creditTotals] = await Promise.all([
      prisma.member.findUnique({
        where: { id: params.id },
        include: {
          plan: true,
          payments: { include: { plan: true, user: { select: { name: true } } }, orderBy: { paymentDate: 'desc' } },
          checkins: { orderBy: { checkinDatetime: 'desc' }, take: 200 }
        }
      }),
      getCreditState(prisma, params.id, now),
      prisma.checkin.count({ where: { memberId: params.id, checkinDatetime: { gte: monthStart, lt: monthEnd } } }),
      prisma.memberCreditBatch.aggregate({
        where: { memberId: params.id, expiresAt: { gt: now } },
        _sum: { creditsGranted: true, creditsUsed: true },
      }),
    ]);

    if (!member) return NextResponse.json({ error: 'Member not found' }, { status: 404 });
    if (user.role === 'MEMBER' && member.email !== user.email) {
      return NextResponse.json({ error: 'Acesso negado' }, { status: 403 });
    }

    const granted = creditTotals._sum?.creditsGranted ?? 0;
    const used = creditTotals._sum?.creditsUsed ?? 0;

    return NextResponse.json({
      ...member,
      creditState: {
        ...creditState,
        granted,
        used,
        monthCheckinsCount,
      },
    });
  } catch (error) {
    console.error('Error fetching member:', error);
    return NextResponse.json({ error: 'Erro ao carregar membro', message: error.message }, { status: 500 });
  }
}

// Helper to get current member photo URL for replacement
async function getMemberPhotoUrl(id) {
  const m = await prisma.member.findUnique({ where: { id }, select: { photo: true } });
  return m?.photo;
}

export async function PUT(request, { params }) {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }

  try {
    const contentType = request.headers.get('content-type') || '';
    let body, photoUrl;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      body = Object.fromEntries(formData.entries());
      const photoFile = formData.get('photo');
      if (photoFile && photoFile.size > 0) {
        try {
          const oldPhotoUrl = await getMemberPhotoUrl(params.id);
          photoUrl = await replaceFile(oldPhotoUrl, photoFile, 'members', photoFile.name);
        } catch (uploadError) {
          console.error('Photo replacement failed:', uploadError);
          throw new Error('Erro ao atualizar a foto do membro.');
        }
      }
    } else {
      body = await request.json();
    }

    const { name, phone, whatsapp, email, birthDate, gender, notes, enrollmentDate, startDate, expirationDate } = body;
    const updateData = {
      name, phone, whatsapp: whatsapp || null, email: email === '' ? null : email,
      birthDate: birthDate ? new Date(birthDate) : undefined, gender, notes,
      enrollmentDate: enrollmentDate ? new Date(enrollmentDate) : undefined,
      startDate: startDate ? new Date(startDate) : undefined,
      expirationDate: expirationDate ? new Date(expirationDate) : undefined
    };
    if (photoUrl !== undefined && photoUrl !== null) updateData.photo = photoUrl;

    const member = await prisma.member.update({ where: { id: params.id }, data: updateData, include: { plan: true } });
    await notify({ action: 'UPDATE', message: `Dados do membro atualizados: ${member.name}`, actorId: user.id, entity: 'MEMBER', entityId: member.id });
    return NextResponse.json(member);
  } catch (error) {
    console.error('Error updating member:', error);
    return NextResponse.json({ error: 'Failed to update member' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  let user;
  try { user = await requireAuth(); } catch { return NextResponse.json({ error: 'Authentication required' }, { status: 401 }); }

  try {
    const { id } = params;
    const member = await prisma.member.findUnique({ where: { id }, select: { photo: true } });
    
    await prisma.$transaction(async (tx) => {
      await tx.checkin.deleteMany({ where: { memberId: id } });
      await tx.payment.deleteMany({ where: { memberId: id } });
      await tx.member.delete({ where: { id } });
    });

    if (member?.photo) {
      await deleteFile(member.photo, 'members');
    }

    await notify({ action: 'DELETE', message: `Membro eliminado permanentemente: ID #${id.substring(0, 8)}`, actorId: user.id, entity: 'MEMBER', entityId: id });
    return NextResponse.json({ message: 'Membro eliminado com sucesso' });
  } catch (error) {
    console.error('Error deleting member:', error);
    return NextResponse.json({ error: 'Erro ao eliminar membro' }, { status: 500 });
  }
}
