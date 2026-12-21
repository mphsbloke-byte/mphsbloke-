import React from 'react';
import { ArrowRight, Bell, FileText, Smartphone, Users } from 'lucide-react';
import { OrgChart } from '../components/OrgChart';
import { PWAInstallButton } from '../components/PWAControls';
import type { Announcement, NavTab, OrgMember, PortalSettings } from '../types';

interface BerandaPageProps {
  settings: PortalSettings;
  orgMembers: OrgMember[];
  announcements: Announcement[];
  reportCount: number;
  residentCount: number;
  onNavigate: (tab: NavTab) => void;
}

export const BerandaPage: React.FC<BerandaPageProps> = ({
  settings,
  orgMembers,
  announcements,
  reportCount,
  residentCount,
  onNavigate,
}) => {
  const latestAnnouncements = [...announcements]
    .sort((a, b) => Number(b.isPinned) - Number(a.isPinned))
    .slice(0, 3);

  return (
    <div className="space-y-8 animate-enter">
      {/* Main Hero Banner referencing the exact user-attached visual */}
      <section className="overflow-hidden rounded-2xl border border-[#DCE2EA] bg-white">
        <div className="relative aspect-[16/7] w-full overflow-hidden bg-[#162B49] sm:aspect-[21/8]">
          <img
            src={settings.bannerUrl}
            alt="Banner resmi Portal Warga Blok E Mutiara Puri Harmoni Sepatan"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0C1829]/45 to-transparent" />
        </div>

        {/* Warm Greeting Area */}
        <div className="grid grid-cols-1 gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold text-[#8D6820]">{settings.welcomeSubtitle}</p>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#162B49] sm:text-3xl text-balance">
              {settings.welcomeTitle}
            </h1>
            <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-[#42526B]">
              {settings.welcomeMessage}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:col-span-4 lg:flex-col lg:items-end">
            <button
              type="button"
              onClick={() => onNavigate('pengumuman')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#162B49] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A5F] transition-colors sm:w-auto lg:w-full lg:max-w-[240px] cursor-pointer whitespace-nowrap"
            >
              <span>Lihat {settings.navLabels.pengumuman}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-5 py-2.5 text-sm font-medium text-[#162B49] hover:bg-[#F2F5F9] transition-colors sm:w-auto lg:w-full lg:max-w-[240px] cursor-pointer whitespace-nowrap"
            >
              <span>Akses {settings.navLabels.laporan}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Clean 4-Column Summary Strip (full-width below hero) */}
      <section className="grid grid-cols-2 divide-y divide-[#E2E6EC] overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white md:grid-cols-4 md:divide-x md:divide-y-0">
        <button
          type="button"
          onClick={() => onNavigate('warga')}
          className="flex flex-col items-start gap-1 p-5 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526075]">
            <Users className="h-3.5 w-3.5 text-[#8D6820]" />
            Warga Terdata
          </span>
          <span className="font-display text-2xl font-bold text-[#162B49] tabular-nums">
            {residentCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pengumuman')}
          className="flex flex-col items-start gap-1 border-l border-[#E2E6EC] p-5 text-left hover:bg-[#F8FAFC] transition-colors md:border-l-0 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526075]">
            <Bell className="h-3.5 w-3.5 text-[#8D6820]" />
            {settings.navLabels.pengumuman}
          </span>
          <span className="font-display text-2xl font-bold text-[#162B49] tabular-nums">
            {announcements.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('laporan')}
          className="flex flex-col items-start gap-1 p-5 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526075]">
            <FileText className="h-3.5 w-3.5 text-[#8D6820]" />
            {settings.navLabels.laporan}
          </span>
          <span className="font-display text-2xl font-bold text-[#162B49] tabular-nums">
            {reportCount}
          </span>
        </button>

        <div className="flex flex-col items-start gap-1 border-l border-[#E2E6EC] p-5 md:border-l-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526075]">
            <Users className="h-3.5 w-3.5 text-[#8D6820]" />
            Anggota Pengurus
          </span>
          <span className="font-display text-2xl font-bold text-[#162B49] tabular-nums">
            {orgMembers.length}
          </span>
        </div>
      </section>

      {/* Gambar Struktur Kepengurusan */}
      <OrgChart
        title={settings.orgChartTitle}
        subtitle={settings.orgChartSubtitle}
        estateName={settings.estateName}
        members={orgMembers}
      />

      {/* Latest Announcements + Mobile Install Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <section className="flex flex-col rounded-2xl border border-[#E2E6EC] bg-white p-6 lg:col-span-8">
          <div className="flex items-center justify-between gap-4 border-b border-[#E2E6EC] pb-4">
            <h2 className="font-display text-lg font-bold text-[#162B49]">
              {settings.navLabels.pengumuman} Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('pengumuman')}
              className="text-sm font-medium text-[#8D6820] hover:text-[#162B49] transition-colors cursor-pointer whitespace-nowrap"
            >
              Semua info
            </button>
          </div>

          {latestAnnouncements.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#64748B]">
              Belum ada pengumuman terbaru untuk warga Blok E.
            </p>
          ) : (
            <div className="divide-y divide-[#EEF1F5]">
              {latestAnnouncements.map((item) => (
                <article key={item.id} className="py-4 first:pt-4 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-medium text-[#8D6820]">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.dateLabel}</span>
                    {item.isPinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#162B49]">Disematkan</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-[#142033]">
                    {item.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#526075]">
                    {item.content}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-[#DCE2EA] bg-[#162B49] p-6 text-white lg:col-span-4">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#C99E48]/20 text-[#E8CA82]">
              <Smartphone className="h-5 w-5" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold">
              Pasang Portal Warga di HP Anda
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
              Website ini mendukung pemasangan langsung ke layar utama Android maupun iPhone agar pengumuman dan laporan lingkungan lebih mudah dibuka kapan saja.
            </p>
          </div>
          <div className="mt-6">
            <PWAInstallButton
              variant="outline"
              className="w-full !border-[#C99E48] !bg-[#C99E48] !text-[#0C1829] hover:!bg-[#DFB864]"
            />
          </div>
        </section>
      </div>
    </div>
  );
};
