'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { enrollmentsAPI } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmModalContext';
import {
  ClipboardDocumentListIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { pt } from 'date-fns/locale';

const statusLabel = {
  PENDING: 'Pendente',
  APPROVED: 'Aprovado',
  REJECTED: 'Rejeitado',
};

const methodLabel = {
  CASH: 'Dinheiro',
  MPESA: 'M-Pesa',
  EMOLA: 'E-mola',
  TRANSFER: 'Transferência',
  MKESH: 'M-Kesh',
  POS: 'POS',
  CONTAMOVEL: 'Conta Móvel',
  BIM: 'BIM',
  BCI: 'BCI',
};

function StatusBadge({ status }) {
  const styles = {
    PENDING: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    APPROVED: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    REJECTED: 'bg-red-500/15 text-red-600 dark:text-red-400',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${styles[status] || styles.PENDING}`}>
      {status === 'PENDING' ? <ClockIcon className="h-3.5 w-3.5" /> : status === 'APPROVED' ? <CheckCircleIcon className="h-3.5 w-3.5" /> : <XCircleIcon className="h-3.5 w-3.5" />}
      {statusLabel[status] || status}
    </span>
  );
}

export default function EnrollmentsPage() {
  const router = useRouter();
  const toast = useToast();
  const { confirm } = useConfirm();
  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('user') || 'null');
      if (!stored || stored.role !== 'ADMIN') {
        router.replace('/dashboard');
        return;
      }
      setUser(stored);
    } catch {
      router.replace('/login');
    }
  }, [router]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await enrollmentsAPI.list();
      setItems(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('Error loading enrollments:', error);
      toast.error(error.response?.data?.error || 'Erro ao carregar pedidos.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (user?.role === 'ADMIN') load();
  }, [user, load]);

  const review = async (item, action) => {
    const isApprove = action === 'APPROVE';
    const ok = await confirm({
      title: isApprove ? 'Aprovar inscrição' : 'Rejeitar inscrição',
      message: isApprove
        ? `Aprovar o pedido de ${item.memberName} para o plano ${item.planName}? O pagamento e os créditos serão registados.`
        : `Rejeitar o pedido de ${item.memberName} para o plano ${item.planName}?`,
      confirmText: isApprove ? 'Aprovar' : 'Rejeitar',
      cancelText: 'Cancelar',
    });
    if (!ok) return;

    setProcessingId(item.id);
    try {
      await enrollmentsAPI.review({ id: item.id, action });
      toast.success(isApprove ? 'Inscrição aprovada e ativada.' : 'Pedido rejeitado.');
      await load();
    } catch (error) {
      console.error('Error reviewing enrollment:', error);
      toast.error(error.response?.data?.error || 'Erro ao processar pedido.');
    } finally {
      setProcessingId(null);
    }
  };

  if (!user || loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  const pending = items.filter((e) => e.status === 'PENDING').length;

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-dark-900 dark:text-white flex items-center gap-3">
            <ClipboardDocumentListIcon className="h-8 w-8 text-primary-500" />
            Validação de Inscrições
          </h1>
          <p className="text-dark-500 dark:text-dark-300 mt-1 font-medium">
            Pedidos de autoinscrição dos membros aguardam aprovação do administrador.
          </p>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2" disabled={loading}>
          <ArrowPathIcon className="h-5 w-5" />
          Atualizar
        </button>
      </div>

      <div className="stat-card max-w-xs">
        <p className="text-xs text-dark-500 dark:text-dark-300 font-semibold uppercase tracking-wider">Pedidos pendentes</p>
        <h2 className="text-3xl font-bold text-dark-900 dark:text-white mt-2">{pending}</h2>
      </div>

      {items.length === 0 ? (
        <div className="card-glass p-10 text-center">
          <ClipboardDocumentListIcon className="h-12 w-12 mx-auto text-dark-400 dark:text-dark-300" />
          <p className="text-dark-600 dark:text-dark-300 font-semibold mt-4">Sem pedidos de inscrição.</p>
        </div>
      ) : (
        <div className="card-glass overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-widest text-dark-400 dark:text-dark-300 border-b border-white/30 dark:border-white/10">
                  <th className="p-4">Membro</th>
                  <th className="p-4">Plano</th>
                  <th className="p-4">Pagamento</th>
                  <th className="p-4">Data</th>
                  <th className="p-4">Estado</th>
                  <th className="p-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-white/20 dark:border-white/5 last:border-0">
                    <td className="p-4">
                      <p className="font-bold text-dark-900 dark:text-white">{item.memberName}</p>
                      <p className="text-xs text-dark-500 dark:text-dark-300">{item.memberEmail || item.memberPhone}</p>
                    </td>
                    <td className="p-4">
                      <p className="font-semibold text-dark-900 dark:text-white">{item.planName}</p>
                      <p className="text-xs text-dark-500 dark:text-dark-300">{Number(item.planPrice || 0).toLocaleString()} MZN</p>
                    </td>
                    <td className="p-4 text-dark-700 dark:text-dark-200">{methodLabel[item.paymentMethod] || item.paymentMethod}</td>
                    <td className="p-4 text-dark-700 dark:text-dark-200">
                      {item.createdAt ? format(new Date(item.createdAt), 'dd/MM/yyyy HH:mm', { locale: pt }) : '-'}
                    </td>
                    <td className="p-4"><StatusBadge status={item.status} /></td>
                    <td className="p-4">
                      {item.status === 'PENDING' ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => review(item, 'APPROVE')}
                            disabled={processingId === item.id}
                            className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 transition-colors disabled:opacity-50"
                            title="Aprovar"
                          >
                            <CheckCircleIcon className="h-5 w-5" />
                          </button>
                          <button
                            onClick={() => review(item, 'REJECT')}
                            disabled={processingId === item.id}
                            className="p-2 rounded-xl bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500/25 transition-colors disabled:opacity-50"
                            title="Rejeitar"
                          >
                            <XCircleIcon className="h-5 w-5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-dark-400 dark:text-dark-300">
                          {item.reviewedAt ? format(new Date(item.reviewedAt), 'dd/MM/yyyy HH:mm', { locale: pt }) : '-'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
