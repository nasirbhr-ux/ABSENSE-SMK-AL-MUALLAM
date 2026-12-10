import React, { useState, useEffect, useRef } from "react";
import { Guru, RekorAbsenGuru, AppBranding } from "../types";
import { syncToFirestore, subscribeToDataset } from "../services/firebaseSync";
import { 
  Briefcase, 
  Download, 
  FileSpreadsheet, 
  Printer, 
  RotateCcw, 
  DollarSign, 
  HelpCircle,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Lock,
  Clock,
  Plus,
  Trash2,
  FileText,
  BookOpen,
  Link,
  Link2Off,
  User,
  Edit,
  Mail,
  Save,
  History,
  Search,
  Eye,
  Filter,
  Calendar,
  X
} from "lucide-react";
import * as XLSX from "xlsx";

export interface GajiHistoryRecord {
  id: string;
  type: "payroll" | "bku" | "surat" | "amplop";
  title: string;
  month: number;
  year: number;
  monthName: string;
  timestamp: string;
  totalNominal: number;
  metaInfo?: string;
  snapshot: any;
}

// BKU & Surat Permohonan Interfaces
interface BkuItem {
  id: string;
  uraian: string;
  penerimaan: number;
  pengeluaran: number;
  isAutoSalary?: boolean; // If true, automatically linked to teacher payroll grand total
}

interface BkuCategory {
  no: number;
  title: string;
  items: BkuItem[];
}

// Convert numbers to Indonesian spelled-out words (Terbilang)
function formatTerbilang(num: number): string {
  const cleanNum = Math.floor(Math.abs(num));
  if (cleanNum === 0) return "Nol Rupiah";
  
  const angka = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
  
  const convert = (n: number): string => {
    if (n < 12) {
      return angka[n];
    } else if (n < 20) {
      return convert(n - 10) + " belas";
    } else if (n < 100) {
      return convert(Math.floor(n / 10)) + " puluh " + convert(n % 10);
    } else if (n < 200) {
      return "seratus " + convert(n - 100);
    } else if (n < 1000) {
      return convert(Math.floor(n / 100)) + " ratus " + convert(n % 100);
    } else if (n < 2000) {
      return "seribu " + convert(n - 1000);
    } else if (n < 1000000) {
      return convert(Math.floor(n / 1000)) + " ribu " + convert(n % 1000);
    } else if (n < 1000000000) {
      return convert(Math.floor(n / 1000000)) + " juta " + convert(n % 1000000);
    } else if (n < 1000000000000) {
      return convert(Math.floor(n / 1000000000)) + " milyar " + convert(n % 1000000000);
    }
    return "";
  };

  const raw = convert(cleanNum);
  const formatted = raw.replace(/\s+/g, " ").trim();
  return formatted.charAt(0).toUpperCase() + formatted.slice(1) + " Rupiah";
}

const defaultBkuCategories: BkuCategory[] = [
  {
    no: 1,
    title: "HONOR",
    items: [
      { id: "1_a", uraian: "HR Guru", penerimaan: 0, pengeluaran: 4465000, isAutoSalary: true },
      { id: "1_b", uraian: "Tunjangan Pengelola", penerimaan: 0, pengeluaran: 1050000 },
      { id: "1_c", uraian: "Tunjangan wali kelas (6 Orang) @ Rp. 35.000", penerimaan: 0, pengeluaran: 210000 },
    ]
  },
  {
    no: 2,
    title: "PERJALANAN DINAS",
    items: [
      { id: "2_a", uraian: "Rapat bulanan MKKS 3 bulan", penerimaan: 0, pengeluaran: 150000 },
      { id: "2_b", uraian: "Transport konsultasi Dan Penyetoran RKAS", penerimaan: 0, pengeluaran: 200000 },
    ]
  },
  {
    no: 3,
    title: "ATK & JARINGAN INTERNET",
    items: [
      { id: "3_a", uraian: "ABADI CELL (Walid)", penerimaan: 0, pengeluaran: 115000 },
      { id: "3_b", uraian: "Langganan Jaringan Internet", penerimaan: 0, pengeluaran: 600000 },
      { id: "3_c", uraian: "Token Listrik (zaiful Cell)", penerimaan: 0, pengeluaran: 103000 },
    ]
  },
  {
    no: 4,
    title: "KONSUMSI",
    items: [
      { id: "4_a", uraian: "Koperasi Al Muallam", penerimaan: 0, pengeluaran: 196000 },
      { id: "4_b", uraian: "Toko bek robik", penerimaan: 0, pengeluaran: 82000 },
    ]
  },
  {
    no: 5,
    title: "REPRESENTASI",
    items: [
      { id: "5_a", uraian: "Sumbangan kedatangan kadis 8.000/siswa", penerimaan: 0, pengeluaran: 1008000 },
    ]
  },
  {
    no: 6,
    title: "BIAYA BOS",
    items: [
      { id: "6_a", uraian: "Penyetoran Dana BOS (Pencairan BOS Tahap 1)", penerimaan: 42894000, pengeluaran: 0 },
      { id: "6_b", uraian: "Pengajuan Dan Penandatangan NPHD", penerimaan: 0, pengeluaran: 500000 },
      { id: "6_c", uraian: "Tunjangan Pengambilan Dana BOS Tahap 1 (triwulan 1)", penerimaan: 0, pengeluaran: 1200000 },
      { id: "6_d", uraian: "Transport pengambilan BOS 2 orang", penerimaan: 0, pengeluaran: 400000 },
      { id: "6_e", uraian: "SPJ Tahap 1 (200/bulan x 3 Bulan)", penerimaan: 0, pengeluaran: 1200000 },
      { id: "6_f", uraian: "Cabisen Untuk Orang Cabdin (2 Orang)", penerimaan: 0, pengeluaran: 500000 },
    ]
  },
  {
    no: 7,
    title: "BIAYA LAIN-LAIN",
    items: [
      { id: "7_a", uraian: "Penambahan Alat Praktek", penerimaan: 0, pengeluaran: 0 },
      { id: "7_b", uraian: "Subsidi LKS 50%", penerimaan: 0, pengeluaran: 0 },
    ]
  }
];

// Fallback default teachers matching AbsenGuruManager
const DEFAULT_GURU: Guru[] = [
  { nip: "19810512", nama: "Pak Budi, S.Kom.", mataPelajaran: "Pemrograman Web", jenisKelamin: "Laki-laki", kontak: "081234567890", hariMasuk: ["Senin"], jabatan: "Wali Kelas XI PPLG" },
  { nip: "19850924", nama: "Bu Sri, M.T.", mataPelajaran: "Pemrograman Perangkat Bergerak", jenisKelamin: "Perempuan", kontak: "081234567891", hariMasuk: ["Selasa"], jabatan: "Wali Kelas XI TKJ" },
  { nip: "19780415", nama: "Pak Ahmad, S.Pd.", mataPelajaran: "Matematika", jenisKelamin: "Laki-laki", kontak: "081234567892", hariMasuk: ["Rabu"], jabatan: "Kepala Sekolah" },
  { nip: "19891102", nama: "Bu Indah, M.Pd.", mataPelajaran: "Bahasa Indonesia", jenisKelamin: "Perempuan", kontak: "081234567893", hariMasuk: ["Kamis"], jabatan: "Bendahara Sekolah" },
  { nip: "19920130", nama: "Ms. Jane, M.A.", mataPelajaran: "Bahasa Inggris", jenisKelamin: "Perempuan", kontak: "081234567894", hariMasuk: ["Jumat"], jabatan: "Guru Mata Pelajaran" },
];

interface GajiGuruManagerProps {
  branding: AppBranding;
}

interface TeacherSalarySettings {
  tarifKehadiran: number;
  jumlahLembur: number;  // Manual hours/days count of overtime
  tarifLembur: number;   // Manual rate per overtime unit
  tunjangan: number;
}

export interface EnvelopeRow {
  id: string;
  label: string;
  hasRp: boolean;
  value: any;
  includeInTotal: boolean;
}

export interface EnvelopeData {
  title: string;
  subtitle: string;
  rows: EnvelopeRow[];
}

interface BkuTextInputProps {
  value: string;
  onChange: (val: string) => void;
  className?: string;
  placeholder?: string;
}

const BkuTextInput: React.FC<BkuTextInputProps> = React.memo(({ value, onChange, className, placeholder }) => {
  const [localVal, setLocalVal] = useState(value);
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setLocalVal(value);
    }
  }, [value]);

  return (
    <input
      type="text"
      value={localVal}
      placeholder={placeholder}
      onFocus={() => {
        isFocusedRef.current = true;
      }}
      onChange={(e) => {
        const val = e.target.value;
        setLocalVal(val);
        onChange(val);
      }}
      onBlur={() => {
        isFocusedRef.current = false;
        onChange(localVal);
      }}
      className={className}
    />
  );
});

interface BkuNumberInputProps {
  value: number;
  onChange: (val: number) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
}

const BkuNumberInput: React.FC<BkuNumberInputProps> = React.memo(({ value, onChange, disabled, className, placeholder }) => {
  const [localStr, setLocalStr] = useState<string>(value === 0 ? "0" : value.toString());
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setLocalStr(value === 0 ? "0" : value.toString());
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const digitsOnly = raw.replace(/\D/g, "");
    setLocalStr(digitsOnly);
    const num = digitsOnly === "" ? 0 : parseInt(digitsOnly, 10) || 0;
    onChange(num);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    e.target.select();
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    if (localStr === "" || isNaN(parseInt(localStr, 10))) {
      setLocalStr("0");
      onChange(0);
    } else {
      const num = parseInt(localStr, 10) || 0;
      setLocalStr(num.toString());
      onChange(num);
    }
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      disabled={disabled}
      placeholder={placeholder}
      value={localStr}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
    />
  );
});

