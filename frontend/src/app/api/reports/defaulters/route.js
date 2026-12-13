export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { guardStaff } from '@/lib/auth';

export async function GET() {
  { const auth = await guardStaff(); if (auth instanceof NextResponse) return auth; }
  try {
    const today = new Date();
    const defaulters = await prisma.member.findMany({
      where: { status: 'INACTIVE', expirationDate: { lt: today } },
      include: { plan: true },
      orderBy: { expirationDate: 'asc' }
    });
    return NextResponse.json(defaulters);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch defaulters report' }, { status: 500 });
  }
}
