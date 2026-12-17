export const PUBLIC_SITE_CONFIG_KEY = 'public_site_config';
export const PUBLIC_SITE_BOOKINGS_KEY = 'public_site_bookings';
export const PENDING_ENROLLMENTS_KEY = 'pending_plan_enrollments';

export const DEFAULT_PUBLIC_SITE_CONFIG = {
  enabled: true,
  brandName: 'CROSSTRAINING GYM',
  phone: '+258 84 000 0000',
  whatsapp: '258840000000',
  email: 'contacto@crosstraininggym.co.mz',
  address: 'Av. Julius Nyerere, Maputo',
  scheduleSummary: 'Seg – Sex: 05:30 – 21:00 • Sáb: 07:00 – 14:00',

  // Section 1: Hero
  heroWord1: 'Força.',
  heroWord2: 'Disciplina.',
  heroWord3: 'Resultado.',
  heroSub1: 'Treina com especialistas e método comprovado',
  heroSub2: 'Entra na box e conquista a tua vitória',
  heroSub3: 'Domina cada movimento, supera os teus limites',
  heroImage:
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1920&q=85',
  heroSlides: [
    {
      image:
        'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1920&q=85',
      eyebrow: 'Treino de Alta Intensidade',
      title: 'Cada repetição conta.',
      subtitle: 'WODs exigentes desenhados para superar os teus limites.',
    },
    {
      image:
        'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1920&q=85',
      eyebrow: 'Força & Técnica',
      title: 'Domina cada movimento.',
      subtitle: 'Coaches certificados ao teu lado em todas as séries.',
    },
    {
      image:
        'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1920&q=85',
      eyebrow: 'Comunidade Imparável',
      title: 'Treina com quem te empurra.',
      subtitle: 'Uma box onde a disciplina se partilha todos os dias.',
    },
    {
      image:
        'https://images.unsplash.com/photo-1599058945522-28d584b6f0ff?auto=format&fit=crop&w=1920&q=85',
      eyebrow: 'Resultados Reais',
      title: 'A tua próxima vitória começa hoje.',
      subtitle: 'Equipamento de competição e metodologia comprovada.',
    },
  ],
  heroSlideInterval: 6000,
  heroCardTitle: 'O Teu Espaço',
  heroCardImage:
    'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=600&q=80',
  heroStat1Value: '2.8k',
  heroStat1Label: 'Membros',
  heroStat2Value: '4.8',
  heroStat2Label: 'Avaliações positivas',
  heroTagline: 'A tua jornada começa aqui',
  heroHeadline: 'Supera os teus limites connosco',
  heroDescription:
    'Do iniciante ao avançado, treinos desenhados para elevar a tua performance e ultrapassar os teus objetivos.',
  heroSecondaryCtaText: 'VER VÍDEO',
  heroReviewCount: '1.7k',
  heroServiceTags: [
    'Personal Training',
    'Força',
    'Aulas em Grupo',
    'Funcional',
    'Cardio',
    'Mobilidade',
  ],
  founderName: 'Carlos Matusse',
  founderBio: 'Atleta de alta performance, campeão nacional e Head Coach fundador da box.',
  heroCtaText: 'RESERVAR AULA',

  // Section 2: Energy Statement
  energyEyebrow:
    'Do equipamento à recuperação, trabalhamos com o melhor para elevar a tua performance.',
  energyTitle: 'SENTE A VERDADEIRA ENERGIA DO CROSSTRAINING',
  energyDescription:
    'Intenso, técnico e desafiador. Quer pretendas dominar levantamentos olímpicos, queimar calorias num WOD exigente ou treinar com uma comunidade imparável, a nossa box está pronta para o teu próximo treino.',
  energyImage:
    'https://images.unsplash.com/photo-1517963879433-6ad2b056d712?auto=format&fit=crop&w=1920&q=85',
  energyCtaText: 'MARCAR TREINO',
  aboutStats: [
    { value: '12+', label: 'Anos de excelência' },
    { value: '2.8k', label: 'Membros' },
    { value: '60+', label: 'Aulas semanais' },
    { value: '117+', label: 'Coaches especialistas' },
  ],
  servicesEyebrow: 'Serviços',
  servicesTitle: 'OS NOSSOS SERVIÇOS',
  servicesSubtitle:
    'Tudo o que precisas para treinar com propósito, técnica e acompanhamento de elite.',

  // Section 3: Coaches
  coachesEyebrow: 'Coaches',
  coachesTitle: 'TREINA COMO UM PRO',
  coachesFooterTagline: 'TREINA COMO UM CAMPEÃO',
  coaches: [
    {
      id: 'coach-1',
      name: 'Rafael Mendes',
      specialty: 'Head Coach • Halterofilismo',
      hours: '9.000h',
      hoursLabel: 'em box',
      students: '700+',
      studentsLabel: 'atletas',
      badge1: 'x21',
      badge1Label: 'Competições',
      badge2: 'x4',
      badge2Label: 'Certificações L2',
      image:
        'https://images.unsplash.com/photo-1567013127542-490d757e51fc?auto=format&fit=crop&w=1200&q=85',
    },
    {
      id: 'coach-2',
      name: 'Tiago Costa',
      specialty: 'Coach • Ginástica & Metcon',
      hours: '5.000h',
      hoursLabel: 'em box',
      students: '300+',
      studentsLabel: 'atletas',
      badge1: 'x14',
      badge1Label: 'Pódios',
      badge2: 'x3',
      badge2Label: 'Especialidades',
      image:
        'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=1200&q=85',
    },
    {
      id: 'coach-3',
      name: 'Sofia Neves',
      specialty: 'Coach • Mobilidade & Endurance',
      hours: '4.200h',
      hoursLabel: 'em box',
      students: '450+',
      studentsLabel: 'atletas',
      badge1: 'x11',
      badge1Label: 'Eventos',
      badge2: 'x5',
      badge2Label: 'Certificações',
      image:
        'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=85',
    },
  ],

  // Section 4: Spaces / Areas (inspired by Court Black / Elevate Your Padel Game)
  spacesSelectorLabel: 'ESCOLHE O TEU ESPAÇO',
  spacesCtaText: 'RESERVAR AULA',
  spaces: [
    {
      id: 'space-1',
      name: 'BOX PRINCIPAL',
      headlineWords: ['Eleva', 'O Teu', 'Treino', 'Diário'],
      description:
        'Área ampla com rigs oficiais, barras olímpicas calibradas e piso de absorção de impacto para WODs de alta intensidade.',
      image:
        'https://images.unsplash.com/photo-1534258936925-c58bed479fcb?auto=format&fit=crop&w=1920&q=85',
    },
    {
      id: 'space-2',
      name: 'ZONA OLÍMPICA',
      headlineWords: ['Força', 'Técnica', 'Em Cada', 'Carga'],
      description:
        'Plataformas dedicadas de levantamento de peso olímpico, discos competitivos e acompanhamento técnico personalizado.',
      image:
        'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=1920&q=85',
    },
    {
      id: 'space-3',
      name: 'ARENA METCON',
      headlineWords: ['Supera', 'Os Teus', 'Limites', 'Hoje'],
      description:
        'Ergómetros Concept2, Assault Bikes, trenós e pista de sprint preparados para condicionamento metabólico extremo.',
      image:
        'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=1920&q=85',
    },
  ],

  // Section 5: Plans
  plansEyebrow: 'Planos',
  plansTitle: 'ESCOLHE O TEU PLANO',
  plansSubtitle:
    'Planos flexíveis sincronizados em tempo real com a nossa recepção. Começa hoje mesmo.',
  featuredPlanId: '',

  // Section 6: Events
  eventsEyebrow: 'Eventos & Comunidade',
  eventsTitle: 'PRÓXIMOS DESAFIOS NA BOX',
  events: [
    {
      id: 'event-1',
      title: 'Desafio interno WOD Sábado',
      date: 'Todos os Sábados',
      time: '08:30',
      category: 'Comunidade',
      description: 'Treino em equipas aberto a todos os níveis seguido de convívio na box.',
    },
    {
      id: 'event-2',
      title: 'Workshop de Levantamento Olímpico',
      date: 'Último Sábado do Mês',
      time: '10:30',
      category: 'Técnica',
      description: 'Sessão intensiva de Snatch e Clean & Jerk com os nossos Head Coaches.',
    },
  ],
};

