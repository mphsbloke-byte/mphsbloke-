import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  FileText,
  Home,
  LogIn,
  LogOut,
  Settings,
  Users,
} from 'lucide-react';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginModal } from './components/LoginModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { Toast, type ToastMessage } from './components/Toast';
import { api } from './lib/api';
import { testFirestoreConnection } from './lib/firebase';
import { BerandaPage } from './pages/BerandaPage';
import { LaporanPage } from './pages/LaporanPage';
import { PengaturanPage } from './pages/PengaturanPage';
import { PengumumanPage } from './pages/PengumumanPage';
import { WargaPage } from './pages/WargaPage';
import type {
  Announcement,
  AuthUser,
  NavTab,
  OrgMember,
  PortalSettings,
  ReportItem,
  Resident,
} from './types';

const DEFAULT_SETTINGS: PortalSettings = {
  brandName: 'Blok E MPHS',
  estateName: 'Perumahan Mutiara Puri Harmoni Sepatan',
  tagline: 'Guyub, Rukun & Harmonis',
  welcomeTitle: 'Selamat Datang di Portal Warga Blok E',
  welcomeSubtitle: 'Mutiara Puri Harmoni Sepatan · Guyub, Rukun & Harmonis',
  welcomeMessage:
    'Website resmi kegiatan warga Perumahan Mutiara Puri Harmoni Sepatan Blok E.',
  orgChartTitle: 'Struktur Kepengurusan Blok E MPHS',
  orgChartSubtitle:
    'Susunan pengurus aktif warga Perumahan Mutiara Puri Harmoni Sepatan Blok E',
  contactInfo: 'Sekretariat Blok E6 No. 22 · Mutiara Puri Harmoni Sepatan',
  footerText: 'Portal Resmi Kegiatan Warga Blok E — Mutiara Puri Harmoni Sepatan',
  bannerUrl: '/assets/aistudio/banner_mphs_blok_e_6213782a.jpeg',
  navLabels: {
    beranda: 'Beranda',
    laporan: 'Laporan',
    pengumuman: 'Pengumuman',
    warga: 'Warga',
    pengaturan: 'Pengaturan',
  },
  updatedAt: '',
};

