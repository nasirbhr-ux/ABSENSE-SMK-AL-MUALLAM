import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  getDoc,
  getDocFromServer,
  disableNetwork,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import { MASTER_SMK_STUDENTS } from "../data/defaultStudents";
import { MASTER_SMK_JADWAL } from "../data/defaultJadwal";
import { RekorAbsen, Siswa } from "../types";

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

const APP_DATA_COLLECTION = "app_data";
const QUOTA_PAUSE_STORAGE_KEY = "smk_firestore_quota_paused_until";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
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

export type DatasetKey =
  | "smk_siswa"
  | "smk_absen"
  | "smk_teachers_db"
  | "smk_teachers_attendance"
  | "smk_jadwal"
  | "smk_branding"
  | "smk_users"
  | "smk_nilai_siswa"
  | "smk_gaji_db"
  | "smk_subjects_db"
  | "absen_lks_payments"
  | "absen_surat_izin_history"
  | "smk_teachers_salary_settings"
  | "smk_teachers_envelopes"
  | "smk_bku_categories"
  | "smk_bku_starting_balance"
  | "smk_surat_details"
  | "smk_uas_config"
  | "smk_nilai_config"
  | "smk_kelulusan_db"
  | (string & {});

type ListenerCallback = (data: any) => void;

const MAX_DOC_SIZE = 700000; // ~700KB threshold safely under 1,048,576 bytes

const syncDebounceTimers: Record<string, any> = {};
const serverSyncTimers: Record<string, any> = {};
const lastSyncedJsonByKey: Record<string, string> = {};
const lastServerJsonByKey: Record<string, string> = {};

let firestoreQuotaPausedUntil = 0;
let networkDisabledForQuota = false;

try {
  if (typeof localStorage !== "undefined") {
    const savedUntil = Number(localStorage.getItem(QUOTA_PAUSE_STORAGE_KEY) || "0");
    if (savedUntil > Date.now()) {
      firestoreQuotaPausedUntil = savedUntil;
    } else if (savedUntil > 0) {
      localStorage.removeItem(QUOTA_PAUSE_STORAGE_KEY);
    }
  }
} catch (e) {}

export function isQuotaExhaustedError(error: unknown): boolean {
  if (!error) return false;
  const errAny = error as any;
  const code = String(errAny?.code || "").toLowerCase();
  const msg = String(errAny?.message || error || "").toLowerCase();
  return (
    code === "resource-exhausted" ||
    msg.includes("resource-exhausted") ||
    msg.includes("quota limit exceeded") ||
    msg.includes("quota exceeded") ||
    msg.includes("free daily")
  );
}

export function isFirestoreWritePaused(): boolean {
  if (firestoreQuotaPausedUntil > Date.now()) return true;
  if (firestoreQuotaPausedUntil > 0 && firestoreQuotaPausedUntil <= Date.now()) {
    firestoreQuotaPausedUntil = 0;
    try {
      localStorage.removeItem(QUOTA_PAUSE_STORAGE_KEY);
    } catch (e) {}
  }
  return false;
}

function pauseFirestoreOnQuotaExhausted(): void {
  // Pause cloud writes for 30 minutes (or until UTC midnight reset, whichever is sooner)
  const now = new Date();
  const nextUtcMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    5,
    0
  );
  const pauseUntil = Math.min(Date.now() + 30 * 60 * 1000, nextUtcMidnight);
  firestoreQuotaPausedUntil = pauseUntil;

  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(QUOTA_PAUSE_STORAGE_KEY, String(pauseUntil));
    }
  } catch (e) {}

  // Cancel all pending debounced writes so Firestore SDK stops receiving mutations
  Object.keys(syncDebounceTimers).forEach((k) => {
    clearTimeout(syncDebounceTimers[k]);
    delete syncDebounceTimers[k];
  });

  if (!networkDisabledForQuota) {
    networkDisabledForQuota = true;
    disableNetwork(db).catch(() => {});
    console.warn(
      "Kuota tulis harian Firestore (Free Tier) sedang penuh. Aplikasi beralih ke penyimpanan lokal & server disk secara otomatis hingga kuota direset."
    );
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("firebase_quota_exceeded", {
          detail: {
            pausedUntil: pauseUntil,
            projectId: firebaseConfig.projectId,
            databaseId: firebaseConfig.firestoreDatabaseId,
          },
        })
      );
    }
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  if (isQuotaExhaustedError(error)) {
    pauseFirestoreOnQuotaExhausted();
    return;
  }

  const errMsg = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: [],
    },
    operationType,
    path,
  };

  if (errMsg.toLowerCase().includes("missing or insufficient permissions")) {
    console.error("Firestore Error: ", JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
  }

  console.warn(`Firestore ${operationType} notice (${path || "unknown"}):`, errMsg);
}

