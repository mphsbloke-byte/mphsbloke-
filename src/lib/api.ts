import * as XLSX from 'xlsx';
import type {
  Announcement,
  AuthUser,
  OrgMember,
  OrgTier,
  PortalSettings,
  PortalState,
  ReportItem,
  Resident,
} from '../types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'PortalBlokE',
    ...(extra || {}),
  };
  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }
  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    const msg = (data && typeof data.error === 'string' && data.error) || `Permintaan gagal (${res.status}).`;
    throw new Error(msg);
  }
  return data as T;
}

export const api = {
  async fetchPortal(): Promise<PortalState & { residentCount: number; user: AuthUser | null }> {
    const res = await fetch('/api/portal', {
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse(res);
  },

  async login(payload: { blok?: string; noRumah?: string; username?: string; password: string }) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const data = await handleResponse<{ token: string; user: AuthUser }>(res);
    setAuthToken(data.token);
    return data;
  },

  async logout() {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(),
    });
    setAuthToken(null);
    return handleResponse<{ ok: boolean }>(res);
  },

  async changePassword(currentPassword: string, newPassword: string) {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    return handleResponse<{ ok: boolean; user: AuthUser }>(res);
  },

  async updateSettings(settings: Omit<PortalSettings, 'updatedAt' | 'bannerUrl'>) {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      credentials: 'include',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(settings),
    });
    return handleResponse<{ settings: PortalSettings }>(res);
  },

  // Reports
  async createReport(formData: FormData) {
    const res = await fetch('/api/reports', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(),
      body: formData,
    });
    return handleResponse<{ report: ReportItem }>(res);
  },

  async updateReport(id: string, formData: FormData) {
    const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: buildHeaders(),
      body: formData,
    });
    return handleResponse<{ report: ReportItem }>(res);
  },

  async deleteReport(id: string) {
    const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ ok: boolean }>(res);
  },

  async deleteAllReports() {
    const res = await fetch('/api/reports', {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ ok: boolean }>(res);
  },

  // Announcements
  async createAnnouncement(formData: FormData) {
    const res = await fetch('/api/announcements', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(),
      body: formData,
    });
    return handleResponse<{ announcement: Announcement }>(res);
  },

  async updateAnnouncement(id: string, formData: FormData) {
    const res = await fetch(`/api/announcements/${encodeURIComponent(id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: buildHeaders(),
      body: formData,
    });
    return handleResponse<{ announcement: Announcement }>(res);
  },

  async deleteAnnouncement(id: string) {
    const res = await fetch(`/api/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ ok: boolean }>(res);
  },

  async deleteAllAnnouncements() {
    const res = await fetch('/api/announcements', {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ ok: boolean }>(res);
  },

  // Residents
  async fetchResidents() {
    const res = await fetch('/api/residents', {
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ residents: Resident[] }>(res);
  },

  async createResident(payload: { nama: string; blok: string; noRumah: string }) {
    const res = await fetch('/api/residents', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return handleResponse<{ resident: Resident; residents: Resident[] }>(res);
  },

  async updateResident(id: string, payload: { nama: string; blok: string; noRumah: string }) {
    const res = await fetch(`/api/residents/${encodeURIComponent(id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return handleResponse<{ resident: Resident }>(res);
  },

  async deleteResident(id: string) {
    const res = await fetch(`/api/residents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ ok: boolean; residents: Resident[] }>(res);
  },

  async deleteAllResidents() {
    const res = await fetch('/api/residents', {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ ok: boolean; residents: Resident[] }>(res);
  },

  async importResidentsExcel(file: File, replaceAll: boolean) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('replaceAll', String(replaceAll));
    const res = await fetch('/api/residents/import', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(),
      body: fd,
    });
    return handleResponse<{ importedCount: number; residents: Resident[] }>(res);
  },

  // Org Structure
  async createOrgMember(payload: { position: string; name: string; blokNo: string; tier: OrgTier; sortOrder?: number }) {
    const res = await fetch('/api/org', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return handleResponse<{ member: OrgMember; orgMembers: OrgMember[] }>(res);
  },

  async updateOrgMember(
    id: string,
    payload: { position: string; name: string; blokNo: string; tier: OrgTier; sortOrder?: number }
  ) {
    const res = await fetch(`/api/org/${encodeURIComponent(id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return handleResponse<{ member: OrgMember; orgMembers: OrgMember[] }>(res);
  },

  async deleteOrgMember(id: string) {
    const res = await fetch(`/api/org/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ ok: boolean; orgMembers: OrgMember[] }>(res);
  },

  async deleteAllOrgMembers() {
    const res = await fetch('/api/org', {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ ok: boolean; orgMembers: OrgMember[] }>(res);
  },

  // Users (Admin only)
  async fetchUsers() {
    const res = await fetch('/api/users', {
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ users: AuthUser[] }>(res);
  },

  async createUser(payload: { blok: string; noRumah: string; nama: string; password: string; role: 'admin' | 'warga' }) {
    const res = await fetch('/api/users', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return handleResponse<{ user: AuthUser }>(res);
  },

  async updateUser(
    id: string,
    payload: { blok: string; noRumah: string; nama: string; role: 'admin' | 'warga'; newPassword?: string }
  ) {
    const res = await fetch(`/api/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return handleResponse<{ user: AuthUser }>(res);
  },

  async deleteUser(id: string) {
    const res = await fetch(`/api/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ ok: boolean }>(res);
  },

  async deleteAllUsers() {
    const res = await fetch('/api/users', {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(),
    });
    return handleResponse<{ ok: boolean; users: AuthUser[] }>(res);
  },

  async importUsersExcel(file: File, overwrite: boolean) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('overwrite', String(overwrite));
    const res = await fetch('/api/users/import', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(),
      body: fd,
    });
    return handleResponse<{ createdCount: number; updatedCount: number; users: AuthUser[] }>(res);
  },
};

// Excel template download helpers (client-side)
export function downloadResidentExcelTemplate() {
  const rows = [
    { 'No.': 1, Nama: 'Bpk. Budi Santoso', Blok: 'E1', 'No. Rumah': '01' },
    { 'No.': 2, Nama: 'Ibu Siti Rahmawati', Blok: 'E2', 'No. Rumah': '05' },
    { 'No.': 3, Nama: 'Bpk. Andi Wijaya', Blok: 'E6', 'No. Rumah': '12' },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 6 }, { wch: 28 }, { wch: 10 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Warga');
  XLSX.writeFile(wb, 'Template_Data_Warga_Blok_E_MPHS.xlsx');
}

export function exportResidentsToExcel(residents: Resident[]) {
  const rows = residents.map((r) => ({
    'No.': r.no,
    Nama: r.nama,
    Blok: r.blok,
    'No. Rumah': r.noRumah,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 6 }, { wch: 30 }, { wch: 10 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Daftar Warga');
  XLSX.writeFile(wb, 'Daftar_Warga_Blok_E_MPHS.xlsx');
}

export function downloadUserLoginExcelTemplate() {
  const rows = [
    { Blok: 'E1', 'No. Rumah': '01', Nama: 'Bpk. Budi Santoso', Password: 'wargaPassword1', Role: 'warga' },
    { Blok: 'E2', 'No. Rumah': '05', Nama: 'Ibu Siti Rahmawati', Password: 'wargaPassword2', Role: 'warga' },
    { Blok: 'E6', 'No. Rumah': '10', Nama: 'Pengurus Blok E', Password: 'pengurusPassword', Role: 'admin' },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 10 }, { wch: 14 }, { wch: 28 }, { wch: 20 }, { wch: 10 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'User Login');
  XLSX.writeFile(wb, 'Template_User_Login_Blok_E_MPHS.xlsx');
}

export function downloadSampleReportTemplate() {
  const rows = [
    { No: 1, Tanggal: '2026-12-01', Uraian: 'Saldo Awal Kas Blok E', Pemasukan: 2500000, Pengeluaran: 0, Keterangan: 'Saldo bulan sebelumnya' },
    { No: 2, Tanggal: '2026-12-05', Uraian: 'Iuran Warga (Contoh)', Pemasukan: 1000000, Pengeluaran: 0, Keterangan: '20 rumah x Rp 50.000' },
    { No: 3, Tanggal: '2026-12-10', Uraian: 'Kebersihan & Perawatan Taman', Pemasukan: 0, Pengeluaran: 450000, Keterangan: 'Operasional bulanan' },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 5 }, { wch: 14 }, { wch: 30 }, { wch: 14 }, { wch: 14 }, { wch: 26 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Laporan');
  XLSX.writeFile(wb, 'Template_Laporan_Warga_Blok_E_MPHS.xlsx');
}

export function downloadSampleAnnouncementTemplate() {
  const text = [
    'PENGUMUMAN WARGA BLOK E',
    'PERUMAHAN MUTIARA PURI HARMONI SEPATAN',
    '==========================================',
    '',
    'Nomor   : 001/PENG/BLOK-E/XII/2026',
    'Perihal : [Isi Perihal Pengumuman]',
    'Tanggal : [Isi Tanggal]',
    '',
    'Kepada Yth. Seluruh Warga Blok E MPHS',
    'Di Tempat',
    '',
    'Assalamu\'alaikum Warahmatullahi Wabarakatuh / Salam Sejahtera,',
    '',
    '[Tuliskan isi pengumuman kegiatan, jadwal kerja bakti, rapat warga, atau informasi lingkungan di sini.]',
    '',
    'Demikian pengumuman ini disampaikan. Atas perhatian dan kerja sama Bapak/Ibu kami ucapkan terima kasih.',
    '',
    'Hormat kami,',
    'Pengurus Blok E MPHS',
  ].join('\n');
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Template_Pengumuman_Blok_E_MPHS.txt';
  a.click();
  URL.revokeObjectURL(url);
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
