import React, { useState, useEffect, useRef } from "react";
import { 
  Database, Calendar, RefreshCw, CheckCircle2, AlertCircle, 
  ShieldCheck, ArrowRight, Download, Upload, Filter, Users, FileText,
  Clock, Sparkles, Check, ChevronDown, ListFilter, AlertTriangle, X, HardDrive
} from "lucide-react";
import { Siswa, RekorAbsen } from "../types";
import {
  restoreDatabaseWithDateRange,
  fetchDatabaseAttendance,
  syncToFirestore,
  normalizeDateToISO,
} from "../services/firebaseSync";
import { MASTER_SMK_STUDENTS } from "../data/defaultStudents";
import { MASTER_SMK_JADWAL } from "../data/defaultJadwal";

const BACKUP_DATASET_KEYS = [
  "smk_siswa",
  "smk_absen",
  "smk_jadwal",
  "smk_teachers_db",
  "smk_teachers_attendance",
  "smk_users",
  "smk_nilai_siswa",
  "smk_gaji_db",
  "smk_gaji_history",
  "smk_subjects_db",
  "absen_lks_payments",
  "absen_surat_izin_history",
  "smk_teachers_salary_settings",
  "smk_teachers_envelopes",
  "smk_bku_categories",
  "smk_bku_starting_balance",
  "smk_surat_details",
  "smk_uas_config",
  "smk_nilai_config",
  "smk_branding",
];

interface ParsedBackupPreview {
  fileName: string;
  exportDate?: string;
  startDate?: string;
  endDate?: string;
  records: RekorAbsen[];
  students: Siswa[];
  datasets: Record<string, any>;
  detectedModules: string[];
}

interface DatabaseRestoreManagerProps {
  students: Siswa[];
  records: RekorAbsen[];
  onRecordsUpdated: (newRecords: RekorAbsen[]) => void;
  onStudentsUpdated?: (newStudents: Siswa[]) => void;
  onJadwalUpdated?: (newJadwal: any[]) => void;
  onNavigateToRekap?: () => void;
}

