import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { api } from '../lib/api';
import type { AuthUser } from '../types';

interface ChangePasswordModalProps {
  open: boolean;
  isDefaultReminder?: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  open,
  isDefaultReminder = false,
  onClose,
  onSuccess,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password baru tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1829]/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Ganti Password"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E2E6EC] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF3E1] text-[#8D6820]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#162B49]">Ganti Password Akun</h3>
              <p className="mt-1 text-xs text-[#526075]">
                {isDefaultReminder
                  ? 'Anda masih memakai password default. Demi keamanan portal warga, segera buat password baru yang kuat.'
                  : 'Perbarui password akun Anda secara berkala.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F2F5F9] cursor-pointer"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="cp-current" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Password Saat Ini
            </label>
            <input
              id="cp-current"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49] focus:ring-2 focus:ring-[#162B49]/15"
            />
          </div>
          <div>
            <label htmlFor="cp-new" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Password Baru (min. 6 karakter)
            </label>
            <input
              id="cp-new"
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49] focus:ring-2 focus:ring-[#162B49]/15"
            />
          </div>
          <div>
            <label htmlFor="cp-confirm" className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Ulangi Password Baru
            </label>
            <input
              id="cp-confirm"
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49] focus:ring-2 focus:ring-[#162B49]/15"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D4DCE6] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F2F5F9] cursor-pointer"
            >
              Nanti Saja
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-[#162B49] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Menyimpan...' : 'Simpan Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
