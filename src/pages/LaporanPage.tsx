import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { api, downloadSampleReportTemplate, formatFileSize } from '../lib/api';
import type { ReportCategory, ReportItem } from '../types';

const CATEGORIES: ('Semua' | ReportCategory)[] = [
  'Semua',
  'Keuangan',
  'Kegiatan',
  'Keamanan',
  'Kebersihan',
  'Infrastruktur',
  'Lainnya',
];

interface LaporanPageProps {
  title: string;
  reports: ReportItem[];
  isAdmin: boolean;
  onChange: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export const LaporanPage: React.FC<LaporanPageProps> = ({
  title,
  reports,
  isAdmin,
  onChange,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'Semua' | ReportCategory>('Semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ReportItem | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<ReportCategory>('Keuangan');
  const [formDate, setFormDate] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<ReportItem | null>(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (category !== 'Semua' && r.category !== category) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.reportDate.toLowerCase().includes(q) ||
        (r.fileName || '').toLowerCase().includes(q)
      );
    });
  }, [reports, search, category]);

  const openCreate = () => {
    setEditing(null);
    setFormTitle('');
    setFormCategory('Keuangan');
    setFormDate(
      new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
    );
    setFormDesc('');
    setSelectedFile(null);
    setRemoveExistingFile(false);
    setModalOpen(true);
  };

  const openEdit = (item: ReportItem) => {
    setEditing(item);
    setFormTitle(item.title);
    setFormCategory(item.category);
    setFormDate(item.reportDate);
    setFormDesc(item.description);
    setSelectedFile(null);
    setRemoveExistingFile(false);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      onToast('error', 'Judul laporan wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', formTitle.trim());
      fd.append('category', formCategory);
      fd.append('reportDate', formDate.trim());
      fd.append('description', formDesc.trim());
      if (selectedFile) fd.append('file', selectedFile);
      if (removeExistingFile) fd.append('removeFile', 'true');

      if (editing) {
        await api.updateReport(editing.id, fd);
        onToast('success', 'Laporan berhasil diperbarui.');
      } else {
        await api.createReport(fd);
        onToast('success', 'Laporan & template berhasil ditambahkan.');
      }
      setModalOpen(false);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan laporan.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteReport(deleteTarget.id);
      onToast('success', 'Laporan berhasil dihapus.');
      setDeleteTarget(null);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus laporan.');
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteAll = async () => {
    setDeleting(true);
    try {
      await api.deleteAllReports();
      onToast('success', 'Seluruh data laporan telah dihapus.');
      setDeleteAllOpen(false);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus seluruh laporan.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162B49]">{title}</h1>
          <p className="mt-1 text-sm text-[#526075]">
            Arsip laporan kegiatan, keuangan, serta unggahan template laporan warga Blok E.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadSampleReportTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-medium text-[#162B49] hover:bg-[#F2F5F9] cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#8D6820]" />
            <span>Contoh Template Excel</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 rounded-lg bg-[#162B49] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah / Upload Template</span>
              </button>
              {reports.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDeleteAllOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Hapus Semua</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E6EC] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-[#162B49] text-white'
                  : 'text-[#526075] hover:bg-[#F2F5F9] hover:text-[#162B49]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari laporan atau file..."
            className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#162B49] focus:ring-2 focus:ring-[#162B49]/15"
          />
        </div>
      </div>

      {/* Reports List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E6EC] bg-white p-10 text-center">
          <FileText className="mx-auto h-10 w-10 text-[#94A3B8]" />
          <h3 className="mt-3 font-display text-base font-bold text-[#162B49]">
            Belum ada laporan yang sesuai
          </h3>
          <p className="mt-1 text-sm text-[#64748B]">
            {isAdmin
              ? 'Klik "Tambah / Upload Template" untuk mengunggah dokumen laporan warga.'
              : 'Laporan kegiatan dan keuangan warga akan tampil di sini setelah diterbitkan pengurus.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E6EC] bg-white p-5"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#8D6820]">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.reportDate}</span>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F2F5F9] hover:text-[#162B49] cursor-pointer"
                        aria-label={`Edit ${item.title}`}
                        title="Edit laporan"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                        aria-label={`Hapus ${item.title}`}
                        title="Hapus laporan"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <h3 className="mt-2 font-display text-base font-bold text-[#142033]">
                  {item.title}
                </h3>
                {item.description && (
                  <p className="mt-1.5 text-sm leading-relaxed text-[#526075]">
                    {item.description}
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF1F5] pt-3.5">
                {item.fileUrl && item.fileName ? (
                  <a
                    href={item.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#F2F5F9] px-3 py-1.5 text-xs font-medium text-[#162B49] hover:bg-[#E6ECF4] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0 text-[#8D6820]" />
                    <span className="max-w-[200px] truncate">{item.fileName}</span>
                    {item.fileSize ? (
                      <span className="text-[#64748B] tabular-nums">({formatFileSize(item.fileSize)})</span>
                    ) : null}
                  </a>
                ) : (
                  <span className="text-xs text-[#94A3B8]">Tanpa lampiran file</span>
                )}
                <span className="text-xs text-[#94A3B8] font-mono">Oleh {item.createdBy}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1829]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Edit Laporan' : 'Tambah Laporan'}
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E6EC] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#162B49]">
                  {editing ? 'Edit Laporan & Template' : 'Tambah Laporan / Upload Template'}
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Mendukung lampiran PDF, Word, Excel, CSV, TXT, atau gambar (maks. 10 MB).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F2F5F9] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Judul Laporan</label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Contoh: Laporan Kas Blok E Desember 2026"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49] focus:ring-2 focus:ring-[#162B49]/15"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Kategori</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ReportCategory)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#162B49]"
                  >
                    {CATEGORIES.filter((c) => c !== 'Semua').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Periode / Tanggal</label>
                  <input
                    type="text"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    placeholder="Contoh: Desember 2026"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Ringkasan / Catatan</label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Tuliskan ringkasan singkat laporan..."
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Upload File Template Laporan (Opsional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setSelectedFile(f);
                    if (f) setRemoveExistingFile(false);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#94A3B8] bg-[#F8FAFC] px-4 py-4 text-sm font-medium text-[#162B49] hover:border-[#162B49] hover:bg-[#F2F5F9] cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-[#8D6820]" />
                  <span>{selectedFile ? selectedFile.name : 'Pilih file dari perangkat / HP'}</span>
                </button>
                {editing?.fileName && !selectedFile && !removeExistingFile && (
                  <div className="mt-2 flex items-center justify-between text-xs text-[#526075]">
                    <span>File saat ini: {editing.fileName}</span>
                    <button
                      type="button"
                      onClick={() => setRemoveExistingFile(true)}
                      className="font-medium text-rose-700 hover:underline cursor-pointer"
                    >
                      Hapus lampiran
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#D4DCE6] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F2F5F9] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#162B49] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Publikasikan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        title="Hapus Laporan"
        message={`Hapus laporan "${deleteTarget?.title}" beserta lampirannya? Tindakan ini tidak dapat dibatalkan.`}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        open={deleteAllOpen}
        title="Hapus Seluruh Laporan"
        message={`Anda yakin ingin menghapus semua (${reports.length}) laporan dan seluruh file lampiran template?`}
        confirmLabel="Hapus Semua"
        loading={deleting}
        onConfirm={confirmDeleteAll}
        onCancel={() => setDeleteAllOpen(false)}
      />
    </div>
  );
};