export default function GajiGuruManager({ branding }: GajiGuruManagerProps) {
  const [teachers, setTeachers] = useState<Guru[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<RekorAbsenGuru[]>([]);
  const [salarySettings, setSalarySettings] = useState<Record<string, TeacherSalarySettings>>({});

  // Active sub-tab inside GajiGuruManager
  const [activeSubTab, setActiveSubTab] = useState<"payroll" | "bku" | "surat" | "amplop" | "riwayat">("payroll");

  // History states for document archives
  const [gajiHistory, setGajiHistory] = useState<GajiHistoryRecord[]>([]);
  const [historyFilterType, setHistoryFilterType] = useState<"semua" | "payroll" | "bku" | "surat">("semua");
  const [historySearchQuery, setHistorySearchQuery] = useState<string>("");
  const [selectedHistoryModal, setSelectedHistoryModal] = useState<GajiHistoryRecord | null>(null);

  // Envelope custom states
  const [allEnvelopes, setAllEnvelopes] = useState<Record<string, EnvelopeData>>({});
  const [selectedEnvelopeTeacherNip, setSelectedEnvelopeTeacherNip] = useState<string>("");

  // BKU states
  const [bkuCategories, setBkuCategories] = useState<BkuCategory[]>([]);
  const [startingBalance, setStartingBalance] = useState<number>(42894000);

  // Smooth typing debounce and local edit protection refs
  const isLocalEditingRef = useRef<number>(0);
  const bkuSyncTimerRef = useRef<NodeJS.Timeout | null>(null);
  const suratSyncTimerRef = useRef<NodeJS.Timeout | null>(null);
  const envelopeSyncTimerRef = useRef<NodeJS.Timeout | null>(null);
  const payrollSyncTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Helper to resolve initial bendahara from Surat Permohonan Dana or Teachers DB
  const getInitialBendahara = () => {
    try {
      const savedSurat = localStorage.getItem("smk_surat_details");
      if (savedSurat) {
        const p = JSON.parse(savedSurat);
        if (p.petitionerNama && p.petitionerNama.trim() !== "") {
          return { nama: p.petitionerNama, nip: p.petitionerNoId || "19891102" };
        }
      }
      const saved = localStorage.getItem("smk_teachers_db");
      const list: Guru[] = saved ? JSON.parse(saved) : DEFAULT_GURU;
      const b = list.find(t => 
        t.jabatan && (
          t.jabatan.toLowerCase().includes("bendahara") || 
          t.jabatan.toLowerCase().includes("keuangan") ||
          t.jabatan.toLowerCase().includes("kasir")
        )
      );
      if (b) {
        return { nama: b.nama, nip: b.nip || "19891102" };
      }
    } catch (e) {}
    return { nama: "Bu Indah, M.Pd.", nip: "19891102" };
  };

  const initialBendahara = getInitialBendahara();

  // Surat Permohonan details
  const ROMAN_MONTHS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const getFormattedSuratNomor = (noSeq: number | string, month: number, year: number, isRoman: boolean) => {
    const seqStr = String(noSeq || 1).padStart(2, "0");
    const monthStr = isRoman ? (ROMAN_MONTHS[month - 1] || String(month)) : String(month);
    return `${seqStr}/SPPD/SMK.AM.119/${monthStr}/${year}`;
  };

  const [suratNoUrut, setSuratNoUrut] = useState<number>(1);
  const [useRomanMonth, setUseRomanMonth] = useState<boolean>(false);
  const [suratNomor, setSuratNomor] = useState("01/SPPD/SMK.AM.119/1/2025");
  const [petitionerNama, setPetitionerNama] = useState(initialBendahara.nama);
  const [petitionerTempatTglLahir, setPetitionerTempatTglLahir] = useState("Sampang, 14 April 1985");
  const [petitionerJabatan, setPetitionerJabatan] = useState("Bendahara Sekolah SMK Al-Muallam");
  const [petitionerAlamat, setPetitionerAlamat] = useState("Dsn Sek Gersek Ds. Palengaan laok");
  const [petitionerNoId, setPetitionerNoId] = useState(initialBendahara.nip);
  const [ketuaKomiteNama, setKetuaKomiteNama] = useState("RK. SYAIFUL ANAM, Lc. M.A");
  const [suratKota, setSuratKota] = useState("Sampang");
  const [suratTanggal, setSuratTanggal] = useState("31 Januari 2025");

  // Date selectors for calculating attendance
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);

  // Status message
  const [successMsg, setSuccessMsg] = useState("");

  const monthsName = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  // Load teachers, attendance, and salary settings
  useEffect(() => {
    // 1. Load Teachers
    const savedTeachers = localStorage.getItem("smk_teachers_db");
    let activeTeachers: Guru[] = [];
    if (savedTeachers) {
      try {
        activeTeachers = JSON.parse(savedTeachers);
      } catch (e) {
        activeTeachers = DEFAULT_GURU;
      }
    } else {
      activeTeachers = DEFAULT_GURU;
    }
    setTeachers(activeTeachers);
    if (activeTeachers.length > 0) {
      setSelectedEnvelopeTeacherNip(activeTeachers[0].nip);
    }

    // Auto-sync Bendahara from teachers if smk_surat_details not explicitly saved yet
    const hasSavedSurat = localStorage.getItem("smk_surat_details");
    if (!hasSavedSurat) {
      const bendaharaTeacher = activeTeachers.find(t => 
        t.jabatan && (
          t.jabatan.toLowerCase().includes("bendahara") || 
          t.jabatan.toLowerCase().includes("keuangan") ||
          t.jabatan.toLowerCase().includes("kasir")
        )
      );
      if (bendaharaTeacher) {
        setPetitionerNama(bendaharaTeacher.nama);
        if (bendaharaTeacher.nip) {
          setPetitionerNoId(bendaharaTeacher.nip);
        }
      }
    }

    // 2. Load Attendance
    const savedRecords = localStorage.getItem("smk_teachers_attendance");
    if (savedRecords) {
      try {
        setAttendanceRecords(JSON.parse(savedRecords));
      } catch (e) {
        setAttendanceRecords([]);
      }
    }

    // 3. Load Salary settings (rates and flat allowance per teacher NIP)
    const savedSalarySettings = localStorage.getItem("smk_teachers_salary_settings");
    if (savedSalarySettings) {
      try {
        const parsed = JSON.parse(savedSalarySettings);
        // Ensure legacy fields are safely migrated and initial fields are set correctly
        const updatedParsed: Record<string, TeacherSalarySettings> = {};
        activeTeachers.forEach(t => {
          const s = parsed[t.nip] || {};
          updatedParsed[t.nip] = {
            tarifKehadiran: typeof s.tarifKehadiran === 'number' ? s.tarifKehadiran : 100000,
            jumlahLembur: typeof s.jumlahLembur === 'number' ? s.jumlahLembur : 0,
            tarifLembur: typeof s.tarifLembur === 'number' ? s.tarifLembur : (s.tarifIzin || 25000), // Carry over or default to 25.000
            tunjangan: typeof s.tunjangan === 'number' ? s.tunjangan : 150000
          };
        });
        setSalarySettings(updatedParsed);
        localStorage.setItem("smk_teachers_salary_settings", JSON.stringify(updatedParsed));
      } catch (e) {
        setSalarySettings({});
      }
    } else {
      // Initialize with default template rates
      const initialSettings: Record<string, TeacherSalarySettings> = {};
      activeTeachers.forEach(t => {
        initialSettings[t.nip] = {
          tarifKehadiran: 100000, // Default Rp 100.000 per kehadiran
          jumlahLembur: 0,        // Default 0
          tarifLembur: 25000,     // Default Rp 25.000 per jam lembur
          tunjangan: 150000       // Default Rp 150.000 flat allowance
        };
      });
      setSalarySettings(initialSettings);
      localStorage.setItem("smk_teachers_salary_settings", JSON.stringify(initialSettings));
    }

    // 4. Load BKU
    const savedBku = localStorage.getItem("smk_bku_categories");
    if (savedBku) {
      try {
        setBkuCategories(JSON.parse(savedBku));
      } catch (e) {
        setBkuCategories(defaultBkuCategories);
      }
    } else {
      setBkuCategories(defaultBkuCategories);
    }

    const savedBalance = localStorage.getItem("smk_bku_starting_balance");
    if (savedBalance) {
      setStartingBalance(parseInt(savedBalance) || 42894000);
    } else {
      setStartingBalance(42894000);
    }

    // 5. Load Surat details
    const savedSuratDetails = localStorage.getItem("smk_surat_details");
    if (savedSuratDetails) {
      try {
        const p = JSON.parse(savedSuratDetails);
        if (p.suratNoUrut) setSuratNoUrut(p.suratNoUrut);
        if (typeof p.useRomanMonth === 'boolean') setUseRomanMonth(p.useRomanMonth);
        if (p.suratNomor) setSuratNomor(p.suratNomor);
        if (p.petitionerNama) setPetitionerNama(p.petitionerNama);
        if (p.petitionerTempatTglLahir) setPetitionerTempatTglLahir(p.petitionerTempatTglLahir);
        if (p.petitionerJabatan) setPetitionerJabatan(p.petitionerJabatan);
        if (p.petitionerAlamat) setPetitionerAlamat(p.petitionerAlamat);
        if (p.petitionerNoId) setPetitionerNoId(p.petitionerNoId);
        if (p.ketuaKomiteNama) setKetuaKomiteNama(p.ketuaKomiteNama);
        if (p.suratKota) setSuratKota(p.suratKota);
        if (p.suratTanggal) setSuratTanggal(p.suratTanggal);
      } catch (e) {}
    }

    // 6. Load Envelope Settings
    const savedEnvelopes = localStorage.getItem("smk_teachers_envelopes");
    if (savedEnvelopes) {
      try {
        setAllEnvelopes(JSON.parse(savedEnvelopes));
      } catch (e) {}
    }
  }, []);

  // Auto sync letter number and date when month, year, sequence, or format changes
  useEffect(() => {
    const autoNo = getFormattedSuratNomor(suratNoUrut, selectedMonth, selectedYear, useRomanMonth);
    setSuratNomor(autoNo);

    // Auto set default letter date to the last day of the selected month
    const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
    setSuratTanggal(`${lastDay} ${monthsName[selectedMonth - 1]} ${selectedYear}`);
  }, [selectedMonth, selectedYear, suratNoUrut, useRomanMonth]);

  // Auto load & subscribe monthly Payroll & BKU data from Firestore / LocalStorage per selectedMonth & selectedYear
  useEffect(() => {
    const pKey = `smk_payroll_data_${selectedYear}_${selectedMonth}`;
    const bKey = `smk_bku_data_${selectedYear}_${selectedMonth}`;

    // 1. Load monthly payroll settings
    const savedMonthlyPayroll = localStorage.getItem(pKey);
    if (savedMonthlyPayroll) {
      try {
        const parsed = JSON.parse(savedMonthlyPayroll);
        if (parsed.salarySettings) {
          setSalarySettings(parsed.salarySettings);
        }
      } catch (e) {}
    }

    const unsubPayroll = subscribeToDataset(pKey, (data) => {
      if (data && data.salarySettings) {
        if (Date.now() - isLocalEditingRef.current < 2000) {
          return;
        }
        setSalarySettings((prev) => {
          if (JSON.stringify(prev) === JSON.stringify(data.salarySettings)) {
            return prev;
          }
          return data.salarySettings;
        });
      }
    });

    // 2. Load monthly BKU data
    const savedMonthlyBku = localStorage.getItem(bKey);
    if (savedMonthlyBku) {
      try {
        const parsed = JSON.parse(savedMonthlyBku);
        if (parsed.bkuCategories) {
          setBkuCategories(parsed.bkuCategories);
        }
        if (typeof parsed.startingBalance === "number") {
          setStartingBalance(parsed.startingBalance);
        }
      } catch (e) {}
    } else {
      // Fall back to default categories if not saved for this month yet
      const savedGlobalBku = localStorage.getItem("smk_bku_categories");
      if (savedGlobalBku) {
        try {
          setBkuCategories(JSON.parse(savedGlobalBku));
        } catch (e) {
          setBkuCategories(defaultBkuCategories);
        }
      } else {
        setBkuCategories(defaultBkuCategories);
      }
    }

    const unsubBku = subscribeToDataset(bKey, (data) => {
      if (data) {
        if (Date.now() - isLocalEditingRef.current < 2000) {
          return;
        }
        if (data.bkuCategories) {
          setBkuCategories((prev) => {
            if (JSON.stringify(prev) === JSON.stringify(data.bkuCategories)) {
              return prev;
            }
            return data.bkuCategories;
          });
        }
        if (typeof data.startingBalance === "number") {
          setStartingBalance((prev) => prev === data.startingBalance ? prev : data.startingBalance);
        }
      }
    });

    return () => {
      unsubPayroll();
      unsubBku();
    };
  }, [selectedMonth, selectedYear]);

  // Save Envelope Settings to localStorage & Firestore (debounced, only when changed)
  useEffect(() => {
    if (Object.keys(allEnvelopes).length > 0) {
      const nextJson = JSON.stringify(allEnvelopes);
      let prevJson: string | null = null;
      try {
        prevJson = localStorage.getItem("smk_teachers_envelopes");
        localStorage.setItem("smk_teachers_envelopes", nextJson);
      } catch (e) {}

      if (prevJson === nextJson) return;

      if (envelopeSyncTimerRef.current) {
        clearTimeout(envelopeSyncTimerRef.current);
      }
      envelopeSyncTimerRef.current = setTimeout(() => {
        syncToFirestore("smk_teachers_envelopes", allEnvelopes);
      }, 800);
    }
    return () => {
      if (envelopeSyncTimerRef.current) {
        clearTimeout(envelopeSyncTimerRef.current);
      }
    };
  }, [allEnvelopes]);

  // Save BKU and Surat details to localStorage & Firestore per month (debounced, only when changed)
  useEffect(() => {
    if (bkuCategories.length > 0) {
      const bKey = `smk_bku_data_${selectedYear}_${selectedMonth}`;
      const payload = {
        selectedMonth,
        selectedYear,
        monthName: monthsName[selectedMonth - 1],
        bkuCategories,
        startingBalance,
        updatedAt: new Date().toISOString()
      };

      const catsJson = JSON.stringify(bkuCategories);
      const balJson = JSON.stringify(startingBalance);
      let prevCats: string | null = null;
      let prevBal: string | null = null;
      let prevMonthlyRaw: string | null = null;

      try {
        prevCats = localStorage.getItem("smk_bku_categories");
        prevBal = localStorage.getItem("smk_bku_starting_balance");
        prevMonthlyRaw = localStorage.getItem(bKey);

        localStorage.setItem(bKey, JSON.stringify(payload));
        localStorage.setItem("smk_bku_categories", catsJson);
        localStorage.setItem("smk_bku_starting_balance", balJson);
      } catch (e) {}

      let monthlyUnchanged = false;
      if (prevMonthlyRaw) {
        try {
          const parsedPrev = JSON.parse(prevMonthlyRaw);
          monthlyUnchanged =
            JSON.stringify(parsedPrev.bkuCategories) === catsJson &&
            parsedPrev.startingBalance === startingBalance;
        } catch (e) {}
      }

      if (monthlyUnchanged && prevCats === catsJson && prevBal === balJson) {
        return;
      }

      if (bkuSyncTimerRef.current) {
        clearTimeout(bkuSyncTimerRef.current);
      }
      bkuSyncTimerRef.current = setTimeout(() => {
        if (!monthlyUnchanged) syncToFirestore(bKey, payload);
        if (prevCats !== catsJson) syncToFirestore("smk_bku_categories", bkuCategories);
        if (prevBal !== balJson) syncToFirestore("smk_bku_starting_balance", startingBalance);
      }, 800);
    }

    return () => {
      if (bkuSyncTimerRef.current) {
        clearTimeout(bkuSyncTimerRef.current);
      }
    };
  }, [bkuCategories, startingBalance, selectedMonth, selectedYear]);

  useEffect(() => {
    const details = {
      suratNomor,
      suratNoUrut,
      useRomanMonth,
      petitionerNama,
      petitionerTempatTglLahir,
      petitionerJabatan,
      petitionerAlamat,
      petitionerNoId,
      ketuaKomiteNama,
      suratKota,
      suratTanggal
    };

    const nextJson = JSON.stringify(details);
    let prevJson: string | null = null;
    try {
      prevJson = localStorage.getItem("smk_surat_details");
      localStorage.setItem("smk_surat_details", nextJson);
    } catch (e) {}

    if (prevJson === nextJson) return;

    if (suratSyncTimerRef.current) {
      clearTimeout(suratSyncTimerRef.current);
    }
    suratSyncTimerRef.current = setTimeout(() => {
      syncToFirestore("smk_surat_details", details);
    }, 800);

    return () => {
      if (suratSyncTimerRef.current) {
        clearTimeout(suratSyncTimerRef.current);
      }
    };
  }, [
    suratNomor, suratNoUrut, useRomanMonth, petitionerNama, petitionerTempatTglLahir, petitionerJabatan,
    petitionerAlamat, petitionerNoId, ketuaKomiteNama, suratKota, suratTanggal
  ]);

  // Update rates in state and local storage & Firestore (debounced)
  const handleRateChange = (nip: string, field: keyof TeacherSalarySettings, value: number) => {
    isLocalEditingRef.current = Date.now();
    const updated = {
      ...salarySettings,
      [nip]: {
        ...(salarySettings[nip] || { tarifKehadiran: 100000, jumlahLembur: 0, tarifLembur: 25000, tunjangan: 0 }),
        [field]: value
      }
    };
    setSalarySettings(updated);
    const pKey = `smk_payroll_data_${selectedYear}_${selectedMonth}`;
    try {
      localStorage.setItem(pKey, JSON.stringify({
        selectedMonth,
        selectedYear,
        monthName: monthsName[selectedMonth - 1],
        salarySettings: updated,
        updatedAt: new Date().toISOString()
      }));
      localStorage.setItem("smk_teachers_salary_settings", JSON.stringify(updated));
    } catch (e) {}

    if (payrollSyncTimerRef.current) {
      clearTimeout(payrollSyncTimerRef.current);
    }
    payrollSyncTimerRef.current = setTimeout(() => {
      syncToFirestore(pKey, {
        selectedMonth,
        selectedYear,
        monthName: monthsName[selectedMonth - 1],
        salarySettings: updated,
        updatedAt: new Date().toISOString()
      });
      syncToFirestore("smk_teachers_salary_settings", updated);
    }, 800);
  };

  // Load and subscribe to Gaji History
  useEffect(() => {
    try {
      const saved = localStorage.getItem("smk_gaji_history");
      if (saved) {
        setGajiHistory(JSON.parse(saved));
      }
    } catch (e) {
      console.error("Gagal membaca riwayat dokumen gaji dari localStorage", e);
    }

    const unsub = subscribeToDataset("smk_gaji_history", (data) => {
      if (Array.isArray(data)) {
        setGajiHistory(data);
      }
    });

    return () => unsub();
  }, []);

  const saveGajiHistory = (record: Omit<GajiHistoryRecord, "id" | "timestamp">) => {
    const entry: GajiHistoryRecord = {
      ...record,
      id: `gaji-hist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }) + " WIB"
    };

    const updated = [entry, ...gajiHistory];
    setGajiHistory(updated);
    localStorage.setItem("smk_gaji_history", JSON.stringify(updated));
    syncToFirestore("smk_gaji_history", updated);
    return entry;
  };

  const handleDeleteHistoryItem = (id: string) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus catatan riwayat cetak ini?")) {
      const updated = gajiHistory.filter(i => i.id !== id);
      setGajiHistory(updated);
      localStorage.setItem("smk_gaji_history", JSON.stringify(updated));
      syncToFirestore("smk_gaji_history", updated);
      setSuccessMsg("✅ Catatan riwayat berhasil dihapus.");
      setTimeout(() => setSuccessMsg(""), 3000);
    }
  };

  // Manual save handlers to store snapshot into history
  const handleSavePayrollToHistory = () => {
    const monthName = monthsName[selectedMonth - 1];
    const snapshot = {
      salaryData,
      teachers,
      grandTotalGaji,
      selectedMonth,
      selectedYear,
      monthName,
      branding,
      petitionerNama,
      petitionerNoId
    };
    saveGajiHistory({
      type: "payroll",
      title: `Rincian Payroll Guru - ${monthName} ${selectedYear}`,
      month: selectedMonth,
      year: selectedYear,
      monthName,
      totalNominal: grandTotalGaji,
      metaInfo: `${teachers.length} Guru, Presensi ${salaryData.reduce((acc, curr) => acc + curr.hadir, 0)} Hari`,
      snapshot
    });
    setSuccessMsg(`✅ Dokumen Payroll Guru bulan ${monthName} ${selectedYear} berhasil disimpan ke Riwayat!`);
    setTimeout(() => setSuccessMsg(""), 4000);
  };

  const handleSaveBkuToHistory = () => {
    const monthName = monthsName[selectedMonth - 1];
    const snapshot = {
      bkuCategories,
      startingBalance,
      totalBkuPenerimaan,
      totalBkuPengeluaran,
      finalBkuSaldo,
      selectedMonth,
      selectedYear,
      monthName,
      petitionerNama,
      petitionerNoId
    };
    saveGajiHistory({
      type: "bku",
      title: `Buku Kas Umum (BKU) - ${monthName} ${selectedYear}`,
      month: selectedMonth,
      year: selectedYear,
      monthName,
      totalNominal: totalBkuPengeluaran,
      metaInfo: `Pengeluaran: ${formatIDR(totalBkuPengeluaran)}, Saldo Akhir: ${formatIDR(finalBkuSaldo)}`,
      snapshot
    });
    setSuccessMsg(`✅ Dokumen Buku Kas Umum (BKU) bulan ${monthName} ${selectedYear} berhasil disimpan ke Riwayat!`);
    setTimeout(() => setSuccessMsg(""), 4000);
  };

  const handleSaveSuratToHistory = () => {
    const monthName = monthsName[selectedMonth - 1];
    const snapshot = {
      suratNomor,
      suratNoUrut,
      useRomanMonth,
      petitionerNama,
      petitionerTempatTglLahir,
      petitionerJabatan,
      petitionerAlamat,
      petitionerNoId,
      ketuaKomiteNama,
      suratKota,
      suratTanggal,
      totalBkuPengeluaran,
      selectedMonth,
      selectedYear,
      monthName
    };
    saveGajiHistory({
      type: "surat",
      title: `Surat Permohonan Dana - No. ${suratNomor}`,
      month: selectedMonth,
      year: selectedYear,
      monthName,
      totalNominal: totalBkuPengeluaran,
      metaInfo: `No: ${suratNomor} (${suratTanggal})`,
      snapshot
    });
    setSuccessMsg(`✅ Surat Permohonan Dana (No. ${suratNomor}) berhasil disimpan ke Riwayat!`);
    setTimeout(() => setSuccessMsg(""), 4000);
  };

  // Reset salary configuration back to default values
  const handleResetDefaults = () => {
    if (window.confirm("Apakah Anda yakin ingin mengatur ulang semua nominal tarif guru ke setelan bawaan?")) {
      const resetSettings: Record<string, TeacherSalarySettings> = {};
      teachers.forEach(t => {
        resetSettings[t.nip] = {
          tarifKehadiran: 100000,
          jumlahLembur: 0,
          tarifLembur: 25000,
          tunjangan: 150000
        };
      });
      setSalarySettings(resetSettings);
      syncToFirestore("smk_teachers_salary_settings", resetSettings);
      setSuccessMsg("Berhasil mereset semua tarif guru ke setelan bawaan!");
      setTimeout(() => setSuccessMsg(""), 3000);
    }
  };

  // Helper to count attendance on selected Month and Year
  const getTeacherStats = (nip: string) => {
    const monthlyRecords = attendanceRecords.filter((r) => {
      if (!r.tanggal || r.nip !== nip) return false;
      const d = new Date(r.tanggal);
      return (
        d.getFullYear() === selectedYear &&
        d.getMonth() + 1 === selectedMonth
      );
    });

    const counts = { Hadir: 0, Sakit: 0, Izin: 0, Alfa: 0 };
    monthlyRecords.forEach((r) => {
      if (counts[r.status] !== undefined) {
        counts[r.status]++;
      }
    });

    return counts;
  };

  // Format currency helper
  const formatIDR = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(num);
  };

  // Get aggregated salary data for active teachers
  const getSalaryData = () => {
    return teachers.map((guru) => {
      const stats = getTeacherStats(guru.nip);
      const settings = salarySettings[guru.nip] || {
        tarifKehadiran: 100000,
        jumlahLembur: 0,
        tarifLembur: 25000,
        tunjangan: 0
      };

      const totalHadir = stats.Hadir;
      const totalLemburCount = settings.jumlahLembur || 0;

      const gajiKehadiran = totalHadir * settings.tarifKehadiran;
      const gajiLembur = totalLemburCount * settings.tarifLembur;
      const totalDiterima = gajiKehadiran + gajiLembur + settings.tunjangan;

      return {
        ...guru,
        hadir: totalHadir,
        jumlahLembur: totalLemburCount,
        tarifKehadiran: settings.tarifKehadiran,
        gajiKehadiran,
        tarifLembur: settings.tarifLembur,
        gajiLembur,
        tunjangan: settings.tunjangan,
        totalDiterima
      };
    });
  };

  const salaryData = getSalaryData();
  const grandTotalGaji = salaryData.reduce((acc, curr) => acc + curr.totalDiterima, 0);

  // BKU Item Modifiers
  const handleBkuItemChange = (categoryNo: number, itemId: string, field: "uraian" | "penerimaan" | "pengeluaran", value: any) => {
    isLocalEditingRef.current = Date.now();
    setBkuCategories(prevCategories => {
      return prevCategories.map(cat => {
        if (cat.no === categoryNo) {
          return {
            ...cat,
            items: cat.items.map(item => {
              if (item.id === itemId) {
                return {
                  ...item,
                  [field]: value
                };
              }
              return item;
            })
          };
        }
        return cat;
      });
    });
  };

  const toggleAutoSalary = (categoryNo: number, itemId: string) => {
    isLocalEditingRef.current = Date.now();
    setBkuCategories(prevCategories => {
      return prevCategories.map(cat => {
        if (cat.no === categoryNo) {
          return {
            ...cat,
            items: cat.items.map(item => {
              if (item.id === itemId) {
                const nextAuto = !item.isAutoSalary;
                return {
                  ...item,
                  isAutoSalary: nextAuto,
                  pengeluaran: nextAuto ? grandTotalGaji : item.pengeluaran
                };
              }
              return item;
            })
          };
        }
        return cat;
      });
    });
  };

  const addBkuItem = (categoryNo: number) => {
    isLocalEditingRef.current = Date.now();
    setBkuCategories(prevCategories => {
      return prevCategories.map(cat => {
        if (cat.no === categoryNo) {
          const customId = `custom_${cat.no}_${Date.now()}`;
          return {
            ...cat,
            items: [
              ...cat.items,
              { id: customId, uraian: "Item Baru", penerimaan: 0, pengeluaran: 0 }
            ]
          };
        }
        return cat;
      });
    });
  };

  const deleteBkuItem = (categoryNo: number, itemId: string) => {
    isLocalEditingRef.current = Date.now();
    setBkuCategories(prevCategories => {
      return prevCategories.map(cat => {
        if (cat.no === categoryNo) {
          return {
            ...cat,
            items: cat.items.filter(item => item.id !== itemId)
          };
        }
        return cat;
      });
    });
  };

  const resetBkuDefaults = () => {
    if (window.confirm("Apakah Anda yakin ingin mengatur ulang data Buku Kas Umum (BKU) ke setelan awal?")) {
      setBkuCategories(defaultBkuCategories);
      setStartingBalance(42894000);
      setSuccessMsg("Data BKU berhasil diatur ulang ke setelan awal.");
      setTimeout(() => setSuccessMsg(""), 3000);
    }
  };

  // Get calculated BKU items with live grandTotalGaji
  const getBkuCalculatedCategories = () => {
    return bkuCategories.map(cat => {
      const items = cat.items.map(item => {
        if (item.isAutoSalary) {
          return {
            ...item,
            pengeluaran: grandTotalGaji
          };
        }
        return item;
      });
      const totalCategoryPengeluaran = items.reduce((sum, item) => sum + item.pengeluaran, 0);
      return {
        ...cat,
        items,
        totalCategoryPengeluaran
      };
    });
  };

  const bkuCalculated = getBkuCalculatedCategories();

  // Get envelope details for a teacher, fallback to payroll defaults if not customized
  const getEnvelopeForTeacher = (nip: string): EnvelopeData => {
    const teacherPayroll = salaryData.find(s => s.nip === nip);
    
    // Default rows are always built dynamically from current payroll to remain 100% in sync
    const defaultRows: EnvelopeRow[] = [
      { id: "hadir", label: "HADIR", hasRp: false, value: teacherPayroll ? `${teacherPayroll.hadir}` : "0", includeInTotal: false },
      { id: "hr", label: "HR", hasRp: true, value: teacherPayroll ? teacherPayroll.tarifKehadiran : 100000, includeInTotal: false },
      { id: "jum_hr", label: "JUM HR", hasRp: true, value: teacherPayroll ? teacherPayroll.gajiKehadiran : 0, includeInTotal: true },
      { id: "tunjangan", label: "TUNJANGAN", hasRp: true, value: teacherPayroll ? teacherPayroll.tunjangan : 0, includeInTotal: true }
    ];
    
    if (teacherPayroll && teacherPayroll.gajiLembur > 0) {
      defaultRows.push({ id: "lembur", label: "UANG LEMBUR", hasRp: true, value: teacherPayroll.gajiLembur, includeInTotal: true });
    }

    const savedEnvelope = allEnvelopes[nip];
    if (savedEnvelope) {
      // Return custom title, subtitle and only custom (appended) rows merged with updated defaults
      const customRows = savedEnvelope.rows.filter(r => r.id.startsWith("custom_"));
      return {
        title: savedEnvelope.title || `HONOR ${branding.schoolName || "SMK AL MUALLAM"}`,
        subtitle: savedEnvelope.subtitle || `BULAN ${monthsName[selectedMonth - 1]} ${selectedYear}`.toUpperCase(),
        rows: [...defaultRows, ...customRows]
      };
    }

    return {
      title: `HONOR ${branding.schoolName || "SMK AL MUALLAM"}`,
      subtitle: `BULAN ${monthsName[selectedMonth - 1]} ${selectedYear}`.toUpperCase(),
      rows: defaultRows
    };
  };

  const updateEnvelopeField = (nip: string, updater: (prev: EnvelopeData) => EnvelopeData) => {
    const current = getEnvelopeForTeacher(nip);
    const updated = updater(current);
    setAllEnvelopes(prev => ({
      ...prev,
      [nip]: updated
    }));
  };

  const calculateEnvelopeTotal = (envelope: EnvelopeData) => {
    return envelope.rows.reduce((sum, r) => {
      // Sum starting from JUM HR downwards (everything except 'hadir' and 'hr')
      if (r.id !== "hadir" && r.id !== "hr") {
        const val = typeof r.value === "number" ? r.value : parseInt(r.value) || 0;
        return sum + val;
      }
      return sum;
    }, 0);
  };

  const handleResetEnvelope = (nip: string) => {
    if (window.confirm("Apakah Anda yakin ingin menyetel ulang amplop gaji guru ini kembali sesuai perhitungan payroll?")) {
      const updated = { ...allEnvelopes };
      delete updated[nip];
      setAllEnvelopes(updated);
      setSuccessMsg("Amplop gaji guru berhasil disetel ulang ke default payroll.");
      setTimeout(() => setSuccessMsg(""), 3000);
    }
  };

  const printSingleEnvelope = (nip: string) => {
    const teacher = teachers.find(t => t.nip === nip);
    if (!teacher) return;
    const envelope = getEnvelopeForTeacher(nip);
    const total = calculateEnvelopeTotal(envelope);

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Gagal membuka jendela cetak. Pastikan pop-up blocker Anda dinonaktifkan.");
      return;
    }

    let rowsHtml = "";
    envelope.rows.forEach(r => {
      let valueDisplay = "";
      const isMonetary = r.id !== "hadir";
      if (isMonetary) {
        const numVal = typeof r.value === "number" ? r.value : parseInt(r.value) || 0;
        valueDisplay = `
          <div style="display: flex; justify-content: space-between; width: 100%; box-sizing: border-box; padding: 0 4px;">
            <span>Rp</span>
            <span style="font-family: monospace; font-size: 12.5pt;">${numVal.toLocaleString("id-ID")}</span>
          </div>
        `;
      } else {
        valueDisplay = `
          <div style="text-align: center; width: 100%; font-family: monospace; font-size: 12.5pt;">
            ${r.value}
          </div>
        `;
      }

      rowsHtml += `
        <tr>
          <td style="border: 1.5px solid #000; padding: 4px 7px; font-weight: bold; font-size: 11.5pt; text-transform: uppercase;">${r.label}</td>
          <td style="border: 1.5px solid #000; padding: 4px 4px; text-align: center; font-weight: bold; width: 8%; font-size: 11.5pt;">:</td>
          <td style="border: 1.5px solid #000; padding: 4px 7px; font-weight: bold; width: 50%; font-size: 11.5pt;">${valueDisplay}</td>
        </tr>
      `;
    });

    // Add TOTAL row
    rowsHtml += `
      <tr style="border-top: 2.5px double #000;">
        <td colspan="2" style="border: 1.5px solid #000; padding: 5px 8px; font-size: 12pt; font-weight: 900; text-align: center; text-transform: uppercase; letter-spacing: 1px;">TOTAL</td>
        <td style="border: 1.5px solid #000; padding: 5px 8px; font-weight: 900; font-size: 13pt;">
          <div style="display: flex; justify-content: space-between; width: 100%; box-sizing: border-box; padding: 0 4px;">
            <span>Rp</span>
            <span style="font-family: monospace;">${total.toLocaleString("id-ID")}</span>
          </div>
        </td>
      </tr>
    `;

    printWindow.document.write(`
      <html>
        <head>
          <title>Cetak Amplop Gaji - ${teacher.nama}</title>
          <style>
            @media print {
              body { margin: 0; padding: 0; background-color: #fff; }
              @page { size: 15cm 10cm; margin: 0; }
              .envelope-box {
                border: none !important;
                box-shadow: none !important;
                width: 15cm !important;
                min-height: 10cm !important;
                padding: 0.5cm 0.7cm !important;
              }
            }
            body {
              font-family: 'Courier New', Courier, monospace, serif;
              background-color: #e5e7eb;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              margin: 0;
              padding: 20px;
              box-sizing: border-box;
            }
            .envelope-box {
              width: 15cm;
              min-height: 10cm;
              border: 1.5px dashed #000;
              padding: 0.5cm 0.7cm;
              box-sizing: border-box;
              background-color: #fff;
              position: relative;
              display: flex;
              flex-direction: column;
              justify-content: flex-start;
            }
            .envelope-header {
              text-align: center;
              border-bottom: 2px solid #000;
              padding-bottom: 5px;
              margin-bottom: 6px;
            }
            .envelope-title {
              font-size: 14.5pt;
              font-weight: bold;
              text-transform: uppercase;
              margin: 0;
              font-family: 'Arial', sans-serif;
            }
            .envelope-subtitle {
              font-size: 11pt;
              font-weight: bold;
              text-transform: uppercase;
              margin: 3px 0 0 0;
              font-family: 'Arial', sans-serif;
              letter-spacing: 0.5px;
            }
            .teacher-name {
              text-align: center;
              font-size: 14pt;
              font-weight: bold;
              margin-top: 4px;
              margin-bottom: 8px;
              text-transform: uppercase;
              text-decoration: underline;
              font-family: 'Arial', sans-serif;
            }
            .envelope-table {
              width: 100%;
              border-collapse: collapse;
              font-size: 11.5pt;
              border: 1.5px solid #000;
              margin-top: 2px;
            }
          </style>
        </head>
        <body onload="window.print()">
          <div class="envelope-box">
            <div class="envelope-header">
              <h2 class="envelope-title">${envelope.title}</h2>
              <h3 class="envelope-subtitle">${envelope.subtitle}</h3>
            </div>
            <div class="teacher-name">${teacher.nama}</div>
            <table class="envelope-table">
              ${rowsHtml}
            </table>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const printAllEnvelopes = () => {
    if (teachers.length === 0) {
      alert("Tidak ada data guru untuk dicetak.");
      return;
    }

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Gagal membuka jendela cetak. Pastikan pop-up blocker Anda dinonaktifkan.");
      return;
    }

    let allEnvelopesHtml = "";

    teachers.forEach((teacher) => {
      const envelope = getEnvelopeForTeacher(teacher.nip);
      const total = calculateEnvelopeTotal(envelope);

      let rowsHtml = "";
      envelope.rows.forEach(r => {
        let valueDisplay = "";
        const isMonetary = r.id !== "hadir";
        if (isMonetary) {
          const numVal = typeof r.value === "number" ? r.value : parseInt(r.value) || 0;
          valueDisplay = `
            <div style="display: flex; justify-content: space-between; width: 100%; box-sizing: border-box; padding: 0 4px;">
              <span>Rp</span>
              <span style="font-family: monospace; font-size: 12.5pt;">${numVal.toLocaleString("id-ID")}</span>
            </div>
          `;
        } else {
          valueDisplay = `
            <div style="text-align: center; width: 100%; font-family: monospace; font-size: 12.5pt;">
              ${r.value}
            </div>
          `;
        }

        rowsHtml += `
          <tr>
            <td style="border: 1.5px solid #000; padding: 4px 7px; font-weight: bold; font-size: 11.5pt; text-transform: uppercase;">${r.label}</td>
            <td style="border: 1.5px solid #000; padding: 4px 4px; text-align: center; font-weight: bold; width: 8%; font-size: 11.5pt;">:</td>
            <td style="border: 1.5px solid #000; padding: 4px 7px; font-weight: bold; width: 50%; font-size: 11.5pt;">${valueDisplay}</td>
          </tr>
        `;
      });

      // Add TOTAL row
      rowsHtml += `
        <tr style="border-top: 2.5px double #000;">
          <td colspan="2" style="border: 1.5px solid #000; padding: 5px 8px; font-size: 12pt; font-weight: 900; text-align: center; text-transform: uppercase; letter-spacing: 1px;">TOTAL</td>
          <td style="border: 1.5px solid #000; padding: 5px 8px; font-weight: 900; font-size: 13pt;">
            <div style="display: flex; justify-content: space-between; width: 100%; box-sizing: border-box; padding: 0 4px;">
              <span>Rp</span>
              <span style="font-family: monospace;">${total.toLocaleString("id-ID")}</span>
            </div>
          </td>
        </tr>
      `;

      allEnvelopesHtml += `
        <div class="envelope-page">
          <div class="envelope-box">
            <div class="envelope-header">
              <h2 class="envelope-title">${envelope.title}</h2>
              <h3 class="envelope-subtitle">${envelope.subtitle}</h3>
            </div>
            <div class="teacher-name">${teacher.nama}</div>
            <table class="envelope-table">
              ${rowsHtml}
            </table>
          </div>
        </div>
      `;
    });

    printWindow.document.write(`
      <html>
        <head>
          <title>Cetak Semua Amplop Gaji (${teachers.length} Guru) - ${selectedMonth} ${selectedYear}</title>
          <style>
            @media print {
              body { margin: 0; padding: 0; background-color: #fff; display: block; }
              @page { size: 15cm 10cm; margin: 0; }
              .envelope-page {
                page-break-after: always;
                break-after: page;
                display: flex;
                justify-content: center;
                align-items: flex-start;
                width: 15cm;
                height: 10cm;
                margin: 0;
                padding: 0;
                box-sizing: border-box;
              }
              .envelope-page:last-child {
                page-break-after: auto;
                break-after: auto;
              }
              .envelope-box {
                border: none !important;
                box-shadow: none !important;
                width: 15cm !important;
                height: 10cm !important;
                min-height: 10cm !important;
                padding: 0.5cm 0.7cm !important;
                box-sizing: border-box !important;
              }
            }
            body {
              font-family: 'Courier New', Courier, monospace, serif;
              background-color: #e5e7eb;
              display: flex;
              flex-direction: column;
              align-items: center;
              gap: 25px;
              margin: 0;
              padding: 20px;
              box-sizing: border-box;
            }
            .envelope-page {
              display: flex;
              justify-content: center;
            }
            .envelope-box {
              width: 15cm;
              min-height: 10cm;
              border: 1.5px dashed #000;
              padding: 0.5cm 0.7cm;
              box-sizing: border-box;
              background-color: #fff;
              position: relative;
              display: flex;
              flex-direction: column;
              justify-content: flex-start;
              box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
            }
            .envelope-header {
              text-align: center;
              border-bottom: 2px solid #000;
              padding-bottom: 5px;
              margin-bottom: 6px;
            }
            .envelope-title {
              font-size: 14.5pt;
              font-weight: bold;
              text-transform: uppercase;
              margin: 0;
              font-family: 'Arial', sans-serif;
            }
            .envelope-subtitle {
              font-size: 11pt;
              font-weight: bold;
              text-transform: uppercase;
              margin: 3px 0 0 0;
              font-family: 'Arial', sans-serif;
              letter-spacing: 0.5px;
            }
            .teacher-name {
              text-align: center;
              font-size: 14pt;
              font-weight: bold;
              margin-top: 4px;
              margin-bottom: 8px;
              text-transform: uppercase;
              text-decoration: underline;
              font-family: 'Arial', sans-serif;
            }
            .envelope-table {
              width: 100%;
              border-collapse: collapse;
              font-size: 11.5pt;
              border: 1.5px solid #000;
              margin-top: 2px;
            }
          </style>
        </head>
        <body onload="window.print()">
          ${allEnvelopesHtml}
        </body>
      </html>
    `);
    printWindow.document.close();
  };
  
  // Calculate total receipts (Penerimaan)
  const totalBkuPenerimaan = bkuCalculated.reduce((sum, cat) => {
    return sum + cat.items.reduce((itemSum, item) => itemSum + item.penerimaan, 0);
  }, 0);

  // Calculate total expenditures (Pengeluaran)
  const totalBkuPengeluaran = bkuCalculated.reduce((sum, cat) => {
    return sum + cat.items.reduce((itemSum, item) => itemSum + item.pengeluaran, 0);
  }, 0);

  // Final Balance (Saldo)
  const finalBkuSaldo = totalBkuPenerimaan - totalBkuPengeluaran;

  const printBkuPDF = (customSnapshot?: any) => {
    let activeBku = bkuCalculated;
    let activeMonth = selectedMonth;
    let activeYear = selectedYear;
    let activeStartingBalance = startingBalance;
    let activePenerimaan = totalBkuPenerimaan;
    let activePengeluaran = totalBkuPengeluaran;
    let activeFinalSaldo = finalBkuSaldo;

    if (customSnapshot) {
      if (customSnapshot.selectedMonth) activeMonth = customSnapshot.selectedMonth;
      if (customSnapshot.selectedYear) activeYear = customSnapshot.selectedYear;
      if (typeof customSnapshot.startingBalance === 'number') activeStartingBalance = customSnapshot.startingBalance;
      if (typeof customSnapshot.totalBkuPenerimaan === 'number') activePenerimaan = customSnapshot.totalBkuPenerimaan;
      if (typeof customSnapshot.totalBkuPengeluaran === 'number') activePengeluaran = customSnapshot.totalBkuPengeluaran;
      if (typeof customSnapshot.finalBkuSaldo === 'number') activeFinalSaldo = customSnapshot.finalBkuSaldo;
      if (customSnapshot.bkuCategories) {
        const autoSalaryAmount = customSnapshot.grandTotalGaji || grandTotalGaji;
        activeBku = customSnapshot.bkuCategories.map((cat: any) => {
          const updatedItems = (cat.items || []).map((item: any) => {
            if (item.isAutoSalary) {
              return { ...item, pengeluaran: autoSalaryAmount };
            }
            return item;
          });
          const totalCategoryPengeluaran = updatedItems.reduce((acc: number, curr: any) => acc + (curr.pengeluaran || 0), 0);
          return { ...cat, items: updatedItems, totalCategoryPengeluaran };
        });
      }
    } else {
      const monthName = monthsName[selectedMonth - 1];
      saveGajiHistory({
        type: "bku",
        title: `Buku Kas Umum (BKU) - ${monthName} ${selectedYear}`,
        month: selectedMonth,
        year: selectedYear,
        monthName,
        totalNominal: totalBkuPengeluaran,
        metaInfo: `Pengeluaran: ${formatIDR(totalBkuPengeluaran)}, Saldo Akhir: ${formatIDR(finalBkuSaldo)}`,
        snapshot: {
          bkuCategories,
          startingBalance,
          totalBkuPenerimaan,
          totalBkuPengeluaran,
          finalBkuSaldo,
          selectedMonth,
          selectedYear,
          monthName
        }
      });
      setSuccessMsg(`✅ Laporan BKU berhasil dicetak dan dicatat ke Riwayat!`);
      setTimeout(() => setSuccessMsg(""), 4000);
    }

    const monthLabel = monthsName[activeMonth - 1];
    const titleStr = `BUKU KAS UMUM BULAN ${monthLabel.toUpperCase()} ${activeYear}`;
    
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Popup blocker aktif! Mohon izinkan popup untuk mencetak BKU.");
      return;
    }

    let rowsHtml = "";
    // Saldo Bulan Sebelumnya row
    rowsHtml += `
      <tr style="background-color: #f8fafc; font-weight: bold;">
        <td style="border: 1px solid #1e293b; padding: 7px; text-align: center;"></td>
        <td style="border: 1px solid #1e293b; padding: 7px; font-weight: bold; font-size: 13px;">Saldo Bulan SebelumNya</td>
        <td style="border: 1px solid #1e293b; padding: 7px; text-align: right;"></td>
        <td style="border: 1px solid #1e293b; padding: 7px; text-align: right;"></td>
        <td style="border: 1px solid #1e293b; padding: 7px; text-align: right;"></td>
        <td style="border: 1px solid #1e293b; padding: 7px; text-align: right; font-family: monospace; font-size: 13px; font-weight: bold;">${formatIDR(activeStartingBalance)}</td>
      </tr>
    `;

    activeBku.forEach((cat: any) => {
      // Category header
      rowsHtml += `
        <tr style="background-color: #dcfce7; font-weight: bold; page-break-inside: avoid;">
          <td style="border: 1px solid #1e293b; padding: 7px; text-align: center; font-size: 13px;">${cat.no}</td>
          <td style="border: 1px solid #1e293b; padding: 7px; font-size: 13px; text-transform: uppercase;">${cat.title}</td>
          <td style="border: 1px solid #1e293b; padding: 7px;"></td>
          <td style="border: 1px solid #1e293b; padding: 7px;"></td>
          <td style="border: 1px solid #1e293b; padding: 7px; text-align: right; font-family: monospace; font-size: 13px; font-weight: bold;">${formatIDR(cat.totalCategoryPengeluaran)}</td>
          <td style="border: 1px solid #1e293b; padding: 7px;"></td>
        </tr>
      `;

      // Items
      (cat.items || []).forEach((item: any, itemIdx: number) => {
        const abc = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z"];
        const bullet = abc[itemIdx] || "•";
        
        const isReceiptRow = item.penerimaan > 0;
        const printPenerimaan = isReceiptRow ? formatIDR(item.penerimaan) : "";
        const printPengeluaran = !isReceiptRow && item.pengeluaran > 0 ? formatIDR(item.pengeluaran) : "";

        rowsHtml += `
          <tr style="page-break-inside: avoid;">
            <td style="border: 1px solid #1e293b; padding: 6px; text-align: center; font-size: 12px;"></td>
            <td style="border: 1px solid #1e293b; padding: 6px; font-size: 12px; padding-left: 20px;">${bullet}. ${item.uraian}</td>
            <td style="border: 1px solid #1e293b; padding: 6px; text-align: right; font-family: monospace; font-size: 12px;">${printPenerimaan}</td>
            <td style="border: 1px solid #1e293b; padding: 6px; text-align: right; font-family: monospace; font-size: 12px;">${printPengeluaran}</td>
            <td style="border: 1px solid #1e293b; padding: 6px;"></td>
            <td style="border: 1px solid #1e293b; padding: 6px;"></td>
          </tr>
        `;
      });
    });

    // Total row
    rowsHtml += `
      <tr style="background-color: #fef08a; font-weight: bold; border-top: 2px solid #000; page-break-inside: avoid;">
        <td colspan="2" style="border: 1px solid #1e293b; padding: 9px; text-align: center; font-size: 13px; font-weight: 800;">JUMLAH</td>
        <td style="border: 1px solid #1e293b; padding: 9px; text-align: right; font-family: monospace; font-size: 13px; font-weight: bold;">${formatIDR(activePenerimaan)}</td>
        <td style="border: 1px solid #1e293b; padding: 9px; text-align: right; font-family: monospace; font-size: 13px; font-weight: bold;">${formatIDR(activePengeluaran)}</td>
        <td style="border: 1px solid #1e293b; padding: 9px; text-align: right; font-family: monospace; font-size: 13px; font-weight: bold;">${formatIDR(activePengeluaran)}</td>
        <td style="border: 1px solid #1e293b; padding: 9px; text-align: right; font-family: monospace; font-size: 13px; font-weight: bold;">${formatIDR(activeFinalSaldo)}</td>
      </tr>
    `;

    printWindow.document.write(`
      <html>
        <head>
          <title>${titleStr}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap');
            body { font-family: 'Inter', sans-serif; padding: 30px; color: #000; line-height: 1.4; background-color: #fff; }
            
            /* Kop Surat Resmi Styles */
            .kop-container {
              display: flex;
              align-items: center;
              justify-content: center;
              position: relative;
              margin-bottom: 5px;
            }
            .kop-logo {
              position: absolute;
              left: 10px;
              top: 50%;
              transform: translateY(-50%);
            }
            .kop-text {
              text-align: center;
              padding-left: 95px;
              padding-right: 95px;
            }
            .kop-yayasan {
              font-size: 14px;
              font-weight: bold;
              letter-spacing: 1px;
              text-transform: uppercase;
              margin: 0;
              color: #000;
            }
            .kop-sekolah {
              font-size: 20px;
              font-weight: 800;
              letter-spacing: 0.5px;
              text-transform: uppercase;
              margin: 3px 0;
              color: #000;
            }
            .kop-status {
              font-size: 11px;
              font-weight: bold;
              text-transform: uppercase;
              color: #000;
              margin-bottom: 3px;
              word-spacing: 1px;
            }
            .kop-alamat {
              font-size: 11.5px;
              font-style: italic;
              color: #000;
              margin: 0;
              line-height: 1.2;
            }
            .kop-kontak {
              font-size: 10.5px;
              color: #000;
              margin-top: 2px;
            }
            .kop-line {
              border-top: 3.5px solid #000;
              border-bottom: 1.2px solid #000;
              height: 2px;
              margin-top: 8px;
              margin-bottom: 22px;
            }

            /* Keterangan BKU Di Bawah Garis */
            .bku-keterangan {
              text-align: center;
              margin-bottom: 25px;
            }
            .bku-title {
              font-size: 15pt;
              font-weight: 800;
              margin: 0;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              color: #000;
            }
            .bku-subtitle {
              font-size: 12pt;
              font-weight: bold;
              color: #1e3a8a;
              margin-top: 4px;
              text-transform: uppercase;
            }

            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th { border: 1.5px solid #000; padding: 8px; font-weight: bold; font-size: 12.5px; text-transform: uppercase; background-color: #facc15; text-align: center; }
            td { border: 1px solid #000; padding: 6px; }
            .footer-sig { display: flex; justify-content: space-between; margin-top: 45px; page-break-inside: avoid; }
            .sig-box { text-align: center; width: 230px; font-size: 12.5px; }
            .sig-space { height: 60px; }
            .sig-name { font-weight: bold; text-decoration: underline; }
            @media print {
              body { padding: 0; }
              @page { size: portrait; margin: 1.2cm; }
            }
          </style>
        </head>
        <body onload="window.print()">
          
          <!-- Kop Surat Resmi -->
          <div class="kop-container">
            <div class="kop-logo">
              ${branding.logoUrl ? `
                <img src="${branding.logoUrl}" style="width: 75px; height: 75px; object-fit: contain;" alt="Logo" />
              ` : `
                <svg width="75" height="75" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M50 5L90 25V60C90 78.5 73.5 91.5 50 95C26.5 91.5 10 78.5 10 60V25L50 5Z" fill="#1e3a8a" stroke="#d97706" stroke-width="3"/>
                  <path d="M50 12L82 28V57C82 72.5 68.5 83.5 50 86.5C31.5 83.5 18 72.5 18 57V28L50 12Z" fill="#ffffff"/>
                  <path d="M32 48C32 43 41 40 50 43C59 40 68 43 68 48V70C68 65 59 62 50 65C41 62 32 65 32 70V48Z" fill="#d97706"/>
                  <path d="M50 43V65" stroke="#ffffff" stroke-width="2"/>
                  <polygon points="50,22 53,28 60,29 55,34 56,41 50,38 44,41 45,34 40,29 47,28" fill="#d97706"/>
                </svg>
              `}
            </div>
            <div class="kop-text">
              <div class="kop-yayasan">${branding.kopYayasan || "YAYASAN AL-MU'ALLAM INFOKOM"}</div>
              <div class="kop-sekolah">${branding.kopSekolah || branding.schoolName || "SMK AL-MU'ALLAM INFOKOM"}</div>
              <div class="kop-status">${branding.kopNpsn || "NPSN: 69991206 | STATUS AKREDITASI: B"}</div>
              <div class="kop-alamat">${branding.kopAlamat || "Jl. Raya Palengaan Laok, Palengaan, Sampang, Jawa Timur 69252"}</div>
              <div class="kop-kontak">${branding.kopKontak || "Email: smkalmuallam@gmail.com | Telp: 0812-3456-7890"}</div>
            </div>
          </div>
          <div class="kop-line"></div>

          <!-- Keterangan BKU di bawah garis -->
          <div class="bku-keterangan">
            <h2 class="bku-title">BUKU KAS UMUM (BKU)</h2>
            <div class="bku-subtitle">BULAN ${monthLabel.toUpperCase()} ${selectedYear}</div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 40px;">NO.</th>
                <th style="text-align: left;">URAIAN</th>
                <th style="width: 115px;">PENERIMAAN</th>
                <th style="width: 115px;">PENGELUARAN</th>
                <th style="width: 115px;">Jumlah</th>
                <th style="width: 125px;">SALDO</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div class="footer-sig">
            <div class="sig-box">
              <p>Mengetahui,</p>
              <p style="font-weight: bold; margin-top: -5px;">Kepala Sekolah</p>
              <div class="sig-space"></div>
              <p class="sig-name">${teachers.find(t => t.jabatan?.toLowerCase().includes("kepala sekolah"))?.nama || "M. NASIR, S.Kom"}</p>
              <p style="font-size: 11.5px; color: #475569; margin-top: -5px;">NIP. ${teachers.find(t => t.jabatan?.toLowerCase().includes("kepala sekolah"))?.nip || ".................................."}</p>
            </div>

            <div class="sig-box">
              <p>Mengetahui,</p>
              <p style="font-weight: bold; margin-top: -5px;">Ketua Komite Sekolah</p>
              <div class="sig-space"></div>
              <p class="sig-name">${ketuaKomiteNama}</p>
              <p style="font-size: 11.5px; color: #475569; margin-top: -5px;">Ketua Komite</p>
            </div>
            
            <div class="sig-box">
              <p>${suratKota}, ${suratTanggal}</p>
              <p style="font-weight: bold; margin-top: -5px;">Bendahara Sekolah</p>
              <div class="sig-space"></div>
              <p class="sig-name">${petitionerNama}</p>
              <p style="font-size: 11.5px; color: #475569; margin-top: -5px;">NIP. ${petitionerNoId}</p>
            </div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const printSuratPDF = (customSnapshot?: any) => {
    let activeNomor = suratNomor;
    let activePetitionerNama = petitionerNama;
    let activePetitionerJabatan = petitionerJabatan;
    let activePetitionerNoId = petitionerNoId;
    let activePetitionerAlamat = petitionerAlamat;
    let activePetitionerTempatTglLahir = petitionerTempatTglLahir;
    let activeKetuaKomite = ketuaKomiteNama;
    let activeKota = suratKota;
    let activeTanggal = suratTanggal;
    let activeAmount = totalBkuPengeluaran;

    if (customSnapshot) {
      if (customSnapshot.suratNomor) activeNomor = customSnapshot.suratNomor;
      if (customSnapshot.petitionerNama) activePetitionerNama = customSnapshot.petitionerNama;
      if (customSnapshot.petitionerJabatan) activePetitionerJabatan = customSnapshot.petitionerJabatan;
      if (customSnapshot.petitionerNoId) activePetitionerNoId = customSnapshot.petitionerNoId;
      if (customSnapshot.petitionerAlamat) activePetitionerAlamat = customSnapshot.petitionerAlamat;
      if (customSnapshot.petitionerTempatTglLahir) activePetitionerTempatTglLahir = customSnapshot.petitionerTempatTglLahir;
      if (customSnapshot.ketuaKomiteNama) activeKetuaKomite = customSnapshot.ketuaKomiteNama;
      if (customSnapshot.suratKota) activeKota = customSnapshot.suratKota;
      if (customSnapshot.suratTanggal) activeTanggal = customSnapshot.suratTanggal;
      if (typeof customSnapshot.totalBkuPengeluaran === 'number') activeAmount = customSnapshot.totalBkuPengeluaran;
    } else {
      const monthName = monthsName[selectedMonth - 1];
      saveGajiHistory({
        type: "surat",
        title: `Surat Permohonan Dana - No. ${suratNomor}`,
        month: selectedMonth,
        year: selectedYear,
        monthName,
        totalNominal: totalBkuPengeluaran,
        metaInfo: `No: ${suratNomor} (${suratTanggal})`,
        snapshot: {
          suratNomor,
          suratNoUrut,
          useRomanMonth,
          petitionerNama,
          petitionerTempatTglLahir,
          petitionerJabatan,
          petitionerAlamat,
          petitionerNoId,
          ketuaKomiteNama,
          suratKota,
          suratTanggal,
          totalBkuPengeluaran,
          selectedMonth,
          selectedYear,
          monthName
        }
      });
      setSuccessMsg(`✅ Surat Permohonan Dana dicetak & dicatat ke Riwayat!`);
      setTimeout(() => setSuccessMsg(""), 4000);
    }

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Popup blocker aktif! Mohon izinkan popup untuk mencetak Surat Permohonan.");
      return;
    }

    const titleStr = "SURAT PERMOHONAN PENCAIRAN DANA";
    const amountNumStr = formatIDR(activeAmount);
    const amountTextStr = formatTerbilang(activeAmount);

    printWindow.document.write(`
      <html>
        <head>
          <title>${titleStr}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Times+New+Roman&family=Inter:wght@400;600;700;800&display=swap');
            body {
              font-family: 'Times New Roman', Times, serif, sans-serif;
              padding: 40px 60px;
              color: #000;
              line-height: 1.6;
              font-size: 14pt;
              background-color: #fff;
            }
            
            /* Kop Surat Resmi Styles */
            .kop-container {
              display: flex;
              align-items: center;
              justify-content: center;
              position: relative;
              margin-bottom: 5px;
            }
            .kop-logo {
              position: absolute;
              left: 0;
              top: 50%;
              transform: translateY(-50%);
            }
            .kop-text {
              text-align: center;
              padding-left: 90px;
              padding-right: 90px;
            }
            .kop-yayasan {
              font-size: 14pt;
              font-weight: bold;
              letter-spacing: 1.5px;
              text-transform: uppercase;
              margin: 0;
              color: #000;
            }
            .kop-sekolah {
              font-size: 19pt;
              font-weight: bold;
              letter-spacing: 0.5px;
              text-transform: uppercase;
              margin: 4px 0;
              color: #000;
            }
            .kop-status {
              font-size: 11pt;
              font-weight: bold;
              text-transform: uppercase;
              color: #000;
              margin-bottom: 3px;
              word-spacing: 1px;
            }
            .kop-alamat {
              font-size: 11pt;
              font-style: italic;
              color: #000;
              margin: 0;
              line-height: 1.3;
            }
            .kop-kontak {
              font-size: 10pt;
              color: #000;
              margin-top: 2px;
            }
            .kop-line {
              border-top: 3.5px solid #000;
              border-bottom: 1.2px solid #000;
              height: 2px;
              margin-top: 8px;
              margin-bottom: 25px;
            }

            .title-section {
              text-align: center;
              margin-top: 15px;
              margin-bottom: 30px;
            }
            .title-section h1 {
              margin: 0;
              font-size: 17pt;
              text-decoration: underline;
              font-weight: bold;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            .title-section p {
              margin: 4px 0 0 0;
              font-size: 13pt;
              font-weight: bold;
            }
            .content-p {
              margin-top: 18px;
              text-align: justify;
              text-indent: 45px;
              font-size: 14pt;
            }
            .details-table {
              width: 90%;
              margin: 20px 0 20px 45px;
              border-collapse: collapse;
              font-size: 14pt;
            }
            .details-table td {
              padding: 6px 0;
              vertical-align: top;
            }
            .details-table td.label {
              width: 180px;
            }
            .details-table td.colon {
              width: 20px;
              text-align: center;
            }
            .signature-container {
              margin-top: 60px;
              width: 100%;
              display: flex;
              flex-direction: column;
              gap: 30px;
              page-break-inside: avoid;
            }
            .sig-row-top {
              display: flex;
              justify-content: space-between;
              width: 100%;
            }
            .sig-row-bottom {
              display: flex;
              justify-content: center;
              width: 100%;
              margin-top: 20px;
            }
            .sig-box {
              width: 280px;
              text-align: center;
              font-size: 13pt;
            }
            .sig-space {
              height: 80px;
            }
            .sig-name {
              font-weight: bold;
              text-decoration: underline;
            }
            @media print {
              body { padding: 0; }
              @page { size: portrait; margin: 2cm 1.5cm; }
            }
          </style>
        </head>
        <body onload="window.print()">
          <!-- Kop Surat Resmi -->
          <div class="kop-container">
            <div class="kop-logo">
              ${branding.logoUrl ? `
                <img src="${branding.logoUrl}" style="width: 75px; height: 75px; object-fit: contain;" alt="Logo" />
              ` : `
                <svg width="75" height="75" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M50 5L90 25V60C90 78.5 73.5 91.5 50 95C26.5 91.5 10 78.5 10 60V25L50 5Z" fill="#1e3a8a" stroke="#d97706" stroke-width="3"/>
                  <path d="M50 12L82 28V57C82 72.5 68.5 83.5 50 86.5C31.5 83.5 18 72.5 18 57V28L50 12Z" fill="#ffffff"/>
                  <path d="M32 48C32 43 41 40 50 43C59 40 68 43 68 48V70C68 65 59 62 50 65C41 62 32 65 32 70V48Z" fill="#d97706"/>
                  <path d="M50 43V65" stroke="#ffffff" stroke-width="2"/>
                  <polygon points="50,22 53,28 60,29 55,34 56,41 50,38 44,41 45,34 40,29 47,28" fill="#d97706"/>
                </svg>
              `}
            </div>
            <div class="kop-text">
              <div class="kop-yayasan">${branding.kopYayasan || "YAYASAN AL-MU'ALLAM INFOKOM"}</div>
              <div class="kop-sekolah">${branding.kopSekolah || branding.schoolName || "SMK AL-MU'ALLAM INFOKOM"}</div>
              <div class="kop-status">${branding.kopNpsn || "NPSN: 69991206 | STATUS AKREDITASI: B"}</div>
              <div class="kop-alamat">${branding.kopAlamat || "Jl. Raya Palengaan Laok, Palengaan, Sampang, Jawa Timur 69252"}</div>
              <div class="kop-kontak">${branding.kopKontak || "Email: smkalmuallam@gmail.com | Telp: 0812-3456-7890"}</div>
            </div>
          </div>
          <div class="kop-line"></div>

          <div class="title-section">
            <h1>SURAT PERMOHONAN PENCAIRAN DANA</h1>
            <p>Nomor : ${activeNomor}</p>
          </div>

          <p style="font-size: 14pt;">Yang Bertanda Tangan di bawah ini :</p>
          
          <table class="details-table">
            <tr>
              <td class="label">Nama</td>
              <td class="colon">:</td>
              <td style="font-weight: bold;">${activePetitionerNama}</td>
            </tr>
            <tr>
              <td class="label">Tempat/Tgl Lahir</td>
              <td class="colon">:</td>
              <td>${activePetitionerTempatTglLahir}</td>
            </tr>
            <tr>
              <td class="label">Jabatan</td>
              <td class="colon">:</td>
              <td>${activePetitionerJabatan}</td>
            </tr>
            <tr>
              <td class="label">Alamat</td>
              <td class="colon">:</td>
              <td>${activePetitionerAlamat}</td>
            </tr>
            <tr>
              <td class="label">No NIM</td>
              <td class="colon">:</td>
              <td>${activePetitionerNoId}</td>
            </tr>
          </table>

          <p class="content-p">
            Dengan ini Memohon Kepada Ketua Yayasan Agar Dapat memberikan / Mencairkan Sisa Dana Bantuan Operasional Sekolah (BOS) atau Dana Yayasan Sebanyak <strong>${amountNumStr}</strong> (<strong>${amountTextStr}</strong>) Sebagai Mana Terlampir.
          </p>

          <p class="content-p">
            Demikian Surat Permohonan ini Kami Buat With Sebenarnya Dan Untuk dipergunakan sebagaimana Mestinya.
          </p>

          <div class="signature-container">
            <div class="sig-row-top">
              <div class="sig-box">
                <p>Mengetahui,</p>
                <p style="font-weight: bold; margin-top: -10px;">Kepala Sekolah</p>
                <div class="sig-space"></div>
                <p class="sig-name">${teachers.find(t => t.jabatan?.toLowerCase().includes("kepala sekolah"))?.nama || "M. NASIR, S.Kom"}</p>
                <p style="font-size: 12pt; color: #334155; margin-top: -5px;">NIP. ${teachers.find(t => t.jabatan?.toLowerCase().includes("kepala sekolah"))?.nip || ".................................."}</p>
              </div>
              
              <div class="sig-box">
                <p>${activeKota}, ${activeTanggal}</p>
                <p style="font-weight: bold; margin-top: -10px;">Bendahara Sekolah</p>
                <div class="sig-space"></div>
                <p class="sig-name">${activePetitionerNama}</p>
                <p style="font-size: 12pt; color: #334155; margin-top: -5px;">NIP. ${activePetitionerNoId}</p>
              </div>
            </div>

            <div class="sig-row-bottom">
              <div class="sig-box">
                <p>Mengetahui,</p>
                <p style="font-weight: bold; margin-top: -10px;">Ketua Komite SMK Al Muallam</p>
                <div class="sig-space"></div>
                <p class="sig-name">${activeKetuaKomite}</p>
                <p style="font-size: 12pt; color: #334155; margin-top: -5px;">Ketua Komite</p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // 1. Export Excel using XLSX
  const exportToExcel = () => {
    const monthLabel = monthsName[selectedMonth - 1];
    
    // Prepare elegant structure for spreadsheet
    const excelRows = salaryData.map((s, index) => {
      return {
        "No": index + 1,
        "NIP": s.nip,
        "Nama Guru": s.nama,
        "Mata Pelajaran": s.mataPelajaran,
        "Hadir (Hari)": s.hadir,
        "Tarif Kehadiran (Rp)": s.tarifKehadiran,
        "Jumlah Gaji Kehadiran (Rp)": s.gajiKehadiran,
        "Lembur (Unit/Jam)": s.jumlahLembur,
        "Tarif Lembur (Rp)": s.tarifLembur,
        "Jumlah Uang Lembur (Rp)": s.gajiLembur,
        "Tunjangan (Rp)": s.tunjangan,
        "Total Diterima (Rp)": s.totalDiterima,
        "Tanda Tangan": `${index + 1}. ___________________`
      };
    });

    // Create worksheet and append totals
    const ws = XLSX.utils.json_to_sheet(excelRows);
    
    // Set headers design
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Gaji Guru");

    // Column widths adjustment
    ws["!cols"] = [
      { wch: 5 },   // No
      { wch: 15 },  // NIP
      { wch: 28 },  // Nama Guru
      { wch: 25 },  // Mapel
      { wch: 12 },  // Hadir
      { wch: 15 },  // Tarif Hadir
      { wch: 20 },  // Gaji Hadir
      { wch: 15 },  // Lembur Unit
      { wch: 15 },  // Tarif Lembur
      { wch: 20 },  // Gaji Lembur
      { wch: 15 },  // Tunjangan
      { wch: 22 },  // Total Diterima
      { wch: 25 }   // Tanda Tangan
    ];

    const fileName = `Daftar_Gaji_Guru_${monthLabel}_${selectedYear}.xlsx`;
    XLSX.writeFile(wb, fileName);
    
    setSuccessMsg("Laporan Gaji Guru berhasil diunduh dalam format Excel!");
    setTimeout(() => setSuccessMsg(""), 4000);
  };

  // 2. Trigger Custom PDF / Print
  const printPDF = (customSnapshot?: any) => {
    let activeSalaryData = salaryData;
    let activeMonth = selectedMonth;
    let activeYear = selectedYear;
    let activeGrandTotal = grandTotalGaji;

    if (customSnapshot) {
      if (customSnapshot.salaryData) activeSalaryData = customSnapshot.salaryData;
      if (customSnapshot.selectedMonth) activeMonth = customSnapshot.selectedMonth;
      if (customSnapshot.selectedYear) activeYear = customSnapshot.selectedYear;
      if (typeof customSnapshot.grandTotalGaji === 'number') activeGrandTotal = customSnapshot.grandTotalGaji;
    } else {
      const monthName = monthsName[selectedMonth - 1];
      saveGajiHistory({
        type: "payroll",
        title: `Rincian Payroll Guru - ${monthName} ${selectedYear}`,
        month: selectedMonth,
        year: selectedYear,
        monthName,
        totalNominal: grandTotalGaji,
        metaInfo: `${teachers.length} Guru`,
        snapshot: {
          salaryData,
          teachers,
          grandTotalGaji,
          selectedMonth,
          selectedYear,
          monthName,
          branding,
          petitionerNama,
          petitionerNoId
        }
      });
      setSuccessMsg(`✅ Laporan Payroll dicetak & dicatat ke Riwayat!`);
      setTimeout(() => setSuccessMsg(""), 4000);
    }

    const monthLabel = monthsName[activeMonth - 1];
    
    // Find Kepala Sekolah and Bendahara dynamically from teachers list
    const kepsek = teachers.find(t => 
      t.jabatan && (
        t.jabatan.toLowerCase().includes("kepala sekolah") || 
        t.jabatan.toLowerCase().includes("kepsek") ||
        t.jabatan.toLowerCase().includes("kepala")
      )
    );
    const kepsekNama = kepsek ? kepsek.nama : (teachers.find(t => t.nip === "19780415")?.nama || "Pak Ahmad, S.Pd.");
    const kepsekNip = kepsek ? `NIP. ${kepsek.nip || '-'}` : "NIP. 19780415";

    const bendahara = teachers.find(t => 
      t.jabatan && (
        t.jabatan.toLowerCase().includes("bendahara") || 
        t.jabatan.toLowerCase().includes("keuangan") ||
        t.jabatan.toLowerCase().includes("kasir")
      )
    );
    const bendaharaNama = petitionerNama || (bendahara ? bendahara.nama : (teachers.find(t => t.nip === "19891102")?.nama || "Bu Indah, M.Pd."));
    const bendaharaNip = petitionerNoId ? `NIP. ${petitionerNoId}` : (bendahara?.nip ? `NIP. ${bendahara.nip}` : "NIP. 19891102");

    // Build an elegant printable HTML window
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Popup blocker aktif! Mohon izinkan popup untuk mencetak laporan PDF.");
      return;
    }

    const titleStr = `REKAPITULASI GAJI DAN TRANSPORTASI GURU`;
    const subTitleStr = `Periode Bulan: ${monthLabel} ${activeYear}`;

    // Table rows
    let tableRowsHtml = "";
    activeSalaryData.forEach((s, idx) => {
      const sigNumber = idx + 1;
      const isOdd = sigNumber % 2 !== 0;
      const sigColumnContent = isOdd 
        ? `<div style="text-align: left; padding-left: 5px; font-size: 12.5px;">${sigNumber}. ..........................</div>`
        : `<div style="text-align: right; padding-right: 25px; font-size: 12.5px;">${sigNumber}. ..........................</div>`;

      tableRowsHtml += `
        <tr style="page-break-inside: avoid;">
          <td style="border: 1px solid #1e293b; padding: 8px 5px; text-align: center; font-size: 12.5px;">${sigNumber}</td>
          <td style="border: 1px solid #1e293b; padding: 8px 6px; text-align: left; font-size: 12.5px;">
            <div style="font-weight: bold; color: #0f172a;">${s.nama}</div>
            <div style="font-size: 11px; color: #475569; font-family: monospace; margin-top: 2px;">NIP: ${s.nip}</div>
          </td>
          <td style="border: 1px solid #1e293b; padding: 8px 5px; text-align: center; font-size: 12.5px;">${s.hadir}</td>
          <td style="border: 1px solid #1e293b; padding: 8px 5px; text-align: right; font-size: 12.5px; font-family: monospace;">${formatIDR(s.tarifKehadiran)}</td>
          <td style="border: 1px solid #1e293b; padding: 8px 5px; text-align: right; font-size: 12.5px; font-family: monospace; font-weight: bold; background-color: #f8fafc;">${formatIDR(s.gajiKehadiran)}</td>
          <td style="border: 1px solid #1e293b; padding: 8px 5px; text-align: center; font-size: 12.5px;">${s.jumlahLembur}</td>
          <td style="border: 1px solid #1e293b; padding: 8px 5px; text-align: right; font-size: 12.5px; font-family: monospace;">${formatIDR(s.tarifLembur)}</td>
          <td style="border: 1px solid #1e293b; padding: 8px 5px; text-align: right; font-size: 12.5px; font-family: monospace; font-weight: bold; background-color: #f8fafc;">${formatIDR(s.gajiLembur)}</td>
          <td style="border: 1px solid #1e293b; padding: 8px 5px; text-align: right; font-size: 12.5px; font-family: monospace;">${formatIDR(s.tunjangan)}</td>
          <td style="border: 1px solid #1e293b; padding: 8px 6px; text-align: right; font-weight: 800; font-size: 13px; font-family: monospace; background-color: #f1f5f9; color: #1e3a8a;">${formatIDR(s.totalDiterima)}</td>
          <td style="border: 1px solid #1e293b; padding: 8px 4px; text-align: left; width: 140px; vertical-align: middle;">
            ${sigColumnContent}
          </td>
        </tr>
      `;
    });

    const headerLogoHtml = branding.logoUrl 
      ? `<img src="${branding.logoUrl}" style="height: 75px; width: 75px; object-fit: contain; margin-right: 15px;" />`
      : "";

    printWindow.document.write(`
      <html>
        <head>
          <title>Slip_Gaji_Guru_${monthLabel}_${selectedYear}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap');
            body {
              font-family: 'Inter', sans-serif;
              color: #1e293b;
              margin: 0;
              padding: 20px;
              background-color: #fff;
            }
            .kop-surat {
              display: flex;
              align-items: center;
              justify-content: center;
              border-bottom: 3.5px double #000;
              padding-bottom: 12px;
              margin-bottom: 20px;
            }
            .kop-text {
              text-align: center;
            }
            .kop-yayasan {
              font-size: 14px;
              font-weight: 700;
              letter-spacing: 1px;
              margin: 0;
              text-transform: uppercase;
            }
            .kop-sekolah {
              font-size: 21px;
              font-weight: 800;
              margin: 3px 0;
              letter-spacing: 0.5px;
              text-transform: uppercase;
              color: #000;
            }
            .kop-npsn {
              font-size: 11.5px;
              font-weight: 600;
              margin: 2px 0;
              color: #334155;
            }
            .kop-alamat {
              font-size: 11.5px;
              font-weight: 400;
              margin: 2px 0;
              color: #475569;
            }
            .title-section {
              text-align: center;
              margin-bottom: 22px;
            }
            .title-section h2 {
              margin: 0;
              font-size: 18px;
              font-weight: 800;
              letter-spacing: 0.5px;
              color: #000;
            }
            .title-section p {
              margin: 5px 0 0 0;
              font-size: 13.5px;
              font-weight: 600;
              color: #475569;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 25px;
            }
            th {
              border: 1px solid #1e293b;
              background-color: #f1f5f9;
              color: #0f172a;
              font-weight: 700;
              font-size: 11.5px;
              text-transform: uppercase;
              padding: 10px 5px;
            }
            .footer-sig {
              margin-top: 35px;
              display: flex;
              justify-content: space-between;
              font-size: 12.5px;
            }
            .sig-box {
              width: 200px;
              text-align: center;
            }
            .sig-space {
              height: 65px;
            }
            .sig-name {
              font-weight: 700;
              text-decoration: underline;
            }
            @media print {
              body {
                padding: 0;
              }
              @page {
                size: A4 landscape;
                margin: 1.5cm;
              }
            }
          </style>
        </head>
        <body onload="window.print()">
          
          <!-- KOP SURAT RESMI -->
          <div class="kop-surat">
            ${headerLogoHtml}
            <div class="kop-text">
              <h4 class="kop-yayasan">${branding.kopYayasan || "YAYASAN PENDIDIKAN NASIONAL"}</h4>
              <h2 class="kop-sekolah">${branding.kopSekolah || branding.schoolName || "SMK AL-MU'ALLAM INFOKOM"}</h2>
              <p class="kop-npsn">${branding.kopNpsn || "NPSN: 69979314 - Terakreditasi B"}</p>
              <p class="kop-alamat">${branding.kopAlamat || "Jl. Raya Sampang, Sampang"}</p>
              <p style="font-size: 11px; margin: 2px 0 0 0; color: #64748b;">${branding.kopKontak || "Telp: (021) 123456 - Email: info@sekolah.sch.id"}</p>
            </div>
          </div>

          <!-- JUDUL LAPORAN -->
          <div class="title-section">
            <h2>${titleStr}</h2>
            <p>${subTitleStr}</p>
          </div>

          <!-- TABEL GAJI UTAMA -->
          <table>
            <thead>
              <tr>
                <th rowspan="2" style="width: 30px;">No</th>
                <th rowspan="2" style="text-align: left;">Nama & NIP Guru</th>
                <th colspan="3" style="background-color: #ecfdf5; color: #065f46;">Kehadiran (Hadir)</th>
                <th colspan="3" style="background-color: #eff6ff; color: #1e40af;">Uang Lembur (Overtime)</th>
                <th rowspan="2" style="width: 90px;">Tunjangan<br/>Lainnya</th>
                <th rowspan="2" style="width: 110px; background-color: #e2e8f0;">Total Gaji<br/>Diterima</th>
                <th rowspan="2" style="width: 150px;">Tanda Tangan Penerima</th>
              </tr>
              <tr>
                <th style="width: 45px; background-color: #f0fdf4; color: #166534;">Hari</th>
                <th style="width: 80px; background-color: #f0fdf4; color: #166534;">Nominal</th>
                <th style="width: 95px; background-color: #f0fdf4; color: #166534;">Jumlah</th>
                <th style="width: 45px; background-color: #f0f9ff; color: #075985;">Jumlah</th>
                <th style="width: 80px; background-color: #f0f9ff; color: #075985;">Nominal</th>
                <th style="width: 95px; background-color: #f0f9ff; color: #075985;">Jumlah Gaji</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
              <!-- TOTAL BARIS -->
              <tr style="background-color: #f1f5f9; font-weight: 800; border-top: 2px solid #000;">
                <td colspan="2" style="border: 1px solid #1e293b; padding: 10px; text-align: center; font-size: 12.5px;">GRAND TOTAL PEMBAYARAN</td>
                <td style="border: 1px solid #1e293b; padding: 10px; text-align: center; font-size: 12.5px;">${activeSalaryData.reduce((acc, curr) => acc + curr.hadir, 0)}</td>
                <td style="border: 1px solid #1e293b; padding: 10px; text-align: right; font-size: 12.5px; background-color: #f8fafc;">-</td>
                <td style="border: 1px solid #1e293b; padding: 10px; text-align: right; font-size: 12.5px; font-family: monospace; background-color: #f8fafc;">${formatIDR(activeSalaryData.reduce((acc, curr) => acc + curr.gajiKehadiran, 0))}</td>
                <td style="border: 1px solid #1e293b; padding: 10px; text-align: center; font-size: 12.5px;">${activeSalaryData.reduce((acc, curr) => acc + curr.jumlahLembur, 0)}</td>
                <td style="border: 1px solid #1e293b; padding: 10px; text-align: right; font-size: 12.5px;">-</td>
                <td style="border: 1px solid #1e293b; padding: 10px; text-align: right; font-size: 12.5px; font-family: monospace; background-color: #f8fafc;">${formatIDR(activeSalaryData.reduce((acc, curr) => acc + curr.gajiLembur, 0))}</td>
                <td style="border: 1px solid #1e293b; padding: 10px; text-align: right; font-size: 12.5px; font-family: monospace;">${formatIDR(activeSalaryData.reduce((acc, curr) => acc + curr.tunjangan, 0))}</td>
                <td style="border: 1px solid #1e293b; padding: 10px; text-align: right; font-size: 13.5px; font-family: monospace; background-color: #e2e8f0; color: #1e3a8a;">${formatIDR(activeGrandTotal)}</td>
                <td style="border: 1px solid #1e293b; padding: 10px; background-color: #fff;"></td>
              </tr>
            </tbody>
          </table>

          <!-- TANDA TANGAN DOKUMEN -->
          <div class="footer-sig">
            <div class="sig-box">
              <p>Mengetahui,</p>
              <p style="font-weight: bold; margin-top: -5px;">Kepala Sekolah</p>
              <div class="sig-space"></div>
              <p class="sig-name">${kepsekNama}</p>
              <p style="font-size: 11px; color: #64748b; margin-top: -8px;">${kepsekNip}</p>
            </div>
            
            <div class="sig-box">
              <p>${(branding as any)?.kotaSurat || "Sampang"}, ${new Date().getDate()} ${monthLabel} ${selectedYear}</p>
              <p style="font-weight: bold; margin-top: -5px;">Bendahara Sekolah</p>
              <div class="sig-space"></div>
              <p class="sig-name">${bendaharaNama}</p>
              <p style="font-size: 11px; color: #64748b; margin-top: -8px;">${bendaharaNip}</p>
            </div>
          </div>

        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6">
      
      {/* Upper header summary panel */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-gray-100">
        <div>
          <h3 className="text-xl sm:text-2xl font-display font-black text-gray-800 flex items-center space-x-2">
            <Briefcase className="h-6 w-6 text-blue-600 shrink-0" />
            <span>💵 Laporan & Penggajian Guru</span>
          </h3>
          <p className="text-sm text-gray-500 mt-1 font-normal">
            Perhitungan gaji bulanan guru berdasarkan rekap presensi (Hadir) dan manual Lembur. Guru yang tidak hadir otomatis tidak mendapat honor kehadiran.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          {/* Month/Year Filters */}
          <div className="flex items-center gap-1.5 bg-gray-100/80 p-1.5 rounded-xl border border-gray-200 shadow-2xs">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
              className="border border-gray-200/50 p-1.5 text-sm rounded-lg bg-white font-bold text-gray-700 outline-none focus:ring-1 focus:ring-blue-400"
            >
              {monthsName.map((name, i) => (
                <option key={i + 1} value={i + 1}>{name}</option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              className="border border-gray-200/50 p-1.5 text-sm rounded-lg bg-white font-bold text-gray-700 outline-none focus:ring-1 focus:ring-blue-400"
            >
              {[2024, 2025, 2026, 2027, 2028].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          {/* Master Reset Button */}
          <button
            onClick={handleResetDefaults}
            title="Setel Ulang Semua Tarif Guru"
            className="p-2.5 bg-gray-100 hover:bg-gray-200 text-gray-500 rounded-xl transition cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Success alert message banner */}
      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-2 text-sm shadow-sm font-bold">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Stats Widgets Bento Layout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-4 rounded-2xl text-white shadow-md shadow-blue-100 relative overflow-hidden flex flex-col justify-between min-h-[124px]">
          <div className="absolute top-[-10px] right-[-10px] bg-white/10 w-24 h-24 rounded-full blur-xl pointer-events-none"></div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-100">Grand Total Penggajian</p>
            <h4 className="text-2xl sm:text-3xl font-black font-mono tracking-tight mt-1">{formatIDR(grandTotalGaji)}</h4>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-blue-100 mt-2">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>Alokasi Keuangan Periode Bulan {monthsName[selectedMonth - 1]}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Total Guru Aktif</p>
              <h4 className="text-2xl sm:text-3xl font-black text-gray-800 mt-1">{teachers.length} <span className="text-sm font-semibold text-gray-500">Guru</span></h4>
            </div>
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
              <Briefcase className="h-5 w-5" />
            </div>
          </div>
          <p className="text-xs text-gray-500 font-medium mt-2">Guru yang tercatat dalam data kepegawaian aktif</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs flex flex-col justify-between min-h-[124px] col-span-1 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Presensi Mengajar Terpenuhi</p>
              <h4 className="text-2xl sm:text-3xl font-black text-emerald-600 mt-1">
                {salaryData.reduce((acc, curr) => acc + curr.hadir, 0)} <span className="text-sm font-semibold text-gray-500">Hari</span>
              </h4>
            </div>
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <p className="text-xs text-gray-500 font-medium mt-2">Total seluruh akumulasi kehadiran guru bulan ini</p>
        </div>
      </div>

      {/* Sub-tab Navigation */}
      <div className="flex flex-wrap border-b border-gray-200">
        <button
          onClick={() => setActiveSubTab("payroll")}
          className={`flex items-center gap-2 py-3 px-4 font-bold text-sm sm:text-base border-b-2 transition-all cursor-pointer ${
            activeSubTab === "payroll"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <DollarSign className="h-4 w-4" />
          <span>Payroll Guru</span>
        </button>
        <button
          onClick={() => setActiveSubTab("bku")}
          className={`flex items-center gap-2 py-3 px-4 font-bold text-sm sm:text-base border-b-2 transition-all cursor-pointer ${
            activeSubTab === "bku"
              ? "border-amber-500 text-amber-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Buku Kas Umum (BKU)</span>
        </button>
        <button
          onClick={() => setActiveSubTab("surat")}
          className={`flex items-center gap-2 py-3 px-4 font-bold text-sm sm:text-base border-b-2 transition-all cursor-pointer ${
            activeSubTab === "surat"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <Printer className="h-4 w-4" />
          <span>Surat Permohonan Dana</span>
        </button>
        <button
          onClick={() => setActiveSubTab("amplop")}
          className={`flex items-center gap-2 py-3 px-4 font-bold text-sm sm:text-base border-b-2 transition-all cursor-pointer ${
            activeSubTab === "amplop"
              ? "border-emerald-600 text-emerald-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <Mail className="h-4 w-4" />
          <span>✉️ Cetak Amplop Gaji</span>
        </button>
        <button
          onClick={() => setActiveSubTab("riwayat")}
          className={`flex items-center gap-2 py-3 px-4 font-bold text-sm sm:text-base border-b-2 transition-all cursor-pointer ${
            activeSubTab === "riwayat"
              ? "border-purple-600 text-purple-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <History className="h-4 w-4" />
          <span>📜 Riwayat Dokumen Gaji</span>
          {gajiHistory.length > 0 && (
            <span className="bg-purple-100 text-purple-700 text-xs font-black px-2 py-0.5 rounded-full">
              {gajiHistory.length}
            </span>
          )}
        </button>
      </div>

      {/* Main interactive grid editor and output table */}
      {activeSubTab === "payroll" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden space-y-4">
        
        {/* Table header with print and export actions */}
        <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h4 className="text-base sm:text-lg font-bold text-gray-800 flex items-center gap-1.5">
              <span>📋 Rincian Payroll Guru - {monthsName[selectedMonth - 1]} {selectedYear}</span>
            </h4>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              Silakan ketik atau sesuaikan nominal tarif secara manual langsung pada kolom tabel di bawah ini.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleSavePayrollToHistory}
              className="flex-1 sm:flex-none bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shadow-indigo-200 active:scale-95"
              title={`Simpan Data Payroll Bulan ${monthsName[selectedMonth - 1]} ${selectedYear} ke Riwayat Dokumen`}
            >
              <Save className="h-4 w-4" />
              <span>Simpan ke Riwayat</span>
            </button>

            <button
              onClick={exportToExcel}
              disabled={teachers.length === 0}
              className="flex-1 sm:flex-none bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/50 font-bold px-4 py-2.5 rounded-xl text-sm transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Unduh Excel</span>
            </button>
            
            <button
              onClick={printPDF}
              disabled={teachers.length === 0}
              className="flex-1 sm:flex-none bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/50 font-bold px-4 py-2.5 rounded-xl text-sm transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        {teachers.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <AlertCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-base font-medium">Belum ada data guru terdaftar.</p>
            <p className="text-sm text-gray-400 mt-1">Harap tambahkan guru terlebih dahulu melalui tab "Kelola Guru".</p>
          </div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gray-50/75 border-b border-gray-150 text-gray-700 font-bold">
                  <th className="p-3 text-center w-12 border-r border-gray-100">No</th>
                  <th className="p-3 min-w-[180px] border-r border-gray-100">Identitas Guru</th>
                  
                  {/* Hadir Column Segment */}
                  <th className="p-2.5 text-center bg-emerald-50/40 text-emerald-800 font-extrabold border-r border-emerald-100" style={{ width: "260px" }}>
                    🟢 Kehadiran (Hadir)
                  </th>
                  
                  {/* Lembur Column Segment */}
                  <th className="p-2.5 text-center bg-indigo-50/40 text-indigo-800 font-extrabold border-r border-indigo-100" style={{ width: "260px" }}>
                    🔵 Uang Lembur
                  </th>
                  
                  {/* Flat Tunjangan Segment */}
                  <th className="p-3 text-center bg-slate-50 text-slate-800 font-extrabold border-r border-gray-100" style={{ width: "160px" }}>
                    💰 Tunjangan Lain
                  </th>
                  
                  {/* Grand Total Received Column */}
                  <th className="p-3 text-right bg-blue-50/50 text-blue-900 font-black border-r border-blue-100" style={{ width: "165px" }}>
                    💵 Total Diterima
                  </th>

                  <th className="p-3 text-center min-w-[160px]">Tanda Tangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {salaryData.map((s, index) => {
                  const currentSettings = salarySettings[s.nip] || {
                    tarifKehadiran: 100000,
                    jumlahLembur: 0,
                    tarifLembur: 25000,
                    tunjangan: 150000
                  };

                  return (
                    <tr key={s.nip} className="hover:bg-slate-50/40 transition align-middle">
                      {/* Number */}
                      <td className="p-3 text-center text-gray-600 font-mono font-bold border-r border-gray-100 text-sm">
                        {index + 1}
                      </td>

                      {/* Teacher Profile */}
                      <td className="p-3 border-r border-gray-100">
                        <div className="font-bold text-gray-900 text-sm sm:text-base">{s.nama}</div>
                        <div className="text-xs text-gray-500 font-mono mt-0.5">NIP: {s.nip}</div>
                        <div className="text-xs sm:text-sm font-semibold text-indigo-600 mt-0.5">{s.mataPelajaran}</div>
                      </td>

                      {/* Hadir calculations */}
                      <td className="p-2.5 bg-emerald-50/15 border-r border-emerald-50">
                        <div className="flex flex-col gap-1.5">
                          {/* Day count */}
                          <div className="flex items-center justify-between text-xs sm:text-sm px-1">
                            <span className="text-gray-500 font-medium">Hari Hadir:</span>
                            <span className="font-bold text-emerald-700 bg-emerald-100/60 px-2 py-0.5 rounded-md">{s.hadir} hari</span>
                          </div>
                          
                          {/* Rate input */}
                          <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 shadow-2xs focus-within:ring-1 focus-within:ring-emerald-500">
                            <span className="text-xs text-gray-500 font-bold">Rp</span>
                            <BkuNumberInput
                              value={currentSettings.tarifKehadiran}
                              onChange={(val) => handleRateChange(s.nip, "tarifKehadiran", val)}
                              className="w-full bg-transparent border-none text-sm sm:text-base font-bold text-gray-800 outline-none text-right"
                            />
                          </div>

                          {/* Computed total */}
                          <div className="flex items-center justify-between text-xs sm:text-sm px-1 pt-1 border-t border-dashed border-emerald-100">
                            <span className="text-gray-500">Total Kehadiran:</span>
                            <span className="font-black text-gray-800">{formatIDR(s.gajiKehadiran)}</span>
                          </div>
                        </div>
                      </td>

                      {/* Lembur calculations */}
                      <td className="p-2.5 bg-indigo-50/15 border-r border-indigo-50">
                        <div className="flex flex-col gap-1.5">
                          {/* Lembur unit/hours count input */}
                          <div className="flex items-center justify-between text-xs sm:text-sm px-1">
                            <span className="text-gray-500 font-medium">Jumlah Lembur:</span>
                            <BkuNumberInput
                              value={currentSettings.jumlahLembur}
                              onChange={(val) => handleRateChange(s.nip, "jumlahLembur", val)}
                              className="w-16 border border-gray-200 p-1 rounded text-sm text-center font-bold text-indigo-700 outline-none bg-white focus:ring-1 focus:ring-indigo-500"
                            />
                          </div>

                          {/* Rate input */}
                          <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 shadow-2xs focus-within:ring-1 focus-within:ring-indigo-500">
                            <span className="text-xs text-gray-500 font-bold">Rp</span>
                            <BkuNumberInput
                              value={currentSettings.tarifLembur}
                              onChange={(val) => handleRateChange(s.nip, "tarifLembur", val)}
                              className="w-full bg-transparent border-none text-sm sm:text-base font-bold text-gray-800 outline-none text-right"
                            />
                          </div>

                          {/* Computed total */}
                          <div className="flex items-center justify-between text-xs sm:text-sm px-1 pt-1 border-t border-dashed border-indigo-100">
                            <span className="text-gray-500">Total Lembur:</span>
                            <span className="font-black text-gray-800">{formatIDR(s.gajiLembur)}</span>
                          </div>
                        </div>
                      </td>

                      {/* flat Tunjangan */}
                      <td className="p-2.5 bg-slate-50/40 border-r border-gray-100">
                        <div className="flex flex-col gap-1.5 justify-center">
                          <label className="text-xs text-gray-500 font-semibold block px-1">Tunjangan:</label>
                          <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 shadow-2xs focus-within:ring-1 focus-within:ring-slate-400">
                            <span className="text-xs text-gray-500 font-bold">Rp</span>
                            <BkuNumberInput
                              value={currentSettings.tunjangan}
                              onChange={(val) => handleRateChange(s.nip, "tunjangan", val)}
                              className="w-full bg-transparent border-none text-sm sm:text-base font-bold text-gray-800 outline-none text-right"
                            />
                          </div>
                        </div>
                      </td>

                      {/* Grand total received */}
                      <td className="p-3 text-right bg-blue-50/20 border-r border-blue-100 font-bold">
                        <div className="text-xs text-gray-500 uppercase tracking-wider font-extrabold mb-1">Diterima</div>
                        <span className="text-base sm:text-lg font-black font-mono text-blue-900">{formatIDR(s.totalDiterima)}</span>
                      </td>

                      {/* Signature receipt row */}
                      <td className="p-3 text-left font-mono text-xs sm:text-sm text-gray-500 select-none align-middle">
                        {index % 2 === 0 ? (
                          <div className="pl-1 text-left font-semibold">
                            {index + 1}. ......................................
                          </div>
                        ) : (
                          <div className="pr-3 text-right font-semibold">
                            {index + 1}. ......................................
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {/* Grand total summaries row */}
                <tr className="bg-gray-100/60 font-black text-gray-800">
                  <td colSpan={2} className="p-4 text-center text-sm sm:text-base font-bold border-r border-gray-200">
                    GRAND TOTAL GAJI GURU
                  </td>
                  <td className="p-4 text-right border-r border-emerald-150">
                    <div className="text-xs text-gray-500 font-bold">Total Gaji Hadir:</div>
                    <span className="font-mono text-sm sm:text-base">{formatIDR(salaryData.reduce((acc, curr) => acc + curr.gajiKehadiran, 0))}</span>
                  </td>
                  <td className="p-4 text-right border-r border-indigo-150">
                    <div className="text-xs text-gray-500 font-bold">Total Gaji Lembur:</div>
                    <span className="font-mono text-sm sm:text-base">{formatIDR(salaryData.reduce((acc, curr) => acc + curr.gajiLembur, 0))}</span>
                  </td>
                  <td className="p-4 text-right border-r border-gray-200">
                    <div className="text-xs text-gray-500 font-bold">Total Tunjangan:</div>
                    <span className="font-mono text-sm sm:text-base">{formatIDR(salaryData.reduce((acc, curr) => acc + curr.tunjangan, 0))}</span>
                  </td>
                  <td className="p-4 text-right bg-blue-100/50 border-r border-blue-150">
                    <div className="text-xs text-blue-700 font-black uppercase">Grand Total:</div>
                    <span className="font-mono text-base sm:text-lg text-blue-900 font-extrabold">{formatIDR(grandTotalGaji)}</span>
                  </td>
                  <td className="bg-white"></td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {/* BKU Sub-Tab rendering block */}
      {activeSubTab === "bku" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h4 className="text-base sm:text-lg font-bold text-gray-800 flex items-center gap-1.5">
                <BookOpen className="h-5 w-5 text-amber-500" />
                <span>Buku Kas Umum (BKU) - {monthsName[selectedMonth - 1]} {selectedYear}</span>
              </h4>
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                Kelola aliran kas penerimaan dan pengeluaran operasional sekolah secara terperinci.
              </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleSaveBkuToHistory}
                className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shadow-emerald-200 active:scale-95"
                title={`Simpan Data BKU Bulan ${monthsName[selectedMonth - 1]} ${selectedYear} ke Riwayat Dokumen`}
              >
                <Save className="h-4 w-4" />
                <span>Simpan ke Riwayat</span>
              </button>

              <button
                onClick={resetBkuDefaults}
                className="flex-1 sm:flex-none bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/50 font-bold px-4 py-2.5 rounded-xl text-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset BKU</span>
              </button>
              
              <button
                onClick={printBkuPDF}
                className="flex-1 sm:flex-none bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200/50 font-bold px-4 py-2.5 rounded-xl text-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Cetak BKU (PDF)</span>
              </button>
            </div>
          </div>

          <div className="bg-amber-50/50 border border-amber-100 rounded-xl p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="p-2.5 bg-amber-100 text-amber-700 rounded-lg">
                <DollarSign className="h-5 w-5" />
              </div>
              <div className="flex-grow sm:flex-grow-0">
                <label className="text-xs uppercase font-bold text-gray-500 tracking-wider block">Saldo Bulan Sebelumnya</label>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-sm font-bold text-gray-600">Rp</span>
                  <BkuNumberInput
                    value={startingBalance}
                    onChange={(val) => {
                      isLocalEditingRef.current = Date.now();
                      setStartingBalance(val);
                    }}
                    className="border border-gray-200 rounded px-2.5 py-1 text-sm sm:text-base font-bold font-mono text-gray-800 max-w-[140px] focus:outline-none focus:ring-1 focus:ring-amber-400 bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 w-full sm:w-auto text-center divide-x divide-amber-200/50">
              <div className="px-2">
                <span className="text-[11px] uppercase font-bold text-gray-500 block">Total Inflow</span>
                <p className="text-sm sm:text-base font-extrabold font-mono text-emerald-600 mt-0.5">{formatIDR(totalBkuPenerimaan)}</p>
              </div>
              <div className="px-2">
                <span className="text-[11px] uppercase font-bold text-gray-500 block">Total Outflow</span>
                <p className="text-sm sm:text-base font-extrabold font-mono text-rose-600 mt-0.5">{formatIDR(totalBkuPengeluaran)}</p>
              </div>
              <div className="px-2">
                <span className="text-[11px] uppercase font-bold text-gray-500 block">Sisa Kas</span>
                <p className="text-sm sm:text-base font-extrabold font-mono text-amber-700 mt-0.5">{formatIDR(finalBkuSaldo)}</p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto scrollbar-thin rounded-xl border border-gray-150">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-amber-100/80 border-b border-gray-250 text-gray-700 font-extrabold text-sm">
                  <th className="p-3 text-center w-12 border-r border-gray-200">No.</th>
                  <th className="p-3 border-r border-gray-200">Uraian Transaksi</th>
                  <th className="p-3 text-right w-40 border-r border-gray-200">Penerimaan (Rp)</th>
                  <th className="p-3 text-right w-40 border-r border-gray-200">Pengeluaran (Rp)</th>
                  <th className="p-3 text-right w-40 border-r border-gray-200">Jumlah (Rp)</th>
                  <th className="p-3 text-center w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-150">
                {/* Saldo baris dekoratif */}
                <tr className="bg-gray-50/50 font-bold text-gray-700">
                  <td className="p-2.5 text-center border-r border-gray-200"></td>
                  <td className="p-2.5 border-r border-gray-200">Saldo Bulan SebelumNya</td>
                  <td className="p-2.5 text-right border-r border-gray-200 font-mono">-</td>
                  <td className="p-2.5 text-right border-r border-gray-200 font-mono">-</td>
                  <td className="p-2.5 text-right border-r border-gray-200 font-mono">-</td>
                  <td className="p-2.5 text-center font-mono font-bold text-gray-800 bg-gray-100/30">{formatIDR(startingBalance)}</td>
                </tr>

                {bkuCalculated.map((cat) => (
                  <React.Fragment key={cat.no}>
                    {/* Category Header Row */}
                    <tr className="bg-emerald-50/60 font-bold border-y border-emerald-100/80">
                      <td className="p-2.5 text-center text-emerald-800 border-r border-gray-200">{cat.no}</td>
                      <td className="p-2.5 text-emerald-800 font-black border-r border-gray-200 uppercase tracking-wide flex items-center justify-between gap-2">
                        <span>{cat.title}</span>
                        <button
                          onClick={() => addBkuItem(cat.no)}
                          className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded flex items-center gap-1 font-bold text-xs transition cursor-pointer border border-emerald-300 shrink-0"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Baris</span>
                        </button>
                      </td>
                      <td className="p-2.5 text-right border-r border-gray-200 font-mono text-gray-400">-</td>
                      <td className="p-2.5 text-right border-r border-gray-200 font-mono text-gray-400">-</td>
                      <td className="p-2.5 text-right border-r border-gray-200 font-mono text-emerald-800 font-extrabold">{formatIDR(cat.totalCategoryPengeluaran)}</td>
                      <td className="p-2.5 text-center"></td>
                    </tr>

                    {/* Category Items */}
                    {cat.items.map((item, index) => {
                      const letters = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z"];
                      const bullet = letters[index] || "•";

                      return (
                        <tr key={item.id} className="hover:bg-slate-50 transition">
                          <td className="p-2.5 text-center text-gray-400 border-r border-gray-200 font-mono"></td>
                          <td className="p-2.5 border-r border-gray-200 pl-6">
                            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center justify-between">
                              <div className="flex items-center gap-1.5 flex-grow">
                                <span className="font-medium text-gray-500 font-mono">{bullet}.</span>
                                <BkuTextInput
                                  value={item.uraian}
                                  onChange={(val) => handleBkuItemChange(cat.no, item.id, "uraian", val)}
                                  className="border-b border-transparent hover:border-gray-200 focus:border-amber-400 focus:outline-none px-1 py-0.5 font-medium text-gray-800 text-sm w-full bg-transparent"
                                />
                              </div>

                              {/* HR Guru Auto Link Button */}
                              {item.id === "1_a" && (
                                <button
                                  onClick={() => toggleAutoSalary(cat.no, item.id)}
                                  className={`px-2.5 py-1 rounded text-xs font-bold transition flex items-center gap-1 shrink-0 ${
                                    item.isAutoSalary
                                      ? "bg-blue-100 hover:bg-blue-200 text-blue-800 border border-blue-200"
                                      : "bg-gray-100 hover:bg-gray-200 text-gray-600 border border-gray-200"
                                  }`}
                                >
                                  {item.isAutoSalary ? (
                                    <>
                                      <Link className="h-3.5 w-3.5" />
                                      <span>Terhubung Payroll ({formatIDR(grandTotalGaji)})</span>
                                    </>
                                  ) : (
                                    <>
                                      <Link2Off className="h-3.5 w-3.5" />
                                      <span>Mulai Hubungkan</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                          
                          {/* Penerimaan */}
                          <td className="p-2.5 border-r border-gray-200 text-right">
                            <BkuNumberInput
                              disabled={item.isAutoSalary}
                              value={item.penerimaan}
                              onChange={(val) => handleBkuItemChange(cat.no, item.id, "penerimaan", val)}
                              className="w-full text-right bg-transparent font-mono focus:bg-white focus:ring-1 focus:ring-amber-300 rounded px-1.5 py-0.5 font-bold text-emerald-600 disabled:opacity-50 text-sm"
                            />
                          </td>

                          {/* Pengeluaran */}
                          <td className="p-2.5 border-r border-gray-200 text-right">
                            <BkuNumberInput
                              disabled={item.isAutoSalary}
                              value={item.isAutoSalary ? grandTotalGaji : item.pengeluaran}
                              onChange={(val) => handleBkuItemChange(cat.no, item.id, "pengeluaran", val)}
                              className="w-full text-right bg-transparent font-mono focus:bg-white focus:ring-1 focus:ring-amber-300 rounded px-1.5 py-0.5 font-bold text-rose-600 disabled:opacity-50 disabled:font-black text-sm"
                            />
                          </td>

                          {/* Individual item totals are blank matching Excel */}
                          <td className="p-2.5 border-r border-gray-200 text-right font-mono text-gray-300">
                            -
                          </td>

                          {/* Actions: delete custom items only */}
                          <td className="p-2.5 text-center">
                            {item.id.includes("custom_") && (
                              <button
                                onClick={() => deleteBkuItem(cat.no, item.id)}
                                className="p-1.5 hover:bg-rose-50 text-rose-500 rounded transition shrink-0 cursor-pointer border-0"
                                title="Hapus baris ini"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}

                {/* Final Total Bottom Row */}
                <tr className="bg-amber-100 font-extrabold border-t-2 border-gray-400 text-gray-800 text-sm sm:text-base shadow-inner">
                  <td colSpan={2} className="p-3.5 text-center border-r border-gray-300 font-black tracking-wider uppercase">
                    JUMLAH (TOTAL)
                  </td>
                  <td className="p-3.5 text-right border-r border-gray-300 font-mono text-emerald-800 font-extrabold">
                    {formatIDR(totalBkuPenerimaan)}
                  </td>
                  <td className="p-3.5 text-right border-r border-gray-300 font-mono text-rose-800 font-extrabold">
                    {formatIDR(totalBkuPengeluaran)}
                  </td>
                  <td className="p-3.5 text-right border-r border-gray-300 font-mono text-rose-800 font-extrabold">
                    {formatIDR(totalBkuPengeluaran)}
                  </td>
                  <td className="p-3.5 text-right font-mono text-amber-800 font-black bg-amber-200/60">
                    {formatIDR(finalBkuSaldo)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Surat Permohonan sub-tab block */}
      {activeSubTab === "surat" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Input Form Parameters */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 space-y-4 h-fit">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
              <Edit className="h-5 w-5 text-indigo-500" />
              <h4 className="font-bold text-gray-800 text-base sm:text-lg">Isi Formulir Surat</h4>
            </div>

            <div className="space-y-3.5 text-sm">
              <div className="bg-gradient-to-r from-indigo-50/90 to-blue-50/90 p-3 rounded-xl border border-indigo-100 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-gray-800 text-sm">Nomor Surat Permohonan</label>
                  <button
                    type="button"
                    onClick={() => {
                      const newNo = getFormattedSuratNomor(suratNoUrut, selectedMonth, selectedYear, useRomanMonth);
                      setSuratNomor(newNo);
                    }}
                    className="text-xs font-bold text-indigo-700 hover:text-indigo-900 bg-white hover:bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg transition flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95"
                    title="Buat ulang nomor surat otomatis"
                  >
                    <span>⚡ Auto Generate</span>
                  </button>
                </div>

                <input
                  type="text"
                  value={suratNomor}
                  onChange={(e) => setSuratNomor(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg p-2.5 font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-indigo-400 text-sm bg-white shadow-xs"
                  placeholder="Contoh: 01/SPPD/SMK.AM.119/1/2025"
                />

                {/* Controls for No. Urut and Month Format */}
                <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-indigo-100 text-xs">
                  <div>
                    <label className="block font-semibold text-gray-600 text-xs mb-1">No. Urut Surat:</label>
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={suratNoUrut}
                      onChange={(e) => {
                        const val = Math.max(1, parseInt(e.target.value) || 1);
                        setSuratNoUrut(val);
                      }}
                      className="w-full border border-gray-200 rounded-md px-2.5 py-1.5 font-bold text-gray-800 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-600 text-xs mb-1">Format Bulan:</label>
                    <select
                      value={useRomanMonth ? "roman" : "arabic"}
                      onChange={(e) => {
                        setUseRomanMonth(e.target.value === "roman");
                      }}
                      className="w-full border border-gray-200 rounded-md px-2 py-1.5 font-semibold text-gray-800 bg-white text-sm outline-none"
                    >
                      <option value="arabic">Angka (1, 2, 3..)</option>
                      <option value="roman">Romawi (I, II, III..)</option>
                    </select>
                  </div>
                </div>

                <div className="text-xs text-indigo-700 font-medium pt-0.5 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 inline-block"></span>
                  <span>Format: <strong>(No Urut)/SPPD/SMK.AM.119/(Bulan)/{selectedYear}</strong></span>
                </div>
              </div>

              {/* Quick Select Bendahara from Teachers List */}
              <div className="bg-indigo-50/70 p-3 rounded-xl border border-indigo-100 mb-1">
                <label className="block font-bold text-indigo-900 text-xs mb-1.5">🔗 Hubungkan / Pilih Bendahara dari Data Guru:</label>
                <select
                  value={teachers.find(t => t.nama === petitionerNama)?.nip || ""}
                  onChange={(e) => {
                    const selected = teachers.find(t => t.nip === e.target.value);
                    if (selected) {
                      setPetitionerNama(selected.nama);
                      setPetitionerNoId(selected.nip || "");
                      if (selected.jabatan) {
                        setPetitionerJabatan(`Bendahara Sekolah (${selected.jabatan})`);
                      }
                    }
                  }}
                  className="w-full border border-indigo-200 rounded-lg p-2.5 font-bold text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-400 text-sm bg-white"
                >
                  <option value="">-- Pilih Guru Sebagai Bendahara --</option>
                  {teachers.map((t) => (
                    <option key={t.nip} value={t.nip}>
                      {t.nama} {t.jabatan ? `[${t.jabatan}]` : ""} (NIP: {t.nip})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Nama Pemohon (Bendahara)</label>
                  <input
                    type="text"
                    value={petitionerNama}
                    onChange={(e) => setPetitionerNama(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg p-2.5 font-bold text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-400 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">No NIM</label>
                  <input
                    type="text"
                    value={petitionerNoId}
                    onChange={(e) => setPetitionerNoId(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg p-2.5 font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-400 text-sm bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">Tempat, Tanggal Lahir Pemohon</label>
                <input
                  type="text"
                  value={petitionerTempatTglLahir}
                  onChange={(e) => setPetitionerTempatTglLahir(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg p-2.5 font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-400 text-sm bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">Jabatan Pemohon</label>
                <input
                  type="text"
                  value={petitionerJabatan}
                  onChange={(e) => setPetitionerJabatan(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg p-2.5 font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-400 text-sm bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">Alamat Pemohon</label>
                <textarea
                  value={petitionerAlamat}
                  onChange={(e) => setPetitionerAlamat(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg p-2.5 font-medium text-gray-800 h-20 resize-none focus:outline-none focus:ring-1 focus:ring-indigo-400 text-sm bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Kota Penandatanganan</label>
                  <input
                    type="text"
                    value={suratKota}
                    onChange={(e) => setSuratKota(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg p-2.5 font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-400 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Tanggal Surat</label>
                  <input
                    type="text"
                    value={suratTanggal}
                    onChange={(e) => setSuratTanggal(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg p-2.5 font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-400 text-sm bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-600 mb-1">Ketua Komite Sekolah</label>
                <input
                  type="text"
                  value={ketuaKomiteNama}
                  onChange={(e) => setKetuaKomiteNama(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg p-2.5 font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-400 text-sm bg-white"
                />
              </div>

              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  onClick={handleSaveSuratToHistory}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold p-3 rounded-xl text-sm transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer border-0 active:scale-95"
                >
                  <Save className="h-4 w-4" />
                  <span>Simpan ke Riwayat</span>
                </button>
                <button
                  onClick={() => printSuratPDF()}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold p-3 rounded-xl text-sm transition flex items-center justify-center gap-1.5 shadow-sm cursor-pointer border-0 active:scale-95"
                >
                  <Printer className="h-4 w-4" />
                  <span>Cetak Surat (PDF)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Realistic Paper Preview */}
          <div className="lg:col-span-7 bg-gray-50 rounded-2xl border border-gray-200 p-4 sm:p-6 overflow-y-auto max-h-[620px] shadow-inner">
            <div className="bg-white rounded shadow-lg p-8 sm:p-12 text-gray-850 text-sm sm:text-base font-serif border border-gray-250 max-w-[620px] mx-auto min-h-[842px] flex flex-col justify-between leading-relaxed relative">
              
              <div>
                {/* Official Header Kop */}
                <div className="flex items-center gap-4 border-b-2 border-double border-black pb-3 mb-6 relative">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 flex-shrink-0">
                    {branding.logoUrl ? (
                      <img src={branding.logoUrl} className="w-full h-full object-contain" alt="Logo" />
                    ) : (
                      <svg viewBox="0 0 100 100" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M50 5L90 25V60C90 78.5 73.5 91.5 50 95C26.5 91.5 10 78.5 10 60V25L50 5Z" fill="#1e3a8a" stroke="#d97706" stroke-width="3"/>
                        <path d="M50 12L82 28V57C82 72.5 68.5 83.5 50 86.5C31.5 83.5 18 72.5 18 57V28L50 12Z" fill="#ffffff"/>
                        <path d="M32 48C32 43 41 40 50 43C59 40 68 43 68 48V70C68 65 59 62 50 65C41 62 32 65 32 70V48Z" fill="#d97706"/>
                        <path d="M50 43V65" stroke="#ffffff" stroke-width="2"/>
                        <polygon points="50,22 53,28 60,29 55,34 56,41 50,38 44,41 45,34 40,29 47,28" fill="#d97706"/>
                      </svg>
                    )}
                  </div>
                  <div className="flex-grow text-center pr-6">
                    <div className="text-[11px] font-bold tracking-wide uppercase text-gray-800">{branding.kopYayasan || "YAYASAN AL-MU'ALLAM INFOKOM"}</div>
                    <h3 className="font-extrabold uppercase font-sans tracking-wide text-sm sm:text-base text-black">{branding.kopSekolah || branding.schoolName || "SMK AL-MU'ALLAM INFOKOM"}</h3>
                    <div className="text-[10px] font-bold text-gray-700 uppercase">{branding.kopNpsn || "NPSN: 69991206 | STATUS AKREDITASI: B"}</div>
                    <p className="text-[10px] leading-tight text-gray-600 font-sans mt-0.5">{branding.kopAlamat || "Jl. Raya Palengaan Laok, Palengaan, Sampang, Jawa Timur 69252"}</p>
                    <div className="text-[9.5px] text-gray-500 font-sans mt-0.5">{branding.kopKontak || "Email: smkalmuallam@gmail.com | Telp: 0812-3456-7890"}</div>
                  </div>
                </div>

                {/* Document Title */}
                <div className="text-center mb-6">
                  <h4 className="font-bold underline text-sm sm:text-base text-gray-900">SURAT PERMOHONAN PENCAIRAN DANA</h4>
                  <p className="text-xs sm:text-sm font-semibold text-gray-700 mt-0.5">Nomor: {suratNomor}</p>
                </div>

                <p className="mb-4">Yang bertanda tangan di bawah ini :</p>

                <table className="w-[92%] mx-auto mb-5 text-xs sm:text-sm">
                  <tbody>
                    <tr>
                      <td className="py-1 w-32 font-bold text-gray-600">Nama</td>
                      <td className="py-1 w-4 text-center">:</td>
                      <td className="py-1 font-bold text-gray-900">{petitionerNama}</td>
                    </tr>
                    <tr>
                      <td className="py-1 font-bold text-gray-600">Tempat/Tgl Lahir</td>
                      <td className="py-1 text-center">:</td>
                      <td className="py-1 text-gray-700">{petitionerTempatTglLahir}</td>
                    </tr>
                    <tr>
                      <td className="py-1 font-bold text-gray-600">Jabatan</td>
                      <td className="py-1 text-center">:</td>
                      <td className="py-1 text-gray-700">{petitionerJabatan}</td>
                    </tr>
                    <tr>
                      <td className="py-1 font-bold text-gray-600">Alamat</td>
                      <td className="py-1 text-center">:</td>
                      <td className="py-1 text-gray-700">{petitionerAlamat}</td>
                    </tr>
                    <tr>
                      <td className="py-1 font-bold text-gray-600">No NIM</td>
                      <td className="py-1 text-center">:</td>
                      <td className="py-1 text-gray-700">{petitionerNoId}</td>
                    </tr>
                  </tbody>
                </table>

                <p className="indent-8 text-justify mb-4">
                  Dengan ini Memohon Kepada Ketua Yayasan Agar Dapat memberikan / Mencairkan Sisa Dana Bantuan Operasional Sekolah (BOS) atau Dana Yayasan Sebanyak <strong>{formatIDR(totalBkuPengeluaran)}</strong> (<em>{formatTerbilang(totalBkuPengeluaran)}</em>) Sebagai Mana Terlampir.
                </p>

                <p className="indent-8 text-justify mb-8">
                  Demikian Surat Permohonan ini Kami Buat Dengan Sebenarnya Dan Untuk dipergunakan sebagaimana Mestinya.
                </p>
              </div>

              {/* Signatures Footer */}
              <div className="space-y-6">
                <div className="flex justify-between">
                  <div className="text-center w-48">
                    <p>Mengetahui,</p>
                    <p className="font-bold -mt-0.5">Kepala Sekolah</p>
                    <div className="h-16"></div>
                    <p className="font-bold underline">{teachers.find(t => t.jabatan?.toLowerCase().includes("kepala sekolah"))?.nama || "M. NASIR, S.Kom"}</p>
                  </div>

                  <div className="text-center w-48">
                    <p>{suratKota}, {suratTanggal}</p>
                    <p className="font-bold -mt-0.5">Pemohon Bendahara</p>
                    <div className="h-16"></div>
                    <p className="font-bold underline">{petitionerNama}</p>
                  </div>
                </div>

                <div className="flex justify-center">
                  <div className="text-center w-56">
                    <p>Mengetahui,</p>
                    <p className="font-bold -mt-0.5">Ketua Komite SMK Al Muallam</p>
                    <div className="h-16"></div>
                    <p className="font-bold underline">{ketuaKomiteNama}</p>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Cetak Amplop Gaji sub-tab block */}
      {activeSubTab === "amplop" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Daftar Guru */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-col space-y-4 max-h-[600px] overflow-y-auto">
            <div className="pb-3 border-b border-gray-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-gray-800 text-base">Daftar Guru</h4>
                  <p className="text-xs text-gray-500">Pilih guru untuk mengedit & melihat slip</p>
                </div>
                <span className="text-xs bg-emerald-50 text-emerald-700 font-bold px-2.5 py-0.5 rounded-full border border-emerald-200/60">
                  {teachers.length} Guru
                </span>
              </div>
              <button
                onClick={printAllEnvelopes}
                disabled={teachers.length === 0}
                className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Cetak Semua Amplop ({teachers.length} Guru)</span>
              </button>
            </div>
            
            {teachers.length === 0 ? (
              <div className="p-4 text-center text-gray-400 text-sm font-light">
                Tidak ada data guru aktif.
              </div>
            ) : (
              <div className="space-y-1">
                {teachers.map((t) => {
                  const isSelected = selectedEnvelopeTeacherNip === t.nip;
                  const isCustomized = !!allEnvelopes[t.nip];
                  const pData = salaryData.find(s => s.nip === t.nip);
                  return (
                    <button
                      key={t.nip}
                      onClick={() => setSelectedEnvelopeTeacherNip(t.nip)}
                      className={`w-full text-left p-2.5 rounded-xl transition-all flex items-center justify-between cursor-pointer ${
                        isSelected
                          ? "bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold"
                          : "hover:bg-slate-50 border border-transparent text-gray-700"
                      }`}
                    >
                      <div className="text-sm truncate max-w-[180px]">
                        <p className="font-semibold truncate">{t.nama}</p>
                        <p className="text-xs text-gray-500 font-mono">NIP: {t.nip}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-mono block text-slate-700 font-bold">
                          {pData ? formatIDR(pData.totalDiterima) : "Rp 0"}
                        </span>
                        {isCustomized && (
                          <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider block mt-0.5 w-fit ml-auto">
                            Kustom
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Editor & Preview */}
          {teachers.length > 0 && selectedEnvelopeTeacherNip && (
            (() => {
              const activeEnvelope = getEnvelopeForTeacher(selectedEnvelopeTeacherNip);
              return (
                <div className="lg:col-span-8 space-y-5">
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                      <div className="flex items-center gap-2">
                        <Mail className="h-5 w-5 text-emerald-500" />
                        <h4 className="font-bold text-gray-800 text-base sm:text-lg">Editor Amplop Gaji</h4>
                      </div>
                      <button
                        onClick={() => handleResetEnvelope(selectedEnvelopeTeacherNip)}
                        className="text-xs bg-red-50 text-red-600 hover:bg-red-100 font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition-all border border-red-200/50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Setel Ulang ke Payroll</span>
                      </button>
                    </div>

                    {/* Header settings */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div>
                        <label className="block font-bold text-gray-600 mb-1">Kop / Judul Amplop</label>
                        <input
                          type="text"
                          value={activeEnvelope.title}
                          onChange={(e) => updateEnvelopeField(selectedEnvelopeTeacherNip, prev => ({ ...prev, title: e.target.value }))}
                          className="w-full border border-gray-200 rounded-lg p-2.5 font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-400 text-sm bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-600 mb-1">Keterangan Subtitle (Bulan)</label>
                        <input
                          type="text"
                          value={activeEnvelope.subtitle}
                          onChange={(e) => updateEnvelopeField(selectedEnvelopeTeacherNip, prev => ({ ...prev, subtitle: e.target.value }))}
                          className="w-full border border-gray-200 rounded-lg p-2.5 font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-400 text-sm bg-white"
                        />
                      </div>
                    </div>

                    {/* Table rows editor */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Rincian Komponen Gaji</span>
                        <span className="text-xs text-gray-400 font-normal">Otomatis dijumlahkan mulai dari JUM HR kebawah</span>
                      </div>
                      
                      <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                        {activeEnvelope.rows.map((row) => {
                          const isDefaultRow = !row.id.startsWith("custom_");
                          return (
                            <div key={row.id} className="flex flex-col sm:flex-row items-start sm:items-center gap-2 bg-slate-50 p-2.5 rounded-xl border border-gray-100">
                              {/* Label */}
                              {isDefaultRow ? (
                                <div className="w-full sm:w-1/3 p-1.5 font-bold text-gray-700 text-sm uppercase">
                                  {row.label}
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  value={row.label}
                                  onChange={(e) => updateEnvelopeField(selectedEnvelopeTeacherNip, prev => ({
                                    ...prev,
                                    rows: prev.rows.map(r => r.id === row.id ? { ...r, label: e.target.value } : r)
                                  }))}
                                  className="w-full sm:w-1/3 border border-gray-200 rounded-lg p-2 font-bold text-gray-800 focus:outline-none text-sm bg-white uppercase"
                                  placeholder="Label"
                                />
                              )}

                              {/* Value (read-only/form-styled for default rows, editable input for custom ones) */}
                              <div className="relative flex-1 w-full">
                                {isDefaultRow ? (
                                  row.id === "hadir" ? (
                                    <div className="w-full bg-slate-100 border border-slate-200 rounded-lg p-2 font-semibold text-gray-600 text-sm text-center">
                                      {row.value}
                                    </div>
                                  ) : (
                                    <>
                                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500">Rp</span>
                                      <div className="w-full bg-slate-100 border border-slate-200 rounded-lg py-2 pl-8 pr-2.5 font-mono font-bold text-gray-600 text-sm text-right">
                                        {(typeof row.value === "number" ? row.value : parseInt(row.value) || 0).toLocaleString("id-ID")}
                                      </div>
                                    </>
                                  )
                                ) : (
                                  <>
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500">Rp</span>
                                    <input
                                      type="number"
                                      value={row.value}
                                      onChange={(e) => updateEnvelopeField(selectedEnvelopeTeacherNip, prev => ({
                                        ...prev,
                                        rows: prev.rows.map(r => r.id === row.id ? { ...r, value: parseInt(e.target.value) || 0 } : r)
                                      }))}
                                      className="w-full border border-gray-200 rounded-lg py-2 pl-8 pr-2.5 font-mono font-bold text-emerald-800 text-sm bg-white text-right"
                                    />
                                  </>
                                )}
                              </div>

                              {/* Delete button (only for custom/additional rows) */}
                              {!isDefaultRow ? (
                                <button
                                  onClick={() => updateEnvelopeField(selectedEnvelopeTeacherNip, prev => ({
                                    ...prev,
                                    rows: prev.rows.filter(r => r.id !== row.id)
                                  }))}
                                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer self-end sm:self-center"
                                  title="Hapus baris"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              ) : (
                                <div className="w-8 h-8 sm:block hidden"></div> /* placeholder to keep alignment */
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => updateEnvelopeField(selectedEnvelopeTeacherNip, prev => ({
                            ...prev,
                            rows: [
                              ...prev.rows,
                              {
                                id: `custom_${Date.now()}`,
                                label: "WALI KELAS",
                                hasRp: true,
                                value: 0,
                                includeInTotal: true
                              }
                            ]
                          }))}
                          className="text-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/50 font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-all"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Tambah Baris</span>
                        </button>
                      </div>
                    </div>

                    {/* Live preview section */}
                    <div className="pt-4 border-t border-gray-100">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <span>Preview Amplop Fisik</span>
                          <span className="bg-emerald-100 text-emerald-800 text-xs px-2 py-0.5 rounded-full font-bold">15 x 10 cm</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={printAllEnvelopes}
                            disabled={teachers.length === 0}
                            className="text-sm bg-slate-800 hover:bg-slate-900 text-white font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                            title="Cetak amplop seluruh guru sekaligus dalam satu dokumen"
                          >
                            <Printer className="h-4 w-4 text-emerald-400" />
                            <span>Cetak Semua Amplop</span>
                          </button>
                          <button
                            onClick={() => printSingleEnvelope(selectedEnvelopeTeacherNip)}
                            className="text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-sm shadow-emerald-100 hover:shadow-none transition-all cursor-pointer"
                          >
                            <Printer className="h-4 w-4" />
                            <span>Cetak Amplop Ini</span>
                          </button>
                        </div>
                      </div>

                      {/* Realistic Card Preview container */}
                      <div className="border border-dashed border-slate-400 rounded-xl p-5 sm:p-6 bg-white max-w-xl mx-auto space-y-2.5 shadow-xs font-mono select-none">
                        <div className="text-center border-b-2 border-black pb-1.5">
                          <h2 className="text-base sm:text-lg font-black uppercase tracking-wide">{activeEnvelope.title}</h2>
                          <h3 className="text-xs sm:text-sm font-bold text-gray-700 mt-0.5">{activeEnvelope.subtitle}</h3>
                        </div>

                        <div className="text-center pt-0.5">
                          <span className="text-sm sm:text-base font-black underline uppercase">
                            {teachers.find(t => t.nip === selectedEnvelopeTeacherNip)?.nama}
                          </span>
                        </div>

                        <table className="w-full border-collapse border border-black text-xs sm:text-sm mt-1">
                          <tbody>
                            {activeEnvelope.rows.map((row, idx) => (
                              <tr key={idx} className="border-b border-black last:border-b-0">
                                <td className="p-2 font-bold uppercase text-gray-800 border-r border-black w-2/5">
                                  {row.label || "---"}
                                </td>
                                <td className="p-2 text-center font-bold border-r border-black w-[8%]">:</td>
                                <td className="p-2 font-bold w-[52%]">
                                  {row.id !== "hadir" ? (
                                    <div className="flex justify-between w-full font-mono">
                                      <span>Rp</span>
                                      <span>{(row.value || 0).toLocaleString("id-ID")}</span>
                                    </div>
                                  ) : (
                                    <div className="text-center w-full font-mono">
                                      {row.value}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                            <tr className="border-t-2 border-black bg-slate-50 font-black">
                              <td colSpan={2} className="p-2.5 text-center uppercase tracking-wider border-r border-black font-black text-sm sm:text-base">
                                TOTAL
                              </td>
                              <td className="p-2.5 text-emerald-800 font-mono text-sm sm:text-base font-black">
                                <div className="flex justify-between w-full">
                                  <span>Rp</span>
                                  <span>{calculateEnvelopeTotal(activeEnvelope).toLocaleString("id-ID")}</span>
                                </div>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* Riwayat Dokumen Gaji Sub-Tab */}
      {activeSubTab === "riwayat" && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-6">
          {/* Header & Filter Row */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-gray-100">
            <div>
              <h4 className="text-lg sm:text-xl font-extrabold text-gray-800 flex items-center gap-2">
                <History className="h-5 w-5 text-purple-600" />
                <span>Riwayat Cetak Dokumen Gaji, BKU & Surat</span>
              </h4>
              <p className="text-sm text-gray-500 mt-0.5">
                Setiap kali Anda mencetak Payroll, BKU, atau Surat Permohonan, rekap historisnya tersimpan permanen di sini untuk dapat dilihat & dicetak kembali kapan saja dari perangkat mana pun.
              </p>
            </div>

            {/* Filter Buttons */}
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              {(["semua", "payroll", "bku", "surat"] as const).map((ft) => (
                <button
                  key={ft}
                  onClick={() => setHistoryFilterType(ft)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold transition cursor-pointer capitalize ${
                    historyFilterType === ft
                      ? "bg-purple-600 text-white shadow-sm shadow-purple-200"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {ft === "semua" ? "Semua Dokumen" : ft === "payroll" ? "Payroll Guru" : ft === "bku" ? "BKU" : "Surat Permohonan"}
                </button>
              ))}
            </div>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Cari riwayat dokumen berdasarkan judul, bulan, atau tahun..."
              value={historySearchQuery}
              onChange={(e) => setHistorySearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-400 bg-gray-50/50"
            />
            {historySearchQuery && (
              <button
                onClick={() => setHistorySearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* History Item Cards / Table */}
          {(() => {
            const filtered = gajiHistory.filter((item) => {
              const matchesType = historyFilterType === "semua" || item.type === historyFilterType;
              const q = historySearchQuery.toLowerCase();
              const matchesSearch =
                !q ||
                item.title.toLowerCase().includes(q) ||
                item.monthName.toLowerCase().includes(q) ||
                String(item.year).includes(q) ||
                (item.metaInfo && item.metaInfo.toLowerCase().includes(q));
              return matchesType && matchesSearch;
            });

            if (filtered.length === 0) {
              return (
                <div className="text-center py-12 bg-gray-50 rounded-2xl border border-dashed border-gray-200 space-y-3">
                  <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mx-auto">
                    <History className="h-6 w-6" />
                  </div>
                  <h5 className="text-base font-bold text-gray-700">Belum Ada Riwayat Dokumen</h5>
                  <p className="text-sm text-gray-500 max-w-sm mx-auto">
                    {historySearchQuery
                      ? "Tidak ada dokumen yang cocok dengan pencarian Anda."
                      : "Riwayat cetak akan otomatis tersimpan di sini setiap kali Anda mencetak atau menyimpan Payroll, BKU, atau Surat Permohonan Dana."}
                  </p>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filtered.map((record) => {
                  const isPayroll = record.type === "payroll";
                  const isBku = record.type === "bku";

                  const badgeBg = isPayroll
                    ? "bg-blue-100 text-blue-700 border-blue-200"
                    : isBku
                    ? "bg-amber-100 text-amber-700 border-amber-200"
                    : "bg-indigo-100 text-indigo-700 border-indigo-200";

                  return (
                    <div
                      key={record.id}
                      className="bg-white rounded-2xl border border-gray-150 p-4 hover:shadow-md transition flex flex-col justify-between space-y-4 relative group"
                    >
                      <div className="space-y-3">
                        {/* Top bar */}
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${badgeBg}`}>
                            {record.type === "payroll" ? "Payroll Guru" : record.type === "bku" ? "Buku Kas Umum" : "Surat Permohonan"}
                          </span>
                          <span className="text-xs font-medium text-gray-500 flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            <span>{record.timestamp}</span>
                          </span>
                        </div>

                        {/* Title & info */}
                        <div>
                          <h5 className="font-bold text-base text-gray-800 line-clamp-1 group-hover:text-purple-600 transition">
                            {record.title}
                          </h5>
                          {record.metaInfo && (
                            <p className="text-xs sm:text-sm text-gray-500 mt-1">{record.metaInfo}</p>
                          )}
                        </div>

                        {/* Nominal display */}
                        <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-500 uppercase">Total Nominal:</span>
                          <span className="font-mono font-extrabold text-base text-purple-900">
                            {formatIDR(record.totalNominal)}
                          </span>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
                        <button
                          onClick={() => setSelectedHistoryModal(record)}
                          className="flex-1 bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold py-2 px-3 rounded-xl text-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                          <span>Lihat Detail</span>
                        </button>
                        <button
                          onClick={() => {
                            if (record.type === "payroll") printPDF(record.snapshot);
                            else if (record.type === "bku") printBkuPDF(record.snapshot);
                            else if (record.type === "surat") printSuratPDF(record.snapshot);
                          }}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-3 rounded-xl text-sm transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                          <Printer className="h-4 w-4" />
                          <span>Cetak Ulang</span>
                        </button>
                        <button
                          onClick={() => handleDeleteHistoryItem(record.id)}
                          title="Hapus Riwayat"
                          className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* History Detail Inspection Modal */}
      {selectedHistoryModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-purple-900 to-indigo-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-white/10 rounded-xl">
                  <FileText className="h-5 w-5 text-purple-200" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base sm:text-lg">{selectedHistoryModal.title}</h3>
                  <p className="text-xs text-purple-200 mt-0.5">Dicetak pada: {selectedHistoryModal.timestamp}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedHistoryModal(null)}
                className="p-1.5 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-xl transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              {/* Type & Metadata summary */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-150 text-sm">
                <div>
                  <span className="text-xs uppercase font-bold text-gray-500 block">Kategori Dokumen:</span>
                  <span className="font-bold text-gray-800 capitalize">{selectedHistoryModal.type}</span>
                </div>
                <div>
                  <span className="text-xs uppercase font-bold text-gray-500 block">Periode Bulan:</span>
                  <span className="font-bold text-gray-800">{selectedHistoryModal.monthName} {selectedHistoryModal.year}</span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-xs uppercase font-bold text-gray-500 block">Total Nominal:</span>
                  <span className="font-mono font-extrabold text-purple-900">{formatIDR(selectedHistoryModal.totalNominal)}</span>
                </div>
              </div>

              {/* Detail Content rendering based on document type */}
              {selectedHistoryModal.type === "payroll" && selectedHistoryModal.snapshot?.salaryData && (
                <div className="space-y-2">
                  <h4 className="font-bold text-sm text-gray-700 uppercase tracking-wider">Daftar Penerima Gaji Guru:</h4>
                  <div className="border border-gray-200 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-gray-100 text-gray-700 font-bold sticky top-0">
                        <tr>
                          <th className="p-2.5">No</th>
                          <th className="p-2.5">Nama Guru</th>
                          <th className="p-2.5 text-center">Hadir</th>
                          <th className="p-2.5 text-center">Lembur</th>
                          <th className="p-2.5 text-right">Tunjangan</th>
                          <th className="p-2.5 text-right">Total Diterima</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {selectedHistoryModal.snapshot.salaryData.map((s: any, idx: number) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="p-2.5 text-center text-gray-500">{idx + 1}</td>
                            <td className="p-2.5 font-bold text-gray-800">{s.nama}</td>
                            <td className="p-2.5 text-center font-mono">{s.hadir} hr</td>
                            <td className="p-2.5 text-center font-mono">{s.jumlahLembur} jam</td>
                            <td className="p-2.5 text-right font-mono">{formatIDR(s.tunjangan || 0)}</td>
                            <td className="p-2.5 text-right font-mono font-bold text-blue-900">{formatIDR(s.totalDiterima || 0)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {selectedHistoryModal.type === "bku" && selectedHistoryModal.snapshot?.bkuCategories && (
                <div className="space-y-2">
                  <h4 className="font-bold text-sm text-gray-700 uppercase tracking-wider">Rincian Pos Kas BKU:</h4>
                  <div className="border border-gray-200 rounded-xl p-3 bg-amber-50/30 space-y-2 max-h-64 overflow-y-auto text-sm">
                    {selectedHistoryModal.snapshot.bkuCategories.map((cat: any, idx: number) => (
                      <div key={idx} className="bg-white p-3 rounded-lg border border-gray-150 space-y-1">
                        <div className="font-bold text-amber-900 uppercase flex justify-between">
                          <span>{cat.no}. {cat.title}</span>
                          <span className="font-mono">{formatIDR(cat.totalCategoryPengeluaran || 0)}</span>
                        </div>
                        <div className="pl-3 text-xs sm:text-sm text-gray-600 space-y-0.5">
                          {(cat.items || []).map((it: any, iIdx: number) => (
                            <div key={iIdx} className="flex justify-between">
                              <span>• {it.uraian}</span>
                              <span className="font-mono">{it.penerimaan ? formatIDR(it.penerimaan) : formatIDR(it.pengeluaran)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedHistoryModal.type === "surat" && selectedHistoryModal.snapshot && (
                <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100 space-y-2 text-sm">
                  <h4 className="font-bold text-indigo-900 text-base">Informasi Surat Permohonan Dana:</h4>
                  <div className="grid grid-cols-2 gap-2 text-gray-700">
                    <div><strong>Nomor Surat:</strong> {selectedHistoryModal.snapshot.suratNomor}</div>
                    <div><strong>Tanggal:</strong> {selectedHistoryModal.snapshot.suratTanggal}</div>
                    <div><strong>Pemohon / Bendahara:</strong> {selectedHistoryModal.snapshot.petitionerNama}</div>
                    <div><strong>NIP Bendahara:</strong> {selectedHistoryModal.snapshot.petitionerNoId}</div>
                    <div><strong>Ketua Komite:</strong> {selectedHistoryModal.snapshot.ketuaKomiteNama}</div>
                    <div><strong>Kota:</strong> {selectedHistoryModal.snapshot.suratKota}</div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-2">
              <button
                onClick={() => setSelectedHistoryModal(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-sm transition cursor-pointer"
              >
                Tutup
              </button>
              <button
                onClick={() => {
                  const snap = selectedHistoryModal.snapshot;
                  const t = selectedHistoryModal.type;
                  setSelectedHistoryModal(null);
                  if (t === "payroll") printPDF(snap);
                  else if (t === "bku") printBkuPDF(snap);
                  else if (t === "surat") printSuratPDF(snap);
                }}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-sm transition flex items-center gap-1.5 cursor-pointer shadow-sm shadow-purple-200"
              >
                <Printer className="h-4 w-4" />
                <span>Cetak Ulang Dokumen Ini</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Helpful tip instructions widget */}
      <div className="bg-slate-50 p-4 rounded-xl border border-gray-200 text-sm text-gray-600 space-y-2">
        <div className="flex items-center gap-1.5 font-bold text-gray-800">
          <HelpCircle className="h-4 w-4 text-blue-500 shrink-0" />
          <span>Panduan Penggunaan Menu Gaji Guru</span>
        </div>
        <p className="font-normal leading-relaxed">
          Sistem secara otomatis menarik jumlah kehadiran (Hadir) para guru berdasarkan data absensi harian yang dicatat oleh guru piket di sub-menu rekap bulanan guru. Guru yang tidak hadir otomatis tidak mendapat honor kehadiran.
          Anda dapat mengubah nilai <strong>Nominal Kehadiran</strong>, jumlah serta nominal <strong>Uang Lembur</strong> secara manual, dan <strong>Tunjangan Lainnya</strong> kapan saja secara fleksibel untuk setiap guru. Semua perubahan ini akan langsung disimpan di database lokal browser sehingga tetap tersimpan dengan aman.
        </p>
      </div>

    </div>
  );
}
