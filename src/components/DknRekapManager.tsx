import React, { useState, useMemo, useEffect } from "react";
import {
  Siswa,
  NilaiSiswa,
  DknKategori,
  DknSubjectEntry,
  DknStudentRecord,
  DknConfig,
} from "../types";
import {
  FileSpreadsheet,
  Upload,
  Printer,
  Download,
  RefreshCw,
  Save,
  Settings,
  X,
  CheckCircle2,
  Calculator,
  ArrowRightCircle,
  Edit3,
} from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface DknSubjectDef {
  id: string;
  kategori: DknKategori;
  shortLabel: string;
  transcriptName: string;
  aliases: string[];
}

export const DKN_SUBJECTS: DknSubjectDef[] = [
  {
    id: "agama",
    kategori: "MUATAN NASIONAL",
    shortLabel: "Pend. Agama & Budi Pekerti",
    transcriptName: "Pendidikan Agama dan Budi Pekerti",
    aliases: ["pendidikan agama", "pend agama", "agama", "pai", "pabp", "budi pekerti"],
  },
  {
    id: "ppkn",
    kategori: "MUATAN NASIONAL",
    shortLabel: "PPKn",
    transcriptName: "Pendidikan Pancasila dan Kewarganegaraan",
    aliases: ["ppkn", "pkn", "pancasila", "kewarganegaraan"],
  },
  {
    id: "bindo",
    kategori: "MUATAN NASIONAL",
    shortLabel: "Bahasa Indonesia",
    transcriptName: "Bahasa Indonesia",
    aliases: ["bahasa indonesia", "b indonesia", "bindo"],
  },
  {
    id: "mtk",
    kategori: "MUATAN NASIONAL",
    shortLabel: "Matematika",
    transcriptName: "Matematika",
    aliases: ["matematika", "mtk"],
  },
  {
    id: "sejarah",
    kategori: "MUATAN NASIONAL",
    shortLabel: "Sejarah Indonesia",
    transcriptName: "Sejarah Indonesia",
    aliases: ["sejarah indonesia", "sejarah"],
  },
  {
    id: "bing",
    kategori: "MUATAN NASIONAL",
    shortLabel: "Bahasa Inggris",
    transcriptName: "Bahasa Inggris dan Bahasa Asing Lainnya",
    aliases: ["bahasa inggris", "b inggris", "bing", "inggris"],
  },
  {
    id: "seni",
    kategori: "MUATAN KEWILAYAHAN",
    shortLabel: "Seni Budaya",
    transcriptName: "Seni Budaya",
    aliases: ["seni budaya", "sbd", "seni"],
  },
  {
    id: "pjok",
    kategori: "MUATAN KEWILAYAHAN",
    shortLabel: "PenJas, Olahraga, dan Kesehatan",
    transcriptName: "Pendidikan Jasmani, Olah Raga dan Kesehatan",
    aliases: ["pjok", "penjas", "penjaskes", "pendidikan jasmani", "olahraga"],
  },
  {
    id: "madura",
    kategori: "MUATAN KEWILAYAHAN",
    shortLabel: "Bahasa Madura",
    transcriptName: "Bahasa Madura",
    aliases: ["bahasa madura", "madura", "muatan lokal", "mulok"],
  },
  {
    id: "simdig",
    kategori: "MUATAN KEJURUAN (C-1)*",
    shortLabel: "Simulasi Kom Digital",
    transcriptName: "Simulasi dan Komunikasi Digital",
    aliases: ["simulasi", "simdig", "simkomdig", "komunikasi digital", "informatika"],
  },
  {
    id: "fisika",
    kategori: "MUATAN KEJURUAN (C-1)*",
    shortLabel: "Fisika*",
    transcriptName: "Fisika",
    aliases: ["fisika"],
  },
  {
    id: "kimia",
    kategori: "MUATAN KEJURUAN (C-1)*",
    shortLabel: "Kimia*",
    transcriptName: "Kimia",
    aliases: ["kimia"],
  },
  {
    id: "dpk",
    kategori: "(C-2)*",
    shortLabel: "Program Keahlian",
    transcriptName: "Dasar Program Keahlian",
    aliases: ["dasar program keahlian", "program keahlian", "dasar kejuruan", "dpk"],
  },
  {
    id: "kk",
    kategori: "(C-3)*",
    shortLabel: "Kompetensi Keahlian",
    transcriptName: "Kompetensi Keahlian",
    aliases: ["kompetensi keahlian", "produktif", "kk", "tkj", "keahlian"],
  },
];

export const DEFAULT_DKN_CONFIG: DknConfig = {
  tahunPelajaran: "2024/2025",
  kabupaten: "SAMPANG",
  namaSekolah: "SMK AL MUALLAM",
  npsn: "20579486",
  kompetensiKeahlian: "Teknik Komputer dan Jaringan",
  alamat: "Tlambah Karangpenang Sampang",
  tempatTanggalTtd: "Sampang, 05 Mei 2025",
  cabdinLabel: "Cabang Dinas Pendidikan Wilayah Kab. Sampang",
  cabdinNama: "MAS'UDI HADIWIJAYA, S.Pd, M.Pd.",
  cabdinPangkat: "Pembina",
  cabdinNip: "19721012 199308 1 002",
  pengawasLabel: "Pengawas SMK",
  pengawasNama: "Dr. ACHMAD DJAILANI, M.Pd",
  pengawasPangkat: "Pembina Utama Muda",
  pengawasNip: "19680712 198803 1 002",
  kepsekLabel: "Kepala Sekolah",
  kepsekNama: "HALILI MAULANA, M.Pd",
};

const DKN_CATEGORY_GROUPS: { kategori: DknKategori; colSpan: number }[] = [
  { kategori: "MUATAN NASIONAL", colSpan: 6 },
  { kategori: "MUATAN KEWILAYAHAN", colSpan: 3 },
  { kategori: "MUATAN KEJURUAN (C-1)*", colSpan: 3 },
  { kategori: "(C-2)*", colSpan: 1 },
  { kategori: "(C-3)*", colSpan: 1 },
];

export function computeNrFromEntry(entry: DknSubjectEntry): number | null {
  const parts = [
    entry.s1,
    entry.s2,
    entry.s3,
    entry.s4,
    entry.s5,
    entry.nilaiAkhirSekolah,
  ].filter((v): v is number => v !== null && v !== undefined && !isNaN(v));

  if (parts.length === 0) return entry.nr;
  const avg = parts.reduce((acc, v) => acc + v, 0) / parts.length;
  return Math.round(avg * 100) / 100;
}

// Formula requested by user: =SUM(F12*40)/100+(F13*60)/100
export function computeNsp(nr: number | null, nusp: number | null): number | null {
  const hasNr = nr !== null && nr !== undefined && !isNaN(nr);
  const hasNusp = nusp !== null && nusp !== undefined && !isNaN(nusp);
  if (!hasNr && !hasNusp) return null;
  const nrVal = hasNr ? (nr as number) : 0;
  const nuspVal = hasNusp ? (nusp as number) : 0;
  const raw = (nrVal * 40) / 100 + (nuspVal * 60) / 100;
  return Math.round(raw * 100) / 100;
}

function emptySubjectEntry(subjectId: string): DknSubjectEntry {
  return {
    subjectId,
    s1: null,
    s2: null,
    s3: null,
    s4: null,
    s5: null,
    nilaiAkhirSekolah: null,
    nr: null,
    nusp: null,
    nsp: null,
  };
}

function formatScoreComma(val: number | null | undefined): string {
  if (val === null || val === undefined || isNaN(val)) return "";
  return val.toFixed(2).replace(".", ",");
}

function parseScoreVal(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    if (isNaN(raw)) return null;
    return Math.min(100, Math.max(0, Math.round(raw * 100) / 100));
  }
  const str = String(raw).trim().replace(",", ".");
  if (!str || str === "-") return null;
  const num = parseFloat(str);
  if (isNaN(num)) return null;
  return Math.min(100, Math.max(0, Math.round(num * 100) / 100));
}

