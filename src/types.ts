export type UserRole = 'admin' | 'warga';

export type NavTab = 'beranda' | 'laporan' | 'pengumuman' | 'warga' | 'pengaturan';

export interface AuthUser {
  id: string;
  username: string; // e.g., e6no22
  blok: string; // e.g., E6
  noRumah: string; // e.g., 22
  nama: string;
  role: UserRole;
  mustChangePassword: boolean;
  createdAt: string;
}

export interface NavLabels {
  beranda: string;
  laporan: string;
  pengumuman: string;
  warga: string;
  pengaturan: string;
}

export interface PortalSettings {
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
  navLabels: NavLabels;
  updatedAt: string;
}

export type ReportCategory =
  | 'Keuangan'
  | 'Kegiatan'
  | 'Keamanan'
  | 'Kebersihan'
  | 'Infrastruktur'
  | 'Lainnya';

export interface ReportItem {
  id: string;
  title: string;
  category: ReportCategory;
  description: string;
  reportDate: string;
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  fileUrl?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AnnouncementCategory =
  | 'Umum'
  | 'Kerja Bakti'
  | 'Rapat'
  | 'Iuran'
  | 'Penting'
  | 'Acara';

export interface Announcement {
  id: string;
  title: string;
  category: AnnouncementCategory;
  content: string;
  dateLabel: string;
  isPinned: boolean;
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  fileUrl?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Resident {
  id: string;
  no: number;
  nama: string;
  blok: string;
  noRumah: string;
  createdAt: string;
  updatedAt: string;
}

export type OrgTier = 'penasehat' | 'pimpinan' | 'inti' | 'seksi';

export interface OrgMember {
  id: string;
  position: string;
  name: string;
  blokNo: string;
  tier: OrgTier;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PortalState {
  settings: PortalSettings;
  reports: ReportItem[];
  announcements: Announcement[];
  residents: Resident[];
  orgMembers: OrgMember[];
}