function PortalApp() {
  const [activeTab, setActiveTab] = useState<NavTab>('beranda');
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<PortalSettings>(DEFAULT_SETTINGS);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [residentCount, setResidentCount] = useState(0);
  const [orgMembers, setOrgMembers] = useState<OrgMember[]>([]);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [loginOpen, setLoginOpen] = useState(false);
  const [changePwdOpen, setChangePwdOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const loadPortal = useCallback(async () => {
    try {
      const data = await api.fetchPortal();
      setSettings(data.settings);
      setReports(data.reports);
      setAnnouncements(data.announcements);
      setResidents(data.residents);
      setResidentCount(data.residentCount);
      setOrgMembers(data.orgMembers);
      setCurrentUser(data.user);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Gagal memuat data portal.'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPortal();
    testFirestoreConnection();
  }, [loadPortal]);

  // Sync browser document title with editable brandName
  useEffect(() => {
    document.title = `${settings.brandName} — ${settings.estateName}`;
  }, [settings.brandName, settings.estateName]);

  const handleLoginSuccess = async (user: AuthUser) => {
    setCurrentUser(user);
    showToast(
      'success',
      `Selamat datang, ${user.nama} (Blok ${user.blok} No. ${user.noRumah}).`
    );
    await loadPortal();
  };

  const handleLogout = async () => {
    try {
      await api.logout();
      setCurrentUser(null);
      setResidents([]);
      showToast('success', 'Anda telah keluar dari portal.');
      await loadPortal();
    } catch {
      showToast('error', 'Gagal keluar.');
    }
  };

  const handleNavigate = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isAdmin = currentUser?.role === 'admin';

  const navItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'beranda', label: settings.navLabels.beranda, icon: Home },
    { id: 'laporan', label: settings.navLabels.laporan, icon: FileText },
    { id: 'pengumuman', label: settings.navLabels.pengumuman, icon: Bell },
    { id: 'warga', label: settings.navLabels.warga, icon: Users },
    { id: 'pengaturan', label: settings.navLabels.pengaturan, icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#142033] flex flex-col">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-14 md:h-16 border-b border-[#DCE2EA] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Brand Title */}
          <button
            type="button"
            onClick={() => handleNavigate('beranda')}
            className="font-display text-lg font-extrabold tracking-tight text-[#162B49] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {settings.brandName}
          </button>

          {/* Zone 2: 5 Synced Navigation Links (desktop) */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#526075]"
            aria-label="Navigasi utama"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'font-semibold text-[#162B49]'
                      : 'hover:text-[#162B49]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute inset-x-0 -bottom-[19px] h-0.5 bg-[#C99E48]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-semibold text-[#162B49] hover:bg-[#F2F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={`Keluar (${currentUser.username})`}
              >
                <span className="font-mono">{currentUser.blok}/{currentUser.noRumah}</span>
                <LogOut className="h-3.5 w-3.5 text-[#64748B]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#162B49] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-12 lg:px-8">
        {/* Default Password Reminder Banner */}
        {currentUser?.mustChangePassword && (
          <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-300 bg-[#FAF3E1] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#9A6B16]" />
              <div className="text-sm text-[#4B3409]">
                <p className="font-bold">Pengingat Keamanan: Ganti Password Default</p>
                <p className="mt-0.5 text-xs sm:text-sm text-[#6B4B10]">
                  Akun <span className="font-mono font-semibold">{currentUser.username}</span> masih menggunakan password default. Segera ubah password Anda untuk menjaga keamanan data warga Blok E.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChangePwdOpen(true)}
              className="inline-flex items-center justify-center rounded-lg bg-[#162B49] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ganti Password Sekarang
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-6 py-4">
            <div className="h-64 w-full animate-pulse rounded-2xl bg-[#E6ECF4]" />
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-[#E6ECF4]" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'beranda' && (
              <BerandaPage
                settings={settings}
                orgMembers={orgMembers}
                announcements={announcements}
                reportCount={reports.length}
                residentCount={residentCount}
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === 'laporan' && (
              <LaporanPage
                title={settings.navLabels.laporan}
                reports={reports}
                isAdmin={isAdmin}
                onChange={loadPortal}
                onToast={showToast}
              />
            )}

            {activeTab === 'pengumuman' && (
              <PengumumanPage
                title={settings.navLabels.pengumuman}
                announcements={announcements}
                isAdmin={isAdmin}
                onChange={loadPortal}
                onToast={showToast}
              />
            )}

            {activeTab === 'warga' && (
              <WargaPage
                settings={settings}
                residents={residents}
                residentCount={residentCount}
                orgMembers={orgMembers}
                isLoggedIn={!!currentUser}
                isAdmin={isAdmin}
                onOpenLogin={() => setLoginOpen(true)}
                onChange={loadPortal}
                onToast={showToast}
              />
            )}

            {activeTab === 'pengaturan' && (
              <PengaturanPage
                settings={settings}
                reports={reports}
                announcements={announcements}
                residents={residents}
                orgMembers={orgMembers}
                currentUser={currentUser}
                onOpenLogin={() => setLoginOpen(true)}
                onOpenChangePassword={() => setChangePwdOpen(true)}
                onLogout={handleLogout}
                onRefresh={loadPortal}
                onToast={showToast}
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="hidden md:block border-t border-[#E2E6EC] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-6 text-xs text-[#64748B] sm:flex-row lg:px-8">
          <div>
            <p className="font-semibold text-[#162B49]">{settings.footerText}</p>
            <p className="mt-0.5">{settings.contactInfo}</p>
          </div>
          <div className="flex items-center gap-3">
            <PWAInstallButton variant="compact" />
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (compact height for 15% sticky cap) */}
      <nav
        className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 border-t border-[#DCE2EA] bg-white/95 backdrop-blur-md pb-safe md:hidden"
        aria-label="Navigasi ponsel"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[#162B49]' : 'text-[#64748B]'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${active ? 'text-[#C99E48]' : 'text-[#64748B]'}`}
              />
              <span className="max-w-full truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Notifications */}
      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />

      <ChangePasswordModal
        open={changePwdOpen}
        isDefaultReminder={currentUser?.mustChangePassword}
        onClose={() => setChangePwdOpen(false)}
        onSuccess={(updatedUser) => {
          setCurrentUser(updatedUser);
          showToast('success', 'Password akun berhasil diperbarui.');
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalApp />
    </ErrorBoundary>
  );
}
