import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Siswa, RekorAbsen, StatusKehadiran, AppBranding } from "../types";
import { 
  FileText, Download, Sparkles, TrendingUp, AlertTriangle, 
  ShieldCheck, Search, Users, Trash2, BookOpen, Calendar, Clock, Filter,
  FileSpreadsheet, Printer, GraduationCap, Award, CheckCircle2, AlertCircle, Database, RefreshCw,
  Edit3, Check, X, ChevronLeft, ChevronRight, User
} from "lucide-react";
import * as XLSX from "xlsx";
import { fetchDatabaseAttendance, normalizeDateToISO, parseRecordDate } from "../services/firebaseSync";

interface AttendanceReportProps {
  students: Siswa[];
  records: RekorAbsen[];
  onDeleteRecord: (tanggal: string, nis: string, mataPelajaran?: string, jamKe?: "J1" | "J2" | "J3") => void;
  subjects: string[];
  branding: AppBranding;
  initialSubTab?: "rekap" | "rekap_bulanan" | "riwayat";
  onNavigateToRestore?: () => void;
  onRecordsUpdated?: (newRecords: RekorAbsen[]) => void;
  onSaveAttendance?: (records: RekorAbsen[], immediate?: boolean) => void;
}

function replaceOklchInCss(cssText: string): string {
  let result = "";
  let i = 0;
  
  while (i < cssText.length) {
    if (cssText.substring(i, i + 6).toLowerCase() === "oklch(") {
      // Found an oklch( start
      let startIdx = i;
      let parenCount = 1;
      let argsStr = "";
      i += 6;
      
      while (i < cssText.length && parenCount > 0) {
        const char = cssText[i];
        if (char === "(") parenCount++;
        else if (char === ")") parenCount--;
        
        if (parenCount > 0) {
          argsStr += char;
          i++;
        }
      }
      
      if (parenCount === 0) {
        // Successfully closed oklch(...)
        i++; // skip the closing ')'
        
        const parts = argsStr.split("/");
        const colorPart = parts[0].trim();
        const alphaPart = parts[1] ? parts[1].trim() : undefined;
        
        const colorVals = colorPart.split(/[\s,]+/).filter(Boolean);
        
        if (colorVals.length >= 3) {
          try {
            const lStr = colorVals[0];
            const cStr = colorVals[1];
            const hStr = colorVals[2];
            
            let l = lStr.endsWith('%') ? parseFloat(lStr) : parseFloat(lStr) * 100;
            let c = cStr.endsWith('%') ? parseFloat(cStr) / 100 : parseFloat(cStr);
            let h = parseFloat(hStr);
            
            let s = Math.min(100, Math.max(0, c * 250));
            l = Math.min(100, Math.max(0, l));
            h = isNaN(h) ? 0 : h % 360;
            if (h < 0) h += 360;
            
            if (alphaPart) {
              let a = alphaPart;
              if (a.endsWith('%')) {
                a = (parseFloat(a) / 100).toString();
              }
              result += `hsla(${h.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%, ${a})`;
            } else {
              result += `hsl(${h.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%)`;
            }
          } catch (e) {
            result += "rgb(120, 120, 120)";
          }
        } else {
          result += "rgb(120, 120, 120)";
        }
      } else {
        result += "oklch(";
        i = startIdx + 6;
      }
    } else {
      result += cssText[i];
      i++;
    }
  }
  
  return result;
}

