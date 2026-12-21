import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { z } from 'zod';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const STORE_PATH = path.resolve(DATA_DIR, 'portal_store.json');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Session signing key (never hardcoded, ephemeral random fallback if unset)
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_COOKIE_NAME = 'mphs_blok_e_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

interface StoredUser {
  id: string;
  username: string;
  blok: string;
  noRumah: string;
  nama: string;
  role: 'admin' | 'warga';
  passwordHash: string;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
}

interface StoredSettings {
  brandName: string;
  estateName: string;
  tagline: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  welcomeMessage: string;
  orgChartTitle: string;
  orgChartSubtitle: string;
  contactInfo: string;
  footerText: string;
  bannerUrl: string;
  navLabels: {
    beranda: string;
    laporan: string;
    pengumuman: string;
    warga: string;
    pengaturan: string;
  };
  updatedAt: string;
}

interface StoredReport {
  id: string;
  title: string;
  category: 'Keuangan' | 'Kegiatan' | 'Keamanan' | 'Kebersihan' | 'Infrastruktur' | 'Lainnya';
  description: string;
  reportDate: string;
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  storedFile?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredAnnouncement {
  id: string;
  title: string;
  category: 'Umum' | 'Kerja Bakti' | 'Rapat' | 'Iuran' | 'Penting' | 'Acara';
  content: string;
  dateLabel: string;
  isPinned: boolean;
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  storedFile?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredResident {
  id: string;
  no: number;
  nama: string;
  blok: string;
  noRumah: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredOrgMember {
  id: string;
  position: string;
  name: string;
  blokNo: string;
  tier: 'penasehat' | 'pimpinan' | 'inti' | 'seksi';
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

interface StoreData {
  settings: StoredSettings;
  users: StoredUser[];
  reports: StoredReport[];
  announcements: StoredAnnouncement[];
  residents: StoredResident[];
  orgMembers: StoredOrgMember[];
}

// Password hashing helpers (scrypt + per-user random salt)
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function normalizeBlok(blok: string): string {
  return blok.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

function normalizeNoRumah(noRumah: string): string {
  return noRumah.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

function makeUsername(blok: string, noRumah: string): string {
  const b = normalizeBlok(blok).toLowerCase();
  const n = normalizeNoRumah(noRumah).toLowerCase();
  return `${b}no${n}`;
}

function parseUsernameFallback(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function sanitizeUser(u: StoredUser) {
  return {
    id: u.id,
    username: u.username,
    blok: u.blok,
    noRumah: u.noRumah,
    nama: u.nama,
    role: u.role,
    mustChangePassword: u.mustChangePassword,
    createdAt: u.createdAt,
  };
}

function safeFileUrl(storedFile?: string): string | undefined {
  if (!storedFile) return undefined;
  return `/api/files/${encodeURIComponent(path.basename(storedFile))}`;
}

function removeUploadedFile(storedFile?: string) {
  if (!storedFile) return;
  const base = path.basename(storedFile);
  const resolved = path.resolve(UPLOAD_DIR, base);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) return;
  if (fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // ignore unlink error
    }
  }
}

function createInitialStore(): StoreData {
  const now = new Date().toISOString();
  const initialAdminPwd = process.env.ADMIN_DEFAULT_PASSWORD || '123456';

  return {
    settings: {
      brandName: 'Blok E MPHS',
      estateName: 'Perumahan Mutiara Puri Harmoni Sepatan',
      tagline: 'Guyub, Rukun & Harmonis',
      welcomeTitle: 'Selamat Datang di Portal Warga Blok E',
      welcomeSubtitle: 'Mutiara Puri Harmoni Sepatan · Guyub, Rukun & Harmonis',
      welcomeMessage:
        'Assalamu’alaikum Warahmatullahi Wabarakatuh & Salam Sejahtera untuk seluruh Bapak, Ibu, dan keluarga besar warga Perumahan Mutiara Puri Harmoni Sepatan Blok E. Website ini hadir sebagai pusat informasi bersama yang gratis, transparan, dan mudah diakses dari ponsel untuk mempererat silaturahmi, keterbukaan laporan kegiatan, pengumuman lingkungan, serta data kepengurusan Blok E.',
      orgChartTitle: 'Struktur Kepengurusan Blok E MPHS',
      orgChartSubtitle: 'Susunan pengurus aktif warga Perumahan Mutiara Puri Harmoni Sepatan Blok E',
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
      updatedAt: now,
    },
    users: [
      {
        id: 'usr_admin_e6no22',
        username: 'e6no22',
        blok: 'E6',
        noRumah: '22',
        nama: 'Pengelola Utama Blok E',
        role: 'admin',
        passwordHash: hashPassword(initialAdminPwd),
        mustChangePassword: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    orgMembers: [
      { id: 'org_1', position: 'Penasehat 1', name: 'Bpk. H. Ahmad Fauzi', blokNo: 'E1 No. 01', tier: 'penasehat', sortOrder: 1, createdAt: now, updatedAt: now },
      { id: 'org_2', position: 'Penasehat 2', name: 'Bpk. Bambang Sutrisno', blokNo: 'E2 No. 05', tier: 'penasehat', sortOrder: 2, createdAt: now, updatedAt: now },
      { id: 'org_3', position: 'Ketua Koordinator', name: 'Bpk. Rahmat Hidayat', blokNo: 'E6 No. 22', tier: 'pimpinan', sortOrder: 3, createdAt: now, updatedAt: now },
      { id: 'org_4', position: 'Bendahara 1', name: 'Ibu Sri Wahyuni', blokNo: 'E3 No. 12', tier: 'inti', sortOrder: 4, createdAt: now, updatedAt: now },
      { id: 'org_5', position: 'Bendahara 2', name: 'Ibu Dewi Lestari', blokNo: 'E4 No. 08', tier: 'inti', sortOrder: 5, createdAt: now, updatedAt: now },
      { id: 'org_6', position: 'Sekretaris', name: 'Bpk. Dedi Kurniawan', blokNo: 'E5 No. 14', tier: 'inti', sortOrder: 6, createdAt: now, updatedAt: now },
      { id: 'org_7', position: 'Seksi Perlengkapan', name: 'Bpk. Agus Santoso', blokNo: 'E7 No. 04', tier: 'seksi', sortOrder: 7, createdAt: now, updatedAt: now },
      { id: 'org_8', position: 'Seksi Humas', name: 'Bpk. Hendra Wijaya', blokNo: 'E2 No. 19', tier: 'seksi', sortOrder: 8, createdAt: now, updatedAt: now },
      { id: 'org_9', position: 'Seksi Digitalisasi', name: 'Bpk. Rizky Pratama', blokNo: 'E6 No. 22', tier: 'seksi', sortOrder: 9, createdAt: now, updatedAt: now },
      { id: 'org_10', position: 'Seksi Dokumentasi', name: 'Ibu Nadia Puspita', blokNo: 'E8 No. 10', tier: 'seksi', sortOrder: 10, createdAt: now, updatedAt: now },
    ],
    residents: [
      { id: 'res_1', no: 1, nama: 'Bpk. H. Ahmad Fauzi', blok: 'E1', noRumah: '01', createdAt: now, updatedAt: now },
      { id: 'res_2', no: 2, nama: 'Bpk. Bambang Sutrisno', blok: 'E2', noRumah: '05', createdAt: now, updatedAt: now },
      { id: 'res_3', no: 3, nama: 'Bpk. Hendra Wijaya', blok: 'E2', noRumah: '19', createdAt: now, updatedAt: now },
      { id: 'res_4', no: 4, nama: 'Ibu Sri Wahyuni', blok: 'E3', noRumah: '12', createdAt: now, updatedAt: now },
      { id: 'res_5', no: 5, nama: 'Ibu Dewi Lestari', blok: 'E4', noRumah: '08', createdAt: now, updatedAt: now },
      { id: 'res_6', no: 6, nama: 'Bpk. Dedi Kurniawan', blok: 'E5', noRumah: '14', createdAt: now, updatedAt: now },
      { id: 'res_7', no: 7, nama: 'Pengelola Utama Blok E', blok: 'E6', noRumah: '22', createdAt: now, updatedAt: now },
      { id: 'res_8', no: 8, nama: 'Bpk. Agus Santoso', blok: 'E7', noRumah: '04', createdAt: now, updatedAt: now },
      { id: 'res_9', no: 9, nama: 'Ibu Nadia Puspita', blok: 'E8', noRumah: '10', createdAt: now, updatedAt: now },
    ],
    reports: [
      {
        id: 'rep_1',
        title: 'Laporan Kas & Iuran Warga Blok E — Contoh Format',
        category: 'Keuangan',
        description:
          'Rekapitulasi awal pemasukan dan pengeluaran kas lingkungan Blok E. Admin dapat mengedit, menghapus, atau mengunggah file template laporan (PDF, Excel, Word, gambar) langsung dari menu Laporan maupun Pengaturan.',
        reportDate: 'Desember 2026',
        createdBy: 'e6no22',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'rep_2',
        title: 'Laporan Kegiatan Kerja Bakti & Kebersihan Saluran',
        category: 'Kebersihan',
        description:
          'Dokumentasi singkat kegiatan gotong royong pembersihan selokan utama dan perapihan taman pintu masuk kawasan Blok E.',
        reportDate: 'November 2026',
        createdBy: 'e6no22',
        createdAt: now,
        updatedAt: now,
      },
    ],
    announcements: [
      {
        id: 'ann_1',
        title: 'Pengaktifan Portal Warga Blok E MPHS',
        category: 'Penting',
        content:
          'Seluruh warga Blok E Mutiara Puri Harmoni Sepatan kini dapat mengakses informasi pengumuman, laporan kegiatan, struktur kepengurusan, serta daftar warga melalui website ini dan memasangnya langsung di layar utama HP.',
        dateLabel: '20 Desember 2026',
        isPinned: true,
        createdBy: 'e6no22',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'ann_2',
        title: 'Jadwal Kerja Bakti Bulanan Lingkungan Blok E',
        category: 'Kerja Bakti',
        content:
          'Mengajak seluruh warga untuk bersama-sama menjaga kebersihan jalan dan saluran air setiap akhir pekan pertama bulan berjalan mulai pukul 07.00 WIB. Titik kumpul di area pos depan Blok E.',
        dateLabel: 'Akhir Pekan Pertama',
        isPinned: false,
        createdBy: 'e6no22',
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

let store: StoreData;

function loadStore(): StoreData {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8')) as StoreData;
      // Ensure admin account exists
      if (!parsed.users || parsed.users.length === 0) {
        const init = createInitialStore();
        parsed.users = init.users;
      }
      // If ADMIN_DEFAULT_PASSWORD env is explicitly set and admin hasn't changed default password, refresh hash
      const envAdminPwd = process.env.ADMIN_DEFAULT_PASSWORD;
      const admin = parsed.users.find((u) => u.username === 'e6no22');
      if (envAdminPwd && admin && admin.mustChangePassword) {
        admin.passwordHash = hashPassword(envAdminPwd);
      }
      return parsed;
    }
  } catch (err) {
    console.error('Failed to load store, recreating initial store:', err);
  }
  const initial = createInitialStore();
  saveStore(initial);
  return initial;
}

function saveStore(data: StoreData = store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

store = loadStore();

// Signed token helpers
interface TokenPayload {
  sub: string;
  role: 'admin' | 'warga';
  exp: number;
}

function signToken(user: StoredUser): string {
  const payload: TokenPayload = {
    sub: user.id,
    role: user.role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!payload.sub || !payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(header?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

function getAuthUserFromRequest(req: Request): { user: StoredUser; usedCookie: boolean } | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const payload = verifyToken(token);
    if (payload) {
      const user = store.users.find((u) => u.id === payload.sub);
      if (user) return { user, usedCookie: false };
    }
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const payload = verifyToken(cookieToken);
    if (payload) {
      const user = store.users.find((u) => u.id === payload.sub);
      if (user) return { user, usedCookie: true };
    }
  }
  return null;
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

interface AuthedRequest extends Request {
  currentUser?: StoredUser;
}

function checkCsrfOnCookieMutation(req: Request, res: Response, usedCookie: boolean): boolean {
  if (!usedCookie) return true;
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'PortalBlokE') return true;
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'Permintaan tidak valid (verifikasi asal gagal).' });
  return false;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const found = getAuthUserFromRequest(req);
  if (!found) {
    res.status(401).json({ error: 'Silakan masuk terlebih dahulu menggunakan blok dan nomor rumah Anda.' });
    return;
  }
  if (!checkCsrfOnCookieMutation(req, res, found.usedCookie)) return;
  req.currentUser = found.user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.currentUser || req.currentUser.role !== 'admin') {
    res.status(403).json({ error: 'Akses ini hanya tersedia untuk Admin / Pengelola.' });
    return;
  }
  next();
}

// Multer configuration for template files (PDF, Office, TXT, CSV, Images)
const ALLOWED_TEMPLATE_EXTS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

const uploadTemplate = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_TEMPLATE_EXTS.has(ext) ? ext : '.bin';
      cb(null, `tpl_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${safeExt}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_TEMPLATE_EXTS.has(ext)) {
      cb(new Error('Format file tidak didukung. Gunakan PDF, DOC/DOCX, XLS/XLSX, CSV, TXT, PNG, atau JPG.'));
      return;
    }
    cb(null, true);
  },
});

const uploadExcelMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!['.xlsx', '.xls', '.csv'].includes(ext)) {
      cb(new Error('Unggah file Excel (.xlsx, .xls) atau CSV (.csv).'));
      return;
    }
    cb(null, true);
  },
});

// Validation schemas
const loginSchema = z.object({
  blok: z.string().max(20).optional(),
  noRumah: z.string().max(20).optional(),
  username: z.string().max(40).optional(),
  password: z.string().min(1).max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(6, 'Password baru minimal 6 karakter.').max(128),
});

const settingsSchema = z.object({
  brandName: z.string().min(1).max(60),
  estateName: z.string().min(1).max(120),
  tagline: z.string().max(160),
  welcomeTitle: z.string().min(1).max(120),
  welcomeSubtitle: z.string().max(180),
  welcomeMessage: z.string().max(2000),
  orgChartTitle: z.string().max(120),
  orgChartSubtitle: z.string().max(200),
  contactInfo: z.string().max(300),
  footerText: z.string().max(200),
  navLabels: z.object({
    beranda: z.string().min(1).max(30),
    laporan: z.string().min(1).max(30),
    pengumuman: z.string().min(1).max(30),
    warga: z.string().min(1).max(30),
    pengaturan: z.string().min(1).max(30),
  }),
});

const reportCategoryEnum = z.enum([
  'Keuangan',
  'Kegiatan',
  'Keamanan',
  'Kebersihan',
  'Infrastruktur',
  'Lainnya',
]);

const announcementCategoryEnum = z.enum([
  'Umum',
  'Kerja Bakti',
  'Rapat',
  'Iuran',
  'Penting',
  'Acara',
]);

const orgTierEnum = z.enum(['penasehat', 'pimpinan', 'inti', 'seksi']);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---- Helper to extract spreadsheet rows cleanly ----
function getColumnValue(row: Record<string, unknown>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const exact = keys.find((k) => k.trim().toLowerCase() === cand.toLowerCase());
    if (exact && row[exact] !== undefined && row[exact] !== null) {
      return String(row[exact]).trim();
    }
  }
  for (const cand of candidates) {
    const partial = keys.find((k) => k.trim().toLowerCase().includes(cand.toLowerCase()));
    if (partial && row[partial] !== undefined && row[partial] !== null) {
      return String(row[partial]).trim();
    }
  }
  return '';
}

function serializeReports() {
  return store.reports.map((r) => ({
    id: r.id,
    title: r.title,
    category: r.category,
    description: r.description,
    reportDate: r.reportDate,
    fileName: r.fileName,
    fileSize: r.fileSize,
    fileType: r.fileType,
    fileUrl: safeFileUrl(r.storedFile),
    createdBy: r.createdBy,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

function serializeAnnouncements() {
  return store.announcements.map((a) => ({
    id: a.id,
    title: a.title,
    category: a.category,
    content: a.content,
    dateLabel: a.dateLabel,
    isPinned: a.isPinned,
    fileName: a.fileName,
    fileSize: a.fileSize,
    fileType: a.fileType,
    fileUrl: safeFileUrl(a.storedFile),
    createdBy: a.createdBy,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  }));
}

// ---- AUTH ROUTES ----
app.post('/api/auth/login', (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Masukkan blok rumah, nomor rumah, dan password.' });
    return;
  }

  const { blok, noRumah, username, password } = parsed.data;
  const candidate =
    blok && noRumah
      ? makeUsername(blok, noRumah)
      : username
      ? parseUsernameFallback(username)
      : '';

  if (!candidate) {
    res.status(400).json({ error: 'Blok rumah dan nomor rumah wajib diisi.' });
    return;
  }

  const user = store.users.find(
    (u) =>
      u.username.toLowerCase() === candidate ||
      (blok && noRumah && normalizeBlok(u.blok) === normalizeBlok(blok) && normalizeNoRumah(u.noRumah) === normalizeNoRumah(noRumah))
  );

  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Kombinasi blok rumah, nomor rumah, atau password tidak cocok.' });
    return;
  }

  const token = signToken(user);
  setSessionCookie(req, res, token);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req: Request, res: Response) => {
  const found = getAuthUserFromRequest(req);
  if (!found) {
    res.json({ user: null });
    return;
  }
  res.json({ user: sanitizeUser(found.user) });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res: Response) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Input password tidak valid.' });
    return;
  }
  const user = req.currentUser!;
  if (!verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
    res.status(400).json({ error: 'Password saat ini tidak sesuai.' });
    return;
  }
  if (parsed.data.newPassword === parsed.data.currentPassword) {
    res.status(400).json({ error: 'Password baru harus berbeda dari password saat ini.' });
    return;
  }
  user.passwordHash = hashPassword(parsed.data.newPassword);
  user.mustChangePassword = false;
  user.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ ok: true, user: sanitizeUser(user) });
});

// ---- PUBLIC PORTAL DATA (no PII residents list exposed to unauthenticated callers) ----
app.get('/api/portal', (req: Request, res: Response) => {
  const found = getAuthUserFromRequest(req);
  const residents = found ? store.residents : [];
  res.json({
    settings: store.settings,
    reports: serializeReports(),
    announcements: serializeAnnouncements(),
    orgMembers: [...store.orgMembers].sort((a, b) => a.sortOrder - b.sortOrder),
    residents,
    residentCount: store.residents.length,
    user: found ? sanitizeUser(found.user) : null,
  });
});

// ---- FILE DOWNLOAD (confined strictly inside UPLOAD_DIR) ----
app.get('/api/files/:filename', (req: Request, res: Response) => {
  const base = path.basename(String(req.params.filename || ''));
  if (!base || !/^[a-zA-Z0-9._-]+$/.test(base)) {
    res.status(400).json({ error: 'Nama file tidak valid.' });
    return;
  }
  const resolved = path.resolve(UPLOAD_DIR, base);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File tidak ditemukan.' });
    return;
  }
  const ext = path.extname(base).toLowerCase();
  const inlineImages = new Set(['.png', '.jpg', '.jpeg', '.webp']);
  const rep = store.reports.find((r) => r.storedFile === base);
  const ann = store.announcements.find((a) => a.storedFile === base);
  const displayName = (rep?.fileName || ann?.fileName || base).replace(/[\r\n"]/g, '_');

  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (inlineImages.has(ext)) {
    res.setHeader('Content-Disposition', `inline; filename="${displayName}"`);
  } else {
    res.setHeader('Content-Disposition', `attachment; filename="${displayName}"`);
  }
  res.sendFile(resolved);
});

// ---- SETTINGS (Admin) ----
app.put('/api/settings', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Periksa kembali isian pengaturan teks website.' });
    return;
  }
  store.settings = {
    ...store.settings,
    ...parsed.data,
    updatedAt: new Date().toISOString(),
  };
  saveStore();
  res.json({ settings: store.settings });
});

// ---- REPORTS CRUD ----
app.post('/api/reports', requireAuth, requireAdmin, uploadTemplate.single('file'), (req: AuthedRequest, res: Response) => {
  const title = String(req.body.title || '').trim();
  const categoryResult = reportCategoryEnum.safeParse(String(req.body.category || 'Lainnya'));
  const description = String(req.body.description || '').trim();
  const reportDate = String(req.body.reportDate || '').trim() || new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  if (!title || title.length > 160) {
    if (req.file) removeUploadedFile(req.file.filename);
    res.status(400).json({ error: 'Judul laporan wajib diisi (maks. 160 karakter).' });
    return;
  }
  const now = new Date().toISOString();
  const item: StoredReport = {
    id: makeId('rep'),
    title,
    category: categoryResult.success ? categoryResult.data : 'Lainnya',
    description: description.slice(0, 2000),
    reportDate: reportDate.slice(0, 40),
    createdBy: req.currentUser!.username,
    createdAt: now,
    updatedAt: now,
  };
  if (req.file) {
    item.fileName = req.file.originalname.slice(0, 200);
    item.fileSize = req.file.size;
    item.fileType = req.file.mimetype.slice(0, 100);
    item.storedFile = req.file.filename;
  }
  store.reports.unshift(item);
  saveStore();
  res.status(201).json({ report: serializeReports()[0] });
});

app.put('/api/reports/:id', requireAuth, requireAdmin, uploadTemplate.single('file'), (req: AuthedRequest, res: Response) => {
  const item = store.reports.find((r) => r.id === req.params.id);
  if (!item) {
    if (req.file) removeUploadedFile(req.file.filename);
    res.status(404).json({ error: 'Laporan tidak ditemukan.' });
    return;
  }
  const title = String(req.body.title ?? item.title).trim();
  if (!title || title.length > 160) {
    if (req.file) removeUploadedFile(req.file.filename);
    res.status(400).json({ error: 'Judul laporan wajib diisi.' });
    return;
  }
  const categoryResult = reportCategoryEnum.safeParse(String(req.body.category ?? item.category));
  item.title = title;
  item.category = categoryResult.success ? categoryResult.data : item.category;
  item.description = String(req.body.description ?? item.description).trim().slice(0, 2000);
  item.reportDate = String(req.body.reportDate ?? item.reportDate).trim().slice(0, 40) || item.reportDate;
  if (req.file) {
    removeUploadedFile(item.storedFile);
    item.fileName = req.file.originalname.slice(0, 200);
    item.fileSize = req.file.size;
    item.fileType = req.file.mimetype.slice(0, 100);
    item.storedFile = req.file.filename;
  } else if (req.body.removeFile === 'true') {
    removeUploadedFile(item.storedFile);
    delete item.fileName;
    delete item.fileSize;
    delete item.fileType;
    delete item.storedFile;
  }
  item.updatedAt = new Date().toISOString();
  saveStore();
  res.json({
    report: {
      ...item,
      storedFile: undefined,
      fileUrl: safeFileUrl(item.storedFile),
    },
  });
});

app.delete('/api/reports/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const idx = store.reports.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Laporan tidak ditemukan.' });
    return;
  }
  const [removed] = store.reports.splice(idx, 1);
  removeUploadedFile(removed?.storedFile);
  saveStore();
  res.json({ ok: true });
});

app.delete('/api/reports', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  for (const r of store.reports) removeUploadedFile(r.storedFile);
  store.reports = [];
  saveStore();
  res.json({ ok: true });
});

// ---- ANNOUNCEMENTS CRUD ----
app.post('/api/announcements', requireAuth, requireAdmin, uploadTemplate.single('file'), (req: AuthedRequest, res: Response) => {
  const title = String(req.body.title || '').trim();
  const categoryResult = announcementCategoryEnum.safeParse(String(req.body.category || 'Umum'));
  const content = String(req.body.content || '').trim();
  const dateLabel = String(req.body.dateLabel || '').trim() || new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const isPinned = req.body.isPinned === 'true' || req.body.isPinned === true;

  if (!title || title.length > 160) {
    if (req.file) removeUploadedFile(req.file.filename);
    res.status(400).json({ error: 'Judul pengumuman wajib diisi (maks. 160 karakter).' });
    return;
  }
  const now = new Date().toISOString();
  const item: StoredAnnouncement = {
    id: makeId('ann'),
    title,
    category: categoryResult.success ? categoryResult.data : 'Umum',
    content: content.slice(0, 3000),
    dateLabel: dateLabel.slice(0, 40),
    isPinned,
    createdBy: req.currentUser!.username,
    createdAt: now,
    updatedAt: now,
  };
  if (req.file) {
    item.fileName = req.file.originalname.slice(0, 200);
    item.fileSize = req.file.size;
    item.fileType = req.file.mimetype.slice(0, 100);
    item.storedFile = req.file.filename;
  }
  store.announcements.unshift(item);
  saveStore();
  res.status(201).json({ announcement: serializeAnnouncements()[0] });
});

app.put('/api/announcements/:id', requireAuth, requireAdmin, uploadTemplate.single('file'), (req: AuthedRequest, res: Response) => {
  const item = store.announcements.find((a) => a.id === req.params.id);
  if (!item) {
    if (req.file) removeUploadedFile(req.file.filename);
    res.status(404).json({ error: 'Pengumuman tidak ditemukan.' });
    return;
  }
  const title = String(req.body.title ?? item.title).trim();
  if (!title || title.length > 160) {
    if (req.file) removeUploadedFile(req.file.filename);
    res.status(400).json({ error: 'Judul pengumuman wajib diisi.' });
    return;
  }
  const categoryResult = announcementCategoryEnum.safeParse(String(req.body.category ?? item.category));
  item.title = title;
  item.category = categoryResult.success ? categoryResult.data : item.category;
  item.content = String(req.body.content ?? item.content).trim().slice(0, 3000);
  item.dateLabel = String(req.body.dateLabel ?? item.dateLabel).trim().slice(0, 40) || item.dateLabel;
  if (req.body.isPinned !== undefined) {
    item.isPinned = req.body.isPinned === 'true' || req.body.isPinned === true;
  }
  if (req.file) {
    removeUploadedFile(item.storedFile);
    item.fileName = req.file.originalname.slice(0, 200);
    item.fileSize = req.file.size;
    item.fileType = req.file.mimetype.slice(0, 100);
    item.storedFile = req.file.filename;
  } else if (req.body.removeFile === 'true') {
    removeUploadedFile(item.storedFile);
    delete item.fileName;
    delete item.fileSize;
    delete item.fileType;
    delete item.storedFile;
  }
  item.updatedAt = new Date().toISOString();
  saveStore();
  res.json({
    announcement: {
      ...item,
      storedFile: undefined,
      fileUrl: safeFileUrl(item.storedFile),
    },
  });
});

app.delete('/api/announcements/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const idx = store.announcements.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Pengumuman tidak ditemukan.' });
    return;
  }
  const [removed] = store.announcements.splice(idx, 1);
  removeUploadedFile(removed?.storedFile);
  saveStore();
  res.json({ ok: true });
});

app.delete('/api/announcements', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  for (const a of store.announcements) removeUploadedFile(a.storedFile);
  store.announcements = [];
  saveStore();
  res.json({ ok: true });
});

// ---- RESIDENTS CRUD & EXCEL IMPORT ----
function renumberResidents() {
  store.residents.forEach((r, idx) => {
    r.no = idx + 1;
  });
}

app.get('/api/residents', requireAuth, (_req: AuthedRequest, res: Response) => {
  res.json({ residents: store.residents });
});

app.post('/api/residents', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const nama = String(req.body.nama || '').trim().slice(0, 120);
  const blok = normalizeBlok(String(req.body.blok || ''));
  const noRumah = normalizeNoRumah(String(req.body.noRumah || ''));
  if (!nama || !blok || !noRumah) {
    res.status(400).json({ error: 'Nama, blok, dan nomor rumah wajib diisi.' });
    return;
  }
  const now = new Date().toISOString();
  const item: StoredResident = {
    id: makeId('res'),
    no: store.residents.length + 1,
    nama,
    blok,
    noRumah,
    createdAt: now,
    updatedAt: now,
  };
  store.residents.push(item);
  renumberResidents();
  saveStore();
  res.status(201).json({ resident: item, residents: store.residents });
});

app.put('/api/residents/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const item = store.residents.find((r) => r.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Data warga tidak ditemukan.' });
    return;
  }
  const nama = String(req.body.nama ?? item.nama).trim().slice(0, 120);
  const blok = normalizeBlok(String(req.body.blok ?? item.blok));
  const noRumah = normalizeNoRumah(String(req.body.noRumah ?? item.noRumah));
  if (!nama || !blok || !noRumah) {
    res.status(400).json({ error: 'Nama, blok, dan nomor rumah wajib diisi.' });
    return;
  }
  item.nama = nama;
  item.blok = blok;
  item.noRumah = noRumah;
  item.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ resident: item });
});

app.delete('/api/residents/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const idx = store.residents.findIndex((r) => r.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Data warga tidak ditemukan.' });
    return;
  }
  store.residents.splice(idx, 1);
  renumberResidents();
  saveStore();
  res.json({ ok: true, residents: store.residents });
});

app.delete('/api/residents', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  store.residents = [];
  saveStore();
  res.json({ ok: true, residents: [] });
});

app.post('/api/residents/import', requireAuth, requireAdmin, uploadExcelMemory.single('file'), (req: AuthedRequest, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: 'Pilih file Excel (.xlsx/.xls) atau CSV untuk diunggah.' });
    return;
  }
  const replaceAll = req.body.replaceAll === 'true';
  try {
    const wb = XLSX.read(req.file.buffer, {
      type: 'buffer',
      sheetRows: 2000,
      cellHTML: false,
      cellStyles: false,
      cellFormula: false,
    });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      res.status(400).json({ error: 'File Excel kosong.' });
      return;
    }
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheetName], { defval: '' });
    const now = new Date().toISOString();
    const imported: StoredResident[] = [];

    for (const row of rows) {
      const nama = getColumnValue(row, ['nama', 'nama lengkap', 'nama warga', 'name']);
      const blok = normalizeBlok(getColumnValue(row, ['blok', 'blok rumah', 'block']));
      const noRumah = normalizeNoRumah(getColumnValue(row, ['no. rumah', 'no rumah', 'nomor rumah', 'no_rumah', 'house', 'rumah', 'no']));
      if (!nama || !blok || !noRumah) continue;
      imported.push({
        id: makeId('res'),
        no: 0,
        nama: nama.slice(0, 120),
        blok,
        noRumah,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (imported.length === 0) {
      res.status(400).json({
        error: 'Tidak ada baris valid yang ditemukan. Pastikan kolom Excel memuat: No., Nama, Blok, No. Rumah.',
      });
      return;
    }

    if (replaceAll) {
      store.residents = imported;
    } else {
      store.residents.push(...imported);
    }
    renumberResidents();
    saveStore();
    res.json({ importedCount: imported.length, residents: store.residents });
  } catch {
    res.status(400).json({ error: 'File Excel tidak dapat dibaca. Pastikan format file valid.' });
  }
});

// ---- ORG STRUCTURE CRUD ----
app.post('/api/org', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const position = String(req.body.position || '').trim().slice(0, 100);
  const name = String(req.body.name || '').trim().slice(0, 120);
  const blokNo = String(req.body.blokNo || '').trim().slice(0, 40);
  const tierResult = orgTierEnum.safeParse(String(req.body.tier || 'seksi'));
  if (!position || !name) {
    res.status(400).json({ error: 'Jabatan dan nama pengurus wajib diisi.' });
    return;
  }
  const now = new Date().toISOString();
  const maxOrder = store.orgMembers.reduce((max, m) => Math.max(max, m.sortOrder), 0);
  const item: StoredOrgMember = {
    id: makeId('org'),
    position,
    name,
    blokNo,
    tier: tierResult.success ? tierResult.data : 'seksi',
    sortOrder: Number.isFinite(Number(req.body.sortOrder)) ? Number(req.body.sortOrder) : maxOrder + 1,
    createdAt: now,
    updatedAt: now,
  };
  store.orgMembers.push(item);
  saveStore();
  res.status(201).json({ member: item, orgMembers: [...store.orgMembers].sort((a, b) => a.sortOrder - b.sortOrder) });
});

app.put('/api/org/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const item = store.orgMembers.find((m) => m.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Anggota kepengurusan tidak ditemukan.' });
    return;
  }
  const position = String(req.body.position ?? item.position).trim().slice(0, 100);
  const name = String(req.body.name ?? item.name).trim().slice(0, 120);
  if (!position || !name) {
    res.status(400).json({ error: 'Jabatan dan nama pengurus wajib diisi.' });
    return;
  }
  const tierResult = orgTierEnum.safeParse(String(req.body.tier ?? item.tier));
  item.position = position;
  item.name = name;
  item.blokNo = String(req.body.blokNo ?? item.blokNo).trim().slice(0, 40);
  item.tier = tierResult.success ? tierResult.data : item.tier;
  if (req.body.sortOrder !== undefined && Number.isFinite(Number(req.body.sortOrder))) {
    item.sortOrder = Number(req.body.sortOrder);
  }
  item.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ member: item, orgMembers: [...store.orgMembers].sort((a, b) => a.sortOrder - b.sortOrder) });
});

app.delete('/api/org/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const idx = store.orgMembers.findIndex((m) => m.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Anggota kepengurusan tidak ditemukan.' });
    return;
  }
  store.orgMembers.splice(idx, 1);
  saveStore();
  res.json({ ok: true, orgMembers: [...store.orgMembers].sort((a, b) => a.sortOrder - b.sortOrder) });
});

app.delete('/api/org', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  store.orgMembers = [];
  saveStore();
  res.json({ ok: true, orgMembers: [] });
});

// ---- USER LOGIN ACCOUNTS (Admin only) ----
app.get('/api/users', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
  res.json({ users: store.users.map(sanitizeUser) });
});

app.post('/api/users', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const blok = normalizeBlok(String(req.body.blok || ''));
  const noRumah = normalizeNoRumah(String(req.body.noRumah || ''));
  const nama = String(req.body.nama || '').trim().slice(0, 120);
  const password = String(req.body.password || '');
  const role: 'admin' | 'warga' = req.body.role === 'admin' ? 'admin' : 'warga';

  if (!blok || !noRumah || !nama) {
    res.status(400).json({ error: 'Blok rumah, nomor rumah, dan nama wajib diisi.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password minimal 6 karakter.' });
    return;
  }
  const username = makeUsername(blok, noRumah);
  if (store.users.some((u) => u.username === username)) {
    res.status(409).json({ error: `Akun untuk ${blok} No. ${noRumah} (${username}) sudah terdaftar.` });
    return;
  }
  const now = new Date().toISOString();
  const user: StoredUser = {
    id: makeId('usr'),
    username,
    blok,
    noRumah,
    nama,
    role,
    passwordHash: hashPassword(password),
    mustChangePassword: password === '123456',
    createdAt: now,
    updatedAt: now,
  };
  store.users.push(user);
  saveStore();
  res.status(201).json({ user: sanitizeUser(user) });
});

app.put('/api/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const user = store.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
    return;
  }
  const blok = normalizeBlok(String(req.body.blok ?? user.blok));
  const noRumah = normalizeNoRumah(String(req.body.noRumah ?? user.noRumah));
  const nama = String(req.body.nama ?? user.nama).trim().slice(0, 120);
  const role: 'admin' | 'warga' = req.body.role === 'admin' ? 'admin' : req.body.role === 'warga' ? 'warga' : user.role;

  if (!blok || !noRumah || !nama) {
    res.status(400).json({ error: 'Blok, nomor rumah, dan nama wajib diisi.' });
    return;
  }
  const nextUsername = makeUsername(blok, noRumah);
  if (nextUsername !== user.username && store.users.some((u) => u.username === nextUsername && u.id !== user.id)) {
    res.status(409).json({ error: `Akun ${nextUsername} sudah dipakai.` });
    return;
  }
  // Prevent self-demotion locking out the last admin
  if (user.role === 'admin' && role !== 'admin' && store.users.filter((u) => u.role === 'admin').length <= 1) {
    res.status(400).json({ error: 'Tidak dapat mengubah peran admin terakhir.' });
    return;
  }

  user.blok = blok;
  user.noRumah = noRumah;
  user.username = nextUsername;
  user.nama = nama;
  user.role = role;
  if (req.body.newPassword && String(req.body.newPassword).length >= 6) {
    const newPwd = String(req.body.newPassword);
    user.passwordHash = hashPassword(newPwd);
    user.mustChangePassword = newPwd === '123456';
  }
  user.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ user: sanitizeUser(user) });
});

app.delete('/api/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  const idx = store.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
    return;
  }
  const target = store.users[idx];
  if (target.id === req.currentUser!.id) {
    res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang Anda gunakan.' });
    return;
  }
  if (target.role === 'admin' && store.users.filter((u) => u.role === 'admin').length <= 1) {
    res.status(400).json({ error: 'Tidak dapat menghapus admin terakhir.' });
    return;
  }
  store.users.splice(idx, 1);
  saveStore();
  res.json({ ok: true });
});

app.delete('/api/users', requireAuth, requireAdmin, (req: AuthedRequest, res: Response) => {
  // Keep current admin account so administrator is never locked out
  store.users = store.users.filter((u) => u.id === req.currentUser!.id);
  saveStore();
  res.json({ ok: true, users: store.users.map(sanitizeUser) });
});

app.post('/api/users/import', requireAuth, requireAdmin, uploadExcelMemory.single('file'), (req: AuthedRequest, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: 'Pilih file Excel (.xlsx/.xls) atau CSV data login warga.' });
    return;
  }
  const overwrite = req.body.overwrite === 'true';
  try {
    const wb = XLSX.read(req.file.buffer, {
      type: 'buffer',
      sheetRows: 2000,
      cellHTML: false,
      cellStyles: false,
      cellFormula: false,
    });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) {
      res.status(400).json({ error: 'File Excel kosong.' });
      return;
    }
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheetName], { defval: '' });
    const now = new Date().toISOString();
    let createdCount = 0;
    let updatedCount = 0;

    for (const row of rows) {
      const nama = getColumnValue(row, ['nama', 'nama lengkap', 'nama warga', 'name']);
      const blok = normalizeBlok(getColumnValue(row, ['blok', 'blok rumah', 'block']));
      const noRumah = normalizeNoRumah(getColumnValue(row, ['no. rumah', 'no rumah', 'nomor rumah', 'no_rumah', 'rumah', 'house']));
      const rawPassword = getColumnValue(row, ['password', 'kata sandi', 'sandi', 'pass', 'pwd']);
      const rawRole = getColumnValue(row, ['role', 'peran', 'akses', 'level']).toLowerCase();
      if (!blok || !noRumah) continue;

      const username = makeUsername(blok, noRumah);
      const role: 'admin' | 'warga' = rawRole === 'admin' || rawRole === 'pengurus' ? 'admin' : 'warga';
      const password = rawPassword.length >= 6 ? rawPassword : '123456';
      const displayName = nama ? nama.slice(0, 120) : `Warga ${blok} No. ${noRumah}`;

      const existingUser = store.users.find((u) => u.username === username);
      if (existingUser) {
        if (overwrite && existingUser.id !== req.currentUser!.id) {
          existingUser.nama = displayName;
          existingUser.role = role;
          if (rawPassword.length >= 6) {
            existingUser.passwordHash = hashPassword(rawPassword);
            existingUser.mustChangePassword = rawPassword === '123456';
          }
          existingUser.updatedAt = now;
          updatedCount += 1;
        }
        continue;
      }

      store.users.push({
        id: makeId('usr'),
        username,
        blok,
        noRumah,
        nama: displayName,
        role,
        passwordHash: hashPassword(password),
        mustChangePassword: password === '123456',
        createdAt: now,
        updatedAt: now,
      });
      createdCount += 1;
    }

    if (createdCount === 0 && updatedCount === 0) {
      res.status(400).json({
        error: 'Tidak ada akun valid yang diimpor. Pastikan kolom Excel memuat: Blok, No. Rumah, Nama, Password, Role.',
      });
      return;
    }

    saveStore();
    res.json({ createdCount, updatedCount, users: store.users.map(sanitizeUser) });
  } catch {
    res.status(400).json({ error: 'File Excel tidak dapat dibaca. Pastikan format file valid.' });
  }
});

// Error handler for multer / unexpected errors
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err && err.message) {
    res.status(400).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: 'Terjadi kesalahan server.' });
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Portal Warga Blok E MPHS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