const HERO_SLIDE_LIMIT = 6;

function normalizeHeroSlideInterval(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_PUBLIC_SITE_CONFIG.heroSlideInterval;
  return Math.min(15000, Math.max(3000, Math.round(parsed)));
}

function normalizeHeroSlides(rawSlides, fallbackImage, fallbackTagline) {
  const defaults = DEFAULT_PUBLIC_SITE_CONFIG.heroSlides || [];
  const candidates = Array.isArray(rawSlides)
    ? rawSlides
        .filter((slide) => slide && typeof slide.image === 'string' && slide.image.trim())
        .slice(0, HERO_SLIDE_LIMIT)
    : [];

  if (candidates.length > 0) {
    return candidates.map((slide) => ({
      image: slide.image.trim(),
      eyebrow: String(slide.eyebrow || '').trim(),
      title: String(slide.title || '').trim(),
      subtitle: String(slide.subtitle || '').trim(),
    }));
  }

  const primaryImage =
    typeof fallbackImage === 'string' && fallbackImage.trim()
      ? fallbackImage.trim()
      : defaults[0]?.image || DEFAULT_PUBLIC_SITE_CONFIG.heroImage;
  const primaryDefaults = defaults.find((slide) => slide.image === primaryImage) || defaults[0] || {};
  const primarySlide = {
    image: primaryImage,
    eyebrow: primaryDefaults.eyebrow || '',
    title: fallbackTagline || primaryDefaults.title || '',
    subtitle: primaryDefaults.subtitle || '',
  };
  const remaining = defaults
    .filter((slide) => slide.image !== primaryImage)
    .slice(0, HERO_SLIDE_LIMIT - 1);

  return [primarySlide, ...remaining];
}

