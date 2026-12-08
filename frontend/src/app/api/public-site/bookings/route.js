export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { PUBLIC_SITE_BOOKINGS_KEY, safeJsonParse } from '@/lib/publicSiteDefaults';

const MAX_BOOKINGS = 200;

async function readBookings() {
  const row = await prisma.setting.findUnique({
    where: { key: PUBLIC_SITE_BOOKINGS_KEY },
    select: { value: true },
  });
  const list = safeJsonParse(row?.value, []);
  return Array.isArray(list) ? list : [];
}

async function writeBookings(list) {
  const trimmed = list.slice(0, MAX_BOOKINGS);
  await prisma.setting.upsert({
    where: { key: PUBLIC_SITE_BOOKINGS_KEY },
    update: { value: JSON.stringify(trimmed) },
    create: { key: PUBLIC_SITE_BOOKINGS_KEY, value: JSON.stringify(trimmed) },
  });
  return trimmed;
}

export async function GET() {
  try {
    await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const bookings = await readBookings();
    return NextResponse.json(bookings);
  } catch (error) {
    console.error('Error fetching bookings:', error);
    return NextResponse.json({ error: 'Falha ao carregar pedidos' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim();
    const type = String(body.type || 'Aula Experimental').trim();
    const target = String(body.target || '').trim();
    const preferredDate = String(body.preferredDate || '').trim();
    const notes = String(body.notes || '').trim();

    if (!name || !phone) {
      return NextResponse.json(
        { error: 'Nome e telefone/WhatsApp são obrigatórios.' },
        { status: 400 }
      );
    }

    const booking = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      phone,
      email,
      type,
      target,
      preferredDate,
      notes,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    const existing = await readBookings();
    await writeBookings([booking, ...existing]);

    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    console.error('Error creating booking:', error);
    return NextResponse.json({ error: 'Falha ao registar pedido' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const { id, status } = await request.json();
    if (!id || !['PENDING', 'CONTACTED', 'DONE'].includes(status)) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
    }

    const existing = await readBookings();
    const updated = existing.map((item) => (item.id === id ? { ...item, status } : item));
    await writeBookings(updated);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating booking:', error);
    return NextResponse.json({ error: 'Falha ao atualizar pedido' }, { status: 500 });
  }
}

export async function DELETE(request) {
  let user;
  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  try {
    const id = request.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID obrigatório' }, { status: 400 });
    }

    const existing = await readBookings();
    const filtered = existing.filter((item) => item.id !== id);
    await writeBookings(filtered);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting booking:', error);
    return NextResponse.json({ error: 'Falha ao remover pedido' }, { status: 500 });
  }
}

