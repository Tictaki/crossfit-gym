'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
  BuildingOfficeIcon, 
  CloudArrowUpIcon,
  SwatchIcon,
  TrashIcon,
  UserCircleIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import { settingsAPI, usersAPI, getImageUrl } from '@/lib/api';
import { notificationService } from '@/lib/notifications';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/context/ConfirmModalContext';

export default function SettingsPage() {
  const { isDarkMode, toggleTheme } = useTheme();
  const toast = useToast();
  const { confirm } = useConfirm();
  const router = useRouter();
  const fileInputRef = useRef(null);
  
  // App settings state
  const [backgroundPreview, setBackgroundPreview] = useState(null);
  const [uploadingBackground, setUploadingBackground] = useState(false);
  const [gymName, setGymName] = useState('Crosstraining Gym');
  const [gymLogo, setGymLogo] = useState(null);
  const [isUpdatingInfo, setIsUpdatingInfo] = useState(false);
  const [bgOverlayOpacity, setBgOverlayOpacity] = useState(3.75);
  const [savingOverlay, setSavingOverlay] = useState(false);

  // Member notifications (promotions/ads)
  const [broadcastType, setBroadcastType] = useState('PROMOTION');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // User profile state
  const [userData, setUserData] = useState(null);
  const [profileData, setProfileData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [photo, setPhoto] = useState(null);
  const [profilePreview, setProfilePreview] = useState(null);
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      const parsedUser = JSON.parse(storedUser);
      setUserData(parsedUser);
      setUserRole(parsedUser.role);
      if (parsedUser.role !== 'ADMIN') {
        router.replace(parsedUser.role === 'MEMBER' ? '/dashboard/members' : '/dashboard');
        return;
      }
      setProfileData({
        ...profileData,
        name: parsedUser.name || '',
        email: parsedUser.email || '',
      });
      loadSettings();
    } else {
      router.replace('/login');
    }
  }, []);

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPhoto(file);
      setProfilePreview(URL.createObjectURL(file));
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    if (profileData.password !== profileData.confirmPassword) {
      toast.error('As palavras-passe nÃ£o coincidem!');
      return;
    }

    setUpdatingProfile(true);
    try {
      const formData = new FormData();
      formData.append('name', profileData.name);
      formData.append('email', profileData.email);
      if (profileData.password) {
        formData.append('password', profileData.password);
      }
      if (photo) {
        formData.append('photo', photo);
      }

      const response = await usersAPI.updateProfile(formData);
      const updatedUser = response.data;
      
      // Update local storage and state
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setUserData(updatedUser);
      setProfilePreview(null);
      setPhoto(null);
      setProfileData(prev => ({ ...prev, password: '', confirmPassword: '' }));
      
      // Notify other parts of the app (DashboardLayout)
      window.dispatchEvent(new Event('userUpdate'));
      
      toast.success('Perfil atualizado com sucesso!');
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error(error.response?.data?.error || 'Erro ao atualizar perfil');
    } finally {
      setUpdatingProfile(false);
    }
  };

  const loadSettings = async () => {
    try {
      const response = await settingsAPI.get();
      if (response.data.background_image) {
        setBackgroundPreview(getImageUrl(response.data.background_image));
      }
      if (response.data.gym_name) {
        setGymName(response.data.gym_name);
      }
      if (response.data.gym_logo) {
        setGymLogo(response.data.gym_logo);
      }
      if (response.data.background_overlay_opacity !== undefined && response.data.background_overlay_opacity !== null && response.data.background_overlay_opacity !== '') {
        const n = Number(response.data.background_overlay_opacity);
        if (!Number.isNaN(n)) setBgOverlayOpacity(Math.min(100, Math.max(0, n)));
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const handleInfoUpdate = async (key, value) => {
    try {
      setIsUpdatingInfo(true);
      const formData = new FormData();
      if (value instanceof File) {
        formData.append('background', value);
        formData.append('key', key);
        const res = await settingsAPI.updateBackground(formData);
        if (key === 'gym_logo') setGymLogo(res.data.backgroundImage);
      } else {
        // Save text settings by reusing the upsert pattern via a JSON update
        await settingsAPI.updateSetting(key, value);
      }
      window.dispatchEvent(new CustomEvent('settingsUpdate', { detail: { key, value } }));
      toast.success('InformaÃ§Ã£o atualizada com sucesso!');
    } catch (error) {
      console.error('Error updating info:', error);
      toast.error('Erro ao atualizar informaÃ§Ã£o.');
    } finally {
      setIsUpdatingInfo(false);
    }
  };

  const handleBackgroundUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingBackground(true);
    try {
      const formData = new FormData();
      formData.append('background', file);
      formData.append('key', 'background_image');
      const response = await settingsAPI.updateBackground(formData);
      
      const newPath = getImageUrl(response.data.backgroundImage);
      setBackgroundPreview(newPath);
      
      // Notify other parts of the app
      window.dispatchEvent(new CustomEvent('backgroundUpdate', { 
        detail: { path: newPath, theme: 'light' } 
      }));
      
      toast.success('Imagem de fundo atualizada com sucesso!');
    } catch (error) {
      console.error('Error uploading background:', error);
      toast.error('Erro ao carregar imagem de fundo.');
    } finally {
      setUploadingBackground(false);
    }
  };

  const handleRemoveBackground = async () => {
    if (await confirm({
      title: 'Remover Fundo?',
      message: 'Realmente deseja remover a imagem de fundo?',
      confirmText: 'Remover',
      variant: 'warning'
    })) {

    try {
      await settingsAPI.removeBackground('background_image');
      setBackgroundPreview(null);
      
      window.dispatchEvent(new CustomEvent('backgroundUpdate', { 
        detail: { path: null, theme: 'light' } 
      }));
      
      toast.success('Imagem removida com sucesso!');
    } catch (error) {
      console.error('Error removing background:', error);
      toast.error('Erro ao remover imagem.');
    }
  }
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    const message = broadcastMessage.trim();
    if (!message) {
      toast.error('Escreva a mensagem da notificação.');
      return;
    }
    setSendingBroadcast(true);
    try {
      await notificationService.broadcast({ type: broadcastType, message });
      toast.success(broadcastType === 'PROMOTION' ? 'Promoção enviada aos membros.' : 'Publicidade enviada aos membros.');
      setBroadcastMessage('');
    } catch (error) {
      console.error('Error sending broadcast:', error);
      toast.error(error.response?.data?.error || 'Erro ao enviar notificação.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      toast.info('A preparar cÃ³pia de seguranÃ§a...');
      const response = await settingsAPI.exportDatabase();
      
      // Create a blob from the response data
      const blob = new Blob([response.data], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      const date = new Date().toISOString().split('T')[0];
      
      link.href = url;
      link.setAttribute('download', `crossfit-gym-backup-${date}.json`);
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      toast.success('Backup concluÃ­do com sucesso!');
    } catch (error) {
      console.error('Error downloading backup:', error);
      toast.error('Erro ao descarregar cÃ³pia de seguranÃ§a.');
    }
  };

  const handleOverlaySave = async (value = bgOverlayOpacity) => {
    const n = Math.min(100, Math.max(0, Number(value)));
    try {
      setSavingOverlay(true);
      await settingsAPI.updateSetting('background_overlay_opacity', String(n));
      window.dispatchEvent(new CustomEvent('settingsUpdate', { detail: { key: 'background_overlay_opacity', value: n } }));
      toast.success('TransparÃªncia do fundo atualizada.');
    } catch (error) {
      console.error('Error saving overlay opacity:', error);
      toast.error('Erro ao salvar transparÃªncia do fundo.');
    } finally {
      setSavingOverlay(false);
    }
  };

  const handleRestoreBackup = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (await confirm({
      title: 'Restaurar Base de Dados?',
      message: 'ATENÃ‡ÃƒO: Todo o conteÃºdo atual serÃ¡ APAGADO e substituÃ­do pelo ficheiro de cÃ³pia de seguranÃ§a. Deseja continuar?',
      confirmText: 'Sim, Restaurar!',
      variant: 'danger'
    })) {
      try {
        toast.info('A restaurar cÃ³pia de seguranÃ§a...');
        
        // Read file as text
        const text = await file.text();
        const data = JSON.parse(text);
        
        await settingsAPI.restoreDatabase(data);
        
        toast.success('Base de dados restaurada com sucesso!');
        
        // Refresh the page after a short delay
        setTimeout(() => {
          location.reload();
        }, 1000);
      } catch (error) {
        console.error('Error restoring backup:', error);
        toast.error('Erro ao restaurar cÃ³pia de seguranÃ§a. Verifique o ficheiro.');
      } finally {
        // Clear input to allow same file selection again if needed
        e.target.value = '';
      }
    } else {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-8 animate-fade-in pb-10 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold text-dark-900 dark:text-white">ConfiguraÃ§Ãµes</h1>
        <p className="text-gray-500 dark:text-dark-300 mt-1">Gerir preferÃªncias da aplicaÃ§Ã£o e informaÃ§Ãµes do ginÃ¡sio</p>
      </div>

      {/* Gym Info Section */}
      <div className="card-glass">
        <div className="flex items-center gap-3 mb-6 border-b border-gray-100 dark:border-dark-700 pb-4">
          <BuildingOfficeIcon className="h-6 w-6 text-primary-600" />
          <h2 className="text-xl font-bold text-dark-900 dark:text-white">InformaÃ§Ãµes do GinÃ¡sio</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* Gym Logo */}
          <div className="flex flex-col items-center gap-4">
            <div className="h-28 w-28 rounded-lg overflow-hidden bg-white border-2 border-dashed border-dark-200 dark:border-dark-700 flex items-center justify-center relative group p-4 shadow-inner">
              {gymLogo ? (
                <img src={getImageUrl(gymLogo)} alt="Gym Logo" className="w-full h-full object-contain" />
              ) : (
                <BuildingOfficeIcon className="h-10 w-10 text-dark-300" />
              )}
              <label className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer rounded-2xl">
                <span className="text-white text-[10px] font-bold uppercase">Alterar</span>
                <input 
                  type="file" 
                  className="hidden" 
                  accept="image/*" 
                  onChange={(e) => handleInfoUpdate('gym_logo', e.target.files[0])} 
                />
              </label>
            </div>
            <p className="text-[10px] text-gray-500 dark:text-dark-300 uppercase font-bold tracking-widest">Logo Oficial</p>
          </div>

          {/* Details */}
          <div className="flex-1 space-y-4 w-full">
            <div className="space-y-2">
              <label className="label dark:text-dark-300">Nome do GinÃ¡sio</label>
              <input 
                type="text" 
                className="input" 
                value={gymName}
                onChange={(e) => setGymName(e.target.value)}
                onBlur={() => handleInfoUpdate('gym_name', gymName)}
                placeholder="Ex: Crosstraining Gym"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Profile Section */}
      <div className="card-glass">
        <div className="flex items-center gap-3 mb-6 border-b border-gray-100 dark:border-dark-700 pb-4">
          <UserCircleIcon className="h-6 w-6 text-primary-600" />
          <h2 className="text-xl font-bold text-dark-900 dark:text-white">Meu Perfil</h2>
        </div>
        
        <form onSubmit={handleProfileUpdate} className="space-y-6">
          <div className="flex flex-col md:flex-row gap-8 items-start">
            {/* Profile Photo */}
            <div className="flex flex-col items-center gap-4">
              <div className="h-32 w-32 rounded-full overflow-hidden bg-dark-100 dark:bg-dark-800 border-4 border-white dark:border-dark-700 shadow-premium relative group aspect-square">
                {profilePreview || userData?.photo ? (
                  <img 
                    src={profilePreview || getImageUrl(userData.photo)} 
                    alt="Profile" 
                    className="w-full h-full object-cover object-center" 
                  />
                ) : (
                  <UserCircleIcon className="h-full w-full text-dark-300 dark:text-dark-400 p-4" />
                )}
                <label className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer">
                  <span className="text-white text-xs font-bold uppercase">Alterar</span>
                  <input 
                    type="file" 
                    className="hidden" 
                    accept="image/*" 
                    onChange={handlePhotoChange} 
                  />
                </label>
              </div>
              <p className="text-[10px] text-gray-500 dark:text-dark-300 uppercase font-bold tracking-widest">Foto de Perfil</p>
            </div>

            {/* Personal Details */}
            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
              <div className="space-y-2">
                <label htmlFor="full-name" className="label dark:text-dark-300">Nome Completo</label>
                <input 
                  id="full-name"
                  type="text" 
                  className="input" 
                  value={profileData.name}
                  onChange={(e) => setProfileData({...profileData, name: e.target.value})}
                  placeholder="Seu nome"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="profile-email" className="label dark:text-dark-300">Email</label>
                <input 
                  id="profile-email"
                  type="email" 
                  className="input" 
                  value={profileData.email}
                  onChange={(e) => setProfileData({...profileData, email: e.target.value})}
                  placeholder="seu@email.com"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="new-password" className="label dark:text-dark-300">Nova Palavra-passe</label>
                <input 
                  id="new-password"
                  type="password" 
                  className="input" 
                  value={profileData.password}
                  onChange={(e) => setProfileData({...profileData, password: e.target.value})}
                  placeholder="Deixe em branco para manter"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="confirm-password" className="label dark:text-dark-300">Confirmar Palavra-passe</label>
                <input 
                  id="confirm-password"
                  type="password" 
                  className="input" 
                  value={profileData.confirmPassword}
                  onChange={(e) => setProfileData({...profileData, confirmPassword: e.target.value})}
                  placeholder="Confirme a nova senha"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 flex justify-end">
            <button 
              type="submit" 
              disabled={updatingProfile}
              className="btn-primary"
            >
              {updatingProfile ? 'A atualizar...' : 'Atualizar Perfil'}
            </button>
          </div>
        </form>
      </div>

      {/* Appearance Section */}
      <div className="card-glass">
        <div className="flex items-center gap-3 mb-6 border-b border-gray-100 dark:border-dark-700 pb-4">
          <SwatchIcon className="h-6 w-6 text-blue-600" />
          <h2 className="text-xl font-bold text-dark-900 dark:text-white">Design e AparÃªncia</h2>
        </div>
        
        <div className="space-y-6">
          <div className="flex items-center justify-between p-4 glass-strong rounded-xl">
            <div>
              <p className="font-bold text-dark-900 dark:text-white">Tema Escuro</p>
              <p className="text-sm text-gray-500 dark:text-dark-300">Ativar modo noturno na interface</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" 
                className="sr-only peer" 
                checked={isDarkMode}
                onChange={toggleTheme}
              />
              <div className="w-11 h-6 bg-gray-200 dark:bg-dark-600 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
            </label>
          </div>

          <div className="p-4 glass-strong rounded-lg">
            <p className="font-bold text-dark-900 dark:text-white mb-2">Imagem de Fundo (Modo Claro)</p>
            <p className="text-sm text-gray-500 dark:text-dark-300">Personalize o fundo do dashboard para o modo claro. No modo escuro, o sistema utilizarÃ¡ automaticamente o fundo preto profundo.</p>
            
            <div className="flex flex-col md:flex-row gap-6 items-start mt-4">
              <div className="w-full md:w-48 h-24 rounded-xl bg-dark-200 dark:bg-dark-700 overflow-hidden border-2 border-dashed border-dark-300 dark:border-dark-600 flex items-center justify-center relative group shadow-inner">
                {backgroundPreview ? (
                  <img src={backgroundPreview} alt="Preview" className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                ) : (
                  <SwatchIcon className="h-8 w-8 text-dark-400 dark:text-dark-300" />
                )}
                <input 
                  type="file" 
                  className="absolute inset-0 opacity-0 cursor-pointer" 
                  accept="image/*"
                  onChange={handleBackgroundUpload}
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity pointer-events-none">
                  <span className="text-white text-xs font-bold uppercase">Alterar</span>
                </div>
              </div>
              
              <div className="flex-1 space-y-3">
                <p className="text-xs text-dark-400 dark:text-dark-300 leading-relaxed">
                  Recomendamos imagens de alta resoluÃ§Ã£o (Full HD ou 4K). O sistema aplicarÃ¡ efeitos de desfoque.
                </p>

                {userRole === 'ADMIN' && (
                  <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                    <div className="flex items-center justify-between gap-4 mb-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-dark-500 dark:text-dark-300">TransparÃªncia do fundo (overlay)</label>
                      <span className="text-xs font-semibold text-primary-500">{Math.round(bgOverlayOpacity)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={bgOverlayOpacity}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setBgOverlayOpacity(v);
                        window.dispatchEvent(new CustomEvent('settingsUpdate', { detail: { key: 'background_overlay_opacity', value: v } }));
                      }}
                      onMouseUp={(e) => handleOverlaySave(e.currentTarget.value)}
                      onTouchEnd={(e) => handleOverlaySave(e.currentTarget.value)}
                      className="w-full accent-primary-500"
                    />
                    <div className="mt-2 flex items-center justify-between text-[11px] text-dark-400 dark:text-dark-300">
                      <span>Mais transparente</span>
                      <span>{savingOverlay ? 'A guardar...' : 'Mais visÃ­vel'}</span>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-4">
                  {uploadingBackground && (
                    <div className="flex items-center gap-2 text-primary-500 text-xs font-bold animate-pulse">
                      <CloudArrowUpIcon className="h-4 w-4" />
                      <span>A processar...</span>
                    </div>
                  )}
                  {backgroundPreview && !uploadingBackground && (
                    <button 
                      onClick={handleRemoveBackground}
                      className="flex items-center gap-2 text-red-500 hover:text-red-700 text-xs font-bold transition-colors group/del"
                    >
                      <TrashIcon className="h-4 w-4 transition-transform group-hover/del:scale-125" />
                      <span>Remover fundo</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Member Notifications */}
      <div className="card-glass p-6 md:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 bg-primary-500/10 rounded-xl">
            <MegaphoneIcon className="h-6 w-6 text-primary-500" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-dark-900 dark:text-white">Notificações para Membros</h2>
            <p className="text-sm text-dark-500 dark:text-dark-400">Envie promoções ou publicidades para os membros. Aprovações e rejeições de planos são enviadas automaticamente.</p>
          </div>
        </div>

        <form onSubmit={handleSendBroadcast} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="label">Tipo</label>
              <select
                value={broadcastType}
                onChange={(e) => setBroadcastType(e.target.value)}
                className="input"
              >
                <option value="PROMOTION">Promoção</option>
                <option value="ADVERTISEMENT">Publicidade</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="label">Mensagem</label>
              <input
                type="text"
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                className="input"
                placeholder="Ex.: Promoção de verão: 10% de desconto na renovação este mês."
                maxLength={280}
              />
              <p className="text-xs text-dark-500 dark:text-dark-400 mt-1">{broadcastMessage.length}/280</p>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={sendingBroadcast} className="btn-primary min-w-[180px]">
              {sendingBroadcast ? 'A enviar...' : 'Enviar aos membros'}
            </button>
          </div>
        </form>
      </div>

      {/* System Section */}
      <div className="card-glass">
        <div className="flex items-center gap-3 mb-6 border-b border-gray-100 dark:border-dark-700 pb-4">
          <CloudArrowUpIcon className="h-6 w-6 text-purple-600" />
          <h2 className="text-xl font-bold text-dark-900 dark:text-white">Dados e Backup</h2>
        </div>
        
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-bold text-dark-900 dark:text-white">Exportar Base de Dados</p>
              <p className="text-sm text-gray-500 dark:text-dark-300">Baixar cÃ³pia de seguranÃ§a de todos os dados</p>
            </div>
            {userRole === 'ADMIN' && (
              <button 
                onClick={handleDownloadBackup}
                className="btn-secondary text-sm"
              >
                Download Backup
              </button>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-gray-100 dark:border-dark-700 pt-4">
            <div>
              <p className="font-bold text-dark-900 dark:text-white">Restaurar Base de Dados</p>
              <p className="text-sm text-gray-500 dark:text-dark-300">Substituir todos os dados atuais por um ficheiro de backup</p>
            </div>
            {userRole === 'ADMIN' && (
              <div className="flex items-center gap-2">
                <input 
                  type="file" 
                  accept=".json"
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={handleRestoreBackup}
                />
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-outline text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 text-sm border-red-200"
                >
                  <ArrowPathIcon className="h-4 w-4 mr-2" />
                  Restaurar Backup
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}