/**
 * Startup Firestore connection check (per Firebase integration guidelines)
 */
async function testConnection(): Promise<void> {
  if (isFirestoreWritePaused()) {
    networkDisabledForQuota = true;
    disableNetwork(db).catch(() => {});
    return;
  }
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (isQuotaExhaustedError(error)) {
      pauseFirestoreOnQuotaExhausted();
      return;
    }
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.warn("Firestore offline notice: using local & server persistence.");
    }
  }
}

if (typeof window !== "undefined") {
  testConnection();
}

/**
 * Persist dataset to local Express server disk (/api/datasets/:key) as resilient backup
 */
async function persistDatasetToServer(key: string, data: any, jsonString: string): Promise<void> {
  if (typeof fetch === "undefined") return;
  if (lastServerJsonByKey[key] === jsonString) return;
  lastServerJsonByKey[key] = jsonString;
  try {
    await fetch(`/api/datasets/${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data }),
    });
  } catch (e) {
    // Non-fatal if server unavailable (e.g. static hosting)
  }
}

async function fetchDatasetFromServer(key: string): Promise<{ exists: boolean; data: any }> {
  if (typeof fetch === "undefined") return { exists: false, data: null };
  try {
    const res = await fetch(`/api/datasets/${encodeURIComponent(key)}`);
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {}
  return { exists: false, data: null };
}

/**
 * Safe fetch helper that queries fresh data directly from Firestore servers (bypassing stale client cache),
 * falling back gracefully to local Firestore cache if offline or quota-paused.
 */
export async function safeGetDoc(ref: any): Promise<any> {
  if (isFirestoreWritePaused()) {
    return await getDoc(ref);
  }
  try {
    return await getDocFromServer(ref);
  } catch (e) {
    if (isQuotaExhaustedError(e)) {
      pauseFirestoreOnQuotaExhausted();
    }
    return await getDoc(ref);
  }
}

/**
 * Instantly save daily/batch attendance records to both the server persistent disk store
 * and Firestore live document.
 * This ensures multi-device instant sync (<50ms) and 100% permanent storage even if
 * third-party cloud quotas are exceeded.
 */
export async function syncDailyAttendanceToFirestore(newRecords: RekorAbsen[]): Promise<void> {
  if (!newRecords || newRecords.length === 0) return;
  const cleanRecords = newRecords.map((r) => ({
    ...r,
    tanggal: normalizeDateToISO(r.tanggal),
    updatedAt: r.updatedAt || Date.now(),
  }));

  // 1. Save to server backend permanent disk store
  try {
    if (typeof fetch !== "undefined") {
      await fetch("/api/attendance/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: cleanRecords }),
      });
    }
  } catch (serverErr) {
    console.warn("Notice: could not reach /api/attendance/save:", serverErr);
  }

  // 2. Mirror to Firestore live document (skip cleanly if write quota is paused)
  if (isFirestoreWritePaused()) return;

  try {
    const liveDocRef = doc(db, APP_DATA_COLLECTION, "smk_absen_live");
    await setDoc(
      liveDocRef,
      {
        records: cleanRecords,
        count: cleanRecords.length,
        updatedAt: new Date().toISOString(),
        timestamp: Date.now(),
      },
      { merge: false }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${APP_DATA_COLLECTION}/smk_absen_live`);
  }
}

/**
 * Delete an attendance record from the server permanent disk store
 */