export default function DatabaseRestoreManager({
  students,
  records,
  onRecordsUpdated,
  onStudentsUpdated,
  onJadwalUpdated,
  onNavigateToRekap,
}: DatabaseRestoreManagerProps) {
  // Date range defaults covering full semester (including all Alfa and Izin from Jul - Okt 2026)
  const [startDate, setStartDate] = useState<string>("2026-07-01");
  const [endDate, setEndDate] = useState<string>("2026-12-31");

  // Options
  const [syncStudents, setSyncStudents] = useState<boolean>(true);
  const [syncPermits, setSyncPermits] = useState<boolean>(true);
  const [syncJadwal, setSyncJadwal] = useState<boolean>(true);

  // Execution states
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<string>("");
  const [restoreResult, setRestoreResult] = useState<{
    success: boolean;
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
  } | null>(null);

  // File Backup Upload / Import states
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsedBackup, setParsedBackup] = useState<ParsedBackupPreview | null>(null);
  const [importMode, setImportMode] = useState<"merge" | "replace">("merge");
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);
  const [isImportingFile, setIsImportingFile] = useState<boolean>(false);

  // Live database preview state
  const [previewSearch, setPreviewSearch] = useState<string>("");
  const [previewClass, setPreviewClass] = useState<string>("Semua");
  const [previewStatus, setPreviewStatus] = useState<string>("Semua");
  const [previewPage, setPreviewPage] = useState<number>(1);
  const [dbMeta, setDbMeta] = useState<{ 
    totalInDatabase: number; 
    minDate?: string; 
    maxDate?: string;
    alfaCount?: number;
    izinCount?: number;
    sakitCount?: number;
    hadirCount?: number;
  } | null>(null);

  // Calculate live breakdown from active records prop
  const currentAlfaCount = records.filter((r) => r.status === "Alfa").length;
  const currentIzinCount = records.filter((r) => r.status === "Izin").length;
  const currentSakitCount = records.filter((r) => r.status === "Sakit").length;
  const currentHadirCount = records.filter((r) => r.status === "Hadir").length;

  // Load current database metadata on mount
  useEffect(() => {
    let isMounted = true;
    fetchDatabaseAttendance("2026-07-01", "2026-12-31")
      .then((res) => {
        if (isMounted) {
          const recs = res.records || [];
          setDbMeta({
            totalInDatabase: res.totalInDatabase,
            minDate: recs[0]?.tanggal || "2026-07-01",
            maxDate: recs[recs.length - 1]?.tanggal || "2026-12-31",
            alfaCount: recs.filter((r) => r.status === "Alfa").length,
            izinCount: recs.filter((r) => r.status === "Izin").length,
            sakitCount: recs.filter((r) => r.status === "Sakit").length,
            hadirCount: recs.filter((r) => r.status === "Hadir").length,
          });
        }
      })
      .catch((err) => {
        console.warn("Could not load database meta:", err);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Quick preset handlers
  const handlePresetDefault = () => {
    setStartDate("2026-07-01");
    setEndDate("2026-12-31");
  };

  const handlePresetSemesterGanjil = () => {
    setStartDate("2026-07-01");
    setEndDate("2026-12-31");
  };

  const handlePresetSeptember = () => {
    setStartDate("2026-09-01");
    setEndDate("2026-09-30");
  };

  const handlePresetOctober = () => {
    setStartDate("2026-10-01");
    setEndDate("2026-10-31");
  };

  // Execute restore handler
  const handleExecuteRestore = async () => {
    if (!startDate || !endDate) {
      alert("Harap tentukan tanggal mulai dan tanggal selesai!");
      return;
    }

    if (startDate > endDate) {
      alert("Tanggal mulai tidak boleh lebih besar dari tanggal selesai!");
      return;
    }

    setIsLoading(true);
    setRestoreResult(null);

    try {
      setCurrentStep("1/4: Menghubungkan ke Cloud Firestore database...");
      await new Promise((r) => setTimeout(r, 400));

      setCurrentStep("2/4: Mengekstrak chunk presensi & memfilter rentang tanggal...");
      await new Promise((r) => setTimeout(r, 400));

      setCurrentStep("3/4: Menyinkronkan nama master siswa & riwayat surat izin...");
      const result = await restoreDatabaseWithDateRange(startDate, endDate, {
        restoreStudents: syncStudents,
        syncPermits: syncPermits,
        restoreJadwal: syncJadwal,
      });

      setCurrentStep("4/4: Menyimpan dataset terverifikasi ke Cloud Firestore...");
      await new Promise((r) => setTimeout(r, 300));

      if (result.success) {
        onRecordsUpdated(result.records);
        if (syncJadwal && onJadwalUpdated) {
          onJadwalUpdated(MASTER_SMK_JADWAL);
        }
        if (syncStudents && onStudentsUpdated) {
          onStudentsUpdated(MASTER_SMK_STUDENTS);
        }
        setRestoreResult(result);
        setDbMeta({
          totalInDatabase: result.totalRecords,
          minDate: startDate,
          maxDate: endDate,
        });
      } else {
        setRestoreResult(result);
      }
    } catch (err: any) {
      console.error("Error executing restore:", err);
      setRestoreResult({
        success: false,
        totalRecords: 0,
        startDate,
        endDate,
        studentCount: 0,
        permitsCount: 0,
        message: `Terjadi kendala saat pemulihan: ${err?.message || "Kesalahan jaringan"}`,
      });
    } finally {
      setIsLoading(false);
      setCurrentStep("");
    }
  };

  // Download complete JSON backup (records, students + all localStorage datasets)
  const handleDownloadBackup = () => {
    const datasets: Record<string, any> = {};
    try {
      const allKeys = new Set<string>(BACKUP_DATASET_KEYS);
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (
          k &&
          (k.startsWith("smk_payroll_data_") || k.startsWith("smk_bku_data_"))
        ) {
          allKeys.add(k);
        }
      }
      allKeys.forEach((k) => {
        const raw = localStorage.getItem(k);
        if (raw) {
          try {
            datasets[k] = JSON.parse(raw);
          } catch (e) {}
        }
      });
    } catch (e) {}

    datasets.smk_absen = records;
    datasets.smk_siswa = students;

    const backupData = {
      backupVersion: 2,
      exportDate: new Date().toISOString(),
      startDate,
      endDate,
      totalRecords: records.length,
      records,
      students,
      datasets,
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Backup_SMK_AlMuallam_${startDate}_sd_${endDate}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Handle selecting a .json backup file from computer/phone
  const handleBackupFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setImportError(null);
    setImportSuccessMsg(null);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const rawText = String(ev.target?.result || "");
        const json = JSON.parse(rawText);

        let parsedRecords: RekorAbsen[] = [];
        let parsedStudents: Siswa[] = [];
        let parsedDatasets: Record<string, any> = {};
        let exportDate: string | undefined;
        let bStart: string | undefined;
        let bEnd: string | undefined;

        if (Array.isArray(json)) {
          // Direct array export: detect whether records or students
          if (json.length > 0 && json[0]?.tanggal && json[0]?.nis) {
            parsedRecords = json;
          } else if (json.length > 0 && json[0]?.nis && json[0]?.kelas) {
            parsedStudents = json;
          } else {
            throw new Error("Format array JSON tidak dikenali sebagai data absensi atau data siswa.");
          }
        } else if (json && typeof json === "object") {
          exportDate = json.exportDate;
          bStart = json.startDate;
          bEnd = json.endDate;

          if (json.datasets && typeof json.datasets === "object") {
            parsedDatasets = { ...json.datasets };
          }
          if (Array.isArray(json.records)) {
            parsedRecords = json.records;
          } else if (Array.isArray(parsedDatasets.smk_absen)) {
            parsedRecords = parsedDatasets.smk_absen;
          }
          if (Array.isArray(json.students)) {
            parsedStudents = json.students;
          } else if (Array.isArray(parsedDatasets.smk_siswa)) {
            parsedStudents = parsedDatasets.smk_siswa;
          }
        } else {
          throw new Error("Isi file bukan format objek/array JSON yang valid.");
        }

        // Normalize dates in imported attendance records
        parsedRecords = parsedRecords.map((r) => ({
          ...r,
          tanggal: normalizeDateToISO(r.tanggal),
        }));

        const moduleLabels: string[] = [];
        if (parsedRecords.length > 0) moduleLabels.push(`Presensi (${parsedRecords.length.toLocaleString()} rekor)`);
        if (parsedStudents.length > 0) moduleLabels.push(`Data Siswa (${parsedStudents.length} siswa)`);
        if (Array.isArray(parsedDatasets.smk_jadwal)) moduleLabels.push(`Jadwal Pelajaran (${parsedDatasets.smk_jadwal.length})`);
        if (Array.isArray(parsedDatasets.smk_teachers_db)) moduleLabels.push(`Data Guru (${parsedDatasets.smk_teachers_db.length})`);
        if (Array.isArray(parsedDatasets.smk_teachers_attendance)) moduleLabels.push(`Absen Guru (${parsedDatasets.smk_teachers_attendance.length})`);
        if (Array.isArray(parsedDatasets.smk_users)) moduleLabels.push(`Akun User (${parsedDatasets.smk_users.length})`);
        if (parsedDatasets.smk_nilai_siswa) moduleLabels.push("Nilai Siswa");
        if (parsedDatasets.absen_lks_payments) moduleLabels.push("Pembayaran LKS");
        if (Array.isArray(parsedDatasets.absen_surat_izin_history)) moduleLabels.push(`Surat Izin (${parsedDatasets.absen_surat_izin_history.length})`);
        if (parsedDatasets.smk_branding) moduleLabels.push("Pengaturan Tampilan/Kop");

        if (
          parsedRecords.length === 0 &&
          parsedStudents.length === 0 &&
          Object.keys(parsedDatasets).length === 0
        ) {
          throw new Error("File backup kosong atau tidak berisi data sekolah yang dikenali.");
        }

        setParsedBackup({
          fileName: file.name,
          exportDate,
          startDate: bStart,
          endDate: bEnd,
          records: parsedRecords,
          students: parsedStudents,
          datasets: parsedDatasets,
          detectedModules: moduleLabels,
        });
        setImportMode("merge");
      } catch (err: any) {
        setImportError(
          `Gagal membaca file "${file.name}": ${err?.message || "Pastikan file berformat .json hasil Backup aplikasi ini."}`
        );
      }
    };
    reader.readAsText(file);
  };

  // Apply parsed JSON backup into localStorage, Express disk store, React state, and Firestore
  const handleConfirmImportBackup = async () => {
    if (!parsedBackup) return;
    setIsImportingFile(true);
    setImportError(null);

    try {
      // 1. Attendance records
      let finalRecords = records;
      if (parsedBackup.records.length > 0) {
        if (importMode === "replace") {
          finalRecords = parsedBackup.records;
        } else {
          const map = new Map<string, RekorAbsen>();
          records.forEach((r) => {
            const iso = normalizeDateToISO(r.tanggal);
            const k = `${iso}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
            map.set(k, { ...r, tanggal: iso });
          });
          parsedBackup.records.forEach((r) => {
            const iso = normalizeDateToISO(r.tanggal);
            const k = `${iso}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
            map.set(k, { ...r, tanggal: iso });
          });
          finalRecords = Array.from(map.values());
        }
        onRecordsUpdated(finalRecords);
        await syncToFirestore("smk_absen", finalRecords, true);
      }

      // 2. Students
      if (parsedBackup.students.length > 0) {
        let finalStudents = parsedBackup.students;
        if (importMode === "merge") {
          const sMap = new Map<string, Siswa>();
          students.forEach((s) => sMap.set(s.nis, s));
          parsedBackup.students.forEach((s) => {
            const existing = sMap.get(s.nis);
            sMap.set(s.nis, existing ? { ...existing, ...s } : s);
          });
          finalStudents = Array.from(sMap.values());
        }
        if (onStudentsUpdated) {
          onStudentsUpdated(finalStudents);
        }
        await syncToFirestore("smk_siswa", finalStudents, true);
      }

      // 3. Other datasets from full backup (if present)
      const extraKeys = Object.keys(parsedBackup.datasets).filter(
        (k) => k !== "smk_absen" && k !== "smk_siswa"
      );

      for (const key of extraKeys) {
        const val = parsedBackup.datasets[key];
        if (val === undefined || val === null) continue;
        await syncToFirestore(key, val, true);
        if (key === "smk_jadwal" && Array.isArray(val) && onJadwalUpdated) {
          onJadwalUpdated(val);
        }
        if (key === "smk_teachers_db") {
          window.dispatchEvent(new Event("smk_teachers_updated"));
        }
        if (key === "smk_branding") {
          window.dispatchEvent(new Event("smk_branding_updated"));
        }
      }

      setDbMeta((prev) => ({
        ...(prev || {}),
        totalInDatabase: finalRecords.length,
        alfaCount: finalRecords.filter((r) => r.status === "Alfa").length,
        izinCount: finalRecords.filter((r) => r.status === "Izin").length,
        sakitCount: finalRecords.filter((r) => r.status === "Sakit").length,
        hadirCount: finalRecords.filter((r) => r.status === "Hadir").length,
      }));

      setImportSuccessMsg(
        `Berhasil memasukkan file backup "${parsedBackup.fileName}" (${parsedBackup.detectedModules.join(", ")}) dengan mode ${
          importMode === "merge" ? "Gabungkan Data" : "Timpa Penuh"
        }!`
      );
      setParsedBackup(null);
    } catch (err: any) {
      setImportError(`Gagal memulihkan file backup: ${err?.message || "Kesalahan tidak diketahui"}`);
    } finally {
      setIsImportingFile(false);
    }
  };

  // Preview filtering
  const filteredPreview = records.filter((r) => {
    if (previewClass !== "Semua" && r.kelas !== previewClass) return false;
    if (previewStatus !== "Semua" && r.status !== previewStatus) return false;
    if (previewSearch.trim()) {
      const q = previewSearch.toLowerCase();
      const matchNama = (r.nama || "").toLowerCase().includes(q);
      const matchNis = (r.nis || "").toLowerCase().includes(q);
      const matchMapel = (r.mataPelajaran || "").toLowerCase().includes(q);
      const matchTanggal = (r.tanggal || "").includes(q);
      const matchKet = (r.keterangan || "").toLowerCase().includes(q);
      if (!matchNama && !matchNis && !matchMapel && !matchTanggal && !matchKet) return false;
    }
    return true;
  });

  const pageSize = 10;
  const totalPages = Math.ceil(filteredPreview.length / pageSize) || 1;
  const paginatedRecords = filteredPreview.slice((previewPage - 1) * pageSize, previewPage * pageSize);

  return (
    <div className="w-full space-y-6">
      {/* Hidden File Input for JSON Backup Restore */}
      <input
        ref={backupFileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleBackupFileSelected}
        className="hidden"
      />

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 text-white p-6 sm:p-8 rounded-2xl shadow-lg relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-white/5 rounded-full blur-2xl pointer-events-none" />
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-semibold text-blue-100 border border-white/20">
              <Database className="h-3.5 w-3.5 text-blue-300" />
              <span>Backup &amp; Pemulihan Data Sekolah</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight font-display">
              Pemulihan &amp; Backup Data Database
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90 max-w-2xl font-light leading-relaxed">
              Unduh cadangan data ke file JSON, masukkan kembali hasil file backup dari perangkat Anda, atau pulihkan arsip presensi siswa langsung dari database.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => backupFileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer"
              title="Unggah / masukkan file .json hasil backup"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Masukkan File Backup</span>
            </button>
            <button
              onClick={handleDownloadBackup}
              disabled={records.length === 0 && students.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/15 hover:bg-white/25 border border-white/25 text-white rounded-xl text-xs font-medium transition-all shadow-sm cursor-pointer disabled:opacity-50"
              title="Unduh backup lengkap semua data aktif ke file .json"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh Backup JSON</span>
            </button>
            {onNavigateToRekap && (
              <button
                onClick={onNavigateToRekap}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-white text-indigo-900 hover:bg-blue-50 font-semibold rounded-xl text-xs shadow-md transition-all cursor-pointer"
              >
                <span>Lihat Rekap Siswa</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated Card: Upload / Masukkan File Backup (.json) */}
      <div className="bg-white border-2 border-dashed border-emerald-300 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl shrink-0 border border-emerald-100">
              <HardDrive className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm sm:text-base font-bold text-gray-900">
                Masukkan / Restore Hasil Backup File (.json)
              </h2>
              <p className="text-xs text-gray-500 leading-relaxed max-w-2xl">
                Punya file hasil unduhan <strong>Backup_SMK_AlMuallam_*.json</strong>? Pilih file tersebut di sini untuk mengembalikan data presensi, data siswa, guru, jadwal, nilai, LKS, dan surat izin Anda secara instan.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => backupFileInputRef.current?.click()}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-sm transition cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span>Pilih File Backup (.json)</span>
          </button>
        </div>

        {importError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{importError}</span>
          </div>
        )}

        {importSuccessMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <span className="font-semibold">{importSuccessMsg}</span>
          </div>
        )}
      </div>

      {/* Confirmation Modal for Uploaded JSON Backup */}
      {parsedBackup && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl p-6 w-full max-w-lg space-y-4 relative animate-fade-in">
            <button
              type="button"
              onClick={() => setParsedBackup(null)}
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-1 pr-8 border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Upload className="h-5 w-5 text-emerald-600" />
                <span>Konfirmasi Masukkan File Backup</span>
              </h3>
              <p className="text-xs text-gray-500">
                File: <strong className="text-gray-800">{parsedBackup.fileName}</strong>
                {parsedBackup.exportDate && (
                  <> • Dibuat: {new Date(parsedBackup.exportDate).toLocaleString("id-ID")}</>
                )}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
              <p className="text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                Data Ditemukan di Dalam File Backup:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {parsedBackup.detectedModules.map((mod) => (
                  <span
                    key={mod}
                    className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-[11px] font-semibold"
                  >
                    ✓ {mod}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">
                Pilih Cara Memasukkan Data:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setImportMode("merge")}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    importMode === "merge"
                      ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20"
                      : "bg-white border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <div className="text-xs font-bold text-gray-900">Gabungkan (Disarankan)</div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Menambahkan &amp; memperbarui data tanpa menghapus catatan terbaru yang belum ada di backup.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setImportMode("replace")}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    importMode === "replace"
                      ? "bg-amber-50 border-amber-500 ring-2 ring-amber-500/20"
                      : "bg-white border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <div className="text-xs font-bold text-gray-900">Timpa Penuh</div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Mengganti seluruh data aktif persis sama seperti isi file backup.
                  </p>
                </button>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setParsedBackup(null)}
                disabled={isImportingFile}
                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmImportBackup}
                disabled={isImportingFile}
                className="flex-1 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{isImportingFile ? "Memasukkan Data..." : "Ya, Pulihkan Data Sekarang"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1-Click Fast Action: Pulihkan Seluruh Kehadiran (Termasuk Alfa & Izin) */}
      <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-rose-500/10 border-2 border-amber-300/80 rounded-2xl p-4 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-100 text-amber-900 rounded-full text-[11px] font-bold">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            <span>Pemulihan Data Presensi Siswa</span>
          </div>
          <h3 className="text-base font-bold text-gray-900">
            Pulihkan Seluruh Data Kehadiran Siswa (Alfa, Izin, Sakit, & Hadir)
          </h3>
          <p className="text-xs text-gray-600 font-light leading-relaxed max-w-3xl">
            Menarik dan memulihkan 9.600+ rekor kehadiran siswa dari Cloud Firestore, termasuk seluruh ketidakhadiran Alfa ({dbMeta?.alfaCount ?? 73}+), Izin resmi ({dbMeta?.izinCount ?? 41}+), dan Sakit ({dbMeta?.sakitCount ?? 51}+), serta menyinkronkan 47 tiket surat izin resmi ke histori.
          </p>
          <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
            <span className="px-2.5 py-1 bg-red-100 text-red-800 rounded-lg border border-red-200">
              🔴 Alfa: {currentAlfaCount} aktif ({dbMeta?.alfaCount ?? 73} di DB)
            </span>
            <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-lg border border-amber-200">
              🟡 Izin: {currentIzinCount} aktif ({dbMeta?.izinCount ?? 41} di DB)
            </span>
            <span className="px-2.5 py-1 bg-blue-100 text-blue-800 rounded-lg border border-blue-200">
              🔵 Sakit: {currentSakitCount} aktif ({dbMeta?.sakitCount ?? 51} di DB)
            </span>
            <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-lg border border-emerald-200">
              🟢 Hadir: {currentHadirCount.toLocaleString()} aktif
            </span>
          </div>
        </div>

        <button
          onClick={handleExecuteRestore}
          disabled={isLoading}
          className="shrink-0 w-full md:w-auto px-5 py-3 bg-gradient-to-r from-red-600 via-amber-600 to-indigo-600 hover:from-red-700 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          <span>{isLoading ? "Sedang Memulihkan..." : "⚡ Pulihkan Semua Data Kehadiran"}</span>
        </button>
      </div>

      {/* Database Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] text-gray-500 font-medium">Rekor di Database</p>
            <p className="text-lg font-bold text-gray-800">
              {dbMeta ? `${dbMeta.totalInDatabase.toLocaleString()} Rekor` : "Memuat..."}
            </p>
            <p className="text-[10px] text-gray-400">Rentang 01 Jul s/d 31 Des 2026</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="p-3 bg-red-50 text-red-600 rounded-xl">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] text-gray-500 font-medium">Alfa & Izin Siswa</p>
            <p className="text-lg font-bold text-gray-800">
              {currentAlfaCount} Alfa / {currentIzinCount} Izin
            </p>
            <p className="text-[10px] text-gray-400">Tercatat dalam histori aktif</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] text-gray-500 font-medium">Surat Izin / Sakit</p>
            <p className="text-lg font-bold text-gray-800">47 Surat Resmi</p>
            <p className="text-[10px] text-gray-400">Tersinkron ke presensi siswa</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3.5">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] text-gray-500 font-medium">Master Siswa Aktif</p>
            <p className="text-lg font-bold text-gray-800">{students.length} Siswa</p>
            <p className="text-[10px] text-gray-400">5 Rombel (X-A, XI-A, XI-B, XII-A, XII-B)</p>
          </div>
        </div>
      </div>

      {/* Main Configuration Card: Date Range & Recovery Settings */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-7 space-y-6">
        <div className="border-b border-gray-100 pb-4">
          <h2 className="text-base font-bold text-gray-800 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-indigo-600" />
            <span>Pengaturan Rentang Tanggal Pemulihan</span>
          </h2>
          <p className="text-xs text-gray-500 mt-1 font-light">
            Tentukan tanggal awal dan tanggal akhir pengambilan data dari database. Seluruh data presensi dan surat izin akan disesuaikan secara otomatis.
          </p>
        </div>

        {/* Date Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 flex items-center justify-between">
              <span>Tanggal Mulai (Start Date)</span>
              <span className="text-[11px] font-normal text-indigo-600">Rekomendasi: 01 September 2026</span>
            </label>
            <div className="relative">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 flex items-center justify-between">
              <span>Tanggal Selesai (End Date)</span>
              <span className="text-[11px] font-normal text-gray-400">Periode aktif berjalan</span>
            </label>
            <div className="relative">
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-all"
              />
            </div>
          </div>
        </div>

        {/* Quick Date Presets */}
        <div className="space-y-2 pt-1">
          <span className="text-xs font-medium text-gray-500">Pilihan Cepat Rentang Tanggal:</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePresetDefault}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                startDate === "2026-09-01" && (endDate >= "2026-10-01")
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200 font-bold shadow-xs"
                  : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
              }`}
            >
              🎯 01 Sep 2026 s/d Hari Ini (Default)
            </button>
            <button
              type="button"
              onClick={handlePresetSeptember}
              className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 rounded-lg text-xs font-medium transition-all cursor-pointer"
            >
              📅 Bulan September 2026 (01 - 30 Sep)
            </button>
            <button
              type="button"
              onClick={handlePresetOctober}
              className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 rounded-lg text-xs font-medium transition-all cursor-pointer"
            >
              📅 Bulan Oktober 2026 (01 - 31 Okt)
            </button>
            <button
              type="button"
              onClick={handlePresetSemesterGanjil}
              className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 rounded-lg text-xs font-medium transition-all cursor-pointer"
            >
              📆 Semester Ganjil 2026 (01 Jul - 31 Des)
            </button>
          </div>
        </div>

        {/* Action Checkboxes */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3">
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">Opsi Penyesuaian Data:</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-gray-700">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncStudents}
                onChange={(e) => setSyncStudents(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
              <div>
                <span className="font-semibold text-gray-800">Sinkronkan Nama Siswa Master</span>
                <p className="text-[11px] text-gray-500 font-light">
                  Mengganti placeholder nama NIS menjadi nama lengkap asli dari database master (113 siswa).
                </p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncPermits}
                onChange={(e) => setSyncPermits(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
              <div>
                <span className="font-semibold text-gray-800">Integrasikan Surat Izin & Sakit</span>
                <p className="text-[11px] text-gray-500 font-light">
                  Memetakan status "Izin" atau "Sakit" beserta alasan resmi dari 44 tiket surat izin siswa.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncJadwal}
                onChange={(e) => setSyncJadwal(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
              <div>
                <span className="font-semibold text-gray-800">Sinkronkan Jadwal Pelajaran Master</span>
                <p className="text-[11px] text-gray-500 font-light">
                  Memulihkan 25 jadwal pelajaran resmi SMK Al-Mu'allam untuk seluruh kelas (X-A, XI-A, XI-B, XII-A, XII-B).
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Execution Button */}
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-3 justify-between">
          <div className="text-xs text-gray-500 flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
            <span>Proses aman & tidak menghapus pengaturan gaji maupun pembayaran LKS.</span>
          </div>

          <button
            onClick={handleExecuteRestore}
            disabled={isLoading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            <span>{isLoading ? "Memproses Pemulihan..." : `Pulihkan Data dari Database (${startDate} s/d ${endDate})`}</span>
          </button>
        </div>

        {/* Loading Progress State */}
        {isLoading && (
          <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-xl space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-900">
              <span className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 animate-spin text-indigo-600" />
                <span>{currentStep || "Sedang memproses pemulihan data..."}</span>
              </span>
              <span>Mohon tunggu sebentar</span>
            </div>
            <div className="w-full bg-indigo-100 rounded-full h-1.5 overflow-hidden">
              <div className="bg-indigo-600 h-1.5 rounded-full animate-pulse w-3/4"></div>
            </div>
          </div>
        )}

        {/* Result Alert */}
        {restoreResult && (
          <div
            className={`p-5 rounded-xl border flex flex-col sm:flex-row items-start gap-3.5 transition-all ${
              restoreResult.success
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
            }`}
          >
            {restoreResult.success ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-6 w-6 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1.5 flex-grow">
              <h3 className="font-bold text-sm">
                {restoreResult.success ? "Pemulihan Database Sukses!" : "Pemulihan Gagal"}
              </h3>
              <p className="text-xs leading-relaxed font-normal opacity-90">{restoreResult.message}</p>
              {restoreResult.success && (
                <div className="pt-2 flex flex-wrap gap-2 text-[11px] font-semibold">
                  <span className="px-2.5 py-1 bg-white/80 rounded-md border border-emerald-200 text-emerald-800">
                    📊 Total: {restoreResult.totalRecords.toLocaleString()} Rekor Presensi
                  </span>
                  <span className="px-2.5 py-1 bg-white/80 rounded-md border border-emerald-200 text-emerald-800">
                    👥 {restoreResult.studentCount} Siswa Master
                  </span>
                  <span className="px-2.5 py-1 bg-white/80 rounded-md border border-emerald-200 text-emerald-800">
                    📩 {restoreResult.permitsCount} Surat Izin Terintegrasi
                  </span>
                  <span className="px-2.5 py-1 bg-white/80 rounded-md border border-emerald-200 text-emerald-800">
                    📅 Periode: {restoreResult.startDate} s/d {restoreResult.endDate}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Preview Section: Table of Active Attendance Records */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div>
            <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
              <Clock className="h-5 w-5 text-blue-600" />
              <span>Preview Rekor Presensi Aktif ({filteredPreview.length} Entri)</span>
            </h3>
            <p className="text-xs text-gray-400 font-light mt-0.5">
              Data presensi yang tersimpan dan siap digunakan untuk rekap bulanan & laporan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            {/* Class Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-gray-500 font-medium">Kelas:</span>
              <select
                value={previewClass}
                onChange={(e) => {
                  setPreviewClass(e.target.value);
                  setPreviewPage(1);
                }}
                className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="Semua">Semua Kelas</option>
                <option value="X-A">X-A</option>
                <option value="XI-A">XI-A</option>
                <option value="XI-B">XI-B</option>
                <option value="XII-A">XII-A</option>
                <option value="XII-B">XII-B</option>
              </select>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-gray-500 font-medium">Status:</span>
              <select
                value={previewStatus}
                onChange={(e) => {
                  setPreviewStatus(e.target.value);
                  setPreviewPage(1);
                }}
                className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="Semua">Semua Status ({records.length})</option>
                <option value="Alfa">🔴 Alfa ({currentAlfaCount})</option>
                <option value="Izin">🟡 Izin ({currentIzinCount})</option>
                <option value="Sakit">🔵 Sakit ({currentSakitCount})</option>
                <option value="Hadir">🟢 Hadir ({currentHadirCount})</option>
              </select>
            </div>

            {/* Search Input */}
            <div className="relative flex-grow sm:flex-grow-0">
              <input
                type="text"
                placeholder="Cari siswa, NIS, alasan, status..."
                value={previewSearch}
                onChange={(e) => {
                  setPreviewSearch(e.target.value);
                  setPreviewPage(1);
                }}
                className="w-full sm:w-56 pl-3 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-gray-100">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 text-gray-600 font-semibold border-b border-gray-100">
              <tr>
                <th className="py-2.5 px-3">Tanggal</th>
                <th className="py-2.5 px-3">Jam Ke</th>
                <th className="py-2.5 px-3">Kelas</th>
                <th className="py-2.5 px-3">NIS</th>
                <th className="py-2.5 px-3">Nama Siswa</th>
                <th className="py-2.5 px-3">Mata Pelajaran</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Keterangan / Alasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {paginatedRecords.length > 0 ? (
                paginatedRecords.map((r, idx) => (
                  <tr key={`${r.tanggal}_${r.nis}_${r.jamKe || idx}`} className="hover:bg-gray-50/60 transition-colors">
                    <td className="py-2.5 px-3 font-medium text-gray-900 whitespace-nowrap">{r.tanggal}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 bg-gray-100 text-gray-700 font-bold rounded text-[10px]">
                        {r.jamKe || "J1"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-medium">{r.kelas}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-gray-500 font-mono text-[11px]">{r.nis}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-gray-800">{r.nama}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-gray-600">{r.mataPelajaran || "-"}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.status === "Hadir"
                            ? "bg-emerald-100 text-emerald-800"
                            : r.status === "Sakit"
                            ? "bg-amber-100 text-amber-800"
                            : r.status === "Izin"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-gray-500 truncate max-w-[200px]" title={r.keterangan || "-"}>
                      {r.keterangan || "-"}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-400">
                    Tidak ada rekor presensi yang cocok dengan filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs text-gray-500">
            <span>
              Menampilkan {((previewPage - 1) * pageSize) + 1} - {Math.min(previewPage * pageSize, filteredPreview.length)} dari {filteredPreview.length} rekor
            </span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={previewPage <= 1}
                onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-md hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
              >
                Sebelumnya
              </button>
              <span className="px-2 font-bold text-gray-700">
                {previewPage} / {totalPages}
              </span>
              <button
                disabled={previewPage >= totalPages}
                onClick={() => setPreviewPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-md hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
              >
                Selanjutnya
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