export default function AttendanceReport({ 
  students, 
  records, 
  onDeleteRecord,
  subjects,
  branding,
  initialSubTab = "rekap",
  onNavigateToRestore,
  onRecordsUpdated,
  onSaveAttendance,
}: AttendanceReportProps) {
  const [filterKelas, setFilterKelas] = useState<string>("Semua");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeSubTab, setActiveSubTab] = useState<"rekap" | "rekap_bulanan" | "riwayat">(initialSubTab);

  // Direct column/cell edit state for monthly recap
  const [editingCell, setEditingCell] = useState<{
    siswa: Siswa;
    day: number;
    jam?: "J1" | "J2" | "J3"; // If defined, 3-kolom cell; if undefined, 1-kolom cell
    targetJam: "ALL" | "J1" | "J2" | "J3"; // Scope
    currentStatus: StatusKehadiran | "-";
    existingRecord?: RekorAbsen;
    selectedSubject: string;
  } | null>(null);

  const [cellEditNotice, setCellEditNotice] = useState<string>("");

  // Load teachers to resolve dynamic signatures
  const [teachersList, setTeachersList] = useState<any[]>([]);
  useEffect(() => {
    const saved = localStorage.getItem("smk_teachers_db");
    if (saved) {
      try {
        setTeachersList(JSON.parse(saved));
      } catch (e) {
        setTeachersList([]);
      }
    }
  }, []);

  const kepsek = teachersList.find(t => t.jabatan?.toLowerCase().includes("kepala sekolah"));
  const kepsekNama = kepsek ? kepsek.nama : "";
  const kepsekNip = kepsek ? `NIP. ${kepsek.nip}` : "";

  // Monthly Recap states
  const [selectedMonth, setSelectedMonth] = useState<string>(
    String(new Date().getMonth() + 1).padStart(2, "0")
  );
  const [selectedYear, setSelectedYear] = useState<string>(
    new Date().getFullYear().toString()
  );
  const [rekapBulananClass, setRekapBulananClass] = useState<string>("Semua");
  const [rekapBulananSubject, setRekapBulananSubject] = useState<string>("Semua");
  const [rekapBulananSearch, setRekapBulananSearch] = useState<string>("");
  const [rekapBulananDay, setRekapBulananDay] = useState<string>("semua");
  const [rekapKolomMode, setRekapKolomMode] = useState<"3_kolom" | "1_kolom">("3_kolom");

  const listBulan = [
    { value: "01", label: "Januari" },
    { value: "02", label: "Februari" },
    { value: "03", label: "Maret" },
    { value: "04", label: "April" },
    { value: "05", label: "Mei" },
    { value: "06", label: "Juni" },
    { value: "07", label: "Juli" },
    { value: "08", label: "Agustus" },
    { value: "09", label: "September" },
    { value: "10", label: "Oktober" },
    { value: "11", label: "November" },
    { value: "12", label: "Desember" }
  ];

  const listTahun = ["2025", "2026", "2027", "2028"];

  // Filter values for detailed history
  const [historyClass, setHistoryClass] = useState<string>("Semua");
  const [historyStatus, setHistoryStatus] = useState<string>("Semua");
  const [historySubject, setHistorySubject] = useState<string>("Semua");
  const [historySearch, setHistorySearch] = useState<string>("");
  const [historyDate, setHistoryDate] = useState<string>("");

  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [recordToDelete, setRecordToDelete] = useState<RekorAbsen | null>(null);

  // Sync state & feedback
  const [isSyncingAll, setIsSyncingAll] = useState<boolean>(false);
  const [syncFeedback, setSyncFeedback] = useState<string>("");

  const handleSyncFullDatabase = async () => {
    setIsSyncingAll(true);
    setSyncFeedback("");
    try {
      const res = await fetchDatabaseAttendance();
      if (res.records && res.records.length > 0) {
        if (onRecordsUpdated) {
          onRecordsUpdated(res.records);
        }
        const alfa = res.records.filter((r) => r.status === "Alfa").length;
        const izin = res.records.filter((r) => r.status === "Izin").length;
        const sakit = res.records.filter((r) => r.status === "Sakit").length;
        const hadir = res.records.filter((r) => r.status === "Hadir").length;
        setSyncFeedback(`✓ Berhasil memuat ${res.records.length.toLocaleString()} rekor database (${alfa} Alfa, ${izin} Izin, ${sakit} Sakit, ${hadir.toLocaleString()} Hadir)!`);
      } else {
        setSyncFeedback("⚠️ Tidak ada rekor ditemukan di database.");
      }
    } catch (err: any) {
      console.error("Gagal sinkron database:", err);
      setSyncFeedback("⚠️ Gagal memuat data dari database.");
    } finally {
      setIsSyncingAll(false);
      setTimeout(() => setSyncFeedback(""), 6000);
    }
  };

  // List Tahun Ajaran & Semester Filter
  const currYear = new Date().getFullYear();
  const currMonth = new Date().getMonth() + 1;
  const initialAcademicYear = currMonth >= 7 ? `${currYear}/${currYear + 1}` : `${currYear - 1}/${currYear}`;

  const listTahunAjaran = ["2024/2025", "2025/2026", "2026/2027", "2027/2028"];
  const [selectedSemester, setSelectedSemester] = useState<"semua" | "ganjil" | "genap" | "custom">("semua");
  const [selectedTahunAjaran, setSelectedTahunAjaran] = useState<string>(initialAcademicYear);
  const [filterKelayakan, setFilterKelayakan] = useState<"semua" | "prima" | "cukup" | "kurang" | "evaluasi_70" | "evaluasi_60" | "evaluasi_50" | "alfa">("semua");

  // Safe search query trim
  const cleanSearchQuery = searchQuery.trim();

  // Filter tanggal awal & tanggal akhir untuk Rekapitulasi Persentase Kehadiran (default mencakup semua)
  const [rekapStartDate, setRekapStartDate] = useState<string>("");
  const [rekapEndDate, setRekapEndDate] = useState<string>("");

  // Helper untuk menerapkan filter 1 semester penuh (Ganjil / Genap)
  const applySemesterRange = (semester: "ganjil" | "genap" | "semua", tahunAjaran: string) => {
    setSelectedSemester(semester);
    setSelectedTahunAjaran(tahunAjaran);
    if (semester === "semua") {
      setRekapStartDate("");
      setRekapEndDate("");
      return;
    }
    const [startYearStr, endYearStr] = tahunAjaran.split("/");
    const startYear = parseInt(startYearStr, 10) || currYear;
    const endYear = parseInt(endYearStr, 10) || (startYear + 1);

    if (semester === "ganjil") {
      // Semester 1 (Ganjil): 1 Juli s/d 31 Desember dari tahun awal
      setRekapStartDate(`${startYear}-07-01`);
      setRekapEndDate(`${startYear}-12-31`);
    } else if (semester === "genap") {
      // Semester 2 (Genap): 1 Januari s/d 30 Juni dari tahun akhir
      setRekapStartDate(`${endYear}-01-01`);
      setRekapEndDate(`${endYear}-06-30`);
    }
  };

  const handleQuickPresetRange = (type: "1week" | "1month" | "semester_ganjil" | "semester_genap" | "reset") => {
    if (type === "reset") {
      setSelectedSemester("semua");
      setRekapStartDate("");
      setRekapEndDate("");
      return;
    }
    if (type === "semester_ganjil") {
      applySemesterRange("ganjil", selectedTahunAjaran);
      return;
    }
    if (type === "semester_genap") {
      applySemesterRange("genap", selectedTahunAjaran);
      return;
    }
    setSelectedSemester("custom");
    const today = new Date();
    const endStr = today.toISOString().split("T")[0];
    const startDateObj = new Date();
    if (type === "1week") {
      startDateObj.setDate(today.getDate() - 6);
    } else if (type === "1month") {
      startDateObj.setDate(today.getDate() - 29);
    }
    const startStr = startDateObj.toISOString().split("T")[0];
    setRekapStartDate(startStr);
    setRekapEndDate(endStr);
  };

  // Get unique classes for dropdown filter
  const classes = useMemo(() => ["Semua", ...Array.from(new Set(students.map((s) => s.kelas)))], [students]);

  // Pre-index records by student NIS and student Name for instant O(1) lookup during general recap
  const generalRecordsByStudentMap = useMemo(() => {
    const map = new Map<string, RekorAbsen[]>();
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const rIso = normalizeDateToISO(r.tanggal);
      if (rekapStartDate && rIso < rekapStartDate) continue;
      if (rekapEndDate && rIso > rekapEndDate) continue;

      const recNis = (r.nis || "").toString().trim();
      if (recNis) {
        const nisKey = `nis_${recNis}`;
        if (!map.has(nisKey)) map.set(nisKey, []);
        map.get(nisKey)!.push(r);

        const numNis = parseInt(recNis, 10);
        if (!isNaN(numNis)) {
          const numKey = `num_${numNis}`;
          if (!map.has(numKey)) map.set(numKey, []);
          map.get(numKey)!.push(r);
        }
      }

      const recNama = (r.nama || "").trim().toLowerCase();
      if (recNama) {
        const nameKey = `name_${recNama}`;
        if (!map.has(nameKey)) map.set(nameKey, []);
        map.get(nameKey)!.push(r);
      }
    }
    return map;
  }, [records, rekapStartDate, rekapEndDate]);

  // Calculate statistics per student with O(1) lookup
  const studentStats = useMemo(() => {
    return students.map((siswa) => {
      const sNis = (siswa.nis || "").toString().trim();
      const sNama = (siswa.nama || "").trim().toLowerCase();

      let studentRecords: RekorAbsen[] = [];
      if (sNis && generalRecordsByStudentMap.has(`nis_${sNis}`)) {
        studentRecords = generalRecordsByStudentMap.get(`nis_${sNis}`)!;
      } else if (sNis && !isNaN(parseInt(sNis, 10)) && generalRecordsByStudentMap.has(`num_${parseInt(sNis, 10)}`)) {
        studentRecords = generalRecordsByStudentMap.get(`num_${parseInt(sNis, 10)}`)!;
      } else if (sNama && generalRecordsByStudentMap.has(`name_${sNama}`)) {
        studentRecords = generalRecordsByStudentMap.get(`name_${sNama}`)!;
      }

      let hadir = 0;
      let sakit = 0;
      let izin = 0;
      let alfa = 0;
      for (let j = 0; j < studentRecords.length; j++) {
        const st = studentRecords[j].status;
        if (st === "Hadir") hadir++;
        else if (st === "Sakit") sakit++;
        else if (st === "Izin") izin++;
        else if (st === "Alfa") alfa++;
      }

      const totalHari = hadir + sakit + izin + alfa;
      const persentase = totalHari > 0 ? ((hadir / totalHari) * 100).toFixed(1) : "0.0";

      return {
        ...siswa,
        hadir,
        sakit,
        izin,
        alfa,
        totalHari,
        persentase,
      };
    });
  }, [students, generalRecordsByStudentMap]);

  // Filter students based on dropdown & search query and filterKelayakan
  const filteredStats = useMemo(() => {
    const q = cleanSearchQuery.toLowerCase();
    return studentStats.filter((stat) => {
      const matchesClass = filterKelas === "Semua" || stat.kelas === filterKelas;
      const matchesSearch = 
        !q ||
        stat.nama.toLowerCase().includes(q) || 
        stat.nis.includes(cleanSearchQuery);
      
      // Filter Kelayakan / Performa Kehadiran
      const pct = parseFloat(stat.persentase);
      let matchesKelayakan = true;
      if (filterKelayakan === "prima") {
        matchesKelayakan = stat.totalHari > 0 && pct >= 85;
      } else if (filterKelayakan === "cukup") {
        matchesKelayakan = stat.totalHari > 0 && pct >= 75 && pct < 85;
      } else if (filterKelayakan === "kurang") {
        matchesKelayakan = stat.totalHari > 0 && pct < 75;
      } else if (filterKelayakan === "evaluasi_70") {
        matchesKelayakan = stat.totalHari > 0 && pct < 70;
      } else if (filterKelayakan === "evaluasi_60") {
        matchesKelayakan = stat.totalHari > 0 && pct < 60;
      } else if (filterKelayakan === "evaluasi_50") {
        matchesKelayakan = stat.totalHari > 0 && pct < 50;
      } else if (filterKelayakan === "alfa") {
        matchesKelayakan = stat.alfa > 0;
      }

      return matchesClass && matchesSearch && matchesKelayakan;
    });
  }, [studentStats, filterKelas, cleanSearchQuery, filterKelayakan]);

  // Filter detailed chronological records with status filter
  const filteredRecords = useMemo(() => {
    const sTerm = historySearch.toLowerCase();
    const targetIso = historyDate ? normalizeDateToISO(historyDate) : "";
    return records.filter((rec) => {
      const matchesClass = historyClass === "Semua" || rec.kelas === historyClass;
      const matchesStatus = historyStatus === "Semua" || rec.status === historyStatus;
      
      const recMapel = rec.mataPelajaran || "Umum";
      const matchesSubject = historySubject === "Semua" || recMapel === historySubject;
      
      const matchesDate = !targetIso || normalizeDateToISO(rec.tanggal) === targetIso;
      
      const matchesSearch = !sTerm ||
        rec.nama.toLowerCase().includes(sTerm) ||
        rec.nis.includes(historySearch) ||
        (rec.keterangan && rec.keterangan.toLowerCase().includes(sTerm));

      return matchesClass && matchesStatus && matchesSubject && matchesDate && matchesSearch;
    });
  }, [records, historyClass, historyStatus, historySubject, historyDate, historySearch]);

  // Calculate live breakdown from records in a single fast pass
  const { historyAlfaCount, historyIzinCount, historySakitCount, historyHadirCount } = useMemo(() => {
    let alfa = 0;
    let izin = 0;
    let sakit = 0;
    let hadir = 0;
    for (let i = 0; i < records.length; i++) {
      const st = records[i].status;
      if (st === "Alfa") alfa++;
      else if (st === "Izin") izin++;
      else if (st === "Sakit") sakit++;
      else if (st === "Hadir") hadir++;
    }
    return { historyAlfaCount: alfa, historyIzinCount: izin, historySakitCount: sakit, historyHadirCount: hadir };
  }, [records]);

  // Calculate high-level statistics for the filtered population
  const totalSiswaTerfilter = filteredStats.length;
  const totalHadirSum = useMemo(() => filteredStats.reduce((acc, curr) => acc + curr.hadir, 0), [filteredStats]);
  const totalRecordsSum = useMemo(() => filteredStats.reduce((acc, curr) => acc + curr.totalHari, 0), [filteredStats]);
  const classAttendanceRate = totalRecordsSum > 0 
    ? ((totalHadirSum / totalRecordsSum) * 100).toFixed(1) 
    : "0.0";

  // Semester Evaluation Counters
  const siswaPrimaCount = useMemo(() => filteredStats.filter((s) => s.totalHari > 0 && parseFloat(s.persentase) >= 85).length, [filteredStats]);
  const siswaCukupCount = useMemo(() => filteredStats.filter((s) => s.totalHari > 0 && parseFloat(s.persentase) >= 75 && parseFloat(s.persentase) < 85).length, [filteredStats]);
  const siswaKurangCount = useMemo(() => filteredStats.filter((s) => (s.totalHari > 0 && parseFloat(s.persentase) < 75) || s.alfa >= 3).length, [filteredStats]);
  const totalSiswaDenganAlfa = useMemo(() => filteredStats.filter((s) => s.alfa > 0).length, [filteredStats]);

  // Trigger Excel Download using sheetjs
  const downloadExcel = () => {
    setIsDownloading(true);
    try {
      const excelData = filteredStats.map((siswa, idx) => {
        const pctNum = parseFloat(siswa.persentase);
        let statusKelayakan = "Belum Ada Data";
        if (siswa.totalHari > 0) {
          if (pctNum >= 85) statusKelayakan = "Sangat Baik (Prima)";
          else if (pctNum >= 75) statusKelayakan = "Baik (Cukup)";
          else if (pctNum < 50) statusKelayakan = "Perlu Evaluasi (< 50%)";
          else if (pctNum < 60) statusKelayakan = "Perlu Evaluasi (< 60%)";
          else if (pctNum < 70) statusKelayakan = "Perlu Evaluasi (< 70%)";
          else statusKelayakan = "Perlu Evaluasi (< 75%)";
        }

        return {
          "No": idx + 1,
          "NIS": siswa.nis,
          "Nama Siswa": siswa.nama,
          "Kelas": siswa.kelas,
          "Hadir": siswa.hadir,
          "Sakit": siswa.sakit,
          "Izin": siswa.izin,
          "Alfa": siswa.alfa,
          "Total Kehadiran": siswa.totalHari,
          "Persentase Kehadiran (%)": `${siswa.persentase}%`,
          "Status Kehadiran Semester": statusKelayakan
        };
      });

      const ws = XLSX.utils.json_to_sheet(excelData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Rekap Presensi Siswa");

      // Set elegant column widths
      ws["!cols"] = [
        { wch: 6 },   // No
        { wch: 15 },  // NIS
        { wch: 30 },  // Nama Siswa
        { wch: 15 },  // Kelas
        { wch: 10 },  // Hadir
        { wch: 10 },  // Sakit
        { wch: 10 },  // Izin
        { wch: 10 },  // Alfa
        { wch: 18 },  // Total Kehadiran
        { wch: 25 },  // Persentase Kehadiran (%)
        { wch: 25 },  // Status Kehadiran Semester
      ];

      const classSuffix = filterKelas === "Semua" ? "Semua_Kelas" : filterKelas;
      const semesterSuffix = selectedSemester === "ganjil"
        ? `_Semester_1_Ganjil_TA_${selectedTahunAjaran.replace('/', '-')}`
        : selectedSemester === "genap"
        ? `_Semester_2_Genap_TA_${selectedTahunAjaran.replace('/', '-')}`
        : (rekapStartDate || rekapEndDate) 
        ? `_Periode_${rekapStartDate || 'Awal'}_sd_${rekapEndDate || 'Akhir'}` 
        : "";
      const fileName = `Rekap_Absensi_Siswa_${classSuffix}${semesterSuffix}_${new Date().toISOString().split("T")[0]}.xlsx`;
      XLSX.writeFile(wb, fileName);
    } catch (error) {
      console.error("Gagal mengunduh Excel:", error);
      alert("Gagal mengunduh file Excel.");
    } finally {
      setIsDownloading(false);
    }
  };

  const printPDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Popup blocker aktif! Mohon izinkan popup untuk mencetak PDF.");
      return;
    }

    const titleStr = `LAPORAN REKAPITULASI PRESENSI SISWA - KELAS ${filterKelas}`;
    const monthsName = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    const dateStr = `${new Date().getDate()} ${monthsName[new Date().getMonth()]} ${new Date().getFullYear()}`;

    let periodeLabel = "Semua Periode";
    if (selectedSemester === "ganjil") {
      periodeLabel = `Semester 1 (Ganjil) TA ${selectedTahunAjaran} (${rekapStartDate} s/d ${rekapEndDate})`;
    } else if (selectedSemester === "genap") {
      periodeLabel = `Semester 2 (Genap) TA ${selectedTahunAjaran} (${rekapStartDate} s/d ${rekapEndDate})`;
    } else if (rekapStartDate && rekapEndDate) {
      periodeLabel = `${rekapStartDate} s/d ${rekapEndDate}`;
    } else if (rekapStartDate) {
      periodeLabel = `Mulai ${rekapStartDate}`;
    } else if (rekapEndDate) {
      periodeLabel = `Sampai ${rekapEndDate}`;
    }

    let rowsHtml = "";
    filteredStats.forEach((siswa, idx) => {
      const pctNum = parseFloat(siswa.persentase);
      let statusBadgeHtml = `<span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; background-color: #f1f5f9; color: #64748b;">-</span>`;
      if (siswa.totalHari > 0) {
        if (pctNum >= 85) {
          statusBadgeHtml = `<span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; background-color: #dcfce7; color: #15803d;">Prima (≥85%)</span>`;
        } else if (pctNum >= 75) {
          statusBadgeHtml = `<span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; background-color: #dbeafe; color: #1e40af;">Cukup</span>`;
        } else if (pctNum < 50) {
          statusBadgeHtml = `<span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; background-color: #fee2e2; color: #991b1b;">Evaluasi (&lt;50%)</span>`;
        } else if (pctNum < 60) {
          statusBadgeHtml = `<span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; background-color: #ffedd5; color: #9a3412;">Evaluasi (&lt;60%)</span>`;
        } else if (pctNum < 70) {
          statusBadgeHtml = `<span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; background-color: #fef3c7; color: #92400e;">Evaluasi (&lt;70%)</span>`;
        } else {
          statusBadgeHtml = `<span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: bold; background-color: #fee2e2; color: #b91c1c;">Perlu Evaluasi (&lt;75%)</span>`;
        }
      }

      rowsHtml += `
        <tr>
          <td style="border: 1px solid #cbd5e1; padding: 8px; text-align: center; font-size: 11px;">${idx + 1}</td>
          <td style="border: 1px solid #cbd5e1; padding: 8px; font-family: monospace; font-size: 11px; text-align: center;">${siswa.nis}</td>
          <td style="border: 1px solid #cbd5e1; padding: 8px; font-weight: bold; font-size: 11px; text-align: left;">
            <div>${siswa.nama}</div>
            <div style="font-size: 9px; color: #64748b; font-weight: normal; margin-top: 2px;">Kelas: ${siswa.kelas}</div>
          </td>
          <td style="border: 1px solid #cbd5e1; padding: 8px; text-align: center; font-weight: bold; color: #16a34a; font-size: 11px;">${siswa.hadir}</td>
          <td style="border: 1px solid #cbd5e1; padding: 8px; text-align: center; font-weight: bold; color: #d97706; font-size: 11px;">${siswa.sakit}</td>
          <td style="border: 1px solid #cbd5e1; padding: 8px; text-align: center; font-weight: bold; color: #2563eb; font-size: 11px;">${siswa.izin}</td>
          <td style="border: 1px solid #cbd5e1; padding: 8px; text-align: center; font-weight: bold; color: #dc2626; font-size: 11px;">${siswa.alfa}</td>
          <td style="border: 1px solid #cbd5e1; padding: 8px; text-align: center; font-weight: bold; background-color: #f8fafc; font-size: 11px;">${siswa.totalHari}</td>
          <td style="border: 1px solid #cbd5e1; padding: 8px; text-align: center; font-weight: bold; background-color: #eff6ff; color: #1e40af; font-size: 11px;">
            <div>${siswa.persentase}%</div>
            <div style="margin-top: 3px;">${statusBadgeHtml}</div>
          </td>
        </tr>
      `;
    });

    printWindow.document.write(`
      <html>
        <head>
          <title>${titleStr}</title>
          <style>
            body { font-family: 'Inter', system-ui, -apple-system, sans-serif; padding: 30px; color: #1e293b; line-height: 1.4; }
            .header-container { display: flex; align-items: center; justify-content: space-between; border-bottom: 4px double #1e293b; padding-bottom: 15px; margin-bottom: 25px; }
            .logo-placeholder { width: 65px; height: 65px; object-fit: contain; }
            .kop-text { flex-grow: 1; text-align: center; }
            .kop-text h1 { margin: 0; font-size: 18px; text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px; }
            .kop-text p { margin: 3px 0; font-size: 10px; color: #475569; }
            .report-title { text-align: center; margin-bottom: 25px; }
            .report-title h2 { margin: 0; font-size: 15px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
            .report-title p { margin: 5px 0 0 0; font-size: 11px; color: #64748b; font-family: monospace; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th { border: 1px solid #1e293b; padding: 10px; font-weight: bold; font-size: 11px; text-transform: uppercase; background-color: #f1f5f9; text-align: center; }
            td { border: 1px solid #cbd5e1; padding: 10px; }
            .footer-sig { display: flex; justify-content: space-between; margin-top: 50px; page-break-inside: avoid; }
            .sig-box { text-align: center; width: 230px; font-size: 11px; }
            .sig-space { height: 70px; }
            .sig-name { font-weight: bold; text-decoration: underline; margin-bottom: 2px; }
            @media print {
              body { padding: 0; }
              @page { size: portrait; margin: 1.2cm; }
            }
          </style>
        </head>
        <body onload="window.print()">
          <div class="header-container">
            ${branding.logoUrl ? `<img class="logo-placeholder" src="${branding.logoUrl}" referrerPolicy="no-referrer" />` : `<div style="width: 65px; height: 65px; display: flex; align-items: center; justify-content: center;"><svg style="width: 50px; height: 50px; color: #1e293b;" fill="currentColor" viewBox="0 0 24 24"><path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3z"/><path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z"/></svg></div>`}
            <div class="kop-text">
              ${branding.kopYayasan ? `<p style="font-weight: bold; text-transform: uppercase; font-size: 11px; letter-spacing: 1px;">${branding.kopYayasan}</p>` : ""}
              <h1>${branding.kopSekolah || branding.schoolName}</h1>
              ${branding.kopNpsn ? `<p style="font-weight: 600;">${branding.kopNpsn}</p>` : ""}
              ${branding.kopAlamat ? `<p>${branding.kopAlamat}</p>` : ""}
              ${branding.kopKontak ? `<p style="font-style: italic; color: #64748b;">${branding.kopKontak}</p>` : ""}
            </div>
            <div style="width: 65px;"></div>
          </div>

          <div class="report-title">
            <h2>LAPORAN REKAPITULASI PRESENSI SISWA</h2>
            <p>Periode: ${periodeLabel} • Tanggal Cetak: ${new Date().toLocaleString("id-ID")} • Status Data: Terverifikasi</p>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 40px;">No</th>
                <th style="width: 90px;">NIS</th>
                <th style="text-align: left;">Nama Siswa</th>
                <th style="width: 65px; color: #16a34a;">Hadir</th>
                <th style="width: 65px; color: #d97706;">Sakit</th>
                <th style="width: 65px; color: #2563eb;">Izin</th>
                <th style="width: 65px; color: #dc2626;">Alfa</th>
                <th style="width: 90px;">Total Kehadiran</th>
                <th style="width: 100px;">Kehadiran</th>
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
              <p class="sig-name">${kepsekNama || `Kepala Sekolah ${branding.schoolName}`}</p>
              <p style="font-size: 10px; color: #64748b; margin-top: -8px;">${kepsekNip || 'NIP. ..................................'}</p>
            </div>
            
            <div class="sig-box">
              <p>${(branding as any)?.kotaSurat || "Sampang"}, ${dateStr}</p>
              <p style="font-weight: bold; margin-top: -5px;">Petugas Absensi</p>
              <div class="sig-space"></div>
              <p class="sig-name">Admin Presensi Mandiri</p>
              <p style="font-size: 10px; color: #64748b; margin-top: -8px;">NIP. ..................................</p>
            </div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Monthly statistics calculations
  const daysInMonth = useMemo(() => {
    const year = parseInt(selectedYear, 10);
    const month = parseInt(selectedMonth, 10);
    return new Date(year, month, 0).getDate();
  }, [selectedYear, selectedMonth]);

  const dayNumbers = useMemo(() => Array.from({ length: daysInMonth }, (_, i) => i + 1), [daysInMonth]);
  const jamSlots: ("J1" | "J2" | "J3")[] = ["J1", "J2", "J3"];

  // Pre-calculate Sundays set for O(1) cell background lookup without repeated Date construction
  const sundaysSet = useMemo(() => {
    const set = new Set<number>();
    const y = parseInt(selectedYear, 10);
    const m = parseInt(selectedMonth, 10) - 1;
    for (let d = 1; d <= daysInMonth; d++) {
      if (new Date(y, m, d).getDay() === 0) set.add(d);
    }
    return set;
  }, [selectedYear, selectedMonth, daysInMonth]);

  // Helper to map a student's monthly records into { [day: number]: { J1?: RekorAbsen; J2?: RekorAbsen; J3?: RekorAbsen } }
  const buildDayJamMap = (studentMonthlyRecords: RekorAbsen[]) => {
    const dayJamMap: { [day: number]: { J1?: RekorAbsen; J2?: RekorAbsen; J3?: RekorAbsen } } = {};

    studentMonthlyRecords.forEach((r) => {
      const parsed = parseRecordDate(r.tanggal);
      if (!parsed) return;
      const d = parsed.day;
      if (!dayJamMap[d]) {
        dayJamMap[d] = {};
      }

      const jam: "J1" | "J2" | "J3" = r.jamKe === "J2" ? "J2" : r.jamKe === "J3" ? "J3" : "J1";
      // The latest record is the authoritative status (allows real-time instant updates between Hadir, Sakit, Izin, Alfa)
      dayJamMap[d][jam] = r;
    });

    return dayJamMap;
  };

  // Helper to compute daily aggregated status for 1-column mode
  const getDailyAggregatedStatus = (jamObj?: { J1?: RekorAbsen; J2?: RekorAbsen; J3?: RekorAbsen }) => {
    if (!jamObj) {
      return { status: "-" as const, code: "-", badgeBg: "", textColor: "text-gray-300 font-normal", tooltipText: "Belum ada data" };
    }

    const s1 = jamObj.J1?.status;
    const s2 = jamObj.J2?.status;
    const s3 = jamObj.J3?.status;
    const statuses = [s1, s2, s3].filter(Boolean) as StatusKehadiran[];

    if (statuses.length === 0) {
      return { status: "-" as const, code: "-", badgeBg: "", textColor: "text-gray-300 font-normal", tooltipText: "Belum ada data" };
    }

    const tooltipText = `J1: ${s1 || "-"} • J2: ${s2 || "-"} • J3: ${s3 || "-"}`;

    // Standard school priority: Alfa > Sakit > Izin > Hadir
    let finalStatus: StatusKehadiran = "Hadir";
    if (statuses.includes("Alfa")) {
      finalStatus = "Alfa";
    } else if (statuses.includes("Sakit")) {
      finalStatus = "Sakit";
    } else if (statuses.includes("Izin")) {
      finalStatus = "Izin";
    } else if (statuses.includes("Hadir")) {
      finalStatus = "Hadir";
    }

    let code = "-";
    let textColor = "text-gray-300 font-normal text-[9px]";
    let badgeBg = "";

    if (finalStatus === "Alfa") {
      code = "A";
      textColor = "text-red-700 font-black text-[10px] sm:text-[11px]";
      badgeBg = "bg-red-50/90";
    } else if (finalStatus === "Sakit") {
      code = "S";
      textColor = "text-amber-700 font-black text-[10px] sm:text-[11px]";
      badgeBg = "bg-amber-50/90";
    } else if (finalStatus === "Izin") {
      code = "I";
      textColor = "text-blue-700 font-black text-[10px] sm:text-[11px]";
      badgeBg = "bg-blue-50/90";
    } else if (finalStatus === "Hadir") {
      code = "H";
      textColor = "text-emerald-700 font-black text-[10px] sm:text-[11px]";
      badgeBg = "bg-emerald-50/80";
    }

    return { status: finalStatus, code, badgeBg, textColor, tooltipText };
  };

  const printMonthlyPDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Popup blocker aktif! Mohon izinkan popup browser Anda untuk mencetak PDF.");
      return;
    }

    const isSingleCol = rekapKolomMode === "1_kolom";
    const selectedMonthLabel = listBulan.find(b => b.value === selectedMonth)?.label || selectedMonth;
    const modeLabel = isSingleCol ? "(1 KOLOM PER TANGGAL)" : "(3 KOLOM: J1, J2, J3)";
    const titleStr = `REKAP ABSENSI BULANAN SISWA ${modeLabel} - BULAN ${selectedMonthLabel.toUpperCase()} ${selectedYear}`;
    const dateStr = `${new Date().getDate()} ${selectedMonthLabel} ${selectedYear}`;

    let dayHeaderRow1Html = "";
    let dayHeaderRow2Html = "";

    if (isSingleCol) {
      dayNumbers.forEach((d) => {
        dayHeaderRow1Html += `<th rowspan="2" style="border: 1px solid #475569; padding: 2.5px 1px; text-align: center; font-size: 8px; background-color: #f1f5f9; font-weight: 800; min-width: 15px;">${d}</th>`;
      });
      dayHeaderRow1Html += `<th colspan="4" style="border: 1px solid #475569; padding: 2px 1px; text-align: center; font-size: 8px; background-color: #e2e8f0; font-weight: 800;">Jumlah Hari</th>`;
      dayHeaderRow1Html += `<th rowspan="2" style="border: 1px solid #475569; padding: 2px 1px; text-align: center; font-size: 8px; background-color: #e2e8f0; font-weight: 800; min-width: 25px;">Total</th>`;
      dayHeaderRow1Html += `<th rowspan="2" style="border: 1px solid #475569; padding: 2px 1px; text-align: center; font-size: 8px; background-color: #eff6ff; color: #1e40af; font-weight: 800; min-width: 28px;">%</th>`;

      dayHeaderRow2Html = `
        <th style="border: 1px solid #94a3b8; padding: 1.5px 0.5px; text-align: center; font-size: 7px; width: 15px; background-color: #f0fdf4; color: #15803d; font-weight: 900;">H</th>
        <th style="border: 1px solid #94a3b8; padding: 1.5px 0.5px; text-align: center; font-size: 7px; width: 15px; background-color: #fffbeb; color: #b45309; font-weight: 900;">S</th>
        <th style="border: 1px solid #94a3b8; padding: 1.5px 0.5px; text-align: center; font-size: 7px; width: 15px; background-color: #eff6ff; color: #1d4ed8; font-weight: 900;">I</th>
        <th style="border: 1px solid #94a3b8; padding: 1.5px 0.5px; text-align: center; font-size: 7px; width: 15px; background-color: #fef2f2; color: #b91c1c; font-weight: 900;">A</th>
      `;
    } else {
      dayNumbers.forEach((d) => {
        dayHeaderRow1Html += `<th colspan="3" style="border: 1px solid #475569; padding: 2px 1px; text-align: center; font-size: 7.5px; background-color: #e2e8f0; font-weight: 800;">${d}</th>`;
        dayHeaderRow2Html += `
          <th style="border: 1px solid #94a3b8; padding: 1.5px 0.5px; text-align: center; font-size: 6.5px; width: 11px; background-color: #f8fafc;">J1</th>
          <th style="border: 1px solid #94a3b8; padding: 1.5px 0.5px; text-align: center; font-size: 6.5px; width: 11px; background-color: #f8fafc;">J2</th>
          <th style="border: 1px solid #94a3b8; border-right: 1.5px solid #475569; padding: 1.5px 0.5px; text-align: center; font-size: 6.5px; width: 11px; background-color: #f8fafc;">J3</th>
        `;
      });
      dayHeaderRow1Html += `<th colspan="4" style="border: 1px solid #475569; padding: 2px 1px; text-align: center; font-size: 7.5px; background-color: #e2e8f0; font-weight: 800;">Jumlah Sesi</th>`;
      dayHeaderRow1Html += `<th rowspan="2" style="border: 1px solid #475569; padding: 2px 1px; text-align: center; font-size: 7.5px; background-color: #e2e8f0; font-weight: 800; min-width: 25px;">Total</th>`;
      dayHeaderRow1Html += `<th rowspan="2" style="border: 1px solid #475569; padding: 2px 1px; text-align: center; font-size: 7.5px; background-color: #eff6ff; color: #1e40af; font-weight: 800; min-width: 28px;">%</th>`;

      dayHeaderRow2Html += `
        <th style="border: 1px solid #94a3b8; padding: 1.5px 0.5px; text-align: center; font-size: 6.5px; width: 13px; background-color: #f0fdf4; color: #15803d; font-weight: 900;">H</th>
        <th style="border: 1px solid #94a3b8; padding: 1.5px 0.5px; text-align: center; font-size: 6.5px; width: 13px; background-color: #fffbeb; color: #b45309; font-weight: 900;">S</th>
        <th style="border: 1px solid #94a3b8; padding: 1.5px 0.5px; text-align: center; font-size: 6.5px; width: 13px; background-color: #eff6ff; color: #1d4ed8; font-weight: 900;">I</th>
        <th style="border: 1px solid #94a3b8; padding: 1.5px 0.5px; text-align: center; font-size: 6.5px; width: 13px; background-color: #fef2f2; color: #b91c1c; font-weight: 900;">A</th>
      `;
    }

    // Generate rows
    let rowsHtml = "";
    filteredMonthlyStats.forEach((siswa, idx) => {
      const dayJamMap = siswa.dayJamMap;

      let dayCellsHtml = "";
      if (isSingleCol) {
        dayNumbers.forEach((d) => {
          const daily = getDailyAggregatedStatus(dayJamMap[d]);
          let color = "#cbd5e1";
          let bg = "transparent";

          if (daily.status === "Hadir") { color = "#15803d"; bg = "#dcfce7"; }
          else if (daily.status === "Sakit") { color = "#b45309"; bg = "#fef3c7"; }
          else if (daily.status === "Izin") { color = "#1d4ed8"; bg = "#dbeafe"; }
          else if (daily.status === "Alfa") { color = "#b91c1c"; bg = "#fee2e2"; }

          dayCellsHtml += `<td style="border: 1px solid #cbd5e1; padding: 2px 0.5px; text-align: center; font-size: 7.5px; font-weight: bold; color: ${color}; background-color: ${bg};">${daily.code}</td>`;
        });

        rowsHtml += `
          <tr>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-size: 7.5px;">${idx + 1}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 4px; font-weight: bold; font-size: 7.5px; text-align: left; white-space: nowrap;">
              <div>${siswa.nama}</div>
              <div style="font-size: 6.5px; color: #64748b; font-weight: normal;">${siswa.nis} • ${siswa.kelas}</div>
            </td>
            ${dayCellsHtml}
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; color: #15803d; background-color: #f0fdf4; font-size: 7.5px;">${siswa.dayCountHadir}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; color: #b45309; background-color: #fffbeb; font-size: 7.5px;">${siswa.dayCountSakit}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; color: #1d4ed8; background-color: #eff6ff; font-size: 7.5px;">${siswa.dayCountIzin}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; color: #b91c1c; background-color: #fef2f2; font-size: 7.5px;">${siswa.dayCountAlfa}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; background-color: #f8fafc; font-size: 7.5px;">${siswa.dayCountTotal}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; background-color: #eff6ff; color: #1e40af; font-size: 7.5px;">${siswa.dayCountPersentase}%</td>
          </tr>
        `;
      } else {
        dayNumbers.forEach((d) => {
          jamSlots.forEach((jam) => {
            const st = dayJamMap[d]?.[jam]?.status;
            let code = "-";
            let color = "#cbd5e1";
            let bg = "transparent";

            if (st === "Hadir") { code = "H"; color = "#15803d"; bg = "#dcfce7"; }
            else if (st === "Sakit") { code = "S"; color = "#b45309"; bg = "#fef3c7"; }
            else if (st === "Izin") { code = "I"; color = "#1d4ed8"; bg = "#dbeafe"; }
            else if (st === "Alfa") { code = "A"; color = "#b91c1c"; bg = "#fee2e2"; }

            const rightBorder = jam === "J3" ? "border-right: 1.5px solid #475569;" : "";
            dayCellsHtml += `<td style="border: 1px solid #cbd5e1; ${rightBorder} padding: 1.5px 0.5px; text-align: center; font-size: 6.5px; font-weight: bold; color: ${color}; background-color: ${bg};">${code}</td>`;
          });
        });

        rowsHtml += `
          <tr>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-size: 7.5px;">${idx + 1}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 4px; font-weight: bold; font-size: 7.5px; text-align: left; white-space: nowrap;">
              <div>${siswa.nama}</div>
              <div style="font-size: 6.5px; color: #64748b; font-weight: normal;">${siswa.nis} • ${siswa.kelas}</div>
            </td>
            ${dayCellsHtml}
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; color: #15803d; background-color: #f0fdf4; font-size: 7.5px;">${siswa.hadir}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; color: #b45309; background-color: #fffbeb; font-size: 7.5px;">${siswa.sakit}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; color: #1d4ed8; background-color: #eff6ff; font-size: 7.5px;">${siswa.izin}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; color: #b91c1c; background-color: #fef2f2; font-size: 7.5px;">${siswa.alfa}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; background-color: #f8fafc; font-size: 7.5px;">${siswa.totalHari}</td>
            <td style="border: 1px solid #94a3b8; padding: 3px 2px; text-align: center; font-weight: bold; background-color: #eff6ff; color: #1e40af; font-size: 7.5px;">${siswa.persentase}%</td>
          </tr>
        `;
      }
    });

    const waliGuru = teachersList.find(t => 
      t.jabatan && t.jabatan.toLowerCase().includes("wali kelas") && (rekapBulananClass === "Semua" || t.jabatan.toLowerCase().includes(rekapBulananClass.toLowerCase()))
    ) || teachersList.find(t => t.jabatan && t.jabatan.toLowerCase().includes("wali kelas"));

    const waliNama = waliGuru ? waliGuru.nama : "Wali Kelas " + (rekapBulananClass === "Semua" ? "Siswa" : rekapBulananClass);
    const waliNip = waliGuru ? `NIP. ${waliGuru.nip}` : "NIP. ..................................";

    printWindow.document.write(`
      <html>
        <head>
          <title>${titleStr}</title>
          <style>
            @page { size: landscape; margin: 0.5cm; }
            body { font-family: 'Inter', system-ui, -apple-system, sans-serif; padding: 8px; color: #0f172a; line-height: 1.25; }
            .header-container { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px double #0f172a; padding-bottom: 8px; margin-bottom: 8px; }
            .logo-placeholder { width: 48px; height: 48px; object-fit: contain; }
            .kop-text { flex-grow: 1; text-align: center; }
            .kop-text h1 { margin: 0; font-size: 14px; text-transform: uppercase; font-weight: 900; letter-spacing: 0.5px; }
            .kop-text p { margin: 1px 0; font-size: 8.5px; color: #334155; }
            .report-title { text-align: center; margin-bottom: 8px; }
            .report-title h2 { margin: 0; font-size: 12px; font-weight: 800; text-transform: uppercase; text-decoration: underline; }
            .report-title p { margin: 2px 0 0 0; font-size: 8.5px; color: #475569; font-weight: 600; }
            .legend { display: flex; gap: 12px; justify-content: center; font-size: 8px; margin-bottom: 6px; font-weight: bold; }
            table { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 7px; }
            th { border: 1px solid #0f172a; padding: 2px; font-weight: bold; text-transform: uppercase; background-color: #f1f5f9; text-align: center; }
            td { border: 1px solid #cbd5e1; }
            .footer-sig { display: flex; justify-content: space-between; margin-top: 18px; page-break-inside: avoid; }
            .sig-box { text-align: center; width: 200px; font-size: 9px; }
            .sig-space { height: 42px; }
            .sig-name { font-weight: bold; text-decoration: underline; margin-bottom: 2px; }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body onload="window.print()">
          <div class="header-container">
            ${branding.logoUrl ? `<img class="logo-placeholder" src="${branding.logoUrl}" referrerPolicy="no-referrer" />` : `<div style="width: 48px; height: 48px; display: flex; align-items: center; justify-content: center;"><svg style="width: 40px; height: 40px; color: #0f172a;" fill="currentColor" viewBox="0 0 24 24"><path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3z"/><path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z"/></svg></div>`}
            <div class="kop-text">
              ${branding.kopYayasan ? `<p style="font-weight: bold; text-transform: uppercase; font-size: 9px; letter-spacing: 1px;">${branding.kopYayasan}</p>` : ""}
              <h1>${branding.kopSekolah || branding.schoolName}</h1>
              ${branding.kopNpsn ? `<p style="font-weight: 600;">${branding.kopNpsn}</p>` : ""}
              ${branding.kopAlamat ? `<p>${branding.kopAlamat}</p>` : ""}
              ${branding.kopKontak ? `<p style="font-style: italic; color: #64748b;">${branding.kopKontak}</p>` : ""}
            </div>
            <div style="width: 48px;"></div>
          </div>

          <div class="report-title">
            <h2>REKAPITULASI PRESENSI BULANAN SISWA (J1 - J3)</h2>
            <p>PERIODE: BULAN ${selectedMonthLabel.toUpperCase()} ${selectedYear} • KELAS: ${rekapBulananClass.toUpperCase()} • MAPEL: ${rekapBulananSubject.toUpperCase()}</p>
          </div>

          <div class="legend">
            <span>KETERANGAN:</span>
            <span>[J1-J3] JAM KE 1 - 3</span>
            <span style="color: #15803d;">[H] HADIR</span>
            <span style="color: #b45309;">[S] SAKIT</span>
            <span style="color: #1d4ed8;">[I] IZIN</span>
            <span style="color: #b91c1c;">[A] ALFA</span>
            <span style="color: #94a3b8;">[-] KOSONG</span>
          </div>

          <table>
            <thead>
              <tr>
                <th rowspan="2" style="width: 18px;">No</th>
                <th rowspan="2" style="text-align: left; min-width: 110px;">Nama Siswa</th>
                ${dayHeaderRow1Html}
                <th colspan="4" style="background-color: #e2e8f0;">Jumlah</th>
                <th rowspan="2" style="width: 24px; background-color: #f8fafc;">Total</th>
                <th rowspan="2" style="width: 28px; background-color: #eff6ff;">%</th>
              </tr>
              <tr>
                ${dayHeaderRow2Html}
                <th style="width: 16px; color: #15803d; background-color: #f0fdf4; font-size: 7px;">H</th>
                <th style="width: 16px; color: #b45309; background-color: #fffbeb; font-size: 7px;">S</th>
                <th style="width: 16px; color: #1d4ed8; background-color: #eff6ff; font-size: 7px;">I</th>
                <th style="width: 16px; color: #b91c1c; background-color: #fef2f2; font-size: 7px;">A</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div class="footer-sig">
            <div class="sig-box">
              <p>Mengetahui,</p>
              <p style="font-weight: bold; margin-top: -3px;">Kepala Sekolah</p>
              <div class="sig-space"></div>
              <p class="sig-name">${kepsekNama || `Kepala Sekolah ${branding.schoolName}`}</p>
              <p style="font-size: 8px; color: #64748b; margin-top: -5px;">${kepsekNip || 'NIP. ..................................'}</p>
            </div>
            
            <div class="sig-box">
              <p>${(branding as any)?.kotaSurat || "Sampang"}, ${dateStr}</p>
              <p style="font-weight: bold; margin-top: -3px;">Wali Kelas / Petugas Absensi</p>
              <div class="sig-space"></div>
              <p class="sig-name">${waliNama}</p>
              <p style="font-size: 8px; color: #64748b; margin-top: -5px;">${waliNip}</p>
            </div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const todayObj = new Date();
  const todayDayNum = todayObj.getDate().toString();
  const currentMonthStr = String(todayObj.getMonth() + 1).padStart(2, "0");
  const currentYearStr = todayObj.getFullYear().toString();

  const effectiveDayFilter = useMemo(() => {
    return rekapBulananDay === "hari_ini" 
      ? (selectedMonth === currentMonthStr && selectedYear === currentYearStr ? todayDayNum : todayDayNum)
      : rekapBulananDay;
  }, [rekapBulananDay, selectedMonth, currentMonthStr, selectedYear, currentYearStr, todayDayNum]);

  // High-performance single-pass pre-indexed map for selected month & year (O(M) single pass)
  const monthlyRecordsByStudentMap = useMemo(() => {
    const map = new Map<string, RekorAbsen[]>();
    const selMapel = (rekapBulananSubject || "Semua").trim().toLowerCase();

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const parsed = parseRecordDate(r.tanggal);
      if (!parsed || parsed.year !== selectedYear || parsed.month !== selectedMonth) continue;

      if (selMapel !== "semua") {
        const recMapel = (r.mataPelajaran || "Umum").trim().toLowerCase();
        if (recMapel !== selMapel) continue;
      }

      const recNis = (r.nis || "").toString().trim();
      if (recNis) {
        const nisKey = `nis_${recNis}`;
        if (!map.has(nisKey)) map.set(nisKey, []);
        map.get(nisKey)!.push(r);

        const numNis = parseInt(recNis, 10);
        if (!isNaN(numNis)) {
          const numKey = `num_${numNis}`;
          if (!map.has(numKey)) map.set(numKey, []);
          map.get(numKey)!.push(r);
        }
      }

      const recNama = (r.nama || "").trim().toLowerCase();
      if (recNama) {
        const nameKey = `name_${recNama}`;
        if (!map.has(nameKey)) map.set(nameKey, []);
        map.get(nameKey)!.push(r);
      }
    }
    return map;
  }, [records, selectedYear, selectedMonth, rekapBulananSubject]);

  const monthlyStudentStats = useMemo(() => {
    return students.map((siswa) => {
      const studentNis = (siswa.nis || "").toString().trim();
      const studentNama = (siswa.nama || "").trim().toLowerCase();

      let studentAllMonthlyRecords: RekorAbsen[] = [];
      if (studentNis && monthlyRecordsByStudentMap.has(`nis_${studentNis}`)) {
        studentAllMonthlyRecords = monthlyRecordsByStudentMap.get(`nis_${studentNis}`)!;
      } else if (studentNis && !isNaN(parseInt(studentNis, 10)) && monthlyRecordsByStudentMap.has(`num_${parseInt(studentNis, 10)}`)) {
        studentAllMonthlyRecords = monthlyRecordsByStudentMap.get(`num_${parseInt(studentNis, 10)}`)!;
      } else if (studentNama && monthlyRecordsByStudentMap.has(`name_${studentNama}`)) {
        studentAllMonthlyRecords = monthlyRecordsByStudentMap.get(`name_${studentNama}`)!;
      }

      // Build full month day-jam map for 31-day table, PDF, and Excel (authoritative real-time data)
      const dayJamMap = buildDayJamMap(studentAllMonthlyRecords);

      let hadir = 0;
      let sakit = 0;
      let izin = 0;
      let alfa = 0;

      Object.values(dayJamMap).forEach((jamObj) => {
        jamSlots.forEach((jam) => {
          const st = jamObj[jam]?.status;
          if (st === "Hadir") hadir++;
          else if (st === "Sakit") sakit++;
          else if (st === "Izin") izin++;
          else if (st === "Alfa") alfa++;
        });
      });
      
      const totalHari = hadir + sakit + izin + alfa;
      const persentase = totalHari > 0 ? ((hadir / totalHari) * 100).toFixed(1) : "0.0";

      let dayHadir = 0;
      let daySakit = 0;
      let dayIzin = 0;
      let dayAlfa = 0;
      if (effectiveDayFilter !== "semua") {
        const targetDay = parseInt(effectiveDayFilter, 10);
        const jamObj = dayJamMap[targetDay];
        if (jamObj) {
          jamSlots.forEach((jam) => {
            const st = jamObj[jam]?.status;
            if (st === "Hadir") dayHadir++;
            else if (st === "Sakit") daySakit++;
            else if (st === "Izin") dayIzin++;
            else if (st === "Alfa") dayAlfa++;
          });
        }
      }

      let dayCountHadir = 0;
      let dayCountSakit = 0;
      let dayCountIzin = 0;
      let dayCountAlfa = 0;
      dayNumbers.forEach((d) => {
        const daily = getDailyAggregatedStatus(dayJamMap[d]);
        if (daily.status === "Hadir") dayCountHadir++;
        else if (daily.status === "Sakit") dayCountSakit++;
        else if (daily.status === "Izin") dayCountIzin++;
        else if (daily.status === "Alfa") dayCountAlfa++;
      });
      const dayCountTotal = dayCountHadir + dayCountSakit + dayCountIzin + dayCountAlfa;
      const dayCountPersentase = dayCountTotal > 0 ? ((dayCountHadir / dayCountTotal) * 100).toFixed(1) : "0.0";
      
      return {
        ...siswa,
        hadir,
        sakit,
        izin,
        alfa,
        totalHari,
        persentase,
        dayHadir,
        daySakit,
        dayIzin,
        dayAlfa,
        dayCountHadir,
        dayCountSakit,
        dayCountIzin,
        dayCountAlfa,
        dayCountTotal,
        dayCountPersentase,
        studentMonthlyRecords: studentAllMonthlyRecords,
        dayJamMap,
      };
    });
  }, [students, monthlyRecordsByStudentMap, effectiveDayFilter, dayNumbers]);

  const filteredMonthlyStats = useMemo(() => {
    const sTerm = rekapBulananSearch.trim().toLowerCase();
    return monthlyStudentStats.filter((stat) => {
      const matchesClass = rekapBulananClass === "Semua" || stat.kelas === rekapBulananClass;
      const matchesSearch = 
        !sTerm ||
        stat.nama.toLowerCase().includes(sTerm) || 
        stat.nis.includes(rekapBulananSearch);
      return matchesClass && matchesSearch;
    });
  }, [monthlyStudentStats, rekapBulananClass, rekapBulananSearch]);

  const totalMonthlyHadirSum = useMemo(() => {
    return rekapKolomMode === "1_kolom"
      ? filteredMonthlyStats.reduce((acc, curr) => acc + curr.dayCountHadir, 0)
      : filteredMonthlyStats.reduce((acc, curr) => acc + curr.hadir, 0);
  }, [rekapKolomMode, filteredMonthlyStats]);

  const totalMonthlyRecordsSum = useMemo(() => {
    return rekapKolomMode === "1_kolom"
      ? filteredMonthlyStats.reduce((acc, curr) => acc + curr.dayCountTotal, 0)
      : filteredMonthlyStats.reduce((acc, curr) => acc + curr.totalHari, 0);
  }, [rekapKolomMode, filteredMonthlyStats]);

  const monthlyAttendanceRate = totalMonthlyRecordsSum > 0 
    ? ((totalMonthlyHadirSum / totalMonthlyRecordsSum) * 100).toFixed(1) 
    : "0.0";

  // Directly change attendance from column/cell
  const handleUpdateCellAttendance = (newStatus: StatusKehadiran | "KOSONG") => {
    if (!editingCell) return;
    const { siswa, day, targetJam, selectedSubject } = editingCell;
    const dayStr = String(day).padStart(2, "0");
    const tanggalStr = `${selectedYear}-${selectedMonth}-${dayStr}`;
    const timeNow = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

    const jamsToUpdate: ("J1" | "J2" | "J3")[] = 
      targetJam === "ALL" 
        ? ["J1", "J2", "J3"] 
        : [targetJam as "J1" | "J2" | "J3"];

    if (newStatus === "KOSONG") {
      jamsToUpdate.forEach((j) => {
        onDeleteRecord(tanggalStr, siswa.nis, undefined, j);
      });
      setCellEditNotice(`✓ Data presensi ${siswa.nama} (Tgl ${day}) telah dikosongkan.`);
    } else {
      const recordsToSave: RekorAbsen[] = jamsToUpdate.map((j) => {
        const existingForSlot = records.find(
          (r) => 
            normalizeDateToISO(r.tanggal) === tanggalStr &&
            (r.nis || "").trim() === (siswa.nis || "").trim() &&
            (r.jamKe || "J1") === j
        );

        return {
          tanggal: tanggalStr,
          nis: siswa.nis,
          nama: siswa.nama,
          kelas: siswa.kelas,
          status: newStatus,
          metode: "Manual",
          waktu: existingForSlot?.waktu || timeNow,
          mataPelajaran: selectedSubject || existingForSlot?.mataPelajaran || (rekapBulananSubject !== "Semua" ? rekapBulananSubject : "Umum"),
          jamKe: j,
          keterangan: `Diubah langsung via Rekap Bulanan (${newStatus})`,
          updatedAt: Date.now(),
        };
      });

      if (onSaveAttendance) {
        onSaveAttendance(recordsToSave, true);
      } else if (onRecordsUpdated) {
        const updated = [...records];
        recordsToSave.forEach((nr) => {
          const idx = updated.findIndex(
            (r) => 
              normalizeDateToISO(r.tanggal) === nr.tanggal &&
              (r.nis || "").trim() === (nr.nis || "").trim() &&
              (r.jamKe || "J1") === (nr.jamKe || "J1")
          );
          if (idx >= 0) updated[idx] = nr;
          else updated.push(nr);
        });
        onRecordsUpdated(updated);
      }

      const scopeLabel = targetJam === "ALL" ? "semua sesi jam" : targetJam;
      setCellEditNotice(`✓ Presensi ${siswa.nama} tgl ${day} (${scopeLabel}) diubah menjadi ${newStatus}!`);
    }

    setEditingCell(null);
    setTimeout(() => {
      setCellEditNotice("");
    }, 4000);
  };

  // Navigation helpers for cell editor modal
  const handleNavigateStudent = (direction: "prev" | "next") => {
    if (!editingCell) return;
    const currentIdx = filteredMonthlyStats.findIndex((s) => s.nis === editingCell.siswa.nis);
    if (currentIdx === -1) return;
    const nextIdx = direction === "next" ? currentIdx + 1 : currentIdx - 1;
    if (nextIdx < 0 || nextIdx >= filteredMonthlyStats.length) return;
    const nextSiswa = filteredMonthlyStats[nextIdx];
    
    const dayJam = nextSiswa.dayJamMap[editingCell.day];
    let nextStatus: StatusKehadiran | "-" = "-";
    let existingRec: RekorAbsen | undefined = undefined;
    if (editingCell.jam) {
      existingRec = dayJam?.[editingCell.jam];
      nextStatus = existingRec?.status || "-";
    } else {
      const daily = getDailyAggregatedStatus(dayJam);
      nextStatus = daily.status;
    }

    setEditingCell({
      siswa: nextSiswa,
      day: editingCell.day,
      jam: editingCell.jam,
      targetJam: editingCell.targetJam,
      currentStatus: nextStatus,
      existingRecord: existingRec,
      selectedSubject: editingCell.selectedSubject,
    });
  };

  const handleNavigateDay = (direction: "prev" | "next") => {
    if (!editingCell) return;
    const nextDay = direction === "next" ? editingCell.day + 1 : editingCell.day - 1;
    if (nextDay < 1 || nextDay > daysInMonth) return;

    const studentStat = filteredMonthlyStats.find((s) => s.nis === editingCell.siswa.nis);
    const dayJam = studentStat?.dayJamMap[nextDay];
    let nextStatus: StatusKehadiran | "-" = "-";
    let existingRec: RekorAbsen | undefined = undefined;
    if (editingCell.jam) {
      existingRec = dayJam?.[editingCell.jam];
      nextStatus = existingRec?.status || "-";
    } else {
      const daily = getDailyAggregatedStatus(dayJam);
      nextStatus = daily.status;
    }

    setEditingCell({
      siswa: editingCell.siswa,
      day: nextDay,
      jam: editingCell.jam,
      targetJam: editingCell.targetJam,
      currentStatus: nextStatus,
      existingRecord: existingRec,
      selectedSubject: editingCell.selectedSubject,
    });
  };

  // Keyboard shortcut listener for rapid cell editing
  useEffect(() => {
    if (!editingCell) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === "h") {
        e.preventDefault();
        handleUpdateCellAttendance("Hadir");
      } else if (k === "s") {
        e.preventDefault();
        handleUpdateCellAttendance("Sakit");
      } else if (k === "i") {
        e.preventDefault();
        handleUpdateCellAttendance("Izin");
      } else if (k === "a") {
        e.preventDefault();
        handleUpdateCellAttendance("Alfa");
      } else if (k === "delete" || k === "backspace" || k === "-") {
        e.preventDefault();
        handleUpdateCellAttendance("KOSONG");
      } else if (k === "escape") {
        e.preventDefault();
        setEditingCell(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editingCell, records, selectedYear, selectedMonth, rekapBulananSubject]);

  const downloadMonthlyExcel = () => {
    setIsDownloading(true);
    try {
      const selectedMonthLabel = listBulan.find(b => b.value === selectedMonth)?.label || selectedMonth;
      const classSuffix = rekapBulananClass === "Semua" ? "Semua_Kelas" : rekapBulananClass;
      const subjectSuffix = rekapBulananSubject === "Semua" ? "Semua_Mapel" : rekapBulananSubject;

      if (rekapKolomMode === "1_kolom") {
        // 1-Kolom Excel layout
        const headerRow: (string | number)[] = ["No", "NIS", "Nama Siswa", "Kelas"];
        for (let d = 1; d <= daysInMonth; d++) {
          headerRow.push(d);
        }
        headerRow.push("H (Hari)", "S (Hari)", "I (Hari)", "A (Hari)", "Total Hari", "% Kehadiran");

        const dataRows = filteredMonthlyStats.map((siswa, idx) => {
          const row: (string | number)[] = [idx + 1, siswa.nis, siswa.nama, siswa.kelas];
          for (let d = 1; d <= daysInMonth; d++) {
            const daily = getDailyAggregatedStatus(siswa.dayJamMap[d]);
            row.push(daily.code);
          }
          row.push(
            siswa.dayCountHadir,
            siswa.dayCountSakit,
            siswa.dayCountIzin,
            siswa.dayCountAlfa,
            siswa.dayCountTotal,
            `${siswa.dayCountPersentase}%`
          );
          return row;
        });

        const ws = XLSX.utils.aoa_to_sheet([headerRow, ...dataRows]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Rekap Bulanan 1 Kolom");

        const cols = [
          { wch: 5 },   // No
          { wch: 12 },  // NIS
          { wch: 28 },  // Nama Siswa
          { wch: 12 },  // Kelas
        ];
        for (let d = 1; d <= daysInMonth; d++) {
          cols.push({ wch: 4.5 });
        }
        cols.push(
          { wch: 8 },  // H
          { wch: 8 },  // S
          { wch: 8 },  // I
          { wch: 8 },  // A
          { wch: 10 }, // Total
          { wch: 12 }  // %
        );
        ws["!cols"] = cols;

        const fileName = `Rekap_Bulanan_1Kolom_${selectedMonthLabel}_${selectedYear}_${classSuffix}_${subjectSuffix}.xlsx`;
        XLSX.writeFile(wb, fileName);
      } else {
        // 3-Kolom Excel layout (J1, J2, J3)
        const headerRow1: (string | number)[] = ["No", "NIS", "Nama Siswa", "Kelas"];
        const headerRow2: (string | number)[] = ["", "", "", ""];
        const merges: XLSX.Range[] = [
          { s: { r: 0, c: 0 }, e: { r: 1, c: 0 } },
          { s: { r: 0, c: 1 }, e: { r: 1, c: 1 } },
          { s: { r: 0, c: 2 }, e: { r: 1, c: 2 } },
          { s: { r: 0, c: 3 }, e: { r: 1, c: 3 } },
        ];

        let colIdx = 4;
        for (let d = 1; d <= daysInMonth; d++) {
          headerRow1.push(d, "", "");
          headerRow2.push("J1", "J2", "J3");
          merges.push({ s: { r: 0, c: colIdx }, e: { r: 0, c: colIdx + 2 } });
          colIdx += 3;
        }

        headerRow1.push("Jumlah Sesi", "", "", "", "Total Sesi", "%");
        headerRow2.push("H", "S", "I", "A", "", "");
        merges.push({ s: { r: 0, c: colIdx }, e: { r: 0, c: colIdx + 3 } });
        merges.push({ s: { r: 0, c: colIdx + 4 }, e: { r: 1, c: colIdx + 4 } });
        merges.push({ s: { r: 0, c: colIdx + 5 }, e: { r: 1, c: colIdx + 5 } });

        const dataRows = filteredMonthlyStats.map((siswa, idx) => {
          const row: (string | number)[] = [idx + 1, siswa.nis, siswa.nama, siswa.kelas];
          for (let d = 1; d <= daysInMonth; d++) {
            jamSlots.forEach((jam) => {
              const st = siswa.dayJamMap[d]?.[jam]?.status;
              let code = "-";
              if (st === "Hadir") code = "H";
              else if (st === "Sakit") code = "S";
              else if (st === "Izin") code = "I";
              else if (st === "Alfa") code = "A";
              row.push(code);
            });
          }
          row.push(siswa.hadir, siswa.sakit, siswa.izin, siswa.alfa, siswa.totalHari, `${siswa.persentase}%`);
          return row;
        });

        const ws = XLSX.utils.aoa_to_sheet([headerRow1, headerRow2, ...dataRows]);
        ws["!merges"] = merges;

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Rekap Bulanan J1-J3");

        const cols = [
          { wch: 5 },   // No
          { wch: 12 },  // NIS
          { wch: 28 },  // Nama Siswa
          { wch: 12 },  // Kelas
        ];
        for (let d = 1; d <= daysInMonth * 3; d++) {
          cols.push({ wch: 4 });
        }
        cols.push(
          { wch: 6 },  // H
          { wch: 6 },  // S
          { wch: 6 },  // I
          { wch: 6 },  // A
          { wch: 8 },  // Total
          { wch: 10 }  // %
        );
        ws["!cols"] = cols;

        const fileName = `Rekap_Bulanan_3Kolom_J1_J3_${selectedMonthLabel}_${selectedYear}_${classSuffix}_${subjectSuffix}.xlsx`;
        XLSX.writeFile(wb, fileName);
      }
    } catch (error) {
      console.error("Gagal mengunduh Excel bulanan:", error);
      alert("Gagal mengunduh file Excel.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      
      {/* Grid Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        
        <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-2 sm:space-x-4">
          <div className="p-2 sm:p-3.5 bg-blue-50 text-blue-600 rounded-lg sm:rounded-xl shrink-0">
            <Users className="h-4 w-4 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <span className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider truncate">Total Siswa</span>
            <span className="text-base sm:text-2xl font-black text-gray-800 leading-tight">{students.length}</span>
          </div>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-2 sm:space-x-4">
          <div className="p-2 sm:p-3.5 bg-emerald-50 text-emerald-600 rounded-lg sm:rounded-xl shrink-0">
            <TrendingUp className="h-4 w-4 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <span className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider truncate">Tingkat Kehadiran</span>
            <span className="text-base sm:text-2xl font-black text-emerald-600 leading-tight">{classAttendanceRate}%</span>
          </div>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-2 sm:space-x-4">
          <div className="p-2 sm:p-3.5 bg-amber-50 text-amber-600 rounded-lg sm:rounded-xl shrink-0">
            <ShieldCheck className="h-4 w-4 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <span className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider truncate">Sakit / Izin</span>
            <span className="text-base sm:text-2xl font-black text-gray-800 leading-tight">
              {studentStats.reduce((acc, curr) => acc + curr.sakit + curr.izin, 0)} <span className="text-[10px] text-gray-400 font-normal">hari</span>
            </span>
          </div>
        </div>

        <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-2 sm:space-x-4">
          <div className="p-2 sm:p-3.5 bg-red-50 text-red-600 rounded-lg sm:rounded-xl shrink-0">
            <AlertTriangle className="h-4 w-4 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <span className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider truncate">Alfa</span>
            <span className="text-base sm:text-2xl font-black text-red-600 leading-tight">
              {studentStats.reduce((acc, curr) => acc + curr.alfa, 0)} <span className="text-[10px] text-red-400 font-normal">hari</span>
            </span>
          </div>
        </div>

      </div>

      {/* Sub-tabs toggle */}
      <div className="flex border-b border-gray-200 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveSubTab("rekap")}
          className={`px-4 sm:px-6 py-3 font-semibold text-xs sm:text-sm border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
            activeSubTab === "rekap" 
              ? "border-blue-600 text-blue-600 font-bold" 
              : "border-transparent text-gray-400 hover:text-gray-600"
          }`}
        >
          <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>Rekapitulasi Persentase Kehadiran</span>
        </button>
        <button
          onClick={() => setActiveSubTab("rekap_bulanan")}
          className={`px-4 sm:px-6 py-3 font-semibold text-xs sm:text-sm border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
            activeSubTab === "rekap_bulanan" 
              ? "border-blue-600 text-blue-600 font-bold" 
              : "border-transparent text-gray-400 hover:text-gray-600"
          }`}
        >
          <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>Rekap Bulanan Siswa</span>
        </button>
        <button
          onClick={() => setActiveSubTab("riwayat")}
          className={`px-4 sm:px-6 py-3 font-semibold text-xs sm:text-sm border-b-2 transition-all flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
            activeSubTab === "riwayat" 
              ? "border-blue-600 text-blue-600 font-bold" 
              : "border-transparent text-gray-400 hover:text-gray-600"
          }`}
        >
          <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span>Riwayat Log Detail & Hapus Presensi</span>
        </button>

        <div className="ml-auto my-1 flex items-center gap-2">
          {onRecordsUpdated && (
            <button
              onClick={handleSyncFullDatabase}
              disabled={isSyncingAll}
              className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-xl border border-emerald-200 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs disabled:opacity-50"
              title="Sinkronkan seluruh arsip kehadiran dari Firestore (termasuk seluruh Alfa & Izin)"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-emerald-600 ${isSyncingAll ? "animate-spin" : ""}`} />
              <span>{isSyncingAll ? "Memuat..." : "Muat Database (Alfa & Izin)"}</span>
            </button>
          )}

          {onNavigateToRestore && (
            <button
              onClick={onNavigateToRestore}
              className="px-3.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-xl border border-blue-200 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
              title="Buka panel pemulihan database dengan rentang tanggal"
            >
              <Database className="h-3.5 w-3.5 text-blue-600" />
              <span>Pemulihan Database</span>
            </button>
          )}
        </div>
      </div>

      {syncFeedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{syncFeedback}</span>
        </div>
      )}

      {/* RENDER ACTIVE SUB TAB */}
      {activeSubTab === "rekap" && (
        <div className="space-y-4 sm:space-y-6">
          {/* Filters and Actions Bar */}
          <div className="bg-white p-3.5 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 space-y-4">
            
            {/* Row 1: Filter Dropdowns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
              {/* Semester Selector */}
              <div>
                <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Pilih Semester
                </label>
                <div className="relative">
                  <select
                    value={selectedSemester}
                    onChange={(e) => {
                      const val = e.target.value as "semua" | "ganjil" | "genap" | "custom";
                      if (val === "ganjil" || val === "genap" || val === "semua") {
                        applySemesterRange(val, selectedTahunAjaran);
                      } else {
                        setSelectedSemester("custom");
                      }
                    }}
                    className="border border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50/80 text-indigo-950 p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl focus:ring-2 focus:ring-indigo-400 outline-none w-full font-bold transition"
                  >
                    <option value="semua">🌐 Semua Periode</option>
                    <option value="ganjil">🎓 Semester 1 (Ganjil) [Jul - Des]</option>
                    <option value="genap">🎓 Semester 2 (Genap) [Jan - Jun]</option>
                    {selectedSemester === "custom" && <option value="custom">⚙️ Kustom / Rentang Bebas</option>}
                  </select>
                </div>
              </div>

              {/* Tahun Ajaran */}
              <div>
                <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Tahun Ajaran
                </label>
                <select
                  value={selectedTahunAjaran}
                  onChange={(e) => {
                    const newTA = e.target.value;
                    setSelectedTahunAjaran(newTA);
                    if (selectedSemester === "ganjil" || selectedSemester === "genap") {
                      applySemesterRange(selectedSemester, newTA);
                    }
                  }}
                  className="border border-gray-200 p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white focus:ring-2 focus:ring-blue-400 outline-none w-full font-medium text-gray-700"
                >
                  {listTahunAjaran.map((ta) => (
                    <option key={ta} value={ta}>
                      TA {ta}
                    </option>
                  ))}
                </select>
              </div>

              {/* Class Filter Dropdown */}
              <div>
                <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Filter Kelas
                </label>
                <select
                  value={filterKelas}
                  onChange={(e) => setFilterKelas(e.target.value)}
                  className="border border-gray-200 p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white focus:ring-2 focus:ring-blue-400 outline-none w-full font-medium text-gray-700"
                >
                  {classes.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls === "Semua" ? "🏫 Semua Kelas" : cls}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter Kelayakan & Evaluasi Kehadiran Siswa */}
              <div>
                <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Evaluasi Kehadiran
                </label>
                <select
                  value={filterKelayakan}
                  onChange={(e) => setFilterKelayakan(e.target.value as "semua" | "prima" | "cukup" | "kurang" | "evaluasi_70" | "evaluasi_60" | "evaluasi_50" | "alfa")}
                  className="border border-gray-200 p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white focus:ring-2 focus:ring-blue-400 outline-none w-full font-medium text-gray-700"
                >
                  <option value="semua">Semua Siswa</option>
                  <option value="prima">⭐ Kehadiran Prima (≥ 85%)</option>
                  <option value="cukup">👍 Kehadiran Cukup (75% - 84.9%)</option>
                  <option value="kurang">⚠️ Perlu Evaluasi (&lt; 75%)</option>
                  <option value="evaluasi_70">⚠️ Kategori Evaluasi (&lt; 70%)</option>
                  <option value="evaluasi_60">🟠 Kategori Evaluasi (&lt; 60%)</option>
                  <option value="evaluasi_50">🔴 Kategori Evaluasi (&lt; 50%)</option>
                  <option value="alfa">🔴 Siswa Ada Alfa (&gt; 0)</option>
                </select>
              </div>

              {/* Search text */}
              <div>
                <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  Pencarian Siswa
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Nama / NIS..."
                    value={searchQuery === " " ? "" : searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="border border-gray-200 p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl focus:ring-2 focus:ring-blue-400 outline-none w-full pl-8"
                  />
                  <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            {/* Row 2: Custom Date Range, Presets & Export Actions */}
            <div className="pt-3 border-t border-gray-100 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
              <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                
                {/* Tanggal Awal */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-gray-500 font-medium">Dari:</span>
                  <input
                    type="date"
                    value={rekapStartDate}
                    onChange={(e) => {
                      setRekapStartDate(e.target.value);
                      setSelectedSemester("custom");
                    }}
                    className="border border-gray-200 p-1.5 text-xs rounded-lg bg-white focus:ring-2 focus:ring-blue-400 outline-none font-medium text-gray-700 w-32 sm:w-36"
                  />
                </div>

                {/* Tanggal Akhir */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-gray-500 font-medium">s/d:</span>
                  <input
                    type="date"
                    value={rekapEndDate}
                    onChange={(e) => {
                      setRekapEndDate(e.target.value);
                      setSelectedSemester("custom");
                    }}
                    className="border border-gray-200 p-1.5 text-xs rounded-lg bg-white focus:ring-2 focus:ring-blue-400 outline-none font-medium text-gray-700 w-32 sm:w-36"
                  />
                </div>

                {/* Preset Tanggal Cepat */}
                <div className="flex items-center flex-wrap gap-1.5">
                  <button
                    onClick={() => handleQuickPresetRange("semester_ganjil")}
                    title={`Filter 1 Semester Penuh (Semester 1 Ganjil ${selectedTahunAjaran})`}
                    className={`px-2.5 py-1.5 font-bold text-[11px] rounded-lg transition border cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                      selectedSemester === "ganjil"
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200"
                    }`}
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    <span>Sem. 1 (Ganjil)</span>
                  </button>

                  <button
                    onClick={() => handleQuickPresetRange("semester_genap")}
                    title={`Filter 1 Semester Penuh (Semester 2 Genap ${selectedTahunAjaran})`}
                    className={`px-2.5 py-1.5 font-bold text-[11px] rounded-lg transition border cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                      selectedSemester === "genap"
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200"
                    }`}
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    <span>Sem. 2 (Genap)</span>
                  </button>

                  <button
                    onClick={() => handleQuickPresetRange("1week")}
                    title="Filter 7 hari terakhir (1 minggu)"
                    className="px-2 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] rounded-lg transition border border-blue-200 cursor-pointer whitespace-nowrap"
                  >
                    ⚡ 1 Minggu
                  </button>

                  <button
                    onClick={() => handleQuickPresetRange("1month")}
                    title="Filter 30 hari terakhir (1 bulan)"
                    className="px-2 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold text-[11px] rounded-lg transition border border-purple-200 cursor-pointer whitespace-nowrap"
                  >
                    📅 1 Bulan
                  </button>

                  {(rekapStartDate || rekapEndDate || selectedSemester !== "semua" || filterKelayakan !== "semua") && (
                    <button
                      onClick={() => {
                        handleQuickPresetRange("reset");
                        setFilterKelayakan("semua");
                      }}
                      title="Reset filter periode & kelayakan"
                      className="px-2 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold text-[11px] rounded-lg transition cursor-pointer whitespace-nowrap"
                    >
                      🔄 Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
                {/* Action Button: Download PDF */}
                <button
                  onClick={printPDF}
                  disabled={students.length === 0}
                  className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded-lg sm:rounded-xl shadow-sm hover:shadow-md transition flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Printer className="h-4 w-4" />
                  <span>Unduh Laporan (PDF)</span>
                </button>

                {/* Action Button: Download Excel */}
                <button
                  onClick={downloadExcel}
                  disabled={isDownloading || students.length === 0}
                  className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 px-4 rounded-lg sm:rounded-xl shadow-sm hover:shadow-md transition flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>{isDownloading ? "Menyiapkan..." : "Unduh Rekapitulasi (Excel)"}</span>
                </button>
              </div>
            </div>

            {/* Active Semester or Date Period Banner */}
            {(selectedSemester !== "semua" || rekapStartDate || rekapEndDate) && (
              <div className="bg-indigo-50/80 border border-indigo-200 text-indigo-950 px-3.5 py-2 rounded-xl text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-indigo-600 shrink-0" />
                  <span>
                    <strong>Periode Pengecekan Aktif:</strong>{" "}
                    {selectedSemester === "ganjil"
                      ? `Semester 1 (Ganjil) TA ${selectedTahunAjaran} • (1 Juli - 31 Desember)`
                      : selectedSemester === "genap"
                      ? `Semester 2 (Genap) TA ${selectedTahunAjaran} • (1 Januari - 30 Juni)`
                      : `${rekapStartDate || 'Awal'} s/d ${rekapEndDate || 'Akhir'}`}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-indigo-700 bg-white/80 px-2 py-0.5 rounded border border-indigo-100 font-mono">
                    {filteredStats.length} Siswa Terhitung
                  </span>
                  <button
                    onClick={() => handleQuickPresetRange("reset")}
                    className="text-indigo-700 hover:text-indigo-900 underline font-bold cursor-pointer text-[11px]"
                  >
                    Tampilkan Semua Periode
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick Recap Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white p-3 sm:p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3">
              <div className="p-2 sm:p-2.5 bg-blue-50 text-blue-600 rounded-lg shrink-0">
                <Users className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-xs text-gray-400 font-semibold uppercase">Siswa Terdata</span>
                <span className="text-base sm:text-xl font-bold text-gray-900 leading-tight">
                  {totalSiswaTerfilter} <span className="text-[10px] text-gray-400 font-normal">siswa</span>
                </span>
              </div>
            </div>

            <div className="bg-white p-3 sm:p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3">
              <div className="p-2 sm:p-2.5 bg-emerald-50 text-emerald-600 rounded-lg shrink-0">
                <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-xs text-gray-400 font-semibold uppercase">Rata-rata Presensi</span>
                <span className="text-base sm:text-xl font-bold text-emerald-600 leading-tight">
                  {classAttendanceRate}%
                </span>
              </div>
            </div>

            <div className="bg-white p-3 sm:p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3">
              <div className="p-2 sm:p-2.5 bg-green-50 text-green-600 rounded-lg shrink-0">
                <Award className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-xs text-gray-400 font-semibold uppercase">Prima (≥85%)</span>
                <span className="text-base sm:text-xl font-bold text-green-700 leading-tight">
                  {siswaPrimaCount} <span className="text-[10px] text-gray-400 font-normal">siswa</span>
                </span>
              </div>
            </div>

            <div className="bg-white p-3 sm:p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3">
              <div className="p-2 sm:p-2.5 bg-amber-50 text-amber-600 rounded-lg shrink-0">
                <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-xs text-gray-400 font-semibold uppercase">Perlu Evaluasi (&lt;75%)</span>
                <span className="text-base sm:text-xl font-bold text-amber-700 leading-tight">
                  {siswaKurangCount} <span className="text-[10px] text-gray-400 font-normal">siswa</span>
                </span>
              </div>
            </div>
          </div>

          {/* Main Report Table (Exportable Area) */}
          <div className="bg-white p-3 sm:p-6 rounded-xl sm:rounded-2xl shadow-md border border-gray-100 overflow-hidden">
            
            <div id="areaCetakPDF" className="p-1 sm:p-4 bg-white rounded-xl">
              
              {/* Hidden header that only displays when printed or exported as PDF */}
              <div className="hidden show-on-pdf mb-6 border-b-4 border-double border-gray-900 pb-4">
                <div className="flex items-center justify-between gap-4">
                  {/* Logo on the Left */}
                  <div className="shrink-0 w-16 h-16 flex items-center justify-center">
                    {branding.logoUrl ? (
                      <img 
                        src={branding.logoUrl} 
                        alt="Logo Sekolah" 
                        className="max-h-16 max-w-16 object-contain"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <svg className="w-14 h-14 text-gray-800" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3z"/>
                        <path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z"/>
                      </svg>
                    )}
                  </div>

                  {/* Centered official Kop Surat Text */}
                  <div className="flex-grow text-center leading-tight">
                    {branding.kopYayasan && (
                      <p className="text-sm font-bold text-gray-800 tracking-wider uppercase">
                        {branding.kopYayasan}
                      </p>
                    )}
                    <h1 className="text-xl font-extrabold text-black tracking-tight uppercase mt-0.5">
                      {branding.kopSekolah}
                    </h1>
                    {branding.kopNpsn && (
                      <p className="text-[11px] font-semibold text-gray-700 tracking-normal mt-0.5">
                        {branding.kopNpsn}
                      </p>
                    )}
                    {branding.kopAlamat && (
                      <p className="text-[10px] font-normal text-gray-600 tracking-tight leading-relaxed">
                        {branding.kopAlamat}
                      </p>
                    )}
                    {branding.kopKontak && (
                      <p className="text-[9.5px] font-normal text-gray-500 tracking-tight leading-tight italic">
                        {branding.kopKontak}
                      </p>
                    )}
                  </div>

                  {/* Empty element to balance the logo spacing */}
                  <div className="w-16 h-16 shrink-0 opacity-0"></div>
                </div>

                {/* Subtitle / Report Title under the letterhead line */}
                <div className="text-center mt-6">
                  <h2 className="text-lg font-bold text-gray-900 uppercase tracking-tight">
                    LAPORAN REKAPITULASI PRESENSI SISWA
                  </h2>
                  <p className="text-xs text-gray-500 mt-1 font-mono">
                    Periode: {selectedSemester === "ganjil"
                      ? `Semester 1 (Ganjil) TA ${selectedTahunAjaran} (${rekapStartDate} s/d ${rekapEndDate})`
                      : selectedSemester === "genap"
                      ? `Semester 2 (Genap) TA ${selectedTahunAjaran} (${rekapStartDate} s/d ${rekapEndDate})`
                      : rekapStartDate || rekapEndDate ? `${rekapStartDate || 'Awal'} s/d ${rekapEndDate || 'Akhir'}` : "Semua Periode"} • Tanggal Cetak: {new Date().toLocaleString("id-ID")} • Status Data: Terverifikasi
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-3 sm:mb-4 no-print">
                <h3 className="text-sm sm:text-base font-bold text-gray-800 flex items-center space-x-2">
                  <FileText className="h-4 w-4 sm:h-5 sm:w-5 text-indigo-600" />
                  <span>📊 Tabel Rekapitulasi & Persentase Kehadiran Siswa</span>
                </h3>
                {selectedSemester !== "semua" && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold w-fit">
                    <GraduationCap className="h-3.5 w-3.5" />
                    <span>
                      {selectedSemester === "ganjil" ? "Semester 1 (Ganjil)" : "Semester 2 (Genap)"} • TA {selectedTahunAjaran}
                    </span>
                  </span>
                )}
              </div>

              {filteredStats.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <p className="text-sm">Tidak ada data rekapitulasi untuk filter yang dipilih.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg sm:rounded-xl border border-gray-200">
                  <table className="w-full text-left border-collapse text-[11px] sm:text-sm">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-gray-700 text-center font-bold">
                        <th className="p-2 sm:p-3.5 border text-center w-12 text-gray-500">No</th>
                        <th className="p-2 sm:p-3.5 border text-left">Nama Siswa</th>
                        <th className="p-2 sm:p-3.5 border text-emerald-600">🟢 Hadir</th>
                        <th className="p-2 sm:p-3.5 border text-amber-600">🟡 Sakit</th>
                        <th className="p-2 sm:p-3.5 border text-blue-600">🔵 Izin</th>
                        <th className="p-2 sm:p-3.5 border text-red-600">🔴 Alfa</th>
                        <th className="p-2 sm:p-3.5 border bg-gray-100/70 text-gray-800 font-bold">Total Kehadiran</th>
                        <th className="p-2 sm:p-3.5 border bg-blue-50 text-blue-800 font-bold">Persentase & Kelayakan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 text-center">
                      {filteredStats.map((siswa, index) => {
                        const pctNum = parseFloat(siswa.persentase);
                        let badgeColor = "bg-gray-100 text-gray-600";
                        let badgeLabel = "Belum Ada Data";
                        if (siswa.totalHari > 0) {
                          if (pctNum >= 85) {
                            badgeColor = "bg-emerald-100 text-emerald-800 border-emerald-200";
                            badgeLabel = "⭐ Prima";
                          } else if (pctNum >= 75) {
                            badgeColor = "bg-blue-100 text-blue-800 border-blue-200";
                            badgeLabel = "👍 Cukup";
                          } else if (pctNum < 50) {
                            badgeColor = "bg-red-100 text-red-900 border-red-300";
                            badgeLabel = "🔴 Evaluasi (<50%)";
                          } else if (pctNum < 60) {
                            badgeColor = "bg-orange-100 text-orange-800 border-orange-200";
                            badgeLabel = "🟠 Evaluasi (<60%)";
                          } else if (pctNum < 70) {
                            badgeColor = "bg-amber-100 text-amber-800 border-amber-200";
                            badgeLabel = "⚠️ Evaluasi (<70%)";
                          } else {
                            badgeColor = "bg-rose-100 text-rose-800 border-rose-200";
                            badgeLabel = "⚠️ Perlu Evaluasi (<75%)";
                          }
                        }

                        return (
                          <tr key={siswa.nis} className="hover:bg-gray-50/50 transition">
                            {/* No column */}
                            <td className="p-2 sm:p-3.5 border text-center font-mono text-gray-400 text-xs font-semibold">
                              {index + 1}
                            </td>
                            {/* Name column */}
                            <td className="p-2 sm:p-3.5 border text-left font-semibold text-gray-900">
                              <div>
                                <span className="block text-xs sm:text-sm font-bold">{siswa.nama}</span>
                                <span className="block text-[9px] sm:text-[10px] text-gray-400 font-normal mt-0.5 font-mono">
                                  NIS: {siswa.nis} • Kelas: {siswa.kelas}
                                </span>
                              </div>
                            </td>
                            
                            {/* Status columns */}
                            <td className="p-2 sm:p-3.5 border font-bold text-emerald-600">{siswa.hadir}</td>
                            <td className="p-2 sm:p-3.5 border font-bold text-amber-500">{siswa.sakit}</td>
                            <td className="p-2 sm:p-3.5 border font-bold text-blue-600">{siswa.izin}</td>
                            <td className="p-2 sm:p-3.5 border font-bold text-red-500">{siswa.alfa}</td>
                            
                            {/* Totals */}
                            <td className="p-2 sm:p-3.5 border bg-gray-50/50 font-extrabold text-gray-700">{siswa.totalHari}</td>
                            <td className="p-2 sm:p-3.5 border bg-blue-50/30">
                              <div className="flex flex-col items-center justify-center gap-1">
                                <span className="inline-block px-2 py-0.5 rounded bg-blue-100/80 text-blue-900 text-xs sm:text-sm font-black">
                                  {siswa.persentase}%
                                </span>
                                <span className={`inline-block text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded border ${badgeColor}`}>
                                  {badgeLabel}
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* PDF Footer only */}
              <div className="hidden show-on-pdf mt-12 flex justify-between items-center text-xs text-gray-400">
                <div>
                  <p>Mengetahui,</p>
                  <p className="mt-12 font-bold text-gray-700">{kepsekNama || `Kepala Sekolah ${branding.schoolName}`}</p>
                  {kepsekNip ? (
                    <p className="text-[10px] text-gray-500">{kepsekNip}</p>
                  ) : (
                    <p className="text-[10px] text-gray-500">NIP. ..................................</p>
                  )}
                </div>
                <div className="text-right">
                  <p>Petugas Absensi,</p>
                  <p className="mt-12 font-bold text-gray-700">Admin Presensi Mandiri</p>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* RENDER ACTIVE MONTHLY RECAP SUB TAB */}
      {activeSubTab === "rekap_bulanan" && (
        <div className="space-y-4 sm:space-y-6 animate-fade-in">
          
          {/* Grid Stats Bulanan */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            
            <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-2 sm:space-x-4">
              <div className="p-2 sm:p-3.5 bg-blue-50 text-blue-600 rounded-lg sm:rounded-xl shrink-0">
                <Users className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider truncate">Siswa Terfilter</span>
                <span className="text-base sm:text-2xl font-black text-gray-800 leading-tight">{filteredMonthlyStats.length}</span>
              </div>
            </div>

            <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-2 sm:space-x-4">
              <div className="p-2 sm:p-3.5 bg-emerald-50 text-emerald-600 rounded-lg sm:rounded-xl shrink-0">
                <TrendingUp className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider truncate">
                  {effectiveDayFilter === "semua" 
                    ? (rekapKolomMode === "1_kolom" ? "Kehadiran (Hari)" : "Kehadiran Bulan Ini") 
                    : rekapBulananDay === "hari_ini"
                    ? `Kehadiran Hari Ini (Tgl ${effectiveDayFilter})`
                    : `Kehadiran (Tgl ${effectiveDayFilter})`}
                </span>
                <span className="text-base sm:text-2xl font-black text-emerald-600 leading-tight">
                  {effectiveDayFilter === "semua"
                    ? totalMonthlyHadirSum
                    : filteredMonthlyStats.reduce((acc, curr) => acc + (rekapKolomMode === "1_kolom" ? (curr.dayCountHadir > 0 ? 1 : 0) : curr.dayHadir), 0)} <span className="text-[10px] text-emerald-500 font-normal">{rekapKolomMode === "1_kolom" ? "hari" : "sesi"}</span>
                </span>
              </div>
            </div>

            <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-2 sm:space-x-4">
              <div className="p-2 sm:p-3.5 bg-amber-50 text-amber-600 rounded-lg sm:rounded-xl shrink-0">
                <ShieldCheck className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider truncate">
                  {effectiveDayFilter === "semua" 
                    ? (rekapKolomMode === "1_kolom" ? "Sakit & Izin (Hari)" : "Sakit & Izin (Bulan Ini)") 
                    : rekapBulananDay === "hari_ini"
                    ? `Sakit & Izin Hari Ini (Tgl ${effectiveDayFilter})`
                    : `Sakit & Izin (Tgl ${effectiveDayFilter})`}
                </span>
                <span className="text-base sm:text-2xl font-black text-gray-800 leading-tight">
                  {effectiveDayFilter === "semua"
                    ? (rekapKolomMode === "1_kolom" 
                        ? filteredMonthlyStats.reduce((acc, curr) => acc + curr.dayCountSakit + curr.dayCountIzin, 0)
                        : filteredMonthlyStats.reduce((acc, curr) => acc + curr.sakit + curr.izin, 0))
                    : (rekapKolomMode === "1_kolom"
                        ? filteredMonthlyStats.reduce((acc, curr) => acc + (curr.dayCountSakit + curr.dayCountIzin > 0 ? 1 : 0), 0)
                        : filteredMonthlyStats.reduce((acc, curr) => acc + curr.daySakit + curr.dayIzin, 0))} <span className="text-[10px] text-gray-400 font-normal">{rekapKolomMode === "1_kolom" ? "hari" : "sesi"}</span>
                </span>
              </div>
            </div>

            <div className="bg-white p-3 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 flex items-center space-x-2 sm:space-x-4">
              <div className="p-2 sm:p-3.5 bg-red-50 text-red-600 rounded-lg sm:rounded-xl shrink-0">
                <AlertTriangle className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider truncate">
                  {effectiveDayFilter === "semua" 
                    ? (rekapKolomMode === "1_kolom" ? "Alfa (Hari)" : "Alfa (Bulan Ini)") 
                    : rekapBulananDay === "hari_ini"
                    ? `Alfa Hari Ini (Tgl ${effectiveDayFilter})`
                    : `Alfa (Tgl ${effectiveDayFilter})`}
                </span>
                <span className="text-base sm:text-2xl font-black text-red-600 leading-tight">
                  {effectiveDayFilter === "semua"
                    ? (rekapKolomMode === "1_kolom"
                        ? filteredMonthlyStats.reduce((acc, curr) => acc + curr.dayCountAlfa, 0)
                        : filteredMonthlyStats.reduce((acc, curr) => acc + curr.alfa, 0))
                    : (rekapKolomMode === "1_kolom"
                        ? filteredMonthlyStats.reduce((acc, curr) => acc + (curr.dayCountAlfa > 0 ? 1 : 0), 0)
                        : filteredMonthlyStats.reduce((acc, curr) => acc + curr.dayAlfa, 0))} <span className="text-[10px] text-red-400 font-normal">{rekapKolomMode === "1_kolom" ? "hari" : "sesi"}</span>
                </span>
              </div>
            </div>

          </div>

          {/* Filters and Actions Bar */}
          <div className="bg-white p-3.5 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4 items-end">
            
            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1">
                Pilih Bulan
              </label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="border border-gray-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white focus:ring-2 focus:ring-blue-400 outline-none w-full font-medium text-gray-700"
              >
                {listBulan.map((b) => (
                  <option key={b.value} value={b.value}>
                    📅 {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1">
                Pilih Tahun
              </label>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="border border-gray-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white focus:ring-2 focus:ring-blue-400 outline-none w-full font-medium text-gray-700"
              >
                {listTahun.map((yr) => (
                  <option key={yr} value={yr}>
                    📆 {yr}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1">
                Periode / Tanggal
              </label>
              <select
                value={rekapBulananDay}
                onChange={(e) => setRekapBulananDay(e.target.value)}
                className="border border-gray-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white focus:ring-2 focus:ring-blue-400 outline-none w-full font-medium text-gray-700"
              >
                <option value="semua">📅 Akumulasi 1 Bulan</option>
                <option value="hari_ini">📆 Hari Ini (Tgl {todayDayNum})</option>
                <optgroup label="Pilih Tanggal Spesifik">
                  {dayNumbers.map((d) => (
                    <option key={d} value={d.toString()}>
                      🔢 Tanggal {d}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-indigo-700 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1 font-bold">
                <span>Versi Kolom</span>
              </label>
              <select
                value={rekapKolomMode}
                onChange={(e) => setRekapKolomMode(e.target.value as "3_kolom" | "1_kolom")}
                className="border border-indigo-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-indigo-50/80 font-bold text-indigo-950 focus:ring-2 focus:ring-indigo-400 outline-none w-full"
                title="Pilih format kolom tanggal: 3 kolom (J1-J3) atau 1 kolom ringkas per hari"
              >
                <option value="3_kolom">📑 3 Kolom (J1 - J3)</option>
                <option value="1_kolom">📋 1 Kolom Tanggal</option>
              </select>
            </div>

            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1">
                <span>Filter Kelas</span>
              </label>
              <select
                value={rekapBulananClass}
                onChange={(e) => setRekapBulananClass(e.target.value)}
                className="border border-gray-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-medium text-gray-700 focus:ring-2 focus:ring-blue-400 outline-none"
              >
                {classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls === "Semua" ? "🏫 Semua Kelas" : cls}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1">
                <span>Mata Pelajaran</span>
              </label>
              <select
                value={rekapBulananSubject}
                onChange={(e) => setRekapBulananSubject(e.target.value)}
                className="border border-gray-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-medium text-gray-700 focus:ring-2 focus:ring-blue-400 outline-none"
              >
                <option value="Semua">📚 Semua Mapel</option>
                <option value="Umum">Umum</option>
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    📚 {sub}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1">
                Cari Siswa
              </label>
              <input
                type="text"
                placeholder="Cari NIS atau nama..."
                value={rekapBulananSearch}
                onChange={(e) => setRekapBulananSearch(e.target.value)}
                className="border border-gray-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl focus:ring-2 focus:ring-blue-400 outline-none w-full"
              />
            </div>

            <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
              <button
                onClick={downloadMonthlyExcel}
                disabled={isDownloading || students.length === 0}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 px-2.5 rounded-lg sm:rounded-xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-1 text-xs sm:text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title={`Unduh Rekap Bulanan versi Excel (${rekapKolomMode === "1_kolom" ? "1 Kolom per Tanggal" : "3 Kolom J1-J3"})`}
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                <span>Excel</span>
              </button>

              <button
                onClick={printMonthlyPDF}
                disabled={students.length === 0}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-2.5 rounded-lg sm:rounded-xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-1 text-xs sm:text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title={`Cetak Rekap Bulanan versi PDF (${rekapKolomMode === "1_kolom" ? "1 Kolom per Tanggal" : "3 Kolom J1-J3"})`}
              >
                <Printer className="h-4 w-4 shrink-0" />
                <span>PDF</span>
              </button>
            </div>
          </div>

          {/* Main Monthly Report Table */}
          <div className="bg-white p-3 sm:p-6 rounded-xl sm:rounded-2xl shadow-md border border-gray-100 overflow-hidden space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-lg font-display font-bold text-gray-800 flex items-center space-x-2">
                  <Calendar className="h-4 w-4 sm:h-5 sm:w-5 text-indigo-500" />
                  <span>
                    📊 Tabel Absensi Bulanan ({rekapKolomMode === "1_kolom" ? "Versi 1 Kolom per Tanggal" : "Versi 3 Kolom: J1, J2, J3"}) - Bulan {listBulan.find(b => b.value === selectedMonth)?.label} {selectedYear}
                  </span>
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <p className="text-[10px] sm:text-xs text-gray-400">
                    {rekapKolomMode === "1_kolom"
                      ? "Format ringkas: setiap tanggal menampilkan 1 kolom status harian (H, S, I, A). Sangat praktis untuk cetak & arsip."
                      : "Format detail: setiap tanggal memiliki 3 kolom sesi jam presensi harian: J1 (Jam 1), J2 (Jam 2), dan J3 (Jam 3)."
                    }
                  </p>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Live Real-Time Sinkron ({records.length.toLocaleString()} rekor)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-bold">
                    <Edit3 className="h-3 w-3 text-indigo-600" />
                    <span>Bisa Klik Kolom Langsung untuk Edit Kehadiran</span>
                  </span>
                </div>
              </div>

              {/* Version Switcher Buttons & Legend */}
              <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
                {/* Segmented Switcher Toggle */}
                <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setRekapKolomMode("3_kolom")}
                    className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                      rekapKolomMode === "3_kolom"
                        ? "bg-white text-indigo-700 shadow-xs border border-indigo-100 font-extrabold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                    title="Tampilkan 3 kolom per tanggal (J1, J2, J3)"
                  >
                    <span>📑</span>
                    <span>3 Kolom (J1 - J3)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRekapKolomMode("1_kolom")}
                    className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                      rekapKolomMode === "1_kolom"
                        ? "bg-white text-indigo-700 shadow-xs border border-indigo-100 font-extrabold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                    title="Tampilkan 1 kolom ringkas per tanggal"
                  >
                    <span>📋</span>
                    <span>1 Kolom Tanggal</span>
                  </button>
                </div>
                
                {/* Legend / Keterangan */}
                <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-xs text-gray-500 bg-gray-50 p-2 rounded-xl border border-gray-100">
                  <span className="font-bold text-gray-700">Keterangan:</span>
                  {rekapKolomMode === "3_kolom" && (
                    <span className="flex items-center gap-1"><span className="px-1.5 h-4 flex items-center justify-center rounded bg-slate-200 text-slate-700 font-extrabold text-[9px]">J1-J3</span> Jam 1-3</span>
                  )}
                  <span className="flex items-center gap-1"><span className="w-4 h-4 flex items-center justify-center rounded bg-emerald-100 text-emerald-700 font-extrabold text-[9px]">H</span> Hadir</span>
                  <span className="flex items-center gap-1"><span className="w-4 h-4 flex items-center justify-center rounded bg-amber-100 text-amber-700 font-extrabold text-[9px]">S</span> Sakit</span>
                  <span className="flex items-center gap-1"><span className="w-4 h-4 flex items-center justify-center rounded bg-blue-100 text-blue-700 font-extrabold text-[9px]">I</span> Izin</span>
                  <span className="flex items-center gap-1"><span className="w-4 h-4 flex items-center justify-center rounded bg-red-100 text-red-700 font-extrabold text-[9px]">A</span> Alfa</span>
                  <span className="flex items-center gap-1"><span className="w-4 h-4 flex items-center justify-center rounded bg-gray-100 text-gray-400 font-bold text-[9px]">-</span> Kosong</span>
                  <span className="flex items-center gap-1 text-indigo-700 font-bold bg-indigo-50 px-1.5 py-0.5 rounded-lg border border-indigo-100"><Edit3 className="w-3 h-3 text-indigo-600" /> Klik sel untuk ubah</span>
                </div>
              </div>
            </div>

            {filteredMonthlyStats.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <p className="text-sm">Tidak ada data rekapitulasi bulanan untuk ditampilkan.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg sm:rounded-xl border border-slate-300 scrollbar-thin shadow-xs">
                {rekapKolomMode === "1_kolom" ? (
                  /* TABEL VERSI 1 KOLOM PER TANGGAL */
                  <table className="w-full text-left border-collapse text-[10px] sm:text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 text-center font-extrabold">
                        <th
                          rowSpan={2}
                          className="p-2 border border-slate-300 text-center w-10 sticky left-0 bg-slate-100 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]"
                        >
                          No
                        </th>
                        <th
                          rowSpan={2}
                          className="p-2 border border-slate-300 text-left min-w-[140px] sm:min-w-[185px] sticky left-10 bg-slate-100 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]"
                        >
                          Nama Siswa
                        </th>
                        {dayNumbers.map((d) => {
                          const isFilteredDay = effectiveDayFilter !== "semua" && d === parseInt(effectiveDayFilter, 10);
                          const isSunday = sundaysSet.has(d);
                          return (
                            <th
                              key={`day-head-1c-${d}`}
                              rowSpan={2}
                              className={`py-2 px-1 border border-slate-300 text-center text-[10px] sm:text-xs font-extrabold min-w-[26px] ${
                                isFilteredDay
                                  ? "bg-amber-200 text-amber-950"
                                  : isSunday
                                  ? "bg-rose-100/80 text-rose-800"
                                  : d % 2 === 0
                                  ? "bg-slate-200/70 text-slate-800"
                                  : "bg-slate-100 text-slate-800"
                              }`}
                            >
                              {d}
                            </th>
                          );
                        })}
                        <th
                          colSpan={4}
                          className="py-1.5 px-2 border border-slate-300 bg-slate-200/80 text-slate-800 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider"
                        >
                          Jumlah Hari
                        </th>
                        <th
                          rowSpan={2}
                          className="p-1.5 border border-slate-300 bg-slate-100 text-slate-800 font-extrabold min-w-[40px]"
                        >
                          Total
                        </th>
                        <th
                          rowSpan={2}
                          className="p-1.5 border border-slate-300 bg-blue-50 text-blue-900 font-extrabold min-w-[48px]"
                        >
                          %
                        </th>
                      </tr>

                      <tr className="bg-slate-50 border-b-2 border-slate-300 text-slate-600 text-center font-bold">
                        <th className="p-1 border border-slate-300 bg-emerald-50 text-emerald-700 font-black min-w-[28px]">H</th>
                        <th className="p-1 border border-slate-300 bg-amber-50 text-amber-700 font-black min-w-[28px]">S</th>
                        <th className="p-1 border border-slate-300 bg-blue-50 text-blue-700 font-black min-w-[28px]">I</th>
                        <th className="p-1 border border-slate-300 bg-red-50 text-red-700 font-black min-w-[28px]">A</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-center">
                      {filteredMonthlyStats.map((siswa, idx) => {
                        const dayJamMap = siswa.dayJamMap;

                        return (
                          <tr key={siswa.nis} className="hover:bg-blue-50/30 transition">
                            <td className="p-2 border border-slate-300 text-center font-mono text-gray-500 font-bold sticky left-0 bg-white z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                              {idx + 1}
                            </td>
                            <td className="p-2 border border-slate-300 text-left font-semibold text-gray-900 sticky left-10 bg-white z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                              <div>
                                <span className="block text-xs font-bold truncate max-w-[125px] sm:max-w-none">{siswa.nama}</span>
                                <span className="block text-[9px] text-gray-400 font-normal mt-0.5 font-mono truncate max-w-[125px] sm:max-w-none">
                                  NIS: {siswa.nis} • {siswa.kelas}
                                </span>
                              </div>
                            </td>

                            {dayNumbers.map((d) => {
                              const isSunday = sundaysSet.has(d);
                              const daily = getDailyAggregatedStatus(dayJamMap[d]);
                              const isEditingThis = editingCell && editingCell.siswa.nis === siswa.nis && editingCell.day === d;

                              return (
                                <td
                                  key={`cell-1c-${siswa.nis}-${d}`}
                                  title={`Klik untuk ubah kehadiran ${siswa.nama} (Tgl ${d}) • Status: ${daily.tooltipText}`}
                                  onClick={() => {
                                    setEditingCell({
                                      siswa,
                                      day: d,
                                      jam: undefined,
                                      targetJam: "ALL",
                                      currentStatus: daily.status,
                                      selectedSubject: rekapBulananSubject !== "Semua" ? rekapBulananSubject : (subjects[0] || "Umum"),
                                    });
                                  }}
                                  className={`p-1 border border-slate-200 text-center min-w-[28px] select-none transition-all cursor-pointer group hover:bg-indigo-100 hover:ring-2 hover:ring-indigo-400 hover:z-10 ${
                                    isEditingThis
                                      ? "ring-2 ring-indigo-600 bg-indigo-100 font-black shadow-inner"
                                      : daily.badgeBg || (isSunday ? "bg-rose-50/25" : "")
                                  }`}
                                >
                                  <div className="w-full h-full flex items-center justify-center py-0.5 group-hover:scale-120 transition-transform">
                                    <span className={`inline-flex items-center justify-center font-bold ${daily.textColor}`}>
                                      {daily.code}
                                    </span>
                                  </div>
                                </td>
                              );
                            })}
                            
                            <td className="p-1.5 border border-slate-300 font-extrabold text-emerald-700 bg-emerald-50/30">{siswa.dayCountHadir}</td>
                            <td className="p-1.5 border border-slate-300 font-extrabold text-amber-600 bg-amber-50/30">{siswa.dayCountSakit}</td>
                            <td className="p-1.5 border border-slate-300 font-extrabold text-blue-700 bg-blue-50/30">{siswa.dayCountIzin}</td>
                            <td className="p-1.5 border border-slate-300 font-extrabold text-red-600 bg-red-50/30">{siswa.dayCountAlfa}</td>
                            
                            <td className="p-1.5 border border-slate-300 bg-slate-50 font-black text-slate-800">{siswa.dayCountTotal}</td>
                            <td className="p-1.5 border border-slate-300 bg-blue-50/40 font-bold text-blue-800">
                              <span className="inline-block px-1 py-0.5 rounded bg-blue-100/80 text-blue-900 text-[10px] sm:text-xs font-black">
                                {siswa.dayCountPersentase}%
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  /* TABEL VERSI 3 KOLOM PER TANGGAL (J1, J2, J3) */
                  <table className="w-full text-left border-collapse text-[10px] sm:text-xs">
                    <thead>
                      {/* Header Row 1: No, Nama Siswa, Dates 1..N (colSpan=3), Jumlah (colSpan=4), Total, % */}
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 text-center font-extrabold">
                        <th
                          rowSpan={2}
                          className="p-2 border border-slate-300 text-center w-10 sticky left-0 bg-slate-100 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]"
                        >
                          No
                        </th>
                        <th
                          rowSpan={2}
                          className="p-2 border border-slate-300 text-left min-w-[140px] sm:min-w-[185px] sticky left-10 bg-slate-100 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]"
                        >
                          Nama Siswa
                        </th>
                        {dayNumbers.map((d) => {
                          const isFilteredDay = effectiveDayFilter !== "semua" && d === parseInt(effectiveDayFilter, 10);
                          const isSunday = sundaysSet.has(d);
                          return (
                            <th
                              key={`day-head-${d}`}
                              colSpan={3}
                              className={`py-1.5 px-1 border border-slate-300 border-r-2 border-r-slate-400 text-center text-[10px] sm:text-xs font-extrabold ${
                                isFilteredDay
                                  ? "bg-amber-200 text-amber-950"
                                  : isSunday
                                  ? "bg-rose-100/80 text-rose-800"
                                  : d % 2 === 0
                                  ? "bg-slate-200/70 text-slate-800"
                                  : "bg-slate-100 text-slate-800"
                              }`}
                            >
                              {d}
                            </th>
                          );
                        })}
                        <th
                          colSpan={4}
                          className="py-1.5 px-2 border border-slate-300 bg-slate-200/80 text-slate-800 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider"
                        >
                          Jumlah Sesi
                        </th>
                        <th
                          rowSpan={2}
                          className="p-1.5 border border-slate-300 bg-slate-100 text-slate-800 font-extrabold min-w-[40px]"
                        >
                          Total
                        </th>
                        <th
                          rowSpan={2}
                          className="p-1.5 border border-slate-300 bg-blue-50 text-blue-900 font-extrabold min-w-[48px]"
                        >
                          %
                        </th>
                      </tr>

                      {/* Header Row 2: J1, J2, J3 under each date + H, S, I, A under Jumlah */}
                      <tr className="bg-slate-50 border-b-2 border-slate-300 text-slate-600 text-center font-bold">
                        {dayNumbers.map((d) => {
                          const isFilteredDay = effectiveDayFilter !== "semua" && d === parseInt(effectiveDayFilter, 10);
                          const isSunday = sundaysSet.has(d);
                          return (
                            <React.Fragment key={`sub-jam-${d}`}>
                              {jamSlots.map((jam) => (
                                <th
                                  key={`${d}-${jam}`}
                                  className={`py-1 px-0.5 border border-slate-300 text-center text-[8.5px] sm:text-[9.5px] font-extrabold w-6 min-w-[22px] ${
                                    jam === "J3" ? "border-r-2 border-r-slate-400" : ""
                                  } ${
                                    isFilteredDay
                                      ? "bg-amber-100 text-amber-900"
                                      : isSunday
                                      ? "bg-rose-50 text-rose-700"
                                      : jam === "J1"
                                      ? "bg-white text-slate-700"
                                      : jam === "J2"
                                      ? "bg-slate-50 text-slate-700"
                                      : "bg-slate-100/80 text-slate-700"
                                  }`}
                                >
                                  {jam}
                                </th>
                              ))}
                            </React.Fragment>
                          );
                        })}
                        <th className="p-1 border border-slate-300 bg-emerald-50 text-emerald-700 font-black min-w-[28px]">H</th>
                        <th className="p-1 border border-slate-300 bg-amber-50 text-amber-700 font-black min-w-[28px]">S</th>
                        <th className="p-1 border border-slate-300 bg-blue-50 text-blue-700 font-black min-w-[28px]">I</th>
                        <th className="p-1 border border-slate-300 bg-red-50 text-red-700 font-black min-w-[28px]">A</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-center">
                      {filteredMonthlyStats.map((siswa, idx) => {
                        const dayJamMap = siswa.dayJamMap;

                        return (
                          <tr key={siswa.nis} className="hover:bg-blue-50/30 transition">
                            <td className="p-2 border border-slate-300 text-center font-mono text-gray-500 font-bold sticky left-0 bg-white z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                              {idx + 1}
                            </td>
                            <td className="p-2 border border-slate-300 text-left font-semibold text-gray-900 sticky left-10 bg-white z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                              <div>
                                <span className="block text-xs font-bold truncate max-w-[125px] sm:max-w-none">{siswa.nama}</span>
                                <span className="block text-[9px] text-gray-400 font-normal mt-0.5 font-mono truncate max-w-[125px] sm:max-w-none">
                                  NIS: {siswa.nis} • {siswa.kelas}
                                </span>
                              </div>
                            </td>

                            {dayNumbers.map((d) => {
                              const isSunday = sundaysSet.has(d);

                              return (
                                <React.Fragment key={`cells-${siswa.nis}-${d}`}>
                                  {jamSlots.map((jam) => {
                                    const rec = dayJamMap[d]?.[jam];
                                    const status = rec?.status;
                                    let char = "-";
                                    let cellColor = "text-gray-300 font-normal text-[9px]";
                                    let tdBg = isSunday ? "bg-rose-50/25" : "";

                                    if (status === "Alfa") {
                                      char = "A";
                                      cellColor = "text-red-700 font-black text-[9.5px] sm:text-[10.5px]";
                                      tdBg = "bg-red-50/90";
                                    } else if (status === "Sakit") {
                                      char = "S";
                                      cellColor = "text-amber-700 font-black text-[9.5px] sm:text-[10.5px]";
                                      tdBg = "bg-amber-50/90";
                                    } else if (status === "Izin") {
                                      char = "I";
                                      cellColor = "text-blue-700 font-black text-[9.5px] sm:text-[10.5px]";
                                      tdBg = "bg-blue-50/90";
                                    } else if (status === "Hadir") {
                                      char = "H";
                                      cellColor = "text-emerald-700 font-black text-[9.5px] sm:text-[10.5px]";
                                      tdBg = "bg-emerald-50/80";
                                    }

                                    const isEditingThis = editingCell && editingCell.siswa.nis === siswa.nis && editingCell.day === d && editingCell.jam === jam;

                                    return (
                                      <td
                                        key={`${d}-${jam}`}
                                        title={`Klik untuk ubah kehadiran ${siswa.nama} Tgl ${d} (${jam}) • Status: ${rec?.status || "Kosong"}`}
                                        onClick={() => {
                                          setEditingCell({
                                            siswa,
                                            day: d,
                                            jam,
                                            targetJam: jam,
                                            currentStatus: rec?.status || "-",
                                            existingRecord: rec,
                                            selectedSubject: rec?.mataPelajaran || (rekapBulananSubject !== "Semua" ? rekapBulananSubject : (subjects[0] || "Umum")),
                                          });
                                        }}
                                        className={`p-0.5 border border-slate-200 text-center w-6 min-w-[22px] transition-all cursor-pointer group hover:bg-indigo-100 hover:ring-2 hover:ring-indigo-400 hover:z-10 ${
                                          jam === "J3" ? "border-r-2 border-r-slate-400" : ""
                                        } ${
                                          isEditingThis
                                            ? "ring-2 ring-indigo-600 bg-indigo-100 font-black shadow-inner"
                                            : tdBg
                                        }`}
                                      >
                                        <div className="w-full h-full flex items-center justify-center group-hover:scale-120 transition-transform">
                                          <span className={`inline-flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 ${cellColor}`}>
                                            {char}
                                          </span>
                                        </div>
                                      </td>
                                    );
                                  })}
                                </React.Fragment>
                              );
                            })}
                            
                            <td className="p-1.5 border border-slate-300 font-extrabold text-emerald-700 bg-emerald-50/30">{siswa.hadir}</td>
                            <td className="p-1.5 border border-slate-300 font-extrabold text-amber-600 bg-amber-50/30">{siswa.sakit}</td>
                            <td className="p-1.5 border border-slate-300 font-extrabold text-blue-700 bg-blue-50/30">{siswa.izin}</td>
                            <td className="p-1.5 border border-slate-300 font-extrabold text-red-600 bg-red-50/30">{siswa.alfa}</td>
                            
                            <td className="p-1.5 border border-slate-300 bg-slate-50 font-black text-slate-800">{siswa.totalHari}</td>
                            <td className="p-1.5 border border-slate-300 bg-blue-50/40 font-bold text-blue-800">
                              <span className="inline-block px-1 py-0.5 rounded bg-blue-100/80 text-blue-900 text-[10px] sm:text-xs font-black">
                                {siswa.persentase}%
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL UBAH KEHADIRAN LANGSUNG DARI KOLOM REKAP BULANAN */}
      {editingCell && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in"
          onClick={() => setEditingCell(null)}
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-blue-700 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white font-black shadow-inner">
                  <Edit3 className="w-5 h-5 text-indigo-100" />
                </div>
                <div>
                  <h3 className="font-bold text-base sm:text-lg leading-tight flex items-center gap-2">
                    <span>Ubah Kehadiran Langsung</span>
                  </h3>
                  <p className="text-xs text-indigo-100/90 font-medium">
                    Kolom Rekap Bulanan • Tersimpan Otomatis & Real-Time
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
                title="Tutup (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
              {/* Student and Date info card */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0 text-sm">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-gray-900 text-sm sm:text-base truncate leading-snug">
                        {editingCell.siswa.nama}
                      </h4>
                      <p className="text-[11px] text-gray-500 font-mono">
                        NIS: {editingCell.siswa.nis} • Kelas: {editingCell.siswa.kelas}
                      </p>
                    </div>
                  </div>

                  {/* Current Status Badge */}
                  <div className="text-right shrink-0">
                    <span className="block text-[9px] text-gray-400 font-bold uppercase tracking-wider">Status Saat Ini</span>
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-black border ${
                      editingCell.currentStatus === "Hadir"
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : editingCell.currentStatus === "Sakit"
                        ? "bg-amber-100 text-amber-800 border-amber-300"
                        : editingCell.currentStatus === "Izin"
                        ? "bg-blue-100 text-blue-800 border-blue-300"
                        : editingCell.currentStatus === "Alfa"
                        ? "bg-red-100 text-red-800 border-red-300"
                        : "bg-gray-100 text-gray-600 border-gray-200"
                    }`}>
                      {editingCell.currentStatus === "-" ? "Belum Ada Data (-)" : editingCell.currentStatus}
                    </span>
                  </div>
                </div>

                <div className="border-t border-slate-200/60 pt-2 flex flex-wrap items-center justify-between text-xs text-gray-600 gap-2">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                    <span>
                      Tanggal {editingCell.day} {listBulan.find(b => b.value === selectedMonth)?.label} {selectedYear}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-medium">
                    <Clock className="w-3.5 h-3.5 text-indigo-600" />
                    <span>
                      {editingCell.jam ? `Sesi: ${editingCell.jam}` : (rekapKolomMode === "1_kolom" ? "Sesi: 1 Kolom Ringkas" : "Semua Sesi")}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sesi Jam Selector */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-700">
                  Penerapan Sesi Jam:
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingCell({ ...editingCell, targetJam: "ALL" })}
                    className={`py-2 px-1 text-center rounded-xl text-xs font-bold border transition cursor-pointer ${
                      editingCell.targetJam === "ALL"
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    🎯 Semua Jam (J1-J3)
                  </button>
                  {jamSlots.map((j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => setEditingCell({ ...editingCell, targetJam: j })}
                      className={`py-2 px-1 text-center rounded-xl text-xs font-bold border transition cursor-pointer ${
                        editingCell.targetJam === j
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                          : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      Hanya {j}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mata Pelajaran option */}
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  Mata Pelajaran (Opsional):
                </label>
                <select
                  value={editingCell.selectedSubject}
                  onChange={(e) => setEditingCell({ ...editingCell, selectedSubject: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl p-2 text-xs font-medium text-gray-700 bg-white outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  <option value="Umum">Umum</option>
                  {subjects.map((sub) => (
                    <option key={sub} value={sub}>
                      📚 {sub}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4 Status Buttons: Hadir, Sakit, Izin, Alfa */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-gray-800">
                  Pilih Status Kehadiran Baru:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleUpdateCellAttendance("Hadir")}
                    className="p-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold shadow-sm hover:shadow-md transition flex flex-col items-center justify-center gap-1 cursor-pointer group active:scale-95"
                  >
                    <div className="flex items-center gap-1.5 text-sm sm:text-base">
                      <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-xs font-black">H</span>
                      <span>Hadir</span>
                    </div>
                    <span className="text-[10px] text-emerald-100 font-medium">[Tekan H]</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleUpdateCellAttendance("Sakit")}
                    className="p-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold shadow-sm hover:shadow-md transition flex flex-col items-center justify-center gap-1 cursor-pointer group active:scale-95"
                  >
                    <div className="flex items-center gap-1.5 text-sm sm:text-base">
                      <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-xs font-black">S</span>
                      <span>Sakit</span>
                    </div>
                    <span className="text-[10px] text-amber-100 font-medium">[Tekan S]</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleUpdateCellAttendance("Izin")}
                    className="p-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold shadow-sm hover:shadow-md transition flex flex-col items-center justify-center gap-1 cursor-pointer group active:scale-95"
                  >
                    <div className="flex items-center gap-1.5 text-sm sm:text-base">
                      <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-xs font-black">I</span>
                      <span>Izin</span>
                    </div>
                    <span className="text-[10px] text-blue-100 font-medium">[Tekan I]</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleUpdateCellAttendance("Alfa")}
                    className="p-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold shadow-sm hover:shadow-md transition flex flex-col items-center justify-center gap-1 cursor-pointer group active:scale-95"
                  >
                    <div className="flex items-center gap-1.5 text-sm sm:text-base">
                      <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-xs font-black">A</span>
                      <span>Alfa</span>
                    </div>
                    <span className="text-[10px] text-red-100 font-medium">[Tekan A]</span>
                  </button>
                </div>
              </div>

              {/* Bottom Actions: Kosongkan & Navigations */}
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => handleUpdateCellAttendance("KOSONG")}
                  className="w-full sm:w-auto px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 border border-red-200 rounded-xl font-bold flex items-center justify-center gap-1 cursor-pointer transition"
                  title="Hapus data presensi pada tanggal/sesi ini (tekan Delete)"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Kosongkan Data (-)</span>
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  {/* Prev/Next Day */}
                  <div className="flex items-center bg-slate-100 rounded-xl p-0.5 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => handleNavigateDay("prev")}
                      disabled={editingCell.day <= 1}
                      className="px-2 py-1 text-xs text-slate-700 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-bold flex items-center gap-0.5"
                      title="Ke tanggal sebelumnya"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Tgl</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigateDay("next")}
                      disabled={editingCell.day >= daysInMonth}
                      className="px-2 py-1 text-xs text-slate-700 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-bold flex items-center gap-0.5"
                      title="Ke tanggal berikutnya"
                    >
                      <span>Tgl</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Prev/Next Student */}
                  <div className="flex items-center bg-slate-100 rounded-xl p-0.5 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => handleNavigateStudent("prev")}
                      className="px-2 py-1 text-xs text-slate-700 hover:text-slate-900 cursor-pointer font-bold flex items-center gap-0.5"
                      title="Ke siswa sebelumnya"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Siswa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigateStudent("next")}
                      className="px-2 py-1 text-xs text-slate-700 hover:text-slate-900 cursor-pointer font-bold flex items-center gap-0.5"
                      title="Ke siswa berikutnya"
                    >
                      <span>Siswa</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TOAST FEEDBACK NOTIFICATION ON DIRECT EDIT */}
      {cellEditNotice && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2.5 border border-slate-700 animate-slide-up backdrop-blur-xs">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{cellEditNotice}</span>
          <button 
            type="button"
            onClick={() => setCellEditNotice("")}
            className="ml-2 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeSubTab === "riwayat" && (
        // RIWAYAT TAB WITH WORKING DELETE BUTTON ("pungsinkan tombol hapus")
        <div className="space-y-6 animate-fade-in">
          
          {/* Detailed Filters */}
          <div className="bg-white p-3.5 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 items-end">
            
            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1">
                <Filter className="h-3 w-3 text-blue-500" />
                <span>Kelas</span>
              </label>
              <select
                value={historyClass}
                onChange={(e) => setHistoryClass(e.target.value)}
                className="border border-gray-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-medium text-gray-700 focus:ring-2 focus:ring-blue-400 outline-none"
              >
                {classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls === "Semua" ? "🏫 Semua Kelas" : cls}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1">
                <AlertCircle className="h-3 w-3 text-red-500" />
                <span>Status Kehadiran</span>
              </label>
              <select
                value={historyStatus}
                onChange={(e) => setHistoryStatus(e.target.value)}
                className="border border-gray-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-bold text-gray-700 focus:ring-2 focus:ring-blue-400 outline-none"
              >
                <option value="Semua">Semua Status ({records.length})</option>
                <option value="Alfa">🔴 Alfa ({historyAlfaCount})</option>
                <option value="Izin">🟡 Izin ({historyIzinCount})</option>
                <option value="Sakit">🔵 Sakit ({historySakitCount})</option>
                <option value="Hadir">🟢 Hadir ({historyHadirCount})</option>
              </select>
            </div>

            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1">
                <BookOpen className="h-3 w-3 text-indigo-500" />
                <span>Mapel</span>
              </label>
              <select
                value={historySubject}
                onChange={(e) => setHistorySubject(e.target.value)}
                className="border border-gray-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-medium text-gray-700 focus:ring-2 focus:ring-blue-400 outline-none"
              >
                <option value="Semua">📚 Semua Mapel</option>
                <option value="Umum">Umum</option>
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    📚 {sub}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-1">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1">
                <Calendar className="h-3 w-3 text-emerald-500" />
                <span>Tanggal</span>
              </label>
              <input
                type="date"
                value={historyDate}
                onChange={(e) => setHistoryDate(e.target.value)}
                className="border border-gray-200 p-1.5 sm:p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-medium text-gray-700 focus:ring-2 focus:ring-blue-400 outline-none"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1">
                Pencarian Siswa (NIS/Nama/Alasan)
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Cari NIS, nama, atau alasan..."
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  className="border border-gray-200 p-1.5 pl-8 sm:p-2 sm:pl-9 text-xs sm:text-sm rounded-lg sm:rounded-xl w-full focus:ring-2 focus:ring-blue-400 outline-none"
                />
                <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-2.5 sm:top-3" />
              </div>
            </div>

            {/* Quick Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100 col-span-2 sm:col-span-3 lg:col-span-6">
              <span className="text-[11px] font-semibold text-gray-500">Filter Cepat Status:</span>
              <button
                type="button"
                onClick={() => setHistoryStatus("Semua")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  historyStatus === "Semua" ? "bg-gray-800 text-white border-gray-800" : "bg-gray-50 text-gray-600 hover:bg-gray-100 border-gray-200"
                }`}
              >
                Semua ({records.length})
              </button>
              <button
                type="button"
                onClick={() => setHistoryStatus("Alfa")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  historyStatus === "Alfa" ? "bg-red-600 text-white border-red-600 shadow-xs" : "bg-red-50 text-red-700 hover:bg-red-100 border-red-200"
                }`}
              >
                🔴 Alfa ({historyAlfaCount})
              </button>
              <button
                type="button"
                onClick={() => setHistoryStatus("Izin")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  historyStatus === "Izin" ? "bg-blue-600 text-white border-blue-600 shadow-xs" : "bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200"
                }`}
              >
                🟡 Izin ({historyIzinCount})
              </button>
              <button
                type="button"
                onClick={() => setHistoryStatus("Sakit")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  historyStatus === "Sakit" ? "bg-amber-600 text-white border-amber-600 shadow-xs" : "bg-amber-50 text-amber-700 hover:bg-amber-100 border-amber-200"
                }`}
              >
                🔵 Sakit ({historySakitCount})
              </button>
              <button
                type="button"
                onClick={() => setHistoryStatus("Hadir")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  historyStatus === "Hadir" ? "bg-emerald-600 text-white border-emerald-600 shadow-xs" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200"
                }`}
              >
                🟢 Hadir ({historyHadirCount})
              </button>
            </div>

          </div>

          {/* Detailed Logs Card */}
          <div className="bg-white p-3.5 sm:p-6 rounded-xl sm:rounded-2xl shadow-md border border-gray-100">
            <h3 className="text-sm sm:text-lg font-display font-bold text-gray-800 mb-3 sm:mb-4 flex items-center space-x-2">
              <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-indigo-500" />
              <span>📋 Jurnal Log Kehadiran ({filteredRecords.length} log)</span>
            </h3>

            {filteredRecords.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <p className="text-sm">Tidak ada catatan log kehadiran yang sesuai.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg sm:rounded-xl border border-gray-100">
                <table className="w-full text-left border-collapse text-[11px] sm:text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-gray-700 font-bold">
                      <th className="p-2 sm:p-3">Tanggal</th>
                      <th className="p-2 sm:p-3 text-center">Jam Ke</th>
                      <th className="p-2 sm:p-3">Mata Pelajaran</th>
                      <th className="p-2 sm:p-3">NIS</th>
                      <th className="p-2 sm:p-3">Nama Siswa</th>
                      <th className="p-2 sm:p-3">Kelas</th>
                      <th className="p-2 sm:p-3 text-center">Status</th>
                      <th className="p-2 sm:p-3">Keterangan / Alasan</th>
                      <th className="p-2 sm:p-3">Metode & Waktu</th>
                      <th className="p-2 sm:p-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredRecords.map((rec, idx) => (
                      <tr key={`${rec.tanggal}-${rec.nis}-${rec.jamKe || "J1"}-${rec.mataPelajaran || ""}-${idx}`} className="hover:bg-gray-50/50 transition">
                        <td className="p-2 sm:p-3 font-semibold text-gray-600 whitespace-nowrap">
                          {rec.tanggal}
                        </td>
                        <td className="p-2 sm:p-3 text-center">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 font-extrabold text-[10px] sm:text-xs">
                            {rec.jamKe === "J2" ? "Jam 2 (J2)" : rec.jamKe === "J3" ? "Jam 3 (J3)" : "Jam 1 (J1)"}
                          </span>
                        </td>
                        <td className="p-2 sm:p-3 text-indigo-700 font-medium">
                          📚 {rec.mataPelajaran || "Umum"}
                        </td>
                        <td className="p-2 sm:p-3 font-mono font-medium text-gray-500">
                          {rec.nis}
                        </td>
                        <td className="p-2 sm:p-3 font-bold text-gray-900">
                          {rec.nama}
                        </td>
                        <td className="p-2 sm:p-3 text-gray-600">
                          {rec.kelas}
                        </td>
                        <td className="p-2 sm:p-3 text-center">
                          <span className={`inline-block px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold ${
                            rec.status === "Hadir" ? "bg-emerald-50 text-emerald-700" :
                            rec.status === "Sakit" ? "bg-amber-50 text-amber-700" :
                            rec.status === "Izin" ? "bg-blue-50 text-blue-700" :
                            "bg-red-50 text-red-700"
                          }`}>
                            {rec.status === "Hadir" ? "🟢 Hadir" :
                             rec.status === "Sakit" ? "🟡 Sakit" :
                             rec.status === "Izin" ? "🔵 Izin" :
                             "🔴 Alfa"}
                          </span>
                        </td>
                        <td className="p-2 sm:p-3 text-gray-600 text-xs">
                          {rec.keterangan ? (
                            <span className="font-medium text-gray-800 bg-gray-50 px-2 py-0.5 rounded border border-gray-100">
                              {rec.keterangan}
                            </span>
                          ) : (
                            <span className="text-gray-300">-</span>
                          )}
                        </td>
                        <td className="p-2 sm:p-3 text-gray-500 font-light text-[10px] sm:text-xs">
                          <span className="block font-semibold">{rec.metode}</span>
                          {rec.waktu && <span className="block text-[9px] sm:text-[10px] text-gray-400 font-mono">Pukul {rec.waktu}</span>}
                        </td>
                        <td className="p-2 sm:p-3 text-center">
                          <button
                            onClick={() => {
                              setRecordToDelete(rec);
                            }}
                            className="bg-red-50 hover:bg-red-100 text-red-600 p-1.5 sm:p-2 rounded-lg transition cursor-pointer inline-flex items-center"
                            title="Hapus Presensi"
                          >
                            <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}

      {/* Custom Confirmation Modal */}
      {recordToDelete !== null && (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in no-print">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl border border-gray-100 animate-in scale-in duration-150">
            <div className="flex items-center space-x-3 text-red-600 mb-4">
              <div className="p-3 bg-red-50 rounded-full">
                <Trash2 className="h-6 w-6" />
              </div>
              <h4 className="text-lg font-bold font-display text-gray-900">Hapus Log Presensi</h4>
            </div>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Apakah Anda yakin ingin menghapus catatan presensi untuk siswa <strong className="text-gray-900">"{recordToDelete.nama}"</strong> pada sesi <strong className="text-gray-900">{recordToDelete.jamKe || "J1"}</strong> mata pelajaran <strong className="text-gray-900">"{recordToDelete.mataPelajaran || "Umum"}"</strong> tanggal <strong className="text-gray-900">{recordToDelete.tanggal}</strong>?
            </p>
            <div className="flex space-x-3 justify-end">
              <button
                onClick={() => setRecordToDelete(null)}
                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold rounded-xl transition cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  onDeleteRecord(recordToDelete.tanggal, recordToDelete.nis, recordToDelete.mataPelajaran, recordToDelete.jamKe);
                  setRecordToDelete(null);
                }}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl transition cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="h-4 w-4" />
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
