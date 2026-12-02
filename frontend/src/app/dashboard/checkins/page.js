'use client';

import { useEffect, useState, useCallback } from 'react';
import { checkinsAPI, getImageUrl } from '@/lib/api';
import BarcodeScanner from '@/components/BarcodeScanner';
import { timeFormatter, dateFormatter } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  ClockIcon,
  UserIcon,
  CalendarIcon,
  QrCodeIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';

const METHOD_LABELS = { QR: 'QR Code', REMOTE: 'Leitor Remoto', MANUAL: 'Manual' };

function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function CheckinsPage() {
  const toast = useToast();
  const [checkins, setCheckins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerStatus, setScannerStatus] = useState(null); // { success, message, memberName }
  const [dailyTotal, setDailyTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const PAGE_SIZE = 20;

  const loadCheckins = useCallback(async () => {
    try {
      if (checkins.length > 0) setIsRefreshing(true);
      const response = await checkinsAPI.list({ limit: PAGE_SIZE, page, search: search || undefined });
      setCheckins(response.data.checkins || []);
      setPagination(response.data.pagination || { total: 0, pages: 1 });
      const [today] = new Date().toISOString().split('T');
      const todayRes = await checkinsAPI.list({ limit: 1, date: today });
      setDailyTotal(todayRes.data.pagination?.total || 0);
    } catch (error) {
      console.error('Error loading checkins:', error);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [page, search, checkins.length]);

  useEffect(() => {
    loadCheckins();
    const interval = setInterval(loadCheckins, 15000);
    return () => clearInterval(interval);
  }, [loadCheckins]);

  // Reset to page 1 when the search term changes.
  useEffect(() => {
    setPage(1);
  }, [search]);

  const handleQrScan = async (token) => {
    const result = await checkinsAPI.createQr({
      token,
      idempotencyKey: newIdempotencyKey(),
      method: 'QR',
    });
    const data = result.data;
    setScannerStatus({
      success: data.result === 'accepted',
      message: data.message,
      memberName: data.member?.name || null,
      creditBalance: data.credits?.balance ?? null,
    });
    if (data.result === 'accepted') {
      toast.success(data.message);
    } else {
      toast.error(data.message);
    }
    loadCheckins();
    return { success: data.result === 'accepted', message: data.message };
  };

  const formatTime = (dateString) => timeFormatter.format(new Date(dateString));
  const formatDate = (dateString) => dateFormatter.format(new Date(dateString));

  return (
    <div className="space-y-8 animate-fade-in pb-10">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-dark-900">Registo de Presenças</h1>
          <p className="text-gray-500 dark:text-dark-300 mt-1">
            Monitorização de entradas em tempo real · <span className="font-bold text-primary-600">{dailyTotal}</span> hoje
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => { setLoading(true); loadCheckins(); }} className="btn-secondary" disabled={isRefreshing}>
            <ArrowPathIcon className={`h-5 w-5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
          <button
            onClick={() => { setIsScannerOpen(true); setScannerStatus(null); }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary-600 hover:bg-primary-500 text-white font-bold text-sm shadow-lg shadow-primary-500/20 transition-all hover:shadow-glow active:scale-95"
          >
            <QrCodeIcon className="h-5 w-5" />
            Escanear QR
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <MagnifyingGlassIcon className="h-5 w-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar por nome…"
          className="w-full pl-12 pr-4 py-3 rounded-2xl border border-gray-200 dark:border-dark-700 bg-white dark:bg-dark-800/60 text-dark-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/40"
        />
      </div>

      <div className="card-glass p-0 overflow-hidden">
        {loading && checkins.length === 0 ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
          </div>
        ) : (
          <div className="table-container pt-4">
            <table className="table min-w-full table-responsive-cards">
              <thead className="bg-dark-900 dark:bg-black">
                <tr>
                  <th className="text-white py-5 pl-8 rounded-tl-3xl">Membro</th>
                  <th className="text-white py-5">Horário</th>
                  <th className="text-white py-5">Data</th>
                  <th className="text-white py-5">Método</th>
                  <th className="text-white py-5">Créditos</th>
                  <th className="text-white py-5 pr-8 text-right rounded-tr-3xl">Estado</th>
                </tr>
              </thead>
              <tbody>
                {checkins.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-12 text-gray-500 dark:text-dark-300">
                      Sem registos
                    </td>
                  </tr>
                ) : (
                  checkins.map((checkin) => (
                    <tr key={checkin.id} className="hover:bg-white/20 dark:hover:bg-dark-800/10 transition-colors">
                      <td className="py-4 pl-8" data-label="Membro">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-gradient-primary flex items-center justify-center text-white font-bold text-sm shadow-glow-sm overflow-hidden">
                            {checkin.member?.photo ? (
                              <img src={getImageUrl(checkin.member.photo)} alt={checkin.member.name} className="h-full w-full rounded-full object-cover" />
                            ) : (
                              checkin.member?.name?.charAt(0) || <UserIcon className="h-5 w-5" />
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-dark-900 dark:text-white leading-tight">{checkin.member?.name || 'Membro Desconhecido'}</p>
                            <p className="text-[10px] text-dark-400 font-bold uppercase tracking-tighter">{checkin.member?.plan?.name || 'Sem plano'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4" data-label="Horário">
                        <div className="flex items-center gap-2 text-dark-700 dark:text-dark-200 font-medium">
                          <ClockIcon className="h-4 w-4 text-primary-500" />
                          {formatTime(checkin.checkinDatetime)}
                        </div>
                      </td>
                      <td className="py-4 text-gray-600 dark:text-dark-400" data-label="Data">
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="h-4 w-4 text-gray-400" />
                          {formatDate(checkin.checkinDatetime)}
                        </div>
                      </td>
                      <td className="py-4" data-label="Método">
                        <span className="text-[10px] px-2.5 py-1 bg-blue-500/10 text-blue-600 rounded-lg font-bold border border-blue-500/20 uppercase tracking-tighter">
                          {METHOD_LABELS[checkin.method] || 'Manual'}
                        </span>
                      </td>
                      <td className="py-4" data-label="Créditos">
                        <span className="text-xs font-bold text-dark-600 dark:text-dark-300">
                          {checkin.creditBalanceAfter != null ? `${checkin.creditBalanceAfter} restantes` : '—'}
                        </span>
                      </td>
                      <td className="py-4 pr-8 text-right" data-label="Estado">
                        <span className="badge badge-success flex w-fit items-center gap-1 ml-auto">
                          <CheckCircleIcon className="h-3 w-3" />
                          Permitido
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="px-8 py-4 flex items-center justify-between border-t border-white/10 dark:border-dark-700/50">
            <p className="text-xs text-gray-500 dark:text-dark-300 font-medium">
              Página {page} de {pagination.pages} · {pagination.total} registos
            </p>
            <div className="flex gap-2">
              <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Anterior
              </button>
              <button className="btn-secondary" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>
                Próxima
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Scanner modal — stays active between reads */}
      {isScannerOpen && (
        <BarcodeScanner
          onScanSuccess={handleQrScan}
          onClose={() => setIsScannerOpen(false)}
          title="Scanner de Check-in"
          subtitle="Aponte para o QR code do membro"
        />
      )}
      {scannerStatus && scannerStatus.memberName && (
        <div className="sr-only" aria-live="polite">
          {scannerStatus.success ? 'Acesso permitido' : 'Acesso recusado'}: {scannerStatus.memberName}
        </div>
      )}
    </div>
  );
}