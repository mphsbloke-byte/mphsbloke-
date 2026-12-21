import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Announcement, OrgMember, PortalSettings, ReportItem, Resident } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied simply means server responded cleanly
    return true;
  }
}

export async function signInAdminWithGoogle() {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutFirebase() {
  await signOut(auth);
}

function sanitizeDocId(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean || 'item';
}

export async function backupPortalToFirestore(payload: {
  settings: PortalSettings;
  reports: ReportItem[];
  announcements: Announcement[];
  residents: Resident[];
  orgMembers: OrgMember[];
}): Promise<{ syncedCount: number }> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Silakan masuk dengan akun Google admin terlebih dahulu.');
  }

  let syncedCount = 0;
  try {
    const batch = writeBatch(db);
    const s = payload.settings;
    batch.set(doc(db, 'portalSettings', 'main'), {
      brandName: s.brandName.slice(0, 60),
      estateName: s.estateName.slice(0, 120),
      tagline: s.tagline.slice(0, 160),
      welcomeTitle: s.welcomeTitle.slice(0, 120),
      welcomeSubtitle: s.welcomeSubtitle.slice(0, 180),
      welcomeMessage: s.welcomeMessage.slice(0, 2000),
      orgChartTitle: s.orgChartTitle.slice(0, 120),
      orgChartSubtitle: s.orgChartSubtitle.slice(0, 200),
      contactInfo: s.contactInfo.slice(0, 300),
      footerText: s.footerText.slice(0, 200),
      navBeranda: s.navLabels.beranda.slice(0, 30),
      navLaporan: s.navLabels.laporan.slice(0, 30),
      navPengumuman: s.navLabels.pengumuman.slice(0, 30),
      navWarga: s.navLabels.warga.slice(0, 30),
      navPengaturan: s.navLabels.pengaturan.slice(0, 30),
      ownerId: uid,
      updatedAt: serverTimestamp(),
    });
    syncedCount += 1;

    for (const r of payload.reports.slice(0, 80)) {
      batch.set(doc(db, 'reports', sanitizeDocId(r.id)), {
        title: r.title.slice(0, 160),
        category: r.category,
        description: r.description.slice(0, 2000),
        reportDate: r.reportDate.slice(0, 40),
        fileName: (r.fileName || '').slice(0, 200),
        fileType: (r.fileType || '').slice(0, 100),
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedCount += 1;
    }

    for (const a of payload.announcements.slice(0, 80)) {
      batch.set(doc(db, 'announcements', sanitizeDocId(a.id)), {
        title: a.title.slice(0, 160),
        category: a.category,
        content: a.content.slice(0, 3000),
        dateLabel: a.dateLabel.slice(0, 40),
        isPinned: Boolean(a.isPinned),
        fileName: (a.fileName || '').slice(0, 200),
        fileType: (a.fileType || '').slice(0, 100),
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedCount += 1;
    }

    for (const w of payload.residents.slice(0, 120)) {
      batch.set(doc(db, 'residents', sanitizeDocId(w.id)), {
        orderNo: Number(w.no) || 1,
        nama: w.nama.slice(0, 120),
        blok: w.blok.slice(0, 20),
        noRumah: w.noRumah.slice(0, 20),
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedCount += 1;
    }

    for (const m of payload.orgMembers.slice(0, 80)) {
      batch.set(doc(db, 'orgMembers', sanitizeDocId(m.id)), {
        position: m.position.slice(0, 100),
        name: m.name.slice(0, 120),
        blokNo: (m.blokNo || '').slice(0, 40),
        tier: m.tier,
        sortOrder: Number(m.sortOrder) || 0,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedCount += 1;
    }

    await batch.commit();
    return { syncedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_backup');
  }
}

export async function fetchCloudSummaryCounts(): Promise<{
  reports: number;
  announcements: number;
  residents: number;
  orgMembers: number;
}> {
  if (!auth.currentUser?.uid) {
    return { reports: 0, announcements: 0, residents: 0, orgMembers: 0 };
  }
  try {
    const [repSnap, annSnap, resSnap, orgSnap] = await Promise.all([
      getDocs(query(collection(db, 'reports'), limit(100))),
      getDocs(query(collection(db, 'announcements'), limit(100))),
      getDocs(query(collection(db, 'residents'), limit(200))),
      getDocs(query(collection(db, 'orgMembers'), limit(100))),
    ]);
    return {
      reports: repSnap.size,
      announcements: annSnap.size,
      residents: resSnap.size,
      orgMembers: orgSnap.size,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cloud_summary');
  }
}
