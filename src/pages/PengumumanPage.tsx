import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Download,
  FileText,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { api, downloadSampleAnnouncementTemplate, formatFileSize } from '../lib/api';
import type { Announcement, AnnouncementCategory } from '../types';

const CATEGORIES: ('Semua' | AnnouncementCategory)[] = [
  'Semua',
  'Penting',
  'Kerja Bakti',
  'Rapat',
  'Iuran',
  'Acara',
  'Umum',
];

interface PengumumanPageProps {
  title: string;
  announcements: Announcement[];
  isAdmin: boolean;
  onChange: () => Promise<void>;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export const PengumumanPage: React.FC<PengumumanPageProps> = ({
  title,
  announcements,
  isAdmin,
  onChange,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'Semua' | AnnouncementCategory>('Semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<AnnouncementCategory>('Umum');
  const [formDate, setFormDate] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formPinned, setFormPinned] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...announcements]
      .sort((a, b) => Number(b.isPinned) - Number(a.isPinned))
      .filter((a) => {
        if (category !== 'Semua' && a.category !== category) return false;
        if (!q) return true;
        return (
          a.title.toLowerCase().includes(q) ||
          a.content.toLowerCase().includes(q) ||
          a.dateLabel.toLowerCase().includes(q) ||
          (a.fileName || '').toLowerCase().includes(q)
        );
      });
  }, [announcements, search, category]);

  const openCreate = () => {
    setEditing(null);
    setFormTitle('');
    setFormCategory('Umum');
    setFormDate(
      new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    );
    setFormContent('');
    setFormPinned(false);
    setSelectedFile(null);
    setRemoveExistingFile(false);
    setModalOpen(true);
  };

  const openEdit = (item: Announcement) => {
    setEditing(item);
    setFormTitle(item.title);
    setFormCategory(item.category);
    setFormDate(item.dateLabel);
    setFormContent(item.content);
    setFormPinned(item.isPinned);
    setSelectedFile(null);
    setRemoveExistingFile(false);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      onToast('error', 'Judul pengumuman wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', formTitle.trim());
      fd.append('category', formCategory);
      fd.append('dateLabel', formDate.trim());
      fd.append('content', formContent.trim());
      fd.append('isPinned', String(formPinned));
      if (selectedFile) fd.append('file', selectedFile);
      if (removeExistingFile) fd.append('removeFile', 'true');

      if (editing) {
        await api.updateAnnouncement(editing.id, fd);
        onToast('success', 'Pengumuman berhasil diperbarui.');
      } else {
        await api.createAnnouncement(fd);
        onToast('success', 'Pengumuman berhasil dipublikasikan.');
      }
      setModalOpen(false);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan pengumuman.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteAnnouncement(deleteTarget.id);
      onToast('success', 'Pengumuman berhasil dihapus.');
      setDeleteTarget(null);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus pengumuman.');
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteAll = async () => {
    setDeleting(true);
    try {
      await api.deleteAllAnnouncements();
      onToast('success', 'Seluruh pengumuman telah dihapus.');
      setDeleteAllOpen(false);
      await onChange();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus seluruh pengumuman.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162B49]">{title}</h1>
          <p className="mt-1 text-sm text-[#526075]">
            Informasi resmi, undangan rapat, jadwal kerja bakti, dan template pengumuman Blok E.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadSampleAnnouncementTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-medium text-[#162B49] hover:bg-[#F2F5F9] cursor-pointer whitespace-nowrap"
          >
            <FileText className="h-4 w-4 text-[#8D6820]" />
            <span>Contoh Template Surat</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 rounded-lg bg-[#162B49] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A5F] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Buat / Upload Template</span>
              </button>
              {announcements.length > 0 && (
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

      {/* Filters */}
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
            placeholder="Cari pengumuman..."
            className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#162B49] focus:ring-2 focus:ring-[#162B49]/15"
          />
        </div>
      </div>

      {/* Feed */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E6EC] bg-white p-10 text-center">
          <Bell className="mx-auto h-10 w-10 text-[#94A3B8]" />
          <h3 className="mt-3 font-display text-base font-bold text-[#162B49]">
            Belum ada pengumuman yang sesuai
          </h3>
          <p className="mt-1 text-sm text-[#64748B]">
            {isAdmin
              ? 'Gunakan tombol "Buat / Upload Template" untuk menyampaikan pengumuman kepada warga.'
              : 'Pengumuman warga Blok E akan ditampilkan di halaman ini.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className={`rounded-2xl border bg-white p-5 sm:p-6 ${
                item.isPinned ? 'border-[#C99E48]' : 'border-[#E2E6EC]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                  {item.isPinned && (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#162B49]">
                      <Pin className="h-3.5 w-3.5 text-[#C99E48]" />
                      Disematkan
                    </span>
                  )}
                  {item.isPinned && <span aria-hidden="true">·</span>}
                  <span className="font-semibold text-[#8D6820]">{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{item.dateLabel}</span>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F2F5F9] hover:text-[#162B49] cursor-pointer"
                      aria-label={`Edit ${item.title}`}
                      title="Edit pengumuman"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                      aria-label={`Hapus ${item.title}`}
                      title="Hapus pengumuman"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              <h3 className="mt-2 font-display text-lg font-bold text-[#142033]">
                {item.title}
              </h3>
              {item.content && (
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#42526B]">
                  {item.content}
                </p>
              )}

              {item.fileUrl && item.fileName && (
                <div className="mt-4 border-t border-[#EEF1F5] pt-3.5">
                  <a
                    href={item.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#F2F5F9] px-3.5 py-2 text-xs font-medium text-[#162B49] hover:bg-[#E6ECF4] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0 text-[#8D6820]" />
                    <span>{item.fileName}</span>
                    {item.fileSize ? (
                      <span className="text-[#64748B] tabular-nums">({formatFileSize(item.fileSize)})</span>
                    ) : null}
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1829]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Edit Pengumuman' : 'Buat Pengumuman'}
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E6EC] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#162B49]">
                  {editing ? 'Edit Pengumuman' : 'Buat / Upload Template Pengumuman'}
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Anda dapat melampirkan surat edaran, poster gambar, atau file PDF/Word/TXT.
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
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Judul Pengumuman</label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Contoh: Undangan Rapat Koordinasi Blok E"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Kategori</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as AnnouncementCategory)}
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
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Tanggal / Jadwal</label>
                  <input
                    type="text"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    placeholder="Contoh: 25 Desember 2026"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">Isi Pengumuman</label>
                <textarea
                  rows={4}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Tuliskan isi pengumuman lengkap untuk seluruh warga..."
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2.5 text-sm outline-none focus:border-[#162B49]"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#334155]">
                <input
                  type="checkbox"
                  checked={formPinned}
                  onChange={(e) => setFormPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#162B49] focus:ring-[#162B49]"
                />
                <span>Sematkan pengumuman di urutan paling atas</span>
              </label>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Upload Template / Lampiran (Opsional)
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
                  <span>{selectedFile ? selectedFile.name : 'Pilih file pengumuman / gambar'}</span>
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
        title="Hapus Pengumuman"
        message={`Hapus pengumuman "${deleteTarget?.title}"?`}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        open={deleteAllOpen}
        title="Hapus Seluruh Pengumuman"
        message={`Anda yakin ingin menghapus semua (${announcements.length}) pengumuman yang ada?`}
        confirmLabel="Hapus Semua"
        loading={deleting}
        onConfirm={confirmDeleteAll}
        onCancel={() => setDeleteAllOpen(false)}
      />
    </div>
  );
};
