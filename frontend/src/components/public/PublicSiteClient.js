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
  CheckIcon,
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
  ArrowLeftStartOnRectangleIcon,
  Cog6ToothIcon,
  Squares2X2Icon,
  ChevronDownIcon,
  PlayIcon,
  BoltIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import { StarIcon as StarSolidIcon } from '@heroicons/react/24/solid';
import { Dumbbell, MapPin, Mail, Phone, Clock, ArrowUpRight } from 'lucide-react';
import BrandDotMark from './BrandDotMark';
import { FooterBackgroundGradient, TextHoverEffect } from '@/components/ui/hover-footer';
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
  const serviceTags = (Array.isArray(config.heroServiceTags) ? config.heroServiceTags : [])
    .map((tag) => String(tag || '').trim())
    .filter(Boolean);
  const aboutStats =
    Array.isArray(config.aboutStats) && config.aboutStats.length > 0
      ? config.aboutStats
      : [
          { value: config.heroStat1Value, label: config.heroStat1Label },
          { value: config.heroStat2Value, label: config.heroStat2Label },
        ];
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
    <div className="public-site min-h-screen ff-section text-white selection:bg-primary-500 selection:text-white overflow-x-hidden relative z-10">
      {/* =====================================================================
          1. HERO SECTION (100% inspired by reference top fold)
         ===================================================================== */}
      <section
        className="relative min-h-[92vh] flex flex-col justify-between overflow-hidden bg-[#351408]"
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

          <div className="ff-hero-overlay absolute inset-0" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_45%,rgba(240,68,39,0.14),transparent_55%)]" />
          <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#17191E] to-transparent" />
        </div>

        {/* Floating Top Navigation */}
        <header className="ff-container absolute top-0 left-1/2 -translate-x-1/2 z-30 pt-6 pb-4 flex items-center justify-between gap-4">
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
              <BoltIcon className="h-5 w-5 text-primary-500 shrink-0" />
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
              <>
                <button
                  type="button"
                  onClick={() => openBooking('Aula Experimental')}
                  className="ff-primary-btn hidden sm:inline-flex !py-2 !px-5"
                >
                  {config.heroCtaText}
                </button>
                <Link href="/login" className="ff-secondary-btn !py-2 !px-4">
                  <ArrowRightOnRectangleIcon className="h-4 w-4" />
                  <span>Login</span>
                </Link>
              </>
            )}
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-[150] bg-black/95 backdrop-blur-2xl flex flex-col justify-between p-8 md:hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BoltIcon className="h-5 w-5 text-primary-500" />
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
              className="ff-primary-btn w-full !rounded-2xl !py-4"
            >
              {config.heroCtaText}
            </button>
          </div>
        )}

        {/* Hero Content — Premium Dark Athletic */}
        <div className="ff-container relative z-20 my-auto pt-32 pb-20 sm:pt-36 sm:pb-24">
          <div className="max-w-[430px] ff-rise">
            <p className="ff-eyebrow mb-3">{config.heroTagline}</p>
            <h1 className="text-[34px] sm:text-[44px] lg:text-[52px] font-extrabold leading-[1.05] text-white">
              {config.heroHeadline}
            </h1>
            <p className="mt-4 text-[12px] sm:text-[13px] leading-relaxed text-[#D4CCC6] max-w-[310px]">
              {config.heroDescription}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openBooking('Aula Experimental')}
                className="ff-primary-btn"
              >
                <span>{config.heroCtaText}</span>
                <ArrowRightIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('sobre')?.scrollIntoView({ behavior: 'smooth' })}
                className="ff-secondary-btn"
              >
                <PlayIcon className="h-4 w-4" />
                <span>{config.heroSecondaryCtaText}</span>
              </button>
            </div>

            {coaches.length > 0 && (
              <div className="mt-7 flex items-center gap-3">
                <div className="flex -space-x-2">
                  {coaches.slice(0, 3).map((coach, idx) => (
                    <img
                      key={coach.id || idx}
                      src={coach.image} loading="lazy" decoding="async"
                      alt={coach.name}
                      className="h-8 w-8 rounded-full object-cover border-2 border-[#351408] bg-[#202127]"
                    />
                  ))}
                </div>
                <div className="text-[11px] text-[#D6C5BB] leading-tight">
                  <div className="flex items-center gap-1 text-primary-500">
                    {[...Array(5)].map((_, idx) => (
                      <StarSolidIcon key={idx} className="h-3 w-3" />
                    ))}
                    <span className="ml-1 font-bold text-white">{config.heroStat2Value}</span>
                  </div>
                  <span>{config.heroReviewCount} {String(config.heroStat2Label || '').toLowerCase()}</span>
                </div>
              </div>
            )}

            {serviceTags.length > 0 && (
              <div className="mt-7 flex flex-wrap gap-2">
                {serviceTags.map((tag, idx) => (
                  <span key={`${tag}-${idx}`} className="ff-tag">{tag}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Carousel Caption & Controls */}
        {heroSlideCount > 1 && (
          <div className="ff-container relative z-20 pb-8 flex justify-end">
            <div className="w-full max-w-[330px] rounded-2xl border border-white/15 bg-black/45 backdrop-blur-xl p-3.5 shadow-[0_10px_40px_rgba(0,0,0,0.25)]">
              {activeHeroSlide?.eyebrow && (
                <p className="ff-eyebrow mb-1.5 text-[10px]">{activeHeroSlide.eyebrow}</p>
              )}
              <p
                key={`hero-slide-title-${activeHeroSlideIndex}`}
                className="text-xs font-bold text-white animate-fade-in"
              >
                {activeHeroSlide?.title || config.heroTagline}
              </p>
              {activeHeroSlide?.subtitle && (
                <p className="mt-1 text-[10px] text-[#D6C5BB] leading-snug">
                  {activeHeroSlide.subtitle}
                </p>
              )}

              <div className="mt-3 flex items-center justify-between gap-3" aria-label="Navegação do carrossel">
                <span className="text-[10px] font-semibold text-white/70">
                  {String(activeHeroSlideIndex + 1).padStart(2, '0')} / {String(heroSlideCount).padStart(2, '0')}
                </span>

                <div className="flex items-center gap-1.5">
                  {heroSlides.map((slide, index) => (
                    <button
                      key={`${slide.image}-${index}`}
                      type="button"
                      onClick={() => goToHeroSlide(index)}
                      className={`h-1.5 rounded-full transition-all duration-500 ${
                        index === activeHeroSlideIndex
                          ? 'w-6 bg-primary-500'
                          : 'w-1.5 bg-white/40 hover:bg-white/80'
                      }`}
                      aria-label={`Ver imagem ${index + 1} de ${heroSlideCount}`}
                      aria-current={index === activeHeroSlideIndex ? 'true' : undefined}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => goToHeroSlide(activeHeroSlideIndex - 1)}
                    className="p-1.5 rounded-full border border-white/20 bg-white/5 text-white/80 hover:bg-white/15 hover:text-white transition-colors"
                    aria-label="Imagem anterior"
                  >
                    <ArrowLeftIcon className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => goToHeroSlide(activeHeroSlideIndex + 1)}
                    className="p-1.5 rounded-full border border-white/20 bg-white/5 text-white/80 hover:bg-white/15 hover:text-white transition-colors"
                    aria-label="Imagem seguinte"
                  >
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          2. METALLIC MARQUEE RIBBON
         ===================================================================== */}
      <div className="ff-section-surface text-white/15 py-3 overflow-hidden border-y border-white/10 select-none">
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
          3. ABOUT / ENERGY — Premium Dark Athletic
         ===================================================================== */}
      <section id="sobre" className="ff-section-surface py-16 sm:py-24">
        <div className="ff-container grid lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <div className="ff-rise">
            <p className="ff-eyebrow mb-3">{config.energyEyebrow}</p>
            <h2 className="text-[26px] sm:text-[34px] font-extrabold uppercase leading-[1.08] max-w-xl">
              {config.energyTitle}
            </h2>
            <p className="mt-5 text-[13px] leading-relaxed text-[#C8C5C2] max-w-xl">
              {config.energyDescription}
            </p>
            <div className="mt-7">
              <button
                type="button"
                onClick={() => openBooking('Aula Experimental')}
                className="ff-primary-btn"
              >
                <span>{config.energyCtaText}</span>
                <ArrowRightIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-4">
              {aboutStats.map((stat, idx) => (
                <div key={`${stat.value}-${idx}`} className={`ff-rise ${['ff-rise-1', 'ff-rise-2', 'ff-rise-3', 'ff-rise-4'][idx % 4]}`}>
                  <p className="ff-stat-value">{stat.value}</p>
                  <p className="ff-stat-label mt-1.5">{stat.label}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 flex items-center gap-3 border-t border-white/10 pt-6">
              <BrandDotMark size={22} />
              <div>
                <p className="text-sm font-bold text-white">{config.founderName}</p>
                <p className="text-[11px] text-[#8B8580] leading-snug">{config.founderBio}</p>
              </div>
            </div>
          </div>

          <div className="relative ff-card overflow-hidden aspect-video">
            {config.energyImage && (
              <img
                src={config.energyImage} loading="lazy" decoding="async"
                alt={config.energyTitle}
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
            )}
            <div className="ff-image-overlay absolute inset-0" />
            <button
              type="button"
              onClick={() => openBooking('Aula Experimental')}
              aria-label="Ver vídeo"
              className="ff-play absolute inset-0 m-auto h-16 w-16 rounded-full bg-[#F04427] text-white flex items-center justify-center shadow-[0_10px_40px_rgba(240,68,39,0.45)]"
            >
              <PlayIcon className="h-6 w-6 translate-x-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3.1 SERVICES GRID
         ===================================================================== */}
      <section id="servicos" className="ff-section py-16 sm:py-24">
        <div className="ff-container">
          <div className="ff-rise max-w-2xl">
            <p className="ff-eyebrow mb-3">{config.servicesEyebrow}</p>
            <h2 className="text-[26px] sm:text-[34px] font-extrabold uppercase leading-[1.08]">
              {config.servicesTitle}
            </h2>
            <p className="mt-4 text-[13px] leading-relaxed text-[#C8C5C2]">
              {config.servicesSubtitle}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {serviceTags.map((tag, idx) => {
              const ServiceIcon = [
                Dumbbell,
                TrophyIcon,
                AcademicCapIcon,
                BoltIcon,
                PlayIcon,
                SparklesIcon,
              ][idx % 6];
              return (
                <article
                  key={`${tag}-${idx}`}
                  className={`ff-card p-6 ff-rise ${['ff-rise-1', 'ff-rise-2', 'ff-rise-3', 'ff-rise-4'][idx % 4]}`}
                >
                  <div className="h-10 w-10 rounded-xl bg-[#F04427]/15 flex items-center justify-center text-primary-500">
                    <ServiceIcon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{tag}</h3>
                  <p className="mt-2 text-[12px] leading-relaxed text-[#8B8580]">
                    Treino planeado, acompanhamento técnico e resultados medidos na box.
                  </p>
                  <button
                    type="button"
                    onClick={() => openBooking('Aula Experimental', tag)}
                    className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-primary-500 hover:text-white transition-colors"
                  >
                    <span>Saber mais</span>
                    <ArrowUpRightIcon className="h-3.5 w-3.5" />
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. COACHES SHOWCASE ("TREINA COMO UM PRO")
         ===================================================================== */}
      <section id="coaches" className="relative ff-section py-16 sm:py-24">
        <div className="ff-container">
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
                className="relative snap-start shrink-0 w-[88vw] sm:w-[540px] lg:w-[calc(50%-10px)] aspect-[16/10] min-h-[290px] rounded-[1.75rem] overflow-hidden border border-white/15 bg-[#202127] group"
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
          className="relative min-h-[620px] sm:min-h-[700px] flex flex-col justify-between py-10 overflow-hidden bg-[#351408]"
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
          <div className="relative z-10 ff-container flex flex-wrap items-center justify-between gap-4">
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
          <div className="relative z-10 ff-container my-auto py-12">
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
          <div className="relative z-10 ff-container flex flex-col lg:flex-row items-start lg:items-end justify-between gap-6">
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
      <section id="planos" className="ff-section py-20 sm:py-28 border-t border-white/10">
        <div className="ff-container">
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
                        ? 'bg-[#2a1209] border-2 border-primary-500 shadow-[0_0_50px_rgba(240,68,39,0.2)]'
                        : 'bg-[#202127] border border-white/15 hover:border-primary-500/60'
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
        <section id="eventos" className="ff-section-surface py-16 sm:py-24 border-t border-white/10">
          <div className="ff-container">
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
                  className="ff-card p-6 sm:p-8 flex flex-col justify-between gap-6"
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
      <footer className="ff-footer relative isolate overflow-hidden border-t border-white/10">
        <FooterBackgroundGradient />

        <div className="ff-container relative z-10 py-16 sm:py-20">
          <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr_1fr]">
            <div className="max-w-sm">
              <div className="flex items-center gap-3">
                <BrandDotMark size={28} />
                <span className="text-base font-extrabold uppercase tracking-[0.22em] text-white">
                  {config.brandName}
                </span>
              </div>
              <p className="mt-5 text-sm leading-7 text-white/70">
                Treino de alta intensidade, técnica e comunidade. A tua próxima vitória começa na
                nossa box.
              </p>
              <button
                onClick={() => openBooking('Aula Experimental')}
                className="ff-primary-btn mt-7 !rounded-full"
              >
                {config.heroCtaText}
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-primary-500">
                Navegação
              </p>
              <ul className="mt-5 space-y-3 text-sm text-white/70">
                {[
                  { label: 'Sobre', href: '#sobre' },
                  { label: 'Serviços', href: '#servicos' },
                  { label: 'Coaches', href: '#coaches' },
                  { label: 'Espaços', href: '#espacos' },
                  { label: 'Planos', href: '#planos' },
                  { label: 'Eventos', href: '#eventos' },
                ].map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="group inline-flex items-center gap-2 transition-colors hover:text-white"
                    >
                      {item.label}
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-primary-500">
                Contactos
              </p>
              <ul className="mt-5 space-y-4 text-sm text-white/70">
                {config.phone && (
                  <li>
                    <a
                      href={`tel:${String(config.phone).replace(/[^\d+]/g, '')}`}
                      className="flex items-start gap-3 transition-colors hover:text-white"
                    >
                      <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" />
                      {config.phone}
                    </a>
                  </li>
                )}
                {config.email && (
                  <li>
                    <a
                      href={`mailto:${config.email}`}
                      className="flex items-start gap-3 break-all transition-colors hover:text-white"
                    >
                      <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" />
                      {config.email}
                    </a>
                  </li>
                )}
                {config.address && (
                  <li className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" />
                    {config.address}
                  </li>
                )}
                {config.scheduleSummary && (
                  <li className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" />
                    {config.scheduleSummary}
                  </li>
                )}
              </ul>
              <Link
                href="/login"
                className="ff-secondary-btn mt-6 !rounded-full"
              >
                Área Administrativa
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="mt-16 border-t border-white/10 pt-8">
            <TextHoverEffect
              text={config.brandName}
              duration={18}
              className="mx-auto w-full max-w-4xl"
            />
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/5 pt-6 text-center text-[11px] text-white/60 sm:flex-row sm:text-left">
            <span>
              (c) {new Date().getFullYear()} {config.brandName}. Todos os direitos reservados.
            </span>
            <span>
              Powered by <span className="font-bold text-primary-500">IDesignmoz</span>
            </span>
          </div>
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

