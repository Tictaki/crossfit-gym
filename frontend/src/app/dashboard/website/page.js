'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  GlobeAltIcon,
  ArrowTopRightOnSquareIcon,
  PhotoIcon,
  PlusIcon,
  TrashIcon,
  SparklesIcon,
  UserGroupIcon,
  BuildingStorefrontIcon,
  TagIcon,
  CalendarDaysIcon,
  InboxArrowDownIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  PhoneIcon,
} from '@heroicons/react/24/outline';
import { publicSiteAPI } from '@/lib/api';
import { DEFAULT_PUBLIC_SITE_CONFIG } from '@/lib/publicSiteDefaults';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmModalContext';
import { formatCurrency } from '@/lib/utils';

const TABS = [
  { id: 'hero', label: 'Geral & Hero', icon: GlobeAltIcon },
  { id: 'energy', label: 'Secção Energia', icon: SparklesIcon },
  { id: 'coaches', label: 'Coaches', icon: UserGroupIcon },
  { id: 'spaces', label: 'Espaços', icon: BuildingStorefrontIcon },
  { id: 'plans-events', label: 'Planos & Eventos', icon: CalendarDaysIcon },
  { id: 'bookings', label: 'Reservas', icon: InboxArrowDownIcon },
];

const BOOKING_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pendente', badge: 'badge-warning' },
  { value: 'CONTACTED', label: 'Contactado', badge: 'badge-info' },
  { value: 'DONE', label: 'Concluído', badge: 'badge-success' },
];

