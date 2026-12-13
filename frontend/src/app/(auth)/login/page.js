'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { authAPI } from '@/lib/api';
import { UserIcon, LockClosedIcon, ArrowRightIcon, EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import GoogleAuthButton from '@/components/auth/GoogleAuthButton';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authAPI.login(email, password);
      const loggedUser = response.data.user;
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(loggedUser));
      if (loggedUser?.role === 'MEMBER' && loggedUser?.memberId) {
        router.push(`/dashboard/members/${loggedUser.memberId}`);
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(err.response?.data?.error || err.message || 'Erro ao fazer login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex w-full relative overflow-hidden bg-gradient-to-br from-gray-900 via-gray-800 to-black">
      {/* Animated Background Gradients */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-primary-500/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/2 -left-40 w-80 h-80 bg-red-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute bottom-20 right-1/3 w-64 h-64 bg-primary-600/15 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      {/* Floating Particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-white/20 rounded-full animate-float"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 5}s`,
              animationDuration: `${5 + Math.random() * 10}s`
            }}
          />
        ))}
      </div>

      {/* Left Side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative items-center justify-center p-12">
        <div className="relative z-10 max-w-lg">
          {/* Logo with Glow */}
          <div className="mb-12 flex justify-center">
            <div className="relative group">
              <div className="absolute inset-0 bg-gradient-to-r from-primary-500 to-red-500 rounded-3xl blur-2xl opacity-50 group-hover:opacity-75 transition-opacity duration-500" />
              <div className="relative h-32 w-32 bg-white/10 backdrop-blur-xl rounded-xl p-6 border border-white/20 shadow-2xl transform group-hover:scale-110 transition-transform duration-500">
                <img 
                  src="/logo.png" 
                  alt="Logo" 
                  className="w-full h-full object-contain brightness-0 invert" 
                />
              </div>
            </div>
          </div>

          {/* Title with Gradient */}
          <h1 className="text-5xl font-black mb-6 text-center bg-gradient-to-r from-white via-gray-100 to-white bg-clip-text text-transparent animate-gradient">
            Crosstraining Gym
          </h1>
          
          <p className="text-xl text-gray-300 text-center leading-relaxed mb-8 font-light">
            Sistema de gestão premium para controlo total do seu ginásio
          </p>

          {/* Feature Pills */}
          <div className="flex flex-wrap gap-3 justify-center">
            {['Membros', 'Pagamentos', 'Relatórios', 'Produtos'].map((feature) => (
              <div key={feature} className="px-4 py-2 bg-white/5 backdrop-blur-md rounded-full border border-white/10 text-sm text-gray-300 font-medium hover:bg-white/10 transition-colors cursor-default">
                {feature}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Side - Login Form */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 relative">
        <div className="w-full max-w-md relative z-10">
          {/* Glass Card */}
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.995 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white/10 backdrop-blur-2xl rounded-xl p-6 sm:p-10 border border-white/20 shadow-2xl"
          >
            {/* Header */}
            <div className="mb-8 text-center">
              {/* Mobile Logo */}
              <div className="lg:hidden flex justify-center mb-6">
                 <div className="relative group">
                    <div className="absolute inset-0 bg-gradient-to-r from-primary-500 to-red-500 rounded-2xl blur-xl opacity-30 group-hover:opacity-50 transition-opacity" />
                    <div className="relative h-20 w-20 bg-white/10 backdrop-blur-xl rounded-lg p-4 border border-white/20 shadow-xl overflow-hidden">
                      <img 
                        src="/logo.png" 
                        alt="Logo" 
                        className="w-full h-full object-contain brightness-0 invert" 
                      />
                    </div>
                 </div>
              </div>

              <h2 className="text-3xl font-black text-white mb-2">Bem-vindo!</h2>
              <p className="text-gray-400 font-medium">Inicie sessão para continuar</p>
            </div>

            {/* Error Alert */}
            {error && (
              <div className="mb-6 p-4 bg-red-500/10 backdrop-blur-md border border-red-500/30 rounded-lg flex items-center gap-3 animate-shake">
                <div className="h-10 w-10 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
                  <span className="text-xl font-bold text-red-300">!</span>
                </div>
                <p className="text-red-200 text-sm font-medium">{error}</p>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Email Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider ml-1">E-mail</label>
                <div className="relative group">
                  <div className="absolute inset-0 bg-gradient-to-r from-primary-500/20 to-red-500/20 rounded-2xl blur opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="relative flex items-center">
                    <UserIcon className="absolute left-4 h-5 w-5 text-gray-400 group-hover:text-primary-400 transition-colors" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="input-glass pl-12"
                      placeholder="seu@email.com"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Password Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider ml-1">Palavra-passe</label>
                <div className="relative group">
                  <div className="absolute inset-0 bg-gradient-to-r from-primary-500/20 to-red-500/20 rounded-2xl blur opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="relative flex items-center">
                    <LockClosedIcon className="absolute left-4 h-5 w-5 text-gray-400 group-hover:text-primary-400 transition-colors" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input-glass pl-12 pr-12"
                      placeholder="********"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 p-2 text-gray-400 hover:text-white transition-colors"
                      aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                      title={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                    >
                      {showPassword ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="relative w-full mt-8 group overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-primary-600 via-primary-500 to-red-500 rounded-2xl blur-lg opacity-75 group-hover:opacity-100 transition-opacity" />
                <div className="relative bg-gradient-to-r from-primary-600 to-red-500 rounded-2xl py-3 px-[18px] font-bold text-white shadow-xl transform group-hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3">
                  {loading ? (
                    <>
                      <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Acedendo...</span>
                    </>
                  ) : (
                    <>
                      <span>Iniciar Sessão</span>
                      <ArrowRightIcon className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </div>
              </button>
            </form>

            {/* Divider */}
            <div className="mt-6 flex items-center justify-between gap-3">
              <div className="flex-1 h-px bg-gradient-to-r from-transparent to-white/20"></div>
              <span className="text-gray-400 text-xs font-medium uppercase tracking-wider">Ou aceda com</span>
              <div className="flex-1 h-px bg-gradient-to-l from-transparent to-white/20"></div>
            </div>

            {/* Google Auth */}
            <div className="mt-6">
              <GoogleAuthButton isSignup={false} />
            </div>

            <p className="mt-6 text-center text-sm text-gray-400">
              Não tem conta?{' '}
              <Link href="/signup" className="font-semibold text-primary-400 hover:text-primary-300 transition-colors">
                Criar conta
              </Link>
            </p>

          </motion.div>

          {/* Footer */}
          <div className="text-center mt-6 space-y-2">
            <Link
              href="/"
              className="inline-block text-xs font-semibold text-gray-300 hover:text-primary-400 transition-colors"
            >
              ← Ver Site Público
            </Link>
            <p className="text-gray-500 text-xs font-medium">
              (c) 2026 Crosstraining Gym. Powered by <span className="text-primary-400 font-bold">IDesignmoz</span>
            </p>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) translateX(0); opacity: 0; }
          50% { opacity: 0.3; }
          100% { transform: translateY(-100vh) translateX(50px); opacity: 0; }
        }
        @keyframes gradient {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-float {
          animation: float linear infinite;
        }
        .animate-gradient {
          background-size: 200% 200%;
          animation: gradient 3s ease infinite;
        }
        .animate-shake {
          animation: shake 0.5s ease;
        }
      `}</style>
    </div>
  );
}
