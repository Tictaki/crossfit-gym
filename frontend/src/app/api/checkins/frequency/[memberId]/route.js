export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { guardStaff } from '@/lib/auth';

export async function GET(request, { params }) {
  { const auth = await guardStaff(); if (auth instanceof NextResponse) return auth; }
  try {
    const { searchParams } = request.nextUrl;
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const where = { memberId: params.memberId };
    if (startDate || endDate) {
      where.checkinDatetime = {};
      if (startDate) where.checkinDatetime.gte = new Date(startDate);
      if (endDate) where.checkinDatetime.lte = new Date(endDate);
    }
    const checkins = await prisma.checkin.findMany({ where, orderBy: { checkinDatetime: 'desc' } });
    const byDate = {};
    checkins.forEach(c => { const d = c.checkinDatetime.toISOString().split('T')[0]; byDate[d] = (byDate[d] || 0) + 1; });
    return NextResponse.json({ total: checkins.length, byDate, checkins });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch frequency report' }, { status: 500 });
  }
}