export function mergePublicSiteConfig(rawConfig, settingsMap = {}) {
  const parsed =
    typeof rawConfig === 'string'
      ? safeJsonParse(rawConfig, {})
      : rawConfig && typeof rawConfig === 'object'
        ? rawConfig
        : {};

  return {
    ...DEFAULT_PUBLIC_SITE_CONFIG,
    brandName: settingsMap.gym_name || parsed.brandName || DEFAULT_PUBLIC_SITE_CONFIG.brandName,
    ...parsed,
    heroSlides: normalizeHeroSlides(
      parsed.heroSlides,
      parsed.heroImage,
      parsed.heroTagline
    ),
    heroSlideInterval: normalizeHeroSlideInterval(parsed.heroSlideInterval),
    heroServiceTags:
      Array.isArray(parsed.heroServiceTags) && parsed.heroServiceTags.length > 0
        ? parsed.heroServiceTags.map((tag) => String(tag || '').trim()).filter(Boolean)
        : DEFAULT_PUBLIC_SITE_CONFIG.heroServiceTags,
    aboutStats:
      Array.isArray(parsed.aboutStats) && parsed.aboutStats.length > 0
        ? parsed.aboutStats.map((stat) => ({
            value: String(stat?.value || '').trim(),
            label: String(stat?.label || '').trim(),
          }))
        : DEFAULT_PUBLIC_SITE_CONFIG.aboutStats,
    coaches: Array.isArray(parsed.coaches) ? parsed.coaches : DEFAULT_PUBLIC_SITE_CONFIG.coaches,
    spaces:
      Array.isArray(parsed.spaces) && parsed.spaces.length > 0
        ? parsed.spaces
        : DEFAULT_PUBLIC_SITE_CONFIG.spaces,
    events: Array.isArray(parsed.events) ? parsed.events : DEFAULT_PUBLIC_SITE_CONFIG.events,
  };
}

export function safeJsonParse(value, fallback) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

