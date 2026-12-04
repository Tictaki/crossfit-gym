'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { membersAPI, plansAPI, paymentsAPI, getImageUrl } from '@/lib/api';
import PlanCard from '@/components/dashboard/PlanCard';
import {
  UserIcon,
  PhoneIcon,
  CalendarIcon,
  CreditCardIcon,
  ClipboardDocumentCheckIcon,
  ArrowLeftIcon,
  PencilSquareIcon,
  TrashIcon,
  NoSymbolIcon,
  CheckCircleIcon,
  QrCodeIcon,
  BanknotesIcon,
  PrinterIcon,
  ShareIcon,
  EyeIcon,
  DocumentMagnifyingGlassIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmModalContext';

export const runtime = 'edge';

export default function MemberDetailsPage({ params }) {
  const toast = useToast();
  const { confirm } = useConfirm();
  const router = useRouter();
  const { id } = params;
  const [member, setMember] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [plans, setPlans] = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // QR Card State
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [qrData, setQrData] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState(null);
  const [qrSharing, setQrSharing] = useState(false);
  

  useEffect(() => {
    loadMember();
    loadPlans();
  }, [id]);

  const loadMember = async () => {
    try {
      const response = await membersAPI.get(id);
      setMember(response.data);
    } catch (err) {
      console.error('Error loading member:', err);
      setError('Erro ao carregar os dados do membro.');
    } finally {
      setLoading(false);
    }
  };

  const loadPlans = async () => {
    try {
      const response = await plansAPI.list();
      setPlans(response.data);
    } catch (err) {
      console.error('Error loading plans:', err);
    }
  };

  const handleSuspend = async () => {
    if (await confirm({
      title: 'Suspender Membro?',
      message: 'Tem a certeza que deseja suspender este membro? O acesso será bloqueado.',
      confirmText: 'Suspender',
      variant: 'warning'
    })) {
    try {
      await membersAPI.suspend(id);
      loadMember(); // Reload to update status
      toast.success('Membro suspenso com sucesso!');
    } catch (err) {
      toast.error('Erro ao suspender membro');
    }
  }
  };

  const handleActivate = async () => {
    if (await confirm({
      title: 'Reativar Membro?',
      message: 'Deseja reativar este membro? O acesso será restaurado imediatamente.',
      confirmText: 'Reativar',
      variant: 'info'
    })) {
    try {
      await membersAPI.activate(id);
      loadMember(); // Reload to update status
      toast.success('Membro reativado com sucesso!');
    } catch (err) {
      toast.error('Erro ao reativar membro');
    }
  }
  };

  const handleAssignPlan = async () => {
    if (!selectedPlan) return;
    
    setIsSubmitting(true);
    try {
      await paymentsAPI.create({
        memberId: id,
        planId: selectedPlan.id,
        amount: selectedPlan.price,
        paymentMethod
      });
      
      setIsModalOpen(false);
      setSelectedPlan(null);
      loadMember(); // Refresh member data
      toast.success('Plano atribuído com sucesso!');
    } catch (err) {
      console.error('Error assigning plan:', err);
      toast.error(err.response?.data?.error || 'Erro ao atribuir plano');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadInvoice = (paymentId) => {
    // Get token from localStorage and add to URL for iframe authentication
    const token = localStorage.getItem('token');
    const pdfUrl = `/api/payments/${paymentId}/receipt?token=${token}`;
    
    console.log('Opening Invoice URL:', pdfUrl);
    window.open(pdfUrl, '_blank');
  };

  const openQrCard = async () => {
    setIsQrOpen(true);
    setQrError(null);
    setQrLoading(true);
    try {
      const response = await membersAPI.getQRCode(id);
      setQrData(response.data);
    } catch (err) {
      setQrError('Erro ao carregar o cartão QR.');
    } finally {
      setQrLoading(false);
    }
  };

  const issueQrCard = async () => {
    setQrLoading(true);
    setQrError(null);
    try {
      const response = await membersAPI.issueQRCode(id);
      setQrData(response.data);
      toast.success('Cartão QR emitido com sucesso!');
    } catch (err) {
      setQrError('Erro ao emitir o cartão QR.');
    } finally {
      setQrLoading(false);
    }
  };

  const revokeQrCard = async () => {
    if (
      !(await confirm({
        title: 'Revogar Cartão QR?',
        message: 'O cartão atual deixará de funcionar imediatamente. Poderá emitir um novo cartão depois.',
        confirmText: 'Revogar',
        variant: 'danger',
      }))
    ) {
      return;
    }
    setQrLoading(true);
    try {
      await membersAPI.revokeQRCode(id);
      const response = await membersAPI.getQRCode(id);
      setQrData(response.data);
      toast.success('Cartão QR revogado.');
    } catch (err) {
      setQrError('Erro ao revogar o cartão QR.');
    } finally {
      setQrLoading(false);
    }
  };

  const shareQrCardWhatsApp = async () => {
    if (!member) return;
    setQrSharing(true);
    try {
      const response = await membersAPI.getQRCodeShareLink(id);
      const url = response.data?.url;
      if (!url) throw new Error('missing share url');

      const phone = (response.data?.phone || member.whatsapp || member.phone || '').replace(/[^0-9]/g, '');
      const message =
        `Olá *${member.name}*!\n\n` +
        `Aqui está o seu cartão de acesso digital da *Crosstraining Gym*. ` +
        `Apresente este QR code na recepção para fazer o check-in:\n\n${url}`;
      const target = phone ? `https://wa.me/${phone}` : 'https://wa.me/';
      window.open(`${target}?text=${encodeURIComponent(message)}`, '_blank');
    } catch (err) {
      toast.error('Não foi possível preparar a partilha do cartão.');
    } finally {
      setQrSharing(false);
    }
  };

  const qrCardMember = qrData?.member || member;
  

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (error || !member) {
    return (
      <div className="text-center py-12">
        <p className="text-red-500 text-lg">{error || 'Membro não encontrado'}</p>
        <Link href="/dashboard/members" className="text-primary-600 hover:underline mt-4 inline-block">
          Voltar para Lista
        </Link>
      </div>
    );
  }

  const statusColors = {
    ACTIVE: 'text-green-600 bg-green-100 border-green-200',
    INACTIVE: 'text-red-600 bg-red-100 border-red-200',
    SUSPENDED: 'text-yellow-600 bg-yellow-100 border-yellow-200',
  };

  const statusLabels = {
    ACTIVE: 'Ativo',
    INACTIVE: 'Inativo',
    SUSPENDED: 'Suspenso',
  };

  return (
    <div className="space-y-8 animate-fade-in pb-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/members" className="p-2 rounded-full hover:bg-white/50 transition-colors">
            <ArrowLeftIcon className="h-6 w-6 text-dark-500 dark:text-dark-200" />
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-dark-900 dark:text-white flex items-center gap-3">
              {member.name}
              <span className={`px-3 py-1 rounded-full text-sm font-bold border ${statusColors[member.status] || 'text-gray-600 bg-gray-100'}`}>
                {statusLabels[member.status] || member.status}
              </span>
            </h1>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <p className="text-gray-500 dark:text-dark-300 dark:text-dark-400 mt-1 flex items-center gap-2">
                <PhoneIcon className="h-4 w-4" /> {member.phone}
              </p>
              {member.whatsapp && (
                <p className="text-green-600 dark:text-green-400 mt-1 flex items-center gap-2 font-medium">
                  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.771-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.085.005.213.005.324.249l.454 1.109c.045.11.076.223.008.355-.077.15-.115.247-.231.38-.116.133-.242.297-.346.399-.113.111-.23.232-.1.455.13.223.578.953 1.24 1.541.856.762 1.577 1.001 1.808 1.112.23.111.364.093.5-.06.136-.153.579-.673.733-.903.154-.23.308-.192.52-.115.212.077 1.341.633 1.572.748.23.115.385.173.442.271.058.099.058.569-.086.974z"/>
                  </svg>
                  {member.whatsapp}
                </p>
              )}
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={openQrCard} 
            className="btn-secondary"
          >
            <QrCodeIcon className="h-5 w-5" />
            Cartão QR
          </button>
          <button 
            onClick={() => {
              const message = `Olá *${member.name}*!\n\nAqui é da *Crosstraining Gym*. Gostaríamos de entrar em contacto.`;
              const targetPhone = (member.whatsapp || member.phone).replace(/[^0-9]/g, '');
              window.open(`https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`, '_blank');
            }}
            className="btn-secondary text-green-600 hover:bg-green-50 border-green-100"
          >
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.771-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.085.005.213.005.324.249l.454 1.109c.045.11.076.223.008.355-.077.15-.115.247-.231.38-.116.133-.242.297-.346.399-.113.111-.23.232-.1.455.13.223.578.953 1.24 1.541.856.762 1.577 1.001 1.808 1.112.23.111.364.093.5-.06.136-.153.579-.673.733-.903.154-.23.308-.192.52-.115.212.077 1.341.633 1.572.748.23.115.385.173.442.271.058.099.058.569-.086.974z"/>
            </svg>
            WhatsApp
          </button>
          <Link href={`/dashboard/members/${id}/edit`} className="btn-secondary text-blue-600 hover:bg-blue-50 border-blue-100">
            <PencilSquareIcon className="h-5 w-5" />
            Editar
          </Link>
          {member.status === 'SUSPENDED' ? (
            <button onClick={handleActivate} className="btn-secondary text-green-600 hover:bg-green-50 border-green-100">
              <CheckCircleIcon className="h-5 w-5" />
              Reativar
            </button>
          ) : (
            <button onClick={handleSuspend} className="btn-secondary text-yellow-600 hover:bg-yellow-50 border-yellow-100">
              <NoSymbolIcon className="h-5 w-5" />
              Suspender
            </button>
          )}
          <button 
            onClick={async () => {
              if (await confirm({
                title: 'Eliminar Membro?',
                message: 'Tem a certeza que deseja eliminar este membro permanentemente? Esta ação não pode ser desfeita.',
                confirmText: 'Eliminar',
                variant: 'danger'
              })) {
                try {
                  await membersAPI.delete(id);
                  toast.success('Membro eliminado com sucesso');
                  router.push('/dashboard/members');
                } catch (err) {
                  toast.error('Erro ao eliminar membro');
                }
              }
            }}
            className="btn-secondary text-red-600 hover:bg-red-50 border-red-100"
          >
            <TrashIcon className="h-5 w-5" />
            Apagar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Profile & Plan */}
        <div className="space-y-6">
          {/* Profile Card */}
          <div className="card-glass overflow-hidden">
            <div className="flex flex-col items-center text-center p-6 bg-gradient-to-b from-primary-500/5 to-transparent">
              <div className="h-40 w-40 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-6xl font-bold mb-4 shadow-2xl shadow-primary-500/20 border-4 border-white dark:border-dark-700 overflow-hidden relative aspect-square">
                {member.photo ? (
                  <img 
                    src={getImageUrl(member.photo)} 
                    alt={member.name} 
                    className="h-full w-full object-cover object-center" 
                  />
                ) : (
                  <span className="flex items-center justify-center w-full h-full select-none">{member.name.charAt(0)}</span>
                )}
              </div>
              <h2 className="text-xl font-bold text-dark-900 dark:text-white">{member.name}</h2>
              <p className="text-gray-500 dark:text-dark-300 dark:text-dark-300">{member.email || 'Sem email registado'}</p>
            </div>
            
            <div className="p-6 pt-0 space-y-4">
              <div className="flex justify-between items-center text-sm border-b border-white/10 dark:border-dark-700/50 pb-3">
                <span className="text-dark-400 dark:text-dark-300 dark:text-dark-300">Género</span>
                <span className="font-bold text-dark-700 dark:text-dark-300">{member.gender === 'M' ? 'Masculino' : member.gender === 'F' ? 'Feminino' : 'MALE' ? 'Masculino' : 'FEMALE' ? 'Feminino' : member.gender}</span>
              </div>
              <div className="flex justify-between items-center text-sm border-b border-white/10 dark:border-dark-700/50 pb-3">
                <span className="text-dark-400 dark:text-dark-300 dark:text-dark-300">Nascimento</span>
                <span className="font-bold text-dark-700 dark:text-dark-300">
                  {member.birthDate ? new Date(member.birthDate).toLocaleDateString('pt-PT') : '-'}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm border-b border-white/10 dark:border-dark-700/50 pb-3">
                <span className="text-dark-400 dark:text-dark-300">Data de Inscrição</span>
                <span className="font-bold text-dark-700 dark:text-dark-300">
                  {(member.enrollmentDate || member.createdAt) ? new Date(member.enrollmentDate || member.createdAt).toLocaleDateString('pt-PT') : '-'}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-dark-400 dark:text-dark-300">Registo no Sistema</span>
                <span className="font-bold text-dark-700 dark:text-dark-300 italic text-[10px]">
                  {new Date(member.createdAt).toLocaleString('pt-PT')}
                </span>
              </div>
            </div>
          </div>

          {/* Plan Status Card */}
          <div className="card-glass bg-gradient-to-br from-dark-900 via-dark-800 to-dark-900 text-white border-none shadow-glow-sm overflow-hidden group">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(245,7,7,0.15),transparent)] opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
            
            <div className="relative z-10 p-6">
              <h3 className="text-lg font-bold flex items-center gap-2 mb-6 text-primary-500">
                <CreditCardIcon className="h-5 w-5" />
                Plano Atual
              </h3>
              
              {member.plan ? (
                <>
                  <div className="flex justify-between items-end mb-4">
                    <span className="text-3xl font-bold tracking-tight">{member.plan.name}</span>
                    <span className="text-primary-500 font-bold mb-1">{member.plan.price?.toLocaleString()} MZN</span>
                  </div>
                  
                  <div className="space-y-6 mt-8">
                    <div>
                      <div className="flex justify-between text-[10px] mb-2 text-dark-400 dark:text-dark-300 dark:text-dark-300 uppercase font-bold tracking-widest">
                        <span>Início do Plano</span>
                        <span className="text-white">{member.startDate ? new Date(member.startDate).toLocaleDateString('pt-PT') : '-'}</span>
                      </div>
                      <div className="flex justify-between text-[10px] mb-2 text-dark-400 dark:text-dark-300 dark:text-dark-300 uppercase font-bold tracking-widest">
                        <span>Vencimento</span>
                        <span className="text-primary-400">{new Date(member.expirationDate).toLocaleDateString('pt-PT')}</span>
                      </div>
                      <div className="w-full bg-white/5 rounded-full h-1.5 overflow-hidden">
                        <div 
                          className="bg-primary-500 h-full rounded-full shadow-glow-sm" 
                          style={{ width: '60%' }} // Placeholder logic
                        ></div>
                      </div>
                    </div>
                    
                    <button 
                      onClick={() => setIsModalOpen(true)}
                      className="w-full py-4 bg-primary-600 hover:bg-primary-500 text-white rounded-2xl font-bold uppercase tracking-widest text-xs transition-all duration-300 shadow-lg shadow-primary-900/50 hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2"
                    >
                      Renovar Plano
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <div className="inline-flex p-4 rounded-full bg-white/5 mb-4">
                    <CreditCardIcon className="h-8 w-8 text-dark-400 dark:text-dark-300 dark:text-dark-300" />
                  </div>
                  <p className="text-dark-400 dark:text-dark-300 dark:text-dark-300 font-medium mb-6">Nenhum plano ativo encontrado</p>
                  <button 
                    onClick={() => setIsModalOpen(true)}
                    className="w-full py-4 bg-white text-dark-900 rounded-2xl font-bold uppercase tracking-widest text-xs transition-all duration-300 hover:bg-primary-500 hover:text-white"
                  >
                    Atribuir Plano
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: History */}
        <div className="lg:col-span-2 space-y-6">
          {/* Check-ins History */}
          <div className="card-glass p-0">
            <div className="p-6 border-b border-white/10 dark:border-dark-700/50 flex items-center justify-between">
              <h3 className="text-lg font-bold text-dark-900 dark:text-white flex items-center gap-2">
                <ClipboardDocumentCheckIcon className="h-5 w-5 text-primary-500" />
                Histórico de Presenças
              </h3>
            </div>
            
            <div className="p-6">
              {member.checkins && member.checkins.length > 0 ? (
                <div className="space-y-4">
                  {member.checkins.slice(0, 5).map((checkin) => (
                    <div key={checkin.id} className="flex items-center justify-between p-4 rounded-2xl bg-white/30 dark:bg-dark-800/20 border border-white/20 dark:border-dark-700/50 hover:bg-white/50 dark:hover:bg-dark-800/40 transition-colors group">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-green-500/10 text-green-500 rounded-xl group-hover:scale-110 transition-transform">
                          <CheckCircleIcon className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="font-bold text-dark-900 dark:text-white">Check-in Realizado</p>
                          <p className="text-xs text-dark-400 dark:text-dark-300 mt-0.5 font-medium uppercase tracking-wider">Acesso: {checkin.method || 'Biometria'}</p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-dark-500 dark:text-dark-200 dark:text-dark-400 bg-white/50 dark:bg-dark-900/50 px-3 py-1.5 rounded-lg border border-white/50 dark:border-dark-700/50 shadow-sm">
                        {new Date(checkin.checkinDatetime).toLocaleString('pt-PT')}
                      </span>
                    </div>
                  ))}
                  {member.checkins.length > 5 && (
                    <button className="w-full text-center text-xs text-primary-500 font-bold uppercase tracking-widest hover:text-primary-400 py-3 mt-2">
                      Ver tudo o histórico
                    </button>
                  )}
                </div>
              ) : (
                <div className="text-center py-12 bg-white/10 dark:bg-dark-800/10 rounded-3xl border border-dashed border-white/20 dark:border-dark-700/50">
                  <p className="text-dark-400 dark:text-dark-300 font-medium">Sem registos de presença</p>
                </div>
              )}
            </div>
          </div>

          {/* Payments History */}
          <div className="card-glass p-0 overflow-hidden">
            <div className="p-6 border-b border-white/10 dark:border-dark-700/50">
              <h3 className="text-lg font-bold text-dark-900 dark:text-white flex items-center gap-2">
                <BanknotesIcon className="h-5 w-5 text-green-500" />
                Histórico de Pagamentos
              </h3>
            </div>
            
            <div className="overflow-x-auto">
              {member.payments && member.payments.length > 0 ? (
                <table className="table text-left">
                  <thead className="bg-white/30 dark:bg-white/5">
                    <tr>
                      <th className="px-6 py-4 text-xs font-bold text-dark-400 dark:text-dark-300 uppercase tracking-widest">Data</th>
                      <th className="px-6 py-4 text-xs font-bold text-dark-400 dark:text-dark-300 uppercase tracking-widest">Plano</th>
                      <th className="px-6 py-4 text-xs font-bold text-dark-400 dark:text-dark-300 uppercase tracking-widest">Valor</th>
                      <th className="px-6 py-4 text-xs font-bold text-dark-400 dark:text-dark-300 uppercase tracking-widest">Método</th>
                      <th className="px-6 py-4 text-xs font-bold text-dark-400 dark:text-dark-300 uppercase tracking-widest text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 dark:divide-dark-800/50">
                    {member.payments.map((payment) => (
                      <tr key={payment.id} className="hover:bg-white/20 dark:hover:bg-dark-800/10 transition-colors">
                        <td className="px-6 py-4 font-bold text-dark-700 dark:text-dark-300">
                          {new Date(payment.paymentDate).toLocaleDateString('pt-PT')}
                        </td>
                        <td className="px-6 py-4 text-sm font-medium text-dark-500 dark:text-dark-200 dark:text-dark-400">{payment.plan?.name}</td>
                        <td className="px-6 py-4 font-bold text-dark-900 dark:text-white">
                          {payment.amount?.toLocaleString()} MZN
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-[10px] font-bold uppercase tracking-tighter px-2.5 py-1 bg-white/50 dark:bg-dark-800/50 rounded-lg border border-white/50 dark:border-dark-700/50 text-dark-500 dark:text-dark-200">
                            {payment.paymentMethod}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                const token = localStorage.getItem('token');
                                const pdfUrl = `/api/payments/${payment.id}/receipt?token=${token}`;
                                const message = `Olá *${member.name}*!\n\nAqui está o recibo do seu pagamento na *Crosstraining Gym*. Obrigado pela preferência e bons treinos!\n\n*Aceda à sua fatura aqui:*\n${pdfUrl}`;
                                const phone = member.phone.replace(/[^0-9]/g, '');
                                window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank');
                              }}
                              className="p-2 rounded-xl bg-green-500/10 text-green-600 hover:bg-green-500 hover:text-white transition-all group"
                              title="Partilhar WhatsApp"
                            >
                              <ShareIcon className="h-5 w-5" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleDownloadInvoice(payment.id);
                              }}
                              className="p-2 rounded-xl bg-primary-500/10 text-primary-600 hover:bg-primary-500 hover:text-white transition-all group"
                              title="Ver Fatura"
                            >
                              <EyeIcon className="h-5 w-5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="text-center py-12 text-dark-400 dark:text-dark-300 font-medium">
                  <p>Sem registos de pagamento</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* QR Card Modal */}
      {isQrOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 pb-20 sm:pb-6">
          <div className="absolute inset-0 bg-dark-950/60 backdrop-blur-md animate-fade-in" onClick={() => setIsQrOpen(false)} />
          <div className="relative w-full max-w-sm bg-white/70 dark:bg-dark-900/60 backdrop-blur-3xl rounded-[2.5rem] shadow-glass-premium overflow-hidden animate-slide-up border border-white/40 dark:border-white/10">
            <div className="p-8 pb-0 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-dark-900 dark:text-white">Cartão de Acesso</h2>
                <p className="text-dark-400 dark:text-dark-300 font-medium mt-1">QR Code permanente do membro</p>
              </div>
              <button
                onClick={() => setIsQrOpen(false)}
                className="p-3 rounded-2xl bg-dark-100 dark:bg-dark-800 text-dark-500 dark:text-dark-200 hover:scale-110 transition-transform"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <div className="p-8">
              {qrError && <p className="text-red-500 text-sm text-center mb-4">{qrError}</p>}

              {/* Card face */}
              <div className="rounded-[2rem] bg-gradient-to-br from-dark-900 via-dark-800 to-dark-900 text-white p-6 relative overflow-hidden shadow-xl">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(245,7,7,0.2),transparent)]" />
                <div className="relative z-10 space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="h-16 w-16 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-2xl font-bold overflow-hidden border-2 border-white/30">
                      {qrCardMember?.photo ? (
                        <img src={getImageUrl(qrCardMember.photo)} alt={member.name} className="h-full w-full object-cover" />
                      ) : (
                        <span>{member.name?.charAt(0)}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-lg leading-tight truncate">{member.name}</p>
                      <p className="text-xs text-white/60">{qrCardMember?.plan?.name || 'Sem plano'}</p>
                    </div>
                  </div>
                  <div className="flex justify-between text-[10px] uppercase tracking-widest font-bold text-white/60">
                    <span>Validade</span>
                    <span className="text-primary-400">
                      {member.expirationDate ? new Date(member.expirationDate).toLocaleDateString('pt-PT') : '—'}
                    </span>
                  </div>
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-[10px] uppercase tracking-widest font-bold text-white/60">Créditos</p>
                      <p className="text-3xl font-black leading-none">
                        {qrData?.credits?.balance ?? qrCardMember?.credits?.balance ?? 0}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-widest font-bold text-white/60">Válidos até</p>
                      <p className="text-xs font-bold text-primary-400">
                        {qrData?.credits?.validUntil
                          ? new Date(qrData.credits.validUntil).toLocaleDateString('pt-PT')
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* QR / actions */}
              <div className="mt-6">
                {qrLoading ? (
                  <div className="flex flex-col items-center justify-center h-56 gap-3">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
                    <p className="text-sm text-dark-400 font-medium">A processar…</p>
                  </div>
                ) : qrData?.hasCredential && qrData?.qrCode ? (
                  <>
                    <div className="bg-white p-5 rounded-3xl inline-block shadow-inner border border-gray-100 mx-auto flex justify-center">
                      <img src={qrData.qrCode} alt="Cartão QR" className="h-52 w-52" />
                    </div>
                    <p className="text-center text-xs text-dark-400 mt-3 font-medium">
                      Apresente este código no scanner da recepção.
                    </p>
                    <button
                      onClick={shareQrCardWhatsApp}
                      disabled={qrLoading || qrSharing}
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-green-600 py-3 text-xs font-bold uppercase tracking-widest text-white transition-all hover:bg-green-500 active:scale-95 disabled:opacity-50"
                    >
                      <ShareIcon className="h-5 w-5" />
                      {qrSharing ? 'A preparar…' : 'Partilhar pelo WhatsApp'}
                    </button>
                    <div className="grid grid-cols-2 gap-3 mt-3">
                      <button onClick={issueQrCard} disabled={qrLoading} className="py-3 rounded-2xl bg-primary-600 hover:bg-primary-500 text-white font-bold text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50">
                        Substituir
                      </button>
                      <button onClick={revokeQrCard} disabled={qrLoading} className="py-3 rounded-2xl border border-red-300 text-red-600 hover:bg-red-50 font-bold text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50">
                        Revogar
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-8">
                    <div className="inline-flex p-4 rounded-full bg-primary-50 dark:bg-primary-900/20 mb-4">
                      <QrCodeIcon className="h-10 w-10 text-primary-500" />
                    </div>
                    <p className="text-dark-400 dark:text-dark-300 font-medium mb-2">Este membro ainda não tem cartão QR.</p>
                    <button onClick={issueQrCard} disabled={qrLoading} className="mt-2 px-6 py-3 rounded-2xl bg-primary-600 hover:bg-primary-500 text-white font-bold text-sm uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50">
                      Emitir Cartão
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Plan Assignment Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 pb-20 sm:pb-6">
          <div className="absolute inset-0 bg-dark-950/60 backdrop-blur-md animate-fade-in" onClick={() => setIsModalOpen(false)} />
          
          <div className="relative w-full max-w-2xl bg-white/70 dark:bg-dark-900/60 backdrop-blur-3xl rounded-[2.5rem] shadow-glass-premium overflow-hidden animate-slide-up border border-white/40 dark:border-white/10">
            <div className="p-8 pb-0 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-dark-900 dark:text-white">Atribuir Novo Plano</h2>
                <p className="text-dark-400 dark:text-dark-300 font-medium mt-1">Selecione um plano para {member.name}</p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-3 rounded-2xl bg-dark-100 dark:bg-dark-800 text-dark-500 dark:text-dark-200 hover:scale-110 transition-transform"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <div className="p-8 space-y-8">
              {/* Plan Selection */}
              <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-2 scrollbar-thin">
                <label className="text-[10px] font-bold text-dark-400 dark:text-dark-300 uppercase tracking-[0.2em] px-2">Disponíveis</label>
                <div className="grid grid-cols-1 gap-3">
                  {plans.map((plan) => (
                    <PlanCard
                      key={plan.id}
                      plan={plan}
                      mode="select"
                      isSelected={selectedPlan?.id === plan.id}
                      onSelect={setSelectedPlan}
                    />
                  ))}
                </div>
              </div>

              {/* Payment Method */}
              <div className="space-y-4">
                <label className="text-[10px] font-bold text-dark-400 dark:text-dark-300 uppercase tracking-[0.2em] px-2">Método de Pagamento</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Dinheiro', value: 'CASH' },
                    { label: 'M-Pesa', value: 'MPESA' },
                    { label: 'E-mola', value: 'EMOLA' },
                    { label: 'Transferência', value: 'TRANSFER' }
                  ].map((method) => (
                    <button
                      key={method.value}
                      onClick={() => setPaymentMethod(method.value)}
                      className={`py-3.5 rounded-2xl border-2 transition-all duration-300 text-[10px] font-bold uppercase tracking-widest ${
                        paymentMethod === method.value 
                          ? 'bg-dark-900 dark:bg-white border-dark-900 dark:border-white text-white dark:text-dark-900' 
                          : 'border-white/10 dark:border-dark-800 text-dark-400 dark:text-dark-300 hover:border-white/30 dark:hover:border-dark-700'
                      }`}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action */}
              <button 
                disabled={!selectedPlan || isSubmitting}
                onClick={handleAssignPlan}
                className="w-full py-6 bg-primary-600 hover:bg-primary-500 disabled:opacity-50 disabled:scale-100 text-white rounded-[2rem] font-bold uppercase tracking-[0.2em] text-sm transition-all duration-300 shadow-glow hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-3 mt-4"
              >
                {isSubmitting ? (
                  <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <BanknotesIcon className="h-5 w-5" />
                    Confirmar Pagamento
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      
    </div>
  );
}


