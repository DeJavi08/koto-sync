import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Installed as Standalone App</span>
        </div>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'settings'
            ? 'min-h-[42px] px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer'
            : 'w-full py-2 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install KotoSync App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'settings'
              ? 'min-h-[42px] px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer'
              : 'w-full py-2 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer'
          }
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-4">
            <div
              onClick={() => setShowIOSGuide(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            />
            <div className="relative z-10 w-full max-w-sm rounded-2xl bg-[#11141B] border border-white/[0.1] p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold text-white">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close iOS install guide"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-xs text-slate-300 leading-relaxed list-decimal pl-4">
                <li>
                  Tap the <strong className="text-white inline-flex items-center gap-1"><Share className="w-3 h-3 inline" /> Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-white">Add</strong> to launch KotoSync fullscreen offline.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[42px] rounded-xl bg-white/[0.09] hover:bg-white/[0.15] text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (variant === 'settings') {
    return (
      <p className="text-xs text-slate-400 leading-relaxed">
        Offline service worker is active. Open KotoSync in Chrome, Edge, or Safari outside an iframe
        to use the browser&apos;s one-click Install App action.
      </p>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[65] px-3.5 py-2 rounded-xl bg-[#161A23]/95 border border-amber-400/30 shadow-xl backdrop-blur-md flex items-center gap-2 text-xs text-amber-200 whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Offline Mode · App shell &amp; local library ready</span>
    </div>
  );
};
