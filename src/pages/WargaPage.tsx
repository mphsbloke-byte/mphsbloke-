import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { OrgChart } from '../components/OrgChart';
import {
  api,
  downloadResidentExcelTemplate,
  exportResidentsToExcel,
} from '../lib/api';
import type { OrgMember, OrgTier, PortalSettings, Resident } from '../types';

const TIER_LABELS: Record<OrgTier, string> = {
  penasehat: 'Penasehat',
  pimpinan: 'Ketua / Pimpinan',
  inti: 'Pengurus Inti (Bendahara/Sekretaris)',
  seksi: 'Seksi Bidang / Pelaksana',
};

interface WargaPageProps {
  settings: PortalSettings;
  residents: Resident[];
  residentCount: number;
  orgMembers: OrgMember[];
  isLoggedIn: boolean;
  isAdmin: boolean;
  onOpenLogin: () => void;
  onChange: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
  initialSubTab?: 'daftar' | 'struktur';
}

export const WargaPage: React.FC<WargaPageProps> = ({
  settings,
  residents,
  residentCount,
  orgMembers,
  isLoggedIn,
  isAdmin,
  onOpenLogin,
  onChange,
  onToast,
  initialSubTab = 'daftar',
}) => {
  const [subTab, setSubTab] = useState<'daftar' | 'struktur'>(initialSubTab);
  const [search, setSearch] = useState('');
  const [blokFilter, setBlokFilter] = useState('Semua');

  // Resident CRUD modal
  const [resModalOpen, setResModalOpen] = useState(false);
  const [editingRes, setEditingRes] = useState<Resident | null>(null);
  const [resNama, setResNama] = useState('');
  const [resBlok, setResBlok] = useState('');
  const [resNo, setResNo] = useState('');
  const [savingRes, setSavingRes] = useState(false);

  // Resident Excel upload modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importReplaceAll, setImportReplaceAll] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  // Org CRUD modal
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<OrgMember | null>(null);
  const [orgPosition, setOrgPosition] = useState('');
  const [orgName, setOrgName] = useState('');
  const [orgBlokNo, setOrgBlokNo] = useState('');
  const [orgTier, setOrgTier] = useState<OrgTier>('seksi');
  const [orgSort, setOrgSort] = useState('11');
  const [savingOrg, setSavingOrg] = useState(false);

  // Delete confirmations
  const [deleteResTarget, setDeleteResTarget] = useState<Resident | null>(null);
  const [deleteAllResOpen, setDeleteAllResOpen] = useState(false);
  const [deleteOrgTarget, setDeleteOrgTarget] = useState<OrgMember | null>(null);
  const [deleteAllOrgOpen, setDeleteAllOrgOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const uniqueBloks = useMemo(() => {
    const set = new Set(residents.map((r) => r.blok));
    return ['Semua', ...Array.from(set).sort()];
  }, [residents]);

  const filteredResidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return residents.filter((r) => {
      if (blokFilter !== 'Semua' && r.blok !== blokFilter) return false;
      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        r.blok.toLowerCase().includes(q) ||
        r.noRumah.toLowerCase().includes(q)
      );
    });
  }, [residents, search, blokFilter]);

  const openAddRes = () => {
    setEditingRes(null);
    setResNama('');
    setResBlok('E');
    setResNo('');
    setResModalOpen(true);
  };

  const openEditRes = (r: Resident) => {
    setEditingRes(r);
    setResNama(r.nama);
    setResBlok(r.blok);
    setResNo(r.noRumah);
    setResModalOpen(true);
  };

  const handleSaveRes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resNama.trim() || !resBlok.trim() || !resNo.trim()) {
      onToast('error', 'Nama, blok, dan nomor rumah wajib diisi.');
      return;
    }
    setSavingRes(true);
    try {
      if (editingRes) {
        await api.updateResident(editingRes.id, {
          nama: resNama.trim(),
          blok: resBlok.trim(),
          noRumah: resNo.trim(),
        });
        onToast('success', 'Data warga berhasil diperbarui.');
      } else {
        await api.createResident({
          nama: resNama.trim(),
          blok: resBlok.trim(),
          noRumah: resNo.trim(),
        });
        onToast('success', 'Data warga baru berhasil ditambahkan.');
      }
      setResModalOpen(false);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan data warga.');
    } finally {
      setSavingRes(false);
    }
  };

  const handleImportResidents = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) {
      onToast('error', 'Pilih file Excel atau CSV terlebih dahulu.');
      return;
    }
    setImporting(true);
    try {
      const result = await api.importResidentsExcel(importFile, importReplaceAll);
      onToast('success', `Berhasil mengimpor ${result.importedCount} data warga.`);
      setImportModalOpen(false);
      setImportFile(null);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengimpor file Excel.');
    } finally {
      setImporting(false);
    }
  };

  const openAddOrg = () => {
    setEditingOrg(null);
    setOrgPosition('');
    setOrgName('');
    setOrgBlokNo('');
    setOrgTier('seksi');
    setOrgSort(String(orgMembers.length + 1));
    setOrgModalOpen(true);
  };

  const openEditOrg = (m: OrgMember) => {
    setEditingOrg(m);
    setOrgPosition(m.position);
    setOrgName(m.name);
    setOrgBlokNo(m.blokNo);
    setOrgTier(m.tier);
    setOrgSort(String(m.sortOrder));
    setOrgModalOpen(true);
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgPosition.trim() || !orgName.trim()) {
      onToast('error', 'Jabatan dan nama pengurus wajib diisi.');
      return;
    }
    setSavingOrg(true);
    try {
      const payload = {
        position: orgPosition.trim(),
        name: orgName.trim(),
        blokNo: orgBlokNo.trim(),
        tier: orgTier,
        sortOrder: Number(orgSort) || orgMembers.length + 1,
      };
      if (editingOrg) {
        await api.updateOrgMember(editingOrg.id, payload);
        onToast('success', 'Data kepengurusan berhasil diperbarui.');
      } else {
        await api.createOrgMember(payload);
        onToast('success', 'Jabatan pengurus baru berhasil ditambahkan.');
      }
      setOrgModalOpen(false);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan struktur kepengurusan.');
    } finally {
      setSavingOrg(false);
    }
  };

  const confirmDeleteRes = async () => {
    if (!deleteResTarget) return;
    setDeleting(true);
    try {
      await api.deleteResident(deleteResTarget.id);
      onToast('success', 'Data warga berhasil dihapus.');
      setDeleteResTarget(null);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus data warga.');
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteAllRes = async () => {
    setDeleting(true);
    try {
      await api.deleteAllResidents();
      onToast('success', 'Seluruh daftar warga telah dihapus.');
      setDeleteAllResOpen(false);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus semua data warga.');
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteOrg = async () => {
    if (!deleteOrgTarget) return;
    setDeleting(true);
    try {
      await api.deleteOrgMember(deleteOrgTarget.id);
      onToast('success', 'Anggota kepengurusan berhasil dihapus.');
      setDeleteOrgTarget(null);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus anggota kepengurusan.');
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteAllOrg = async () => {
    setDeleting(true);
    try {
      await api.deleteAllOrgMembers();
      onToast('success', 'Seluruh struktur kepengurusan telah dihapus.');
      setDeleteAllOrgOpen(false);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus seluruh struktur.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      {/* Header + Segmented Switch */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162B49]">{settings.navLabels.warga}</h1>
          <p className="mt-1 text-sm text-[#526075]">
            Daftar warga Blok E ({residentCount} rumah terdata) dan susunan kepengurusan aktif.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#DCE2EA] bg-white p-1">
          <button
            type="button"
            onClick={() => setSubTab('daftar')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'daftar'
                ? 'bg-[#162B49] text-white'
                : 'text-[#526075] hover:text-[#162B49]'
            }`}
          >
            Daftar Warga
          </button>
          <button
            type="button"
            onClick={() => setSubTab('struktur')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'struktur'
                ? 'bg-[#162B49] text-white'
                : 'text-[#526075] hover:text-[#162B49]'
            }`}
          >
            Struktur Kepengurusan
          </button>
        </div>
      </div>

      {subTab === 'daftar' ? (
        !isLoggedIn ? (
          <section className="rounded-2xl border border-[#E2E6EC] bg-white p-8 text-center sm:p-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF3E1] text-[#8D6820]">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[#162B49]">
              Data Warga Dilindungi
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#526075]">
              Untuk menjaga privasi seluruh keluarga Blok E ({residentCount} data terdaftar), silakan masuk menggunakan blok dan nomor rumah Anda.
            </p>
            <button
              type="button"
              onClick={onOpenLogin}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#162B49] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer"
            >
              <span>Masuk dengan Blok & No. Rumah</span>
            </button>
          </section>
        ) : (
          <div className="space-y-4">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E6EC] bg-white p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari nama, blok, atau no. rumah..."
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#162B49]"
                    />
                  </div>
                  <select
                    value={blokFilter}
                    onChange={(e) => setBlokFilter(e.target.value)}
                    aria-label="Filter Blok"
                    className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#162B49]"
                  >
                    {uniqueBloks.map((b) => (
                      <option key={b} value={b}>
                        {b === 'Semua' ? 'Semua Blok' : `Blok ${b}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={downloadResidentExcelTemplate}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#162B49] hover:bg-[#F2F5F9] cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[#8D6820]" />
                    <span>Template Excel</span>
                  </button>
                  {residents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => exportResidentsToExcel(residents)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#162B49] hover:bg-[#F2F5F9] cursor-pointer whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Unduh Excel</span>
                    </button>
                  )}
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setImportFile(null);
                          setImportReplaceAll(false);
                          setImportModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C99E48] bg-[#FAF3E1] px-3 py-2 text-xs font-medium text-[#7A5918] hover:bg-[#F3E3BD] cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Excel</span>
                      </button>
                      <button
                        type="button"
                        onClick={openAddRes}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#162B49] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3A5F] cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Tambah Warga</span>
                      </button>
                      {residents.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setDeleteAllResOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus Semua</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Data Table (No., Nama, Blok, No. Rumah) */}
            <div className="overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                      <th className="w-16 px-4 py-3 text-center">No.</th>
                      <th className="px-4 py-3">Nama</th>
                      <th className="w-28 px-4 py-3">Blok</th>
                      <th className="w-28 px-4 py-3">No. Rumah</th>
                      {isAdmin && <th className="w-28 px-4 py-3 text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1F5]">
                    {filteredResidents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isAdmin ? 5 : 4}
                          className="px-4 py-10 text-center text-sm text-[#64748B]"
                        >
                          Belum ada data warga yang sesuai pencarian.
                        </td>
                      </tr>
                    ) : (
                      filteredResidents.map((r, index) => (
                        <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors">
                          <td className="px-4 py-3 text-center font-mono text-xs text-[#64748B] tabular-nums">
                            {index + 1}
                          </td>
                          <td className="px-4 py-3 font-medium text-[#142033]">{r.nama}</td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-[#162B49] tabular-nums">
                            {r.blok}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-[#334155] tabular-nums">
                            {r.noRumah}
                          </td>
                          {isAdmin && (
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditRes(r)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F2F5F9] hover:text-[#162B49] cursor-pointer"
                                  aria-label={`Edit ${r.nama}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteResTarget(r)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                                  aria-label={`Hapus ${r.nama}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-6">
          {/* Visual Org Chart */}
          <OrgChart
            title={settings.orgChartTitle}
            subtitle={settings.orgChartSubtitle}
            estateName={settings.estateName}
            members={orgMembers}
          />

          {/* Org Table / CRUD Panel */}
          <section className="overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white">
            <div className="flex flex-col gap-3 border-b border-[#E2E6EC] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#162B49]">
                  Daftar Jabatan Struktur Kepengurusan
                </h2>
                <p className="text-xs text-[#64748B]">
                  Termasuk Penasehat, Ketua Koordinator, Bendahara, Sekretaris, dan seluruh Seksi.
                </p>
              </div>
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={openAddOrg}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#162B49] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3A5F] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Struktur</span>
                  </button>
                  {orgMembers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDeleteAllOrgOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus Semua</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                    <th className="w-14 px-4 py-3 text-center">No.</th>
                    <th className="px-4 py-3">Jabatan</th>
                    <th className="px-4 py-3">Nama Pengurus</th>
                    <th className="px-4 py-3">Blok / No.</th>
                    <th className="px-4 py-3">Tingkatan</th>
                    {isAdmin && <th className="w-28 px-4 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {orgMembers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={isAdmin ? 6 : 5}
                        className="px-4 py-10 text-center text-sm text-[#64748B]"
                      >
                        Belum ada struktur kepengurusan.
                      </td>
                    </tr>
                  ) : (
                    [...orgMembers]
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                      .map((m, idx) => (
                        <tr key={m.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-3 text-center font-mono text-xs text-[#64748B] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#162B49]">{m.position}</td>
                          <td className="px-4 py-3 text-[#142033]">{m.name}</td>
                          <td className="px-4 py-3 font-mono text-xs text-[#475569] tabular-nums">
                            {m.blokNo || '-'}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748B]">{TIER_LABELS[m.tier]}</td>
                          {isAdmin && (
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditOrg(m)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F2F5F9] hover:text-[#162B49] cursor-pointer"
                                  aria-label={`Edit ${m.position}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteOrgTarget(m)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                                  aria-label={`Hapus ${m.position}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal Tambah / Edit Warga */}
      {resModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1829]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E6EC] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-[#162B49]">
                {editingRes ? 'Edit Data Warga' : 'Tambah Data Warga'}
              </h2>
              <button
                type="button"
                onClick={() => setResModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F2F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveRes} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Nama Warga</label>
                <input
                  type="text"
                  required
                  value={resNama}
                  onChange={(e) => setResNama(e.target.value)}
                  placeholder="Nama lengkap kepala keluarga / warga"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Blok</label>
                  <input
                    type="text"
                    required
                    value={resBlok}
                    onChange={(e) => setResBlok(e.target.value.toUpperCase())}
                    placeholder="Contoh: E6"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm font-mono uppercase outline-none focus:border-[#162B49]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">No. Rumah</label>
                  <input
                    type="text"
                    required
                    value={resNo}
                    onChange={(e) => setResNo(e.target.value)}
                    placeholder="Contoh: 22"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm font-mono outline-none focus:border-[#162B49]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResModalOpen(false)}
                  className="rounded-lg border border-[#D4DCE6] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F2F5F9] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingRes}
                  className="rounded-lg bg-[#162B49] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-60"
                >
                  {savingRes ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Upload Excel Warga */}
      {importModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1829]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E6EC] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#162B49]">
                  Upload Daftar Warga (Excel / CSV)
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Format kolom: No., Nama, Blok, No. Rumah.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F2F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleImportResidents} className="mt-4 space-y-4">
              <button
                type="button"
                onClick={downloadResidentExcelTemplate}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8D6820] hover:underline cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Unduh Template Excel Data Warga terlebih dahulu</span>
              </button>

              <input
                ref={importRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#94A3B8] bg-[#F8FAFC] px-4 py-6 text-sm font-medium text-[#162B49] hover:border-[#162B49] cursor-pointer"
              >
                <Upload className="h-4 w-4 text-[#8D6820]" />
                <span>{importFile ? importFile.name : 'Pilih file Excel (.xlsx / .xls / .csv)'}</span>
              </button>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#334155]">
                <input
                  type="checkbox"
                  checked={importReplaceAll}
                  onChange={(e) => setImportReplaceAll(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#162B49]"
                />
                <span>Ganti seluruh daftar warga lama dengan data file ini</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="rounded-lg border border-[#D4DCE6] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F2F5F9] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={importing || !importFile}
                  className="rounded-lg bg-[#162B49] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-60"
                >
                  {importing ? 'Mengimpor...' : 'Impor Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Struktur */}
      {orgModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1829]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E6EC] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-[#8D6820]" />
                <h2 className="font-display text-lg font-bold text-[#162B49]">
                  {editingOrg ? 'Edit Jabatan Kepengurusan' : 'Tambah Struktur Kepengurusan'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOrgModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F2F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveOrg} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Nama Jabatan</label>
                <input
                  type="text"
                  required
                  value={orgPosition}
                  onChange={(e) => setOrgPosition(e.target.value)}
                  placeholder="Contoh: Seksi Keamanan / Penasehat 3"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Nama Pengurus</label>
                <input
                  type="text"
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Nama lengkap pengurus"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Blok / No. Rumah</label>
                  <input
                    type="text"
                    value={orgBlokNo}
                    onChange={(e) => setOrgBlokNo(e.target.value)}
                    placeholder="Contoh: E6 No. 22"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm font-mono outline-none focus:border-[#162B49]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Urutan Tampil</label>
                  <input
                    type="number"
                    min={1}
                    value={orgSort}
                    onChange={(e) => setOrgSort(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm font-mono outline-none focus:border-[#162B49]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Tingkatan pada Bagan</label>
                <select
                  value={orgTier}
                  onChange={(e) => setOrgTier(e.target.value as OrgTier)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#162B49]"
                >
                  {(Object.keys(TIER_LABELS) as OrgTier[]).map((t) => (
                    <option key={t} value={t}>
                      {TIER_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOrgModalOpen(false)}
                  className="rounded-lg border border-[#D4DCE6] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F2F5F9] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingOrg}
                  className="rounded-lg bg-[#162B49] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-60"
                >
                  {savingOrg ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deleteResTarget}
        title="Hapus Data Warga"
        message={`Hapus data warga "${deleteResTarget?.nama}" (${deleteResTarget?.blok} No. ${deleteResTarget?.noRumah})?`}
        loading={deleting}
        onConfirm={confirmDeleteRes}
        onCancel={() => setDeleteResTarget(null)}
      />

      <ConfirmModal
        open={deleteAllResOpen}
        title="Hapus Seluruh Daftar Warga"
        message={`Anda yakin ingin menghapus semua (${residents.length}) data warga?`}
        confirmLabel="Hapus Semua"
        loading={deleting}
        onConfirm={confirmDeleteAllRes}
        onCancel={() => setDeleteAllResOpen(false)}
      />

      <ConfirmModal
        open={!!deleteOrgTarget}
        title="Hapus Anggota Kepengurusan"
        message={`Hapus jabatan "${deleteOrgTarget?.position}" (${deleteOrgTarget?.name}) dari bagan struktur kepengurusan?`}
        loading={deleting}
        onConfirm={confirmDeleteOrg}
        onCancel={() => setDeleteOrgTarget(null)}
      />

      <ConfirmModal
        open={deleteAllOrgOpen}
        title="Hapus Seluruh Struktur Kepengurusan"
        message={`Anda yakin ingin menghapus semua (${orgMembers.length}) anggota dari struktur kepengurusan?`}
        confirmLabel="Hapus Semua"
        loading={deleting}
        onConfirm={confirmDeleteAllOrg}
        onCancel={() => setDeleteAllOrgOpen(false)}
      />
    </div>
  );
};
