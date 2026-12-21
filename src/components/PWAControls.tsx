import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'outline' | 'compact';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'primary',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const baseClass =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 rounded-lg bg-[#162B49] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A5F] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : variant === 'outline'
      ? 'inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4DCE6] bg-white px-4 py-2.5 text-sm font-medium text-[#162B49] hover:bg-[#F2F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#C99E48]/50 bg-[#FAF3E1] px-3 py-1.5 text-xs font-medium text-[#7A5918] hover:bg-[#F3E3BD] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={`${baseClass} ${className}`}>
        {isInstallable ? <Download className="h-4 w-4 shrink-0" /> : <Smartphone className="h-4 w-4 shrink-0" />}
        <span>{isInstallable ? 'Pasang di HP' : isIOS ? 'Cara Pasang di iPhone' : 'Pasang Aplikasi'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1829]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Panduan pemasangan aplikasi"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E2E6EC]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#162B49]">
                  Pasang Portal Blok E di HP
                </h3>
                <p className="mt-1 text-sm text-[#526075]">
                  Akses lebih cepat seperti aplikasi tanpa perlu membuka browser setiap waktu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F2F5F9] hover:text-[#162B49] cursor-pointer"
                aria-label="Tutup panduan"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-[#2D3B4E]">
              {isIOS ? (
                <div className="space-y-3 rounded-xl bg-[#F6F7F9] p-4">
                  <p className="font-semibold text-[#162B49]">Pengguna iPhone / iPad (Safari)</p>
                  <ol className="list-decimal space-y-2 pl-5 text-[#42526B]">
                    <li>
                      Ketuk tombol <strong className="inline-flex items-center gap-1"><Share className="h-3.5 w-3.5" /> Bagikan (Share)</strong> di bagian bawah Safari.
                    </li>
                    <li>Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
                    <li>Ketuk <strong>Tambah</strong> di pojok kanan atas.</li>
                  </ol>
                </div>
              ) : (
                <>
                  <div className="space-y-2 rounded-xl bg-[#F6F7F9] p-4">
                    <p className="font-semibold text-[#162B49]">Android (Chrome / Edge)</p>
                    <ol className="list-decimal space-y-1.5 pl-5 text-[#42526B]">
                      <li>Ketuk ikon titik tiga (⋮) di pojok kanan atas browser.</li>
                      <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</li>
                      <li>Konfirmasi dengan menekan <strong>Instal</strong>.</li>
                    </ol>
                  </div>
                  <div className="space-y-2 rounded-xl bg-[#F6F7F9] p-4">
                    <p className="font-semibold text-[#162B49]">iPhone / iPad (Safari)</p>
                    <ol className="list-decimal space-y-1.5 pl-5 text-[#42526B]">
                      <li>Ketuk ikon <strong>Bagikan (Share)</strong> di Safari.</li>
                      <li>Pilih <strong>Tambahkan ke Layar Utama</strong>.</li>
                    </ol>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-[#162B49] py-2.5 text-sm font-medium text-white hover:bg-[#1E3A5F] transition-colors cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#B45309] px-3.5 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Mode Offline — Menampilkan data tersimpan</span>
    </div>
  );
};
