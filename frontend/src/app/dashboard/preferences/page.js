'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { usersAPI, getImageUrl } from '@/lib/api';
import {
  AdjustmentsHorizontalIcon,
  SwatchIcon,
  UserCircleIcon,
  SunIcon,
  MoonIcon,
  ArrowPathIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';

export default function PreferencesPage() {
  const { isDarkMode, toggleTheme } = useTheme();
  const toast = useToast();

  const [userData, setUserData] = useState(null);
  const [profileData, setProfileData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('user') || 'null');
      if (stored) {
        setUserData(stored);
        setProfileData((prev) => ({
          ...prev,
          name: stored.name || '',
          email: stored.email || '',
        }));
      }
    } catch {}
  }, []);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Selecione uma imagem válida.');
      return;
    }
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!profileData.name.trim()) {
      toast.error('O nome é obrigatório.');
      return;
    }
    if (!profileData.email.trim()) {
      toast.error('O email é obrigatório.');
      return;
    }
    if (profileData.password && profileData.password.length < 6) {
      toast.error('A palavra-passe deve ter pelo menos 6 caracteres.');
      return;
    }
    if (profileData.password !== profileData.confirmPassword) {
      toast.error('As palavras-passe não coincidem.');
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', profileData.name.trim());
      formData.append('email', profileData.email.trim());
      if (profileData.password) formData.append('password', profileData.password);
      if (photo) formData.append('photo', photo);

      const response = await usersAPI.updateProfile(formData);
      const updatedUser = response.data;

      localStorage.setItem('user', JSON.stringify(updatedUser));
      setUserData(updatedUser);
      setPhoto(null);
      setPhotoPreview(null);
      setProfileData((prev) => ({ ...prev, password: '', confirmPassword: '' }));
      window.dispatchEvent(new Event('userUpdate'));
      toast.success('Preferências guardadas com sucesso.');
    } catch (error) {
      console.error('Error updating preferences:', error);
      toast.error(error.response?.data?.error || 'Erro ao guardar preferências.');
    } finally {
      setSaving(false);
    }
  };

  const roleLabel = {
    ADMIN: 'Administrador',
    RECEPTIONIST: 'Rececionista',
    MEMBER: 'Membro',
  }[userData?.role] || userData?.role || 'Utilizador';

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-dark-900 dark:text-white flex items-center gap-3">
          <AdjustmentsHorizontalIcon className="h-8 w-8 text-primary-500" />
          Preferências
        </h1>
        <p className="text-dark-500 dark:text-dark-300 mt-1 font-medium">
          Personalize a sua conta e a forma como usa o sistema.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Appearance */}
        <div className="card-glass p-6 md:p-8 h-fit">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 bg-primary-500/10 rounded-xl">
              <SwatchIcon className="h-6 w-6 text-primary-500" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-dark-900 dark:text-white">Aparência</h2>
              <p className="text-sm text-dark-500 dark:text-dark-400">Escolha o tema da interface.</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-white/40 dark:bg-dark-800/40 border border-white/40 dark:border-dark-700/50">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-xl ${isDarkMode ? 'bg-primary-500/15 text-primary-400' : 'bg-amber-500/15 text-amber-500'}`}>
                  {isDarkMode ? <MoonIcon className="h-5 w-5" /> : <SunIcon className="h-5 w-5" />}
                </div>
                <div>
                  <p className="font-semibold text-dark-900 dark:text-white">
                    {isDarkMode ? 'Modo escuro' : 'Modo claro'}
                  </p>
                  <p className="text-xs text-dark-500 dark:text-dark-400">
                    {isDarkMode ? 'Melhor para ambientes com pouca luz.' : 'Melhor para ambientes com boa luz.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                role="switch"
                aria-checked={isDarkMode}
                aria-label="Alternar tema"
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-primary-500/40 ${isDarkMode ? 'bg-primary-600' : 'bg-dark-300'}`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-300 ${isDarkMode ? 'translate-x-6' : 'translate-x-1'}`}
                />
              </button>
            </div>

            <p className="text-xs text-dark-500 dark:text-dark-400">
              A sua escolha de tema é guardada neste dispositivo.
            </p>
          </div>
        </div>

        {/* Profile */}
        <div className="xl:col-span-2 card-glass p-6 md:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 bg-primary-500/10 rounded-xl">
              <UserCircleIcon className="h-6 w-6 text-primary-500" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-dark-900 dark:text-white">Conta</h2>
              <p className="text-sm text-dark-500 dark:text-dark-400">Atualize os seus dados de acesso e perfil.</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 p-4 rounded-2xl bg-white/40 dark:bg-dark-800/40 border border-white/40 dark:border-dark-700/50">
              <div className="relative h-20 w-20 rounded-2xl overflow-hidden bg-white dark:bg-dark-800 border border-black/5 dark:border-white/10 flex items-center justify-center flex-shrink-0">
                {photoPreview || userData?.photo ? (
                  <Image
                    src={photoPreview || getImageUrl(userData.photo)}
                    alt="Foto de perfil"
                    fill
                    sizes="80px"
                    className="object-cover"
                    unoptimized={!!photoPreview}
                  />
                ) : (
                  <span className="text-2xl font-bold text-primary-600 dark:text-primary-400">
                    {(userData?.name?.[0] || 'U').toUpperCase()}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-dark-900 dark:text-white truncate">{userData?.name || 'Utilizador'}</p>
                <p className="text-sm text-dark-500 dark:text-dark-400 truncate">{userData?.email || ''}</p>
                <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 text-[11px] font-bold uppercase tracking-wider">
                  <ShieldCheckIcon className="h-3.5 w-3.5" />
                  {roleLabel}
                </div>
              </div>
              <label className="btn-secondary cursor-pointer text-sm">
                Alterar foto
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="label">Nome</label>
                <input
                  type="text"
                  value={profileData.name}
                  onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                  className="input"
                  placeholder="O seu nome"
                  required
                />
              </div>
              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  value={profileData.email}
                  onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                  className="input"
                  placeholder="o.seu@email.com"
                  required
                />
              </div>
              <div>
                <label className="label">Nova palavra-passe</label>
                <input
                  type="password"
                  value={profileData.password}
                  onChange={(e) => setProfileData({ ...profileData, password: e.target.value })}
                  className="input"
                  placeholder="Deixe em branco para manter"
                  autoComplete="new-password"
                />
              </div>
              <div>
                <label className="label">Confirmar palavra-passe</label>
                <input
                  type="password"
                  value={profileData.confirmPassword}
                  onChange={(e) => setProfileData({ ...profileData, confirmPassword: e.target.value })}
                  className="input"
                  placeholder="Repita a nova palavra-passe"
                  autoComplete="new-password"
                />
              </div>
            </div>

            <p className="text-xs text-dark-500 dark:text-dark-400">
              A palavra-passe só é alterada se preencher os dois campos.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button type="submit" disabled={saving} className="btn-primary min-w-[180px]">
                {saving ? (
                  <>
                    <ArrowPathIcon className="h-5 w-5 animate-spin" />
                    A guardar...
                  </>
                ) : (
                  'Guardar alterações'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
