import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Smartphone, X } from 'lucide-react';
import { STANDALONE_GAME_URL, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handlePress = () => {
    if (isInstallable && !isInIframe) {
      void install().then((accepted) => {
        if (!accepted) {
          setShowGuide(true);
        }
      });
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = () => {
    const urlToCopy =
      typeof window !== 'undefined' && !isInIframe ? window.location.href : STANDALONE_GAME_URL;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(urlToCopy).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      });
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handlePress}
        className={`pointer-events-auto flex items-center gap-1.5 font-medium text-teal-100 bg-teal-900/80 hover:bg-teal-800/85 border border-teal-400/35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2.5 h-8 sm:h-9 text-[11px]' : 'px-3 py-2 text-[11px]'
        }`}
        title="Oyunu Telefona Yükle (PWA)"
      >
        <Download className="w-3.5 h-3.5 text-teal-300" />
        <span>{isInstallable && !isInIframe ? 'Yükle' : 'Telefona Yükle'}</span>
      </button>

      {showGuide && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#070b14]/88 p-4">
          <div className="w-full max-w-xs rounded-xl border border-white/15 bg-[#0f172a] p-4 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-teal-300" />
                <h3 className="font-display text-base font-semibold text-amber-200">
                  {isIOS ? 'iPhone / iPad’e Yükle' : 'Oyunu Telefona Yükle'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe ? (
              <div className="mt-2.5 space-y-2.5 text-xs text-slate-300 leading-relaxed">
                <p>
                  Önizleme penceresi içinden doğrudan kurulum yapılamaz. Oyunu yeni sekmede açıp{' '}
                  <strong className="text-slate-100">Yükle</strong> veya Chrome{' '}
                  <strong className="text-slate-100">⋮ → Uygulamayı Yükle</strong> ile
                  telefonuna kurabilirsin:
                </p>
                <a
                  href={STANDALONE_GAME_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 w-full rounded-lg bg-teal-400 hover:bg-teal-300 py-2 text-xs font-semibold text-slate-950 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Yeni Sekmede Aç (Yükle)</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="flex items-center justify-center gap-1.5 w-full rounded-lg border border-white/20 bg-[#172136] hover:bg-white/12 py-2 text-xs font-medium text-slate-100 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-teal-300" />
                      <span className="text-teal-200">Link Kopyalandı!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-300" />
                      <span>Bağlantıyı Kopyala</span>
                    </>
                  )}
                </button>
              </div>
            ) : isIOS ? (
              <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
                1. Safari araç çubuğundaki <strong className="text-slate-100">Paylaş</strong> simgesine dokun.
                <br />
                2. Aşağı kaydırıp <strong className="text-slate-100">Ana Ekrana Ekle</strong> seçeneğini seç.
              </p>
            ) : (
              <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
                1. Sağ üstteki <strong className="text-slate-100">⋮ Menü</strong> simgesine dokun.
                <br />
                2. <strong className="text-slate-100">Uygulamayı Yükle</strong> veya{' '}
                <strong className="text-slate-100">Ana Ekrana Ekle</strong> seç.
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-3 w-full rounded-lg bg-amber-300 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-200 transition-colors cursor-pointer"
            >
              Tamam
            </button>
          </div>
        </div>
      )}
    </>
  );
};
