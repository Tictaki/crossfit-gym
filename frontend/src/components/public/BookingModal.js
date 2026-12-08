'use client';

import { useState, useEffect } from 'react';
import { XMarkIcon, CheckCircleIcon, ArrowUpRightIcon } from '@heroicons/react/24/outline';
import BrandDotMark from './BrandDotMark';

export default function BookingModal({
  isOpen,
  onClose,
  initialType = 'Aula Experimental',
  initialTarget = '',
  whatsappNumber = '',
  brandName = 'CROSSTRAINING GYM',
}) {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    type: initialType,
    target: initialTarget,
    preferredDate: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm((prev) => ({
        ...prev,
        type: initialType || 'Aula Experimental',
        target: initialTarget || '',
      }));
      setError('');
      setSubmitted(false);
    }
  }, [isOpen, initialType, initialTarget]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/public-site/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao enviar pedido');
      }
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Não foi possível enviar o pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  const cleanWhatsapp = String(whatsappNumber || '').replace(/\D/g, '');
  const whatsappMessage = encodeURIComponent(
    `Olá ${brandName}! Gostaria de agendar (${form.type}${form.target ? ` - ${form.target}` : ''}). Nome: ${form.name || '-'}`
  );

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-md"
        onClick={onClose}
      />
      <div className="relative w-full max-w-lg rounded-3xl bg-[#0a0a0c] border border-white/15 shadow-[0_25px_70px_rgba(0,0,0,0.9)] overflow-hidden text-white">
        <div className="h-1 w-full bg-gradient-to-r from-primary-600 via-primary-500 to-red-700" />

        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <BrandDotMark size={28} />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary-500">
                  {brandName}
                </p>
                <h3 className="text-2xl font-bold tracking-tight text-white">
                  {submitted ? 'Pedido Recebido' : 'Reservar na Box'}
                </h3>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition-colors"
              aria-label="Fechar"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>

          {submitted ? (
            <div className="py-6 text-center space-y-5">
              <div className="mx-auto h-16 w-16 rounded-full bg-primary-500/15 border border-primary-500/40 flex items-center justify-center">
                <CheckCircleIcon className="h-9 w-9 text-primary-500" />
              </div>
              <div className="space-y-2">
                <p className="text-lg font-semibold text-white">
                  Obrigado, {form.name}!
                </p>
                <p className="text-sm text-white/65 max-w-sm mx-auto">
                  A nossa equipa recebeu o teu pedido ({form.type}
                  {form.target ? ` — ${form.target}` : ''}) e entrará em contacto brevemente.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
                {cleanWhatsapp && (
                  <a
                    href={`https://wa.me/${cleanWhatsapp}?text=${whatsappMessage}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                  >
                    Falar no WhatsApp
                    <ArrowUpRightIcon className="h-4 w-4" />
                  </a>
                )}
                <button
                  onClick={onClose}
                  className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  Concluir
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-medium">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-white/60 mb-1.5">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ex: João Silva"
                    className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/15 text-white placeholder-white/30 text-sm focus:outline-none focus:border-primary-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-white/60 mb-1.5">
                    Telefone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+258 84 000 0000"
                    className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/15 text-white placeholder-white/30 text-sm focus:outline-none focus:border-primary-500 transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-white/60 mb-1.5">
                    Tipo de Reserva
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-[#121318] border border-white/15 text-white text-sm focus:outline-none focus:border-primary-500 transition-colors"
                  >
                    <option value="Aula Experimental">Aula Experimental</option>
                    <option value="Inscrição em Plano">Inscrição em Plano</option>
                    <option value="Sessão com Coach">Sessão com Coach</option>
                    <option value="Evento / Workshop">Evento / Workshop</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-white/60 mb-1.5">
                    Data / Horário Preferido
                  </label>
                  <input
                    type="text"
                    value={form.preferredDate}
                    onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
                    placeholder="Ex: Amanhã às 18:00"
                    className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/15 text-white placeholder-white/30 text-sm focus:outline-none focus:border-primary-500 transition-colors"
                  />
                </div>
              </div>

              {form.target && (
                <div className="px-4 py-2.5 rounded-xl bg-primary-500/10 border border-primary-500/30 flex items-center justify-between">
                  <span className="text-xs text-white/75">Selecionado:</span>
                  <span className="text-xs font-bold text-primary-500 uppercase tracking-wider">
                    {form.target}
                  </span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/60 mb-1.5">
                  Email (opcional)
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="seu@email.com"
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/15 text-white placeholder-white/30 text-sm focus:outline-none focus:border-primary-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/60 mb-1.5">
                  Observações
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Nível de experiência, objetivo ou dúvidas..."
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/15 text-white placeholder-white/30 text-sm focus:outline-none focus:border-primary-500 transition-colors resize-none"
                />
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-gradient-primary hover:shadow-glow text-white text-xs font-bold uppercase tracking-[0.14em] transition-all disabled:opacity-60"
                >
                  {submitting ? 'A enviar...' : 'Confirmar Reserva'}
                  <ArrowUpRightIcon className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

