import React, { useMemo, useState } from 'react';
import { Download, Users } from 'lucide-react';
import type { OrgMember } from '../types';

interface OrgChartProps {
  title: string;
  subtitle: string;
  estateName: string;
  members: OrgMember[];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 3 && ctx.measureText(`${s}...`).width > maxW) {
    s = s.slice(0, -1);
  }
  return `${s}...`;
}

export const OrgChart: React.FC<OrgChartProps> = ({ title, subtitle, estateName, members }) => {
  const [downloading, setDownloading] = useState(false);

  const grouped = useMemo(() => {
    const sorted = [...members].sort((a, b) => a.sortOrder - b.sortOrder);
    return {
      penasehat: sorted.filter((m) => m.tier === 'penasehat'),
      pimpinan: sorted.filter((m) => m.tier === 'pimpinan'),
      inti: sorted.filter((m) => m.tier === 'inti'),
      seksi: sorted.filter((m) => m.tier === 'seksi'),
    };
  }, [members]);

  const handleDownloadPNG = () => {
    if (members.length === 0) return;
    setDownloading(true);
    try {
      const width = 1400;
      const seksiPerRow = 4;
      const seksiRows = Math.max(1, Math.ceil(grouped.seksi.length / seksiPerRow));
      const rowHeight = 148;
      const tiers = [
        grouped.penasehat.length > 0 ? 1 : 0,
        grouped.pimpinan.length > 0 ? 1 : 0,
        grouped.inti.length > 0 ? 1 : 0,
        grouped.seksi.length > 0 ? seksiRows : 0,
      ].reduce((a, b) => a + b, 0);

      const height = 250 + tiers * rowHeight + 80;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Clean bright background with royal navy header band
      ctx.fillStyle = '#F6F7F9';
      ctx.fillRect(0, 0, width, height);

      const headerGrad = ctx.createLinearGradient(0, 0, width, 165);
      headerGrad.addColorStop(0, '#0F1F36');
      headerGrad.addColorStop(0.5, '#162B49');
      headerGrad.addColorStop(1, '#1E3A5F');
      ctx.fillStyle = headerGrad;
      ctx.fillRect(0, 0, width, 165);

      // Gold hairline under header
      ctx.fillStyle = '#C99E48';
      ctx.fillRect(0, 165, width, 5);

      // Header text
      ctx.textAlign = 'center';
      ctx.fillStyle = '#E8CA82';
      ctx.font = '600 18px "DM Sans", Arial, sans-serif';
      ctx.fillText(estateName, width / 2, 54);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 36px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(title, width / 2, 102);

      ctx.fillStyle = '#CFD8E6';
      ctx.font = '400 18px "DM Sans", Arial, sans-serif';
      ctx.fillText(subtitle, width / 2, 138);

      const drawCard = (m: OrgMember, cx: number, topY: number, cardW: number, cardH: number, accent: 'gold' | 'navy' | 'slate') => {
        drawRoundedRect(ctx, cx - cardW / 2, topY, cardW, cardH, 12);
        ctx.fillStyle = accent === 'navy' ? '#162B49' : '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = accent === 'navy' ? 2.5 : 1.5;
        ctx.strokeStyle = accent === 'gold' ? '#C99E48' : accent === 'navy' ? '#C99E48' : '#CBD5E1';
        ctx.stroke();

        // Top thin accent bar
        drawRoundedRect(ctx, cx - cardW / 2 + 16, topY, cardW - 32, 4, 2);
        ctx.fillStyle = accent === 'slate' ? '#64748B' : '#C99E48';
        ctx.fill();

        ctx.textAlign = 'center';
        ctx.fillStyle = accent === 'navy' ? '#E8CA82' : '#8D6820';
        ctx.font = '700 13px "DM Sans", Arial, sans-serif';
        ctx.fillText(fitText(ctx, m.position, cardW - 28), cx, topY + 34);

        ctx.fillStyle = accent === 'navy' ? '#FFFFFF' : '#142033';
        ctx.font = '700 19px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.fillText(fitText(ctx, m.name, cardW - 28), cx, topY + 64);

        if (m.blokNo) {
          ctx.fillStyle = accent === 'navy' ? '#CBD5E1' : '#526075';
          ctx.font = '500 14px "JetBrains Mono", monospace';
          ctx.fillText(fitText(ctx, m.blokNo, cardW - 28), cx, topY + 88);
        }
      };

      let y = 212;
      const drawRow = (items: OrgMember[], cardW: number, accent: 'gold' | 'navy' | 'slate', drawLineUp: boolean) => {
        if (items.length === 0) return;
        const gap = 28;
        const totalW = items.length * cardW + (items.length - 1) * gap;
        const startX = (width - totalW) / 2 + cardW / 2;

        if (drawLineUp) {
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(width / 2, y - 34);
          ctx.lineTo(width / 2, y - 16);
          if (items.length > 1) {
            ctx.moveTo(startX, y - 16);
            ctx.lineTo(startX + (items.length - 1) * (cardW + gap), y - 16);
          }
          items.forEach((_, idx) => {
            const cx = startX + idx * (cardW + gap);
            ctx.moveTo(cx, y - 16);
            ctx.lineTo(cx, y);
          });
          ctx.stroke();
        }

        items.forEach((m, idx) => {
          const cx = startX + idx * (cardW + gap);
          drawCard(m, cx, y, cardW, 108, accent);
        });
        y += rowHeight;
      };

      if (grouped.penasehat.length > 0) {
        drawRow(grouped.penasehat.slice(0, 4), 290, 'gold', false);
      }
      if (grouped.pimpinan.length > 0) {
        drawRow(grouped.pimpinan.slice(0, 2), 340, 'navy', grouped.penasehat.length > 0);
      }
      if (grouped.inti.length > 0) {
        drawRow(grouped.inti.slice(0, 4), 290, 'gold', grouped.pimpinan.length > 0 || grouped.penasehat.length > 0);
      }
      for (let i = 0; i < grouped.seksi.length; i += seksiPerRow) {
        const chunk = grouped.seksi.slice(i, i + seksiPerRow);
        drawRow(chunk, 290, 'slate', i === 0 && (grouped.inti.length > 0 || grouped.pimpinan.length > 0));
      }

      // Footer
      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'center';
      ctx.font = '500 14px "DM Sans", Arial, sans-serif';
      ctx.fillText(
        `Dicetak dari Portal Warga Blok E MPHS · ${new Date().toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}`,
        width / 2,
        height - 28
      );

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Struktur_Kepengurusan_Blok_E_MPHS.png';
      a.click();
    } finally {
      setDownloading(false);
    }
  };

  if (members.length === 0) {
    return (
      <section className="rounded-2xl border border-[#E2E6EC] bg-white p-8 text-center">
        <Users className="mx-auto h-10 w-10 text-[#94A3B8]" />
        <h3 className="mt-3 font-display text-lg font-bold text-[#162B49]">
          Belum ada data struktur kepengurusan
        </h3>
        <p className="mt-1 text-sm text-[#64748B]">
          Pengelola dapat menambahkan jabatan pengurus melalui menu Warga atau Pengaturan.
        </p>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white">
      {/* Diagram Header Band */}
      <div className="flex flex-col gap-4 bg-gradient-to-r from-[#0F1F36] via-[#162B49] to-[#1E3A5F] px-6 py-5 sm:flex-row sm:items-center sm:justify-between border-b-2 border-[#C99E48]">
        <div>
          <p className="text-xs font-medium text-[#E8CA82]">{estateName}</p>
          <h2 className="mt-1 font-display text-xl font-bold text-white sm:text-2xl text-balance">
            {title}
          </h2>
          <p className="mt-1 text-sm text-[#CBD5E1]">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleDownloadPNG}
          disabled={downloading}
          className="no-print inline-flex items-center justify-center gap-2 rounded-lg border border-[#C99E48]/70 bg-[#C99E48]/15 px-4 py-2.5 text-sm font-medium text-[#F5E4B8] hover:bg-[#C99E48]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{downloading ? 'Menyiapkan...' : 'Unduh Gambar Bagan'}</span>
        </button>
      </div>

      {/* Visual Hierarchy Canvas */}
      <div className="bg-[#F8FAFC] p-6 sm:p-8">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* Tier 1: Penasehat */}
          {grouped.penasehat.length > 0 && (
            <div className="flex flex-col items-center">
              <p className="mb-3 text-xs font-semibold text-[#8D6820]">Dewan Penasehat</p>
              <div className="flex w-full flex-wrap justify-center gap-4">
                {grouped.penasehat.map((m) => (
                  <div
                    key={m.id}
                    className="w-full max-w-[260px] rounded-xl border border-[#C99E48]/50 bg-white px-5 py-4 text-center"
                  >
                    <p className="text-xs font-semibold text-[#8D6820]">{m.position}</p>
                    <p className="mt-1 font-display text-base font-bold text-[#142033]">{m.name}</p>
                    {m.blokNo && (
                      <p className="mt-1 font-mono text-xs text-[#64748B] tabular-nums">{m.blokNo}</p>
                    )}
                  </div>
                ))}
              </div>
              {grouped.pimpinan.length > 0 && <div className="h-6 w-px bg-[#C99E48]/70" aria-hidden="true" />}
            </div>
          )}

          {/* Tier 2: Ketua Koordinator / Pimpinan */}
          {grouped.pimpinan.length > 0 && (
            <div className="flex flex-col items-center">
              <div className="flex w-full flex-wrap justify-center gap-4">
                {grouped.pimpinan.map((m) => (
                  <div
                    key={m.id}
                    className="w-full max-w-[320px] rounded-xl border-2 border-[#C99E48] bg-[#162B49] px-6 py-5 text-center text-white"
                  >
                    <p className="text-xs font-semibold text-[#E8CA82]">{m.position}</p>
                    <p className="mt-1 font-display text-lg font-bold text-white">{m.name}</p>
                    {m.blokNo && (
                      <p className="mt-1 font-mono text-xs text-[#CBD5E1] tabular-nums">{m.blokNo}</p>
                    )}
                  </div>
                ))}
              </div>
              {(grouped.inti.length > 0 || grouped.seksi.length > 0) && (
                <div className="h-6 w-px bg-[#94A3B8]" aria-hidden="true" />
              )}
            </div>
          )}

          {/* Tier 3: Pengurus Inti (Bendahara 1, Bendahara 2, Sekretaris) */}
          {grouped.inti.length > 0 && (
            <div className="flex flex-col items-center">
              <div className="hidden h-px w-2/3 bg-[#CBD5E1] sm:block" aria-hidden="true" />
              <p className="mb-3 mt-2 text-xs font-semibold text-[#475569]">Pengurus Inti</p>
              <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {grouped.inti.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[#CBD5E1] bg-white px-5 py-4 text-center"
                  >
                    <div className="mx-auto mb-2.5 h-0.5 w-12 bg-[#C99E48]" aria-hidden="true" />
                    <p className="text-xs font-semibold text-[#8D6820]">{m.position}</p>
                    <p className="mt-1 font-display text-base font-bold text-[#142033]">{m.name}</p>
                    {m.blokNo && (
                      <p className="mt-1 font-mono text-xs text-[#64748B] tabular-nums">{m.blokNo}</p>
                    )}
                  </div>
                ))}
              </div>
              {grouped.seksi.length > 0 && <div className="h-6 w-px bg-[#94A3B8]" aria-hidden="true" />}
            </div>
          )}

          {/* Tier 4: Seksi-Seksi */}
          {grouped.seksi.length > 0 && (
            <div className="flex flex-col items-center">
              <div className="hidden h-px w-5/6 bg-[#CBD5E1] sm:block" aria-hidden="true" />
              <p className="mb-3 mt-2 text-xs font-semibold text-[#475569]">Seksi Bidang & Pelaksana</p>
              <div className="grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {grouped.seksi.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[#DCE2EA] bg-white px-4 py-4 text-center"
                  >
                    <p className="text-xs font-semibold text-[#1E3A5F]">{m.position}</p>
                    <p className="mt-1 font-display text-sm font-bold text-[#142033]">{m.name}</p>
                    {m.blokNo && (
                      <p className="mt-1 font-mono text-xs text-[#64748B] tabular-nums">{m.blokNo}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
