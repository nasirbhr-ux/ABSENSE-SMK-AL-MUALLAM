import React, { useState, useEffect, useMemo } from "react";
import { Siswa, Jadwal, AppBranding } from "../types";
import { MASTER_SMK_JADWAL } from "../data/defaultJadwal";
import { syncToFirestore, subscribeToDataset, getLocalISODate } from "../services/firebaseSync";
import {
  CreditCard,
  ClipboardList,
  Printer,
  Download,
  FileSpreadsheet,
  Search,
  Settings,
  CheckSquare,
  Square,
  Calendar,
  Clock,
  BookOpen,
  UserCheck,
  Users,
  Save,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Edit3,
  RotateCcw,
} from "lucide-react";
import QRCode from "qrcode";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

interface PerlengkapanUASManagerProps {
  students: Siswa[];
  availableClasses: string[];
  jadwalList: Jadwal[];
  branding?: AppBranding;
}

type ExamAttendanceStatus = "" | "Hadir" | "Sakit" | "Izin" | "Alfa";

interface UasConfig {
  judulUjian: string;
  semester: "Ganjil" | "Genap";
  tahunAjaran: string;
  kota: string;
  tanggalCetak: string;
  namaKepsek: string;
  nipKepsek: string;
  ketuaPanitia: string;
  prefixNomorPeserta: string;
  showTataTertib: boolean;
  showMapelSignatureTable: boolean;
  ruangPerKelas: Record<string, string>;
  customNomorPeserta: Record<string, string>; // key: nis
  attendanceBySession: Record<string, Record<string, ExamAttendanceStatus>>; // sessionKey -> { nis: status }
}

const DEFAULT_RUANG_MAP: Record<string, string> = {
  "X-A": "Ruang 01",
  "XI-A": "Ruang 02",
  "XI-B": "Ruang 03",
  "XII-A": "Ruang 04",
  "XII-B": "Ruang 05",
};

const DEFAULT_UAS_CONFIG: UasConfig = {
  judulUjian: "UJIAN AKHIR SEMESTER (UAS)",
  semester: "Ganjil",
  tahunAjaran: "2026/2027",
  kota: "Sampang",
  tanggalCetak: getLocalISODate(),
  namaKepsek: "HALILI MAULANA, M.Pd",
  nipKepsek: "20579486-001",
  ketuaPanitia: "Panitia Pelaksana UAS",
  prefixNomorPeserta: "UAS-2026",
  showTataTertib: true,
  showMapelSignatureTable: true,
  ruangPerKelas: DEFAULT_RUANG_MAP,
  customNomorPeserta: {},
  attendanceBySession: {},
};

const INDO_MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const INDO_DAYS = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

function formatIndoDate(isoStr: string): string {
  if (!isoStr) return ".................... 2026";
  const parts = isoStr.split("-");
  if (parts.length !== 3) return isoStr;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return isoStr;
  return `${d} ${INDO_MONTHS[m] || ""} ${y}`;
}

function formatIndoDayDate(isoStr: string): string {
  if (!isoStr) return "-";
  const parts = isoStr.split("-");
  if (parts.length !== 3) return isoStr;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  const dt = new Date(y, m, d);
  const dayName = isNaN(dt.getTime()) ? "" : INDO_DAYS[dt.getDay()];
  return `${dayName ? dayName + ", " : ""}${d} ${INDO_MONTHS[m] || ""} ${y}`;
}

