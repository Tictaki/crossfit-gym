export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import {
  PUBLIC_SITE_CONFIG_KEY,
  mergePublicSiteConfig,
} from '@/lib/publicSiteDefaults';

export async function GET() {
  try {
    const [settings, plans] = await Promise.all([
      prisma.setting.findMany({
        where: { key: { in: [PUBLIC_SITE_CONFIG_KEY, 'gym_name', 'gym_logo'] } },
      }),
      prisma.plan.findMany({
        where: { status: true },
        orderBy: { price: 'asc' },
        select: {
          id: true,
          name: true,
          price: true,
          durationDays: true,
          creditsPerPeriod: true,
          creditValidityDays: true,
          description: true,
        },
      }),
    ]);

    const settingsMap = settings.reduce((acc, item) => {
      acc[item.key] = item.value;
      return acc;
    }, {});

    const config = mergePublicSiteConfig(settingsMap[PUBLIC_SITE_CONFIG_KEY], settingsMap);

    const serializedPlans = plans.map((plan) => ({
      ...plan,
      price: Number(plan.price),
    }));

    return NextResponse.json({
      config,
      gymLogo: settingsMap.gym_logo || null,
      plans: serializedPlans,
    });
  } catch (error) {
    console.error('Error fetching public site data:', error);
    return NextResponse.json(
      { error: 'Falha ao carregar dados do site público' },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  let user;
  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Apenas administradores podem gerir o site público' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const merged = mergePublicSiteConfig(body);

    await prisma.setting.upsert({
      where: { key: PUBLIC_SITE_CONFIG_KEY },
      update: { value: JSON.stringify(merged) },
      create: { key: PUBLIC_SITE_CONFIG_KEY, value: JSON.stringify(merged) },
    });

    return NextResponse.json({ config: merged });
  } catch (error) {
    console.error('Error saving public site config:', error);
    return NextResponse.json(
      { error: 'Falha ao guardar configuração do site público' },
      { status: 500 }
    );
  }
}

