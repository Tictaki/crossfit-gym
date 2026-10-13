'use client';

import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { XMarkIcon, CameraIcon, ArrowsRightLeftIcon, ArrowPathIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';

const QR_CONFIG = { fps: 10, qrbox: { width: 250, height: 150 }, aspectRatio: 1.0 };
const SAME_CODE_DEBOUNCE_MS = 1500;
const SUCCESS_RESET_MS = 2600;
const DENIED_RESET_MS = 4200;

// Small WebAudio helpers — no asset files required (works locally and on HTTPS).
function blip(freq, duration = 0.12) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // audio unavailable — ignore
  }
}

const playAccept = () => blip(880, 0.18);
const playDeny = () => blip(220, 0.3);

/**
 * BarcodeScanner Component
 *
 * @param {Function} onScanSuccess - async handler receiving the decoded code.
 *   May return { success, message } to control the built-in feedback, throw on
 *   network errors, or return undefined/true for simple consumers.
 * @param {Function} onClose - called to close the scanner.
 * @param {string} title - optional header title.
 * @param {string} subtitle - optional header subtitle.
 *
 * The camera stays active between successive reads; only a same-code debounce
 * and an in-flight lock prevent duplicate submissions.
 */
export default function BarcodeScanner({ onScanSuccess, onClose, title = 'Leitor de Código', subtitle = 'Aponte para o QR code' }) {
  const [cameras, setCameras] = useState([]);
  const [currentCameraId, setCurrentCameraId] = useState(null);
  const [isStopping, setIsStopping] = useState(false);
  const [status, setStatus] = useState('loading'); // loading | scanning | processing | success | denied | network-error | camera-error
  const [statusMessage, setStatusMessage] = useState('A iniciar câmara…');
  const html5QrCodeRef = useRef(null);
  const processingRef = useRef(false);
  const lastCodeRef = useRef(null);
  const lastCodeAtRef = useRef(0);
  const unmountedRef = useRef(false);
  const resetTimerRef = useRef(null);

  const setStatusSafe = (nextStatus, message = '') => {
    if (unmountedRef.current) return;
    setStatus(nextStatus);
    setStatusMessage(message);
  };

  const resetFeedback = (delay) => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => {
      if (!unmountedRef.current) {
        setStatus('scanning');
        setStatusMessage('');
      }
    }, delay);
  };

  const handleDecoded = async (decodedText) => {
    // Ignore repeats of the same code and blocks while a request is in flight.
    if (processingRef.current) return;
    const now = Date.now();
    if (decodedText === lastCodeRef.current && now - lastCodeAtRef.current < SAME_CODE_DEBOUNCE_MS) return;
    lastCodeRef.current = decodedText;
    lastCodeAtRef.current = now;

    processingRef.current = true;
    if (navigator.vibrate) navigator.vibrate(120);
    setStatusSafe('processing', 'A validar acesso…');

    let delay = DENIED_RESET_MS;
    try {
      const result = await onScanSuccess(decodedText);
      const ok = result?.success !== false;
      if (ok) {
        playAccept();
        setStatusSafe('success', result?.message || 'Acesso permitido');
        delay = SUCCESS_RESET_MS;
      } else {
        playDeny();
        setStatusSafe('denied', result?.message || 'Acesso recusado');
      }
    } catch (err) {
      playDeny();
      setStatusSafe('network-error', err?.response?.data?.message || 'Falha de rede. Tente novamente.');
    } finally {
      processingRef.current = false;
      if (!unmountedRef.current) resetFeedback(delay);
    }
  };

  const startScanner = async (cameraId) => {
    const html5QrCode = html5QrCodeRef.current;
    if (!html5QrCode) return;
    try {
      if (html5QrCode.isScanning) await html5QrCode.stop();
      await html5QrCode.start(cameraId, QR_CONFIG, (decodedText) => handleDecoded(decodedText), () => {});
      setStatusSafe('scanning', '');
    } catch (err) {
      console.error('Erro ao iniciar o scanner:', err);
      setStatusSafe('camera-error', 'Erro ao iniciar a câmara. Tente novamente.');
    }
  };

  const stopScanner = async () => {
    const html5QrCode = html5QrCodeRef.current;
    if (html5QrCode && html5QrCode.isScanning) {
      try {
        await html5QrCode.stop();
      } catch (err) {
        console.error('Erro ao parar o scanner:', err);
      }
    }
  };

  const initializeCameras = async () => {
    setStatusSafe('loading', 'A procurar câmara…');
    try {
      const devices = await Html5Qrcode.getCameras();
      if (!devices || devices.length === 0) {
        setStatusSafe('camera-error', 'Nenhuma câmara encontrada no dispositivo.');
        return;
      }
      setCameras(devices);
      // Prefer the rear/environment camera when available.
      const backCamera =
        devices.find((d) => /back|traseira|rear|environment|facing/i.test(d.label || '')) || devices[0];
      setCurrentCameraId(backCamera.id);
      await startScanner(backCamera.id);
    } catch (err) {
      console.error('Erro ao obter câmaras:', err);
      setStatusSafe('camera-error', 'Não foi possível aceder à câmara. Verifique as permissões de acesso (HTTPS requerido).');
    }
  };

  useEffect(() => {
    const html5QrCode = new Html5Qrcode('reader');
    html5QrCodeRef.current = html5QrCode;
    initializeCameras();
    return () => {
      unmountedRef.current = true;
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      stopScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchCamera = async () => {
    if (cameras.length < 2 || isStopping) return;
    setIsStopping(true);
    const currentIndex = cameras.findIndex((c) => c.id === currentCameraId);
    const nextIndex = (currentIndex + 1) % cameras.length;
    const nextCameraId = cameras[nextIndex].id;
    setCurrentCameraId(nextCameraId);
    await startScanner(nextCameraId);
    setIsStopping(false);
  };

  const isBusy = status === 'processing';

  const statusFeedback =
    status === 'success'
      ? { bg: 'border-green-500/30 bg-green-500/10', text: 'text-green-600 dark:text-green-400', title: 'Acesso permitido' }
      : status === 'denied'
        ? { bg: 'border-red-500/30 bg-red-500/10', text: 'text-red-600 dark:text-red-400', title: 'Acesso recusado' }
        : status === 'network-error'
          ? { bg: 'border-orange-500/30 bg-orange-500/10', text: 'text-orange-600 dark:text-orange-400', title: 'Falha de rede' }
          : null;

  const feedbackStyles = {
    success: 'border-green-500/70 shadow-[0_0_40px_rgba(34,197,94,0.35)]',
    denied: 'border-red-500/70 shadow-[0_0_40px_rgba(239,68,68,0.35)]',
    'network-error': 'border-orange-500/70 shadow-[0_0_40px_rgba(249,115,22,0.35)]',
    'camera-error': 'border-red-500/70',
  };

  const feedbackIcon = {
    success: <CheckCircleIcon className="h-6 w-6 text-green-500" />,
    denied: <XCircleIcon className="h-6 w-6 text-red-500" />,
    'network-error': <XCircleIcon className="h-6 w-6 text-orange-500" />,
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-[calc(1rem+env(safe-area-inset-top,0px))]">
      <div className="absolute inset-0 bg-dark-950/80 backdrop-blur-md animate-fade-in" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white/70 dark:bg-dark-900/60 backdrop-blur-3xl rounded-[2.5rem] shadow-glass-premium overflow-hidden animate-scale-in border border-white/40 dark:border-white/10 max-h-full flex flex-col">
        {/* Header */}
        <div className="p-6 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-500">
              <CameraIcon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-dark-900 dark:text-white">{title}</h3>
              <p className="text-xs text-dark-400 dark:text-dark-300">{subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {cameras.length > 1 && (
              <button
                onClick={switchCamera}
                disabled={isStopping || isBusy}
                className="p-2 rounded-xl bg-dark-100 dark:bg-dark-800 text-dark-500 hover:scale-110 transition-transform disabled:opacity-50"
                title="Trocar Câmara"
              >
                <ArrowsRightLeftIcon className="h-5 w-5" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-dark-100 dark:bg-dark-800 text-dark-500 hover:scale-110 transition-transform"
              title="Fechar"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scanner Body */}
        <div className="p-6 pt-4">
          <div
            id="reader"
            className={`w-full aspect-square rounded-3xl overflow-hidden bg-dark-950 border-2 relative transition-all duration-300 ${
              feedbackStyles[status] || 'border-primary-500/30'
            }`}
          >
            {status !== 'camera-error' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                <div className="w-[250px] h-[150px] border-2 border-primary-500 rounded-xl relative shadow-[0_0_0_1000px_rgba(0,0,0,0.5)]">
                  <div className="absolute left-0 right-0 top-0 h-0.5 bg-primary-500 shadow-[0_0_10px_#ff4d00] animate-scan-line" />
                  <div className="absolute -top-1 -left-1 w-4 h-4 border-t-4 border-l-4 border-primary-500" />
                  <div className="absolute -top-1 -right-1 w-4 h-4 border-t-4 border-r-4 border-primary-500" />
                  <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-4 border-l-4 border-primary-500" />
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-4 border-r-4 border-primary-500" />
                </div>
              </div>
            )}
          </div>

          {/* Feedback overlay */}
          {statusFeedback ? (
            <div className={`mt-4 flex items-center gap-3 px-4 py-3 rounded-2xl border ${statusFeedback.bg}`}>
              {feedbackIcon[status]}
              <div>
                <p className={`text-sm font-bold ${statusFeedback.text}`}>{statusFeedback.title}</p>
                {statusMessage && <p className="text-xs text-dark-500 dark:text-dark-300 mt-0.5">{statusMessage}</p>}
              </div>
            </div>
          ) : (
            status === 'processing' && (
              <div className="mt-4 flex items-center gap-3 px-4 py-3 rounded-2xl border border-primary-500/30 bg-primary-500/10">
                <div className="h-4 w-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-bold text-primary-600 dark:text-primary-400">A validar código…</p>
              </div>
            )
          )}
        </div>

        {/* Actions / Instructions */}
        <div className="px-8 pb-8 text-center space-y-2">
          {status === 'camera-error' ? (
            <>
              <p className="text-sm font-medium text-red-600 dark:text-red-400">{statusMessage}</p>
              <button
                onClick={initializeCameras}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-bold text-sm transition-all"
              >
                <ArrowPathIcon className="h-4 w-4" />
                Tentar novamente
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-dark-900 dark:text-white">
                {cameras.length > 1
                  ? 'Use o botão acima para trocar de câmara se necessário.'
                  : 'Câmara traseira recomendada.'}
              </p>
              <p className="text-xs text-dark-500 dark:text-dark-300">
                A leitura será automática assim que o código estiver focado na área central.
              </p>
            </>
          )}
        </div>

        <style jsx>{`
          @keyframes scan-line {
            0% { top: 0% }
            100% { top: 100% }
          }
          .animate-scan-line {
            animation: scan-line 2s linear infinite;
          }
        `}</style>
      </div>
    </div>
  );
}