function normalizeStr(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function matchDknSubjectByHeader(headerText: string): DknSubjectDef | null {
  const normH = normalizeStr(headerText.replace(/^nusp\s*[-:_]*/i, "").replace(/^nr\s*[-:_]*/i, ""));
  if (!normH) return null;

  for (const sub of DKN_SUBJECTS) {
    if (
      normalizeStr(sub.shortLabel) === normH ||
      normalizeStr(sub.transcriptName) === normH ||
      normalizeStr(sub.id) === normH
    ) {
      return sub;
    }
  }
  for (const sub of DKN_SUBJECTS) {
    if (sub.aliases.some((a) => normalizeStr(a) === normH)) {
      return sub;
    }
  }
  for (const sub of DKN_SUBJECTS) {
    const sNorm = normalizeStr(sub.shortLabel);
    const tNorm = normalizeStr(sub.transcriptName);
    if (
      normH.includes(sNorm) ||
      sNorm.includes(normH) ||
      normH.includes(tNorm) ||
      tNorm.includes(normH) ||
      sub.aliases.some((a) => {
        const aNorm = normalizeStr(a);
        return aNorm.length >= 4 && (normH.includes(aNorm) || aNorm.includes(normH));
      })
    ) {
      return sub;
    }
  }
  return null;
}

function computeNilaiAkhirEntry(g: NilaiSiswa): number {
  const avgWeeks = (g.minggu1 + g.minggu2 + g.minggu3 + g.minggu4) / 4;
  const raw = avgWeeks * 0.4 + g.uts * 0.3 + g.uas * 0.3;
  return Math.round(raw * 100) / 100;
}

function extractSemestersFromLeger(
  nis: string,
  subDef: DknSubjectDef,
  grades: Record<string, NilaiSiswa>
): {
  s1: number | null;
  s2: number | null;
  s3: number | null;
  s4: number | null;
  s5: number | null;
  nilaiAkhirSekolah: number | null;
} | null {
  const cleanNis = (nis || "").trim();
  const targetShort = normalizeStr(subDef.shortLabel);
  const targetTrans = normalizeStr(subDef.transcriptName);
  const aliasNorms = subDef.aliases.map(normalizeStr);

  const isSubjectMatch = (subjectName: string) => {
    const gNorm = normalizeStr(subjectName);
    if (!gNorm) return false;
    if (gNorm === targetShort || gNorm === targetTrans) return true;
    if (gNorm.includes(targetShort) || targetShort.includes(gNorm)) return true;
    if (gNorm.includes(targetTrans) || targetTrans.includes(gNorm)) return true;
    return aliasNorms.some((a) => a === gNorm || (a.length >= 4 && (gNorm.includes(a) || a.includes(gNorm))));
  };

  interface MatchedPeriod {
    score: number;
    isScoped: boolean;
    tahun: string;
    semOrder: number;
    exactMatch: boolean;
  }

  const matches: MatchedPeriod[] = [];

  Object.entries(grades).forEach(([key, g]) => {
    if (!g || (g.nis || "").trim() !== cleanNis) return;
    if (!isSubjectMatch(g.mataPelajaran)) return;
    const score = computeNilaiAkhirEntry(g);
    if (score <= 0) return;

    const gNorm = normalizeStr(g.mataPelajaran);
    const exactMatch = gNorm === targetShort || gNorm === targetTrans;

    if (key.includes("__")) {
      const suffixPart = key.slice(key.indexOf("__") + 2);
      const [semStr, tpStr] = suffixPart.split("__");
      const semOrder = (semStr || "").toLowerCase().includes("genap") ? 2 : 1;
      matches.push({
        score,
        isScoped: true,
        tahun: tpStr || "0000/0000",
        semOrder,
        exactMatch,
      });
    } else {
      matches.push({
        score,
        isScoped: false,
        tahun: "9999/9999",
        semOrder: 9,
        exactMatch,
      });
    }
  });

  if (matches.length === 0) return null;

  const scopedByPeriod = new Map<string, MatchedPeriod>();
  let legacyEntry: MatchedPeriod | null = null;

  matches.forEach((m) => {
    if (!m.isScoped) {
      if (!legacyEntry || m.exactMatch) legacyEntry = m;
    } else {
      const pKey = `${m.tahun}_${m.semOrder}`;
      const existing = scopedByPeriod.get(pKey);
      if (!existing || m.exactMatch) {
        scopedByPeriod.set(pKey, m);
      }
    }
  });

  const sortedScoped = Array.from(scopedByPeriod.values()).sort((a, b) => {
    if (a.tahun !== b.tahun) return a.tahun.localeCompare(b.tahun);
    return a.semOrder - b.semOrder;
  });

  const s1 = sortedScoped[0]?.score ?? null;
  const s2 = sortedScoped[1]?.score ?? null;
  const s3 = sortedScoped[2]?.score ?? null;
  const s4 = sortedScoped[3]?.score ?? null;
  const s5 = sortedScoped[4]?.score ?? null;
  const nilaiAkhirSekolah =
    legacyEntry?.score ?? (sortedScoped.length >= 6 ? sortedScoped[5].score : null);

  return { s1, s2, s3, s4, s5, nilaiAkhirSekolah };
}

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function excelColLetter(colIndexZeroBased: number): string {
  let n = colIndexZeroBased + 1;
  let s = "";
  while (n > 0) {
    const mod = (n - 1) % 26;
    s = String.fromCharCode(65 + mod) + s;
    n = Math.floor((n - mod) / 26);
  }
  return s;
}

interface DecimalScoreCellProps {
  value: number | null;
  onCommit: (val: number | null) => void;
  ariaLabel: string;
  bgClass?: string;
}

function DecimalScoreCell({
  value,
  onCommit,
  ariaLabel,
  bgClass = "bg-white",
}: DecimalScoreCellProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() =>
    value !== null && value !== undefined ? formatScoreComma(value) : ""
  );

  useEffect(() => {
    if (!focused) {
      setDraft(value !== null && value !== undefined ? formatScoreComma(value) : "");
    }
  }, [value, focused]);

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      value={draft}
      placeholder="-"
      onFocus={(e) => {
        setFocused(true);
        setDraft(value !== null && value !== undefined ? String(value).replace(".", ",") : "");
        e.target.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        if (!/^[0-9.,]*$/.test(raw)) return;
        setDraft(raw);
        if (raw.trim() === "") {
          onCommit(null);
          return;
        }
        if (!raw.endsWith(".") && !raw.endsWith(",")) {
          const parsed = parseScoreVal(raw);
          if (parsed !== null) onCommit(parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = parseScoreVal(draft);
        onCommit(parsed);
        setDraft(parsed !== null ? formatScoreComma(parsed) : "");
      }}
      className={`w-full h-7 px-1 text-center text-[11px] font-medium tabular-nums ${bgClass} border border-transparent hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded outline-none transition-colors`}
    />
  );
}

interface DknRekapManagerProps {
  students: Siswa[];
  filteredStudents: Siswa[];
  filterClass: string;
  grades: Record<string, NilaiSiswa>;
  dknConfig?: DknConfig;
  dknRecords?: Record<string, DknStudentRecord>;
  onUpdateDkn: (
    nextConfig: DknConfig,
    nextRecords: Record<string, DknStudentRecord>,
    persist?: boolean
  ) => void;
  onApplyNspToTranscripts: (records: Record<string, DknStudentRecord>) => void;
  onNotify: (msg: string) => void;
}

export default function DknRekapManager({
  students,
  filteredStudents,
  filterClass,
  grades,
  dknConfig,
  dknRecords,
  onUpdateDkn,
  onApplyNspToTranscripts,
  onNotify,
}: DknRekapManagerProps) {
  const cfg: DknConfig = useMemo(
    () => ({ ...DEFAULT_DKN_CONFIG, ...(dknConfig || {}) }),
    [dknConfig]
  );
  const recordsMap: Record<string, DknStudentRecord> = dknRecords || {};

  const [showSettings, setShowSettings] = useState(false);
  const [bulkNuspScore, setBulkNuspScore] = useState("85");
  const [semesterModalStudent, setSemesterModalStudent] = useState<Siswa | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const getStudentRecord = (nis: string): DknStudentRecord => {
    const existing = recordsMap[nis];
    const subjects: Record<string, DknSubjectEntry> = {};
    DKN_SUBJECTS.forEach((sub) => {
      const prev = existing?.subjects?.[sub.id];
      if (prev) {
        const nr = prev.nr;
        const nusp = prev.nusp;
        subjects[sub.id] = {
          ...prev,
          subjectId: sub.id,
          nsp: computeNsp(nr, nusp),
        };
      } else {
        subjects[sub.id] = emptySubjectEntry(sub.id);
      }
    });
    return {
      nis,
      subjects,
      updatedAt: existing?.updatedAt,
    };
  };

  const updateSubjectCell = (
    nis: string,
    subjectId: string,
    patch: Partial<DknSubjectEntry>,
    recomputeNrFromSem = false
  ) => {
    const current = getStudentRecord(nis);
    const oldEntry = current.subjects[subjectId] || emptySubjectEntry(subjectId);
    const merged: DknSubjectEntry = {
      ...oldEntry,
      ...patch,
      subjectId,
    };
    if (recomputeNrFromSem) {
      merged.nr = computeNrFromEntry(merged);
    }
    merged.nsp = computeNsp(merged.nr, merged.nusp);

    const nextRecords: Record<string, DknStudentRecord> = {
      ...recordsMap,
      [nis]: {
        ...current,
        subjects: {
          ...current.subjects,
          [subjectId]: merged,
        },
        updatedAt: Date.now(),
      },
    };
    onUpdateDkn(cfg, nextRecords, false);
  };

  const handleSaveAll = () => {
    onUpdateDkn(cfg, recordsMap, true);
    onNotify("✓ Data Rekap Nilai (NR, NUSP, dan NSP) berhasil disimpan & disinkronkan.");
  };

  // Sync Semester 1-5 & Nilai Akhir Sekolah from Leger / Nilai Siswa
  const syncSemestersFromLeger = (targetList: Siswa[]) => {
    if (targetList.length === 0) return;
    const nextRecords: Record<string, DknStudentRecord> = { ...recordsMap };
    let updatedStudentsCount = 0;
    let updatedCellsCount = 0;

    targetList.forEach((siswa) => {
      const current = getStudentRecord(siswa.nis);
      const nextSubjects = { ...current.subjects };
      let studentChanged = false;

      DKN_SUBJECTS.forEach((sub) => {
        const extracted = extractSemestersFromLeger(siswa.nis, sub, grades);
        if (!extracted) return;

        const oldEntry = nextSubjects[sub.id] || emptySubjectEntry(sub.id);
        const merged: DknSubjectEntry = {
          ...oldEntry,
          s1: extracted.s1 ?? oldEntry.s1,
          s2: extracted.s2 ?? oldEntry.s2,
          s3: extracted.s3 ?? oldEntry.s3,
          s4: extracted.s4 ?? oldEntry.s4,
          s5: extracted.s5 ?? oldEntry.s5,
          nilaiAkhirSekolah: extracted.nilaiAkhirSekolah ?? oldEntry.nilaiAkhirSekolah,
        };
        const computedNr = computeNrFromEntry(merged);
        if (computedNr !== null) {
          merged.nr = computedNr;
        }
        merged.nsp = computeNsp(merged.nr, merged.nusp);
        nextSubjects[sub.id] = merged;
        studentChanged = true;
        updatedCellsCount++;
      });

      if (studentChanged) {
        updatedStudentsCount++;
        nextRecords[siswa.nis] = {
          ...current,
          subjects: nextSubjects,
          updatedAt: Date.now(),
        };
      }
    });

    if (updatedCellsCount > 0) {
      onUpdateDkn(cfg, nextRecords, true);
      onNotify(
        `✓ Nilai Sem 1–5 & Nilai Akhir Sekolah diambil untuk ${updatedStudentsCount} siswa (${updatedCellsCount} mapel) ke kolom NR.`
      );
    } else {
      onNotify(
        "ℹ️ Belum ada nilai di Nilai Siswa / Leger yang cocok. Anda tetap bisa mengisi Sem 1–5 atau NR secara manual/Excel."
      );
    }
  };

  const handleBulkFillNusp = () => {
    const val = parseScoreVal(bulkNuspScore);
    if (val === null || filteredStudents.length === 0) {
      onNotify("⚠️ Masukkan angka NUSP valid (0 - 100).");
      return;
    }
    const nextRecords: Record<string, DknStudentRecord> = { ...recordsMap };
    let filledCount = 0;

    filteredStudents.forEach((siswa) => {
      const current = getStudentRecord(siswa.nis);
      const nextSubjects = { ...current.subjects };
      let changed = false;
      DKN_SUBJECTS.forEach((sub) => {
        const entry = nextSubjects[sub.id] || emptySubjectEntry(sub.id);
        if (entry.nusp === null || entry.nusp === undefined) {
          const updated: DknSubjectEntry = {
            ...entry,
            nusp: val,
            nsp: computeNsp(entry.nr, val),
          };
          nextSubjects[sub.id] = updated;
          changed = true;
          filledCount++;
        }
      });
      if (changed) {
        nextRecords[siswa.nis] = {
          ...current,
          subjects: nextSubjects,
          updatedAt: Date.now(),
        };
      }
    });

    onUpdateDkn(cfg, nextRecords, true);
    onNotify(
      filledCount > 0
        ? `✓ ${filledCount} kolom NUSP kosong berhasil diisi nilai ${formatScoreComma(val)}.`
        : "ℹ️ Semua kolom NUSP siswa terfilter sudah terisi."
    );
  };

  // Excel Export: 3 sheets (DKN official with formula, Template Input NUSP, Rincian S1-S5 & NAS)
  const handleExportExcel = () => {
    if (filteredStudents.length === 0) return;

    const wb = XLSX.utils.book_new();

    // Sheet 1: Official DKN stacked format with live Excel formula =SUM(colNR*40)/100+(colNUSP*60)/100
    const dknAoA: any[][] = [
      ["DAFTAR KUMPULAN NILAI"],
      [`SMK PROVINSI JAWA TIMUR TAHUN PELAJARAN ${cfg.tahunPelajaran}`],
      [],
      ["KABUPATEN", ":", cfg.kabupaten],
      ["NAMA SEKOLAH", ":", cfg.namaSekolah],
      ["NPSN", ":", cfg.npsn],
      ["KOMPETENSI KEAHLIAN*", ":", cfg.kompetensiKeahlian],
      ["ALAMAT", ":", cfg.alamat],
      [],
    ];

    const headerRow1 = ["NO", "NOMOR INDUK", "NAMA SISWA", "NILAI"];
    const headerRow2 = ["", "", "", ""];
    DKN_CATEGORY_GROUPS.forEach((grp) => {
      const subs = DKN_SUBJECTS.filter((s) => s.kategori === grp.kategori);
      subs.forEach((s, i) => {
        headerRow1.push(i === 0 ? grp.kategori : "");
        headerRow2.push(s.shortLabel);
      });
    });

    const headerRow1Idx = dknAoA.length; // 9 (0-based)
    dknAoA.push(headerRow1);
    dknAoA.push(headerRow2);

    const merges: XLSX.Range[] = [
      { s: { r: headerRow1Idx, c: 0 }, e: { r: headerRow1Idx + 1, c: 0 } },
      { s: { r: headerRow1Idx, c: 1 }, e: { r: headerRow1Idx + 1, c: 1 } },
      { s: { r: headerRow1Idx, c: 2 }, e: { r: headerRow1Idx + 1, c: 2 } },
      { s: { r: headerRow1Idx, c: 3 }, e: { r: headerRow1Idx + 1, c: 3 } },
    ];

    let colCursor = 4;
    DKN_CATEGORY_GROUPS.forEach((grp) => {
      if (grp.colSpan > 1) {
        merges.push({
          s: { r: headerRow1Idx, c: colCursor },
          e: { r: headerRow1Idx, c: colCursor + grp.colSpan - 1 },
        });
      }
      colCursor += grp.colSpan;
    });

    const formulaAssignments: { r: number; c: number; formula: string; val: number | null }[] = [];

    filteredStudents.forEach((siswa, idx) => {
      const rec = getStudentRecord(siswa.nis);
      const nrRowIdx = dknAoA.length;
      const nuspRowIdx = nrRowIdx + 1;
      const nspRowIdx = nrRowIdx + 2;

      const nrRow: any[] = [idx + 1, siswa.nis, siswa.nama, "NR"];
      const nuspRow: any[] = ["", "", "", "NUSP"];
      const nspRow: any[] = ["", "", "", "NSP"];

      DKN_SUBJECTS.forEach((sub, sIdx) => {
        const entry = rec.subjects[sub.id];
        nrRow.push(entry.nr ?? "");
        nuspRow.push(entry.nusp ?? "");
        nspRow.push(entry.nsp ?? "");

        const colLetter = excelColLetter(4 + sIdx);
        const excelNrRow = nrRowIdx + 1;
        const excelNuspRow = nuspRowIdx + 1;
        formulaAssignments.push({
          r: nspRowIdx,
          c: 4 + sIdx,
          formula: `SUM(${colLetter}${excelNrRow}*40)/100+(${colLetter}${excelNuspRow}*60)/100`,
          val: entry.nsp,
        });
      });

      dknAoA.push(nrRow, nuspRow, nspRow);

      merges.push(
        { s: { r: nrRowIdx, c: 0 }, e: { r: nspRowIdx, c: 0 } },
        { s: { r: nrRowIdx, c: 1 }, e: { r: nspRowIdx, c: 1 } },
        { s: { r: nrRowIdx, c: 2 }, e: { r: nspRowIdx, c: 2 } }
      );
    });

    const wsDkn = XLSX.utils.aoa_to_sheet(dknAoA);
    wsDkn["!merges"] = merges;
    formulaAssignments.forEach(({ r, c, formula, val }) => {
      const addr = XLSX.utils.encode_cell({ r, c });
      wsDkn[addr] = {
        t: "n",
        f: formula,
        v: val ?? 0,
      };
    });
    wsDkn["!cols"] = [
      { wch: 5 },
      { wch: 15 },
      { wch: 24 },
      { wch: 8 },
      ...DKN_SUBJECTS.map(() => ({ wch: 14 })),
    ];
    XLSX.utils.book_append_sheet(wb, wsDkn, "DKN NR-NUSP-NSP");

    // Sheet 2: Flat Template Input NUSP (super easy for manual/batch Excel editing)
    const nuspRows = filteredStudents.map((s, i) => {
      const rec = getStudentRecord(s.nis);
      const row: Record<string, any> = {
        No: i + 1,
        NIS: s.nis,
        "Nama Siswa": s.nama,
        Kelas: s.kelas,
      };
      DKN_SUBJECTS.forEach((sub) => {
        row[sub.shortLabel] = rec.subjects[sub.id]?.nusp ?? "";
      });
      return row;
    });
    const wsNusp = XLSX.utils.json_to_sheet(nuspRows);
    wsNusp["!cols"] = [
      { wch: 5 },
      { wch: 15 },
      { wch: 24 },
      { wch: 10 },
      ...DKN_SUBJECTS.map(() => ({ wch: 16 })),
    ];
    XLSX.utils.book_append_sheet(wb, wsNusp, "Input NUSP (Excel)");

    // Sheet 3: Rincian S1-S5 & Nilai Akhir Sekolah -> NR
    const semRows: Record<string, any>[] = [];
    filteredStudents.forEach((s) => {
      const rec = getStudentRecord(s.nis);
      DKN_SUBJECTS.forEach((sub) => {
        const entry = rec.subjects[sub.id];
        semRows.push({
          NIS: s.nis,
          "Nama Siswa": s.nama,
          "Mata Pelajaran": sub.shortLabel,
          "Sem 1": entry.s1 ?? "",
          "Sem 2": entry.s2 ?? "",
          "Sem 3": entry.s3 ?? "",
          "Sem 4": entry.s4 ?? "",
          "Sem 5": entry.s5 ?? "",
          "Nilai Akhir Sekolah": entry.nilaiAkhirSekolah ?? "",
          NR: entry.nr ?? "",
          NUSP: entry.nusp ?? "",
          NSP: entry.nsp ?? "",
        });
      });
    });
    const wsSem = XLSX.utils.json_to_sheet(semRows);
    wsSem["!cols"] = [
      { wch: 15 },
      { wch: 24 },
      { wch: 28 },
      { wch: 9 },
      { wch: 9 },
      { wch: 9 },
      { wch: 9 },
      { wch: 9 },
      { wch: 18 },
      { wch: 10 },
      { wch: 10 },
      { wch: 10 },
    ];
    XLSX.utils.book_append_sheet(wb, wsSem, "Rincian S1-S5 & NAS");

    XLSX.writeFile(
      wb,
      `Daftar_Kumpulan_Nilai_DKN_${filterClass.replace(/\s+/g, "_")}_${cfg.tahunPelajaran.replace("/", "-")}.xlsx`
    );
    onNotify("✓ File Excel DKN (termasuk sheet Template Input NUSP & Rincian S1–S5) berhasil diunduh.");
  };

  // Excel Import (supports Input NUSP flat sheet, DKN stacked NR/NUSP sheet, and Rincian S1-S5 sheet)
  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target?.result, { type: "binary" });
        const nextRecords: Record<string, DknStudentRecord> = { ...recordsMap };
        let importedStudents = new Set<string>();
        let importedFieldsCount = 0;

        const ensureStudentRec = (nis: string): DknStudentRecord => {
          if (!nextRecords[nis]) {
            nextRecords[nis] = getStudentRecord(nis);
          }
          return nextRecords[nis];
        };

        const findStudentMatch = (nisRaw: string, namaRaw: string): Siswa | undefined => {
          const cleanNis = nisRaw.trim();
          const cleanNama = namaRaw.trim().toLowerCase();
          return students.find(
            (s) =>
              (cleanNis && (s.nis.trim() === cleanNis || (s.nisn || "").trim() === cleanNis)) ||
              (cleanNama && s.nama.trim().toLowerCase() === cleanNama)
          );
        };

        // Process sheets cleanly
        for (const sheetName of wb.SheetNames) {
          const ws = wb.Sheets[sheetName];
          const aoa = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "" });
          if (!aoa || aoa.length < 2) continue;

          // Detect if this is "Rincian S1-S5 & NAS" format
          const firstRowHeaders = (aoa[0] || []).map((h) => String(h).trim());
          const hasMapelCol = firstRowHeaders.some((h) =>
            ["mata pelajaran", "mapel"].includes(h.toLowerCase())
          );

          if (hasMapelCol) {
            const jsonRows = XLSX.utils.sheet_to_json<Record<string, any>>(ws);
            jsonRows.forEach((row) => {
              const nisRaw = String(row["NIS"] ?? row["NOMOR INDUK"] ?? "").trim();
              const namaRaw = String(row["Nama Siswa"] ?? row["NAMA SISWA"] ?? "").trim();
              const stu = findStudentMatch(nisRaw, namaRaw);
              if (!stu) return;

              const mapelRaw = String(row["Mata Pelajaran"] ?? row["Mapel"] ?? "").trim();
              const subDef = matchDknSubjectByHeader(mapelRaw);
              if (!subDef) return;

              const rec = ensureStudentRec(stu.nis);
              const entry = { ...(rec.subjects[subDef.id] || emptySubjectEntry(subDef.id)) };
              let changed = false;

              const s1 = parseScoreVal(row["Sem 1"]);
              const s2 = parseScoreVal(row["Sem 2"]);
              const s3 = parseScoreVal(row["Sem 3"]);
              const s4 = parseScoreVal(row["Sem 4"]);
              const s5 = parseScoreVal(row["Sem 5"]);
              const nas = parseScoreVal(row["Nilai Akhir Sekolah"] ?? row["NAS"]);
              const nrDirect = parseScoreVal(row["NR"]);
              const nuspDirect = parseScoreVal(row["NUSP"]);

              if (s1 !== null) { entry.s1 = s1; changed = true; }
              if (s2 !== null) { entry.s2 = s2; changed = true; }
              if (s3 !== null) { entry.s3 = s3; changed = true; }
              if (s4 !== null) { entry.s4 = s4; changed = true; }
              if (s5 !== null) { entry.s5 = s5; changed = true; }
              if (nas !== null) { entry.nilaiAkhirSekolah = nas; changed = true; }

              const computedNr = computeNrFromEntry(entry);
              if (computedNr !== null) {
                entry.nr = computedNr;
              } else if (nrDirect !== null) {
                entry.nr = nrDirect;
                changed = true;
              }

              if (nuspDirect !== null) {
                entry.nusp = nuspDirect;
                changed = true;
              }

              if (changed) {
                entry.nsp = computeNsp(entry.nr, entry.nusp);
                rec.subjects[subDef.id] = entry;
                rec.updatedAt = Date.now();
                importedStudents.add(stu.nis);
                importedFieldsCount++;
              }
            });
            continue;
          }

          // Detect DKN stacked format (contains header cell "NILAI" + subject row)
          const nilaiHeaderRowIdx = aoa.findIndex((row) =>
            row.some((cell) => String(cell).trim().toUpperCase() === "NILAI")
          );

          if (nilaiHeaderRowIdx >= 0) {
            // Find the row with subject headers (either nilaiHeaderRowIdx or nilaiHeaderRowIdx + 1)
            const candidateHeaderRow =
              aoa[nilaiHeaderRowIdx + 1] &&
              aoa[nilaiHeaderRowIdx + 1].some((c) => matchDknSubjectByHeader(String(c)) !== null)
                ? aoa[nilaiHeaderRowIdx + 1]
                : aoa[nilaiHeaderRowIdx];

            const topHeaderRow = aoa[nilaiHeaderRowIdx];
            const colNis = topHeaderRow.findIndex((c) =>
              ["nomor induk", "nis"].includes(String(c).trim().toLowerCase())
            );
            const colNama = topHeaderRow.findIndex((c) =>
              ["nama siswa", "nama", "nama lengkap"].includes(String(c).trim().toLowerCase())
            );
            const colNilai = topHeaderRow.findIndex(
              (c) => String(c).trim().toUpperCase() === "NILAI"
            );

            const colSubjectMap = new Map<number, DknSubjectDef>();
            candidateHeaderRow.forEach((cellVal, colIdx) => {
              const matched = matchDknSubjectByHeader(String(cellVal));
              if (matched) colSubjectMap.set(colIdx, matched);
            });

            if (colNilai >= 0 && colSubjectMap.size > 0) {
              let activeStu: Siswa | undefined;
              const startRow = candidateHeaderRow === aoa[nilaiHeaderRowIdx] ? nilaiHeaderRowIdx + 1 : nilaiHeaderRowIdx + 2;

              for (let r = startRow; r < aoa.length; r++) {
                const row = aoa[r];
                if (!row) continue;

                const nisCell = colNis >= 0 ? String(row[colNis] || "").trim() : "";
                const namaCell = colNama >= 0 ? String(row[colNama] || "").trim() : "";
                if (nisCell || namaCell) {
                  activeStu = findStudentMatch(nisCell, namaCell);
                }

                const nilaiType = String(row[colNilai] || "").trim().toUpperCase();
                if (!activeStu || (nilaiType !== "NR" && nilaiType !== "NUSP")) continue;

                const rec = ensureStudentRec(activeStu.nis);
                colSubjectMap.forEach((subDef, colIdx) => {
                  const val = parseScoreVal(row[colIdx]);
                  if (val === null) return;
                  const entry = { ...(rec.subjects[subDef.id] || emptySubjectEntry(subDef.id)) };
                  if (nilaiType === "NR") entry.nr = val;
                  if (nilaiType === "NUSP") entry.nusp = val;
                  entry.nsp = computeNsp(entry.nr, entry.nusp);
                  rec.subjects[subDef.id] = entry;
                  rec.updatedAt = Date.now();
                  importedStudents.add(activeStu!.nis);
                  importedFieldsCount++;
                });
              }
              continue;
            }
          }

          // Otherwise: Flat 1-row-per-student sheet (e.g. "Input NUSP (Excel)" or custom Excel)
          const jsonRows = XLSX.utils.sheet_to_json<Record<string, any>>(ws);
          if (jsonRows.length > 0) {
            const sampleKeys = Object.keys(jsonRows[0]);
            const colToSub = new Map<string, DknSubjectDef>();
            sampleKeys.forEach((k) => {
              const matched = matchDknSubjectByHeader(k);
              if (matched) colToSub.set(k, matched);
            });

            if (colToSub.size > 0) {
              jsonRows.forEach((row) => {
                const nisRaw = String(
                  row["NIS"] ?? row["NOMOR INDUK"] ?? row["nis"] ?? ""
                ).trim();
                const namaRaw = String(
                  row["Nama Siswa"] ?? row["Nama Lengkap"] ?? row["Nama"] ?? row["NAMA SISWA"] ?? ""
                ).trim();
                const stu = findStudentMatch(nisRaw, namaRaw);
                if (!stu) return;

                const rec = ensureStudentRec(stu.nis);
                colToSub.forEach((subDef, colKey) => {
                  const val = parseScoreVal(row[colKey]);
                  if (val === null) return;
                  const entry = { ...(rec.subjects[subDef.id] || emptySubjectEntry(subDef.id)) };
                  const upperKey = colKey.toUpperCase();
                  if (upperKey.startsWith("NR ") || upperKey.startsWith("NR_") || upperKey.startsWith("NR-")) {
                    entry.nr = val;
                  } else {
                    entry.nusp = val;
                  }
                  entry.nsp = computeNsp(entry.nr, entry.nusp);
                  rec.subjects[subDef.id] = entry;
                  rec.updatedAt = Date.now();
                  importedStudents.add(stu.nis);
                  importedFieldsCount++;
                });
              });
            }
          }
        }

        if (importedFieldsCount > 0) {
          onUpdateDkn(cfg, nextRecords, true);
          onNotify(
            `✓ Berhasil mengimpor ${importedFieldsCount} nilai dari Excel untuk ${importedStudents.size} siswa (NSP dihitung otomatis).`
          );
        } else {
          onNotify(
            "⚠️ Tidak ada kolom/data yang cocok di file Excel. Gunakan 'Unduh Excel DKN' sebagai template."
          );
        }
      } catch (err) {
        console.error("Excel import error:", err);
        onNotify("⚠️ Gagal membaca file Excel. Pastikan format .xlsx / .xls valid.");
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = "";
  };

  // Print Official DKN via Hidden Iframe (matching NiLai_transkip_1aee000d.pdf)
  const handlePrintDkn = () => {
    if (filteredStudents.length === 0) return;

    const categoryHeaderCells = DKN_CATEGORY_GROUPS.map(
      (g) => `<th colspan="${g.colSpan}" class="cat-th">${escapeHtml(g.kategori)}</th>`
    ).join("");

    const subjectHeaderCells = DKN_SUBJECTS.map(
      (s) =>
        `<th class="sub-th"><div class="vert-wrap"><span>${escapeHtml(s.shortLabel)}</span></div></th>`
    ).join("");

    const bodyRows = filteredStudents
      .map((siswa, idx) => {
        const rec = getStudentRecord(siswa.nis);

        const nrCells = DKN_SUBJECTS.map((s) => {
          const v = rec.subjects[s.id]?.nr;
          return `<td class="num-td">${v !== null && v !== undefined ? formatScoreComma(v) : ""}</td>`;
        }).join("");

        const nuspCells = DKN_SUBJECTS.map((s) => {
          const v = rec.subjects[s.id]?.nusp;
          return `<td class="num-td">${v !== null && v !== undefined ? formatScoreComma(v) : ""}</td>`;
        }).join("");

        const nspCells = DKN_SUBJECTS.map((s) => {
          const v = rec.subjects[s.id]?.nsp;
          return `<td class="num-td nsp-cell">${v !== null && v !== undefined ? formatScoreComma(v) : ""}</td>`;
        }).join("");

        return `
          <tr class="row-nr">
            <td rowspan="3" class="center-td">${idx + 1}</td>
            <td rowspan="3" class="nis-td">${escapeHtml(siswa.nis)}</td>
            <td rowspan="3" class="nama-td">${escapeHtml(siswa.nama)}</td>
            <td class="lbl-td">NR</td>
            ${nrCells}
          </tr>
          <tr class="row-nusp">
            <td class="lbl-td">NUSP</td>
            ${nuspCells}
          </tr>
          <tr class="row-nsp">
            <td class="lbl-td nsp-cell">NSP</td>
            ${nspCells}
          </tr>
        `;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Daftar Kumpulan Nilai - ${escapeHtml(cfg.namaSekolah)}</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 10mm 10mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: Calibri, Arial, Helvetica, sans-serif;
      color: #000;
      background: #fff;
      font-size: 8.5pt;
    }
    .doc-header {
      text-align: center;
      font-weight: 700;
      font-size: 10pt;
      line-height: 1.3;
      margin-bottom: 10px;
    }
    .meta-table {
      margin-left: 70px;
      margin-bottom: 10px;
      font-size: 8.5pt;
      font-weight: 700;
      border-collapse: collapse;
    }
    .meta-table td {
      padding: 1px 4px;
      vertical-align: top;
    }
    .meta-val {
      font-weight: 700;
    }
    .dkn-table {
      width: 100%;
      border-collapse: collapse;
      border: 1.5px solid #000;
    }
    .dkn-table th,
    .dkn-table td {
      border: 1px solid #000;
      padding: 2px 3px;
    }
    .dkn-table thead th {
      font-weight: 700;
      text-align: center;
      vertical-align: middle;
      background: #fff;
      font-size: 7.5pt;
    }
    .cat-th {
      padding: 4px 3px !important;
      font-size: 7.5pt !important;
    }
    .sub-th {
      height: 108px;
      width: 44px;
      padding: 4px 2px !important;
      vertical-align: bottom !important;
    }
    .vert-wrap {
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      margin: 0 auto;
      white-space: normal;
      max-height: 100px;
      text-align: left;
      line-height: 1.1;
      font-size: 7.5pt;
      font-weight: 700;
    }
    .center-td {
      text-align: center;
      vertical-align: middle;
      width: 24px;
    }
    .nis-td {
      text-align: center;
      vertical-align: middle;
      width: 68px;
      font-size: 8pt;
      white-space: nowrap;
    }
    .nama-td {
      text-align: left;
      vertical-align: middle;
      min-width: 120px;
      font-weight: 700;
      font-size: 8pt;
      padding-left: 5px !important;
    }
    .lbl-td {
      text-align: left;
      font-size: 7.5pt;
      width: 34px;
      padding-left: 4px !important;
    }
    .num-td {
      text-align: center;
      font-size: 8pt;
      font-variant-numeric: tabular-nums;
    }
    .nsp-cell {
      background-color: #92D050 !important;
      font-weight: 700 !important;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .row-nsp td {
      border-bottom: 1.4px solid #000;
    }
    .sig-grid {
      display: flex;
      justify-content: space-between;
      margin-top: 22px;
      padding: 0 24px;
      page-break-inside: avoid;
      font-size: 8.5pt;
      line-height: 1.35;
    }
    .sig-col {
      width: 230px;
    }
    .sig-space {
      height: 46px;
    }
    .sig-name {
      font-weight: 700;
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <div class="doc-header">
    <div>DAFTAR KUMPULAN NILAI</div>
    <div>SMK PROVINSI JAWA TIMUR TAHUN PELAJARAN ${escapeHtml(cfg.tahunPelajaran)}</div>
  </div>

  <table class="meta-table">
    <tr><td style="width:160px;">KABUPATEN</td><td style="width:14px;">:</td><td class="meta-val">${escapeHtml(cfg.kabupaten)}</td></tr>
    <tr><td>NAMA SEKOLAH</td><td>:</td><td class="meta-val">${escapeHtml(cfg.namaSekolah)}</td></tr>
    <tr><td>NPSN</td><td>:</td><td class="meta-val">${escapeHtml(cfg.npsn)}</td></tr>
    <tr><td>KOMPETENSI KEAHLIAN*</td><td>:</td><td class="meta-val">${escapeHtml(cfg.kompetensiKeahlian)}</td></tr>
    <tr><td>ALAMAT</td><td>:</td><td class="meta-val">${escapeHtml(cfg.alamat)}</td></tr>
  </table>

  <table class="dkn-table">
    <thead>
      <tr>
        <th rowspan="2" style="width:24px;">NO</th>
        <th rowspan="2" style="width:68px;">NOMOR INDUK</th>
        <th rowspan="2" style="min-width:120px;">NAMA SISWA</th>
        <th rowspan="2" style="width:34px;">NILAI</th>
        ${categoryHeaderCells}
      </tr>
      <tr>
        ${subjectHeaderCells}
      </tr>
    </thead>
    <tbody>
      ${bodyRows}
    </tbody>
  </table>

  <div class="sig-grid">
    <div class="sig-col">
      <div>${escapeHtml(cfg.cabdinLabel)}</div>
      <div class="sig-space"></div>
      <div class="sig-name">${escapeHtml(cfg.cabdinNama)}</div>
      <div style="font-weight:700;">${escapeHtml(cfg.cabdinPangkat)}</div>
      <div>NIP. ${escapeHtml(cfg.cabdinNip)}</div>
    </div>
    <div class="sig-col">
      <div>${escapeHtml(cfg.pengawasLabel)}</div>
      <div class="sig-space"></div>
      <div class="sig-name">${escapeHtml(cfg.pengawasNama)}</div>
      <div style="font-weight:700;">${escapeHtml(cfg.pengawasPangkat)}</div>
      <div>NIP. ${escapeHtml(cfg.pengawasNip)}</div>
    </div>
    <div class="sig-col">
      <div>${escapeHtml(cfg.tempatTanggalTtd)}</div>
      <div>${escapeHtml(cfg.kepsekLabel)}</div>
      <div class="sig-space"></div>
      <div class="sig-name">${escapeHtml(cfg.kepsekNama)}</div>
    </div>
  </div>
</body>
</html>`;

    const existing = document.getElementById("dkn-print-frame");
    if (existing) existing.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "dkn-print-frame";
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
    doc.write(html);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }, 350);
  };

  // Download PDF (jsPDF Landscape A4 matching NiLai_transkip_1aee000d.pdf)
  const handleDownloadPdfDkn = () => {
    if (filteredStudents.length === 0) return;
    setIsExportingPdf(true);
    try {
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth(); // 297mm

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(0, 0, 0);
      doc.text("DAFTAR KUMPULAN NILAI", pageW / 2, 12, { align: "center" });
      doc.text(
        `SMK PROVINSI JAWA TIMUR TAHUN PELAJARAN ${cfg.tahunPelajaran}`,
        pageW / 2,
        16.8,
        { align: "center" }
      );

      doc.setFontSize(8.5);
      const metaRows: [string, string][] = [
        ["KABUPATEN", cfg.kabupaten],
        ["NAMA SEKOLAH", cfg.namaSekolah],
        ["NPSN", cfg.npsn],
        ["KOMPETENSI KEAHLIAN*", cfg.kompetensiKeahlian],
        ["ALAMAT", cfg.alamat],
      ];
      let metaY = 23.5;
      metaRows.forEach(([lbl, val]) => {
        doc.setFont("helvetica", "bold");
        doc.text(lbl, 34, metaY);
        doc.text(":", 78, metaY);
        doc.text(val, 82, metaY);
        metaY += 4.3;
      });

      const headRow1: any[] = [
        { content: "NO", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
        { content: "NOMOR INDUK", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
        { content: "NAMA SISWA", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
        { content: "NILAI", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
      ];
      DKN_CATEGORY_GROUPS.forEach((g) => {
        headRow1.push({
          content: g.kategori,
          colSpan: g.colSpan,
          styles: { halign: "center", valign: "middle" },
        });
      });

      const headRow2: any[] = DKN_SUBJECTS.map((s) => ({
        content: s.shortLabel,
        styles: { halign: "center", valign: "middle", fontSize: 6.3 },
      }));

      const body: any[] = [];
      filteredStudents.forEach((siswa, idx) => {
        const rec = getStudentRecord(siswa.nis);

        const rowNr: any[] = [
          { content: String(idx + 1), rowSpan: 3, styles: { halign: "center", valign: "middle" } },
          { content: siswa.nis, rowSpan: 3, styles: { halign: "center", valign: "middle" } },
          {
            content: siswa.nama,
            rowSpan: 3,
            styles: { halign: "left", valign: "middle", fontStyle: "bold" },
          },
          { content: "NR", styles: { halign: "left" } },
        ];
        const rowNusp: any[] = [{ content: "NUSP", styles: { halign: "left" } }];
        const rowNsp: any[] = [
          {
            content: "NSP",
            styles: { halign: "left", fontStyle: "bold", fillColor: [146, 208, 80] },
          },
        ];

        DKN_SUBJECTS.forEach((s) => {
          const e = rec.subjects[s.id];
          rowNr.push(e.nr !== null && e.nr !== undefined ? formatScoreComma(e.nr) : "");
          rowNusp.push(e.nusp !== null && e.nusp !== undefined ? formatScoreComma(e.nusp) : "");
          rowNsp.push({
            content: e.nsp !== null && e.nsp !== undefined ? formatScoreComma(e.nsp) : "",
            styles: { fontStyle: "bold", fillColor: [146, 208, 80] },
          });
        });

        body.push(rowNr, rowNusp, rowNsp);
      });

      autoTable(doc, {
        startY: metaY + 2,
        margin: { left: 8, right: 8, bottom: 14 },
        head: [headRow1, headRow2],
        body,
        theme: "grid",
        styles: {
          font: "helvetica",
          fontSize: 7,
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
          cellPadding: { top: 1.2, right: 1, bottom: 1.2, left: 1 },
          halign: "center",
          valign: "middle",
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          fontStyle: "bold",
          lineColor: [0, 0, 0],
          lineWidth: 0.3,
        },
        columnStyles: {
          0: { cellWidth: 8 },
          1: { cellWidth: 21 },
          2: { cellWidth: 34, halign: "left" },
          3: { cellWidth: 11, halign: "left" },
        },
      });

      const finalY = (doc as any).lastAutoTable?.finalY || 150;
      const pageH = doc.internal.pageSize.getHeight();
      let sigY = finalY + 10;
      if (sigY + 32 > pageH) {
        doc.addPage();
        sigY = 22;
      }

      doc.setFontSize(8.5);
      doc.setTextColor(0, 0, 0);

      // Left: Cabdin
      doc.setFont("helvetica", "normal");
      doc.text(cfg.cabdinLabel, 18, sigY);
      doc.setFont("helvetica", "bold");
      doc.text(cfg.cabdinNama, 18, sigY + 18);
      doc.line(18, sigY + 18.8, 18 + doc.getTextWidth(cfg.cabdinNama), sigY + 18.8);
      doc.text(cfg.cabdinPangkat, 18, sigY + 22.5);
      doc.setFont("helvetica", "normal");
      doc.text(`NIP. ${cfg.cabdinNip}`, 18, sigY + 26.5);

      // Center: Pengawas
      doc.text(cfg.pengawasLabel, 118, sigY);
      doc.setFont("helvetica", "bold");
      doc.text(cfg.pengawasNama, 118, sigY + 18);
      doc.line(118, sigY + 18.8, 118 + doc.getTextWidth(cfg.pengawasNama), sigY + 18.8);
      doc.text(cfg.pengawasPangkat, 118, sigY + 22.5);
      doc.setFont("helvetica", "normal");
      doc.text(`NIP. ${cfg.pengawasNip}`, 118, sigY + 26.5);

      // Right: Kepala Sekolah
      doc.text(cfg.tempatTanggalTtd, 218, sigY);
      doc.text(cfg.kepsekLabel, 218, sigY + 4.3);
      doc.setFont("helvetica", "bold");
      doc.text(cfg.kepsekNama, 218, sigY + 18);
      doc.line(218, sigY + 18.8, 218 + doc.getTextWidth(cfg.kepsekNama), sigY + 18.8);

      doc.save(
        `Daftar_Kumpulan_Nilai_DKN_${filterClass.replace(/\s+/g, "_")}_${cfg.tahunPelajaran.replace("/", "-")}.pdf`
      );
      onNotify("✓ PDF Daftar Kumpulan Nilai (DKN) berhasil diunduh.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Summary metrics
  const stats = useMemo(() => {
    let nrFilled = 0;
    let nuspFilled = 0;
    let nspFilled = 0;
    let totalNspSum = 0;

    filteredStudents.forEach((s) => {
      const rec = getStudentRecord(s.nis);
      DKN_SUBJECTS.forEach((sub) => {
        const e = rec.subjects[sub.id];
        if (e.nr !== null && e.nr !== undefined) nrFilled++;
        if (e.nusp !== null && e.nusp !== undefined) nuspFilled++;
        if (e.nsp !== null && e.nsp !== undefined) {
          nspFilled++;
          totalNspSum += e.nsp;
        }
      });
    });

    const totalCells = filteredStudents.length * DKN_SUBJECTS.length;
    const avgNsp = nspFilled > 0 ? totalNspSum / nspFilled : null;
    return { nrFilled, nuspFilled, nspFilled, totalCells, avgNsp };
  }, [filteredStudents, recordsMap]);

  return (
    <div className="space-y-4">
      {/* Top Explanation & Action Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Calculator className="h-4.5 w-4.5 text-emerald-700 shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Daftar Kumpulan Nilai (DKN): NR · NUSP · NSP
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Kolom <strong>NR</strong> diambil dari rata-rata nilai akhir Semester 1–5 dan Nilai Akhir Sekolah, <strong>NUSP</strong> diisi manual atau Excel, dan <strong>NSP</strong> dihitung otomatis: <span className="font-mono text-slate-700">(NR × 40%) + (NUSP × 60%)</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{showSettings ? "Tutup Pengaturan DKN" : "Pengaturan DKN"}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveAll}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan DKN</span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed Stats */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-2 border-t border-slate-100 tabular-nums">
          <span>
            Siswa: <strong className="text-slate-900">{filteredStudents.length}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Sel NR terisi: <strong className="text-slate-900">{stats.nrFilled}/{stats.totalCells}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Sel NUSP terisi: <strong className="text-slate-900">{stats.nuspFilled}/{stats.totalCells}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Rata-rata NSP Keseluruhan:{" "}
            <strong className="text-emerald-700">
              {stats.avgNsp !== null ? formatScoreComma(stats.avgNsp) : "-"}
            </strong>
          </span>
        </div>

        {/* Primary Workflow Buttons */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => syncSemestersFromLeger(filteredStudents)}
              disabled={filteredStudents.length === 0}
              className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Ambil Sem 1–5 &amp; Nilai Akhir → NR</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredStudents.length === 0}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              <span>Unduh Excel / Template NUSP</span>
            </button>

            <label className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5">
              <Upload className="h-3.5 w-3.5 text-emerald-700" />
              <span>Input / Impor Excel NUSP</span>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportExcel}
                className="hidden"
              />
            </label>

            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
              <span className="text-[11px] font-medium text-slate-600 whitespace-nowrap">
                Isi NUSP Kosong:
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={bulkNuspScore}
                onChange={(e) => setBulkNuspScore(e.target.value)}
                className="w-12 text-center border border-slate-200 rounded px-1 py-0.5 text-xs font-semibold tabular-nums bg-white"
              />
              <button
                type="button"
                onClick={handleBulkFillNusp}
                disabled={filteredStudents.length === 0}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                Terapkan
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onApplyNspToTranscripts(recordsMap)}
              disabled={filteredStudents.length === 0}
              className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              title="Salin hasil perhitungan NSP setiap mapel ke Transkrip Nilai siswa"
            >
              <ArrowRightCircle className="h-3.5 w-3.5 text-amber-700" />
              <span>Terapkan NSP ke Transkrip</span>
            </button>

            <button
              type="button"
              onClick={handlePrintDkn}
              disabled={filteredStudents.length === 0}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak DKN</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdfDkn}
              disabled={filteredStudents.length === 0 || isExportingPdf}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExportingPdf ? "Membuat PDF..." : "Unduh PDF DKN"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible DKN Settings */}
      {showSettings && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Identitas Dokumen &amp; Penandatangan DKN
              </h4>
              <p className="text-xs text-slate-500">
                Sesuaikan tahun pelajaran, kompetensi keahlian, dan pejabat pengesahan Daftar Kumpulan Nilai.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateDkn(cfg, recordsMap, true);
                setShowSettings(false);
                onNotify("✓ Pengaturan DKN berhasil disimpan.");
              }}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer flex items-center gap-1.5"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan Pengaturan</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {[
              ["Tahun Pelajaran", "tahunPelajaran"],
              ["Kabupaten", "kabupaten"],
              ["Nama Sekolah", "namaSekolah"],
              ["NPSN", "npsn"],
              ["Kompetensi Keahlian", "kompetensiKeahlian"],
              ["Alamat Sekolah", "alamat"],
              ["Cabang Dinas (Label)", "cabdinLabel"],
              ["Pejabat Cabdin (Nama)", "cabdinNama"],
              ["Pangkat Cabdin", "cabdinPangkat"],
              ["NIP Cabdin", "cabdinNip"],
              ["Pengawas (Label)", "pengawasLabel"],
              ["Pengawas SMK (Nama)", "pengawasNama"],
              ["Pangkat Pengawas", "pengawasPangkat"],
              ["NIP Pengawas", "pengawasNip"],
              ["Tempat & Tanggal TTD", "tempatTanggalTtd"],
              ["Kepala Sekolah (Nama)", "kepsekNama"],
            ].map(([label, key]) => (
              <div key={key}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {label}
                </label>
                <input
                  type="text"
                  value={(cfg as any)[key] || ""}
                  onChange={(e) =>
                    onUpdateDkn({ ...cfg, [key]: e.target.value }, recordsMap, false)
                  }
                  className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Official DKN Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada siswa terdaftar pada filter kelas ini.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[680px] overflow-y-auto">
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-30 bg-white">
                {/* Category Header Row */}
                <tr className="bg-slate-100 text-slate-900 font-bold text-[11px]">
                  <th
                    rowSpan={2}
                    className="border border-slate-300 px-2 py-2 text-center w-10 sticky left-0 z-40 bg-slate-100"
                  >
                    NO
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-300 px-2 py-2 text-center min-w-[95px] sticky left-10 z-40 bg-slate-100"
                  >
                    NOMOR INDUK
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-300 px-2.5 py-2 text-left min-w-[175px] sticky left-[135px] z-40 bg-slate-100"
                  >
                    NAMA SISWA
                  </th>
                  <th
                    rowSpan={2}
                    className="border border-slate-300 px-2 py-2 text-center min-w-[54px] sticky left-[310px] z-40 bg-slate-100 shadow-xs"
                  >
                    NILAI
                  </th>
                  {DKN_CATEGORY_GROUPS.map((grp) => (
                    <th
                      key={grp.kategori}
                      colSpan={grp.colSpan}
                      className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap"
                    >
                      {grp.kategori}
                    </th>
                  ))}
                </tr>

                {/* Subject Header Row */}
                <tr className="bg-slate-50 text-slate-800 font-semibold text-[10px]">
                  {DKN_SUBJECTS.map((sub) => (
                    <th
                      key={sub.id}
                      className="border border-slate-300 px-1.5 py-2 text-center min-w-[82px] leading-tight align-middle"
                    >
                      {sub.shortLabel}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredStudents.map((siswa, idx) => {
                  const rec = getStudentRecord(siswa.nis);
                  const semFilledCount = DKN_SUBJECTS.filter((s) => {
                    const e = rec.subjects[s.id];
                    return [e.s1, e.s2, e.s3, e.s4, e.s5, e.nilaiAkhirSekolah].some(
                      (v) => v !== null && v !== undefined
                    );
                  }).length;

                  return (
                    <React.Fragment key={siswa.nis}>
                      {/* ROW 1: NR */}
                      <tr className="bg-white hover:bg-slate-50/70">
                        <td
                          rowSpan={3}
                          className="border border-slate-300 px-2 py-1.5 text-center font-medium text-slate-600 tabular-nums sticky left-0 z-20 bg-white align-middle"
                        >
                          {idx + 1}
                        </td>
                        <td
                          rowSpan={3}
                          className="border border-slate-300 px-2 py-1.5 text-center font-mono text-[11px] text-slate-700 tabular-nums sticky left-10 z-20 bg-white align-middle whitespace-nowrap"
                        >
                          {siswa.nis}
                        </td>
                        <td
                          rowSpan={3}
                          className="border border-slate-300 px-2.5 py-1.5 text-left sticky left-[135px] z-20 bg-white align-middle"
                        >
                          <div className="font-bold text-slate-900 text-xs leading-snug">
                            {siswa.nama}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSemesterModalStudent(siswa)}
                            className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 hover:text-indigo-900 cursor-pointer"
                            title="Input atau lihat rincian Semester 1-5 & Nilai Akhir Sekolah"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>
                              Sem 1–5 &amp; NAS ({semFilledCount}/{DKN_SUBJECTS.length})
                            </span>
                          </button>
                        </td>
                        <td className="border border-slate-300 px-2 py-1 text-left font-semibold text-slate-700 text-[11px] sticky left-[310px] z-20 bg-white shadow-xs">
                          NR
                        </td>
                        {DKN_SUBJECTS.map((sub) => {
                          const entry = rec.subjects[sub.id];
                          return (
                            <td key={sub.id} className="border border-slate-300 p-0.5 bg-white">
                              <DecimalScoreCell
                                value={entry.nr}
                                ariaLabel={`NR ${sub.shortLabel} ${siswa.nama}`}
                                onCommit={(val) =>
                                  updateSubjectCell(siswa.nis, sub.id, { nr: val }, false)
                                }
                              />
                            </td>
                          );
                        })}
                      </tr>

                      {/* ROW 2: NUSP */}
                      <tr className="bg-slate-50/40 hover:bg-slate-50">
                        <td className="border border-slate-300 px-2 py-1 text-left font-semibold text-slate-700 text-[11px] sticky left-[310px] z-20 bg-slate-50 shadow-xs">
                          NUSP
                        </td>
                        {DKN_SUBJECTS.map((sub) => {
                          const entry = rec.subjects[sub.id];
                          return (
                            <td
                              key={sub.id}
                              className="border border-slate-300 p-0.5 bg-amber-50/30"
                            >
                              <DecimalScoreCell
                                value={entry.nusp}
                                ariaLabel={`NUSP ${sub.shortLabel} ${siswa.nama}`}
                                bgClass="bg-amber-50/30"
                                onCommit={(val) =>
                                  updateSubjectCell(siswa.nis, sub.id, { nusp: val }, false)
                                }
                              />
                            </td>
                          );
                        })}
                      </tr>

                      {/* ROW 3: NSP (Auto Calculated, Green Highlight matching PDF) */}
                      <tr className="border-b-2 border-slate-400">
                        <td
                          className="border border-slate-300 px-2 py-1 text-left font-bold text-slate-900 text-[11px] sticky left-[310px] z-20 shadow-xs"
                          style={{ backgroundColor: "#92D050" }}
                        >
                          NSP
                        </td>
                        {DKN_SUBJECTS.map((sub) => {
                          const entry = rec.subjects[sub.id];
                          return (
                            <td
                              key={sub.id}
                              className="border border-slate-300 px-1.5 py-1 text-center font-bold text-slate-900 text-[11px] tabular-nums"
                              style={{ backgroundColor: "#92D050" }}
                              title="NSP = (NR × 40)/100 + (NUSP × 60)/100"
                            >
                              {entry.nsp !== null && entry.nsp !== undefined
                                ? formatScoreComma(entry.nsp)
                                : "-"}
                            </td>
                          );
                        })}
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Rincian Semester 1-5 & Nilai Akhir Sekolah -> NR */}
      {semesterModalStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm sm:text-base font-bold text-slate-900">
                  Rincian Nilai Semester 1–5 &amp; Nilai Akhir Sekolah (NR)
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {semesterModalStudent.nama} · NIS: {semesterModalStudent.nis} · Kelas{" "}
                  {semesterModalStudent.kelas}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => syncSemestersFromLeger([semesterModalStudent])}
                  className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Ambil dari Nilai / Leger</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateDkn(cfg, recordsMap, true);
                    setSemesterModalStudent(null);
                    onNotify(
                      `✓ Rincian NR & NSP untuk ${semesterModalStudent.nama} berhasil disimpan.`
                    );
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Simpan &amp; Tutup</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSemesterModalStudent(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="overflow-auto flex-1 p-4">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold">
                    <th className="border border-slate-200 px-2.5 py-2 text-left">
                      Mata Pelajaran
                    </th>
                    <th className="border border-slate-200 px-2 py-2 text-center w-18">Sem 1</th>
                    <th className="border border-slate-200 px-2 py-2 text-center w-18">Sem 2</th>
                    <th className="border border-slate-200 px-2 py-2 text-center w-18">Sem 3</th>
                    <th className="border border-slate-200 px-2 py-2 text-center w-18">Sem 4</th>
                    <th className="border border-slate-200 px-2 py-2 text-center w-18">Sem 5</th>
                    <th className="border border-slate-200 px-2 py-2 text-center w-24">
                      Nilai Akhir Sekolah
                    </th>
                    <th className="border border-slate-200 px-2 py-2 text-center w-20 bg-indigo-50 text-indigo-900">
                      NR
                    </th>
                    <th className="border border-slate-200 px-2 py-2 text-center w-20 bg-amber-50 text-amber-900">
                      NUSP
                    </th>
                    <th
                      className="border border-slate-200 px-2 py-2 text-center w-20 text-slate-900"
                      style={{ backgroundColor: "#92D050" }}
                    >
                      NSP
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {DKN_SUBJECTS.map((sub) => {
                    const rec = getStudentRecord(semesterModalStudent.nis);
                    const entry = rec.subjects[sub.id];
                    return (
                      <tr key={sub.id} className="hover:bg-slate-50/60">
                        <td className="border border-slate-200 px-2.5 py-1.5 font-medium text-slate-800">
                          <div>{sub.shortLabel}</div>
                          <div className="text-[10px] text-slate-400">{sub.kategori}</div>
                        </td>
                        {(["s1", "s2", "s3", "s4", "s5", "nilaiAkhirSekolah"] as const).map(
                          (field) => (
                            <td key={field} className="border border-slate-200 p-0.5">
                              <DecimalScoreCell
                                value={entry[field]}
                                ariaLabel={`${field} ${sub.shortLabel}`}
                                onCommit={(val) =>
                                  updateSubjectCell(
                                    semesterModalStudent.nis,
                                    sub.id,
                                    { [field]: val },
                                    true
                                  )
                                }
                              />
                            </td>
                          )
                        )}
                        <td className="border border-slate-200 px-2 py-1.5 text-center font-bold text-indigo-900 bg-indigo-50/40 tabular-nums">
                          {entry.nr !== null ? formatScoreComma(entry.nr) : "-"}
                        </td>
                        <td className="border border-slate-200 p-0.5 bg-amber-50/40">
                          <DecimalScoreCell
                            value={entry.nusp}
                            ariaLabel={`NUSP ${sub.shortLabel}`}
                            bgClass="bg-amber-50/40"
                            onCommit={(val) =>
                              updateSubjectCell(
                                semesterModalStudent.nis,
                                sub.id,
                                { nusp: val },
                                false
                              )
                            }
                          />
                        </td>
                        <td
                          className="border border-slate-200 px-2 py-1.5 text-center font-bold text-slate-900 tabular-nums"
                          style={{ backgroundColor: "#92D050" }}
                        >
                          {entry.nsp !== null ? formatScoreComma(entry.nsp) : "-"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
