import React, { useState, useEffect, useMemo } from "react";
import {
  Siswa,
  NilaiSiswa,
  AppBranding,
  Pengguna,
  MuatanKategori,
  TranskripMapelItem,
  TranskripSiswa,
  StatusKelulusan,
  KelulusanConfig,
  KelulusanDatabase,
  DknConfig,
  DknStudentRecord,
} from "../types";
import { syncToFirestore, subscribeToDataset } from "../services/firebaseSync";
import DknRekapManager, {
  DEFAULT_DKN_CONFIG,
  DKN_SUBJECTS,
  computeNsp,
} from "./DknRekapManager";
import {
  GraduationCap,
  FileText,
  Printer,
  Download,
  FileSpreadsheet,
  Upload,
  Save,
  Search,
  CheckCircle2,
  Settings,
  Plus,
  Trash2,
  RefreshCw,
  UserCheck,
  Award,
  Eye,
  Edit3,
  ChevronRight,
  Calculator,
} from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface KelulusanManagerProps {
  students: Siswa[];
  subjects: string[];
  availableClasses: string[];
  jadwalList?: any[];
  branding?: AppBranding;
  adminUser?: Pengguna | null;
}

const DEFAULT_CREST_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <defs>
    <linearGradient id="crestGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#facc15"/>
      <stop offset="100%" stop-color="#ca8a04"/>
    </linearGradient>
  </defs>
  <path d="M60 8 L108 24 V60 C108 88 86 106 60 114 C34 106 12 88 12 60 V24 Z" fill="#991b1b" stroke="#facc15" stroke-width="5"/>
  <path d="M60 15 L100 28 V60 C100 83 82 98 60 105 C38 98 20 83 20 60 V28 Z" fill="#facc15"/>
  <path d="M60 22 L92 33 V59 C92 78 78 91 60 97 C42 91 28 78 28 59 V33 Z" fill="#fffbeb"/>
  <path d="M36 52 L60 40 L84 52 L60 64 Z" fill="#991b1b"/>
  <rect x="44" y="65" width="32" height="14" rx="2" fill="#1e3a8a"/>
  <text x="60" y="34" font-family="serif" font-size="9" font-weight="bold" fill="#7f1d1d" text-anchor="middle">SMK AL MUALLAM</text>
  <text x="60" y="88" font-family="sans-serif" font-size="6.5" font-weight="bold" fill="#7f1d1d" text-anchor="middle">KARANGPENANG</text>