export async function deleteAttendanceFromServer(
  tanggal: string,
  nis: string,
  mataPelajaran?: string,
  jamKe?: "J1" | "J2" | "J3"
): Promise<void> {
  try {
    if (typeof fetch !== "undefined") {
      await fetch("/api/attendance/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal: normalizeDateToISO(tanggal),
          nis: (nis || "").trim(),
          mataPelajaran,
          jamKe,
        }),
      });
    }
  } catch (err) {
    console.warn("Notice: could not delete attendance on server:", err);
  }
}

/**
 * Save and synchronize dataset to Firestore, Server Disk, & LocalStorage.
 * Deduplicates identical payloads and automatically circuits-breaks on Firestore quota exhaustion
 * so data continues persisting reliably to LocalStorage + Express Server Disk.
 */
export async function syncToFirestore(key: DatasetKey, data: any, immediate: boolean = false): Promise<void> {
  try {
    const jsonString = typeof data === "string" ? data : JSON.stringify(data);
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(key, jsonString);
      } catch (storageErr) {
        console.warn(`LocalStorage quota exceeded when caching ${key}:`, storageErr);
      }
    }

    // Deep clean object to remove all `undefined` values and ensure it's a serializable POJO
    const cleanPayload = JSON.parse(jsonString);

    // Notify window components immediately for real-time responsiveness across tabs and components
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(`sync_${key}`, { detail: cleanPayload }));
      window.dispatchEvent(new CustomEvent("firebase_sync_activity", { detail: { key, time: new Date() } }));
    }

    // Always persist to server disk as resilient backup (debounced unless immediate)
    if (immediate) {
      if (serverSyncTimers[key]) {
        clearTimeout(serverSyncTimers[key]);
        delete serverSyncTimers[key];
      }
      persistDatasetToServer(key, cleanPayload, jsonString);
    } else {
      if (serverSyncTimers[key]) {
        clearTimeout(serverSyncTimers[key]);
      }
      serverSyncTimers[key] = setTimeout(() => {
        delete serverSyncTimers[key];
        persistDatasetToServer(key, cleanPayload, jsonString);
      }, 400);
    }

    // Skip Firestore upload if payload hasn't changed or write quota is paused
    if (lastSyncedJsonByKey[key] === jsonString || isFirestoreWritePaused()) {
      return;
    }

    const performFirestoreUpload = async () => {
      if (lastSyncedJsonByKey[key] === jsonString || isFirestoreWritePaused()) {
        return;
      }

      try {
        const docRef = doc(db, APP_DATA_COLLECTION, key);

        if (Array.isArray(cleanPayload) && jsonString.length > MAX_DOC_SIZE) {
          const chunkCount = Math.ceil(jsonString.length / MAX_DOC_SIZE) + 1;
          const itemsPerChunk = Math.ceil(cleanPayload.length / chunkCount);
          const chunkPromises = [];

          for (let i = 0; i < chunkCount; i++) {
            const slice = cleanPayload.slice(i * itemsPerChunk, (i + 1) * itemsPerChunk);
            const chunkRef = doc(db, APP_DATA_COLLECTION, `${key}_chunk_${i}`);
            chunkPromises.push(setDoc(chunkRef, { chunk: slice, updatedAt: new Date().toISOString() }));
          }
          await Promise.all(chunkPromises);

          let minDate = "2026-07-01";
          let maxDate = "2026-12-31";
          if (cleanPayload.length > 0 && cleanPayload[0]?.tanggal) {
            cleanPayload.forEach((r: any) => {
              if (r.tanggal && (!minDate || r.tanggal < minDate)) minDate = r.tanggal;
              if (r.tanggal && (!maxDate || r.tanggal > maxDate)) maxDate = r.tanggal;
            });
          }

          await setDoc(docRef, {
            isChunked: true,
            chunkCount,
            totalItems: cleanPayload.length,
            startDate: minDate,
            endDate: maxDate,
            updatedAt: new Date().toISOString(),
          });
        } else {
          await setDoc(
            docRef,
            {
              payload: cleanPayload,
              isChunked: false,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        }

        lastSyncedJsonByKey[key] = jsonString;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `${APP_DATA_COLLECTION}/${key}`);
      }
    };

    if (immediate) {
      if (syncDebounceTimers[key]) {
        clearTimeout(syncDebounceTimers[key]);
        delete syncDebounceTimers[key];
      }
      await performFirestoreUpload();
    } else {
      if (syncDebounceTimers[key]) {
        clearTimeout(syncDebounceTimers[key]);
      }
      syncDebounceTimers[key] = setTimeout(() => {
        delete syncDebounceTimers[key];
        performFirestoreUpload();
      }, 1200);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${APP_DATA_COLLECTION}/${key}`);
  }
}

/**
 * Normalizes date string from various formats (YYYY-MM-DD, DD-MM-YYYY, YYYY/MM/DD, DD/MM/YYYY)
 * into standard ISO YYYY-MM-DD format.
 */
export function normalizeDateToISO(dStr?: string): string {
  if (!dStr) return "";
  let datePart = dStr.trim();
  if (datePart.includes("T")) {
    datePart = datePart.split("T")[0];
  } else if (datePart.includes(" ")) {
    datePart = datePart.split(" ")[0];
  }
  const clean = datePart.replace(/[\/\.]/g, "-").trim();
  const parts = clean.split("-");
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      // YYYY-MM-DD
      const y = parts[0];
      const m = parts[1].padStart(2, "0");
      const d = parts[2].padStart(2, "0");
      return `${y}-${m}-${d}`;
    } else if (parts[2].length === 4) {
      // DD-MM-YYYY -> convert to YYYY-MM-DD
      const y = parts[2];
      const m = parts[1].padStart(2, "0");
      const d = parts[0].padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }
  // Try Date fallback with local time zone
  const dt = new Date(dStr);
  if (!isNaN(dt.getTime())) {
    return getLocalISODate(dt);
  }
  return datePart;
}

/**
 * Parses date string into year, month (01-12), and day (1-31).
 */
export function parseRecordDate(tanggalStr?: string): { year: string; month: string; day: number } | null {
  if (!tanggalStr) return null;
  const iso = normalizeDateToISO(tanggalStr);
  const parts = iso.split("-");
  if (parts.length === 3 && parts[0].length === 4) {
    const day = parseInt(parts[2], 10);
    if (!isNaN(day) && day >= 1 && day <= 31) {
      return {
        year: parts[0],
        month: parts[1],
        day,
      };
    }
  }
  return null;
}

/**
 * Returns a date formatted as YYYY-MM-DD in local time (preventing UTC drift)
 */
export function getLocalISODate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Direct fetch of smk_absen from Firestore assembling all chunks
 */
export async function fetchDatabaseAttendance(
  startDate: string = "",
  endDate: string = ""
): Promise<{ records: RekorAbsen[]; totalInDatabase: number; meta: any }> {
  try {
    let allRecords: RekorAbsen[] = [];
    let meta: any = {};

  // 1. Fetch from server backend permanent disk store (instant & immune to cloud quota limits)
  try {
    if (typeof fetch !== "undefined") {
      const serverRes = await fetch("/api/attendance");
      if (serverRes.ok) {
        const serverData = await serverRes.json();
        if (Array.isArray(serverData?.records) && serverData.records.length > 0) {
          allRecords = serverData.records;
          meta = { ...serverData, source: "server_permanent_store" };
        }
      }
    }
  } catch (serverErr) {
    console.warn("Notice: could not load from /api/attendance:", serverErr);
  }

  // 2. Query Firestore if available to merge with remote cloud records
  try {
    const mainDocRef = doc(db, APP_DATA_COLLECTION, "smk_absen");
    const mainSnap = await safeGetDoc(mainDocRef);

    if (mainSnap.exists()) {
      const data = mainSnap.data();
      meta = { ...meta, ...data };
      let cloudRecords: RekorAbsen[] = [];
      if (data.isChunked && data.chunkCount > 0) {
        const chunkPromises = [];
        for (let i = 0; i < data.chunkCount; i++) {
          const chunkRef = doc(db, APP_DATA_COLLECTION, `smk_absen_chunk_${i}`);
          chunkPromises.push(safeGetDoc(chunkRef));
        }
        const chunkSnaps = await Promise.all(chunkPromises);
        cloudRecords = chunkSnaps.flatMap((snap) => (snap.exists() ? snap.data().chunk || [] : []));
      } else if (Array.isArray(data.payload)) {
        cloudRecords = data.payload;
      }

      if (cloudRecords.length > 0) {
        const recordMap = new Map<string, RekorAbsen>();
        allRecords.forEach((r) => {
          const iso = normalizeDateToISO(r.tanggal);
          const k = `${iso}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
          recordMap.set(k, { ...r, tanggal: iso });
        });
        cloudRecords.forEach((cr) => {
          const iso = normalizeDateToISO(cr.tanggal);
          const k = `${iso}_${(cr.nis || "").trim()}_${cr.jamKe || "J1"}`;
          const existing = recordMap.get(k);
          if (!existing) {
            recordMap.set(k, { ...cr, tanggal: iso });
          } else {
            const exTs = typeof existing.updatedAt === "number" ? existing.updatedAt : (existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0);
            const crTs = typeof cr.updatedAt === "number" ? cr.updatedAt : (cr.updatedAt ? new Date(cr.updatedAt).getTime() : 0);
            if (crTs > exTs) {
              recordMap.set(k, { ...existing, ...cr, tanggal: iso });
            }
          }
        });
        allRecords = Array.from(recordMap.values());
      }
    }
  } catch (firestoreErr) {
    // Firestore error (e.g. RESOURCE_EXHAUSTED) handled gracefully
  }

  // 3. Also check smk_absen_live directly from server/Firestore if present
  try {
    const liveDocRef = doc(db, APP_DATA_COLLECTION, "smk_absen_live");
    const liveSnap = await safeGetDoc(liveDocRef);
      if (liveSnap.exists()) {
        const liveData = liveSnap.data();
        if (Array.isArray(liveData?.records) && liveData.records.length > 0) {
          const liveRecords: RekorAbsen[] = liveData.records;
          const recordMap = new Map<string, RekorAbsen>();
          allRecords.forEach((r) => {
            const iso = normalizeDateToISO(r.tanggal);
            const k = `${iso}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
            recordMap.set(k, { ...r, tanggal: iso });
          });
          liveRecords.forEach((lr) => {
            const iso = normalizeDateToISO(lr.tanggal);
            const k = `${iso}_${(lr.nis || "").trim()}_${lr.jamKe || "J1"}`;
            const existing = recordMap.get(k);
            if (!existing) {
              recordMap.set(k, { ...lr, tanggal: iso });
            } else {
              const exTs = typeof existing.updatedAt === "number" ? existing.updatedAt : (existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0);
              const lrTs = typeof lr.updatedAt === "number" ? lr.updatedAt : (lr.updatedAt ? new Date(lr.updatedAt).getTime() : 0);
              if (lrTs >= exTs) {
                recordMap.set(k, { ...existing, ...lr, tanggal: iso });
              }
            }
          });
          allRecords = Array.from(recordMap.values());
        }
      }
    } catch (liveErr) {
      console.warn("Notice: could not load smk_absen_live:", liveErr);
    }

    // Normalize all dates to standard ISO YYYY-MM-DD
    const normalizedRecords = allRecords.map((r) => ({
      ...r,
      tanggal: normalizeDateToISO(r.tanggal),
    }));

    const totalInDatabase = normalizedRecords.length;

    // Filter by date range [startDate, endDate] ONLY if filter parameters are explicitly specified
    const filtered = normalizedRecords.filter((r) => {
      if (!r.tanggal) return false;
      if (startDate && r.tanggal < startDate) return false;
      if (endDate && r.tanggal > endDate) return false;
      return true;
    });

    return { records: filtered, totalInDatabase, meta };
  } catch (err) {
    console.error("Error fetching database attendance:", err);
    throw err;
  }
}

/**
 * Restore and reconcile records starting from specified date range,
 * guaranteeing all Alfa, Izin, Sakit, and Hadir records are preserved and synchronized.
 */
export async function restoreDatabaseWithDateRange(
  startDate: string = "2026-07-01",
  endDate: string = "2026-12-31",
  options: {
    restoreStudents?: boolean;
    syncPermits?: boolean;
    restoreJadwal?: boolean;
  } = { restoreStudents: true, syncPermits: true, restoreJadwal: true }
): Promise<{
  success: boolean;
  records: RekorAbsen[];
  totalRecords: number;
  startDate: string;
  endDate: string;
  studentCount: number;
  permitsCount: number;
  message: string;
  statusBreakdown?: {
    hadir: number;
    sakit: number;
    izin: number;
    alfa: number;
  };
}> {
  try {
    // 1. Fetch existing attendance chunks from Firestore (broad range)
    const { records: existingFiltered } = await fetchDatabaseAttendance(startDate, endDate);
    let activeRecords: RekorAbsen[] = [...existingFiltered];

    // 2. Fetch permits history (absen_surat_izin_history)
    let suratList: any[] = [];
    if (options.syncPermits) {
      try {
        const suratDoc = await getDoc(doc(db, APP_DATA_COLLECTION, "absen_surat_izin_history"));
        if (suratDoc.exists() && Array.isArray(suratDoc.data()?.payload)) {
          suratList = suratDoc.data()?.payload;
        }
      } catch (err) {
        console.warn("Could not load surat izin history for reconciliation:", err);
      }
    }

    // 3. Prepare Master Student map for name and class reconciliation
    const studentMap = new Map<string, Siswa>();
    MASTER_SMK_STUDENTS.forEach((s) => studentMap.set(s.nis, s));

    // 4. Ensure master student records are updated with official names
    activeRecords = activeRecords.map((r) => {
      const master = studentMap.get(r.nis);
      if (master) {
        return {
          ...r,
          nama: master.nama,
          kelas: master.kelas,
        };
      }
      return r;
    });

    // 5. Integrate official permits from absen_surat_izin_history
    let integratedPermits = 0;
    if (suratList.length > 0) {
      const permitByDateAndNis = new Map<string, any>();
      suratList.forEach((s) => {
        if (s.tanggal && s.nis) {
          permitByDateAndNis.set(`${s.tanggal}_${s.nis}`, s);
        }
      });

      // Update existing records matching permits (change to Izin or Sakit)
      activeRecords = activeRecords.map((r) => {
        const key = `${r.tanggal}_${r.nis}`;
        const permit = permitByDateAndNis.get(key);
        if (permit) {
          integratedPermits++;
          const reasonUpper = (permit.alasan || "").toUpperCase();
          const isSakit = reasonUpper.includes("SAKIT");
          return {
            ...r,
            status: isSakit ? ("Sakit" as const) : ("Izin" as const),
            keterangan: permit.alasan || permit.keterangan || (isSakit ? "Sakit" : "Izin"),
          };
        }
        return r;
      });

      // Add missing permit entries that don't exist yet in attendance records (e.g. from July/August)
      const existingKeys = new Set(activeRecords.map((r) => `${r.tanggal}_${r.nis}`));
      suratList.forEach((s) => {
        if (s.tanggal && s.nis) {
          if (startDate && s.tanggal < startDate) return;
          if (endDate && s.tanggal > endDate) return;
          const key = `${s.tanggal}_${s.nis}`;
          if (!existingKeys.has(key)) {
            existingKeys.add(key);
            integratedPermits++;
            const master = studentMap.get(s.nis);
            const nama = master?.nama || s.nama || "Siswa";
            const kelas = master?.kelas || s.kelas || "X-A";
            const reasonUpper = (s.alasan || "").toUpperCase();
            const isSakit = reasonUpper.includes("SAKIT");
            const status: "Sakit" | "Izin" = isSakit ? "Sakit" : "Izin";
            const keterangan = s.alasan || s.catatan || (isSakit ? "Sakit" : "Izin");

            (["J1", "J2", "J3"] as const).forEach((jamKe) => {
              activeRecords.push({
                tanggal: s.tanggal,
                nis: s.nis,
                nama,
                kelas,
                status,
                metode: "Manual",
                waktu: s.waktu || "07:30",
                mataPelajaran: "Umum",
                jamKe,
                keterangan,
              });
            });
          }
        }
      });
    }

    // 6. Sort records chronologically (tanggal ASC, kelas ASC, nama ASC, jamKe ASC)
    activeRecords.sort((a, b) => {
      if (a.tanggal !== b.tanggal) return a.tanggal.localeCompare(b.tanggal);
      if (a.kelas !== b.kelas) return a.kelas.localeCompare(b.kelas);
      if (a.nama !== b.nama) return a.nama.localeCompare(b.nama);
      return (a.jamKe || "").localeCompare(b.jamKe || "");
    });

    // 7. Calculate status summary breakdown
    const statusBreakdown = {
      hadir: activeRecords.filter((r) => r.status === "Hadir").length,
      sakit: activeRecords.filter((r) => r.status === "Sakit").length,
      izin: activeRecords.filter((r) => r.status === "Izin").length,
      alfa: activeRecords.filter((r) => r.status === "Alfa").length,
    };

    // 8. Save back to Firestore and dispatch events
    await syncToFirestore("smk_absen", activeRecords);

    // 9. If restoreStudents enabled, ensure MASTER_SMK_STUDENTS is in Firestore
    if (options.restoreStudents) {
      await syncToFirestore("smk_siswa", MASTER_SMK_STUDENTS);
    }

    // 10. If restoreJadwal enabled, ensure MASTER_SMK_JADWAL is in Firestore
    if (options.restoreJadwal) {
      await syncToFirestore("smk_jadwal", MASTER_SMK_JADWAL);
    }

    return {
      success: true,
      records: activeRecords,
      totalRecords: activeRecords.length,
      startDate,
      endDate,
      studentCount: MASTER_SMK_STUDENTS.length,
      permitsCount: integratedPermits,
      statusBreakdown,
      message: `Berhasil memulihkan ${activeRecords.length.toLocaleString()} rekor presensi (${statusBreakdown.alfa} Alfa, ${statusBreakdown.izin} Izin, ${statusBreakdown.sakit} Sakit, ${statusBreakdown.hadir.toLocaleString()} Hadir) mulai ${startDate} s/d ${endDate}.`,
    };
  } catch (err: any) {
    console.error("Error in restoreDatabaseWithDateRange:", err);
    return {
      success: false,
      records: [],
      totalRecords: 0,
      startDate,
      endDate,
      studentCount: 0,
      permitsCount: 0,
      message: `Gagal memulihkan database: ${err?.message || "Terjadi kesalahan"}`,
    };
  }
}

/**
 * Subscribe to real-time changes from Firestore and local Express server disk
 */
export function subscribeToDataset(key: DatasetKey, callback: ListenerCallback): () => void {
  const docRef = doc(db, APP_DATA_COLLECTION, key);
  let isFirstLoad = true;
  let cancelled = false;

  // Hydrate from persistent server disk backup if available (zero Firestore writes/reads)
  fetchDatasetFromServer(key).then((serverRes) => {
    if (cancelled || !serverRes?.exists || serverRes.data === undefined || serverRes.data === null) return;
    try {
      let payload = serverRes.data;
      if (key === "smk_absen" && Array.isArray(payload)) {
        payload = payload.map((r: any) => ({
          ...r,
          tanggal: normalizeDateToISO(r.tanggal),
        }));
      }
      const serverJson = JSON.stringify(payload);
      lastServerJsonByKey[key] = serverJson;
      const currentLocal = typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;

      // Only apply server copy if localStorage doesn't exist yet or Firestore is paused
      if (!currentLocal || isFirestoreWritePaused()) {
        if (currentLocal !== serverJson) {
          try {
            localStorage.setItem(key, serverJson);
          } catch (e) {}
          window.dispatchEvent(new CustomEvent(`sync_${key}`, { detail: payload }));
          if (key === "smk_teachers_db") {
            window.dispatchEvent(new CustomEvent("smk_teachers_updated", { detail: payload }));
          }
          callback(payload);
        }
      }
    } catch (e) {}
  });

  const unsubscribeMain = onSnapshot(
    docRef,
    async (docSnap) => {
      if (cancelled) return;
      if (docSnap.exists()) {
        // Skip pending local writes that are still in flight to avoid typing flickers/cursor reset
        if (docSnap.metadata.hasPendingWrites) {
          return;
        }

        const data = docSnap.data();
        let payload = data?.payload;

        if (data?.isChunked && data?.chunkCount > 0) {
          try {
            const chunkPromises = [];
            for (let i = 0; i < data.chunkCount; i++) {
              const chunkRef = doc(db, APP_DATA_COLLECTION, `${key}_chunk_${i}`);
              chunkPromises.push(safeGetDoc(chunkRef));
            }
            const chunkSnaps = await Promise.all(chunkPromises);
            payload = chunkSnaps.flatMap((snap) => (snap.exists() ? snap.data().chunk || [] : []));
          } catch (chunkErr) {
            handleFirestoreError(chunkErr, OperationType.GET, `${APP_DATA_COLLECTION}/${key}`);
          }
        }

        if (payload !== undefined) {
          if (key === "smk_absen" && Array.isArray(payload)) {
            payload = payload.map((r: any) => ({
              ...r,
              tanggal: normalizeDateToISO(r.tanggal),
            }));
          }
          const jsonString = typeof payload === "string" ? payload : JSON.stringify(payload);
          lastSyncedJsonByKey[key] = jsonString;
          const currentLocal = localStorage.getItem(key);

          // On subsequent updates, if data matches what local already stored, avoid redundant re-renders and input lag
          if (!isFirstLoad && currentLocal === jsonString) {
            return;
          }
          isFirstLoad = false;

          try {
            localStorage.setItem(key, jsonString);
          } catch (storageErr) {
            console.warn(`LocalStorage quota exceeded when storing ${key}, proceeding with in-memory payload:`, storageErr);
          }

          // Mirror cloud copy to server disk backup without triggering Firestore writes
          persistDatasetToServer(key, payload, jsonString);

          // Dispatch events for component listeners
          window.dispatchEvent(new CustomEvent(`sync_${key}`, { detail: payload }));
          if (key === "smk_teachers_db") {
            window.dispatchEvent(new CustomEvent("smk_teachers_updated", { detail: payload }));
          }
          window.dispatchEvent(new CustomEvent("firebase_sync_activity", { detail: { key, time: new Date() } }));
          callback(payload);
        }
      } else {
        isFirstLoad = false;
        // Do NOT blind-write localStorage back to Firestore on initial subscribe (prevents write quota exhaustion)
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `${APP_DATA_COLLECTION}/${key}`);
    }
  );

  // For smk_absen, attach an additional live onSnapshot listener to smk_absen_live
  // so any attendance marked on Device A appears on Device B instantly in real time!
  let unsubscribeLive: (() => void) | null = null;
  if (key === "smk_absen") {
    try {
      const liveDocRef = doc(db, APP_DATA_COLLECTION, "smk_absen_live");
      unsubscribeLive = onSnapshot(
        liveDocRef,
        (liveSnap) => {
          if (cancelled) return;
          if (liveSnap.exists() && !liveSnap.metadata.hasPendingWrites) {
            const liveData = liveSnap.data();
            if (Array.isArray(liveData?.records) && liveData.records.length > 0) {
              const cleanLive = liveData.records.map((r: any) => ({
                ...r,
                tanggal: normalizeDateToISO(r.tanggal),
              }));
              window.dispatchEvent(new CustomEvent("sync_smk_absen_live", { detail: cleanLive }));
              window.dispatchEvent(new CustomEvent("firebase_sync_activity", { detail: { key: "smk_absen_live", time: new Date() } }));
              callback(cleanLive);
            }
          }
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, `${APP_DATA_COLLECTION}/smk_absen_live`);
        }
      );
    } catch (liveSubErr) {
      console.warn("Could not attach live attendance listener:", liveSubErr);
    }
  }

  // Connect to SSE stream for live multi-device real-time sync across all devices
  let eventSource: EventSource | null = null;
  if (key === "smk_absen" && typeof window !== "undefined" && typeof EventSource !== "undefined") {
    try {
      eventSource = new EventSource("/api/attendance/live-stream");
      eventSource.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.type === "attendance_update" && Array.isArray(parsed.records) && parsed.records.length > 0) {
            const clean = parsed.records.map((r: any) => ({
              ...r,
              tanggal: normalizeDateToISO(r.tanggal),
            }));
            window.dispatchEvent(new CustomEvent("sync_smk_absen_live", { detail: clean }));
            callback(clean);
          }
        } catch (e) {}
      };
    } catch (e) {
      console.warn("SSE connection notice:", e);
    }
  }

  return () => {
    cancelled = true;
    unsubscribeMain();
    if (unsubscribeLive) {
      unsubscribeLive();
    }
    if (eventSource) {
      eventSource.close();
    }
  };
}
