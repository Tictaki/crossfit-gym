'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { settingsAPI, authAPI, getImageUrl } from '@/lib/api';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
import ThemeToggle from '@/components/layout/ThemeToggle';
import { useTheme } from '@/context/ThemeContext';
import { motion, AnimatePresence } from 'framer-motion';

export default function DashboardLayout({ children }) {
  const { isDarkMode } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [backgroundImage, setBackgroundImage] = useState(null);
  const [bgOverlayOpacity, setBgOverlayOpacity] = useState(3.75);
  const [isVisible, setIsVisible] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const initApp = async () => {
      // Force a small timeout to prevent permanent spinner if something hangs
      const timeoutId = setTimeout(() => {
        if (loading) setLoading(false);
      }, 5000);

      const storedUser = localStorage.getItem('user');
      const token = localStorage.getItem('token');
      
      try {
        // Source of truth: check the actual session if token/user might be missing (OAuth)
        const response = await authAPI.me();
        
        if (response.data?.user) {
          const fetchedUser = response.data.user;
          localStorage.setItem('user', JSON.stringify(fetchedUser));
          setUser(fetchedUser);
          loadSettings();
        } else if (storedUser) {
          // Fallback to local storage if API check specifically didn't return a user but we have one
          // (Usually happens if offline or dev mode)
          setUser(JSON.parse(storedUser));
          loadSettings();
        } else {
          router.push('/login');
        }
      } catch (error) {
        console.warn('Session check failed:', error.message);
        if (storedUser) {
          setUser(JSON.parse(storedUser));
          loadSettings();
        } else {
          router.push('/login');
        }
      } finally {
        clearTimeout(timeoutId);
        setLoading(false);
      }
    };

    const handleUserUpdate = () => {
      try {
        const stored = localStorage.getItem('user');
        if (stored) setUser(JSON.parse(stored));
      } catch {}
    };
    window.addEventListener('userUpdate', handleUserUpdate);
    initApp();
    return () => window.removeEventListener('userUpdate', handleUserUpdate);
  }, [router]);

  useEffect(() => {
    let lastY = window.scrollY;
    
    const handleScroll = () => {
      const currentY = window.scrollY;
      
      // Update scrolled state for visual styles (threshold 20px)
      setIsScrolled(currentY > 20);

      // Show immediately if near top
      if (currentY < 10) {
        setIsVisible(true);
        lastY = currentY;
        return;
      }

      // Hide only after significant downward movement (50px) to prevent accidental hide
      if (currentY > lastY + 50) {
        setIsVisible(false);
        lastY = currentY;
      } 
      // Show immediately on ANY upward scroll
      else if (currentY < lastY - 5) {
        setIsVisible(true);
        lastY = currentY;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const loadSettings = async () => {
    try {
      const response = await settingsAPI.get();
      if (response.data?.background_image) {
        setBackgroundImage(getImageUrl(response.data.background_image));
      }
      if (response.data?.background_overlay_opacity !== undefined && response.data?.background_overlay_opacity !== null && response.data?.background_overlay_opacity !== '') {
        const n = Number(response.data.background_overlay_opacity);
        if (!Number.isNaN(n)) setBgOverlayOpacity(Math.min(100, Math.max(0, n)));
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  useEffect(() => {
    const handleSettingsUpdate = (e) => {
      if (e.detail?.key === 'background_overlay_opacity') {
        const n = Number(e.detail?.value);
        if (!Number.isNaN(n)) setBgOverlayOpacity(Math.min(100, Math.max(0, n)));
      }
      if (e.detail?.key === 'background_image') {
        setBackgroundImage(e.detail?.value ? getImageUrl(e.detail.value) : null);
      }
    };
    window.addEventListener('settingsUpdate', handleSettingsUpdate);
    return () => window.removeEventListener('settingsUpdate', handleSettingsUpdate);
  }, []);

  // Members only have access to their own detail panel and personal preferences.
  const isMember = user?.role === 'MEMBER';
  const memberHome = isMember && user?.memberId ? `/dashboard/members/${user.memberId}` : null;
  const memberAllowed = isMember && (
    pathname === '/dashboard/preferences' ||
    (!!memberHome && pathname === memberHome)
  );

  useEffect(() => {
    if (!isMember) return;
    if (memberAllowed) return;
    router.replace(memberHome || '/dashboard/preferences');
  }, [isMember, memberAllowed, memberHome, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (isMember) {
    if (!memberHome && pathname !== '/dashboard/preferences') {
      return (
        <div className="dashboard-root min-h-screen bg-gray-50 dark:bg-dark-950 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-dark-900 border border-gray-200 dark:border-dark-700 rounded-2xl p-8 text-center shadow-sm">
            <h1 className="text-xl font-bold text-dark-900 dark:text-white mb-3">Perfil de membro não encontrado</h1>
            <p className="text-sm text-dark-600 dark:text-dark-300 mb-6">
              A sua conta ainda não está associada a um perfil de membro. Contacte a receção do ginásio para ativar o acesso ao painel.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => router.push('/dashboard/preferences')}
                className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-dark-700 text-dark-700 dark:text-dark-200 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-dark-800 transition-colors"
              >
                Preferências
              </button>
              <button
                onClick={() => {
                  localStorage.removeItem('token');
                  localStorage.removeItem('user');
                  router.push('/login');
                }}
                className="px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-sm font-semibold transition-colors"
              >
                Terminar sessão
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (!memberAllowed) {
      return (
        <div className="flex items-center justify-center h-screen">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-500"></div>
        </div>
      );
    }
  }

  return (
    <div className="dashboard-root min-h-screen bg-gray-50 dark:bg-dark-950 font-sans">
      {/* Background Image */}
      {backgroundImage && (
        <div
          className="fixed inset-0 z-0 pointer-events-none transition-opacity duration-1000"
          style={{
            backgroundImage: `url('${backgroundImage}')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            opacity: Math.min(1, Math.max(0, (Number(bgOverlayOpacity) || 0) / 100)) * (isDarkMode ? 0.67 : 1),
          }}
        />
      )}



      {/* Smart Sidebar - handles its own mobile/desktop behavior */}
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} user={user} />

      {/* Main Area — always offset by the collapsed sidebar width on lg+ */}
      <div className="lg:pl-[80px] min-h-screen flex flex-col transition-none">

        {/* Floating Header */}
        <motion.div 
          className="sticky top-4 z-30 px-4 sm:px-6 lg:px-8 mb-2"
          initial={{ y: 0 }}
          animate={{ 
            y: isVisible ? 0 : "-150%",
            scale: isVisible ? 1 : 0.95,
            opacity: isVisible ? 1 : 0
          }}
          transition={{ 
            type: "spring", 
            stiffness: 400, 
            damping: 30,
            mass: 0.8
          }}
        >
          <div className={`max-w-[1600px] mx-auto w-full transition-all duration-500 ${isScrolled ? 'scale-[0.98]' : 'scale-100'}`}>
            <Header user={user} setSidebarOpen={setIsSidebarOpen} isScrolled={isScrolled} />
          </div>
        </motion.div>

        {/* Page Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pb-8 pt-6 relative z-10 transition-all duration-300">
          <div className="max-w-[1600px] mx-auto w-full">
            {children}
          </div>
        </main>
      </div>

    </div>
  );
}

