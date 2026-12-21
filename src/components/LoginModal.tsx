import React, { useState } from 'react';
import { Eye, EyeOff, Home, Lock, X } from 'lucide-react';
import { api } from '../lib/api';
import type { AuthUser } from '../types';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ open, onClose, onSuccess }) => {
  const [blok, setBlok] = useState('');
  const [noRumah, setNoRumah] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!blok.trim() || !noRumah.trim() || !password) {
      setError('Mohon lengkapi Blok Rumah, Nomor Rumah, dan Password.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.login({
        blok: blok.trim(),
        noRumah: noRumah.trim(),
        password,
      });
      setPassword('');
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk. Periksa data login Anda.');
    } finally {
      setLoading(false);
    }
  };

  const previewId =
    blok.trim() && noRumah.trim()
      ? `${blok.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}no${noRumah.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}`
      : 'e6no22';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1829]/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Masuk ke Portal Warga Blok E"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white shadow-2xl">
        <div className="flex items-start justify-between bg-[#162B49] px-6 py-5 text-white border-b-2 border-[#C99E48]">
          <div>
            <p className="text-xs font-medium text-[#E8CA82]">Akses Warga & Pengurus</p>
            <h2 className="mt-1 font-display text-xl font-bold">Masuk Portal Blok E</h2>
            <p className="mt-1 text-xs text-[#CBD5E1]">
              Gunakan Blok Rumah dan Nomor Rumah Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Tutup jendela masuk"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="login-blok" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                Blok Rumah
              </label>
              <div className="relative">
                <Home className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="login-blok"
                  type="text"
                  autoComplete="username"
                  placeholder="Contoh: E6"
                  value={blok}
                  onChange={(e) => setBlok(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2.5 pl-9 pr-3 text-sm font-mono uppercase text-[#142033] outline-none focus:border-[#162B49] focus:ring-2 focus:ring-[#162B49]/15"
                />
              </div>
            </div>
            <div>
              <label htmlFor="login-no" className="mb-1.5 block text-xs font-semibold text-[#334155]">
                Nomor Rumah
              </label>
              <input
                id="login-no"
                type="text"
                placeholder="Contoh: 22"
                value={noRumah}
                onChange={(e) => setNoRumah(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm font-mono text-[#142033] outline-none focus:border-[#162B49] focus:ring-2 focus:ring-[#162B49]/15"
              />
            </div>
          </div>

          <p className="text-xs text-[#64748B]">
            ID akun terdeteksi: <span className="font-mono font-semibold text-[#162B49]">{previewId}</span>
          </p>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                id="login-password"
                type={showPwd ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2.5 pl-9 pr-10 text-sm text-[#142033] outline-none focus:border-[#162B49] focus:ring-2 focus:ring-[#162B49]/15"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#162B49] cursor-pointer"
                aria-label={showPwd ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#162B49] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Memverifikasi...' : 'Masuk Sekarang'}
          </button>

          <p className="pt-1 text-center text-xs leading-relaxed text-[#64748B]">
            Pengelola sementara gunakan Blok <span className="font-mono font-semibold text-[#162B49]">E6</span> dan No. Rumah{' '}
            <span className="font-mono font-semibold text-[#162B49]">22</span>. Segera ganti password default setelah berhasil masuk.
          </p>
        </form>
      </div>
    </div>
  );
};