function escapeHtml(str: string): string {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const DEFAULT_LOGO_SVG = `
<svg viewBox="0 0 100 100" style="width:44px;height:44px;flex-shrink:0;" xmlns="http://www.w3.org/2000/svg">
  <path d="M50 4 L92 22 L84 74 C78 88 64 95 50 97 C36 95 22 88 16 74 L8 22 Z" fill="#fde047" stroke="#dc2626" stroke-width="5"/>
  <path d="M50 8 L88 24 L80 72 C75 84 62 91 50 93 C38 91 25 84 20 72 L12 24 Z" fill="none" stroke="#111827" stroke-width="1.5"/>
  <rect x="46" y="34" width="8" height="32" rx="1" fill="#1d4ed8"/>
  <path d="M34 52 Q50 44 66 52 L66 64 Q50 56 34 64 Z" fill="#1e3a8a"/>
  <path d="M50 22 L54 32 L46 32 Z" fill="#dc2626"/>
  <circle cx="50" cy="48" r="7" fill="#38bdf8" stroke="#1e3a8a" stroke-width="1.5"/>
  <text x="50" y="21" text-anchor="middle" font-size="6.5" font-weight="900" fill="#111827">SMK AL MUALLAM</text>
  <text x="50" y="79" text-anchor="middle" font-size="5" font-weight="700" fill="#111827">Tlambah Karang Penang</text>
  <text x="50" y="86" text-anchor="middle" font-size="4.8" font-weight="700" fill="#111827">Sampang Madura</text>
</svg>
`;

export default function PerlengkapanUASManager({
  students,
  availableClasses,
  jadwalList,
  branding,
}: PerlengkapanUASManagerProps) {
  const [activeSubTab, setActiveSubTab] = useState<"kartu" | "daftarHadir">("kartu");
  const [config, setConfig] = useState<UasConfig>(() => {
    try {
      const saved = localStorage.getItem("smk_uas_config");
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_UAS_CONFIG,
          ...parsed,
          ruangPerKelas: { ...DEFAULT_RUANG_MAP, ...(parsed.ruangPerKelas || {}) },
          customNomorPeserta: parsed.customNomorPeserta || {},
          attendanceBySession: parsed.attendanceBySession || {},
        };
      }
    } catch (e) {
      console.warn("Gagal membaca konfigurasi UAS dari localStorage", e);
    }
    return DEFAULT_UAS_CONFIG;
  });

  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [saveNotice, setSaveNotice] = useState<string>("");

  // Kartu Ujian states
  const [kartuKelasFilter, setKartuKelasFilter] = useState<string>(availableClasses[0] || "Semua");
  const [kartuSearch, setKartuSearch] = useState<string>("");
  const [selectedNisList, setSelectedNisList] = useState<string[]>([]);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [editingStudentNis, setEditingStudentNis] = useState<string | null>(null);
  const [editingNomorDraft, setEditingNomorDraft] = useState<string>("");

  // Daftar Hadir Ujian states
  const [hadirKelas, setHadirKelas] = useState<string>(availableClasses[0] || "X-A");
  const [hadirMapel, setHadirMapel] = useState<string>("");
  const [customMapel, setCustomMapel] = useState<string>("");
  const [hadirTanggal, setHadirTanggal] = useState<string>(getLocalISODate());
  const [hadirWaktu, setHadirWaktu] = useState<string>("07.30 - 09.00 WIB");
  const [hadirPengawas, setHadirPengawas] = useState<string>("");
  const [hadirRuangOverride, setHadirRuangOverride] = useState<string>("");
  const [printBlankSignatures, setPrintBlankSignatures] = useState<boolean>(true);

  // Sync with Firestore
  useEffect(() => {
    const unsub = subscribeToDataset("smk_uas_config", (data) => {
      if (data && typeof data === "object") {
        setConfig((prev) => ({
          ...DEFAULT_UAS_CONFIG,
          ...prev,
          ...data,
          ruangPerKelas: { ...DEFAULT_RUANG_MAP, ...(data.ruangPerKelas || {}) },
          customNomorPeserta: data.customNomorPeserta || {},
          attendanceBySession: data.attendanceBySession || {},
        }));
      }
    });
    return () => unsub();
  }, []);

  const persistConfig = (next: UasConfig, notice?: string) => {
    setConfig(next);
    syncToFirestore("smk_uas_config", next, true);
    if (notice) {
      setSaveNotice(notice);
      setTimeout(() => setSaveNotice(""), 3000);
    }
  };

  // Compute class-sorted index for consistent Nomor Peserta generation
  const studentSequenceByNis = useMemo(() => {
    const byClass: Record<string, Siswa[]> = {};
    students.forEach((s) => {
      if (!byClass[s.kelas]) byClass[s.kelas] = [];
      byClass[s.kelas].push(s);
    });
    const seqMap: Record<string, number> = {};
    Object.keys(byClass).forEach((k) => {
      byClass[k]
        .slice()
        .sort((a, b) => a.nama.localeCompare(b.nama))
        .forEach((s, idx) => {
          seqMap[s.nis] = idx + 1;
        });
    });
    return seqMap;
  }, [students]);

  const getNomorPeserta = (student: Siswa): string => {
    if (config.customNomorPeserta?.[student.nis]) {
      return config.customNomorPeserta[student.nis];
    }
    const cleanKelas = (student.kelas || "X").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    const seq = String(studentSequenceByNis[student.nis] || 1).padStart(3, "0");
    return `${config.prefixNomorPeserta || "UAS-2026"}-${cleanKelas}-${seq}`;
  };

  const getRuangUjian = (kelas: string): string => {
    return config.ruangPerKelas?.[kelas] || "Ruang 01";
  };

  // Get subjects matched to a student's class (from jadwalList, with MASTER_SMK_JADWAL fallback)
  const getSubjectsForClass = (kelas: string): { mataPelajaran: string; guru: string }[] => {
    const source = jadwalList.filter((j) => j.kelas === kelas);
    const list = source.length > 0 ? source : MASTER_SMK_JADWAL.filter((j) => j.kelas === kelas);
    const seen = new Set<string>();
    const result: { mataPelajaran: string; guru: string }[] = [];
    list.forEach((item) => {
      const name = (item.mataPelajaran || "").trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        result.push({ mataPelajaran: name, guru: item.guru || "" });
      }
    });
    return result;
  };

  // Subjects available for the selected class in Daftar Hadir
  const classSubjects = useMemo(() => {
    return getSubjectsForClass(hadirKelas).map((item) => item.mataPelajaran);
  }, [jadwalList, hadirKelas]);

  // Auto-select first subject when class changes if current subject isn't in list
  useEffect(() => {
    if (classSubjects.length > 0 && (!hadirMapel || !classSubjects.includes(hadirMapel))) {
      setHadirMapel(classSubjects[0]);
    } else if (classSubjects.length === 0 && !hadirMapel) {
      setHadirMapel("Pendidikan Agama Islam");
    }
  }, [classSubjects, hadirKelas]);

  // Auto-fill Ruang Ujian from class config when hadirKelas changes
  useEffect(() => {
    setHadirRuangOverride(getRuangUjian(hadirKelas));
  }, [hadirKelas, config.ruangPerKelas]);

  // Filtered students for Kartu Ujian
  const kartuStudents = useMemo(() => {
    return students
      .filter((s) => {
        if (kartuKelasFilter !== "Semua" && s.kelas !== kartuKelasFilter) return false;
        if (kartuSearch.trim()) {
          const q = kartuSearch.toLowerCase();
          return (
            s.nama.toLowerCase().includes(q) ||
            s.nis.toLowerCase().includes(q) ||
            getNomorPeserta(s).toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.kelas !== b.kelas) return a.kelas.localeCompare(b.kelas);
        return a.nama.localeCompare(b.nama);
      });
  }, [students, kartuKelasFilter, kartuSearch, config.prefixNomorPeserta, config.customNomorPeserta]);

  // Generate QR codes for visible Kartu Ujian students
  useEffect(() => {
    let cancelled = false;
    const generateQrs = async () => {
      const updates: Record<string, string> = {};
      for (const s of kartuStudents.slice(0, 120)) {
        const noPeserta = getNomorPeserta(s);
        const qrPayload = `UAS|${noPeserta}|${s.nis}|${s.nama}|${s.kelas}`;
        try {
          const url = await QRCode.toDataURL(qrPayload, {
            width: 120,
            margin: 1,
            color: { dark: "#0f172a", light: "#ffffff" },
          });
          updates[s.nis] = url;
        } catch (e) {
          // ignore
        }
      }
      if (!cancelled) {
        setQrMap((prev) => ({ ...prev, ...updates }));
      }
    };
    if (activeSubTab === "kartu" && kartuStudents.length > 0) {
      generateQrs();
    }
    return () => {
      cancelled = true;
    };
  }, [activeSubTab, kartuStudents]);

  // Students to print for Kartu Ujian (selected or all filtered)
  const kartuTargetStudents = useMemo(() => {
    if (selectedNisList.length > 0) {
      const selectedSet = new Set(selectedNisList);
      return kartuStudents.filter((s) => selectedSet.has(s.nis));
    }
    return kartuStudents;
  }, [kartuStudents, selectedNisList]);

  const allVisibleSelected =
    kartuStudents.length > 0 && kartuStudents.every((s) => selectedNisList.includes(s.nis));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(kartuStudents.map((s) => s.nis));
      setSelectedNisList((prev) => prev.filter((nis) => !visibleSet.has(nis)));
    } else {
      const combined = new Set([...selectedNisList, ...kartuStudents.map((s) => s.nis)]);
      setSelectedNisList(Array.from(combined));
    }
  };

  const toggleSelectOne = (nis: string) => {
    setSelectedNisList((prev) =>
      prev.includes(nis) ? prev.filter((id) => id !== nis) : [...prev, nis]
    );
  };

  // Students for Daftar Hadir Ujian
  const hadirStudents = useMemo(() => {
    return students
      .filter((s) => s.kelas === hadirKelas)
      .sort((a, b) => a.nama.localeCompare(b.nama));
  }, [students, hadirKelas]);

  const effectiveMapel = hadirMapel === "__custom__" ? customMapel || "Mata Pelajaran" : hadirMapel;
  const effectiveRuang = hadirRuangOverride || getRuangUjian(hadirKelas);
  const sessionKey = `${hadirKelas}__${effectiveMapel}__${hadirTanggal}`;
  const sessionAttendance = config.attendanceBySession?.[sessionKey] || {};

  const setStudentExamStatus = (nis: string, status: ExamAttendanceStatus) => {
    const nextSession = { ...sessionAttendance, [nis]: status };
    const nextConfig: UasConfig = {
      ...config,
      attendanceBySession: {
        ...config.attendanceBySession,
        [sessionKey]: nextSession,
      },
    };
    persistConfig(nextConfig);
  };

  const markAllExamStatus = (status: ExamAttendanceStatus) => {
    const nextSession: Record<string, ExamAttendanceStatus> = {};
    hadirStudents.forEach((s) => {
      nextSession[s.nis] = status;
    });
    const nextConfig: UasConfig = {
      ...config,
      attendanceBySession: {
        ...config.attendanceBySession,
        [sessionKey]: nextSession,
      },
    };
    persistConfig(
      nextConfig,
      status === ""
        ? "Status daftar hadir direset untuk tanda tangan fisik."
        : `Semua peserta kelas ${hadirKelas} ditandai ${status}.`
    );
  };

  const attendanceCounts = useMemo(() => {
    let hadir = 0;
    let sakit = 0;
    let izin = 0;
    let alfa = 0;
    hadirStudents.forEach((s) => {
      const st = sessionAttendance[s.nis] || "";
      if (st === "Hadir") hadir++;
      else if (st === "Sakit") sakit++;
      else if (st === "Izin") izin++;
      else if (st === "Alfa") alfa++;
    });
    return {
      total: hadirStudents.length,
      hadir,
      sakit,
      izin,
      alfa,
      tidakHadir: sakit + izin + alfa,
    };
  }, [hadirStudents, sessionAttendance]);

  // Hidden iframe print helper (avoids popup blockers & works cleanly inside iframes)
  const triggerIframePrint = (htmlContent: string) => {
    const existing = document.getElementById("uas-print-iframe");
    if (existing) existing.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "uas-print-iframe";
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(htmlContent);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }, 350);
  };

  const getLogoHtml = (sizePx: number = 44) => {
    if (branding?.logoUrl) {
      return `<img src="${branding.logoUrl}" alt="Logo Sekolah" style="width:${sizePx}px;height:${sizePx}px;object-fit:contain;flex-shrink:0;" />`;
    }
    return DEFAULT_LOGO_SVG.replace(
      'style="width:44px;height:44px;flex-shrink:0;"',
      `style="width:${sizePx}px;height:${sizePx}px;flex-shrink:0;"`
    );
  };

  const getLogoPngForPdf = async (): Promise<string | null> => {
    if (branding?.logoUrl && branding.logoUrl.startsWith("data:image")) {
      return branding.logoUrl;
    }
    try {
      const svgClean = DEFAULT_LOGO_SVG.trim().replace(
        'style="width:44px;height:44px;flex-shrink:0;"',
        'width="120" height="120"'
      );
      const svgBlob = new Blob([svgClean], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      const dataUrl = await new Promise<string | null>((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = 120;
            canvas.height = 120;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(img, 0, 0, 120, 120);
              resolve(canvas.toDataURL("image/png"));
            } else {
              resolve(null);
            }
          } catch {
            resolve(null);
          } finally {
            URL.revokeObjectURL(url);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      });
      return dataUrl;
    } catch {
      return null;
    }
  };

  // ==================== PRINT & PDF: KARTU UJIAN ====================
  const handlePrintKartuUjian = async () => {
    if (kartuTargetStudents.length === 0) return;

    // Ensure QR codes exist for all target students
    const localQrMap: Record<string, string> = { ...qrMap };
    for (const s of kartuTargetStudents) {
      if (!localQrMap[s.nis]) {
        const noPeserta = getNomorPeserta(s);
        try {
          localQrMap[s.nis] = await QRCode.toDataURL(`UAS|${noPeserta}|${s.nis}|${s.nama}|${s.kelas}`, {
            width: 120,
            margin: 1,
          });
        } catch {
          // ignore
        }
      }
    }

    const includeTable = config.showMapelSignatureTable !== false;

    // 4 cards per 1 sheet of F4 (2x2 grid)
    const pages: Siswa[][] = [];
    for (let i = 0; i < kartuTargetStudents.length; i += 4) {
      pages.push(kartuTargetStudents.slice(i, i + 4));
    }

    if (includeTable) {
      // 2-panel horizontal design: 20 cm (200mm) wide x 7.1 cm (71mm) tall, 4 cards stacked vertically on F4 Portrait (215mm x 330mm)
      const pagesHtml = pages
        .map(
          (chunk) => `
        <div class="print-page">
          <div class="cards-grid-f4-portrait">
            ${chunk
              .map((s) => {
                const noPeserta = getNomorPeserta(s);
                const ruang = getRuangUjian(s.kelas);
                const qrSrc = localQrMap[s.nis] || "";
                const classMapels = getSubjectsForClass(s.kelas);
                const mapelCount = Math.max(1, classMapels.length);
                const bodyAvailPx = 198; // ~52.5mm available for tbody inside 71mm card
                const rowHeightPx = Math.max(12, Math.floor(bodyAvailPx / mapelCount));
                const mapelFontPx = mapelCount > 14 ? 6.2 : mapelCount > 12 ? 6.8 : 7.3;

                const photoHtml = s.foto
                  ? `<img src="${s.foto}" style="width:42px;height:54px;object-fit:cover;border:1px solid #334155;" />`
                  : `<div style="width:42px;height:54px;border:1px dashed #64748b;display:flex;align-items:center;justify-content:center;font-size:6px;font-weight:700;color:#64748b;text-align:center;background:#f8fafc;line-height:1.2;">PAS FOTO<br/>3 x 4</div>`;

                const mapelRowsHtml = classMapels
                  .map(
                    (m, idx) => `
                    <tr style="height:${rowHeightPx}px;">
                      <td style="text-align:center;width:18px;font-weight:600;">${idx + 1}</td>
                      <td style="font-weight:600;padding-left:4px;">${escapeHtml(m.mataPelajaran)}</td>
                      <td style="width:74px;font-family:monospace;color:#64748b;font-size:6.2px;padding:0 5px;text-align:${
                        (idx + 1) % 2 === 1 ? "left" : "right"
                      };">${idx + 1}...........</td>
                    </tr>
                  `
                  )
                  .join("");

                return `
                <div class="wide-f4-card">
                  <div class="left-panel">
                    <div>
                      <div class="card-kop">
                        ${getLogoHtml(26)}
                        <div class="kop-text">
                          <div class="kop-yayasan">YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”</div>
                          <div class="kop-sekolah">${escapeHtml(branding?.kopSekolah || "SMK AL MUALLAM")}</div>
                          <div class="kop-akred">TERAKREDITASI • NPSN : 20579486 • NSS : 322052713025</div>
                          <div class="kop-alamat">${escapeHtml(branding?.kopAlamat || "Dusun Tlambah, Kec. Karangpenang, Kab. Sampang")}</div>
                        </div>
                      </div>

                      <div class="card-banner">
                        <div class="banner-title">KARTU PESERTA ${escapeHtml(config.judulUjian)}</div>
                        <div class="banner-sub">SEMESTER ${escapeHtml(config.semester.toUpperCase())} TAHUN PELAJARAN ${escapeHtml(config.tahunAjaran)}</div>
                      </div>

                      <div class="card-body">
                        <div class="info-col">
                          <table class="info-table">
                            <tr><td class="lbl">No. Peserta</td><td class="sep">:</td><td class="val bold mono">${escapeHtml(noPeserta)}</td></tr>
                            <tr><td class="lbl">Nama</td><td class="sep">:</td><td class="val bold">${escapeHtml(s.nama)}</td></tr>
                            <tr><td class="lbl">NIS / NISN</td><td class="sep">:</td><td class="val">${escapeHtml(s.nis)}${s.nisn ? " / " + escapeHtml(s.nisn) : ""}</td></tr>
                            <tr><td class="lbl">Kelas / Ruang</td><td class="sep">:</td><td class="val bold">${escapeHtml(s.kelas)} / ${escapeHtml(ruang)}</td></tr>
                            <tr><td class="lbl">TTL</td><td class="sep">:</td><td class="val">${escapeHtml(s.tempatLahir || "Sampang")}${s.tanggalLahir ? ", " + escapeHtml(s.tanggalLahir) : ""}</td></tr>
                          </table>
                          ${
                            config.showTataTertib
                              ? `<div class="tata-tertib">
                                  <strong>Tata Tertib:</strong> 1. Kartu wajib dibawa saat ujian. 2. Hadir 15 menit sebelum mulai. 3. Dilarang membawa HP/catatan ke ruang ujian.
                                </div>`
                              : ""
                          }
                        </div>
                        <div class="media-col">
                          ${photoHtml}
                          ${qrSrc ? `<img src="${qrSrc}" style="width:36px;height:36px;margin-top:3px;border:1px solid #cbd5e1;padding:1px;" />` : ""}
                        </div>
                      </div>
                    </div>

                    <div class="card-footer">
                      <div class="panitia-note">
                        <div>Mengetahui,</div>
                        <div>Panitia Pelaksana</div>
                      </div>
                      <div class="ttd-box">
                        <div>${escapeHtml(config.kota)}, ${escapeHtml(formatIndoDate(config.tanggalCetak))}</div>
                        <div>Kepala Sekolah,</div>
                        <div class="ttd-space"></div>
                        <div class="kepsek-name">${escapeHtml(config.namaKepsek)}</div>
                        <div class="kepsek-nip">NIP. ${escapeHtml(config.nipKepsek)}</div>
                      </div>
                    </div>
                  </div>

                  <div class="right-panel">
                    <div class="right-top">
                      <div class="mapel-header">
                        <div class="mapel-title">DAFTAR MATA PELAJARAN &amp; PARAF GURU PENGAWAS</div>
                        <div class="mapel-sub">Kelas ${escapeHtml(s.kelas)} (${classMapels.length} Mapel) • ${escapeHtml(s.nama)}</div>
                      </div>
                      <table class="mapel-table" style="font-size:${mapelFontPx}px;">
                        <thead>
                          <tr>
                            <th style="width:18px;">No</th>
                            <th style="text-align:left;padding-left:4px;">Mata Pelajaran (Kelas ${escapeHtml(s.kelas)})</th>
                            <th style="width:74px;">TTD / Paraf Guru</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${mapelRowsHtml}
                        </tbody>
                      </table>
                    </div>
                    <div class="mapel-note">
                      * Ditandatangani oleh Guru Pengawas apabila siswa mengikuti ujian mata pelajaran bersangkutan.
                    </div>
                  </div>
                </div>
                `;
              })
              .join("")}
          </div>
        </div>
      `
        )
        .join("");

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <title>Cetak Kartu Peserta UAS (20 cm x 7.1 cm - F4 Portrait)</title>
          <style>
            @page { size: 215mm 330mm; margin: 10mm 7.5mm; }
            * { box-sizing: border-box; font-family: 'Segoe UI', Arial, sans-serif; }
            body { margin: 0; padding: 0; color: #0f172a; background: #fff; }
            .print-page { page-break-after: always; }
            .print-page:last-child { page-break-after: auto; }
            .cards-grid-f4-portrait {
              display: flex;
              flex-direction: column;
              align-items: center;
              gap: 4.5mm;
            }
            .wide-f4-card {
              width: 200mm;
              height: 71mm;
              border: 1.2px solid #0f172a;
              outline: 1px dashed #cbd5e1;
              outline-offset: 1mm;
              border-radius: 4px;
              display: grid;
              grid-template-columns: 43% 57%;
              break-inside: avoid;
              background: #fff;
              overflow: hidden;
            }
            .left-panel {
              padding: 5px 7px;
              border-right: 1px dashed #64748b;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              height: 100%;
            }
            .right-panel {
              padding: 5px 7px;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              height: 100%;
            }
            .right-top {
              flex: 1;
              display: flex;
              flex-direction: column;
              gap: 3px;
              min-height: 0;
            }
            .card-kop {
              display: flex;
              align-items: center;
              gap: 5px;
              border-bottom: 1.5px solid #0f172a;
              padding-bottom: 3px;
            }
            .kop-text { flex: 1; text-align: center; line-height: 1.15; }
            .kop-yayasan { font-size: 5.4px; font-weight: 800; }
            .kop-sekolah { font-size: 9.5px; font-weight: 900; margin: 0.5px 0; letter-spacing: 0.2px; }
            .kop-akred { font-size: 5px; font-weight: 700; color: #1e3a8a; }
            .kop-alamat { font-size: 4.8px; color: #334155; }
            .card-banner {
              background: #1e3a8a;
              color: #ffffff;
              text-align: center;
              padding: 3px 4px;
              margin: 3.5px 0;
              border-radius: 2.5px;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .banner-title { font-size: 7.4px; font-weight: 800; letter-spacing: 0.25px; }
            .banner-sub { font-size: 5.6px; font-weight: 600; }
            .card-body { display: flex; gap: 5px; align-items: flex-start; margin-top: 2px; }
            .info-col { flex: 1; min-width: 0; }
            .info-table { width: 100%; border-collapse: collapse; font-size: 6.8px; }
            .info-table td { padding: 1.1px 0.5px; vertical-align: top; line-height: 1.22; }
            .info-table .lbl { width: 52px; color: #334155; white-space: nowrap; }
            .info-table .sep { width: 6px; text-align: center; }
            .info-table .bold { font-weight: 700; }
            .info-table .mono { font-family: monospace; color: #1e3a8a; font-size: 7px; }
            .tata-tertib {
              margin-top: 4px;
              padding: 3px 4.5px;
              background: #f8fafc;
              border: 1px solid #cbd5e1;
              border-radius: 2.5px;
              font-size: 5.6px;
              line-height: 1.28;
              color: #334155;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .media-col { display: flex; flex-direction: column; align-items: center; width: 44px; flex-shrink: 0; }
            .card-footer {
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
              margin-top: 3px;
              padding-top: 3px;
              border-top: 1px dotted #cbd5e1;
              font-size: 6.2px;
            }
            .panitia-note { color: #475569; font-size: 5.8px; line-height: 1.2; }
            .ttd-box { text-align: left; min-width: 104px; line-height: 1.2; }
            .ttd-space { height: 14px; }
            .kepsek-name { font-weight: 800; text-decoration: underline; font-size: 6.4px; text-transform: uppercase; }
            .kepsek-nip { font-size: 5.5px; color: #334155; }
            .mapel-header {
              text-align: center;
              background: #eff6ff;
              border: 1px solid #bfdbfe;
              border-radius: 2.5px;
              padding: 2.5px 4px;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .mapel-title { font-size: 7.2px; font-weight: 800; color: #1e3a8a; letter-spacing: 0.15px; }
            .mapel-sub { font-size: 5.9px; font-weight: 600; color: #334155; margin-top: 0.5px; }
            .mapel-table {
              width: 100%;
              flex: 1;
              height: 100%;
              border-collapse: collapse;
              table-layout: fixed;
            }
            .mapel-table th, .mapel-table td {
              border: 0.8px solid #334155;
              padding: 1px 3.5px;
              line-height: 1.15;
              vertical-align: middle;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }
            .mapel-table thead tr {
              height: 16px;
            }
            .mapel-table th {
              background: #1e3a8a;
              color: #ffffff;
              font-weight: 700;
              text-align: center;
              font-size: 6.8px;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .mapel-note {
              font-size: 5.4px;
              font-style: italic;
              color: #475569;
              padding-top: 2px;
            }
          </style>
        </head>
        <body>${pagesHtml}</body>
        </html>
      `;

      triggerIframePrint(html);
      return;
    }

    // Compact 4-cards-per-F4-page mode (when showMapelSignatureTable is turned off)
    const pagesHtml = pages
      .map(
        (chunk) => `
      <div class="print-page">
        <div class="cards-grid">
          ${chunk
            .map((s) => {
              const noPeserta = getNomorPeserta(s);
              const ruang = getRuangUjian(s.kelas);
              const qrSrc = localQrMap[s.nis] || "";
              const photoHtml = s.foto
                ? `<img src="${s.foto}" style="width:50px;height:64px;object-fit:cover;border:1px solid #334155;" />`
                : `<div style="width:50px;height:64px;border:1px dashed #64748b;display:flex;align-items:center;justify-content:center;font-size:7px;color:#64748b;text-align:center;background:#f8fafc;">PAS FOTO<br/>3 x 4</div>`;

              return `
              <div class="exam-card">
                <div class="card-kop">
                  ${getLogoHtml(34)}
                  <div class="kop-text">
                    <div class="kop-yayasan">YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”</div>
                    <div class="kop-sekolah">${escapeHtml(branding?.kopSekolah || "SMK AL MUALLAM")}</div>
                    <div class="kop-akred">TERAKREDITASI • NPSN : 20579486 • NSS : 322052713025</div>
                    <div class="kop-alamat">${escapeHtml(branding?.kopAlamat || "Dusun Tlambah, Kec. Karangpenang, Kab. Sampang")}</div>
                  </div>
                </div>

                <div class="card-banner">
                  <div class="banner-title">KARTU PESERTA ${escapeHtml(config.judulUjian)}</div>
                  <div class="banner-sub">SEMESTER ${escapeHtml(config.semester.toUpperCase())} TAHUN PELAJARAN ${escapeHtml(config.tahunAjaran)}</div>
                </div>

                <div class="card-body">
                  <div class="info-col">
                    <table class="info-table">
                      <tr><td class="lbl">No. Peserta</td><td class="sep">:</td><td class="val bold">${escapeHtml(noPeserta)}</td></tr>
                      <tr><td class="lbl">Nama Siswa</td><td class="sep">:</td><td class="val bold">${escapeHtml(s.nama)}</td></tr>
                      <tr><td class="lbl">NIS / NISN</td><td class="sep">:</td><td class="val">${escapeHtml(s.nis)}${s.nisn ? " / " + escapeHtml(s.nisn) : ""}</td></tr>
                      <tr><td class="lbl">Kelas / Ruang</td><td class="sep">:</td><td class="val bold">${escapeHtml(s.kelas)} &nbsp;/&nbsp; ${escapeHtml(ruang)}</td></tr>
                      <tr><td class="lbl">TTL</td><td class="sep">:</td><td class="val">${escapeHtml(s.tempatLahir || "Sampang")}${s.tanggalLahir ? ", " + escapeHtml(s.tanggalLahir) : ""}</td></tr>
                    </table>
                    ${
                      config.showTataTertib
                        ? `<div class="tata-tertib">
                            <strong>Tata Tertib:</strong>
                            1. Kartu wajib dibawa selama ujian berlangsung.
                            2. Hadir 15 menit sebelum ujian dimulai.
                            3. Dilarang membawa alat komunikasi ke ruang ujian.
                          </div>`
                        : ""
                    }
                  </div>
                  <div class="media-col">
                    ${photoHtml}
                    ${qrSrc ? `<img src="${qrSrc}" style="width:42px;height:42px;margin-top:3px;border:1px solid #e2e8f0;padding:1px;" />` : ""}
                  </div>
                </div>

                <div class="card-footer">
                  <div class="panitia-note">
                    <div>Mengetahui,</div>
                    <div>Panitia Pelaksana</div>
                  </div>
                  <div class="ttd-box">
                    <div>${escapeHtml(config.kota)}, ${escapeHtml(formatIndoDate(config.tanggalCetak))}</div>
                    <div>Kepala Sekolah,</div>
                    <div class="ttd-space"></div>
                    <div class="kepsek-name">${escapeHtml(config.namaKepsek)}</div>
                    <div class="kepsek-nip">NIP. ${escapeHtml(config.nipKepsek)}</div>
                  </div>
                </div>
              </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `
      )
      .join("");

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Cetak Kartu Peserta UAS (F4 Portrait - 4 Kartu)</title>
        <style>
          @page { size: 215mm 330mm; margin: 12mm; }
          * { box-sizing: border-box; font-family: 'Segoe UI', Arial, sans-serif; }
          body { margin: 0; padding: 0; color: #0f172a; background: #fff; }
          .print-page { page-break-after: always; padding: 6mm 0; }
          .print-page:last-child { page-break-after: auto; }
          .cards-grid {
            display: grid;
            grid-template-columns: repeat(2, 88mm);
            justify-content: center;
            gap: 10mm;
          }
          .exam-card {
            border: 1.3px solid #0f172a;
            outline: 1px dashed #94a3b8;
            outline-offset: 1.5mm;
            padding: 6px 8px;
            border-radius: 4px;
            background: #ffffff;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            height: 114mm;
            break-inside: avoid;
          }
          .card-kop {
            display: flex;
            align-items: center;
            gap: 6px;
            border-bottom: 1.6px solid #0f172a;
            padding-bottom: 4px;
          }
          .kop-text { flex: 1; text-align: center; line-height: 1.12; }
          .kop-yayasan { font-size: 5.5px; font-weight: 800; letter-spacing: 0.15px; }
          .kop-sekolah { font-size: 10.5px; font-weight: 900; margin: 1px 0; }
          .kop-akred { font-size: 5.5px; font-weight: 700; color: #1e3a8a; }
          .kop-alamat { font-size: 5.2px; color: #334155; }
          .card-banner {
            background: #1e3a8a;
            color: #ffffff;
            text-align: center;
            padding: 3px 5px;
            margin: 4px 0;
            border-radius: 3px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .banner-title { font-size: 8.5px; font-weight: 800; letter-spacing: 0.3px; }
          .banner-sub { font-size: 6.5px; font-weight: 600; opacity: 0.95; }
          .card-body {
            display: flex;
            gap: 6px;
            align-items: flex-start;
            flex: 1;
          }
          .info-col { flex: 1; }
          .info-table { width: 100%; border-collapse: collapse; font-size: 7.5px; }
          .info-table td { padding: 1.5px 1px; vertical-align: top; }
          .info-table .lbl { width: 56px; color: #334155; }
          .info-table .sep { width: 6px; }
          .info-table .val { color: #0f172a; }
          .info-table .bold { font-weight: 700; }
          .tata-tertib {
            margin-top: 5px;
            padding: 3px 5px;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 3px;
            font-size: 6px;
            line-height: 1.25;
            color: #334155;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .media-col {
            display: flex;
            flex-direction: column;
            align-items: center;
            width: 54px;
          }
          .card-footer {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            margin-top: 6px;
            padding-top: 3px;
            border-top: 1px dotted #cbd5e1;
            font-size: 7px;
          }
          .panitia-note { color: #475569; font-size: 6.5px; }
          .ttd-box { text-align: left; min-width: 100px; }
          .ttd-space { height: 18px; }
          .kepsek-name { font-weight: 800; text-decoration: underline; font-size: 7.2px; }
          .kepsek-nip { font-size: 6px; color: #334155; }
        </style>
      </head>
      <body>${pagesHtml}</body>
      </html>
    `;

    triggerIframePrint(html);
  };

  const handleDownloadKartuPDF = async () => {
    if (kartuTargetStudents.length === 0) return;

    const includeTable = config.showMapelSignatureTable !== false;
    const logoPng = await getLogoPngForPdf();

    if (includeTable) {
      // 2-panel horizontal design: 20 cm (200mm) wide x 7.1 cm (71mm) tall, 4 cards stacked vertically on F4 Portrait (215mm x 330mm)
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: [215, 330] });
      const cardW = 200;
      const cardH = 71;
      const marginX = (215 - cardW) / 2; // 7.5mm left & right
      const marginY = 12;
      const gapY = 5.0;
      const leftW = 86;
      const rightW = cardW - leftW; // 114mm

      for (let i = 0; i < kartuTargetStudents.length; i++) {
        const s = kartuTargetStudents[i];
        const posOnPage = i % 4;
        if (i > 0 && posOnPage === 0) {
          doc.addPage([215, 330], "portrait");
        }
        const x = marginX;
        const y = marginY + posOnPage * (cardH + gapY);
        const rightX = x + leftW;

        // Outer rounded border
        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.35);
        doc.roundedRect(x, y, cardW, cardH, 1.2, 1.2);

        // Dashed vertical center divider
        doc.setDrawColor(100, 116, 139);
        doc.setLineWidth(0.24);
        (doc as any).setLineDashPattern?.([1.2, 1.2], 0);
        doc.line(rightX, y + 0.8, rightX, y + cardH - 0.8);
        (doc as any).setLineDashPattern?.([], 0);

        // Logo
        if (logoPng) {
          try {
            doc.addImage(logoPng, "PNG", x + 2.0, y + 1.6, 8.8, 8.8);
          } catch {
            // skip
          }
        }

        // Kop Sekolah (enlarged & crisp)
        const kopCenterX = x + leftW / 2 + 4.0;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(5.0);
        doc.setTextColor(15, 23, 42);
        doc.text("YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”", kopCenterX, y + 3.4, {
          align: "center",
        });
        doc.setFontSize(8.8);
        doc.text(branding?.kopSekolah || "SMK AL MUALLAM", kopCenterX, y + 6.4, {
          align: "center",
        });
        doc.setFont("helvetica", "bold");
        doc.setFontSize(4.6);
        doc.setTextColor(30, 58, 138);
        doc.text("TERAKREDITASI • NPSN : 20579486 • NSS : 322052713025", kopCenterX, y + 8.5, {
          align: "center",
        });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(4.4);
        doc.setTextColor(51, 65, 85);
        doc.text(
          (branding?.kopAlamat || "Dusun Tlambah, Kec. Karangpenang, Kab. Sampang").slice(0, 62),
          kopCenterX,
          y + 10.4,
          { align: "center" }
        );

        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.45);
        doc.line(x + 2.0, y + 11.4, rightX - 2.0, y + 11.4);

        // Dark blue rounded banner
        doc.setFillColor(30, 58, 138);
        doc.roundedRect(x + 2.0, y + 12.4, leftW - 4.0, 7.2, 0.9, 0.9, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.6);
        doc.text(`KARTU PESERTA ${config.judulUjian}`.slice(0, 48), x + leftW / 2, y + 15.5, {
          align: "center",
        });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(5.1);
        doc.text(
          `SEMESTER ${config.semester.toUpperCase()} TAHUN PELAJARAN ${config.tahunAjaran}`,
          x + leftW / 2,
          y + 18.2,
          { align: "center" }
        );

        // Identity Fields
        const noPeserta = getNomorPeserta(s);
        const ruang = getRuangUjian(s.kelas);
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(6.4);
        const infoRows: [string, string][] = [
          ["No. Peserta", noPeserta],
          ["Nama", s.nama],
          ["NIS / NISN", `${s.nis}${s.nisn ? " / " + s.nisn : ""}`],
          ["Kelas / Ruang", `${s.kelas} / ${ruang}`],
          ["TTL", `${s.tempatLahir || "Sampang"}${s.tanggalLahir ? ", " + s.tanggalLahir : ""}`],
        ];
        let curY = y + 22.8;
        infoRows.forEach(([label, value], idx) => {
          doc.setFont("helvetica", "normal");
          doc.setTextColor(51, 65, 85);
          doc.text(label, x + 2.2, curY);
          doc.setTextColor(15, 23, 42);
          doc.text(":", x + 19.5, curY);
          doc.setFont("helvetica", idx === 0 || idx === 1 || idx === 3 ? "bold" : "normal");
          if (idx === 0) doc.setTextColor(30, 58, 138);
          const wrapped = doc.splitTextToSize(value, 47);
          doc.text(wrapped[0] || value, x + 21.0, curY);
          doc.setTextColor(15, 23, 42);
          curY += 3.5;
        });

        // Photo 3x4 & QR stacked on right side of left panel
        const photoX = rightX - 15.5;
        const photoY = y + 20.6;
        if (s.foto && s.foto.startsWith("data:image")) {
          try {
            doc.addImage(s.foto, "JPEG", photoX, photoY, 13, 17);
          } catch {
            doc.setDrawColor(100, 116, 139);
            doc.rect(photoX, photoY, 13, 17);
          }
        } else {
          doc.setDrawColor(100, 116, 139);
          doc.setLineWidth(0.24);
          (doc as any).setLineDashPattern?.([1, 1], 0);
          doc.rect(photoX, photoY, 13, 17);
          (doc as any).setLineDashPattern?.([], 0);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(5.0);
          doc.setTextColor(100, 116, 139);
          doc.text("PAS FOTO", photoX + 6.5, photoY + 7.5, { align: "center" });
          doc.text("3 x 4", photoX + 6.5, photoY + 10.6, { align: "center" });
        }

        try {
          const qrDataUrl =
            qrMap[s.nis] ||
            (await QRCode.toDataURL(`UAS|${noPeserta}|${s.nis}|${s.nama}|${s.kelas}`, {
              width: 120,
              margin: 1,
            }));
          doc.addImage(qrDataUrl, "PNG", photoX + 1.0, photoY + 18.0, 11, 11);
        } catch {
          // ignore
        }

        // Tata Tertib box below TTL
        if (config.showTataTertib) {
          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.2);
          doc.roundedRect(x + 2.2, y + 39.8, leftW - 19.5, 11.2, 0.8, 0.8, "FD");
          doc.setTextColor(51, 65, 85);
          doc.setFontSize(5.0);
          const ttText = doc.splitTextToSize(
            "Tata Tertib: 1. Kartu wajib dibawa saat ujian. 2. Hadir 15 menit sebelum mulai. 3. Dilarang membawa HP/catatan ke ruang ujian.",
            leftW - 22.0
          );
          doc.text(ttText, x + 3.2, y + 43.0);
        }

        // Dotted divider above footer
        const footLineY = y + cardH - 18.2;
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.2);
        (doc as any).setLineDashPattern?.([0.8, 0.8], 0);
        doc.line(x + 2.0, footLineY, rightX - 2.0, footLineY);
        (doc as any).setLineDashPattern?.([], 0);

        // Footer left: Mengetahui, Panitia Pelaksana
        doc.setTextColor(71, 85, 105);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(5.6);
        doc.text("Mengetahui,", x + 2.2, y + cardH - 6.2);
        doc.text("Panitia Pelaksana", x + 2.2, y + cardH - 3.2);

        // Footer right: Kepala Sekolah signature
        doc.setTextColor(15, 23, 42);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(5.7);
        doc.text(`${config.kota}, ${formatIndoDate(config.tanggalCetak)}`, x + 46.5, footLineY + 3.2);
        doc.text("Kepala Sekolah,", x + 46.5, footLineY + 6.0);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.0);
        const kepsekName = (config.namaKepsek || "").toUpperCase();
        doc.text(kepsekName, x + 46.5, y + cardH - 5.6);
        const nameW = doc.getTextWidth(kepsekName);
        doc.setLineWidth(0.2);
        doc.setDrawColor(15, 23, 42);
        doc.line(x + 46.5, y + cardH - 5.0, x + 46.5 + nameW, y + cardH - 5.0);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(5.2);
        doc.text(`NIP. ${config.nipKepsek}`, x + 46.5, y + cardH - 2.8);

        // ================= RIGHT PANEL: TABEL MATA PELAJARAN & TTD GURU (FULL HEIGHT) =================
        const classMapels = getSubjectsForClass(s.kelas);
        doc.setFillColor(239, 246, 255);
        doc.setDrawColor(191, 219, 254);
        doc.setLineWidth(0.24);
        doc.roundedRect(rightX + 2.2, y + 1.8, rightW - 4.4, 8.0, 0.8, 0.8, "FD");
        doc.setTextColor(30, 58, 138);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.6);
        doc.text(
          "DAFTAR MATA PELAJARAN & PARAF GURU PENGAWAS",
          rightX + rightW / 2,
          y + 5.0,
          { align: "center" }
        );
        doc.setFont("helvetica", "normal");
        doc.setFontSize(5.4);
        doc.setTextColor(51, 65, 85);
        doc.text(
          `Kelas ${s.kelas} (${classMapels.length} Mapel) • ${s.nama}`,
          rightX + rightW / 2,
          y + 8.3,
          { align: "center" }
        );

        const tableBody = classMapels.map((m, idx) => [
          String(idx + 1),
          m.mataPelajaran,
          (idx + 1) % 2 === 1 ? `${idx + 1}............` : `               ${idx + 1}............`,
        ]);

        const mapelCount = Math.max(1, classMapels.length);
        const availBodyMm = 50.0; // stretches table right down to bottom footnote (y+10.8 -> y+65.8)
        const dynamicRowH = Math.max(3.2, Number((availBodyMm / mapelCount).toFixed(2)));
        const dynamicFontSize = mapelCount > 14 ? 5.6 : mapelCount > 12 ? 6.1 : 6.6;

        autoTable(doc, {
          startY: y + 10.6,
          margin: { left: rightX + 2.2, right: 215 - (x + cardW - 2.2) },
          tableWidth: rightW - 4.4,
          head: [["No", `Mata Pelajaran (Kelas ${s.kelas})`, "TTD / Paraf Guru"]],
          body: tableBody,
          theme: "grid",
          styles: {
            fontSize: dynamicFontSize,
            minCellHeight: dynamicRowH,
            cellPadding: { top: 0.45, right: 1.5, bottom: 0.45, left: 1.5 },
            lineColor: [51, 65, 85],
            lineWidth: 0.18,
            textColor: [15, 23, 42],
            valign: "middle",
            overflow: "ellipsize",
          },
          headStyles: {
            fillColor: [30, 58, 138],
            textColor: [255, 255, 255],
            fontStyle: "bold",
            halign: "center",
            valign: "middle",
            minCellHeight: 4.8,
            fontSize: 6.4,
            cellPadding: { top: 0.7, right: 1.5, bottom: 0.7, left: 1.5 },
          },
          columnStyles: {
            0: { halign: "center", cellWidth: 7.5 },
            1: { cellWidth: rightW - 4.4 - 33.5, fontStyle: "bold" },
            2: { cellWidth: 26, textColor: [100, 116, 139], fontSize: 5.7 },
          },
        });

        doc.setFont("helvetica", "italic");
        doc.setFontSize(5.0);
        doc.setTextColor(71, 85, 105);
        doc.text(
          "* Ditandatangani oleh Guru Pengawas apabila siswa mengikuti ujian mata pelajaran bersangkutan.",
          rightX + 2.2,
          y + cardH - 1.9
        );
      }

      const fileLabel = kartuKelasFilter === "Semua" ? "Semua_Kelas" : kartuKelasFilter;
      doc.save(`Kartu_Peserta_UAS_F4_Portrait_${fileLabel}.pdf`);
      return;
    }

    // Compact mode: 4 compact cards per F4 Portrait sheet (when table is unchecked)
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: [215, 330] });
    const cardW = 88;
    const cardH = 115;
    const marginX = 14.5;
    const marginY = 30;
    const gapX = 10;
    const gapY = 16;

    for (let i = 0; i < kartuTargetStudents.length; i++) {
      const s = kartuTargetStudents[i];
      const posOnPage = i % 4;
      if (i > 0 && posOnPage === 0) {
        doc.addPage([215, 330], "portrait");
      }
      const col = posOnPage % 2;
      const row = Math.floor(posOnPage / 2);
      const x = marginX + col * (cardW + gapX);
      const y = marginY + row * (cardH + gapY);

      // Outer border
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.45);
      doc.rect(x, y, cardW, cardH);

      // Logo if available
      if (logoPng) {
        try {
          doc.addImage(logoPng, "PNG", x + 2.5, y + 2.5, 9, 9);
        } catch {
          // skip
        }
      }

      // Kop text
      doc.setFont("helvetica", "bold");
      doc.setFontSize(4.8);
      doc.setTextColor(15, 23, 42);
      doc.text("YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”", x + cardW / 2 + 3.5, y + 4.5, {
        align: "center",
      });
      doc.setFontSize(8.5);
      doc.text(branding?.kopSekolah || "SMK AL MUALLAM", x + cardW / 2 + 3.5, y + 8.0, {
        align: "center",
      });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(4.7);
      doc.text("TERAKREDITASI • NPSN: 20579486 • NSS: 322052713025", x + cardW / 2 + 3.5, y + 10.6, {
        align: "center",
      });
      doc.setFontSize(4.5);
      doc.text(
        branding?.kopAlamat || "Dusun Tlambah, Kec. Karangpenang, Kab. Sampang",
        x + cardW / 2 + 3.5,
        y + 13.0,
        { align: "center" }
      );

      // Kop divider
      doc.setLineWidth(0.5);
      doc.line(x + 2, y + 14.5, x + cardW - 2, y + 14.5);

      // Banner
      doc.setFillColor(30, 58, 138);
      doc.rect(x + 2, y + 16, cardW - 4, 8.5, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.text(`KARTU PESERTA ${config.judulUjian}`.slice(0, 48), x + cardW / 2, y + 19.6, {
        align: "center",
      });
      doc.setFontSize(5.2);
      doc.text(
        `SEMESTER ${config.semester.toUpperCase()} TAHUN PELAJARAN ${config.tahunAjaran}`,
        x + cardW / 2,
        y + 22.8,
        { align: "center" }
      );

      // Info fields
      const noPeserta = getNomorPeserta(s);
      const ruang = getRuangUjian(s.kelas);
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(6.4);

      const rows: [string, string][] = [
        ["No. Peserta", noPeserta],
        ["Nama Siswa", s.nama],
        ["NIS / NISN", `${s.nis}${s.nisn ? " / " + s.nisn : ""}`],
        ["Kelas / Ruang", `${s.kelas} / ${ruang}`],
        ["TTL", `${s.tempatLahir || "Sampang"}${s.tanggalLahir ? ", " + s.tanggalLahir : ""}`],
      ];

      let curY = y + 30.0;
      rows.forEach(([label, value], idx) => {
        doc.setFont("helvetica", "normal");
        doc.text(label, x + 3, curY);
        doc.text(":", x + 19, curY);
        doc.setFont("helvetica", idx <= 1 || idx === 3 ? "bold" : "normal");
        const wrapped = doc.splitTextToSize(value, 40);
        doc.text(wrapped, x + 21, curY);
        curY += wrapped.length * 3.8 + 1.5;
      });

      // Photo box on right
      const photoX = x + cardW - 18;
      const photoY = y + 27.5;
      if (s.foto && s.foto.startsWith("data:image")) {
        try {
          doc.addImage(s.foto, "JPEG", photoX, photoY, 14, 18);
        } catch {
          doc.setDrawColor(100, 116, 139);
          doc.rect(photoX, photoY, 14, 18);
        }
      } else {
        doc.setDrawColor(100, 116, 139);
        doc.setLineWidth(0.28);
        doc.rect(photoX, photoY, 14, 18);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(5.2);
        doc.setTextColor(100, 116, 139);
        doc.text("PAS FOTO", photoX + 7, photoY + 8, { align: "center" });
        doc.text("3 x 4", photoX + 7, photoY + 11, { align: "center" });
      }

      // QR Code below photo
      try {
        const qrDataUrl =
          qrMap[s.nis] ||
          (await QRCode.toDataURL(`UAS|${noPeserta}|${s.nis}|${s.nama}|${s.kelas}`, {
            width: 120,
            margin: 1,
          }));
        doc.addImage(qrDataUrl, "PNG", photoX + 0.5, photoY + 19.5, 13, 13);
      } catch {
        // ignore
      }

      // Tata tertib box
      if (config.showTataTertib) {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.rect(x + 3, y + 68, cardW - 24, 17, "FD");
        doc.setTextColor(51, 65, 85);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(5.2);
        doc.text("Tata Tertib Peserta:", x + 4.5, y + 71.8);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(4.7);
        doc.text("1. Kartu wajib dibawa selama ujian berlangsung.", x + 4.5, y + 75.2);
        doc.text("2. Hadir 15 menit sebelum ujian dimulai.", x + 4.5, y + 78.6);
        doc.text("3. Dilarang membawa HP/catatan ke ruang ujian.", x + 4.5, y + 82.0);
      }

      // Footer signature
      doc.setDrawColor(203, 213, 225);
      doc.line(x + 2.5, y + 89, x + cardW - 2.5, y + 89);
      doc.setTextColor(15, 23, 42);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(5.6);
      doc.text(`${config.kota}, ${formatIndoDate(config.tanggalCetak)}`, x + 47, y + 93.5);
      doc.text("Kepala Sekolah,", x + 47, y + 97.0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.0);
      doc.text(config.namaKepsek, x + 47, y + 108.5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(5.2);
      doc.text(`NIP. ${config.nipKepsek}`, x + 47, y + 112.0);
    }

    const fileLabel = kartuKelasFilter === "Semua" ? "Semua_Kelas" : kartuKelasFilter;
    doc.save(`Kartu_Peserta_UAS_F4_Portrait_${fileLabel}.pdf`);
  };

  // ==================== PRINT, PDF & EXCEL: DAFTAR HADIR UJIAN ====================
  const handlePrintDaftarHadir = () => {
    const rowsHtml = hadirStudents
      .map((s, idx) => {
        const noPeserta = getNomorPeserta(s);
        const st = sessionAttendance[s.nis] || "";
        const isOdd = (idx + 1) % 2 === 1;
        const ttdCell = printBlankSignatures
          ? isOdd
            ? `<div style="display:flex;justify-content:space-between;"><span>${idx + 1}. ................</span><span></span></div>`
            : `<div style="display:flex;justify-content:space-between;"><span></span><span>${idx + 1}. ................</span></div>`
          : `<div style="text-align:center;font-weight:700;">${st || "-"}</div>`;

        const ketCell = printBlankSignatures
          ? ""
          : st === "Hadir"
          ? "Hadir"
          : st
          ? st
          : "";

        return `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td style="font-family:monospace;font-size:9px;">${escapeHtml(noPeserta)}</td>
            <td style="text-align:center;">${escapeHtml(s.nis)}</td>
            <td style="font-weight:600;">${escapeHtml(s.nama)}</td>
            <td style="text-align:center;">${escapeHtml(s.kelas)}</td>
            <td style="padding:5px 8px;font-size:9.5px;">${ttdCell}</td>
            <td style="text-align:center;">${escapeHtml(ketCell)}</td>
          </tr>
        `;
      })
      .join("");

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Daftar Hadir Ujian - ${escapeHtml(hadirKelas)}</title>
        <style>
          @page { size: A4 portrait; margin: 12mm 14mm; }
          * { box-sizing: border-box; font-family: 'Segoe UI', Arial, sans-serif; }
          body { margin: 0; color: #0f172a; }
          .kop {
            display: flex;
            align-items: center;
            gap: 12px;
            border-bottom: 3px double #0f172a;
            padding-bottom: 8px;
            margin-bottom: 12px;
          }
          .kop-text { flex: 1; text-align: center; line-height: 1.2; }
          .kop-yayasan { font-size: 10px; font-weight: 800; }
          .kop-sekolah { font-size: 18px; font-weight: 900; margin: 2px 0; }
          .kop-akred { font-size: 10px; font-weight: 800; }
          .kop-npsn { font-size: 9px; font-weight: 700; color: #1e3a8a; }
          .kop-alamat { font-size: 8.5px; }
          .doc-title { text-align: center; margin-bottom: 12px; }
          .doc-title h1 { font-size: 13px; margin: 0; font-weight: 800; text-transform: uppercase; }
          .doc-title p { font-size: 10.5px; margin: 2px 0 0; font-weight: 700; }
          .meta-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 4px 18px;
            font-size: 10px;
            margin-bottom: 10px;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            padding: 8px 10px;
            border-radius: 4px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .meta-row { display: flex; }
          .meta-lbl { width: 105px; font-weight: 600; }
          .meta-val { flex: 1; font-weight: 700; }
          table.data-table { width: 100%; border-collapse: collapse; font-size: 10px; }
          table.data-table th, table.data-table td {
            border: 1px solid #0f172a;
            padding: 5px 6px;
          }
          table.data-table th {
            background: #e2e8f0;
            font-weight: 800;
            text-align: center;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .summary-box {
            margin-top: 10px;
            border: 1px solid #0f172a;
            padding: 6px 10px;
            font-size: 9.5px;
            display: flex;
            justify-content: space-between;
          }
          .signatures {
            margin-top: 18px;
            display: flex;
            justify-content: space-between;
            font-size: 10px;
            break-inside: avoid;
          }
          .sig-col { width: 220px; }
          .sig-space { height: 48px; }
        </style>
      </head>
      <body>
        <div class="kop">
          ${getLogoHtml()}
          <div class="kop-text">
            <div class="kop-yayasan">YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”</div>
            <div class="kop-sekolah">${escapeHtml(branding?.kopSekolah || "SMK AL MUALLAM")}</div>
            <div class="kop-akred">TERAKREDITASI</div>
            <div class="kop-npsn">NPSN : 20579486 &nbsp;&nbsp;&nbsp; NSS : 322052713025</div>
            <div class="kop-alamat">${escapeHtml(branding?.kopAlamat || "Dusun Tlambah, Kec. Karangpenang, Kab. Sampang")}</div>
          </div>
        </div>

        <div class="doc-title">
          <h1>DAFTAR HADIR PESERTA ${escapeHtml(config.judulUjian)}</h1>
          <p>SEMESTER ${escapeHtml(config.semester.toUpperCase())} TAHUN PELAJARAN ${escapeHtml(config.tahunAjaran)}</p>
        </div>

        <div class="meta-grid">
          <div class="meta-row"><span class="meta-lbl">Mata Pelajaran</span><span class="meta-val">: ${escapeHtml(effectiveMapel)}</span></div>
          <div class="meta-row"><span class="meta-lbl">Kelas / Program</span><span class="meta-val">: ${escapeHtml(hadirKelas)}</span></div>
          <div class="meta-row"><span class="meta-lbl">Hari / Tanggal</span><span class="meta-val">: ${escapeHtml(formatIndoDayDate(hadirTanggal))}</span></div>
          <div class="meta-row"><span class="meta-lbl">Ruang Ujian</span><span class="meta-val">: ${escapeHtml(effectiveRuang)}</span></div>
          <div class="meta-row"><span class="meta-lbl">Waktu / Jam</span><span class="meta-val">: ${escapeHtml(hadirWaktu)}</span></div>
          <div class="meta-row"><span class="meta-lbl">Pengawas Ruang</span><span class="meta-val">: ${escapeHtml(hadirPengawas || ".......................................")}</span></div>
        </div>

        <table class="data-table">
          <thead>
            <tr>
              <th style="width:28px;">No</th>
              <th style="width:120px;">No. Peserta</th>
              <th style="width:62px;">NIS</th>
              <th>Nama Peserta Ujian</th>
              <th style="width:52px;">Kelas</th>
              <th style="width:165px;">${printBlankSignatures ? "Tanda Tangan" : "Status Kehadiran"}</th>
              <th style="width:72px;">Ket.</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="summary-box">
          <span>Jumlah Peserta Seharusnya: <strong>${attendanceCounts.total}</strong> orang</span>
          <span>Jumlah Hadir: <strong>${printBlankSignatures ? "........" : attendanceCounts.hadir}</strong> orang</span>
          <span>Tidak Hadir: <strong>${printBlankSignatures ? "........" : attendanceCounts.tidakHadir}</strong> orang</span>
        </div>

        <div class="signatures">
          <div class="sig-col">
            <div>Mengetahui,</div>
            <div>Kepala Sekolah</div>
            <div class="sig-space"></div>
            <div style="font-weight:800;text-decoration:underline;">${escapeHtml(config.namaKepsek)}</div>
            <div>NIP. ${escapeHtml(config.nipKepsek)}</div>
          </div>
          <div class="sig-col">
            <div>${escapeHtml(config.kota)}, ${escapeHtml(formatIndoDate(hadirTanggal))}</div>
            <div>Pengawas Ruang,</div>
            <div class="sig-space"></div>
            <div style="font-weight:800;text-decoration:underline;">${escapeHtml(hadirPengawas || "( ........................................ )")}</div>
            <div>NIP. ..............................</div>
          </div>
        </div>
      </body>
      </html>
    `;

    triggerIframePrint(html);
  };

  const handleDownloadDaftarHadirPDF = () => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

    if (branding?.logoUrl && branding.logoUrl.startsWith("data:image")) {
      try {
        doc.addImage(branding.logoUrl, "PNG", 14, 10, 18, 18);
      } catch {
        // ignore
      }
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”", 105, 13, { align: "center" });
    doc.setFontSize(15);
    doc.text(branding?.kopSekolah || "SMK AL MUALLAM", 105, 19, { align: "center" });
    doc.setFontSize(9);
    doc.text("TERAKREDITASI • NPSN: 20579486 • NSS: 322052713025", 105, 24, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(
      branding?.kopAlamat || "Dusun Tlambah, Kec. Karangpenang, Kab. Sampang",
      105,
      28.5,
      { align: "center" }
    );

    doc.setLineWidth(0.8);
    doc.line(14, 31, 196, 31);
    doc.setLineWidth(0.3);
    doc.line(14, 32.2, 196, 32.2);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(`DAFTAR HADIR PESERTA ${config.judulUjian}`, 105, 39, { align: "center" });
    doc.setFontSize(9.5);
    doc.text(
      `SEMESTER ${config.semester.toUpperCase()} TAHUN PELAJARAN ${config.tahunAjaran}`,
      105,
      44,
      { align: "center" }
    );

    // Metadata box
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "normal");
    doc.text(`Mata Pelajaran : ${effectiveMapel}`, 14, 52);
    doc.text(`Kelas / Ruang   : ${hadirKelas} / ${effectiveRuang}`, 115, 52);
    doc.text(`Hari / Tanggal  : ${formatIndoDayDate(hadirTanggal)}`, 14, 57);
    doc.text(`Waktu Ujian     : ${hadirWaktu}`, 115, 57);
    doc.text(`Pengawas Ruang : ${hadirPengawas || "...................................."}`, 14, 62);

    const bodyRows = hadirStudents.map((s, idx) => {
      const noPeserta = getNomorPeserta(s);
      const st = sessionAttendance[s.nis] || "";
      const ttdDisplay = printBlankSignatures
        ? (idx + 1) % 2 === 1
          ? `${idx + 1}. ................`
          : `                ${idx + 1}. ................`
        : st || "-";
      const ketDisplay = printBlankSignatures ? "" : st || "";
      return [String(idx + 1), noPeserta, s.nis, s.nama, s.kelas, ttdDisplay, ketDisplay];
    });

    autoTable(doc, {
      startY: 66,
      head: [
        [
          "No",
          "No. Peserta",
          "NIS",
          "Nama Peserta Ujian",
          "Kelas",
          printBlankSignatures ? "Tanda Tangan" : "Status",
          "Ket.",
        ],
      ],
      body: bodyRows,
      styles: {
        fontSize: 8,
        cellPadding: 2.2,
        lineColor: [30, 41, 59],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [30, 58, 138],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 10 },
        1: { cellWidth: 34 },
        2: { halign: "center", cellWidth: 20 },
        3: { cellWidth: 52 },
        4: { halign: "center", cellWidth: 16 },
        5: { cellWidth: 36 },
        6: { halign: "center", cellWidth: 14 },
      },
    });

    const finalY = (doc as any).lastAutoTable?.finalY || 180;
    const footerY = Math.min(finalY + 8, 255);

    doc.setFontSize(8.5);
    doc.text(
      `Jumlah Peserta: ${attendanceCounts.total}   |   Hadir: ${
        printBlankSignatures ? "......" : attendanceCounts.hadir
      }   |   Tidak Hadir: ${printBlankSignatures ? "......" : attendanceCounts.tidakHadir}`,
      14,
      footerY
    );

    const sigY = footerY + 10;
    doc.text("Mengetahui,", 18, sigY);
    doc.text("Kepala Sekolah", 18, sigY + 4.5);
    doc.setFont("helvetica", "bold");
    doc.text(config.namaKepsek, 18, sigY + 22);
    doc.setFont("helvetica", "normal");
    doc.text(`NIP. ${config.nipKepsek}`, 18, sigY + 26);

    doc.text(`${config.kota}, ${formatIndoDate(hadirTanggal)}`, 132, sigY);
    doc.text("Pengawas Ruang,", 132, sigY + 4.5);
    doc.setFont("helvetica", "bold");
    doc.text(hadirPengawas || "( ................................. )", 132, sigY + 22);
    doc.setFont("helvetica", "normal");
    doc.text("NIP. ..........................", 132, sigY + 26);

    doc.save(`Daftar_Hadir_UAS_${hadirKelas}_${effectiveMapel.replace(/\s+/g, "_")}.pdf`);
  };

  const handleDownloadDaftarHadirExcel = () => {
    const rows = hadirStudents.map((s, idx) => ({
      No: idx + 1,
      "Nomor Peserta": getNomorPeserta(s),
      NIS: s.nis,
      "Nama Peserta Ujian": s.nama,
      Kelas: s.kelas,
      "Ruang Ujian": effectiveRuang,
      "Mata Pelajaran": effectiveMapel,
      "Tanggal Ujian": formatIndoDayDate(hadirTanggal),
      Status: printBlankSignatures ? "" : sessionAttendance[s.nis] || "",
      "Tanda Tangan / Ket": "",
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Daftar Hadir ${hadirKelas}`);
    XLSX.writeFile(wb, `Daftar_Hadir_UAS_${hadirKelas}_${effectiveMapel.replace(/\s+/g, "_")}.xlsx`);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Banner + Sub-Tab Navigation */}
      <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-md border border-blue-800/60">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl border border-white/15 shrink-0">
              <ClipboardList className="h-6 w-6 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                Perlengkapan Ujian Akhir Semester (UAS)
              </h2>
              <p className="text-xs text-blue-100/85 mt-0.5">
                Cetak & kelola Kartu Peserta Ujian serta Daftar Hadir Peserta UAS secara terpadu
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSubTab("kartu")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                activeSubTab === "kartu"
                  ? "bg-white text-blue-900 shadow-md"
                  : "bg-white/10 text-white hover:bg-white/20 border border-white/15"
              }`}
            >
              <CreditCard className="h-4 w-4" />
              <span>Kartu Ujian</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab("daftarHadir")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                activeSubTab === "daftarHadir"
                  ? "bg-white text-blue-900 shadow-md"
                  : "bg-white/10 text-white hover:bg-white/20 border border-white/15"
              }`}
            >
              <UserCheck className="h-4 w-4" />
              <span>Daftar Hadir Ujian</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/30 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Settings className="h-4 w-4" />
              <span>Pengaturan UAS</span>
              {showSettings ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {saveNotice && (
          <div className="mt-3 bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
            <span>{saveNotice}</span>
          </div>
        )}
      </div>

      {/* Collapsible Exam Configuration Panel */}
      {showSettings && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Pengaturan Identitas & Ruang Ujian (UAS)</h3>
              <p className="text-[11px] text-slate-500">
                Konfigurasi ini otomatis tersinkronisasi ke Kartu Ujian dan Daftar Hadir Ujian across semua perangkat.
              </p>
            </div>
            <button
              type="button"
              onClick={() => persistConfig(config, "Pengaturan UAS berhasil disimpan!")}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan Pengaturan</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Judul Ujian</label>
              <input
                type="text"
                value={config.judulUjian}
                onChange={(e) => setConfig({ ...config, judulUjian: e.target.value })}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Semester</label>
              <select
                value={config.semester}
                onChange={(e) => setConfig({ ...config, semester: e.target.value as "Ganjil" | "Genap" })}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 font-semibold focus:ring-2 focus:ring-blue-500 outline-none bg-white"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Tahun Pelajaran</label>
              <input
                type="text"
                value={config.tahunAjaran}
                onChange={(e) => setConfig({ ...config, tahunAjaran: e.target.value })}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="2026/2027"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Prefix Nomor Peserta</label>
              <input
                type="text"
                value={config.prefixNomorPeserta}
                onChange={(e) => setConfig({ ...config, prefixNomorPeserta: e.target.value })}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 font-mono font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="UAS-2026"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Kota Tanda Tangan</label>
              <input
                type="text"
                value={config.kota}
                onChange={(e) => setConfig({ ...config, kota: e.target.value })}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Tanggal Cetak Kartu</label>
              <input
                type="date"
                value={config.tanggalCetak}
                onChange={(e) => setConfig({ ...config, tanggalCetak: e.target.value })}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Nama Kepala Sekolah</label>
              <input
                type="text"
                value={config.namaKepsek}
                onChange={(e) => setConfig({ ...config, namaKepsek: e.target.value })}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">NIP Kepala Sekolah</label>
              <input
                type="text"
                value={config.nipKepsek}
                onChange={(e) => setConfig({ ...config, nipKepsek: e.target.value })}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          {/* Room Mapping per Class */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-blue-600" />
                <span>Pembagian Ruang Ujian per Kelas</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showTataTertib}
                  onChange={(e) => setConfig({ ...config, showTataTertib: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Tampilkan Tata Tertib Peserta di Kartu Ujian</span>
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {availableClasses.map((kls) => (
                <div key={kls} className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  <div className="text-[11px] font-extrabold text-slate-700 mb-1">Kelas {kls}</div>
                  <input
                    type="text"
                    value={config.ruangPerKelas?.[kls] || ""}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        ruangPerKelas: {
                          ...config.ruangPerKelas,
                          [kls]: e.target.value,
                        },
                      })
                    }
                    placeholder="Ruang 01"
                    className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 1: KARTU UJIAN ==================== */}
      {activeSubTab === "kartu" && (
        <div className="space-y-4">
          {/* Controls & Batch Actions */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Filter Kelas</label>
                <select
                  value={kartuKelasFilter}
                  onChange={(e) => setKartuKelasFilter(e.target.value)}
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl px-3 py-2.5 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Semua">Semua Kelas ({students.length} Siswa)</option>
                  {availableClasses.map((kls) => (
                    <option key={kls} value={kls}>
                      Kelas {kls} ({students.filter((s) => s.kelas === kls).length} Siswa)
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Cari Nama / NIS / No. Peserta
                </label>
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={kartuSearch}
                    onChange={(e) => setKartuSearch(e.target.value)}
                    placeholder="Ketik nama siswa atau NIS..."
                    className="w-full text-xs border border-slate-300 rounded-xl pl-9 pr-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="sm:col-span-5 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={toggleSelectAllVisible}
                  className="px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {allVisibleSelected ? (
                    <CheckSquare className="h-4 w-4 text-blue-600" />
                  ) : (
                    <Square className="h-4 w-4 text-slate-500" />
                  )}
                  <span>
                    {allVisibleSelected
                      ? "Batal Pilih"
                      : `Pilih Semua (${kartuStudents.length})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintKartuUjian}
                  disabled={kartuTargetStudents.length === 0}
                  className="px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>
                    Cetak {selectedNisList.length > 0 ? `${kartuTargetStudents.length} Terpilih` : `Semua (${kartuTargetStudents.length})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadKartuPDF}
                  disabled={kartuTargetStudents.length === 0}
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Unduh PDF</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Ditampilkan: <strong className="text-slate-900">{kartuStudents.length}</strong> kartu
                </span>
                {selectedNisList.length > 0 && (
                  <span className="text-blue-700 font-bold">
                    • {selectedNisList.length} siswa dipilih untuk dicetak
                    <button
                      type="button"
                      onClick={() => setSelectedNisList([])}
                      className="ml-2 underline text-rose-600 cursor-pointer"
                    >
                      Reset pilihan
                    </button>
                  </span>
                )}
                <label className="inline-flex items-center gap-1.5 font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.showMapelSignatureTable !== false}
                    onChange={(e) =>
                      persistConfig({ ...config, showMapelSignatureTable: e.target.checked })
                    }
                    className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Sertakan Tabel Mapel &amp; TTD Guru</span>
                </label>
              </div>
              <span className="text-slate-500 font-semibold">
                Format cetak &amp; PDF: Panjang 20 cm × Tinggi 7,1 cm (F4 Tegak 215×330mm, 4 kartu per lembar)
              </span>
            </div>
          </div>

          {/* Exam Cards Preview Grid */}
          {kartuStudents.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500 text-xs">
              Tidak ada siswa yang sesuai dengan filter pencarian.
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-4 ${
                config.showMapelSignatureTable !== false
                  ? "max-w-[940px] mx-auto"
                  : "md:grid-cols-2 max-w-[900px] mx-auto"
              }`}
            >
              {kartuStudents.map((student) => {
                const noPeserta = getNomorPeserta(student);
                const ruang = getRuangUjian(student.kelas);
                const isSelected = selectedNisList.includes(student.nis);
                const isEditingNo = editingStudentNis === student.nis;
                const classMapels = getSubjectsForClass(student.kelas);
                const showTable = config.showMapelSignatureTable !== false;

                return (
                  <div
                    key={student.nis}
                    className={`bg-white rounded-2xl border-2 transition p-3.5 sm:p-4 shadow-sm flex flex-col justify-between ${
                      isSelected ? "border-blue-600 ring-2 ring-blue-100" : "border-slate-200"
                    }`}
                  >
                    {/* Card Top Selection & Quick Edit Bar */}
                    <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-100">
                      <button
                        type="button"
                        onClick={() => toggleSelectOne(student.nis)}
                        className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-blue-600" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-400" />
                        )}
                        <span>{isSelected ? "Terpilih untuk Cetak" : "Pilih Kartu"}</span>
                      </button>

                      {isEditingNo ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingNomorDraft}
                            onChange={(e) => setEditingNomorDraft(e.target.value)}
                            className="text-[11px] font-mono border border-blue-400 rounded-lg px-2 py-1 w-36 outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const nextCustom = { ...config.customNomorPeserta };
                              if (editingNomorDraft.trim()) {
                                nextCustom[student.nis] = editingNomorDraft.trim();
                              } else {
                                delete nextCustom[student.nis];
                              }
                              persistConfig(
                                { ...config, customNomorPeserta: nextCustom },
                                `Nomor peserta ${student.nama} diperbarui.`
                              );
                              setEditingStudentNis(null);
                            }}
                            className="px-2 py-1 bg-blue-600 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingStudentNis(null)}
                            className="px-2 py-1 bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStudentNis(student.nis);
                            setEditingNomorDraft(noPeserta);
                          }}
                          className="text-[11px] text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Ubah No. Peserta</span>
                        </button>
                      )}
                    </div>

                    {/* Visual Card Preview */}
                    <div
                      className={`border-[1.5px] border-slate-900 rounded-lg bg-white text-slate-900 ${
                        showTable
                          ? "grid grid-cols-1 xl:grid-cols-12"
                          : "p-3 space-y-2.5"
                      }`}
                    >
                      {/* Left / Main Identity Panel */}
                      <div
                        className={
                          showTable
                            ? "xl:col-span-5 p-3 xl:border-r xl:border-dashed xl:border-slate-400 flex flex-col justify-between space-y-2.5"
                            : "space-y-2.5"
                        }
                      >
                        <div className="space-y-2.5">
                          {/* Kop Sekolah Mini */}
                          <div className="flex items-center gap-2.5 pb-1.5 border-b-2 border-slate-900">
                            {branding?.logoUrl ? (
                              <img
                                src={branding.logoUrl}
                                alt="Logo"
                                className="w-10 h-10 object-contain shrink-0"
                              />
                            ) : (
                              <div
                                className="shrink-0"
                                dangerouslySetInnerHTML={{ __html: DEFAULT_LOGO_SVG }}
                              />
                            )}
                            <div className="flex-1 text-center leading-tight">
                              <p className="text-[7px] font-extrabold uppercase tracking-tight">
                                YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”
                              </p>
                              <p className="text-xs sm:text-sm font-black uppercase tracking-tight">
                                {branding?.kopSekolah || "SMK AL MUALLAM"}
                              </p>
                              <p className="text-[7px] font-bold text-blue-900">
                                TERAKREDITASI • NPSN : 20579486 • NSS : 322052713025
                              </p>
                              <p className="text-[6.5px] text-slate-600">
                                {branding?.kopAlamat || "Dusun Tlambah, Kec. Karangpenang, Kab. Sampang"}
                              </p>
                            </div>
                          </div>

                          {/* Exam Banner */}
                          <div className="bg-blue-900 text-white text-center py-1 px-2 rounded">
                            <p className="text-[10px] font-extrabold uppercase tracking-wide">
                              KARTU PESERTA {config.judulUjian}
                            </p>
                            <p className="text-[8px] font-semibold text-blue-100">
                              SEMESTER {config.semester.toUpperCase()} TAHUN PELAJARAN {config.tahunAjaran}
                            </p>
                          </div>

                          {/* Body Info + Photo + QR */}
                          <div className="flex items-start gap-3">
                            <div className="flex-1 space-y-1 text-[11px]">
                              <div className="grid grid-cols-12">
                                <span className="col-span-4 text-slate-600">No. Peserta</span>
                                <span className="col-span-8 font-extrabold font-mono text-blue-950">
                                  : {noPeserta}
                                </span>
                              </div>
                              <div className="grid grid-cols-12">
                                <span className="col-span-4 text-slate-600">Nama</span>
                                <span className="col-span-8 font-bold">: {student.nama}</span>
                              </div>
                              <div className="grid grid-cols-12">
                                <span className="col-span-4 text-slate-600">NIS / NISN</span>
                                <span className="col-span-8">
                                  : {student.nis}
                                  {student.nisn ? ` / ${student.nisn}` : ""}
                                </span>
                              </div>
                              <div className="grid grid-cols-12">
                                <span className="col-span-4 text-slate-600">Kelas / Ruang</span>
                                <span className="col-span-8 font-bold">
                                  : {student.kelas} / {ruang}
                                </span>
                              </div>
                              <div className="grid grid-cols-12">
                                <span className="col-span-4 text-slate-600">TTL</span>
                                <span className="col-span-8">
                                  : {student.tempatLahir || "Sampang"}
                                  {student.tanggalLahir ? `, ${student.tanggalLahir}` : ""}
                                </span>
                              </div>

                              {config.showTataTertib && (
                                <div className="mt-2 p-1.5 bg-slate-50 border border-slate-200 rounded text-[8.5px] leading-snug text-slate-600">
                                  <span className="font-bold text-slate-800">Tata Tertib:</span> 1. Kartu
                                  wajib dibawa saat ujian. 2. Hadir 15 menit sebelum mulai. 3. Dilarang
                                  membawa HP/catatan ke ruang ujian.
                                </div>
                              )}
                            </div>

                            <div className="flex flex-col items-center gap-1.5 shrink-0">
                              {student.foto ? (
                                <img
                                  src={student.foto}
                                  alt={student.nama}
                                  className="w-14 h-[72px] object-cover border border-slate-700 rounded-sm"
                                />
                              ) : (
                                <div className="w-14 h-[72px] border border-dashed border-slate-400 bg-slate-50 flex flex-col items-center justify-center text-[8px] font-bold text-slate-400 text-center">
                                  <span>PAS FOTO</span>
                                  <span>3 x 4</span>
                                </div>
                              )}
                              {qrMap[student.nis] && (
                                <img
                                  src={qrMap[student.nis]}
                                  alt="QR Peserta"
                                  className="w-12 h-12 border border-slate-200 p-0.5 rounded-sm"
                                />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Signature Footer */}
                        <div className="flex items-end justify-between pt-2 border-t border-dotted border-slate-300 text-[9px]">
                          <div className="text-slate-500">
                            <p>Mengetahui,</p>
                            <p>Panitia Pelaksana</p>
                          </div>
                          <div className="text-left min-w-[145px]">
                            <p>
                              {config.kota}, {formatIndoDate(config.tanggalCetak)}
                            </p>
                            <p>Kepala Sekolah,</p>
                            <div className="h-6"></div>
                            <p className="font-extrabold underline uppercase">{config.namaKepsek}</p>
                            <p className="text-[8px] text-slate-600">NIP. {config.nipKepsek}</p>
                          </div>
                        </div>
                      </div>

                      {/* Right Panel: Class-Matched Subjects & Teacher Signature Table */}
                      {showTable && (
                        <div className="xl:col-span-7 p-3 border-t xl:border-t-0 border-dashed border-slate-400 flex flex-col justify-between gap-2">
                          <div className="flex-1 flex flex-col gap-2">
                            <div className="bg-blue-50 border border-blue-200 rounded px-2.5 py-1.5 text-center">
                              <p className="text-[11px] font-extrabold text-blue-900 uppercase">
                                DAFTAR MATA PELAJARAN &amp; PARAF GURU PENGAWAS
                              </p>
                              <p className="text-[10px] font-semibold text-slate-600">
                                Kelas {student.kelas} ({classMapels.length} Mapel) • {student.nama}
                              </p>
                            </div>

                            <div className="overflow-x-auto flex-1 flex flex-col">
                              <table className="w-full h-full flex-1 border-collapse border border-slate-700 text-[11px]">
                                <thead>
                                  <tr className="bg-blue-900 text-white">
                                    <th className="border border-slate-700 px-1.5 py-1.5 w-8 text-center">
                                      No
                                    </th>
                                    <th className="border border-slate-700 px-2 py-1.5 text-left">
                                      Mata Pelajaran (Kelas {student.kelas})
                                    </th>
                                    <th className="border border-slate-700 px-2 py-1.5 w-32 text-center">
                                      TTD / Paraf Guru
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {classMapels.map((m, idx) => (
                                    <tr key={m.mataPelajaran} className="odd:bg-white even:bg-slate-50/60">
                                      <td className="border border-slate-700 px-1.5 py-1 text-center font-medium">
                                        {idx + 1}
                                      </td>
                                      <td className="border border-slate-700 px-2 py-1 font-semibold text-slate-900">
                                        {m.mataPelajaran}
                                      </td>
                                      <td className="border border-slate-700 px-2 py-1 text-[10px] font-mono text-slate-500">
                                        <div
                                          className={`flex ${
                                            (idx + 1) % 2 === 1 ? "justify-start" : "justify-end"
                                          }`}
                                        >
                                          <span>{idx + 1}.........</span>
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          <p className="text-[9.5px] italic text-slate-500">
                            * Ditandatangani oleh Guru Pengawas apabila siswa mengikuti ujian mata pelajaran bersangkutan.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: DAFTAR HADIR UJIAN ==================== */}
      {activeSubTab === "daftarHadir" && (
        <div className="space-y-4">
          {/* Filters & Session Configuration */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-blue-600" />
                  <span>Kelas</span>
                </label>
                <select
                  value={hadirKelas}
                  onChange={(e) => setHadirKelas(e.target.value)}
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {availableClasses.map((kls) => (
                    <option key={kls} value={kls}>
                      {kls} ({students.filter((s) => s.kelas === kls).length} siswa)
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Mata Pelajaran Ujian</span>
                </label>
                <select
                  value={hadirMapel}
                  onChange={(e) => setHadirMapel(e.target.value)}
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {classSubjects.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  <option value="__custom__">+ Ketik Nama Mapel Lainnya...</option>
                </select>
                {hadirMapel === "__custom__" && (
                  <input
                    type="text"
                    value={customMapel}
                    onChange={(e) => setCustomMapel(e.target.value)}
                    placeholder="Masukkan nama mata pelajaran..."
                    className="mt-1.5 w-full text-xs border border-blue-400 rounded-xl px-3 py-1.5 outline-none"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Tanggal Ujian</span>
                </label>
                <input
                  type="date"
                  value={hadirTanggal}
                  onChange={(e) => setHadirTanggal(e.target.value)}
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  <span>Waktu / Jam</span>
                </label>
                <input
                  type="text"
                  value={hadirWaktu}
                  onChange={(e) => setHadirWaktu(e.target.value)}
                  placeholder="07.30 - 09.00 WIB"
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-rose-600" />
                  <span>Ruang Ujian</span>
                </label>
                <input
                  type="text"
                  value={hadirRuangOverride}
                  onChange={(e) => setHadirRuangOverride(e.target.value)}
                  placeholder="Ruang 01"
                  className="w-full text-xs font-bold border border-slate-300 rounded-xl px-3 py-2 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center pt-2 border-t border-slate-100">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Nama Pengawas Ruang (Opsional)
                </label>
                <input
                  type="text"
                  value={hadirPengawas}
                  onChange={(e) => setHadirPengawas(e.target.value)}
                  placeholder="Nama guru pengawas ruang..."
                  className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Mode Kolom Tanda Tangan Saat Cetak
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPrintBlankSignatures(true)}
                    className={`flex-1 py-2 px-2.5 rounded-xl text-[11px] font-bold border cursor-pointer transition ${
                      printBlankSignatures
                        ? "bg-blue-50 border-blue-500 text-blue-800"
                        : "bg-white border-slate-300 text-slate-600"
                    }`}
                  >
                    TTD Fisik (Kosong)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintBlankSignatures(false)}
                    className={`flex-1 py-2 px-2.5 rounded-xl text-[11px] font-bold border cursor-pointer transition ${
                      !printBlankSignatures
                        ? "bg-blue-50 border-blue-500 text-blue-800"
                        : "bg-white border-slate-300 text-slate-600"
                    }`}
                  >
                    Status Digital
                  </button>
                </div>
              </div>

              <div className="sm:col-span-4 flex flex-wrap items-center justify-end gap-2 pt-3 sm:pt-4">
                <button
                  type="button"
                  onClick={handlePrintDaftarHadir}
                  disabled={hadirStudents.length === 0}
                  className="px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>Cetak</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadDaftarHadirPDF}
                  disabled={hadirStudents.length === 0}
                  className="px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadDaftarHadirExcel}
                  disabled={hadirStudents.length === 0}
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>Excel</span>
                </button>
              </div>
            </div>
          </div>

          {/* Quick Digital Attendance Toolbar */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-700">Isi Cepat Kehadiran Ujian:</span>
              <button
                type="button"
                onClick={() => {
                  setPrintBlankSignatures(false);
                  markAllExamStatus("Hadir");
                }}
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
              >
                Hadir Semua
              </button>
              <button
                type="button"
                onClick={() => markAllExamStatus("")}
                className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Kosongkan Status</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
              <span className="text-slate-700">Total: {attendanceCounts.total}</span>
              <span className="text-emerald-700">Hadir: {attendanceCounts.hadir}</span>
              <span className="text-amber-700">Sakit: {attendanceCounts.sakit}</span>
              <span className="text-blue-700">Izin: {attendanceCounts.izin}</span>
              <span className="text-rose-700">Alfa: {attendanceCounts.alfa}</span>
            </div>
          </div>

          {/* Official Sheet Preview + Interactive Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
            {/* Kop Surat Preview */}
            <div className="flex items-center gap-3 pb-3 border-b-[3px] border-double border-slate-900">
              {branding?.logoUrl ? (
                <img
                  src={branding.logoUrl}
                  alt="Logo"
                  className="w-12 h-12 sm:w-14 sm:h-14 object-contain shrink-0"
                />
              ) : (
                <div
                  className="shrink-0"
                  dangerouslySetInnerHTML={{ __html: DEFAULT_LOGO_SVG }}
                />
              )}
              <div className="flex-1 text-center leading-tight">
                <p className="text-[10px] sm:text-xs font-extrabold uppercase text-slate-900">
                  YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”
                </p>
                <p className="text-base sm:text-xl font-black uppercase text-slate-900">
                  {branding?.kopSekolah || "SMK AL MUALLAM"}
                </p>
                <p className="text-[10px] font-extrabold uppercase text-slate-900">TERAKREDITASI</p>
                <p className="text-[9px] font-bold text-blue-900">
                  NPSN : 20579486 &nbsp;&nbsp;&nbsp;&nbsp; NSS : 322052713025
                </p>
                <p className="text-[9px] text-slate-700">
                  {branding?.kopAlamat || "Dusun Tlambah, Kec. Karangpenang, Kab. Sampang"}
                </p>
              </div>
            </div>

            <div className="text-center space-y-0.5">
              <h3 className="text-sm sm:text-base font-extrabold uppercase text-slate-900">
                DAFTAR HADIR PESERTA {config.judulUjian}
              </h3>
              <p className="text-xs font-bold uppercase text-slate-700">
                SEMESTER {config.semester} TAHUN PELAJARAN {config.tahunAjaran}
              </p>
            </div>

            {/* Metadata Header Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
              <div className="flex">
                <span className="w-32 font-semibold text-slate-600">Mata Pelajaran</span>
                <span className="font-bold text-slate-900">: {effectiveMapel}</span>
              </div>
              <div className="flex">
                <span className="w-32 font-semibold text-slate-600">Kelas / Program</span>
                <span className="font-bold text-slate-900">: {hadirKelas}</span>
              </div>
              <div className="flex">
                <span className="w-32 font-semibold text-slate-600">Hari / Tanggal</span>
                <span className="font-bold text-slate-900">: {formatIndoDayDate(hadirTanggal)}</span>
              </div>
              <div className="flex">
                <span className="w-32 font-semibold text-slate-600">Ruang Ujian</span>
                <span className="font-bold text-slate-900">: {effectiveRuang}</span>
              </div>
              <div className="flex">
                <span className="w-32 font-semibold text-slate-600">Waktu / Jam</span>
                <span className="font-bold text-slate-900">: {hadirWaktu}</span>
              </div>
              <div className="flex">
                <span className="w-32 font-semibold text-slate-600">Pengawas Ruang</span>
                <span className="font-bold text-slate-900">
                  : {hadirPengawas || ".........................................."}
                </span>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-900">
                    <th className="border border-slate-800 px-2 py-2 w-10 text-center">No</th>
                    <th className="border border-slate-800 px-2.5 py-2 w-36 text-left">
                      No. Peserta
                    </th>
                    <th className="border border-slate-800 px-2 py-2 w-24 text-center">NIS</th>
                    <th className="border border-slate-800 px-3 py-2 text-left">
                      Nama Peserta Ujian
                    </th>
                    <th className="border border-slate-800 px-2 py-2 w-20 text-center">Kelas</th>
                    <th className="border border-slate-800 px-3 py-2 w-48 text-center">
                      {printBlankSignatures ? "Tanda Tangan" : "Kehadiran (Klik Ubah)"}
                    </th>
                    <th className="border border-slate-800 px-2 py-2 w-28 text-center">Ket.</th>
                  </tr>
                </thead>
                <tbody>
                  {hadirStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="border border-slate-800 p-6 text-center text-slate-500">
                        Belum ada data siswa untuk kelas {hadirKelas}.
                      </td>
                    </tr>
                  ) : (
                    hadirStudents.map((s, idx) => {
                      const noPeserta = getNomorPeserta(s);
                      const status = sessionAttendance[s.nis] || "";
                      const isOdd = (idx + 1) % 2 === 1;

                      return (
                        <tr key={s.nis} className="hover:bg-blue-50/40">
                          <td className="border border-slate-800 px-2 py-2 text-center font-medium">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-800 px-2.5 py-2 font-mono text-[11px] font-semibold text-slate-800">
                            {noPeserta}
                          </td>
                          <td className="border border-slate-800 px-2 py-2 text-center font-mono text-[11px]">
                            {s.nis}
                          </td>
                          <td className="border border-slate-800 px-3 py-2 font-bold text-slate-900">
                            {s.nama}
                          </td>
                          <td className="border border-slate-800 px-2 py-2 text-center">
                            {s.kelas}
                          </td>
                          <td className="border border-slate-800 px-2.5 py-1.5">
                            {printBlankSignatures ? (
                              <div
                                className={`flex items-center text-[11px] text-slate-500 font-mono ${
                                  isOdd ? "justify-start" : "justify-end"
                                }`}
                              >
                                <span>{idx + 1}. ....................</span>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1">
                                {(["Hadir", "Sakit", "Izin", "Alfa"] as const).map((opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() =>
                                      setStudentExamStatus(s.nis, status === opt ? "" : opt)
                                    }
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer transition ${
                                      status === opt
                                        ? opt === "Hadir"
                                          ? "bg-emerald-600 text-white border-emerald-600"
                                          : opt === "Sakit"
                                          ? "bg-amber-500 text-white border-amber-500"
                                          : opt === "Izin"
                                          ? "bg-blue-600 text-white border-blue-600"
                                          : "bg-rose-600 text-white border-rose-600"
                                        : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                                    }`}
                                  >
                                    {opt[0]}
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="border border-slate-800 px-2 py-2 text-center text-[11px] font-semibold">
                            {!printBlankSignatures && status ? status : ""}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Summary & Signature Blocks */}
            <div className="border border-slate-800 rounded-lg px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 bg-slate-50">
              <span>
                Jumlah Peserta Seharusnya: <strong>{attendanceCounts.total}</strong> orang
              </span>
              <span>
                Jumlah Hadir:{" "}
                <strong>{printBlankSignatures ? "........" : attendanceCounts.hadir}</strong> orang
              </span>
              <span>
                Jumlah Tidak Hadir:{" "}
                <strong>{printBlankSignatures ? "........" : attendanceCounts.tidakHadir}</strong>{" "}
                orang
              </span>
            </div>

            <div className="flex flex-col sm:flex-row justify-between gap-6 pt-3 text-xs text-slate-900">
              <div className="sm:w-60">
                <p>Mengetahui,</p>
                <p>Kepala Sekolah</p>
                <div className="h-14"></div>
                <p className="font-extrabold underline uppercase">{config.namaKepsek}</p>
                <p>NIP. {config.nipKepsek}</p>
              </div>
              <div className="sm:w-60">
                <p>
                  {config.kota}, {formatIndoDate(hadirTanggal)}
                </p>
                <p>Pengawas Ruang,</p>
                <div className="h-14"></div>
                <p className="font-extrabold underline">
                  {hadirPengawas || "( ........................................ )"}
                </p>
                <p>NIP. ..............................</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
