'use client';

import { useState, useEffect } from 'react';
import { 
  ChartBarIcon, 
  ArrowDownTrayIcon, 
  CurrencyDollarIcon,
  UserGroupIcon,
  ClockIcon,
  ArrowPathIcon,
  CalendarIcon,
  FunnelIcon,
  XMarkIcon,
  DocumentTextIcon,
  TableCellsIcon
} from '@heroicons/react/24/outline';
import { reportsAPI, dashboardAPI } from '@/lib/api';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, BarChart, Bar 
} from 'recharts';
import { formatCurrency } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

const COLORS = ['#f50707', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

export default function ReportsPage() {
  const [revenueData, setRevenueData] = useState([]);
  const [growthData, setGrowthData] = useState([]);
  const [hourlyData, setHourlyData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [isExporting, setIsExporting] = useState(false);

  // Filter & Modal State
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Export Modal Specific State
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFormat, setExportFormat] = useState('pdf'); // 'pdf' or 'xls'
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');

  useEffect(() => {
    loadAllReports();
  }, [startDate, endDate]);

  const loadAllReports = async () => {
    setLoading(true);
    try {
      const [revRes, growthRes, statsRes] = await Promise.all([
        reportsAPI.revenueByPlan({ startDate, endDate }),
        reportsAPI.memberGrowth(),
        dashboardAPI.stats()
      ]);

      setRevenueData(revRes.data);
      setGrowthData(growthRes.data.map(g => ({
        month: new Date(g.month).toLocaleDateString('pt-PT', { month: 'short' }),
        count: g.count
      })));
      setHourlyData(statsRes.data.hourlyActivity || []);
      setLastUpdated(new Date());
    } catch (error) {
      console.error('Error loading reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-dark-900/95 backdrop-blur-md border border-white/10 p-3 rounded-xl shadow-2xl">
          <p className="text-white font-bold text-xs mb-1">{label || payload[0].name}</p>
          <p className="text-primary-400 font-bold text-sm">
            {typeof payload[0].value === 'number' && payload[0].name.toLowerCase().includes('receita') 
              ? formatCurrency(payload[0].value) 
              : `${payload[0].value} ${payload[0].name.toLowerCase().includes('membro') ? 'membros' : 'entradas'}`}
          </p>
        </div>
      );
    }
    return null;
  };

  const openExportModal = (format = 'pdf') => {
    setExportFormat(format);
    setExportStartDate(startDate);
    setExportEndDate(endDate);
    setShowExportModal(true);
  };

  const handleExecuteExport = async () => {
    setIsExporting(true);
    try {
      const response = await reportsAPI.export({ 
        format: exportFormat, 
        startDate: exportStartDate, 
        endDate: exportEndDate 
      });
      
      const mimeType = exportFormat === 'pdf'
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

      const blob = response.data instanceof Blob 
        ? response.data 
        : new Blob([response.data], { type: mimeType });
      
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `relatorio-ginasio.${exportFormat === 'xls' ? 'xlsx' : 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      setShowExportModal(false);
    } catch (error) {
      console.error('Error exporting report:', error);
    } finally {
      setIsExporting(false);
    }
  };

  // Quick Preset Handlers for main filter bar
  const handleCurrentMonth = () => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const today = now.toISOString().split('T')[0];
    setStartDate(firstDay);
    setEndDate(today);
  };

  const handleLast30Days = () => {
    const now = new Date();
    const past = new Date();
    past.setDate(now.getDate() - 30);
    setStartDate(past.toISOString().split('T')[0]);
    setEndDate(now.toISOString().split('T')[0]);
  };

  const handleCurrentYear = () => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), 0, 1).toISOString().split('T')[0];
    const today = now.toISOString().split('T')[0];
    setStartDate(firstDay);
    setEndDate(today);
  };

  const handleClearPeriod = () => {
    setStartDate('');
    setEndDate('');
  };

  // Quick Preset Handlers inside Export Modal
  const setModalCurrentMonth = () => {
    const now = new Date();
    setExportStartDate(new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]);
    setExportEndDate(now.toISOString().split('T')[0]);
  };

  const setModalLast30Days = () => {
    const now = new Date();
    const past = new Date();
    past.setDate(now.getDate() - 30);
    setExportStartDate(past.toISOString().split('T')[0]);
    setExportEndDate(now.toISOString().split('T')[0]);
  };

  const setModalCurrentYear = () => {
    const now = new Date();
    setExportStartDate(new Date(now.getFullYear(), 0, 1).toISOString().split('T')[0]);
    setExportEndDate(now.toISOString().split('T')[0]);
  };

  const setModalAllHistory = () => {
    setExportStartDate('');
    setExportEndDate('');
  };

  if (loading && !lastUpdated) {
    return (
      <div className="flex items-center justify-center h-screen -mt-20">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-4xl font-bold text-dark-900 dark:text-white font-outfit">Relatórios & Analytics</h1>
          <p className="text-gray-500 dark:text-dark-300 mt-1 text-sm md:text-base font-medium">Análise em tempo real do crescimento do ginásio</p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-[10px] font-bold text-dark-400 uppercase tracking-widest hidden md:block">
              Atualizado: {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button 
            onClick={loadAllReports}
            className="p-2.5 rounded-xl glass-button text-dark-600 dark:text-dark-300 hover:text-primary-500 transition-colors"
            title="Atualizar Dados"
          >
            <ArrowPathIcon className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          
          <button 
            onClick={() => openExportModal('pdf')}
            className="btn-primary flex items-center gap-2 shadow-glow-sm"
          >
            <ArrowDownTrayIcon className="h-5 w-5" />
            <span>Exportar Relatório</span>
          </button>
        </div>
      </div>

      {/* Main Page Period Filter Bar */}
      <div className="card-glass !p-4 md:!p-6">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary-500/10 rounded-xl text-primary-500">
              <FunnelIcon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-dark-900 dark:text-white">Filtrar Visualização por Período</h3>
              <p className="text-[10px] text-dark-400 font-bold uppercase tracking-wider">Selecione o intervalo de datas para os gráficos no ecrã</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:flex-initial">
              <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-dark-400 pointer-events-none" />
              <input 
                type="date" 
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input pl-9 text-xs bg-white/50 dark:bg-dark-800/50 h-10 rounded-xl border-none"
              />
            </div>
            <span className="text-dark-400 text-xs hidden sm:inline">até</span>
            <div className="relative flex-1 sm:flex-initial">
              <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-dark-400 pointer-events-none" />
              <input 
                type="date" 
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input pl-9 text-xs bg-white/50 dark:bg-dark-800/50 h-10 rounded-xl border-none"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap w-full sm:w-auto mt-2 sm:mt-0">
              <button 
                onClick={handleCurrentMonth}
                className="px-3 py-2 text-xs font-bold rounded-xl glass-button text-dark-700 dark:text-dark-200 hover:text-primary-500 transition-colors"
              >
                Este Mês
              </button>
              <button 
                onClick={handleLast30Days}
                className="px-3 py-2 text-xs font-bold rounded-xl glass-button text-dark-700 dark:text-dark-200 hover:text-primary-500 transition-colors"
              >
                Últimos 30 dias
              </button>
              <button 
                onClick={handleCurrentYear}
                className="px-3 py-2 text-xs font-bold rounded-xl glass-button text-dark-700 dark:text-dark-200 hover:text-primary-500 transition-colors"
              >
                Este Ano
              </button>
              {(startDate || endDate) && (
                <button 
                  onClick={handleClearPeriod}
                  className="px-3 py-2 text-xs font-bold rounded-xl bg-red-500/10 text-red-600 hover:bg-red-500 hover:text-white transition-colors"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Financial Distribution */}
        <div className="card-glass p-6">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-green-500/10 rounded-xl text-green-600">
                <CurrencyDollarIcon className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-dark-900 dark:text-white">Receita por Plano</h3>
                <p className="text-[10px] text-dark-400 font-bold uppercase tracking-wider">
                  {startDate || endDate ? `Período Filtrado` : 'Distribuição Financeira Total'}
                </p>
              </div>
            </div>
          </div>
          <div className="h-[300px] flex items-center">
            <div className="flex-1 h-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={revenueData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="revenue"
                    nameKey="planName"
                    animationDuration={1500}
                  >
                    {revenueData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-col gap-3 pr-4">
              {revenueData.map((item, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                  <span className="text-xs font-bold text-dark-700 dark:text-dark-200 truncate max-w-[120px]">{item.planName}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Member Growth */}
        <div className="card-glass p-6">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-500/10 rounded-xl text-blue-600">
                <UserGroupIcon className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-dark-900 dark:text-white">Crescimento de Membros</h3>
                <p className="text-[10px] text-dark-400 font-bold uppercase tracking-wider">Novas Inscrições (12 meses)</p>
              </div>
            </div>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthData}>
                <defs>
                  <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(200, 200, 200, 0.05)" vertical={false} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'rgba(100, 100, 100, 0.6)', fontSize: 10 }} />
                <YAxis hide />
                <RechartsTooltip content={<CustomTooltip />} />
                <Area 
                  type="monotone" 
                  name="Novos Membros" 
                  dataKey="count" 
                  stroke="#3b82f6" 
                  strokeWidth={3} 
                  fill="url(#colorGrowth)" 
                  animationDuration={1500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Peak Hours (Operational) */}
        <div className="card-glass p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-purple-500/10 rounded-xl text-purple-600">
                <ClockIcon className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-dark-900 dark:text-white">Frequência por Horário</h3>
                <p className="text-[10px] text-dark-400 font-bold uppercase tracking-wider">Concentração de entradas</p>
              </div>
            </div>
          </div>
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(200, 200, 200, 0.05)" vertical={false} />
                <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{ fill: 'rgba(120, 120, 120, 0.7)', fontSize: 10 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'rgba(120, 120, 120, 0.7)', fontSize: 10 }} />
                <RechartsTooltip 
                  cursor={{ fill: 'rgba(255, 255, 255, 0.03)', radius: 4 }}
                  content={<CustomTooltip />}
                />
                <Bar name="Entradas" dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} animationDuration={1500} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Bottom CTA Banner */}
      <div className="bg-blue-50 dark:bg-blue-900/10 rounded-[2rem] p-8 border border-blue-100 dark:border-blue-800/50 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
        <div className="text-center md:text-left">
          <h4 className="font-bold text-blue-900 dark:text-blue-200 text-lg">Precisa de um relatório personalizado?</h4>
          <p className="text-blue-700 dark:text-blue-300 text-sm mt-1 opacity-80">Escolha o período específico e exporte para PDF ou Excel para uma análise offline aprofundada.</p>
        </div>
        <button 
          onClick={() => openExportModal('pdf')}
          className="btn-secondary bg-white dark:bg-dark-800 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800 hover:bg-white dark:hover:bg-dark-700 w-full md:w-auto justify-center px-8 shadow-sm"
        >
          Solicitar Exportação por Período
        </button>
      </div>

      {/* EXPORT PERIOD SELECTOR MODAL DIALOG */}
      <AnimatePresence>
        {showExportModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => !isExporting && setShowExportModal(false)}
            />

            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="relative w-full max-w-lg bg-white dark:bg-dark-900 rounded-3xl p-6 md:p-8 shadow-2xl border border-gray-100 dark:border-dark-700/60 z-10 space-y-6"
            >
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-dark-700/50 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-primary-500/10 text-primary-500 rounded-2xl">
                    <ArrowDownTrayIcon className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-dark-900 dark:text-white font-outfit">Exportar Relatório</h3>
                    <p className="text-xs text-dark-400 font-medium">Selecione o formato e o período do relatório</p>
                  </div>
                </div>
                <button 
                  onClick={() => !isExporting && setShowExportModal(false)}
                  className="p-2 rounded-xl text-dark-400 hover:text-dark-900 dark:hover:text-white transition-colors"
                >
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>

              {/* Format Switcher */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-dark-400 block mb-2">Formato do Ficheiro</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setExportFormat('pdf')}
                    className={`p-4 rounded-2xl border flex items-center gap-3 transition-all ${
                      exportFormat === 'pdf' 
                        ? 'bg-primary-500/10 border-primary-500 text-primary-500 shadow-glow-sm font-bold' 
                        : 'border-gray-200 dark:border-dark-700 text-dark-600 dark:text-dark-300 hover:bg-gray-50 dark:hover:bg-dark-800'
                    }`}
                  >
                    <DocumentTextIcon className="h-6 w-6 text-red-500 shrink-0" />
                    <div className="text-left">
                      <p className="text-sm">Documento PDF</p>
                      <span className="text-[10px] opacity-70">Formato A4 com Gráficos</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportFormat('xls')}
                    className={`p-4 rounded-2xl border flex items-center gap-3 transition-all ${
                      exportFormat === 'xls' 
                        ? 'bg-primary-500/10 border-primary-500 text-primary-500 shadow-glow-sm font-bold' 
                        : 'border-gray-200 dark:border-dark-700 text-dark-600 dark:text-dark-300 hover:bg-gray-50 dark:hover:bg-dark-800'
                    }`}
                  >
                    <TableCellsIcon className="h-6 w-6 text-green-500 shrink-0" />
                    <div className="text-left">
                      <p className="text-sm">Ficheiro Excel</p>
                      <span className="text-[10px] opacity-70">Folhas de cálculo .xlsx</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Period Selector Fields */}
              <div className="space-y-4">
                <label className="text-xs font-bold uppercase tracking-wider text-dark-400 block">Intervalo de Datas</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-dark-500 dark:text-dark-300">Data Inicial</span>
                    <div className="relative">
                      <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-dark-400 pointer-events-none" />
                      <input 
                        type="date" 
                        value={exportStartDate}
                        onChange={(e) => setExportStartDate(e.target.value)}
                        className="input pl-9 text-xs bg-gray-50 dark:bg-dark-800 h-11 rounded-xl w-full border border-gray-200 dark:border-dark-700"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-dark-500 dark:text-dark-300">Data Final</span>
                    <div className="relative">
                      <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-dark-400 pointer-events-none" />
                      <input 
                        type="date" 
                        value={exportEndDate}
                        onChange={(e) => setExportEndDate(e.target.value)}
                        className="input pl-9 text-xs bg-gray-50 dark:bg-dark-800 h-11 rounded-xl w-full border border-gray-200 dark:border-dark-700"
                      />
                    </div>
                  </div>
                </div>

                {/* Modal Presets */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={setModalCurrentMonth}
                    className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-gray-100 dark:bg-dark-800 text-dark-700 dark:text-dark-200 hover:bg-primary-500 hover:text-white transition-colors"
                  >
                    Este Mês
                  </button>
                  <button
                    type="button"
                    onClick={setModalLast30Days}
                    className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-gray-100 dark:bg-dark-800 text-dark-700 dark:text-dark-200 hover:bg-primary-500 hover:text-white transition-colors"
                  >
                    Últimos 30 Dias
                  </button>
                  <button
                    type="button"
                    onClick={setModalCurrentYear}
                    className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-gray-100 dark:bg-dark-800 text-dark-700 dark:text-dark-200 hover:bg-primary-500 hover:text-white transition-colors"
                  >
                    Este Ano
                  </button>
                  <button
                    type="button"
                    onClick={setModalAllHistory}
                    className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-gray-100 dark:bg-dark-800 text-dark-700 dark:text-dark-200 hover:bg-primary-500 hover:text-white transition-colors"
                  >
                    Todo o Histórico
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-dark-700/50">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => setShowExportModal(false)}
                  className="btn-secondary !py-2.5 text-xs font-bold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={handleExecuteExport}
                  className="btn-primary flex items-center gap-2 !py-2.5 text-xs font-bold rounded-xl shadow-glow-sm disabled:opacity-70"
                >
                  {isExporting ? <ArrowPathIcon className="h-4 w-4 animate-spin" /> : <ArrowDownTrayIcon className="h-4 w-4" />}
                  {isExporting ? 'A Gerar Ficheiro...' : 'Gerar & Descarregar'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
