import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Cloud,
  FileSpreadsheet,
  FileText,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Save,
  Shield,
  Smartphone,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { PWAInstallButton } from '../components/PWAControls';
import {
  api,
  downloadUserLoginExcelTemplate,
} from '../lib/api';
import {
  auth,
  backupPortalToFirestore,
  fetchCloudSummaryCounts,
  signInAdminWithGoogle,
  signOutFirebase,
} from '../lib/firebase';
import type {
  Announcement,
  AuthUser,
  OrgMember,
  PortalSettings,
  ReportItem,
  Resident,
} from '../types';
import { LaporanPage } from './LaporanPage';
import { PengumumanPage } from './PengumumanPage';
import { WargaPage } from './WargaPage';

type SettingsTab = 'beranda' | 'laporan' | 'pengumuman' | 'warga' | 'users' | 'cloud';

interface PengaturanPageProps {
  settings: PortalSettings;
  reports: ReportItem[];
  announcements: Announcement[];
  residents: Resident[];
  orgMembers: OrgMember[];
  currentUser: AuthUser | null;
  onOpenLogin: () => void;
  onOpenChangePassword: () => void;
  onLogout: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export const PengaturanPage: React.FC<PengaturanPageProps> = ({
  settings,
  reports,
  announcements,
  residents,
  orgMembers,
  currentUser,
  onOpenLogin,
  onOpenChangePassword,
  onLogout,
  onRefresh,
  onToast,
}) => {
  const isAdmin = currentUser?.role === 'admin';
  const [activeTab, setActiveTab] = useState<SettingsTab>('beranda');

  // Web Text & Header Settings Form
  const [brandName, setBrandName] = useState(settings.brandName);
  const [estateName, setEstateName] = useState(settings.estateName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [welcomeTitle, setWelcomeTitle] = useState(settings.welcomeTitle);
  const [welcomeSubtitle, setWelcomeSubtitle] = useState(settings.welcomeSubtitle);
  const [welcomeMessage, setWelcomeMessage] = useState(settings.welcomeMessage);
  const [orgChartTitle, setOrgChartTitle] = useState(settings.orgChartTitle);
  const [orgChartSubtitle, setOrgChartSubtitle] = useState(settings.orgChartSubtitle);
  const [contactInfo, setContactInfo] = useState(settings.contactInfo);
  const [footerText, setFooterText] = useState(settings.footerText);
  const [navBeranda, setNavBeranda] = useState(settings.navLabels.beranda);
  const [navLaporan, setNavLaporan] = useState(settings.navLabels.laporan);
  const [navPengumuman, setNavPengumuman] = useState(settings.navLabels.pengumuman);
  const [navWarga, setNavWarga] = useState(settings.navLabels.warga);
  const [navPengaturan, setNavPengaturan] = useState(settings.navLabels.pengaturan);
  const [savingSettings, setSavingSettings] = useState(false);

  // User accounts management (Admin only)
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [uBlok, setUBlok] = useState('');
  const [uNo, setUNo] = useState('');
  const [uNama, setUNama] = useState('');
  const [uRole, setURole] = useState<'admin' | 'warga'>('warga');
  const [uPassword, setUPassword] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  // User Excel import
  const [uImportOpen, setUImportOpen] = useState(false);
  const [uImportFile, setUImportFile] = useState<File | null>(null);
  const [uImportOverwrite, setUImportOverwrite] = useState(false);
  const [uImporting, setUImporting] = useState(false);
  const uImportRef = useRef<HTMLInputElement>(null);

  // Delete confirmations for users
  const [deleteUserTarget, setDeleteUserTarget] = useState<AuthUser | null>(null);
  const [deleteAllUsersOpen, setDeleteAllUsersOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Firebase Cloud Sync
  const [fbEmail, setFbEmail] = useState<string | null>(auth.currentUser?.email || null);
  const [cloudCounts, setCloudCounts] = useState<{
    reports: number;
    announcements: number;
    residents: number;
    orgMembers: number;
  } | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);

  useEffect(() => {
    setBrandName(settings.brandName);
    setEstateName(settings.estateName);
    setTagline(settings.tagline);
    setWelcomeTitle(settings.welcomeTitle);
    setWelcomeSubtitle(settings.welcomeSubtitle);
    setWelcomeMessage(settings.welcomeMessage);
    setOrgChartTitle(settings.orgChartTitle);
    setOrgChartSubtitle(settings.orgChartSubtitle);
    setContactInfo(settings.contactInfo);
    setFooterText(settings.footerText);
    setNavBeranda(settings.navLabels.beranda);
    setNavLaporan(settings.navLabels.laporan);
    setNavPengumuman(settings.navLabels.pengumuman);
    setNavWarga(settings.navLabels.warga);
    setNavPengaturan(settings.navLabels.pengaturan);
  }, [settings]);

  const loadUsers = async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    try {
      const data = await api.fetchUsers();
      setUsers(data.users);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memuat daftar akun.');
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (isAdmin && activeTab === 'users') {
      loadUsers();
    }
  }, [isAdmin, activeTab]);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => {
      setFbEmail(u?.email || null);
      if (u) {
        fetchCloudSummaryCounts()
          .then(setCloudCounts)
          .catch(() => setCloudCounts(null));
      } else {
        setCloudCounts(null);
      }
    });
    return unsub;
  }, []);

  if (!currentUser) {
    return (
      <section className="mx-auto max-w-lg rounded-2xl border border-[#E2E6EC] bg-white p-8 text-center animate-enter sm:p-10">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF3E1] text-[#8D6820]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-xl font-bold text-[#162B49]">
          Masuk untuk Mengakses {settings.navLabels.pengaturan}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#526075]">
          Gunakan blok rumah dan nomor rumah Anda. Warga dapat mengganti password dan memasang aplikasi di HP, sedangkan Admin mendapatkan akses penuh untuk mengelola website.
        </p>
        <button
          type="button"
          onClick={onOpenLogin}
          className="mt-6 rounded-lg bg-[#162B49] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer"
        >
          Masuk Sekarang
        </button>
      </section>
    );
  }

  // Non-admin (Warga) simplified account view
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 animate-enter">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162B49]">
            {settings.navLabels.pengaturan} Akun Warga
          </h1>
          <p className="mt-1 text-sm text-[#526075]">
            Kelola keamanan akun dan pemasangan aplikasi di ponsel Anda.
          </p>
        </div>

        <section className="rounded-2xl border border-[#E2E6EC] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EEF1F5] pb-4">
            <div>
              <p className="font-display text-lg font-bold text-[#142033]">{currentUser.nama}</p>
              <p className="mt-0.5 text-sm text-[#526075] font-mono">
                Blok {currentUser.blok} No. {currentUser.noRumah} · Akun {currentUser.username}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#8D6820]">Warga</span>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenChangePassword}
              className="inline-flex items-center gap-2 rounded-lg bg-[#162B49] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer"
            >
              <KeyRound className="h-4 w-4" />
              <span>Ganti Password</span>
            </button>
            <PWAInstallButton variant="outline" />
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await api.updateSettings({
        brandName: brandName.trim(),
        estateName: estateName.trim(),
        tagline: tagline.trim(),
        welcomeTitle: welcomeTitle.trim(),
        welcomeSubtitle: welcomeSubtitle.trim(),
        welcomeMessage: welcomeMessage.trim(),
        orgChartTitle: orgChartTitle.trim(),
        orgChartSubtitle: orgChartSubtitle.trim(),
        contactInfo: contactInfo.trim(),
        footerText: footerText.trim(),
        navLabels: {
          beranda: navBeranda.trim() || 'Beranda',
          laporan: navLaporan.trim() || 'Laporan',
          pengumuman: navPengumuman.trim() || 'Pengumuman',
          warga: navWarga.trim() || 'Warga',
          pengaturan: navPengaturan.trim() || 'Pengaturan',
        },
      });
      onToast('success', 'Pengaturan teks website & menu header berhasil disimpan.');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingSettings(false);
    }
  };

  const openAddUser = () => {
    setEditingUser(null);
    setUBlok('E');
    setUNo('');
    setUNama('');
    setURole('warga');
    setUPassword('');
    setUserModalOpen(true);
  };

  const openEditUser = (u: AuthUser) => {
    setEditingUser(u);
    setUBlok(u.blok);
    setUNo(u.noRumah);
    setUNama(u.nama);
    setURole(u.role);
    setUPassword('');
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      if (editingUser) {
        await api.updateUser(editingUser.id, {
          blok: uBlok.trim(),
          noRumah: uNo.trim(),
          nama: uNama.trim(),
          role: uRole,
          newPassword: uPassword.length >= 6 ? uPassword : undefined,
        });
        onToast('success', 'Akun pengguna berhasil diperbarui.');
      } else {
        await api.createUser({
          blok: uBlok.trim(),
          noRumah: uNo.trim(),
          nama: uNama.trim(),
          role: uRole,
          password: uPassword,
        });
        onToast('success', 'Akun pengguna baru berhasil dibuat.');
      }
      setUserModalOpen(false);
      await loadUsers();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan akun.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleImportUsers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uImportFile) {
      onToast('error', 'Pilih file Excel atau CSV user login.');
      return;
    }
    setUImporting(true);
    try {
      const res = await api.importUsersExcel(uImportFile, uImportOverwrite);
      setUsers(res.users);
      onToast('success', `Berhasil impor: ${res.createdCount} akun baru, ${res.updatedCount} diperbarui.`);
      setUImportOpen(false);
      setUImportFile(null);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengimpor akun dari Excel.');
    } finally {
      setUImporting(false);
    }
  };

  const confirmDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setDeleting(true);
    try {
      await api.deleteUser(deleteUserTarget.id);
      onToast('success', 'Akun pengguna berhasil dihapus.');
      setDeleteUserTarget(null);
      await loadUsers();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus akun.');
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteAllUsers = async () => {
    setDeleting(true);
    try {
      const res = await api.deleteAllUsers();
      setUsers(res.users);
      onToast('success', 'Seluruh akun selain admin aktif telah dihapus.');
      setDeleteAllUsersOpen(false);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus akun.');
    } finally {
      setDeleting(false);
    }
  };

  const handleConnectGoogle = async () => {
    try {
      const u = await signInAdminWithGoogle();
      setFbEmail(u.email);
      onToast('success', `Terhubung ke Firebase Cloud sebagai ${u.email}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghubungkan akun Google.');
    }
  };

  const handleBackupToCloud = async () => {
    setSyncingCloud(true);
    try {
      const res = await backupPortalToFirestore({
        settings,
        reports,
        announcements,
        residents,
        orgMembers,
      });
      const counts = await fetchCloudSummaryCounts();
      setCloudCounts(counts);
      onToast('success', `Sinkronisasi berhasil: ${res.syncedCount} data dicadangkan ke Cloud Firestore.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal sinkronisasi ke Firestore.');
    } finally {
      setSyncingCloud(false);
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'beranda', label: settings.navLabels.beranda, icon: Home },
    { id: 'laporan', label: settings.navLabels.laporan, icon: FileText },
    { id: 'pengumuman', label: settings.navLabels.pengumuman, icon: Bell },
    { id: 'warga', label: settings.navLabels.warga, icon: Users },
    { id: 'users', label: 'User Login', icon: Shield },
    { id: 'cloud', label: 'Cloud & HP', icon: Cloud },
  ];

  return (
    <div className="space-y-6 animate-enter">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162B49]">
            {settings.navLabels.pengaturan} & Pengelolaan Penuh
          </h1>
          <p className="mt-1 text-sm text-[#526075]">
            Seluruh perubahan menu header dan teks website langsung tersinkronisasi ke halaman utama.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenChangePassword}
            className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#162B49] hover:bg-[#F2F5F9] cursor-pointer whitespace-nowrap"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#8D6820]" />
            <span>Ganti Password</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar ({currentUser.username})</span>
          </button>
        </div>
      </div>

      {/* Synced Sub-Navigation Bar */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-[#E2E6EC] bg-white p-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#162B49] text-white'
                  : 'text-[#526075] hover:bg-[#F2F5F9] hover:text-[#162B49]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'beranda' && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <section className="rounded-2xl border border-[#E2E6EC] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#162B49]">
              Label Menu Header Utama (Tersinkronisasi)
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Ubah nama menu navigasi di header atas dan tab bawah ponsel.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Menu 1</label>
                <input
                  type="text"
                  required
                  value={navBeranda}
                  onChange={(e) => setNavBeranda(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Menu 2</label>
                <input
                  type="text"
                  required
                  value={navLaporan}
                  onChange={(e) => setNavLaporan(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Menu 3</label>
                <input
                  type="text"
                  required
                  value={navPengumuman}
                  onChange={(e) => setNavPengumuman(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Menu 4</label>
                <input
                  type="text"
                  required
                  value={navWarga}
                  onChange={(e) => setNavWarga(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Menu 5</label>
                <input
                  type="text"
                  required
                  value={navPengaturan}
                  onChange={(e) => setNavPengaturan(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#E2E6EC] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#162B49]">
              Edit Teks Website & Sapaan Beranda
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Sesuaikan identitas perumahan, sapaan hangat warga Blok E, judul bagan struktur kepengurusan, kontak, dan footer.
            </p>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Nama Brand Header</label>
                <input
                  type="text"
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Nama Perumahan</label>
                <input
                  type="text"
                  required
                  value={estateName}
                  onChange={(e) => setEstateName(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Moto / Tagline</label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Subjudul Sapaan</label>
                <input
                  type="text"
                  value={welcomeSubtitle}
                  onChange={(e) => setWelcomeSubtitle(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Judul Sapaan Utama Beranda</label>
                <input
                  type="text"
                  required
                  value={welcomeTitle}
                  onChange={(e) => setWelcomeTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Isi Sapaan Hangat Warga Blok E</label>
                <textarea
                  rows={4}
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm leading-relaxed outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Judul Struktur Kepengurusan</label>
                <input
                  type="text"
                  value={orgChartTitle}
                  onChange={(e) => setOrgChartTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Subjudul Struktur Kepengurusan</label>
                <input
                  type="text"
                  value={orgChartSubtitle}
                  onChange={(e) => setOrgChartSubtitle(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Info Kontak / Sekretariat</label>
                <input
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Teks Footer</label>
                <input
                  type="text"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 rounded-lg bg-[#162B49] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{savingSettings ? 'Menyimpan...' : 'Simpan Perubahan Website'}</span>
              </button>
            </div>
          </section>
        </form>
      )}

      {activeTab === 'laporan' && (
        <LaporanPage
          title={`Kelola ${settings.navLabels.laporan}`}
          reports={reports}
          isAdmin={true}
          onChange={onRefresh}
          onToast={onToast}
        />
      )}

      {activeTab === 'pengumuman' && (
        <PengumumanPage
          title={`Kelola ${settings.navLabels.pengumuman}`}
          announcements={announcements}
          isAdmin={true}
          onChange={onRefresh}
          onToast={onToast}
        />
      )}

      {activeTab === 'warga' && (
        <WargaPage
          settings={settings}
          residents={residents}
          residentCount={residents.length}
          orgMembers={orgMembers}
          isLoggedIn={true}
          isAdmin={true}
          onOpenLogin={onOpenLogin}
          onChange={onRefresh}
          onToast={onToast}
        />
      )}

      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E6EC] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#162B49]">
                Manajemen Akun Login Admin & Warga
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Login menggunakan Blok Rumah & Nomor Rumah (format otomatis mis. E6 No. 22 → e6no22).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadUserLoginExcelTemplate}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#162B49] hover:bg-[#F2F5F9] cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#8D6820]" />
                <span>Template Excel</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUImportFile(null);
                  setUImportOverwrite(false);
                  setUImportOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C99E48] bg-[#FAF3E1] px-3 py-2 text-xs font-medium text-[#7A5918] hover:bg-[#F3E3BD] cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Excel Akun</span>
              </button>
              <button
                type="button"
                onClick={openAddUser}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#162B49] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3A5F] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Akun</span>
              </button>
              {users.length > 1 && (
                <button
                  type="button"
                  onClick={() => setDeleteAllUsersOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus Semua</span>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                    <th className="w-14 px-4 py-3 text-center">No.</th>
                    <th className="px-4 py-3">ID Login</th>
                    <th className="px-4 py-3">Blok / No. Rumah</th>
                    <th className="px-4 py-3">Nama</th>
                    <th className="px-4 py-3">Peran</th>
                    <th className="px-4 py-3">Status Password</th>
                    <th className="w-28 px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {loadingUsers ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-sm text-[#64748B]">
                        Memuat daftar akun...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-sm text-[#64748B]">
                        Belum ada akun terdaftar.
                      </td>
                    </tr>
                  ) : (
                    users.map((u, idx) => (
                      <tr key={u.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 text-center font-mono text-xs text-[#64748B] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-[#162B49]">
                          {u.username}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#334155] tabular-nums">
                          {u.blok} No. {u.noRumah}
                        </td>
                        <td className="px-4 py-3 font-medium text-[#142033]">{u.nama}</td>
                        <td className="px-4 py-3 text-xs font-semibold text-[#8D6820]">
                          {u.role === 'admin' ? 'Admin' : 'Warga'}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {u.mustChangePassword ? (
                            <span className="font-medium text-amber-800">Masih default</span>
                          ) : (
                            <span className="text-emerald-700">Sudah diperbarui</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEditUser(u)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F2F5F9] hover:text-[#162B49] cursor-pointer"
                              aria-label={`Edit ${u.username}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            {u.id !== currentUser.id && (
                              <button
                                type="button"
                                onClick={() => setDeleteUserTarget(u)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                                aria-label={`Hapus ${u.username}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'cloud' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#E2E6EC] bg-white p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F2F5F9] text-[#162B49]">
              <Cloud className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#162B49]">
              Cadangan Cloud Firebase Firestore
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#526075]">
              Hubungkan akun Google admin (<span className="font-mono text-xs text-[#162B49]">mphsbloke@gmail.com</span>) untuk mencadangkan pengaturan, laporan, pengumuman, daftar warga, dan struktur kepengurusan ke database cloud Firestore. Password login tetap tersimpan terenkripsi di server.
            </p>

            {fbEmail ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl bg-[#F8FAFC] p-4 text-xs text-[#334155]">
                  <p className="font-semibold text-[#162B49]">Terhubung sebagai: {fbEmail}</p>
                  {cloudCounts && (
                    <p className="mt-1.5 text-[#526075] tabular-nums">
                      Di Cloud: {cloudCounts.reports} laporan · {cloudCounts.announcements} pengumuman · {cloudCounts.residents} warga · {cloudCounts.orgMembers} pengurus
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleBackupToCloud}
                    disabled={syncingCloud}
                    className="rounded-lg bg-[#162B49] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-60"
                  >
                    {syncingCloud ? 'Menyinkronkan...' : 'Cadangkan ke Cloud Sekarang'}
                  </button>
                  <button
                    type="button"
                    onClick={() => signOutFirebase()}
                    className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-medium text-[#334155] hover:bg-[#F2F5F9] cursor-pointer"
                  >
                    Putuskan Akun Google
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleConnectGoogle}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#162B49] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer"
              >
                <Cloud className="h-4 w-4" />
                <span>Hubungkan Akun Google Admin</span>
              </button>
            )}
          </section>

          <section className="rounded-2xl border border-[#E2E6EC] bg-white p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF3E1] text-[#8D6820]">
              <Smartphone className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#162B49]">
              Instalasi Aplikasi di HP (PWA)
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#526075]">
              Bagikan alamat portal ini kepada seluruh warga Blok E. Website dapat dipasang di layar utama HP Android (Chrome) dan iPhone (Safari) untuk akses cepat seperti aplikasi native.
            </p>
            <div className="mt-5">
              <PWAInstallButton variant="primary" />
            </div>
          </section>
        </div>
      )}

      {/* Modal Tambah / Edit User Login */}
      {userModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1829]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E6EC] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-[#162B49]">
                {editingUser ? 'Edit Akun Login' : 'Tambah Akun Login Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F2F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">Blok</label>
                  <input
                    type="text"
                    required
                    value={uBlok}
                    onChange={(e) => setUBlok(e.target.value.toUpperCase())}
                    placeholder="E6"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm font-mono uppercase outline-none focus:border-[#162B49]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155]">No. Rumah</label>
                  <input
                    type="text"
                    required
                    value={uNo}
                    onChange={(e) => setUNo(e.target.value)}
                    placeholder="22"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm font-mono outline-none focus:border-[#162B49]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Nama Warga / Pengurus</label>
                <input
                  type="text"
                  required
                  value={uNama}
                  onChange={(e) => setUNama(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">Peran Akses</label>
                <select
                  value={uRole}
                  onChange={(e) => setURole(e.target.value as 'admin' | 'warga')}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                >
                  <option value="warga">Warga (Lihat & ganti password sendiri)</option>
                  <option value="admin">Admin (Akses penuh kelola portal)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  {editingUser ? 'Reset Password Baru (kosongkan jika tidak diubah)' : 'Password (min. 6 karakter)'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  minLength={editingUser ? undefined : 6}
                  value={uPassword}
                  onChange={(e) => setUPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="rounded-lg border border-[#D4DCE6] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F2F5F9] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="rounded-lg bg-[#162B49] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-60"
                >
                  {savingUser ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Upload Excel User Login */}
      {uImportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1829]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E6EC] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#162B49]">
                  Upload User Login (Excel / CSV)
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Kolom Excel: Blok, No. Rumah, Nama, Password, Role (warga/admin).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUImportOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F2F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleImportUsers} className="mt-4 space-y-4">
              <button
                type="button"
                onClick={downloadUserLoginExcelTemplate}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8D6820] hover:underline cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Unduh Template Excel User Login</span>
              </button>

              <input
                ref={uImportRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setUImportFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => uImportRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#94A3B8] bg-[#F8FAFC] px-4 py-6 text-sm font-medium text-[#162B49] hover:border-[#162B49] cursor-pointer"
              >
                <Upload className="h-4 w-4 text-[#8D6820]" />
                <span>{uImportFile ? uImportFile.name : 'Pilih file Excel (.xlsx / .xls / .csv)'}</span>
              </button>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#334155]">
                <input
                  type="checkbox"
                  checked={uImportOverwrite}
                  onChange={(e) => setUImportOverwrite(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#162B49]"
                />
                <span>Perbarui akun jika blok & nomor rumah sudah terdaftar</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUImportOpen(false)}
                  className="rounded-lg border border-[#D4DCE6] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F2F5F9] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={uImporting || !uImportFile}
                  className="rounded-lg bg-[#162B49] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-60"
                >
                  {uImporting ? 'Mengimpor...' : 'Impor Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deleteUserTarget}
        title="Hapus Akun Login"
        message={`Hapus akun "${deleteUserTarget?.username}" (${deleteUserTarget?.nama})?`}
        loading={deleting}
        onConfirm={confirmDeleteUser}
        onCancel={() => setDeleteUserTarget(null)}
      />

      <ConfirmModal
        open={deleteAllUsersOpen}
        title="Hapus Semua Akun Lainnya"
        message="Semua akun warga/pengurus lain akan dihapus. Akun admin yang sedang Anda gunakan tetap dipertahankan."
        confirmLabel="Hapus Semua"
        loading={deleting}
        onConfirm={confirmDeleteAllUsers}
        onCancel={() => setDeleteAllUsersOpen(false)}
      />
    </div>
  );
};