</svg>
`;

const DEFAULT_TEMPLATE_MAPEL: Omit<TranskripMapelItem, "nilai">[] = [
  // Muatan Nasional
  { id: "mn_1", kategori: "Muatan Nasional", noLabel: "1", namaMapel: "Pendidikan Agama dan Budi Pekerti" },
  { id: "mn_2", kategori: "Muatan Nasional", noLabel: "2", namaMapel: "Pendidikan Pancasila dan Kewarganegaraan" },
  { id: "mn_3", kategori: "Muatan Nasional", noLabel: "3", namaMapel: "Bahasa Indonesia" },
  { id: "mn_4", kategori: "Muatan Nasional", noLabel: "4", namaMapel: "Matematika" },
  { id: "mn_5", kategori: "Muatan Nasional", noLabel: "5", namaMapel: "Sejarah Indonesia" },
  { id: "mn_6", kategori: "Muatan Nasional", noLabel: "6", namaMapel: "Bahasa Inggris dan Bahasa Asing Lainnya" },
  // Muatan Kewilayahan
  { id: "mk_1", kategori: "Muatan Kewilayahan", noLabel: "1", namaMapel: "Seni Budaya" },
  { id: "mk_2", kategori: "Muatan Kewilayahan", noLabel: "2", namaMapel: "Pendidikan Jasmani, Olah Raga dan Kesehatan" },
  { id: "mk_3_hdr", kategori: "Muatan Kewilayahan", noLabel: "3", namaMapel: "Muatan Lokal", isMuatanLokalHeader: true },
  { id: "mk_3_1", kategori: "Muatan Kewilayahan", noLabel: "", namaMapel: "Bahasa Madura", isMuatanLokal: true },
  { id: "mk_3_2", kategori: "Muatan Kewilayahan", noLabel: "", namaMapel: "............................", isMuatanLokal: true },
  // Muatan Peminatan Kejuruan
  { id: "mp_1", kategori: "Muatan Peminatan Kejuruan", noLabel: "1", namaMapel: "Simulasi dan Komunikasi Digital" },
  { id: "mp_2", kategori: "Muatan Peminatan Kejuruan", noLabel: "2", namaMapel: "Fisika" },
  { id: "mp_3", kategori: "Muatan Peminatan Kejuruan", noLabel: "3", namaMapel: "Kimia" },
  { id: "mp_4", kategori: "Muatan Peminatan Kejuruan", noLabel: "4", namaMapel: "Dasar Program Keahlian" },
  { id: "mp_5", kategori: "Muatan Peminatan Kejuruan", noLabel: "5", namaMapel: "Kompetensi Keahlian" },
];

const DEFAULT_KELULUSAN_CONFIG: KelulusanConfig = {
  kopYayasan: 'YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”',
  kopSekolah: "SMK AL MUALLAM",
  kopAkreditasi: "TERAKREDITASI",
  kopNpsnNss: "NPSN : 20579486          NSS : 322052713025",
  kopAlamat: "Dusun Tlambah, Kec. Karangpenang, Kab. Sampang",
  kopKontak:
    "Telp. 087850405647 E-mail : skm.almuallam199@gmail.com, info@smkalmuallam.sch.id, Website: www.smkalmuallam.sch.id",
  satuanPendidikan: "SMK AL Muallam",
  npsn: "20579486",
  prefixNomorTranskrip: "400.3.8.1/79",
  suffixNomorTranskrip: "SMK-AL.M/TRANSKRIP/V/2026",
  defaultTanggalKelulusan: "04 Mei 2026",
  defaultPeminatan: "Teknik Komputer dan Jaringan",
  tempatTtd: "Kab. Sampang",
  tanggalTtd: "04 Mei 2026",
  namaKepsek: "HALILI MAULANA, M.Pd",
  nipKepsek: "...........................",
};

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatScoreComma(val: number | null | undefined): string {
  if (val === null || val === undefined || isNaN(val)) return "";
  return val.toFixed(2).replace(".", ",");
}

function parseScoreInput(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned) return null;
  const parsed = parseFloat(cleaned);
  if (isNaN(parsed)) return null;
  return Math.min(100, Math.max(0, Math.round(parsed * 100) / 100));
}

function isPlaceholderRow(namaMapel: string): boolean {
  const trimmed = (namaMapel || "").trim();
  return !trimmed || /^[.\s_-]+$/.test(trimmed);
}

function calculateTranscriptAverage(mapelList: TranskripMapelItem[]): number | null {
  let sum = 0;
  let count = 0;
  for (const item of mapelList) {
    if (item.isMuatanLokalHeader) continue;
    if (item.nilai !== null && item.nilai !== undefined && !isNaN(item.nilai)) {
      sum += item.nilai;
      count++;
    }
  }
  if (count === 0) return null;
  return Math.round((sum / count) * 100) / 100;
}

function matchSubjectScoreFromGrades(
  nis: string,
  targetMapelName: string,
  grades: Record<string, NilaiSiswa>
): number | null {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .trim();

  const targetNorm = norm(targetMapelName);
  if (!targetNorm || isPlaceholderRow(targetMapelName)) return null;

  const synonyms: Record<string, string[]> = {
    pendidikanagamadanbudipekerti: ["pai", "pendidikanagama", "agama", "pabp"],
    pendidikanpancasiladankewarganegaraan: ["ppkn", "pkn", "pancasila", "kewarganegaraan"],
    bahasaindonesia: ["bindo", "bindonesia", "bahasaindonesia"],
    matematika: ["mtk", "matematika"],
    sejarahindonesia: ["sejarah", "sejarahindonesia"],
    bahasainggrisdanbahasaasinglainnya: ["bing", "binggris", "bahasainggris", "inggris"],
    senibudaya: ["senibudaya", "sbd", "seni"],
    pendidikanjasmaniolahragadankesehatan: ["pjok", "penjas", "penjaskes", "olahraga"],
    bahasamadura: ["bahasamadura", "madura", "mulok"],
    simulasidankomunikasidigital: ["simdig", "simulasidigital", "simkomdig", "informatika"],
    fisika: ["fisika"],
    kimia: ["kimia"],
    dasarprogramkeahlian: ["dasarkejuruan", "dpk", "dasarprogramkeahlian", "produktif"],
    kompetensikeahlian: ["kompetensikeahlian", "produktif", "kk", "tkj"],
  };

  const studentEntries = Object.values(grades).filter(
    (g) => (g.nis || "").trim() === (nis || "").trim()
  );
  if (studentEntries.length === 0) return null;

  const computeFinal = (g: NilaiSiswa) => {
    const avgWeeks = (g.minggu1 + g.minggu2 + g.minggu3 + g.minggu4) / 4;
    const raw = avgWeeks * 0.4 + g.uts * 0.3 + g.uas * 0.3;
    return Math.round(raw * 100) / 100;
  };

  // 1. Exact normalized match
  for (const g of studentEntries) {
    if (norm(g.mataPelajaran) === targetNorm) {
      const val = computeFinal(g);
      return val > 0 ? val : null;
    }
  }

  // 2. Synonym / partial match
  const aliasList = synonyms[targetNorm] || [];
  for (const g of studentEntries) {
    const gNorm = norm(g.mataPelajaran);
    if (
      gNorm.includes(targetNorm) ||
      targetNorm.includes(gNorm) ||
      aliasList.some((al) => gNorm.includes(al) || al.includes(gNorm))
    ) {
      const val = computeFinal(g);
      return val > 0 ? val : null;
    }
  }

  return null;
}

function formatTtl(siswa: Siswa): string {
  const tempat = (siswa.tempatLahir || "").trim();
  const tgl = (siswa.tanggalLahir || "").trim();
  if (tempat && tgl) return `${tempat}, ${tgl}`;
  return tempat || tgl || "";
}

function buildDefaultTranscriptForStudent(
  siswa: Siswa,
  indexInList: number,
  config: KelulusanConfig
): TranskripSiswa {
  const seqNum = String(indexInList + 1).padStart(3, "0");
  return {
    nis: siswa.nis,
    namaLengkap: siswa.nama,
    nisn: siswa.nisn || "",
    tempatTanggalLahir: formatTtl(siswa),
    nomorTranskrip: `${config.prefixNomorTranskrip}/${seqNum}/${config.suffixNomorTranskrip}`,
    nomorIjazah: "",
    tanggalKelulusan: config.defaultTanggalKelulusan,
    peminatan: config.defaultPeminatan,
    statusKelulusan: "Belum Ditentukan",
    mapelList: DEFAULT_TEMPLATE_MAPEL.map((m) => ({
      ...m,
      nilai: null,
    })),
  };
}

export default function KelulusanManager({
  students,
  availableClasses,
  branding,
  adminUser,
}: KelulusanManagerProps) {
  const [subTab, setSubTab] = useState<"daftar" | "rekapNilai" | "transkrip" | "pengaturan">("daftar");

  // Default filter to XII class if present, otherwise "Semua"
  const classOptions = useMemo(() => {
    const set = new Set<string>(["Semua"]);
    availableClasses.forEach((c) => set.add(c));
    return Array.from(set);
  }, [availableClasses]);

  const [filterClass, setFilterClass] = useState<string>(() => {
    const xiiClass = availableClasses.find((c) => c.toUpperCase().startsWith("XII"));
    return xiiClass || "Semua";
  });
  const [filterStatus, setFilterStatus] = useState<string>("Semua");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [dbState, setDbState] = useState<KelulusanDatabase>(() => {
    try {
      const saved = localStorage.getItem("smk_kelulusan_db");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          return {
            config: { ...DEFAULT_KELULUSAN_CONFIG, ...(parsed.config || {}) },
            transcripts: parsed.transcripts || {},
            dknConfig: { ...DEFAULT_DKN_CONFIG, ...(parsed.dknConfig || {}) },
            dknRecords: parsed.dknRecords || {},
          };
        }
      }
    } catch {
      // ignore
    }
    return {
      config: DEFAULT_KELULUSAN_CONFIG,
      transcripts: {},
      dknConfig: DEFAULT_DKN_CONFIG,
      dknRecords: {},
    };
  });

  const [grades, setGrades] = useState<Record<string, NilaiSiswa>>({});
  const [selectedNis, setSelectedNis] = useState<string>("");
  const [notice, setNotice] = useState<string>("");
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  // Sync Kepala Sekolah from teachers list if available and config is still default
  useEffect(() => {
    try {
      const savedTeachers = localStorage.getItem("smk_teachers_db");
      if (savedTeachers) {
        const list = JSON.parse(savedTeachers);
        const kepsek = Array.isArray(list)
          ? list.find((t: any) => t.jabatan?.toLowerCase().includes("kepala sekolah"))
          : null;
        if (kepsek && dbState.config.namaKepsek === DEFAULT_KELULUSAN_CONFIG.namaKepsek) {
          setDbState((prev) => ({
            ...prev,
            config: {
              ...prev.config,
              namaKepsek: kepsek.nama || prev.config.namaKepsek,
              nipKepsek: kepsek.nip ? kepsek.nip : prev.config.nipKepsek,
            },
          }));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Load & subscribe to kelulusan DB and nilai siswa
  useEffect(() => {
    try {
      const savedGrades = localStorage.getItem("smk_nilai_siswa");
      if (savedGrades) setGrades(JSON.parse(savedGrades));
    } catch {
      // ignore
    }

    const unsubKelulusan = subscribeToDataset("smk_kelulusan_db", (data) => {
      if (data && typeof data === "object") {
        setDbState({
          config: { ...DEFAULT_KELULUSAN_CONFIG, ...(data.config || {}) },
          transcripts: data.transcripts || {},
          dknConfig: { ...DEFAULT_DKN_CONFIG, ...(data.dknConfig || {}) },
          dknRecords: data.dknRecords || {},
        });
      }
    });

    const unsubGrades = subscribeToDataset("smk_nilai_siswa", (data) => {
      if (data && typeof data === "object") setGrades(data);
    });

    return () => {
      unsubKelulusan();
      unsubGrades();
    };
  }, []);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 5000);
  };

  const persistDb = (nextDb: KelulusanDatabase, immediate = false) => {
    setDbState(nextDb);
    syncToFirestore("smk_kelulusan_db", nextDb, immediate);
  };

  const handleUpdateDkn = (
    nextDknConfig: DknConfig,
    nextDknRecords: Record<string, DknStudentRecord>,
    persist = false
  ) => {
    const nextDb: KelulusanDatabase = {
      ...dbState,
      dknConfig: nextDknConfig,
      dknRecords: nextDknRecords,
    };
    if (persist) {
      persistDb(nextDb, true);
    } else {
      setDbState(nextDb);
    }
  };

  const handleApplyNspToTranscripts = (dknRecordsMap: Record<string, DknStudentRecord>) => {
    if (filteredStudents.length === 0) return;
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "").trim();
    const nextTranscripts = { ...dbState.transcripts };
    let updatedStudentsCount = 0;

    filteredStudents.forEach((siswa) => {
      const dknRec = dknRecordsMap[siswa.nis];
      if (!dknRec || !dknRec.subjects) return;

      const idx = students.findIndex((st) => st.nis === siswa.nis);
      const existingTr = nextTranscripts[siswa.nis] || buildDefaultTranscriptForStudent(siswa, idx >= 0 ? idx : 0, dbState.config);
      let changed = false;

      const nextMapel = existingTr.mapelList.map((item) => {
        if (item.isMuatanLokalHeader || isPlaceholderRow(item.namaMapel)) return item;
        const itemNorm = norm(item.namaMapel);
        const dknMatch = DKN_SUBJECTS.find(
          (ds) =>
            norm(ds.transcriptName) === itemNorm ||
            norm(ds.shortLabel) === itemNorm ||
            ds.aliases.some((a) => itemNorm.includes(norm(a)))
        );
        if (!dknMatch) return item;
        const dknSub = dknRec.subjects[dknMatch.id];
        if (!dknSub) return item;
        const nspVal = dknSub.nsp ?? computeNsp(dknSub.nr, dknSub.nusp);
        if (nspVal !== null && nspVal !== undefined) {
          changed = true;
          return { ...item, nilai: nspVal };
        }
        return item;
      });

      if (changed) {
        updatedStudentsCount++;
        nextTranscripts[siswa.nis] = {
          ...existingTr,
          mapelList: nextMapel,
          updatedAt: Date.now(),
        };
      }
    });

    if (updatedStudentsCount > 0) {
      persistDb({ ...dbState, transcripts: nextTranscripts, dknRecords: dknRecordsMap }, true);
      showToast(`✓ Nilai NSP dari DKN berhasil diterapkan ke Transkrip Nilai untuk ${updatedStudentsCount} siswa.`);
    } else {
      showToast("ℹ️ Belum ada nilai NSP yang terisi untuk disalin ke Transkrip.");
    }
  };

  // Filtered students list
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s, idx) => {
      const matchesClass = filterClass === "Semua" || s.kelas === filterClass;
      const matchesSearch =
        !q ||
        s.nama.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        (s.nisn || "").toLowerCase().includes(q);
      const tr =
        dbState.transcripts[s.nis] ||
        buildDefaultTranscriptForStudent(s, idx, dbState.config);
      const matchesStatus =
        filterStatus === "Semua" || tr.statusKelulusan === filterStatus;
      return matchesClass && matchesSearch && matchesStatus;
    });
  }, [students, filterClass, filterStatus, searchQuery, dbState]);

  // Keep a valid selectedNis
  useEffect(() => {
    if (!selectedNis && filteredStudents.length > 0) {
      setSelectedNis(filteredStudents[0].nis);
    } else if (
      selectedNis &&
      !students.some((s) => s.nis === selectedNis) &&
      filteredStudents.length > 0
    ) {
      setSelectedNis(filteredStudents[0].nis);
    }
  }, [filteredStudents, students, selectedNis]);

  const getTranscriptForStudent = (siswa: Siswa, idxHint = 0): TranskripSiswa => {
    const existing = dbState.transcripts[siswa.nis];
    if (existing) {
      return {
        ...existing,
        mapelList:
          Array.isArray(existing.mapelList) && existing.mapelList.length > 0
            ? existing.mapelList
            : DEFAULT_TEMPLATE_MAPEL.map((m) => ({ ...m, nilai: null })),
      };
    }
    return buildDefaultTranscriptForStudent(siswa, idxHint, dbState.config);
  };

  const selectedStudentIndex = useMemo(
    () => students.findIndex((s) => s.nis === selectedNis),
    [students, selectedNis]
  );

  const selectedStudent =
    selectedStudentIndex >= 0 ? students[selectedStudentIndex] : filteredStudents[0] || null;

  const activeTranscript = useMemo(() => {
    if (!selectedStudent) return null;
    const idx = selectedStudentIndex >= 0 ? selectedStudentIndex : 0;
    return getTranscriptForStudent(selectedStudent, idx);
  }, [selectedStudent, selectedStudentIndex, dbState]);

  // Metrics for summary strip
  const summaryStats = useMemo(() => {
    let lulus = 0;
    let tidakLulus = 0;
    let belum = 0;
    let filledTranscripts = 0;
    filteredStudents.forEach((s, idx) => {
      const tr = getTranscriptForStudent(s, idx);
      if (tr.statusKelulusan === "Lulus") lulus++;
      else if (tr.statusKelulusan === "Tidak Lulus") tidakLulus++;
      else belum++;
      if (calculateTranscriptAverage(tr.mapelList) !== null) filledTranscripts++;
    });
    return {
      total: filteredStudents.length,
      lulus,
      tidakLulus,
      belum,
      filledTranscripts,
    };
  }, [filteredStudents, dbState]);

  // Update transcript helper (updates local state immediately, saves on explicit button or blur/action)
  const updateStudentTranscript = (
    nis: string,
    updater: (curr: TranskripSiswa) => TranskripSiswa,
    autoPersist = false
  ) => {
    const sIdx = students.findIndex((s) => s.nis === nis);
    const sObj = sIdx >= 0 ? students[sIdx] : null;
    if (!sObj) return;
    const current = getTranscriptForStudent(sObj, sIdx);
    const updated: TranskripSiswa = {
      ...updater(current),
      updatedAt: Date.now(),
    };
    const nextDb: KelulusanDatabase = {
      ...dbState,
      transcripts: {
        ...dbState.transcripts,
        [nis]: updated,
      },
    };
    if (autoPersist) {
      persistDb(nextDb);
    } else {
      setDbState(nextDb);
    }
  };

  const handleSaveCurrentTranscript = () => {
    if (!activeTranscript) return;
    const nextDb: KelulusanDatabase = {
      ...dbState,
      transcripts: {
        ...dbState.transcripts,
        [activeTranscript.nis]: {
          ...activeTranscript,
          updatedAt: Date.now(),
        },
      },
    };
    persistDb(nextDb, true);
    showToast(`✓ Transkrip nilai ${activeTranscript.namaLengkap} berhasil disimpan.`);
  };

  const handleAutoFillFromLegerSingle = (siswa: Siswa) => {
    const idx = students.findIndex((s) => s.nis === siswa.nis);
    const current = getTranscriptForStudent(siswa, idx >= 0 ? idx : 0);
    let matchedCount = 0;
    const updatedMapel = current.mapelList.map((item) => {
      if (item.isMuatanLokalHeader) return item;
      const found = matchSubjectScoreFromGrades(siswa.nis, item.namaMapel, grades);
      if (found !== null) {
        matchedCount++;
        return { ...item, nilai: found };
      }
      return item;
    });

    const nextDb: KelulusanDatabase = {
      ...dbState,
      transcripts: {
        ...dbState.transcripts,
        [siswa.nis]: {
          ...current,
          mapelList: updatedMapel,
          updatedAt: Date.now(),
        },
      },
    };
    persistDb(nextDb, true);
    if (matchedCount > 0) {
      showToast(`✓ ${matchedCount} nilai mata pelajaran berhasil diambil dari Nilai Siswa / Leger.`);
    } else {
      showToast("ℹ️ Belum ditemukan nilai yang cocok di Nilai Siswa / Leger untuk siswa ini.");
    }
  };

  const handleAutoFillAllFiltered = () => {
    if (filteredStudents.length === 0) return;
    const nextTranscripts = { ...dbState.transcripts };
    let totalMatchedStudents = 0;
    filteredStudents.forEach((s) => {
      const idx = students.findIndex((st) => st.nis === s.nis);
      const current = getTranscriptForStudent(s, idx >= 0 ? idx : 0);
      let changed = false;
      const updatedMapel = current.mapelList.map((item) => {
        if (item.isMuatanLokalHeader) return item;
        if (item.nilai !== null) return item;
        const found = matchSubjectScoreFromGrades(s.nis, item.namaMapel, grades);
        if (found !== null) {
          changed = true;
          return { ...item, nilai: found };
        }
        return item;
      });
      if (changed) {
        totalMatchedStudents++;
        nextTranscripts[s.nis] = {
          ...current,
          mapelList: updatedMapel,
          updatedAt: Date.now(),
        };
      }
    });
    persistDb({ ...dbState, transcripts: nextTranscripts }, true);
    showToast(
      totalMatchedStudents > 0
        ? `✓ Nilai Leger disinkronkan untuk ${totalMatchedStudents} siswa.`
        : "ℹ️ Tidak ada nilai kosong yang cocok di database Nilai Siswa."
    );
  };

  const handleBulkStatusUpdate = (status: StatusKelulusan) => {
    if (filteredStudents.length === 0) return;
    const nextTranscripts = { ...dbState.transcripts };
    filteredStudents.forEach((s) => {
      const idx = students.findIndex((st) => st.nis === s.nis);
      const current = getTranscriptForStudent(s, idx >= 0 ? idx : 0);
      nextTranscripts[s.nis] = {
        ...current,
        statusKelulusan: status,
        updatedAt: Date.now(),
      };
    });
    persistDb({ ...dbState, transcripts: nextTranscripts }, true);
    showToast(`✓ Status ${filteredStudents.length} siswa diperbarui menjadi "${status}".`);
  };

  // Add / Remove Mapel inside a student's transcript
  const handleAddMapelRow = (kategori: MuatanKategori, isMuatanLokal = false) => {
    if (!activeTranscript) return;
    updateStudentTranscript(activeTranscript.nis, (curr) => {
      const sameCat = curr.mapelList.filter(
        (m) => m.kategori === kategori && !m.isMuatanLokalHeader && !m.isMuatanLokal
      );
      const nextNo = isMuatanLokal ? "" : String(sameCat.length + 1);
      const newItem: TranskripMapelItem = {
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kategori,
        isMuatanLokal,
        noLabel: nextNo,
        namaMapel: isMuatanLokal ? "Muatan Lokal Tambahan" : "Mata Pelajaran Baru",
        nilai: null,
      };

      const nextList = [...curr.mapelList];
      // Insert at end of target category
      let insertIdx = nextList.length;
      for (let i = nextList.length - 1; i >= 0; i--) {
        if (nextList[i].kategori === kategori) {
          insertIdx = i + 1;
          break;
        }
      }
      nextList.splice(insertIdx, 0, newItem);
      return { ...curr, mapelList: nextList };
    });
  };

  const handleRemoveMapelRow = (id: string) => {
    if (!activeTranscript) return;
    updateStudentTranscript(activeTranscript.nis, (curr) => ({
      ...curr,
      mapelList: curr.mapelList.filter((m) => m.id !== id),
    }));
  };

  // Logo conversion for jsPDF
  const getLogoPngForPdf = async (): Promise<string | null> => {
    if (branding?.logoUrl && branding.logoUrl.startsWith("data:image")) {
      return branding.logoUrl;
    }
    try {
      const svgBlob = new Blob([DEFAULT_CREST_SVG.trim()], {
        type: "image/svg+xml;charset=utf-8",
      });
      const url = URL.createObjectURL(svgBlob);
      const dataUrl = await new Promise<string | null>((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = 160;
            canvas.height = 160;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(img, 0, 0, 160, 160);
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

  // Print helper via hidden iframe (avoids popup blocker in iframe sandboxes)
  const triggerIframePrint = (htmlContent: string) => {
    const existingFrame = document.getElementById("kelulusan-print-frame");
    if (existingFrame) {
      existingFrame.remove();
    }
    const iframe = document.createElement("iframe");
    iframe.id = "kelulusan-print-frame";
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

  // Build HTML for one transcript page matching the attached PDF
  const buildTranscriptPageHtml = (tr: TranskripSiswa, cfg: KelulusanConfig): string => {
    const logoHtml = branding?.logoUrl
      ? `<img src="${branding.logoUrl}" alt="Logo Sekolah" style="width:74px;height:74px;object-fit:contain;" />`
      : DEFAULT_CREST_SVG.replace('width="120" height="120"', 'width="74" height="74"');

    const categories: MuatanKategori[] = [
      "Muatan Nasional",
      "Muatan Kewilayahan",
      "Muatan Peminatan Kejuruan",
    ];

    let rowsHtml = "";
    categories.forEach((cat) => {
      rowsHtml += `
        <tr>
          <td class="col-no"></td>
          <td class="col-mapel cat-header">${escapeHtml(cat)}</td>
          <td class="col-nilai"></td>
        </tr>
      `;
      const items = tr.mapelList.filter((m) => m.kategori === cat);
      items.forEach((item) => {
        const nilaiText =
          item.isMuatanLokalHeader
            ? ""
            : item.nilai !== null && item.nilai !== undefined
            ? formatScoreComma(item.nilai)
            : "";
        rowsHtml += `
          <tr>
            <td class="col-no">${escapeHtml(item.noLabel || "")}</td>
            <td class="col-mapel">${escapeHtml(item.namaMapel)}</td>
            <td class="col-nilai">${escapeHtml(nilaiText)}</td>
          </tr>
        `;
      });
    });

    const avg = calculateTranscriptAverage(tr.mapelList);
    const avgDisplay = avg !== null ? formatScoreComma(avg) : "-";

    return `
      <div class="sheet">
        <div class="kop">
          <div class="kop-logo">${logoHtml}</div>
          <div class="kop-center">
            <div class="kop-yayasan">${escapeHtml(cfg.kopYayasan)}</div>
            <div class="kop-sekolah">${escapeHtml(cfg.kopSekolah)}</div>
            <div class="kop-akred">${escapeHtml(cfg.kopAkreditasi)}</div>
            <div class="kop-npsn">${escapeHtml(cfg.kopNpsnNss)}</div>
            <div class="kop-alamat">${escapeHtml(cfg.kopAlamat)}</div>
            <div class="kop-kontak">${escapeHtml(cfg.kopKontak)}</div>
          </div>
          <div class="kop-spacer"></div>
        </div>
        <div class="kop-rule"></div>

        <div class="doc-title-block">
          <div class="doc-title">TRANSKRIP NILAI</div>
          <div class="doc-nomor">${escapeHtml(tr.nomorTranskrip)}</div>
        </div>

        <table class="id-table">
          <tr><td class="id-lbl">Satuan Pendidikan</td><td class="id-sep">:</td><td class="id-val">${escapeHtml(cfg.satuanPendidikan)}</td></tr>
          <tr><td class="id-lbl">Nomor Pokok Sekolah Nasional</td><td class="id-sep">:</td><td class="id-val">${escapeHtml(cfg.npsn)}</td></tr>
          <tr><td class="id-lbl">Nama Lengkap</td><td class="id-sep">:</td><td class="id-val">${escapeHtml(tr.namaLengkap)}</td></tr>
          <tr><td class="id-lbl">Tempat, Tanggal Lahir</td><td class="id-sep">:</td><td class="id-val">${escapeHtml(tr.tempatTanggalLahir || "-")}</td></tr>
          <tr><td class="id-lbl">Nomor Induk Siswa Nasional</td><td class="id-sep">:</td><td class="id-val">${escapeHtml(tr.nisn || tr.nis)}</td></tr>
          <tr><td class="id-lbl">Nomor Ijazah</td><td class="id-sep">:</td><td class="id-val">${escapeHtml(tr.nomorIjazah || "-")}</td></tr>
          <tr><td class="id-lbl">Tanggal Kelulusan</td><td class="id-sep">:</td><td class="id-val">${escapeHtml(tr.tanggalKelulusan || cfg.defaultTanggalKelulusan)}</td></tr>
          <tr><td class="id-lbl">Peminatan</td><td class="id-sep">:</td><td class="id-val">${escapeHtml(tr.peminatan || cfg.defaultPeminatan)}</td></tr>
        </table>

        <table class="grade-table">
          <thead>
            <tr>
              <th class="col-no">No.</th>
              <th class="col-mapel">Mata Pelajaran</th>
              <th class="col-nilai">Nilai</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr class="avg-row">
              <td class="col-no"></td>
              <td class="col-mapel avg-label">Rata-rata</td>
              <td class="col-nilai avg-val">${escapeHtml(avgDisplay)}</td>
            </tr>
          </tbody>
        </table>

        <div class="sig-wrap">
          <div class="sig-box">
            <div>${escapeHtml(cfg.tempatTtd)}, ${escapeHtml(cfg.tanggalTtd)}</div>
            <div>${escapeHtml(cfg.kopSekolah)}</div>
            <div class="sig-space"></div>
            <div class="sig-name">${escapeHtml(cfg.namaKepsek)}</div>
            <div class="sig-nip">NIP : ${escapeHtml(cfg.nipKepsek)}</div>
          </div>
        </div>
      </div>
    `;
  };

  const buildPrintDocumentHtml = (transcriptsToPrint: TranskripSiswa[]): string => {
    const pages = transcriptsToPrint
      .map((t) => buildTranscriptPageHtml(t, dbState.config))
      .join("");

    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Transkrip Nilai - ${escapeHtml(dbState.config.kopSekolah)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 15mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Times New Roman", Times, Georgia, serif;
      color: #000;
      background: #fff;
      font-size: 11pt;
      line-height: 1.3;
    }
    .sheet {
      width: 100%;
      page-break-after: always;
    }
    .sheet:last-child {
      page-break-after: auto;
    }
    .kop {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .kop-logo {
      width: 78px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .kop-spacer {
      width: 50px;
      flex-shrink: 0;
    }
    .kop-center {
      flex: 1;
      text-align: center;
    }
    .kop-yayasan {
      font-family: Impact, "Arial Black", sans-serif;
      font-size: 12.5pt;
      font-weight: 900;
      letter-spacing: 0.2px;
      line-height: 1.15;
    }
    .kop-sekolah {
      font-family: Impact, "Arial Black", sans-serif;
      font-size: 18pt;
      font-weight: 900;
      letter-spacing: 0.5px;
      line-height: 1.1;
      margin-top: 1px;
    }
    .kop-akred {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 9.5pt;
      font-weight: 800;
      letter-spacing: 0.5px;
      margin-top: 1px;
    }
    .kop-npsn {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 8.5pt;
      font-weight: 700;
      color: #1e1b4b;
      margin-top: 2px;
    }
    .kop-alamat {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 8.5pt;
      font-weight: 700;
      color: #1e1b4b;
    }
    .kop-kontak {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 7.5pt;
      font-style: italic;
      font-weight: 600;
      color: #1e1b4b;
    }
    .kop-rule {
      border-top: 2.5px solid #000;
      border-bottom: 1px solid #000;
      height: 4px;
      margin-top: 6px;
      margin-bottom: 14px;
    }
    .doc-title-block {
      text-align: center;
      margin-bottom: 14px;
    }
    .doc-title {
      font-size: 13pt;
      font-weight: 700;
      letter-spacing: 0.5px;
    }
    .doc-nomor {
      font-size: 11.5pt;
      margin-top: 2px;
    }
    .id-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
      font-size: 10.5pt;
    }
    .id-table td {
      padding: 1.5px 2px;
      vertical-align: top;
    }
    .id-lbl {
      width: 225px;
    }
    .id-sep {
      width: 14px;
      text-align: center;
    }
    .id-val {
      font-weight: 400;
    }
    .grade-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10.5pt;
      border: 1.5px solid #000;
    }
    .grade-table th,
    .grade-table td {
      border: 1px solid #000;
      padding: 3px 8px;
      vertical-align: middle;
    }
    .grade-table thead th {
      font-weight: 700;
      text-align: center;
      border-bottom: 1.5px solid #000;
      padding: 4px 8px;
    }
    .col-no {
      width: 52px;
      text-align: center;
    }
    .col-mapel {
      text-align: left;
    }
    .col-nilai {
      width: 105px;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .cat-header {
      font-weight: 700;
      text-align: center;
    }
    .avg-row td {
      border-top: 1.5px solid #000;
      font-weight: 700;
      padding: 4px 8px;
    }
    .avg-label {
      text-align: center;
      font-weight: 700;
    }
    .avg-val {
      text-align: center;
      font-weight: 700;
    }
    .sig-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 22px;
      padding-right: 18px;
    }
    .sig-box {
      width: 220px;
      font-size: 10.5pt;
      line-height: 1.35;
    }
    .sig-space {
      height: 54px;
    }
    .sig-name {
      font-weight: 700;
      text-decoration: underline;
    }
    .sig-nip {
      margin-top: 1px;
    }
  </style>
</head>
<body>${pages}</body>
</html>`;
  };

  const handlePrintSingle = (tr: TranskripSiswa) => {
    const html = buildPrintDocumentHtml([tr]);
    triggerIframePrint(html);
  };

  const handlePrintAllFiltered = () => {
    if (filteredStudents.length === 0) return;
    const list = filteredStudents.map((s) => {
      const idx = students.findIndex((st) => st.nis === s.nis);
      return getTranscriptForStudent(s, idx >= 0 ? idx : 0);
    });
    triggerIframePrint(buildPrintDocumentHtml(list));
  };

  // Generate crisp A4 PDF matching the attached document using jsPDF + autoTable
  const drawSingleTranscriptPdfPage = (
    doc: jsPDF,
    tr: TranskripSiswa,
    cfg: KelulusanConfig,
    logoPng: string | null
  ) => {
    const pageW = doc.internal.pageSize.getWidth(); // 210mm
    const marginX = 16;

    // 1. Kop Surat
    if (logoPng) {
      try {
        doc.addImage(logoPng, "PNG", marginX, 11, 21, 21);
      } catch {
        // ignore logo errors
      }
    }

    const centerTextX = 114; // slightly shifted right to balance logo
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(cfg.kopYayasan, centerTextX, 14.5, { align: "center" });

    doc.setFontSize(17.5);
    doc.text(cfg.kopSekolah, centerTextX, 21, { align: "center" });

    doc.setFontSize(9.5);
    doc.text(cfg.kopAkreditasi, centerTextX, 25.2, { align: "center" });

    doc.setTextColor(30, 27, 75);
    doc.setFontSize(8);
    doc.text(cfg.kopNpsnNss, centerTextX, 29, { align: "center" });
    doc.text(cfg.kopAlamat, centerTextX, 32.5, { align: "center" });

    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.2);
    doc.text(cfg.kopKontak, centerTextX, 35.8, { align: "center" });

    // Double line under Kop
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.8);
    doc.line(marginX, 38.2, pageW - marginX, 38.2);
    doc.setLineWidth(0.3);
    doc.line(marginX, 39.4, pageW - marginX, 39.4);

    // 2. Title & Nomor Transkrip
    doc.setTextColor(0, 0, 0);
    doc.setFont("times", "bold");
    doc.setFontSize(13);
    doc.text("TRANSKRIP NILAI", pageW / 2, 47, { align: "center" });

    doc.setFont("times", "normal");
    doc.setFontSize(11);
    doc.text(tr.nomorTranskrip, pageW / 2, 52.5, { align: "center" });

    // 3. Identity Rows
    const idRows: [string, string][] = [
      ["Satuan Pendidikan", cfg.satuanPendidikan],
      ["Nomor Pokok Sekolah Nasional", cfg.npsn],
      ["Nama Lengkap", tr.namaLengkap],
      ["Tempat, Tanggal Lahir", tr.tempatTanggalLahir || "-"],
      ["Nomor Induk Siswa Nasional", tr.nisn || tr.nis],
      ["Nomor Ijazah", tr.nomorIjazah || "-"],
      ["Tanggal Kelulusan", tr.tanggalKelulusan || cfg.defaultTanggalKelulusan],
      ["Peminatan", tr.peminatan || cfg.defaultPeminatan],
    ];

    let curY = 61;
    doc.setFont("times", "normal");
    doc.setFontSize(10.5);
    idRows.forEach(([label, val]) => {
      doc.text(label, marginX, curY);
      doc.text(":", marginX + 58, curY);
      doc.text(String(val || "-"), marginX + 62, curY);
      curY += 5.1;
    });

    // 4. Table Rows
    const tableBody: any[] = [];
    const categories: MuatanKategori[] = [
      "Muatan Nasional",
      "Muatan Kewilayahan",
      "Muatan Peminatan Kejuruan",
    ];

    categories.forEach((cat) => {
      tableBody.push([
        "",
        { content: cat, styles: { fontStyle: "bold", halign: "center" } },
        "",
      ]);
      const items = tr.mapelList.filter((m) => m.kategori === cat);
      items.forEach((item) => {
        const nilaiText = item.isMuatanLokalHeader
          ? ""
          : item.nilai !== null && item.nilai !== undefined
          ? formatScoreComma(item.nilai)
          : "";
        tableBody.push([item.noLabel || "", item.namaMapel, nilaiText]);
      });
    });

    const avg = calculateTranscriptAverage(tr.mapelList);
    tableBody.push([
      "",
      { content: "Rata-rata", styles: { fontStyle: "bold", halign: "center" } },
      {
        content: avg !== null ? formatScoreComma(avg) : "-",
        styles: { fontStyle: "bold", halign: "center" },
      },
    ]);

    autoTable(doc, {
      startY: curY + 3,
      margin: { left: marginX, right: marginX },
      head: [["No.", "Mata Pelajaran", "Nilai"]],
      body: tableBody,
      theme: "grid",
      styles: {
        font: "times",
        fontSize: 10,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.25,
        cellPadding: { top: 1.4, right: 3, bottom: 1.4, left: 3 },
        valign: "middle",
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: "bold",
        halign: "center",
        lineColor: [0, 0, 0],
        lineWidth: 0.35,
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 16 },
        1: { halign: "left" },
        2: { halign: "center", cellWidth: 32 },
      },
    });

    // 5. Signature
    const finalY = (doc as any).lastAutoTable?.finalY || 225;
    const sigY = Math.min(finalY + 9, 254);
    const sigX = 122;

    doc.setFont("times", "normal");
    doc.setFontSize(10.5);
    doc.text(`${cfg.tempatTtd}, ${cfg.tanggalTtd}`, sigX, sigY);
    doc.text(cfg.kopSekolah, sigX, sigY + 5);

    const nameY = sigY + 23;
    doc.setFont("times", "bold");
    doc.text(cfg.namaKepsek, sigX, nameY);
    const nameWidth = doc.getTextWidth(cfg.namaKepsek);
    doc.setLineWidth(0.3);
    doc.line(sigX, nameY + 0.8, sigX + nameWidth, nameY + 0.8);

    doc.setFont("times", "normal");
    doc.text(`NIP : ${cfg.nipKepsek}`, sigX, nameY + 5);
  };

  const handleDownloadPdfSingle = async (tr: TranskripSiswa) => {
    setIsExportingPdf(true);
    try {
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const logoPng = await getLogoPngForPdf();
      drawSingleTranscriptPdfPage(doc, tr, dbState.config, logoPng);
      const safeName = tr.namaLengkap.replace(/[^a-zA-Z0-9_-]+/g, "_");
      doc.save(`Transkrip_Nilai_${safeName}.pdf`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadPdfBatch = async () => {
    if (filteredStudents.length === 0) return;
    setIsExportingPdf(true);
    try {
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const logoPng = await getLogoPngForPdf();
      filteredStudents.forEach((s, i) => {
        if (i > 0) doc.addPage();
        const idx = students.findIndex((st) => st.nis === s.nis);
        const tr = getTranscriptForStudent(s, idx >= 0 ? idx : i);
        drawSingleTranscriptPdfPage(doc, tr, dbState.config, logoPng);
      });
      doc.save(`Transkrip_Nilai_${filterClass.replace(/\s+/g, "_")}.pdf`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Excel Export & Import for easy bulk data entry
  const handleExportExcel = () => {
    if (filteredStudents.length === 0) return;
    const sampleMapel = DEFAULT_TEMPLATE_MAPEL.filter((m) => !m.isMuatanLokalHeader);
    const rows = filteredStudents.map((s, i) => {
      const idx = students.findIndex((st) => st.nis === s.nis);
      const tr = getTranscriptForStudent(s, idx >= 0 ? idx : i);
      const avg = calculateTranscriptAverage(tr.mapelList);
      const row: Record<string, any> = {
        No: i + 1,
        NIS: tr.nis,
        NISN: tr.nisn,
        "Nama Lengkap": tr.namaLengkap,
        Kelas: s.kelas,
        "Tempat, Tanggal Lahir": tr.tempatTanggalLahir,
        "Nomor Transkrip": tr.nomorTranskrip,
        "Nomor Ijazah": tr.nomorIjazah,
        "Tanggal Kelulusan": tr.tanggalKelulusan,
        Peminatan: tr.peminatan,
        "Status Kelulusan": tr.statusKelulusan,
      };
      sampleMapel.forEach((m) => {
        if (isPlaceholderRow(m.namaMapel)) return;
        const match = tr.mapelList.find(
          (item) => item.namaMapel.toLowerCase().trim() === m.namaMapel.toLowerCase().trim()
        );
        row[m.namaMapel] = match?.nilai ?? "";
      });
      row["Rata-rata"] = avg !== null ? avg : "";
      return row;
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Transkrip Kelulusan");
    XLSX.writeFile(wb, `Data_Kelulusan_Transkrip_${filterClass.replace(/\s+/g, "_")}.xlsx`);
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target?.result, { type: "binary" });
        const sheetName = wb.SheetNames[0];
        const jsonRows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[sheetName]);
        if (!Array.isArray(jsonRows) || jsonRows.length === 0) {
          showToast("⚠️ File Excel kosong atau tidak terbaca.");
          return;
        }

        const nextTranscripts = { ...dbState.transcripts };
        let importedCount = 0;

        jsonRows.forEach((row) => {
          const nisRaw = String(row["NIS"] ?? row["nis"] ?? "").trim();
          const namaRaw = String(row["Nama Lengkap"] ?? row["Nama"] ?? "").trim();
          const studentMatch = students.find(
            (s) =>
              (nisRaw && s.nis.trim() === nisRaw) ||
              (namaRaw && s.nama.trim().toLowerCase() === namaRaw.toLowerCase())
          );
          if (!studentMatch) return;

          const idx = students.findIndex((s) => s.nis === studentMatch.nis);
          const base = getTranscriptForStudent(studentMatch, idx >= 0 ? idx : 0);

          const updatedMapel = base.mapelList.map((m) => {
            if (m.isMuatanLokalHeader || isPlaceholderRow(m.namaMapel)) return m;
            const colVal = row[m.namaMapel];
            if (colVal !== undefined && colVal !== "") {
              const parsed = parseScoreInput(String(colVal));
              if (parsed !== null) return { ...m, nilai: parsed };
            }
            return m;
          });

          const statusRaw = String(row["Status Kelulusan"] || base.statusKelulusan).trim();
          const validStatus: StatusKelulusan =
            statusRaw === "Lulus" || statusRaw === "Tidak Lulus"
              ? statusRaw
              : "Belum Ditentukan";

          nextTranscripts[studentMatch.nis] = {
            ...base,
            nisn: String(row["NISN"] ?? base.nisn).trim(),
            namaLengkap: String(row["Nama Lengkap"] ?? base.namaLengkap).trim(),
            tempatTanggalLahir: String(
              row["Tempat, Tanggal Lahir"] ?? base.tempatTanggalLahir
            ).trim(),
            nomorTranskrip: String(row["Nomor Transkrip"] ?? base.nomorTranskrip).trim(),
            nomorIjazah: String(row["Nomor Ijazah"] ?? base.nomorIjazah).trim(),
            tanggalKelulusan: String(row["Tanggal Kelulusan"] ?? base.tanggalKelulusan).trim(),
            peminatan: String(row["Peminatan"] ?? base.peminatan).trim(),
            statusKelulusan: validStatus,
            mapelList: updatedMapel,
            updatedAt: Date.now(),
          };
          importedCount++;
        });

        persistDb({ ...dbState, transcripts: nextTranscripts }, true);
        showToast(`✓ Berhasil mengimpor data transkrip untuk ${importedCount} siswa.`);
      } catch (err) {
        console.error("Import transcript error:", err);
        showToast("⚠️ Gagal membaca file Excel transkrip.");
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = "";
  };

  const activeAverage = activeTranscript
    ? calculateTranscriptAverage(activeTranscript.mapelList)
    : null;

  return (
    <div className="space-y-5">
      {/* Header & Top Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="h-5 w-5 text-indigo-600 shrink-0" />
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Kelulusan &amp; Transkrip Nilai
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Kelola status kelulusan, nomor ijazah, serta pengisian, cetak, dan unduh PDF Transkrip Nilai resmi.
          </p>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSubTab("daftar")}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer flex items-center gap-1.5 ${
              subTab === "daftar"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Daftar Kelulusan</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("rekapNilai")}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer flex items-center gap-1.5 ${
              subTab === "rekapNilai"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>Rekap Nilai (NR/NUSP/NSP)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("transkrip")}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer flex items-center gap-1.5 ${
              subTab === "transkrip"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Kelola &amp; Cetak Transkrip</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("pengaturan")}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer flex items-center gap-1.5 ${
              subTab === "pengaturan"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Kop Surat &amp; Pejabat</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-medium flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="text-emerald-700 hover:text-emerald-950 font-bold text-xs cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* SUB-TAB 1: DAFTAR KELULUSAN */}
      {subTab === "daftar" && (
        <div className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-xs text-slate-500 font-medium">Siswa Terfilter</div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                {summaryStats.total}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-xs text-slate-500 font-medium">Dinyatakan Lulus</div>
              <div className="text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
                {summaryStats.lulus}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-xs text-slate-500 font-medium">Tidak Lulus</div>
              <div className="text-xl font-bold text-rose-700 tabular-nums mt-0.5">
                {summaryStats.tidakLulus}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <div className="text-xs text-slate-500 font-medium">Belum Ditentukan</div>
              <div className="text-xl font-bold text-amber-700 tabular-nums mt-0.5">
                {summaryStats.belum}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 col-span-2 lg:col-span-1">
              <div className="text-xs text-slate-500 font-medium">Transkrip Terisi</div>
              <div className="text-xl font-bold text-indigo-700 tabular-nums mt-0.5">
                {summaryStats.filledTranscripts}
              </div>
            </div>
          </div>

          {/* Filter & Action Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Kelas
                </label>
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm bg-white text-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  {classOptions.map((c) => (
                    <option key={c} value={c}>
                      {c === "Semua" ? "Semua Kelas" : c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Status Kelulusan
                </label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm bg-white text-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Lulus">Lulus</option>
                  <option value="Tidak Lulus">Tidak Lulus</option>
                  <option value="Belum Ditentukan">Belum Ditentukan</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Cari Siswa
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nama / NIS / NISN..."
                    className="w-full border border-slate-200 rounded-lg pl-8 pr-3 py-2 text-xs sm:text-sm bg-white text-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            {/* Bulk Actions */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleBulkStatusUpdate("Lulus")}
                  disabled={filteredStudents.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Tetapkan Lulus Massal</span>
                </button>

                <button
                  type="button"
                  onClick={handleAutoFillAllFiltered}
                  disabled={filteredStudents.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Ambil Nilai dari Leger</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportExcel}
                  disabled={filteredStudents.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Unduh Excel</span>
                </button>

                <label className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer flex items-center gap-1.5">
                  <Upload className="h-3.5 w-3.5 text-indigo-700" />
                  <span>Impor Excel</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleImportExcel}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintAllFiltered}
                  disabled={filteredStudents.length === 0}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak Semua ({filteredStudents.length})</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdfBatch}
                  disabled={filteredStudents.length === 0 || isExportingPdf}
                  className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isExportingPdf ? "Menyiapkan PDF..." : "Unduh PDF Gabungan"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Students Graduation Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredStudents.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-medium text-slate-600">
                  Tidak ada data siswa untuk filter yang dipilih.
                </p>
                <p className="text-xs text-slate-400">
                  Ubah filter kelas atau kata kunci pencarian untuk menampilkan siswa.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                      <th className="py-2.5 px-3 w-12 text-center">No</th>
                      <th className="py-2.5 px-3">NIS / NISN</th>
                      <th className="py-2.5 px-3">Nama Lengkap</th>
                      <th className="py-2.5 px-3 text-center">Kelas</th>
                      <th className="py-2.5 px-3">Nomor Ijazah</th>
                      <th className="py-2.5 px-3 text-center">Rata-rata</th>
                      <th className="py-2.5 px-3 text-center">Status Kelulusan</th>
                      <th className="py-2.5 px-3 text-right">Aksi Transkrip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((siswa, i) => {
                      const idx = students.findIndex((s) => s.nis === siswa.nis);
                      const tr = getTranscriptForStudent(siswa, idx >= 0 ? idx : i);
                      const avg = calculateTranscriptAverage(tr.mapelList);
                      return (
                        <tr key={siswa.nis} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-3 text-center text-slate-500 tabular-nums">
                            {i + 1}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs text-slate-600 tabular-nums">
                            <div>{tr.nis}</div>
                            {tr.nisn && (
                              <div className="text-[11px] text-slate-400">NISN: {tr.nisn}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            <div>{tr.namaLengkap}</div>
                            <div className="text-[11px] text-slate-400 font-normal">
                              {tr.nomorTranskrip}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center text-slate-700">{siswa.kelas}</td>
                          <td className="py-2.5 px-3 font-mono text-xs text-slate-700 tabular-nums">
                            {tr.nomorIjazah || <span className="text-slate-400">-</span>}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold tabular-nums text-slate-900">
                            {avg !== null ? formatScoreComma(avg) : "-"}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <select
                              value={tr.statusKelulusan}
                              onChange={(e) => {
                                const val = e.target.value as StatusKelulusan;
                                updateStudentTranscript(
                                  siswa.nis,
                                  (curr) => ({ ...curr, statusKelulusan: val }),
                                  true
                                );
                              }}
                              className={`text-xs font-semibold rounded-md px-2 py-1 border outline-none cursor-pointer ${
                                tr.statusKelulusan === "Lulus"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : tr.statusKelulusan === "Tidak Lulus"
                                  ? "bg-rose-50 text-rose-800 border-rose-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              <option value="Belum Ditentukan">Belum Ditentukan</option>
                              <option value="Lulus">Lulus</option>
                              <option value="Tidak Lulus">Tidak Lulus</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedNis(siswa.nis);
                                  setSubTab("transkrip");
                                }}
                                className="px-2.5 py-1.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>Kelola</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePrintSingle(tr)}
                                title="Cetak Transkrip"
                                className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadPdfSingle(tr)}
                                title="Unduh PDF Transkrip"
                                className="p-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 1.5: REKAP NILAI (DKN: NR / NUSP / NSP) */}
      {subTab === "rekapNilai" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Kelas
              </label>
              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm bg-white text-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                {classOptions.map((c) => (
                  <option key={c} value={c}>
                    {c === "Semua" ? "Semua Kelas" : c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Cari Siswa
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Nama / NIS / NISN..."
                  className="w-full border border-slate-200 rounded-lg pl-8 pr-3 py-2 text-xs sm:text-sm bg-white text-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          <DknRekapManager
            students={students}
            filteredStudents={filteredStudents}
            filterClass={filterClass}
            grades={grades}
            dknConfig={dbState.dknConfig}
            dknRecords={dbState.dknRecords}
            onUpdateDkn={handleUpdateDkn}
            onApplyNspToTranscripts={handleApplyNspToTranscripts}
            onNotify={showToast}
          />
        </div>
      )}

      {/* SUB-TAB 2: PENGELOLAAN & PRATINJAU TRANSKRIP NILAI */}
      {subTab === "transkrip" && (
        <div className="space-y-4">
          {/* Student Selector Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
              <label className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                Pilih Siswa:
              </label>
              <select
                value={selectedStudent?.nis || ""}
                onChange={(e) => setSelectedNis(e.target.value)}
                className="w-full sm:max-w-md border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm bg-white text-slate-900 font-medium outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {(filteredStudents.length > 0 ? filteredStudents : students).map((s) => (
                  <option key={s.nis} value={s.nis}>
                    {s.nama} ({s.kelas} — NIS: {s.nis})
                  </option>
                ))}
              </select>
            </div>

            {activeTranscript && selectedStudent && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAutoFillFromLegerSingle(selectedStudent)}
                  className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Ambil Nilai Leger</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveCurrentTranscript}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Simpan Transkrip</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintSingle(activeTranscript)}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPdfSingle(activeTranscript)}
                  disabled={isExportingPdf}
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isExportingPdf ? "Membuat PDF..." : "Unduh PDF"}</span>
                </button>
              </div>
            )}
          </div>

          {!activeTranscript ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Pilih siswa terlebih dahulu untuk mengelola transkrip nilai.
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* LEFT: Editor Form (5 cols on xl) */}
              <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Data Identitas &amp; Nomor Dokumen
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Sesuaikan biodata dan nomor ijazah siswa sesuai dokumen resmi.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nomor Surat Transkrip
                    </label>
                    <input
                      type="text"
                      value={activeTranscript.nomorTranskrip}
                      onChange={(e) =>
                        updateStudentTranscript(activeTranscript.nis, (c) => ({
                          ...c,
                          nomorTranskrip: e.target.value,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      value={activeTranscript.namaLengkap}
                      onChange={(e) =>
                        updateStudentTranscript(activeTranscript.nis, (c) => ({
                          ...c,
                          namaLengkap: e.target.value,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Tempat, Tanggal Lahir
                    </label>
                    <input
                      type="text"
                      placeholder="Sampang, 20 August 2008"
                      value={activeTranscript.tempatTanggalLahir}
                      onChange={(e) =>
                        updateStudentTranscript(activeTranscript.nis, (c) => ({
                          ...c,
                          tempatTanggalLahir: e.target.value,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nomor Induk Siswa Nasional (NISN)
                    </label>
                    <input
                      type="text"
                      placeholder="0064549254"
                      value={activeTranscript.nisn}
                      onChange={(e) =>
                        updateStudentTranscript(activeTranscript.nis, (c) => ({
                          ...c,
                          nisn: e.target.value,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nomor Ijazah
                    </label>
                    <input
                      type="text"
                      placeholder="141202614957622"
                      value={activeTranscript.nomorIjazah}
                      onChange={(e) =>
                        updateStudentTranscript(activeTranscript.nis, (c) => ({
                          ...c,
                          nomorIjazah: e.target.value,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Tanggal Kelulusan
                    </label>
                    <input
                      type="text"
                      placeholder="04 Mei 2026"
                      value={activeTranscript.tanggalKelulusan}
                      onChange={(e) =>
                        updateStudentTranscript(activeTranscript.nis, (c) => ({
                          ...c,
                          tanggalKelulusan: e.target.value,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Peminatan / Jurusan
                    </label>
                    <input
                      type="text"
                      value={activeTranscript.peminatan}
                      onChange={(e) =>
                        updateStudentTranscript(activeTranscript.nis, (c) => ({
                          ...c,
                          peminatan: e.target.value,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Status Kelulusan
                    </label>
                    <select
                      value={activeTranscript.statusKelulusan}
                      onChange={(e) =>
                        updateStudentTranscript(activeTranscript.nis, (c) => ({
                          ...c,
                          statusKelulusan: e.target.value as StatusKelulusan,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs sm:text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Belum Ditentukan">Belum Ditentukan</option>
                      <option value="Lulus">Lulus</option>
                      <option value="Tidak Lulus">Tidak Lulus</option>
                    </select>
                  </div>
                </div>

                {/* Subject Scores Editor */}
                <div className="pt-4 border-t border-slate-200 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Input Nilai Mata Pelajaran
                      </h3>
                      <p className="text-xs text-slate-500">
                        Rata-rata dihitung otomatis dari mata pelajaran yang bernilai.
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-slate-500 block">Rata-rata</span>
                      <span className="text-base font-bold text-indigo-700 tabular-nums">
                        {activeAverage !== null ? formatScoreComma(activeAverage) : "-"}
                      </span>
                    </div>
                  </div>

                  {(
                    [
                      "Muatan Nasional",
                      "Muatan Kewilayahan",
                      "Muatan Peminatan Kejuruan",
                    ] as MuatanKategori[]
                  ).map((cat) => {
                    const items = activeTranscript.mapelList.filter(
                      (m) => m.kategori === cat
                    );
                    return (
                      <div key={cat} className="space-y-1.5">
                        <div className="flex items-center justify-between bg-slate-100 px-2.5 py-1.5 rounded-md">
                          <span className="text-xs font-bold text-slate-800">{cat}</span>
                          <button
                            type="button"
                            onClick={() =>
                              handleAddMapelRow(cat, cat === "Muatan Kewilayahan")
                            }
                            className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 flex items-center gap-0.5 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Tambah Baris</span>
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {items.map((item) => {
                            if (item.isMuatanLokalHeader) {
                              return (
                                <div
                                  key={item.id}
                                  className="px-2.5 py-1 text-xs font-semibold text-slate-600 bg-slate-50 rounded"
                                >
                                  {item.noLabel}. {item.namaMapel}
                                </div>
                              );
                            }
                            return (
                              <div
                                key={item.id}
                                className="flex items-center gap-2 text-xs"
                              >
                                <input
                                  type="text"
                                  value={item.noLabel || ""}
                                  onChange={(e) =>
                                    updateStudentTranscript(activeTranscript.nis, (c) => ({
                                      ...c,
                                      mapelList: c.mapelList.map((m) =>
                                        m.id === item.id
                                          ? { ...m, noLabel: e.target.value }
                                          : m
                                      ),
                                    }))
                                  }
                                  placeholder="-"
                                  className="w-9 text-center border border-slate-200 rounded px-1.5 py-1.5 text-xs tabular-nums"
                                />
                                <input
                                  type="text"
                                  value={item.namaMapel}
                                  onChange={(e) =>
                                    updateStudentTranscript(activeTranscript.nis, (c) => ({
                                      ...c,
                                      mapelList: c.mapelList.map((m) =>
                                        m.id === item.id
                                          ? { ...m, namaMapel: e.target.value }
                                          : m
                                      ),
                                    }))
                                  }
                                  className="flex-1 min-w-0 border border-slate-200 rounded px-2.5 py-1.5 text-xs text-slate-800"
                                />
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  max="100"
                                  placeholder="0.00"
                                  value={
                                    item.nilai !== null && item.nilai !== undefined
                                      ? item.nilai
                                      : ""
                                  }
                                  onChange={(e) => {
                                    const val = parseScoreInput(e.target.value);
                                    updateStudentTranscript(activeTranscript.nis, (c) => ({
                                      ...c,
                                      mapelList: c.mapelList.map((m) =>
                                        m.id === item.id ? { ...m, nilai: val } : m
                                      ),
                                    }));
                                  }}
                                  className="w-20 text-center border border-slate-200 rounded px-2 py-1.5 text-xs font-semibold tabular-nums focus:ring-2 focus:ring-indigo-500 outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMapelRow(item.id)}
                                  title="Hapus baris"
                                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT: Live Official A4 Document Preview (7 cols on xl) */}
              <div className="xl:col-span-7 bg-slate-100 border border-slate-200 rounded-xl p-3 sm:p-6 overflow-x-auto">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5" />
                    <span>Pratinjau Dokumen Resmi (A4)</span>
                  </span>
                  <span className="text-xs text-slate-500">
                    Format sesuai lampiran transkrip ijazah
                  </span>
                </div>

                {/* Paper Container */}
                <div
                  className="bg-white text-black mx-auto shadow-sm border border-slate-300 p-6 sm:p-10 min-w-[640px] max-w-[794px]"
                  style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
                >
                  {/* Kop Surat */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                      {branding?.logoUrl ? (
                        <img
                          src={branding.logoUrl}
                          alt="Logo Sekolah"
                          className="w-16 h-16 object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div
                          className="w-16 h-16"
                          dangerouslySetInnerHTML={{
                            __html: DEFAULT_CREST_SVG.replace(
                              'width="120" height="120"',
                              'width="64" height="64"'
                            ),
                          }}
                        />
                      )}
                    </div>

                    <div className="flex-1 text-center leading-tight">
                      <div
                        className="text-sm sm:text-base font-black tracking-wide"
                        style={{ fontFamily: "Impact, Arial Black, sans-serif" }}
                      >
                        {dbState.config.kopYayasan}
                      </div>
                      <div
                        className="text-xl sm:text-2xl font-black tracking-wide mt-0.5"
                        style={{ fontFamily: "Impact, Arial Black, sans-serif" }}
                      >
                        {dbState.config.kopSekolah}
                      </div>
                      <div
                        className="text-[11px] font-extrabold tracking-wider"
                        style={{ fontFamily: "Arial, sans-serif" }}
                      >
                        {dbState.config.kopAkreditasi}
                      </div>
                      <div
                        className="text-[10px] font-bold text-indigo-950 mt-0.5"
                        style={{ fontFamily: "Arial, sans-serif" }}
                      >
                        {dbState.config.kopNpsnNss}
                      </div>
                      <div
                        className="text-[10px] font-bold text-indigo-950"
                        style={{ fontFamily: "Arial, sans-serif" }}
                      >
                        {dbState.config.kopAlamat}
                      </div>
                      <div
                        className="text-[9px] italic font-semibold text-indigo-950"
                        style={{ fontFamily: "Arial, sans-serif" }}
                      >
                        {dbState.config.kopKontak}
                      </div>
                    </div>

                    <div className="w-10 shrink-0" />
                  </div>

                  {/* Double Rule */}
                  <div className="border-t-[2.5px] border-b border-black h-1.5 mt-2 mb-4" />

                  {/* Document Header */}
                  <div className="text-center mb-4">
                    <div className="text-sm sm:text-base font-bold tracking-wide">
                      TRANSKRIP NILAI
                    </div>
                    <div className="text-xs sm:text-sm mt-0.5">
                      {activeTranscript.nomorTranskrip}
                    </div>
                  </div>

                  {/* Identity Block */}
                  <table className="w-full text-xs sm:text-[13px] mb-4 border-collapse">
                    <tbody>
                      {[
                        ["Satuan Pendidikan", dbState.config.satuanPendidikan],
                        ["Nomor Pokok Sekolah Nasional", dbState.config.npsn],
                        ["Nama Lengkap", activeTranscript.namaLengkap],
                        [
                          "Tempat, Tanggal Lahir",
                          activeTranscript.tempatTanggalLahir || "-",
                        ],
                        [
                          "Nomor Induk Siswa Nasional",
                          activeTranscript.nisn || activeTranscript.nis,
                        ],
                        ["Nomor Ijazah", activeTranscript.nomorIjazah || "-"],
                        [
                          "Tanggal Kelulusan",
                          activeTranscript.tanggalKelulusan ||
                            dbState.config.defaultTanggalKelulusan,
                        ],
                        [
                          "Peminatan",
                          activeTranscript.peminatan || dbState.config.defaultPeminatan,
                        ],
                      ].map(([lbl, val]) => (
                        <tr key={lbl}>
                          <td className="py-0.5 w-56 align-top">{lbl}</td>
                          <td className="py-0.5 w-4 text-center align-top">:</td>
                          <td className="py-0.5 align-top">{val}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Grades Table */}
                  <table className="w-full border-collapse border-[1.5px] border-black text-xs sm:text-[13px]">
                    <thead>
                      <tr>
                        <th className="border border-black py-1 px-2 text-center font-bold w-12">
                          No.
                        </th>
                        <th className="border border-black py-1 px-2 text-center font-bold">
                          Mata Pelajaran
                        </th>
                        <th className="border border-black py-1 px-2 text-center font-bold w-24">
                          Nilai
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          "Muatan Nasional",
                          "Muatan Kewilayahan",
                          "Muatan Peminatan Kejuruan",
                        ] as MuatanKategori[]
                      ).map((cat) => (
                        <React.Fragment key={cat}>
                          <tr>
                            <td className="border border-black py-0.5 px-2 text-center" />
                            <td className="border border-black py-0.5 px-2 text-center font-bold">
                              {cat}
                            </td>
                            <td className="border border-black py-0.5 px-2 text-center" />
                          </tr>
                          {activeTranscript.mapelList
                            .filter((m) => m.kategori === cat)
                            .map((item) => (
                              <tr key={item.id}>
                                <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                                  {item.noLabel || ""}
                                </td>
                                <td className="border border-black py-0.5 px-2">
                                  {item.namaMapel}
                                </td>
                                <td className="border border-black py-0.5 px-2 text-center tabular-nums">
                                  {item.isMuatanLokalHeader
                                    ? ""
                                    : item.nilai !== null && item.nilai !== undefined
                                    ? formatScoreComma(item.nilai)
                                    : ""}
                                </td>
                              </tr>
                            ))}
                        </React.Fragment>
                      ))}
                      <tr>
                        <td className="border border-black border-t-[1.5px] py-1 px-2" />
                        <td className="border border-black border-t-[1.5px] py-1 px-2 text-center font-bold">
                          Rata-rata
                        </td>
                        <td className="border border-black border-t-[1.5px] py-1 px-2 text-center font-bold tabular-nums">
                          {activeAverage !== null ? formatScoreComma(activeAverage) : "-"}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Signature */}
                  <div className="flex justify-end mt-6 pr-6">
                    <div className="w-52 text-xs sm:text-[13px] leading-snug">
                      <div>
                        {dbState.config.tempatTtd}, {dbState.config.tanggalTtd}
                      </div>
                      <div>{dbState.config.kopSekolah}</div>
                      <div className="h-14" />
                      <div className="font-bold underline">
                        {dbState.config.namaKepsek}
                      </div>
                      <div>NIP : {dbState.config.nipKepsek}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: PENGATURAN KOP SURAT & PEJABAT */}
      {subTab === "pengaturan" && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Pengaturan Kop Surat, Sekolah &amp; Penandatangan
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Konfigurasi ini diterapkan pada semua Transkrip Nilai saat dicetak atau diunduh ke PDF.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                persistDb(dbState, true);
                showToast("✓ Pengaturan Kop Surat & Kelulusan berhasil disimpan.");
              }}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 self-start"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan Pengaturan</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nama Yayasan (Kop Surat Baris 1)
              </label>
              <input
                type="text"
                value={dbState.config.kopYayasan}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, kopYayasan: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nama Sekolah (Kop Surat)
              </label>
              <input
                type="text"
                value={dbState.config.kopSekolah}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, kopSekolah: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Status Akreditasi
              </label>
              <input
                type="text"
                value={dbState.config.kopAkreditasi}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, kopAkreditasi: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Baris NPSN &amp; NSS (Kop)
              </label>
              <input
                type="text"
                value={dbState.config.kopNpsnNss}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, kopNpsnNss: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Alamat Sekolah (Kop)
              </label>
              <input
                type="text"
                value={dbState.config.kopAlamat}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, kopAlamat: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Kontak / Email / Website (Kop)
              </label>
              <input
                type="text"
                value={dbState.config.kopKontak}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, kopKontak: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Satuan Pendidikan (Biodata)
              </label>
              <input
                type="text"
                value={dbState.config.satuanPendidikan}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, satuanPendidikan: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                NPSN (Biodata)
              </label>
              <input
                type="text"
                value={dbState.config.npsn}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, npsn: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Awalan Nomor Transkrip
              </label>
              <input
                type="text"
                value={dbState.config.prefixNomorTranskrip}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, prefixNomorTranskrip: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Akhiran Nomor Transkrip
              </label>
              <input
                type="text"
                value={dbState.config.suffixNomorTranskrip}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, suffixNomorTranskrip: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tanggal Kelulusan Default
              </label>
              <input
                type="text"
                value={dbState.config.defaultTanggalKelulusan}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, defaultTanggalKelulusan: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Peminatan / Program Keahlian Default
              </label>
              <input
                type="text"
                value={dbState.config.defaultPeminatan}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, defaultPeminatan: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Kota / Kabupaten (Tanda Tangan)
              </label>
              <input
                type="text"
                value={dbState.config.tempatTtd}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, tempatTtd: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tanggal (Tanda Tangan)
              </label>
              <input
                type="text"
                value={dbState.config.tanggalTtd}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, tanggalTtd: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nama Kepala Sekolah
              </label>
              <input
                type="text"
                value={dbState.config.namaKepsek}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, namaKepsek: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                NIP Kepala Sekolah
              </label>
              <input
                type="text"
                value={dbState.config.nipKepsek}
                onChange={(e) =>
                  setDbState((p) => ({
                    ...p,
                    config: { ...p.config, nipKepsek: e.target.value },
                  }))
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