function ImageField({ label, value, onChange, onUpload, uploading }) {
  return (
    <div className="space-y-2">
      <label className="label">{label}</label>
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="relative h-20 w-32 rounded-xl overflow-hidden bg-dark-100 dark:bg-dark-800 border border-white/20 shrink-0 flex items-center justify-center">
          {value ? (
            <img src={value} alt={label} className="w-full h-full object-cover" />
          ) : (
            <PhotoIcon className="h-7 w-7 text-dark-400" />
          )}
        </div>
        <div className="flex-1 w-full space-y-2">
          <input
            type="url"
            className="input text-xs"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://... ou carregue uma imagem"
          />
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/30 dark:bg-dark-800/70 border border-white/20 text-xs font-semibold text-dark-800 dark:text-white cursor-pointer hover:border-primary-500 transition-colors">
            <PhotoIcon className="h-4 w-4 text-primary-500" />
            <span>{uploading ? 'A carregar...' : 'Carregar ficheiro'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUpload(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
}

export default function WebsiteAdminPage() {
  const toast = useToast();
  const { confirm } = useConfirm();

  const [activeTab, setActiveTab] = useState('hero');
  const [config, setConfig] = useState(DEFAULT_PUBLIC_SITE_CONFIG);
  const [plans, setPlans] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState(null);
  const [userRole, setUserRole] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [siteRes, bookingsRes] = await Promise.all([
        publicSiteAPI.get(),
        publicSiteAPI.listBookings().catch(() => ({ data: [] })),
      ]);
      if (siteRes.data?.config) setConfig(siteRes.data.config);
      if (siteRes.data?.plans) setPlans(siteRes.data.plans);
      if (Array.isArray(bookingsRes.data)) setBookings(bookingsRes.data);
    } catch (error) {
      console.error('Error loading website manager:', error);
      toast.error('Erro ao carregar definições do site público.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (stored) {
      try {
        setUserRole(JSON.parse(stored).role);
      } catch {
        setUserRole(null);
      }
    }
    loadAll();
  }, [loadAll]);

  const updateField = (field, value) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
  };

  // Hero carousel helpers
  const updateHeroSlide = (index, field, value) => {
    setConfig((prev) => {
      const next = [...(prev.heroSlides || [])];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, heroSlides: next };
    });
  };

  const addHeroSlide = () => {
    setConfig((prev) => {
      const current = Array.isArray(prev.heroSlides) ? prev.heroSlides : [];
      const template = DEFAULT_PUBLIC_SITE_CONFIG.heroSlides?.[0] || {};
      const fallbackImage = prev.heroImage || template.image || '';
      const slides = current.length
        ? current
        : [{ image: fallbackImage, eyebrow: '', title: prev.heroTagline || '', subtitle: '' }];
      return {
        ...prev,
        heroSlides: [
          ...slides,
          { image: template.image || fallbackImage, eyebrow: '', title: '', subtitle: '' },
        ],
      };
    });
  };

  const removeHeroSlide = (index) => {
    setConfig((prev) => {
      const current = prev.heroSlides || [];
      if (current.length <= 1) {
        toast.warning('É necessário manter pelo menos 1 imagem no carrossel.');
        return prev;
      }
      return { ...prev, heroSlides: current.filter((_, i) => i !== index) };
    });
  };

  // About statistics helpers
  const updateAboutStat = (index, field, value) => {
    setConfig((prev) => {
      const next = [...(prev.aboutStats || [])];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, aboutStats: next };
    });
  };

  const addAboutStat = () => {
    setConfig((prev) => ({
      ...prev,
      aboutStats: [
        ...(prev.aboutStats || []),
        { value: '0+', label: 'Novo indicador' },
      ],
    }));
  };

  const removeAboutStat = (index) => {
    setConfig((prev) => ({
      ...prev,
      aboutStats: (prev.aboutStats || []).filter((_, i) => i !== index),
    }));
  };

  const uploadImage = async (file, key, onUploaded) => {
    try {
      setUploadingKey(key);
      const formData = new FormData();
      formData.append('file', file);
      const res = await publicSiteAPI.uploadImage(formData);
      if (res.data?.url) {
        onUploaded(res.data.url);
        toast.success('Imagem carregada com sucesso!');
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(error.response?.data?.error || 'Erro ao enviar imagem.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await publicSiteAPI.save(config);
      if (res.data?.config) setConfig(res.data.config);
      toast.success('Site público atualizado com sucesso!');
    } catch (error) {
      console.error('Error saving website config:', error);
      toast.error(error.response?.data?.error || 'Erro ao guardar alterações.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    const ok = await confirm({
      title: 'Repor Textos e Imagens Padrão?',
      message: 'Isto irá restaurar os textos e exemplos iniciais do site público. Deverá guardar depois para aplicar.',
      confirmText: 'Repor',
      variant: 'warning',
    });
    if (ok) {
      setConfig(DEFAULT_PUBLIC_SITE_CONFIG);
      toast.info('Valores padrão carregados. Clique em Guardar Alterações para publicar.');
    }
  };

  // Coaches helpers
  const updateCoach = (index, field, value) => {
    setConfig((prev) => {
      const next = [...(prev.coaches || [])];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, coaches: next };
    });
  };

  const addCoach = () => {
    setConfig((prev) => ({
      ...prev,
      coaches: [
        ...(prev.coaches || []),
        {
          id: `coach-${Date.now()}`,
          name: 'Novo Coach',
          specialty: 'Coach • Crosstraining',
          hours: '1.500h',
          hoursLabel: 'em box',
          students: '120+',
          studentsLabel: 'atletas',
          badge1: 'x5',
          badge1Label: 'Competições',
          badge2: 'L1',
          badge2Label: 'Certificação',
          image: DEFAULT_PUBLIC_SITE_CONFIG.coaches[0].image,
        },
      ],
    }));
  };

  const removeCoach = (index) => {
    setConfig((prev) => ({
      ...prev,
      coaches: prev.coaches.filter((_, i) => i !== index),
    }));
  };

  // Spaces helpers
  const updateSpace = (index, field, value) => {
    setConfig((prev) => {
      const next = [...(prev.spaces || [])];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, spaces: next };
    });
  };

  const addSpace = () => {
    setConfig((prev) => ({
      ...prev,
      spaces: [
        ...(prev.spaces || []),
        {
          id: `space-${Date.now()}`,
          name: 'NOVA ÁREA',
          headlineWords: ['Eleva', 'O Teu', 'Treino', 'Diário'],
          description: 'Espaço equipado para treinos de força, técnica e alta intensidade.',
          image: DEFAULT_PUBLIC_SITE_CONFIG.spaces[0].image,
        },
      ],
    }));
  };

  const removeSpace = (index) => {
    if ((config.spaces || []).length <= 1) {
      toast.warning('É necessário manter pelo menos 1 espaço.');
      return;
    }
    setConfig((prev) => ({
      ...prev,
      spaces: prev.spaces.filter((_, i) => i !== index),
    }));
  };

  // Events helpers
  const updateEvent = (index, field, value) => {
    setConfig((prev) => {
      const next = [...(prev.events || [])];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, events: next };
    });
  };

  const addEvent = () => {
    setConfig((prev) => ({
      ...prev,
      events: [
        ...(prev.events || []),
        {
          id: `event-${Date.now()}`,
          title: 'Novo Evento da Box',
          date: 'Sábado',
          time: '09:00',
          category: 'Comunidade',
          description: 'Descrição do evento ou workshop aberto aos atletas.',
        },
      ],
    }));
  };

  const removeEvent = (index) => {
    setConfig((prev) => ({
      ...prev,
      events: prev.events.filter((_, i) => i !== index),
    }));
  };

  // Bookings helpers
  const handleBookingStatus = async (id, status) => {
    try {
      await publicSiteAPI.updateBookingStatus(id, status);
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
      toast.success('Estado da reserva atualizado.');
    } catch {
      toast.error('Erro ao atualizar reserva.');
    }
  };

  const handleDeleteBooking = async (id) => {
    const ok = await confirm({
      title: 'Eliminar pedido?',
      message: 'Este pedido de reserva será removido permanentemente.',
      confirmText: 'Eliminar',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await publicSiteAPI.deleteBooking(id);
      setBookings((prev) => prev.filter((b) => b.id !== id));
      toast.success('Pedido removido.');
    } catch {
      toast.error('Erro ao remover pedido.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="loader-spinner" />
      </div>
    );
  }

  if (userRole && userRole !== 'ADMIN') {
    return (
      <div className="card-glass max-w-xl mx-auto text-center space-y-3 py-12">
        <GlobeAltIcon className="h-12 w-12 text-primary-500 mx-auto" />
        <h2 className="text-xl font-bold text-dark-900 dark:text-white">Acesso Restrito</h2>
        <p className="text-sm text-dark-500 dark:text-dark-300">
          Apenas utilizadores com perfil Administrador podem editar o site público.
        </p>
      </div>
    );
  }

  const pendingBookingsCount = bookings.filter((b) => b.status === 'PENDING').length;

  return (
    <div className="space-y-6 animate-fade-in pb-12 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-dark-900 dark:text-white">Gestão do Site Público</h1>
          <p className="text-sm text-dark-500 dark:text-dark-300 mt-1">
            Personalize todas as secções, imagens, coaches, espaços, eventos e reservas recebidas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-lg glass-strong cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={config.enabled !== false}
              onChange={(e) => updateField('enabled', e.target.checked)}
            />
            <div className="w-9 h-5 bg-dark-300 dark:bg-dark-700 rounded-full peer peer-checked:bg-primary-500 relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
            <span className="text-xs font-bold text-dark-800 dark:text-white">
              {config.enabled !== false ? 'Site Ativo' : 'Site Desativado'}
            </span>
          </label>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary btn-sm"
          >
            <ArrowTopRightOnSquareIcon className="h-4 w-4" />
            Ver Site
          </a>

          <button onClick={handleResetDefaults} className="btn-ghost btn-sm" type="button">
            <ArrowPathIcon className="h-4 w-4" />
            Repor Padrões
          </button>

          <button onClick={handleSave} disabled={saving} className="btn-primary btn-sm" type="button">
            <CheckCircleIcon className="h-4 w-4" />
            {saving ? 'A guardar...' : 'Guardar Alterações'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-primary-500 text-white shadow-md shadow-primary-500/30'
                  : 'glass text-dark-700 dark:text-dark-300 hover:border-primary-500/40'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.id === 'bookings' && pendingBookingsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-white text-primary-600 text-[10px] font-black">
                  {pendingBookingsCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          TAB 1: GERAL & HERO
         ===================================================================== */}
      {activeTab === 'hero' && (
        <div className="space-y-6">
          <div className="card-glass space-y-5">
            <h2 className="text-lg font-bold text-dark-900 dark:text-white border-b border-white/10 pb-3">
              Identidade & Contactos Públicos
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="label">Nome da Marca no Site</label>
                <input
                  type="text"
                  className="input"
                  value={config.brandName || ''}
                  onChange={(e) => updateField('brandName', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Telefone (Cabeçalho)</label>
                <input
                  type="text"
                  className="input"
                  value={config.phone || ''}
                  onChange={(e) => updateField('phone', e.target.value)}
                />
              </div>
              <div>
                <label className="label">WhatsApp (somente dígitos, com indicativo)</label>
                <input
                  type="text"
                  className="input"
                  value={config.whatsapp || ''}
                  onChange={(e) => updateField('whatsapp', e.target.value)}
                  placeholder="258840000000"
                />
              </div>
              <div>
                <label className="label">Email de Contacto</label>
                <input
                  type="email"
                  className="input"
                  value={config.email || ''}
                  onChange={(e) => updateField('email', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Morada / Localização</label>
                <input
                  type="text"
                  className="input"
                  value={config.address || ''}
                  onChange={(e) => updateField('address', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Horário de Funcionamento</label>
                <input
                  type="text"
                  className="input"
                  value={config.scheduleSummary || ''}
                  onChange={(e) => updateField('scheduleSummary', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="card-glass space-y-5">
            <h2 className="text-lg font-bold text-dark-900 dark:text-white border-b border-white/10 pb-3">
              Secção Principal (Hero)
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="label">Palavra 1 (Branco)</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroWord1 || ''}
                  onChange={(e) => updateField('heroWord1', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Palavra 2 (Destaque Vermelho)</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroWord2 || ''}
                  onChange={(e) => updateField('heroWord2', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Palavra 3 (Branco)</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroWord3 || ''}
                  onChange={(e) => updateField('heroWord3', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Subtítulo 1</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroSub1 || ''}
                  onChange={(e) => updateField('heroSub1', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Subtítulo 2</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroSub2 || ''}
                  onChange={(e) => updateField('heroSub2', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Subtítulo 3</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroSub3 || ''}
                  onChange={(e) => updateField('heroSub3', e.target.value)}
                />
              </div>
            </div>

            <ImageField
              label="Imagem de Fundo Legada (usada se o carrossel estiver vazio)"
              value={config.heroImage}
              onChange={(val) => updateField('heroImage', val)}
              uploading={uploadingKey === 'heroImage'}
              onUpload={(file) =>
                uploadImage(file, 'heroImage', (url) => updateField('heroImage', url))
              }
            />

            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-dark-900 dark:text-white">
                    Carrossel de Imagens do Hero
                  </h3>
                  <p className="text-xs text-dark-500 dark:text-dark-300 mt-1">
                    As imagens deslizam automaticamente e também podem ser navegadas no site público.
                  </p>
                </div>
                <button onClick={addHeroSlide} type="button" className="btn-primary btn-sm">
                  <PlusIcon className="h-4 w-4" />
                  Adicionar Imagem
                </button>
              </div>

              <div>
                <label className="label">Duração de Cada Slide (milissegundos)</label>
                <input
                  type="number"
                  min={3000}
                  max={15000}
                  step={500}
                  className="input max-w-[220px]"
                  value={config.heroSlideInterval || 6000}
                  onChange={(e) =>
                    updateField(
                      'heroSlideInterval',
                      Math.min(15000, Math.max(3000, Number(e.target.value) || 6000))
                    )
                  }
                />
              </div>

              <div className="space-y-4">
                {(config.heroSlides || []).map((slide, idx) => (
                  <div key={slide.id || idx} className="p-4 rounded-xl glass-subtle border border-white/15 space-y-4">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <span className="font-bold text-sm text-dark-900 dark:text-white">
                        Slide #{idx + 1}
                      </span>
                      <button
                        onClick={() => removeHeroSlide(idx)}
                        type="button"
                        className="btn-danger btn-sm"
                      >
                        <TrashIcon className="h-4 w-4" />
                        Remover
                      </button>
                    </div>

                    <ImageField
                      label={`Imagem do Slide ${idx + 1}`}
                      value={slide.image}
                      onChange={(val) => updateHeroSlide(idx, 'image', val)}
                      uploading={uploadingKey === `heroSlide-${idx}`}
                      onUpload={(file) =>
                        uploadImage(file, `heroSlide-${idx}`, (url) =>
                          updateHeroSlide(idx, 'image', url)
                        )
                      }
                    />

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="label">Etiqueta Superior</label>
                        <input
                          type="text"
                          className="input"
                          value={slide.eyebrow || ''}
                          onChange={(e) => updateHeroSlide(idx, 'eyebrow', e.target.value)}
                          placeholder="Força & Técnica"
                        />
                      </div>
                      <div>
                        <label className="label">Título do Slide</label>
                        <input
                          type="text"
                          className="input"
                          value={slide.title || ''}
                          onChange={(e) => updateHeroSlide(idx, 'title', e.target.value)}
                          placeholder="Domina cada movimento."
                        />
                      </div>
                      <div>
                        <label className="label">Subtítulo do Slide</label>
                        <input
                          type="text"
                          className="input"
                          value={slide.subtitle || ''}
                          onChange={(e) => updateHeroSlide(idx, 'subtitle', e.target.value)}
                          placeholder="Texto curto de apoio"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
              <div>
                <label className="label">Frase Central Inferior</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroTagline || ''}
                  onChange={(e) => updateField('heroTagline', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Texto Botão CTA Principal</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroCtaText || ''}
                  onChange={(e) => updateField('heroCtaText', e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <label className="label">Título Principal da Hero</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroHeadline || ''}
                  onChange={(e) => updateField('heroHeadline', e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <label className="label">Descrição da Hero</label>
                <textarea
                  rows={2}
                  className="input"
                  value={config.heroDescription || ''}
                  onChange={(e) => updateField('heroDescription', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Texto Botão Secundário</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroSecondaryCtaText || ''}
                  onChange={(e) => updateField('heroSecondaryCtaText', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Contagem de Avaliações (Ex: 1.7k)</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroReviewCount || ''}
                  onChange={(e) => updateField('heroReviewCount', e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <label className="label">Etiquetas de Serviços (separadas por vírgula)</label>
                <input
                  type="text"
                  className="input"
                  value={(config.heroServiceTags || []).join(', ')}
                  onChange={(e) =>
                    updateField(
                      'heroServiceTags',
                      e.target.value.split(',').map((tag) => tag.trim()).filter(Boolean)
                    )
                  }
                />
              </div>
              <div>
                <label className="label">Nome do Fundador / Head Coach</label>
                <input
                  type="text"
                  className="input"
                  value={config.founderName || ''}
                  onChange={(e) => updateField('founderName', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Biografia Curta do Fundador</label>
                <input
                  type="text"
                  className="input"
                  value={config.founderBio || ''}
                  onChange={(e) => updateField('founderBio', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="card-glass space-y-5">
            <h2 className="text-lg font-bold text-dark-900 dark:text-white border-b border-white/10 pb-3">
              Cartão Flutuante de Destaque (Inferior Esquerdo)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="label">Título do Cartão</label>
                <input
                  type="text"
                  className="input"
                  value={config.heroCardTitle || ''}
                  onChange={(e) => updateField('heroCardTitle', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Métrica 1 (Valor)</label>
                  <input
                    type="text"
                    className="input"
                    value={config.heroStat1Value || ''}
                    onChange={(e) => updateField('heroStat1Value', e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Métrica 1 (Legenda)</label>
                  <input
                    type="text"
                    className="input"
                    value={config.heroStat1Label || ''}
                    onChange={(e) => updateField('heroStat1Label', e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Métrica 2 (Destaque)</label>
                  <input
                    type="text"
                    className="input"
                    value={config.heroStat2Value || ''}
                    onChange={(e) => updateField('heroStat2Value', e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Métrica 2 (Legenda)</label>
                  <input
                    type="text"
                    className="input"
                    value={config.heroStat2Label || ''}
                    onChange={(e) => updateField('heroStat2Label', e.target.value)}
                  />
                </div>
              </div>
            </div>
            <ImageField
              label="Imagem Miniatura do Cartão"
              value={config.heroCardImage}
              onChange={(val) => updateField('heroCardImage', val)}
              uploading={uploadingKey === 'heroCardImage'}
              onUpload={(file) =>
                uploadImage(file, 'heroCardImage', (url) => updateField('heroCardImage', url))
              }
            />
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: SECÇÃO ENERGIA
         ===================================================================== */}
      {activeTab === 'energy' && (
        <div className="card-glass space-y-5">
          <h2 className="text-lg font-bold text-dark-900 dark:text-white border-b border-white/10 pb-3">
            Banner Atmosférico Central
          </h2>
          <div className="space-y-4">
            <div>
              <label className="label">Texto Superior (Eyebrow)</label>
              <input
                type="text"
                className="input"
                value={config.energyEyebrow || ''}
                onChange={(e) => updateField('energyEyebrow', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Título Principal</label>
              <input
                type="text"
                className="input"
                value={config.energyTitle || ''}
                onChange={(e) => updateField('energyTitle', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Descrição</label>
              <textarea
                rows={3}
                className="input"
                value={config.energyDescription || ''}
                onChange={(e) => updateField('energyDescription', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Texto do Botão CTA</label>
              <input
                type="text"
                className="input"
                value={config.energyCtaText || ''}
                onChange={(e) => updateField('energyCtaText', e.target.value)}
              />
            </div>
            <ImageField
              label="Imagem de Fundo da Secção Energia"
              value={config.energyImage}
              onChange={(val) => updateField('energyImage', val)}
              uploading={uploadingKey === 'energyImage'}
              onUpload={(file) =>
                uploadImage(file, 'energyImage', (url) => updateField('energyImage', url))
              }
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-white/10">
              <div>
                <label className="label">Etiqueta da Secção Serviços</label>
                <input
                  type="text"
                  className="input"
                  value={config.servicesEyebrow || ''}
                  onChange={(e) => updateField('servicesEyebrow', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Título da Secção Serviços</label>
                <input
                  type="text"
                  className="input"
                  value={config.servicesTitle || ''}
                  onChange={(e) => updateField('servicesTitle', e.target.value)}
                />
              </div>
              <div className="md:col-span-3">
                <label className="label">Subtítulo da Secção Serviços</label>
                <input
                  type="text"
                  className="input"
                  value={config.servicesSubtitle || ''}
                  onChange={(e) => updateField('servicesSubtitle', e.target.value)}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-dark-900 dark:text-white">
                    Indicadores da Secção Sobre
                  </h3>
                  <p className="text-xs text-dark-500 dark:text-dark-300 mt-1">
                    Valores apresentados em destaque abaixo do texto principal.
                  </p>
                </div>
                <button onClick={addAboutStat} type="button" className="btn-primary btn-sm">
                  <PlusIcon className="h-4 w-4" />
                  Adicionar Indicador
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(config.aboutStats || []).map((stat, idx) => (
                  <div key={idx} className="p-4 rounded-xl glass-subtle border border-white/15 space-y-3">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <span className="font-bold text-sm text-dark-900 dark:text-white">
                        Indicador #{idx + 1}
                      </span>
                      <button
                        onClick={() => removeAboutStat(idx)}
                        type="button"
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/15 transition-colors"
                        title="Remover indicador"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label">Valor</label>
                        <input
                          type="text"
                          className="input"
                          value={stat.value || ''}
                          onChange={(e) => updateAboutStat(idx, 'value', e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="label">Legenda</label>
                        <input
                          type="text"
                          className="input"
                          value={stat.label || ''}
                          onChange={(e) => updateAboutStat(idx, 'label', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: COACHES
         ===================================================================== */}
      {activeTab === 'coaches' && (
        <div className="space-y-6">
          <div className="card-glass grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="label">Etiqueta Superior</label>
              <input
                type="text"
                className="input"
                value={config.coachesEyebrow || ''}
                onChange={(e) => updateField('coachesEyebrow', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Título da Secção</label>
              <input
                type="text"
                className="input"
                value={config.coachesTitle || ''}
                onChange={(e) => updateField('coachesTitle', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Frase de Rodapé</label>
              <input
                type="text"
                className="input"
                value={config.coachesFooterTagline || ''}
                onChange={(e) => updateField('coachesFooterTagline', e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-dark-900 dark:text-white">
              Equipa de Coaches ({(config.coaches || []).length})
            </h2>
            <button onClick={addCoach} type="button" className="btn-primary btn-sm">
              <PlusIcon className="h-4 w-4" />
              Adicionar Coach
            </button>
          </div>

          <div className="space-y-4">
            {(config.coaches || []).map((coach, idx) => (
              <div key={coach.id || idx} className="card-glass space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="font-bold text-dark-900 dark:text-white">
                    Coach #{idx + 1} — {coach.name}
                  </span>
                  <button
                    onClick={() => removeCoach(idx)}
                    type="button"
                    className="btn-danger btn-sm"
                  >
                    <TrashIcon className="h-4 w-4" />
                    Remover
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="lg:col-span-2">
                    <label className="label">Nome</label>
                    <input
                      type="text"
                      className="input"
                      value={coach.name || ''}
                      onChange={(e) => updateCoach(idx, 'name', e.target.value)}
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="label">Especialidade</label>
                    <input
                      type="text"
                      className="input"
                      value={coach.specialty || ''}
                      onChange={(e) => updateCoach(idx, 'specialty', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Horas (Ex: 9.000h)</label>
                    <input
                      type="text"
                      className="input"
                      value={coach.hours || ''}
                      onChange={(e) => updateCoach(idx, 'hours', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Legenda Horas</label>
                    <input
                      type="text"
                      className="input"
                      value={coach.hoursLabel || ''}
                      onChange={(e) => updateCoach(idx, 'hoursLabel', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Atletas (Ex: 700+)</label>
                    <input
                      type="text"
                      className="input"
                      value={coach.students || ''}
                      onChange={(e) => updateCoach(idx, 'students', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Legenda Atletas</label>
                    <input
                      type="text"
                      className="input"
                      value={coach.studentsLabel || ''}
                      onChange={(e) => updateCoach(idx, 'studentsLabel', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Distintivo 1 (Ex: x21)</label>
                    <input
                      type="text"
                      className="input"
                      value={coach.badge1 || ''}
                      onChange={(e) => updateCoach(idx, 'badge1', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Legenda Distintivo 1</label>
                    <input
                      type="text"
                      className="input"
                      value={coach.badge1Label || ''}
                      onChange={(e) => updateCoach(idx, 'badge1Label', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Distintivo 2 (Ex: x4)</label>
                    <input
                      type="text"
                      className="input"
                      value={coach.badge2 || ''}
                      onChange={(e) => updateCoach(idx, 'badge2', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Legenda Distintivo 2</label>
                    <input
                      type="text"
                      className="input"
                      value={coach.badge2Label || ''}
                      onChange={(e) => updateCoach(idx, 'badge2Label', e.target.value)}
                    />
                  </div>
                </div>

                <ImageField
                  label="Foto do Coach"
                  value={coach.image}
                  onChange={(val) => updateCoach(idx, 'image', val)}
                  uploading={uploadingKey === `coach-${idx}`}
                  onUpload={(file) =>
                    uploadImage(file, `coach-${idx}`, (url) => updateCoach(idx, 'image', url))
                  }
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: ESPAÇOS
         ===================================================================== */}
      {activeTab === 'spaces' && (
        <div className="space-y-6">
          <div className="card-glass grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">Texto Botão Seletor</label>
              <input
                type="text"
                className="input"
                value={config.spacesSelectorLabel || ''}
                onChange={(e) => updateField('spacesSelectorLabel', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Texto CTA Espaços</label>
              <input
                type="text"
                className="input"
                value={config.spacesCtaText || ''}
                onChange={(e) => updateField('spacesCtaText', e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-dark-900 dark:text-white">
              Espaços / Zonas de Treino ({(config.spaces || []).length})
            </h2>
            <button onClick={addSpace} type="button" className="btn-primary btn-sm">
              <PlusIcon className="h-4 w-4" />
              Adicionar Espaço
            </button>
          </div>

          <div className="space-y-4">
            {(config.spaces || []).map((space, idx) => (
              <div key={space.id || idx} className="card-glass space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="font-bold text-dark-900 dark:text-white">
                    Espaço #{idx + 1} — {space.name}
                  </span>
                  <button
                    onClick={() => removeSpace(idx)}
                    type="button"
                    className="btn-danger btn-sm"
                  >
                    <TrashIcon className="h-4 w-4" />
                    Remover
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="label">Nome do Espaço</label>
                    <input
                      type="text"
                      className="input"
                      value={space.name || ''}
                      onChange={(e) => updateSpace(idx, 'name', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Título em 4 Blocos (separados por vírgula)</label>
                    <input
                      type="text"
                      className="input"
                      value={
                        Array.isArray(space.headlineWords)
                          ? space.headlineWords.join(', ')
                          : space.headlineWords || ''
                      }
                      onChange={(e) =>
                        updateSpace(
                          idx,
                          'headlineWords',
                          e.target.value
                            .split(',')
                            .map((w) => w.trim())
                            .filter(Boolean)
                        )
                      }
                      placeholder="Eleva, O Teu, Treino, Diário"
                    />
                  </div>
                </div>

                <div>
                  <label className="label">Descrição</label>
                  <textarea
                    rows={2}
                    className="input"
                    value={space.description || ''}
                    onChange={(e) => updateSpace(idx, 'description', e.target.value)}
                  />
                </div>

                <ImageField
                  label="Fotografia do Espaço"
                  value={space.image}
                  onChange={(val) => updateSpace(idx, 'image', val)}
                  uploading={uploadingKey === `space-${idx}`}
                  onUpload={(file) =>
                    uploadImage(file, `space-${idx}`, (url) => updateSpace(idx, 'image', url))
                  }
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: PLANOS & EVENTOS
         ===================================================================== */}
      {activeTab === 'plans-events' && (
        <div className="space-y-6">
          <div className="card-glass space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-lg font-bold text-dark-900 dark:text-white">
                  Planos Exibidos no Site
                </h2>
                <p className="text-xs text-dark-500 dark:text-dark-300">
                  Os planos ativos vêm diretamente da gestão de Planos do sistema.
                </p>
              </div>
              <Link href="/dashboard/plans" className="btn-secondary btn-sm">
                <TagIcon className="h-4 w-4" />
                Gerir Planos e Preços
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="label">Etiqueta Superior</label>
                <input
                  type="text"
                  className="input"
                  value={config.plansEyebrow || ''}
                  onChange={(e) => updateField('plansEyebrow', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Título da Secção</label>
                <input
                  type="text"
                  className="input"
                  value={config.plansTitle || ''}
                  onChange={(e) => updateField('plansTitle', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Plano em Destaque</label>
                <select
                  className="input"
                  value={config.featuredPlanId || ''}
                  onChange={(e) => updateField('featuredPlanId', e.target.value)}
                >
                  <option value="">Nenhum destaque</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatCurrency(p.price)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label">Subtítulo da Secção Planos</label>
              <input
                type="text"
                className="input"
                value={config.plansSubtitle || ''}
                onChange={(e) => updateField('plansSubtitle', e.target.value)}
              />
            </div>
          </div>

          <div className="card-glass space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-lg font-bold text-dark-900 dark:text-white">
                Eventos & Workshops ({(config.events || []).length})
              </h2>
              <button onClick={addEvent} type="button" className="btn-primary btn-sm">
                <PlusIcon className="h-4 w-4" />
                Adicionar Evento
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="label">Etiqueta Eventos</label>
                <input
                  type="text"
                  className="input"
                  value={config.eventsEyebrow || ''}
                  onChange={(e) => updateField('eventsEyebrow', e.target.value)}
                />
              </div>
              <div>
                <label className="label">Título Secção Eventos</label>
                <input
                  type="text"
                  className="input"
                  value={config.eventsTitle || ''}
                  onChange={(e) => updateField('eventsTitle', e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-4">
              {(config.events || []).map((ev, idx) => (
                <div
                  key={ev.id || idx}
                  className="p-4 rounded-lg glass-subtle space-y-4 border border-white/15"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-dark-900 dark:text-white">
                      Evento #{idx + 1}
                    </span>
                    <button
                      onClick={() => removeEvent(idx)}
                      type="button"
                      className="btn-danger btn-sm"
                    >
                      <TrashIcon className="h-4 w-4" />
                      Remover
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="md:col-span-2">
                      <label className="label">Título</label>
                      <input
                        type="text"
                        className="input"
                        value={ev.title || ''}
                        onChange={(e) => updateEvent(idx, 'title', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label">Categoria</label>
                      <input
                        type="text"
                        className="input"
                        value={ev.category || ''}
                        onChange={(e) => updateEvent(idx, 'category', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label">Data / Frequência</label>
                      <input
                        type="text"
                        className="input"
                        value={ev.date || ''}
                        onChange={(e) => updateEvent(idx, 'date', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label">Hora</label>
                      <input
                        type="text"
                        className="input"
                        value={ev.time || ''}
                        onChange={(e) => updateEvent(idx, 'time', e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="label">Descrição</label>
                      <input
                        type="text"
                        className="input"
                        value={ev.description || ''}
                        onChange={(e) => updateEvent(idx, 'description', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 6: RESERVAS & PEDIDOS
         ===================================================================== */}
      {activeTab === 'bookings' && (
        <div className="card-glass space-y-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h2 className="text-lg font-bold text-dark-900 dark:text-white">
                Pedidos & Reservas do Site ({bookings.length})
              </h2>
              <p className="text-xs text-dark-500 dark:text-dark-300">
                Registos enviados por visitantes nos botões de reserva do site público
              </p>
            </div>
            <button onClick={loadAll} type="button" className="btn-secondary btn-sm">
              <ArrowPathIcon className="h-4 w-4" />
              Atualizar
            </button>
          </div>

          {bookings.length === 0 ? (
            <div className="py-12 text-center text-sm text-dark-500 dark:text-dark-300">
              Ainda não existem reservas submetidas através do site público.
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((booking) => {
                const statusInfo =
                  BOOKING_STATUS_OPTIONS.find((s) => s.value === booking.status) ||
                  BOOKING_STATUS_OPTIONS[0];
                const cleanPhone = String(booking.phone || '').replace(/\D/g, '');
                return (
                  <div
                    key={booking.id}
                    className="p-4 rounded-lg glass-strong flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-bold text-dark-900 dark:text-white">
                          {booking.name}
                        </span>
                        <span className={statusInfo.badge}>{statusInfo.label}</span>
                        <span className="text-xs font-semibold text-primary-500">
                          {booking.type}
                          {booking.target ? ` • ${booking.target}` : ''}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-dark-600 dark:text-dark-300">
                        <span className="inline-flex items-center gap-1">
                          <PhoneIcon className="h-3.5 w-3.5 text-primary-500" />
                          {booking.phone}
                        </span>
                        {booking.email && <span>{booking.email}</span>}
                        {booking.preferredDate && (
                          <span>Preferência: {booking.preferredDate}</span>
                        )}
                        <span>
                          {new Date(booking.createdAt).toLocaleString('pt-PT')}
                        </span>
                      </div>

                      {booking.notes && (
                        <p className="text-xs text-dark-500 dark:text-dark-400 italic">
                          “{booking.notes}”
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {cleanPhone && (
                        <a
                          href={`https://wa.me/${cleanPhone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary btn-sm text-xs"
                        >
                          WhatsApp
                        </a>
                      )}
                      <select
                        value={booking.status}
                        onChange={(e) => handleBookingStatus(booking.id, e.target.value)}
                        className="px-3 py-2 rounded-xl bg-white/30 dark:bg-dark-800 border border-white/20 text-xs font-semibold text-dark-900 dark:text-white"
                      >
                        {BOOKING_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleDeleteBooking(booking.id)}
                        type="button"
                        className="p-2 rounded-xl text-red-500 hover:bg-red-500/15 transition-colors"
                        title="Eliminar"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

