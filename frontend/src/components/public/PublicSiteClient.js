'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  PhoneIcon,
  ArrowUpRightIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  TrophyIcon,
  AcademicCapIcon,
  Bars3Icon,
  XMarkIcon,
  CalendarDaysIcon,
  MapPinIcon,
  ClockIcon,
  CheckIcon,
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
  ArrowLeftStartOnRectangleIcon,
  Cog6ToothIcon,
  Squares2X2Icon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline';
import { Dumbbell, MapPin } from 'lucide-react';
import BrandDotMark from './BrandDotMark';
import BookingModal from './BookingModal';
import { DropdownNavigation } from '@/components/ui/dropdown-navigation';
import { getImageUrl } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

export default function PublicSiteClient({ config, gymLogo, plans = [] }) {
  const router = useRouter();
  const [activeSpaceIndex, setActiveSpaceIndex] = useState(0);
  const [activeHeroSlideIndex, setActiveHeroSlideIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bookingState, setBookingState] = useState({
    open: false,
    type: 'Aula Experimental',
    target: '',
  });
  const [user, setUser] = useState(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const coachesTrackRef = useRef(null);
  const userMenuRef = useRef(null);
  const userMenuButtonRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    const loadUser = async () => {
      // Public site must never force auth/redirect. Only check session when a local session hint exists.
      let hasLocalSession = false;
      try {
        const stored = localStorage.getItem('user');
        const token = localStorage.getItem('token');
        hasLocalSession = Boolean(stored || token);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (mounted && parsed) setUser(parsed);
        }
      } catch {}

      if (!hasLocalSession) return;

      try {
        const res = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        if (!mounted) return;
        if (!res.ok) {
          // Invalid/expired session: clear local hints but keep public site accessible.
          setUser(null);
          localStorage.removeItem('user');
          localStorage.removeItem('token');
          return;
        }
        const data = await res.json().catch(() => null);
        const me = data?.user;
        if (me) {
          setUser(me);
          localStorage.setItem('user', JSON.stringify(me));
        } else {
          setUser(null);
          localStorage.removeItem('user');
          localStorage.removeItem('token');
        }
      } catch {
        // keep local user fallback if API check fails transiently
      }
    };
    loadUser();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    function handleClickOutside(event) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        userMenuButtonRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {
      console.error('Logout error:', e);
    }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    router.refresh();
  };

  const spaces = config.spaces?.length ? config.spaces : [];
  const activeSpace = spaces[activeSpaceIndex] || spaces[0];
  const coaches = config.coaches || [];
  const events = config.events || [];
  const heroSlides = (Array.isArray(config.heroSlides) ? config.heroSlides : []).filter(
    (slide) => slide && typeof slide.image === 'string' && slide.image.trim()
  );
  const heroSlideCount = heroSlides.length;
  const activeHeroSlide = heroSlides[activeHeroSlideIndex] || heroSlides[0] || null;

  useEffect(() => {
    setActiveHeroSlideIndex((prev) => (prev >= heroSlideCount ? 0 : prev));
  }, [heroSlideCount]);

  useEffect(() => {
    if (heroSlideCount <= 1 || heroPaused) return undefined;
    const intervalMs = Math.min(
      15000,
      Math.max(3000, Number(config.heroSlideInterval) || 6000)
    );
    const timer = window.setInterval(() => {
      setActiveHeroSlideIndex((prev) => (prev + 1) % heroSlideCount);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [heroSlideCount, heroPaused, config.heroSlideInterval]);

  const goToHeroSlide = (index) => {
    if (heroSlideCount === 0) return;
    setActiveHeroSlideIndex(((index % heroSlideCount) + heroSlideCount) % heroSlideCount);
  };

  const openBooking = (type = 'Aula Experimental', target = '') => {
    setBookingState({ open: true, type, target });
  };

  const scrollCoaches = (direction) => {
    if (!coachesTrackRef.current) return;
    const container = coachesTrackRef.current;
    const step = Math.max(container.clientWidth * 0.6, 360);
    container.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  };

  const cycleSpace = () => {
    if (spaces.length <= 1) return;
    setActiveSpaceIndex((prev) => (prev + 1) % spaces.length);
  };

  const spaceHeadlineWords = Array.isArray(activeSpace?.headlineWords)
    ? activeSpace.headlineWords
    : String(activeSpace?.headlineWords || 'Eleva O Teu Treino Diário').split(' ');

  return (
    <div className="min-h-screen bg-black text-white selection:bg-primary-500 selection:text-white overflow-x-hidden relative z-10">
      {/* =====================================================================
          1. HERO SECTION (100% inspired by reference top fold)
         ===================================================================== */}
      <section
        className="relative min-h-[94vh] flex flex-col justify-between overflow-hidden bg-black"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onFocusCapture={() => setHeroPaused(true)}
        onBlurCapture={() => setHeroPaused(false)}
      >
        {/* Background Carousel & Dramatic Studio Lighting */}
        <div className="absolute inset-0 z-0">
          {heroSlides.map((slide, index) => {
            const offset = (index - activeHeroSlideIndex + heroSlideCount) % heroSlideCount;
            const isActive = offset === 0;
            const isNext = offset === 1;
            const isPrevious = offset === heroSlideCount - 1;
            const positionClass = isActive
              ? 'translate-x-0 opacity-100 scale-100'
              : isNext
                ? 'translate-x-[14%] opacity-0 scale-105'
                : isPrevious
                  ? '-translate-x-[14%] opacity-0 scale-105'
                  : 'translate-x-[18%] opacity-0 scale-105';

            return (
              <img
                key={`${slide.image}-${index}`}
                src={slide.image}
                loading={index === 0 ? 'eager' : 'lazy'}
                fetchPriority={index === 0 ? 'high' : undefined}
                decoding="async"
                alt=""
                aria-hidden="true"
                className={`absolute inset-0 h-full w-full object-cover object-center brightness-[0.64] contrast-[1.08] transition-all duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${positionClass}`}
              />
            );
          })}

          {heroSlideCount === 0 && config.heroImage && (
            <img
              src={config.heroImage} loading="eager" fetchPriority="high" decoding="async"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02] brightness-[0.64] contrast-[1.08]"
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/70" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(245,7,7,0.12),transparent_55%)]" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/80 to-transparent" />
        </div>

        {/* Floating Top Navigation */}
        <header className="relative z-30 w-full max-w-[1440px] mx-auto px-5 sm:px-10 pt-6 pb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 md:gap-8 min-w-0">
            {/* Mobile Menu Trigger */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-xl bg-white/10 border border-white/15 text-white"
              aria-label="Abrir navegação"
            >
              <Bars3Icon className="h-5 w-5" />
            </button>

            {/* Brand Identity */}
            <a href="#" className="flex items-center gap-2.5 group shrink-0">
              {gymLogo ? (
                <img
                  src={gymLogo} loading="eager" decoding="async"
                  alt={config.brandName}
                  className="h-7 w-7 object-contain brightness-0 invert"
                />
              ) : (
                <BrandDotMark size={24} className="group-hover:rotate-45 transition-transform duration-500" />
              )}
              <span className="text-xs sm:text-sm font-bold tracking-[0.22em] uppercase text-white whitespace-nowrap">
                {config.brandName}
              </span>
            </a>

            {/* Navigation Links */}
            <nav className="hidden md:flex items-center">
              <DropdownNavigation
                navItems={[
                  {
                    id: 1,
                    label: 'Coaches',
                    link: '#coaches',
                  },
                  {
                    id: 2,
                    label: 'Espaços',
                    subMenus: [
                      {
                        title: 'O Ginásio',
                        items: (spaces.length ? spaces : [{ name: 'Área de Treino', description: 'Conheça o nosso espaço' }]).slice(0, 3).map((space) => ({
                          label: space.name || 'Espaço',
                          description: space.description || 'Ver detalhes do espaço',
                          icon: MapPin,
                          href: '#espacos',
                        })),
                      },
                    ],
                  },
                  {
                    id: 3,
                    label: 'Planos',
                    subMenus: [
                      {
                        title: 'Mensalidades',
                        items: (plans.length ? plans : [{ name: 'Planos', description: 'Ver opções disponíveis', price: null }]).slice(0, 3).map((plan) => ({
                          label: plan.name || 'Plano',
                          description: plan.price ? `${formatCurrency(plan.price)} / mês` : (plan.description || 'Ver detalhes do plano'),
                          icon: Dumbbell,
                          href: '#planos',
                        })),
                      },
                    ],
                  },
                  {
                    id: 4,
                    label: 'Eventos',
                    link: '#eventos',
                  },
                ]}
              />
            </nav>
          </div>

          {/* Right Contact + User */}
          <div className="flex items-center gap-3 sm:gap-5">
            {config.phone && (
              <a
                href={`tel:${config.phone.replace(/\s+/g, '')}`}
                className="hidden lg:inline-flex items-center gap-2 text-xs font-medium text-white/85 hover:text-primary-500 transition-colors"
              >
                <span>{config.phone}</span>
                <PhoneIcon className="h-3.5 w-3.5 text-primary-500" />
              </a>
            )}

            {user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  ref={userMenuButtonRef}
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex items-center gap-2 p-1 pr-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white transition-all"
                  aria-label="Menu do utilizador"
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                  aria-controls="public-user-menu"
                >
                  <div className="h-8 w-8 rounded-full overflow-hidden bg-primary-500/20 border border-white/15 flex items-center justify-center">
                    {user.photo ? (
                      <img src={getImageUrl(user.photo)} alt={user.name || 'Utilizador'} className="h-full w-full object-cover" />
                    ) : (
                      <UserCircleIcon className="h-5 w-5 text-white/90" />
                    )}
                  </div>
                  <span className="hidden sm:inline text-xs font-semibold text-white/90 max-w-[120px] truncate">
                    {(user.name || 'Utilizador').split(' ')[0]}
                  </span>
                  <ChevronDownIcon className={`h-3.5 w-3.5 text-white/75 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {userMenuOpen && (
                  <div
                    id="public-user-menu"
                    role="menu"
                    aria-label="Menu do utilizador"
                    className="absolute top-full right-0 mt-3 w-60 rounded-2xl bg-black/90 backdrop-blur-2xl border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.55)] overflow-hidden z-50"
                  >
                    <div className="px-4 py-3 border-b border-white/10">
                      <p className="text-sm font-semibold text-white truncate">{user.name || 'Utilizador'}</p>
                      <p className="text-xs text-white/70 truncate">{user.email || ''}</p>
                    </div>
                    <div className="p-2">
                      <Link
                        href="/dashboard"
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/85 hover:bg-white/10 hover:text-white transition-colors"
                      >
                        <Squares2X2Icon className="h-4 w-4 text-white/75" />
                        Painel
                      </Link>
                      {user.role === 'ADMIN' && (
                        <Link
                          href="/dashboard/settings"
                          role="menuitem"
                          onClick={() => setUserMenuOpen(false)}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/85 hover:bg-white/10 hover:text-white transition-colors"
                        >
                          <Cog6ToothIcon className="h-4 w-4 text-white/75" />
                          Definições
                        </Link>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-300 hover:bg-red-500/10 hover:text-red-200 transition-colors"
                      >
                        <ArrowLeftStartOnRectangleIcon className="h-4 w-4" />
                        Sair
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/10 hover:bg-primary-500 border border-white/15 hover:border-primary-500 text-[11px] font-bold uppercase tracking-wider text-white transition-all"
              >
                <ArrowRightOnRectangleIcon className="h-4 w-4" />
                <span>Login</span>
              </Link>
            )}
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-[150] bg-black/95 backdrop-blur-2xl flex flex-col justify-between p-8 md:hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandDotMark size={24} />
                <span className="text-xs font-bold tracking-[0.2em] uppercase">{config.brandName}</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-full bg-white/10 text-white"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>
            <div className="flex flex-col gap-6 text-3xl font-bold tracking-tight">
              <a href="#coaches" onClick={() => setMobileMenuOpen(false)} className="hover:text-primary-500">
                Coaches
              </a>
              <a href="#espacos" onClick={() => setMobileMenuOpen(false)} className="hover:text-primary-500">
                Espaços
              </a>
              <a href="#planos" onClick={() => setMobileMenuOpen(false)} className="hover:text-primary-500">
                Planos
              </a>
              <a href="#eventos" onClick={() => setMobileMenuOpen(false)} className="hover:text-primary-500">
                Eventos
              </a>
                            {user ? (
                <>
                  <div className="pt-4 border-t border-white/10">
                    <p className="text-sm font-semibold text-white">{user.name || 'Utilizador'}</p>
                    <p className="text-xs text-white/70 mt-1">{user.email || ''}</p>
                  </div>
                  <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} className="text-primary-500">
                    Painel
                  </Link>
                  <button type="button" onClick={handleLogout} className="text-left text-white/80 hover:text-primary-500">
                    Sair
                  </button>
                </>
              ) : (
                <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="text-primary-500">
                  Login
                </Link>
              )}</div>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                openBooking('Aula Experimental');
              }}
              className="w-full py-4 rounded-2xl bg-primary-500 text-white font-bold uppercase tracking-widest text-xs"
            >
              {config.heroCtaText}
            </button>
          </div>
        )}

        {/* Center Hero Split Giant Typography */}
        <div className="relative z-20 w-full max-w-[1440px] mx-auto px-5 sm:px-10 my-auto py-10 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-4 items-start">
            {/* Word 1 */}
            <div className="text-left">
              <h1 className="text-[3.4rem] sm:text-[5rem] lg:text-[6.2rem] xl:text-[7rem] font-medium tracking-[-0.04em] leading-[0.95] text-white">
                {config.heroWord1}
              </h1>
              <div className="mt-4 flex items-center gap-3">
                <p className="text-[11px] sm:text-xs text-white/75 max-w-[165px] leading-snug">
                  {config.heroSub1}
                </p>
                {coaches.length > 0 && (
                  <div className="flex -space-x-2">
                    {coaches.slice(0, 2).map((coach, idx) => (
                      <img
                        key={coach.id || idx}
                        src={coach.image} loading="lazy" decoding="async"
                        alt={coach.name}
                        className="h-7 w-7 rounded-full object-cover border border-black ring-1 ring-white/30"
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Word 2 (Accent Red #f50707) */}
            <div className="text-left md:text-center">
              <div className="text-[3.4rem] sm:text-[5rem] lg:text-[6.2rem] xl:text-[7rem] font-medium tracking-[-0.04em] leading-[0.95] text-primary-500 drop-shadow-[0_0_28px_rgba(245,7,7,0.35)]">
                {config.heroWord2}
              </div>
              <p className="mt-4 text-[11px] sm:text-xs text-white/75 max-w-[180px] md:mx-auto leading-snug">
                {config.heroSub2}
              </p>
            </div>

            {/* Word 3 */}
            <div className="text-left md:text-right">
              <div className="text-[3.4rem] sm:text-[5rem] lg:text-[6.2rem] xl:text-[7rem] font-medium tracking-[-0.04em] leading-[0.95] text-white">
                {config.heroWord3}
              </div>
              <p className="mt-4 text-[11px] sm:text-xs text-white/75 max-w-[180px] md:ml-auto leading-snug">
                {config.heroSub3}
              </p>
            </div>
          </div>
        </div>

        {/* Hero Bottom HUD Row */}
        <div className="relative z-20 w-full max-w-[1440px] mx-auto px-5 sm:px-10 pb-8 pt-4 flex flex-col md:flex-row items-start md:items-end justify-between gap-6">
          {/* Bottom-Left Floating Glass Stat Card */}
          <div className="w-full max-w-[260px] rounded-lg bg-black/55 backdrop-blur-2xl border border-white/15 p-3.5 shadow-[0_20px_45px_rgba(0,0,0,0.65)]">
            <div className="flex items-start justify-between gap-2 mb-2.5">
              <p className="text-xs font-medium text-white leading-tight max-w-[130px]">
                {config.heroCardTitle}
              </p>
              <BrandDotMark size={20} />
            </div>
            {config.heroCardImage && (
              <div className="h-20 w-full rounded-xl overflow-hidden mb-3 border border-white/10">
                <img
                  src={config.heroCardImage} loading="lazy" decoding="async"
                  alt={config.heroCardTitle}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <div className="text-base font-semibold text-white leading-none">
                  {config.heroStat1Value}
                </div>
                <div className="text-[10px] text-white/75 mt-1">{config.heroStat1Label}</div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-semibold text-primary-500 leading-none">
                  {config.heroStat2Value}
                </div>
                <div className="text-[10px] text-white/75 mt-1">{config.heroStat2Label}</div>
              </div>
            </div>
          </div>

          {/* Bottom-Center Slide Caption & Carousel Controls */}
          <div className="flex flex-col items-center gap-2 pb-2 text-center max-w-[280px] md:max-w-sm">
            {activeHeroSlide?.eyebrow && (
              <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-primary-500">
                {activeHeroSlide.eyebrow}
              </p>
            )}
            <p
              key={`hero-slide-title-${activeHeroSlideIndex}`}
              className="text-xs sm:text-sm font-semibold text-white animate-fade-in"
            >
              {activeHeroSlide?.title || config.heroTagline}
            </p>
            {activeHeroSlide?.subtitle && (
              <p className="text-[10px] sm:text-xs text-white/70 leading-snug">
                {activeHeroSlide.subtitle}
              </p>
            )}

            {heroSlideCount > 1 && (
              <div className="mt-1 flex items-center gap-2.5" aria-label="Navegação do carrossel">
                <button
                  type="button"
                  onClick={() => goToHeroSlide(activeHeroSlideIndex - 1)}
                  className="p-1.5 rounded-full border border-white/20 bg-black/40 text-white/80 hover:bg-white/15 hover:text-white transition-colors"
                  aria-label="Imagem anterior"
                >
                  <ArrowLeftIcon className="h-3.5 w-3.5" />
                </button>

                <div className="flex items-center gap-1.5">
                  {heroSlides.map((slide, index) => (
                    <button
                      key={`${slide.image}-${index}`}
                      type="button"
                      onClick={() => goToHeroSlide(index)}
                      className={`h-1.5 rounded-full transition-all duration-500 ${
                        index === activeHeroSlideIndex
                          ? 'w-7 bg-primary-500'
                          : 'w-1.5 bg-white/45 hover:bg-white/80'
                      }`}
                      aria-label={`Ver imagem ${index + 1} de ${heroSlideCount}`}
                      aria-current={index === activeHeroSlideIndex ? 'true' : undefined}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => goToHeroSlide(activeHeroSlideIndex + 1)}
                  className="p-1.5 rounded-full border border-white/20 bg-black/40 text-white/80 hover:bg-white/15 hover:text-white transition-colors"
                  aria-label="Imagem seguinte"
                >
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Bottom-Right Founder Note + Signature + CTA */}
          <div className="flex flex-col items-start md:items-end gap-4 max-w-xs md:text-right">
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-white">{config.founderName}</p>
              <p className="text-[11px] text-white/65 leading-relaxed">{config.founderBio}</p>
              {/* Stylized Hand Signature SVG in primary red */}
              <svg
                viewBox="0 0 180 44"
                className="h-9 w-36 md:ml-auto text-primary-500 opacity-90"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M8 32C22 14 35 6 40 14C44 21 26 35 34 36C44 37 64 14 72 18C79 21 63 32 75 31C87 30 105 16 116 20C124 23 114 31 128 29C144 27 156 22 172 18"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <button
              onClick={() => openBooking('Aula Experimental')}
              className="group inline-flex items-center gap-3 pb-1.5 border-b border-primary-500 text-primary-500 hover:text-white hover:border-white transition-colors text-xs sm:text-sm font-bold uppercase tracking-[0.14em]"
            >
              <span>{config.heroCtaText}</span>
              <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. METALLIC MARQUEE RIBBON
         ===================================================================== */}
      <div className="bg-[#e6e8ec] text-black/25 py-3 overflow-hidden border-y border-white/10 select-none">
        <div className="flex w-max animate-marquee whitespace-nowrap">
          {[...Array(10)].map((_, i) => (
            <span
              key={i}
              className="mx-8 text-xs sm:text-sm font-black uppercase tracking-[0.35em]"
            >
              {config.brandName}
            </span>
          ))}
        </div>
      </div>

      {/* =====================================================================
          3. ENERGY ATMOSPHERIC STATEMENT BANNER
         ===================================================================== */}
      <section className="relative min-h-[640px] sm:min-h-[720px] flex flex-col items-center justify-between py-14 sm:py-20 px-5 sm:px-10 overflow-hidden bg-black">
        <div className="absolute inset-0 z-0">
          {config.energyImage && (
            <img
              src={config.energyImage} loading="lazy" decoding="async"
              alt={config.energyTitle}
              className="w-full h-full object-cover object-center brightness-[0.55] contrast-[1.12]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/25 to-black/50" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(245,7,7,0.08),transparent_60%)]" />
        </div>

        <p className="relative z-10 text-[11px] sm:text-xs text-white/75 text-center max-w-md tracking-wide">
          {config.energyEyebrow}
        </p>

        <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6 my-auto py-12">
          <div className="flex justify-center">
            <BrandDotMark size={38} />
          </div>
          <h2 className="text-3xl sm:text-5xl md:text-[3.5rem] font-medium uppercase tracking-[-0.03em] leading-[1.02] text-white">
            {config.energyTitle}
          </h2>
          <p className="text-xs sm:text-sm text-white/75 max-w-md mx-auto leading-relaxed">
            {config.energyDescription}
          </p>
          <div className="pt-2">
            <button
              onClick={() => openBooking('Aula Experimental')}
              className="group inline-flex items-center gap-3 pb-1.5 border-b border-primary-500 text-primary-500 hover:text-white hover:border-white transition-colors text-xs sm:text-sm font-bold uppercase tracking-[0.14em]"
            >
              <span>{config.energyCtaText}</span>
              <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>

        <div className="h-4" />
      </section>

      {/* =====================================================================
          4. COACHES SHOWCASE ("TREINA COMO UM PRO")
         ===================================================================== */}
      <section id="coaches" className="relative bg-black py-16 sm:py-24 px-5 sm:px-10">
        <div className="max-w-[1440px] mx-auto">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-white/75 mb-1">{config.coachesEyebrow}</p>
              <h2 className="text-2xl sm:text-4xl font-semibold uppercase tracking-[-0.02em] text-white">
                {config.coachesTitle}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-white/80">Desliza para ver todos</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => scrollCoaches('prev')}
                  className="h-8 w-8 rounded-full border border-white/20 hover:border-primary-500 text-white/75 hover:text-white flex items-center justify-center transition-colors"
                  aria-label="Coach anterior"
                >
                  <ArrowLeftIcon className="h-4 w-4" />
                </button>
                <button
                  onClick={() => scrollCoaches('next')}
                  className="h-8 w-8 rounded-full bg-primary-500 hover:bg-primary-600 text-white flex items-center justify-center shadow-glow transition-all"
                  aria-label="Próximo coach"
                >
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Horizontal Wide Coach Cards */}
          <div
            ref={coachesTrackRef}
            className="flex gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
          >
            {coaches.map((coach, idx) => (
              <article
                key={coach.id || idx}
                className="relative snap-start shrink-0 w-[88vw] sm:w-[540px] lg:w-[calc(50%-10px)] aspect-[16/10] min-h-[290px] rounded-[1.75rem] overflow-hidden border border-white/15 bg-[#0b0b0e] group"
              >
                {coach.image && (
                  <img
                    src={coach.image}
                    alt={coach.name}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105 brightness-[0.82]"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/20 to-black/30" />

                <div className="relative z-10 h-full p-5 sm:p-7 flex flex-col justify-between">
                  {/* Card Top */}
                  <div className="flex items-start justify-between">
                    <BrandDotMark size={30} />
                    <button
                      onClick={() => openBooking('Sessão com Coach', coach.name)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-500 hover:text-white transition-colors"
                    >
                      <span>AGENDAR SESSÃO</span>
                      <ArrowUpRightIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Card Middle Metrics */}
                  <div className="flex items-center justify-between gap-4 my-auto">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-white/90">
                        <div className="h-8 w-8 rounded-full bg-black/50 border border-white/20 flex items-center justify-center">
                          <TrophyIcon className="h-4 w-4 text-white" />
                        </div>
                        <div className="leading-tight">
                          <span className="text-xs font-bold block">{coach.badge1}</span>
                          {coach.badge1Label && (
                            <span className="text-[10px] text-white/70">{coach.badge1Label}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-white/90">
                        <div className="h-8 w-8 rounded-full bg-black/50 border border-white/20 flex items-center justify-center">
                          <AcademicCapIcon className="h-4 w-4 text-white" />
                        </div>
                        <div className="leading-tight">
                          <span className="text-xs font-bold block">{coach.badge2}</span>
                          {coach.badge2Label && (
                            <span className="text-[10px] text-white/70">{coach.badge2Label}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right space-y-2.5">
                      <div>
                        <div className="text-2xl sm:text-3xl font-bold text-primary-500 leading-none">
                          {coach.hours}
                        </div>
                        <div className="text-[11px] text-white/65">{coach.hoursLabel}</div>
                      </div>
                      <div>
                        <div className="text-2xl sm:text-3xl font-bold text-primary-500 leading-none">
                          {coach.students}
                        </div>
                        <div className="text-[11px] text-white/65">{coach.studentsLabel}</div>
                      </div>
                    </div>
                  </div>

                  {/* Card Bottom */}
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <h3 className="text-2xl sm:text-4xl font-semibold tracking-tight text-white leading-none">
                        {coach.name}
                      </h3>
                      {coach.specialty && (
                        <p className="text-xs text-white/65 mt-1.5">{coach.specialty}</p>
                      )}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/75 hidden sm:inline">
                      {config.brandName}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-5 flex justify-end">
            <p className="text-lg sm:text-2xl font-semibold uppercase tracking-wide text-white">
              {config.coachesFooterTagline}
            </p>
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. SPACES SHOWCASE ("ELEVA O TEU TREINO DIÁRIO")
         ===================================================================== */}
      {activeSpace && (
        <section
          id="espacos"
          className="relative min-h-[620px] sm:min-h-[700px] flex flex-col justify-between px-5 sm:px-10 py-10 overflow-hidden bg-black"
        >
          {/* Background Image of Active Space */}
          <div className="absolute inset-0 z-0">
            {activeSpace.image && (
              <img
                key={activeSpace.id || activeSpace.name}
                src={activeSpace.image}
                alt={activeSpace.name}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-center brightness-[0.65] transition-opacity duration-500"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/15 to-black/45" />
          </div>

          {/* Top Bar */}
          <div className="relative z-10 max-w-[1440px] w-full mx-auto flex flex-wrap items-center justify-between gap-4">
            <button
              onClick={cycleSpace}
              className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/15 hover:border-primary-500 transition-colors text-[11px] font-bold uppercase tracking-[0.14em]"
            >
              <span>{config.spacesSelectorLabel}</span>
              <span className="h-2.5 w-2.5 rounded-full bg-primary-500 shadow-glow" />
            </button>

            <div className="text-sm sm:text-base font-medium uppercase tracking-[0.2em] text-white">
              {activeSpace.name}
            </div>

            <div className="hidden sm:flex items-center gap-2">
              <BrandDotMark size={20} />
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/85">
                {config.brandName}
              </span>
            </div>
          </div>

          {/* Center Massive Split Headline in Primary Red */}
          <div className="relative z-10 max-w-[1440px] w-full mx-auto my-auto py-12">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-center text-center md:text-left">
              {spaceHeadlineWords.slice(0, 4).map((word, idx) => (
                <div
                  key={idx}
                  className={`text-4xl sm:text-6xl lg:text-[4.8rem] xl:text-[5.5rem] font-medium tracking-[-0.04em] leading-none text-primary-500 drop-shadow-[0_6px_30px_rgba(0,0,0,0.75)] ${
                    idx === 1
                      ? 'md:text-center'
                      : idx === 2
                        ? 'md:text-center'
                        : idx === 3
                          ? 'md:text-right'
                          : ''
                  }`}
                >
                  {word}
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Bar + Interactive Thumbnails */}
          <div className="relative z-10 max-w-[1440px] w-full mx-auto flex flex-col lg:flex-row items-start lg:items-end justify-between gap-6">
            <div className="space-y-4 max-w-md">
              {activeSpace.description && (
                <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                  {activeSpace.description}
                </p>
              )}
              <button
                onClick={() => openBooking('Aula Experimental', activeSpace.name)}
                className="group inline-flex items-center gap-3 pb-1.5 border-b border-primary-500 text-primary-500 hover:text-white hover:border-white transition-colors text-xs sm:text-sm font-bold uppercase tracking-[0.14em]"
              >
                <span>{config.spacesCtaText}</span>
                <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </div>

            {spaces.length > 1 && (
              <div className="flex flex-col items-start lg:items-end gap-2">
                <div className="flex items-center gap-3 overflow-x-auto no-scrollbar max-w-full pb-1">
                  {spaces.map((space, idx) => {
                    const isSelected = idx === activeSpaceIndex;
                    return (
                      <button
                        key={space.id || idx}
                        onClick={() => setActiveSpaceIndex(idx)}
                        className={`relative w-32 sm:w-40 h-20 sm:h-24 rounded-2xl overflow-hidden border transition-all shrink-0 text-left ${
                          isSelected
                            ? 'border-primary-500 ring-2 ring-primary-500/40 scale-[1.02]'
                            : 'border-white/20 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={space.image} loading="lazy" decoding="async"
                          alt={space.name}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
                        <span className="absolute bottom-2 left-2.5 right-2.5 text-[10px] font-bold uppercase tracking-wider text-white truncate">
                          {space.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] font-medium text-white/75 flex items-center gap-1.5">
                  Ver Todos os Espaços <ArrowRightIcon className="h-3.5 w-3.5 text-primary-500" />
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* =====================================================================
          6. PLANS SECTION (Synced live from Prisma DB)
         ===================================================================== */}
      <section id="planos" className="bg-black py-20 sm:py-28 px-5 sm:px-10 border-t border-white/10">
        <div className="max-w-[1440px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <BrandDotMark size={20} />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary-500">
                  {config.plansEyebrow}
                </span>
              </div>
              <h2 className="text-3xl sm:text-5xl font-semibold uppercase tracking-[-0.03em] text-white">
                {config.plansTitle}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-white/65 max-w-md">{config.plansSubtitle}</p>
          </div>

          {plans.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-10 text-center">
              <p className="text-sm text-white/65 mb-4">
                Consulte os nossos planos diretamente com a recepção.
              </p>
              <button
                onClick={() => openBooking('Inscrição em Plano')}
                className="inline-flex items-center gap-2 pb-1 border-b border-primary-500 text-primary-500 text-xs font-bold uppercase tracking-widest"
              >
                Solicitar Tabela de Planos <ArrowUpRightIcon className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {plans.map((plan) => {
                const isFeatured = config.featuredPlanId === plan.id;
                return (
                  <div
                    key={plan.id}
                    className={`rounded-[1.75rem] p-7 sm:p-8 flex flex-col justify-between transition-all ${
                      isFeatured
                        ? 'bg-[#0e0a0b] border-2 border-primary-500 shadow-[0_0_50px_rgba(245,7,7,0.18)]'
                        : 'bg-[#09090b] border border-white/12 hover:border-white/30'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-5">
                        <span className="text-xs font-bold uppercase tracking-[0.18em] text-white/75">
                          {plan.durationDays} Dias
                        </span>
                        {isFeatured && (
                          <span className="px-3 py-1 rounded-full bg-primary-500 text-white text-[10px] font-bold uppercase tracking-wider">
                            Mais Popular
                          </span>
                        )}
                      </div>

                      <h3 className="text-2xl font-bold text-white tracking-tight mb-2">
                        {plan.name}
                      </h3>
                      <div className="flex items-baseline gap-2 mb-5">
                        <span className="text-3xl sm:text-4xl font-bold text-primary-500">
                          {formatCurrency(plan.price)}
                        </span>
                      </div>

                      {plan.description && (
                        <p className="text-xs sm:text-sm text-white/65 leading-relaxed mb-6">
                          {plan.description}
                        </p>
                      )}

                      <ul className="space-y-2.5 mb-8 text-xs text-white/80">
                        <li className="flex items-center gap-2.5">
                          <CheckIcon className="h-4 w-4 text-primary-500 shrink-0" />
                          <span>{plan.creditsPerPeriod} sessões de treino incluídas</span>
                        </li>
                        <li className="flex items-center gap-2.5">
                          <CheckIcon className="h-4 w-4 text-primary-500 shrink-0" />
                          <span>Validade de créditos: {plan.creditValidityDays} dias</span>
                        </li>
                        <li className="flex items-center gap-2.5">
                          <CheckIcon className="h-4 w-4 text-primary-500 shrink-0" />
                          <span>Acompanhamento de coaches certificados</span>
                        </li>
                      </ul>
                    </div>

                    <button
                      onClick={() => openBooking('Inscrição em Plano', plan.name)}
                      className={`w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl text-xs font-bold uppercase tracking-[0.14em] transition-all ${
                        isFeatured
                          ? 'bg-primary-500 hover:bg-primary-600 text-white shadow-glow'
                          : 'bg-white/10 hover:bg-primary-500 text-white'
                      }`}
                    >
                      <span>Escolher Plano</span>
                      <ArrowUpRightIcon className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          7. EVENTS & FOOTER
         ===================================================================== */}
      {events.length > 0 && (
        <section id="eventos" className="bg-[#050507] py-16 sm:py-24 px-5 sm:px-10 border-t border-white/10">
          <div className="max-w-[1440px] mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary-500 mb-2">
                  {config.eventsEyebrow}
                </p>
                <h2 className="text-2xl sm:text-4xl font-semibold uppercase tracking-[-0.02em] text-white">
                  {config.eventsTitle}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {events.map((ev, idx) => (
                <div
                  key={ev.id || idx}
                  className="rounded-xl bg-black border border-white/12 p-6 sm:p-8 flex flex-col justify-between gap-6 hover:border-primary-500/60 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-full bg-primary-500/15 border border-primary-500/30 text-primary-500 text-[10px] font-bold uppercase tracking-widest">
                        {ev.category || 'Evento'}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs text-white/75">
                        <CalendarDaysIcon className="h-4 w-4 text-primary-500" />
                        {ev.date} {ev.time ? `• ${ev.time}` : ''}
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold text-white">{ev.title}</h3>
                    <p className="text-xs sm:text-sm text-white/65 leading-relaxed">
                      {ev.description}
                    </p>
                  </div>

                  <div>
                    <button
                      onClick={() => openBooking('Evento / Workshop', ev.title)}
                      className="inline-flex items-center gap-2 pb-1 border-b border-primary-500 text-primary-500 hover:text-white hover:border-white text-xs font-bold uppercase tracking-[0.14em] transition-colors"
                    >
                      <span>Inscrever-me</span>
                      <ArrowUpRightIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="bg-black border-t border-white/10 py-14 px-5 sm:px-10">
        <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <BrandDotMark size={24} />
              <span className="text-sm font-bold tracking-[0.22em] uppercase text-white">
                {config.brandName}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-white/75">
              {config.address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPinIcon className="h-4 w-4 text-primary-500" />
                  {config.address}
                </span>
              )}
              {config.scheduleSummary && (
                <span className="inline-flex items-center gap-1.5">
                  <ClockIcon className="h-4 w-4 text-primary-500" />
                  {config.scheduleSummary}
                </span>
              )}
              {config.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <PhoneIcon className="h-4 w-4 text-primary-500" />
                  {config.phone}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              onClick={() => openBooking('Aula Experimental')}
              className="px-5 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold uppercase tracking-wider transition-colors"
            >
              {config.heroCtaText}
            </button>
            <Link
              href="/login"
              className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/15 text-white/80 text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Área Administrativa
            </Link>
          </div>
        </div>

        <div className="max-w-[1440px] mx-auto mt-10 pt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/75">
          <span>(c) {new Date().getFullYear()} {config.brandName}. Todos os direitos reservados.</span>
          <span>
            Powered by <span className="text-primary-500 font-bold">IDesignmoz</span>
          </span>
        </div>
      </footer>

      {/* Booking Modal */}
      <BookingModal
        isOpen={bookingState.open}
        onClose={() => setBookingState((prev) => ({ ...prev, open: false }))}
        initialType={bookingState.type}
        initialTarget={bookingState.target}
        whatsappNumber={config.whatsapp}
        brandName={config.brandName}
      />

      <style jsx>{`
        @keyframes marquee {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .animate-marquee {
          animation: marquee 28s linear infinite;
        }
      `}</style>
    </div>
  );
}

