export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { createClient } from '@/utils/supabase/server';
import PublicSiteClient from '@/components/public/PublicSiteClient';
import {
  DEFAULT_PUBLIC_SITE_CONFIG,
  PUBLIC_SITE_CONFIG_KEY,
  mergePublicSiteConfig,
} from '@/lib/publicSiteDefaults';

export default async function Home() {
  let config = DEFAULT_PUBLIC_SITE_CONFIG;
  let gymLogo = null;
  let plans = [];

  try {
    const [settings, dbPlans] = await Promise.all([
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

    config = mergePublicSiteConfig(settingsMap[PUBLIC_SITE_CONFIG_KEY], settingsMap);
    gymLogo = settingsMap.gym_logo || null;
    plans = dbPlans.map((plan) => ({
      ...plan,
      price: Number(plan.price),
    }));
  } catch (error) {
    console.error('Error loading public site on /:', error);
  }

  if (config.enabled === false) {
    const supabase = createClient();
    const {
      data: { user },
    } = (await supabase?.auth?.getUser()) || { data: { user: null } };

    if (user) {
      redirect('/dashboard');
    }
    redirect('/login');
  }

  return <PublicSiteClient config={config} gymLogo={gymLogo} plans={plans} />;
}
