'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { io } from 'socket.io-client';
import BarcodeScanner from '@/components/BarcodeScanner';
import { checkinsAPI } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { WifiIcon, LinkIcon, QrCodeIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';

function getSocketUrl() {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) return process.env.NEXT_PUBLIC_SOCKET_URL;
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return `${window.location.protocol}//${window.location.hostname}:3001`;
  }
  return window.location.origin;
}

function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function ScannerPage() {
  const searchParams = useSearchParams();
  const roomId = searchParams.get('room');
  const toast = useToast();

  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [lastResult, setLastResult] = useState(null); // { success, message, memberName }

  // ----- Remote (phone) mode --------------------------------------------
  useEffect(() => {
    if (!roomId) return;
    const socketInstance = io(getSocketUrl(), {
      transports: ['websocket', 'polling'],
    });

    socketInstance.on('connect', () => {
      setIsConnected(true);
      socketInstance.emit('join-scanner-room', roomId);
    });

    socketInstance.on('disconnect', () => {
      setIsConnected(false);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, [roomId]);

  const handleRemoteScan = useCallback(
    (code) => {
      if (socket && isConnected) {
        // Only transports the code to the desktop; the desktop performs the
        // authorized server-side validation. Never authorizes a check-in alone.
        socket.emit('barcode-scanned', { roomId, code });
        setIsScanning(false);
      }
    },
    [socket, isConnected, roomId]
  );

  // ----- Local (reception) mode -----------------------------------------
  const handleLocalScan = useCallback(
    async (token) => {
      const result = await checkinsAPI.createQr({
        token,
        idempotencyKey: newIdempotencyKey(),
        method: 'QR',
      });
      const data = result.data;
      const success = data.result === 'accepted';
      setLastResult({
        success,
        message: data.message,
        memberName: data.member?.name || null,
        creditBalance: data.credits?.balance ?? null,
      });
      if (success) toast.success(data.message);
      else toast.error(data.message);
      return { success, message: data.message };
    },
    [toast]
  );

  // ----- Remote mode (no room token) ------------------------------------
  if (!roomId) {
    return (
      <div className="space-y-8 animate-fade-in pb-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-dark-900">Scanner de Presenças</h1>
            <p className="text-gray-500 dark:text-dark-300 mt-1">Leitura de QR codes para check-in na recepção</p>
          </div>
          <span className="text-[10px] px-3 py-1.5 rounded-xl bg-primary-500/10 text-primary-600 font-bold border border-primary-500/20 uppercase tracking-widest">
            QR Code
          </span>
        </div>

        {lastResult && (
          <div
            className={`flex items-center gap-3 p-5 rounded-3xl border ${
              lastResult.success
                ? 'bg-green-500/10 border-green-500/30 text-green-600 dark:text-green-400'
                : 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
            }`}
          >
            {lastResult.success ? <CheckCircleIcon className="h-8 w-8" /> : <XCircleIcon className="h-8 w-8" />}
            <div>
              <p className="font-bold">{lastResult.success ? 'Acesso permitido' : 'Acesso recusado'}</p>
              <p className="text-sm opacity-90">{lastResult.memberName ? `${lastResult.memberName} — ` : ''}{lastResult.message}</p>
              {lastResult.creditBalance != null && (
                <p className="text-xs font-bold opacity-80 mt-1">Saldo de créditos: {lastResult.creditBalance}</p>
              )}
            </div>
          </div>
        )}

        <button
          onClick={() => { setIsScanning(true); setLastResult(null); }}
          className="inline-flex items-center gap-3 px-6 py-5 rounded-3xl bg-primary-600 hover:bg-primary-500 text-white font-black text-lg shadow-lg shadow-primary-500/20 transition-all hover:shadow-glow active:scale-95"
        >
          <QrCodeIcon className="h-6 w-6" />
          {isScanning ? 'Scanner aberto' : 'Abrir Scanner'}
        </button>

        {isScanning && (
          <BarcodeScanner
            onScanSuccess={handleLocalScan}
            onClose={() => setIsScanning(false)}
            title="Scanner de Check-in"
            subtitle="Aponte para o QR code do membro"
          />
        )}
      </div>
    );
  }

  // ----- Remote (phone) pairing screen -----------------------------------
  return (
    <div className="h-dvh w-full bg-dark-950 text-white flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Header Stat */}
      <div className="fixed top-0 left-0 right-0 px-6 pt-[env(safe-area-inset-top,2rem)] flex justify-between items-center z-50">
        <div className="flex items-center gap-3 bg-white/5 backdrop-blur-xl px-4 py-2 rounded-2xl border border-white/10">
          <div className={`w-2 h-2 rounded-full animate-pulse ${isConnected ? 'bg-green-500 shadow-[0_0_10px_#22c55e]' : 'bg-red-500'}`} />
          <span className="text-xs font-bold uppercase tracking-widest">
            {isConnected ? 'Conectado' : 'Desconectado'}
          </span>
        </div>

        <div className="bg-primary-500/20 px-4 py-2 rounded-2xl border border-primary-500/30">
          <span className="text-xs font-bold text-primary-400 uppercase tracking-widest">
            Sala Remota
          </span>
        </div>
      </div>

      <div className="w-full max-w-sm space-y-8 animate-fade-in text-center">
        <div className="relative inline-block">
          <div className="absolute inset-0 bg-primary-500 blur-3xl opacity-20" />
          <div className="relative p-6 rounded-[2.5rem] bg-dark-900 border border-white/10 shadow-2xl">
            <WifiIcon className="h-16 w-16 text-primary-500 mx-auto" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-black tracking-tight underline-glow">Leitor Remoto</h1>
          <p className="text-dark-400 font-medium">Use a câmara do telemóvel para enviar códigos de barras para o computador.</p>
        </div>

        <button
          onClick={() => setIsScanning(true)}
          disabled={!isConnected}
          className={`w-full py-5 rounded-3xl font-black text-lg shadow-2xl transition-all active:scale-95 flex items-center justify-center gap-3
            ${isConnected
              ? 'bg-gradient-primary text-white shadow-primary-500/20 hover:shadow-glow'
              : 'bg-dark-800 text-dark-500 border border-white/5 cursor-not-allowed'}`}
        >
          <LinkIcon className="h-6 w-6" />
          {isConnected ? 'Iniciar Scan' : 'Aguardando Ligação...'}
        </button>
      </div>

      {isScanning && (
        <BarcodeScanner
          onScanSuccess={handleRemoteScan}
          onClose={() => setIsScanning(false)}
        />
      )}

      <p className="fixed bottom-0 left-0 right-0 pb-[env(safe-area-inset-bottom,2rem)] text-[10px] text-dark-500 uppercase tracking-[0.3em] font-bold text-center">
        CrossFit Gym • Remote Scanner System
      </p>
    </div>
  );
}