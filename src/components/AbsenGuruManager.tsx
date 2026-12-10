import React, { useState, useEffect, useRef } from "react";
import { Guru, RekorAbsenGuru, StatusKehadiran, Jadwal, AppBranding } from "../types";
import { syncToFirestore, subscribeToDataset } from "../services/firebaseSync";
import { DEFAULT_BRANDING } from "./BrandingManager";
import { 
  UserCheck, 
  Users, 
  CalendarDays, 
  Plus, 
  Edit2, 
  Trash2, 
  Search, 
  Save, 
  RotateCcw, 
  Download, 
  Upload, 
  FileSpreadsheet, 
  CheckCircle, 
  AlertCircle,
  Clock,
  Briefcase,
  X,
  Printer,
  FileText,
  GraduationCap
} from "lucide-react";
import * as XLSX from "xlsx";

// Default pre-populated teachers matching DEFAULT_JADWAL
const DEFAULT_GURU: Guru[] = [
  { nip: "19810512", nama: "Pak Budi, S.Kom.", jenisKelamin: "Laki-laki", kontak: "081234567890", hariMasuk: ["Senin"], jabatan: "Wali Kelas XI PPLG" },
  { nip: "19850924", nama: "Bu Sri, M.T.", jenisKelamin: "Perempuan", kontak: "081234567891", hariMasuk: ["Selasa"], jabatan: "Wali Kelas XI TKJ" },
  { nip: "19780415", nama: "Pak Ahmad, S.Pd.", jenisKelamin: "Laki-laki", kontak: "081234567892", hariMasuk: ["Rabu"], jabatan: "Kepala Sekolah" },
  { nip: "19891102", nama: "Bu Indah, M.Pd.", jenisKelamin: "Perempuan", kontak: "081234567893", hariMasuk: ["Kamis"], jabatan: "Bendahara Sekolah" },
  { nip: "19920130", nama: "Ms. Jane, M.A.", jenisKelamin: "Perempuan", kontak: "081234567894", hariMasuk: ["Jumat"], jabatan: "Guru Mata Pelajaran" },
];

interface AbsenGuruManagerProps {
  jadwalList?: Jadwal[];
  forceTab?: "absen" | "data" | "rekap";
  hideHeaderTabs?: boolean;
}

export default function AbsenGuruManager({ 
  jadwalList = [],
  forceTab,
  hideHeaderTabs = false,
}: AbsenGuruManagerProps) {
  // Navigation internal state
  const [currentSubTab, setCurrentSubTab] = useState<"absen" | "data" | "rekap">("absen");

  useEffect(() => {
    if (forceTab) {
      setCurrentSubTab(forceTab);
    }
  }, [forceTab]);

  // Teachers State (persisted)
  const [teachers, setTeachers] = useState<Guru[]>([]);
  // Attendance records state (persisted)
  const [attendanceRecords, setAttendanceRecords] = useState<RekorAbsenGuru[]>([]);

  // Daily attendance active date
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );

  // CRUD State for Data Guru
  const [nip, setNip] = useState("");
  const [nama, setNama] = useState("");
  const [jenisKelamin, setJenisKelamin] = useState<"Laki-laki" | "Perempuan">("Laki-laki");
  const [kontak, setKontak] = useState("");
  const [jabatan, setJabatan] = useState("");
  const [selectedHariMasuk, setSelectedHariMasuk] = useState<string[]>(["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]);
  const [filterHariSaja, setFilterHariSaja] = useState<boolean>(true); // filter to scheduled day by default
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [guruToDeleteNip, setGuruToDeleteNip] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Daily comments map (not saved inside records but synced when saved)
  const [comments, setComments] = useState<Record<string, string>>({});

  // Monthly rekap filters
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);

  // App Branding state for official Kop Sekolah
  const [branding, setBranding] = useState<AppBranding>(() => {
    const saved = localStorage.getItem("smk_branding");
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return DEFAULT_BRANDING;
  });

  // Salary/Honor Settings for calculated honor
  const [salarySettings, setSalarySettings] = useState<Record<string, any>>(() => {
    const saved = localStorage.getItem("smk_teachers_salary_settings");
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return {};
  });

  useEffect(() => {
    const handleBrandingSync = () => {
      const savedB = localStorage.getItem("smk_branding");
      if (savedB) {
        try { setBranding(JSON.parse(savedB)); } catch (e) {}
      }
      const savedS = localStorage.getItem("smk_teachers_salary_settings");
      if (savedS) {
        try { setSalarySettings(JSON.parse(savedS)); } catch (e) {}
      }
    };
    handleBrandingSync();
    window.addEventListener("storage", handleBrandingSync);
    window.addEventListener("smk_branding_updated", handleBrandingSync);
    return () => {
      window.removeEventListener("storage", handleBrandingSync);
      window.removeEventListener("smk_branding_updated", handleBrandingSync);
    };
  }, []);

  // Status message timing out
  useEffect(() => {
    if (successMsg || errorMsg) {
      const timer = setTimeout(() => {
        setSuccessMsg("");
        setErrorMsg("");
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [successMsg, errorMsg]);

  // Load from localStorage
  useEffect(() => {
    const savedTeachers = localStorage.getItem("smk_teachers_db");
    if (savedTeachers) {
      try {
        const parsed = JSON.parse(savedTeachers) as Guru[];
        const migrated = parsed.map(g => {
          let updated = { ...g };
          if (!updated.hariMasuk || updated.hariMasuk.length === 0) {
            const def = DEFAULT_GURU.find(dg => dg.nip === g.nip);
            updated.hariMasuk = def?.hariMasuk || ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];
          }
          if (!updated.jabatan) {
            const def = DEFAULT_GURU.find(dg => dg.nip === g.nip);
            updated.jabatan = def?.jabatan || "Guru Mata Pelajaran";
          }
          return updated;
        });
        setTeachers(migrated);
      } catch (e) {
        setTeachers(DEFAULT_GURU);
      }
    } else {
      setTeachers(DEFAULT_GURU);
      localStorage.setItem("smk_teachers_db", JSON.stringify(DEFAULT_GURU));
    }

    const savedRecords = localStorage.getItem("smk_teachers_attendance");
    if (savedRecords) {
      try {
        setAttendanceRecords(JSON.parse(savedRecords));
      } catch (e) {
        setAttendanceRecords([]);
      }
    } else {
      // Add some sample previous attendance records
      const records: RekorAbsenGuru[] = [];
      const pastDaysCount = 5;
      for (let i = 1; i <= pastDaysCount; i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        // Skip weekend
        if (d.getDay() !== 0 && d.getDay() !== 6) {
          const dateStr = d.toISOString().split("T")[0];
          DEFAULT_GURU.forEach(g => {
            records.push({
              tanggal: dateStr,
              nip: g.nip,
              nama: g.nama,
              status: Math.random() > 0.08 ? "Hadir" : "Izin",
              waktu: "07:15",
              keterangan: "Tepat waktu"
            });
          });
        }
      }
      setAttendanceRecords(records);
      localStorage.setItem("smk_teachers_attendance", JSON.stringify(records));
    }

    // Subscribe to real-time Firestore listeners for teachers and teacher attendance
    const unsubTeachers = subscribeToDataset("smk_teachers_db", (data) => {
      if (Array.isArray(data)) setTeachers(data);
    });

    const unsubAttendance = subscribeToDataset("smk_teachers_attendance", (data) => {
      if (Array.isArray(data)) setAttendanceRecords(data);
    });

    return () => {
      unsubTeachers();
      unsubAttendance();
    };
  }, []);

  // Save changes to LocalStorage and Firestore real-time database helpers
  const saveTeachersToDb = (newTeachers: Guru[]) => {
    setTeachers(newTeachers);
    syncToFirestore("smk_teachers_db", newTeachers);
    window.dispatchEvent(new Event("smk_teachers_updated"));
  };

  const saveAttendanceToDb = (newRecords: RekorAbsenGuru[]) => {
    setAttendanceRecords(newRecords);
    syncToFirestore("smk_teachers_attendance", newRecords);
  };

  // Setup/Find daily record status
  const getTeacherStatusOnDate = (nip: string): StatusKehadiran => {
    const record = attendanceRecords.find(
      (r) => r.tanggal === selectedDate && r.nip === nip
    );
    return record ? record.status : "Alfa"; // default langsung aktif di Alfa (bukan Hadir)
  };

  const getTeacherCommentOnDate = (nip: string): string => {
    const record = attendanceRecords.find(
      (r) => r.tanggal === selectedDate && r.nip === nip
    );
    return record ? record.keterangan || "" : "";
  };

  // Change individual teacher attendance status
  const handleTeacherStatusChange = (nip: string, status: StatusKehadiran) => {
    const teacher = teachers.find((t) => t.nip === nip);
    if (!teacher) return;

    const timeString = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit"
    });

    // Update attendanceRecords state directly
    const existingIndex = attendanceRecords.findIndex(
      (r) => r.tanggal === selectedDate && r.nip === nip
    );

    let newRecords = [...attendanceRecords];

    if (existingIndex > -1) {
      newRecords[existingIndex] = {
        ...newRecords[existingIndex],
        status,
        waktu: timeString,
        keterangan: comments[nip] || newRecords[existingIndex].keterangan || ""
      };
    } else {
      newRecords.push({
        tanggal: selectedDate,
        nip,
        nama: teacher.nama,
        status,
        waktu: timeString,
        keterangan: comments[nip] || ""
      });
    }

    saveAttendanceToDb(newRecords);
  };

  // Sync comment updates
  const handleCommentChange = (nip: string, val: string) => {
    setComments(prev => ({ ...prev, [nip]: val }));
    
    // Auto-update if record exists
    const existingIndex = attendanceRecords.findIndex(
      (r) => r.tanggal === selectedDate && r.nip === nip
    );
    if (existingIndex > -1) {
      const newRecords = [...attendanceRecords];
      newRecords[existingIndex].keterangan = val;
      saveAttendanceToDb(newRecords);
    }
  };

  // Helper to translate date to Indonesian day name
  const getIndonesianDayName = (dateStr: string): string => {
    const date = new Date(dateStr);
    const day = date.getDay();
    const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    return days[day];
  };

  const activeDayName = getIndonesianDayName(selectedDate);

  const isTeacherScheduledOnDay = (guru: Guru, dayName: string): boolean => {
    // 1. Check explicit hariMasuk if set
    if (guru.hariMasuk && guru.hariMasuk.length > 0) {
      return guru.hariMasuk.includes(dayName);
    }
    
    // 2. Check if they have a schedule in the master schedule list
    if (jadwalList && jadwalList.length > 0) {
      const hasJadwal = jadwalList.some(
        (j) => j.guru === guru.nama && j.istilah.toLowerCase().includes(dayName.toLowerCase())
      );
      if (hasJadwal) return true;
    }
    
    // Fallback to weekdays
    return ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"].includes(dayName);
  };

  const teachersToDisplay = teachers.filter((guru) => {
    if (!filterHariSaja) return true;
    return isTeacherScheduledOnDay(guru, activeDayName);
  });

  // Mark all displayed teachers as Hadir for selected date
  const setAllTeachersHadir = () => {
    const timeString = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit"
    });

    let newRecords = [...attendanceRecords];

    teachersToDisplay.forEach((t) => {
      const existingIndex = newRecords.findIndex(
        (r) => r.tanggal === selectedDate && r.nip === t.nip
      );

      if (existingIndex > -1) {
        newRecords[existingIndex] = {
          ...newRecords[existingIndex],
          status: "Hadir",
          waktu: timeString
        };
      } else {
        newRecords.push({
          tanggal: selectedDate,
          nip: t.nip,
          nama: t.nama,
          status: "Hadir",
          waktu: timeString,
          keterangan: ""
        });
      }
    });

    saveAttendanceToDb(newRecords);
    setSuccessMsg(`Seluruh guru yang terjadwal (${teachersToDisplay.length} orang) berhasil ditandai HADIR!`);
  };

  // Mark all displayed teachers as Alfa for selected date
  const setAllTeachersAlfa = () => {
    const timeString = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit"
    });

    let newRecords = [...attendanceRecords];

    teachersToDisplay.forEach((t) => {
      const existingIndex = newRecords.findIndex(
        (r) => r.tanggal === selectedDate && r.nip === t.nip
      );

      if (existingIndex > -1) {
        newRecords[existingIndex] = {
          ...newRecords[existingIndex],
          status: "Alfa",
          waktu: timeString
        };
      } else {
        newRecords.push({
          tanggal: selectedDate,
          nip: t.nip,
          nama: t.nama,
          status: "Alfa",
          waktu: timeString,
          keterangan: ""
        });
      }
    });

    saveAttendanceToDb(newRecords);
    setSuccessMsg(`Seluruh guru yang terjadwal (${teachersToDisplay.length} orang) berhasil disetel ALFA!`);
  };

  // CRUD: Add or Edit teacher
  const handleTeacherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!nip.trim() || !nama.trim()) {
      setErrorMsg("NIP dan Nama Lengkap wajib diisi!");
      return;
    }

    // Verify NIP uniqueness
    const duplicate = teachers.some((t, idx) => t.nip === nip.trim() && idx !== editIndex);
    if (duplicate) {
      setErrorMsg(`Guru dengan NIP ${nip} sudah terdaftar!`);
      return;
    }

    const dataGuru: Guru = {
      nip: nip.trim(),
      nama: nama.trim(),
      jenisKelamin,
      kontak: kontak.trim(),
      hariMasuk: selectedHariMasuk,
      jabatan: jabatan.trim() || "Guru Mata Pelajaran"
    };

    let newTeachers = [...teachers];
    if (editIndex === null) {
      newTeachers.push(dataGuru);
      setSuccessMsg(`Berhasil menambahkan guru: ${dataGuru.nama}`);
    } else {
      newTeachers[editIndex] = dataGuru;
      setSuccessMsg(`Berhasil memperbarui data guru: ${dataGuru.nama}`);
      setEditIndex(null);
    }

    saveTeachersToDb(newTeachers);

    // Reset Form
    setNip("");
    setNama("");
    setJenisKelamin("Laki-laki");
    setKontak("");
    setJabatan("");
    setSelectedHariMasuk(["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]);
    setIsFormOpen(false);
  };

  const handleEditTeacher = (index: number) => {
    const t = teachers[index];
    setNip(t.nip);
    setNama(t.nama);
    setJenisKelamin(t.jenisKelamin);
    setKontak(t.kontak || "");
    setJabatan(t.jabatan || "");
    setSelectedHariMasuk(t.hariMasuk || ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]);
    setEditIndex(index);
    setErrorMsg("");
    setSuccessMsg("");
    setIsFormOpen(true);
  };

  const handleCancelEdit = () => {
    setNip("");
    setNama("");
    setJenisKelamin("Laki-laki");
    setKontak("");
    setJabatan("");
    setSelectedHariMasuk(["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]);
    setEditIndex(null);
    setErrorMsg("");
    setIsFormOpen(false);
  };

  const handleDeleteTeacher = (nip: string) => {
    const updated = teachers.filter((t) => t.nip !== nip);
    saveTeachersToDb(updated);
    setSuccessMsg("Data guru berhasil dihapus.");
    setGuruToDeleteNip(null);
  };

  // Upload Excel template
  const downloadTeacherTemplate = () => {
    const header = [["NIP", "Nama Lengkap", "Jenis Kelamin (Laki-laki/Perempuan)", "Kontak/HP", "Jabatan"]];
    const sampleRows = [
      ["19810512", "Pak Budi Hartono, S.Kom.", "Laki-laki", "081234567890", "Wali Kelas XI PPLG"],
      ["19850924", "Bu Sri Wahyuni, M.T.", "Perempuan", "081234567891", "Wali Kelas XI TKJ"],
    ];
    const ws = XLSX.utils.aoa_to_sheet([...header, ...sampleRows]);
    ws["!cols"] = [
      { wch: 15 }, // NIP
      { wch: 30 }, // Nama Lengkap
      { wch: 18 }, // JK
      { wch: 15 }, // Kontak
      { wch: 25 }  // Jabatan
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Format_Guru");
    XLSX.writeFile(wb, "Format_Upload_Guru_SMK.xlsx");
  };

  // Process uploaded Excel
  const handleTeacherExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 });

        if (rows.length < 2) {
          setErrorMsg("Data kosong atau format salah!");
          return;
        }

        const imported: Guru[] = [];
        for (let i = 1; i < rows.length; i++) {
          const r = rows[i];
          if (!r[0] || !r[1]) continue;

          imported.push({
            nip: String(r[0]).trim(),
            nama: String(r[1]).trim(),
            jenisKelamin: r[2] && String(r[2]).toLowerCase().includes("perempuan") ? "Perempuan" : "Laki-laki",
            kontak: r[3] ? String(r[3]).trim() : "",
            jabatan: r[4] ? String(r[4]).trim() : "Guru Mata Pelajaran"
          });
        }

        // Merge with existing or overwrite duplicates
        const merged = [...teachers];
        imported.forEach(imp => {
          const idx = merged.findIndex(t => t.nip === imp.nip);
          if (idx > -1) {
            merged[idx] = imp;
          } else {
            merged.push(imp);
          }
        });

        saveTeachersToDb(merged);
        setSuccessMsg(`Berhasil mengimpor ${imported.length} data guru dari Excel!`);
      } catch (e) {
        setErrorMsg("Gagal membaca file Excel. Harap periksa format data.");
      }
    };
    reader.readAsArrayBuffer(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Filter list of teachers in search
  const filteredTeachers = teachers.filter((t) => {
    const q = searchQuery.toLowerCase();
    return (
      t.nip.toLowerCase().includes(q) ||
      t.nama.toLowerCase().includes(q) ||
      (t.jabatan && t.jabatan.toLowerCase().includes(q))
    );
  });

  // Calculate monthly stats for the active filter (Month, Year)
  const getTeacherMonthlyStats = (nip: string) => {
    // filter records that belong to chosen month & year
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

    const totalDays = monthlyRecords.length;
    const percentage = totalDays > 0 ? (counts.Hadir / totalDays) * 100 : 100; // default 100% if no data

    return {
      ...counts,
      totalDays,
      percentage
    };
  };

  // Helper to calculate Honor per teacher based on attendance
  const getTeacherHonorEstimate = (nip: string, hadirCount: number) => {
    const s = salarySettings[nip] || {};
    const tarif = typeof s.tarifKehadiran === "number" ? s.tarifKehadiran : 100000;
    const tunjangan = typeof s.tunjangan === "number" ? s.tunjangan : 150000;
    const lembur = (s.jumlahLembur || 0) * (s.tarifLembur || 25000);
    return (hadirCount * tarif) + tunjangan + lembur;
  };

  const formatIDR = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(num);
  };

  const handlePrintPDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      window.print();
      return;
    }

    const monthsName = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    const monthLabel = monthsName[selectedMonth - 1];
    const titleStr = `REKAP KEHADIRAN GURU - BULAN ${monthLabel.toUpperCase()} ${selectedYear}`;
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    // Dynamic signatures
    const kepsekGuru = teachers.find(t => 
      t.jabatan && (
        t.jabatan.toLowerCase().includes("kepala sekolah") || 
        t.jabatan.toLowerCase().includes("kepsek") ||
        t.jabatan.toLowerCase().includes("kepala")
      )
    );
    const bendaharaGuru = teachers.find(t => 
      t.jabatan && (
        t.jabatan.toLowerCase().includes("bendahara") || 
        t.jabatan.toLowerCase().includes("keuangan") ||
        t.jabatan.toLowerCase().includes("kasir")
      )
    );

    const kepsekNama = kepsekGuru ? kepsekGuru.nama : (teachers.find(t => t.nip === "19780415")?.nama || "Pak Ahmad, S.Pd.");
    const kepsekNipStr = kepsekGuru ? (kepsekGuru.nip || "-") : (teachers.find(t => t.nip === "19780415")?.nip || "19780415");

    // Dynamic Bendahara linked directly to "Surat Permohonan Dana" (smk_surat_details)
    const getBendaharaInfo = () => {
      try {
        const savedSurat = localStorage.getItem("smk_surat_details");
        if (savedSurat) {
          const p = JSON.parse(savedSurat);
          if (p.petitionerNama && p.petitionerNama.trim() !== "") {
            return {
              nama: p.petitionerNama,
              nip: p.petitionerNoId || "19891102"
            };
          }
        }
      } catch (e) {}

      return {
        nama: bendaharaGuru ? bendaharaGuru.nama : (teachers.find(t => t.nip === "19891102")?.nama || "Bu Indah, M.Pd."),
        nip: bendaharaGuru ? (bendaharaGuru.nip || "19891102") : (teachers.find(t => t.nip === "19891102")?.nip || "19891102")
      };
    };

    const bendaharaInfo = getBendaharaInfo();
    const bendaharaNama = bendaharaInfo.nama;
    const bendaharaNipStr = bendaharaInfo.nip;

    // Build Table Header Days
    let dayHeaderHtml = "";
    daysArray.forEach((d) => {
      const dayOfWeek = new Date(selectedYear, selectedMonth - 1, d).getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const bg = isWeekend ? "#fee2e2" : "#f8fafc";
      const color = isWeekend ? "#dc2626" : "#334155";
      dayHeaderHtml += `<th style="border: 1px solid #94a3b8; padding: 4px; text-align: center; font-size: 8.5px; width: 22px; background-color: ${bg}; color: ${color};">${d}</th>`;
    });

    // Build Rows
    let rowsHtml = "";
    teachers.forEach((guru, idx) => {
      const stats = getTeacherMonthlyStats(guru.nip);

      let dayCellsHtml = "";
      daysArray.forEach((d) => {
        const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const record = attendanceRecords.find(r => r.tanggal === dateStr && r.nip === guru.nip);

        let code = "-";
        let color = "#cbd5e1";
        let bg = "transparent";

        if (record) {
          if (record.status === "Hadir") { code = "H"; color = "#15803d"; bg = "#dcfce7"; }
          else if (record.status === "Sakit") { code = "S"; color = "#b45309"; bg = "#fef3c7"; }
          else if (record.status === "Izin") { code = "I"; color = "#1d4ed8"; bg = "#dbeafe"; }
          else if (record.status === "Alfa") { code = "A"; color = "#b91c1c"; bg = "#fee2e2"; }
        }

        dayCellsHtml += `<td style="border: 1px solid #cbd5e1; padding: 3px; text-align: center; font-size: 8.5px; font-weight: bold; color: ${color}; background-color: ${bg};">${code}</td>`;
      });

      rowsHtml += `
        <tr>
          <td style="border: 1px solid #cbd5e1; padding: 4px; text-align: center; font-size: 9px;">${idx + 1}</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px; font-family: monospace; font-size: 9px; text-align: center;">${guru.nip}</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px; font-weight: bold; font-size: 9px; text-align: left;">${guru.nama}</td>
          ${dayCellsHtml}
          <td style="border: 1px solid #cbd5e1; padding: 4px; text-align: center; font-weight: bold; color: #15803d; background-color: #f0fdf4; font-size: 9px;">${stats.Hadir}</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px; text-align: center; font-weight: bold; color: #b45309; background-color: #fffbeb; font-size: 9px;">${stats.Sakit}</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px; text-align: center; font-weight: bold; color: #1d4ed8; background-color: #eff6ff; font-size: 9px;">${stats.Izin}</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px; text-align: center; font-weight: bold; color: #b91c1c; background-color: #fef2f2; font-size: 9px;">${stats.Alfa}</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px; text-align: center; font-weight: bold; background-color: #f8fafc; font-size: 9px;">${stats.totalDays} hr</td>
          <td style="border: 1px solid #cbd5e1; padding: 4px; text-align: center; font-weight: bold; background-color: #eff6ff; color: #1e40af; font-size: 9px;">${stats.percentage.toFixed(0)}%</td>
        </tr>
      `;
    });

    const dateStr = `${new Date().getDate()} ${monthLabel} ${selectedYear}`;

    printWindow.document.write(`
      <html>
        <head>
          <title>${titleStr}</title>
          <style>
            @page { size: landscape; margin: 0.8cm; }
            body { font-family: 'Inter', system-ui, -apple-system, sans-serif; padding: 15px; color: #0f172a; line-height: 1.3; }
            .header-container { display: flex; align-items: center; justify-content: space-between; border-bottom: 4px double #0f172a; padding-bottom: 10px; margin-bottom: 12px; }
            .logo-placeholder { width: 55px; height: 55px; object-fit: contain; }
            .kop-text { flex-grow: 1; text-align: center; }
            .kop-text h1 { margin: 0; font-size: 16px; text-transform: uppercase; font-weight: 900; letter-spacing: 0.5px; }
            .kop-text p { margin: 2px 0; font-size: 9.5px; color: #334155; }
            .report-title { text-align: center; margin-bottom: 12px; }
            .report-title h2 { margin: 0; font-size: 13.5px; font-weight: 800; text-transform: uppercase; text-decoration: underline; }
            .report-title p { margin: 3px 0 0 0; font-size: 9.5px; color: #475569; font-weight: 600; }
            .legend { display: flex; gap: 12px; justify-content: center; font-size: 8.5px; margin-bottom: 10px; font-weight: bold; }
            table { width: 100%; border-collapse: collapse; margin-top: 5px; font-size: 8.5px; }
            th { border: 1px solid #0f172a; padding: 4px; font-weight: bold; font-size: 8.5px; text-transform: uppercase; background-color: #f1f5f9; text-align: center; }
            td { border: 1px solid #cbd5e1; }
            .footer-sig { display: flex; justify-content: space-between; margin-top: 25px; page-break-inside: avoid; }
            .sig-box { text-align: center; width: 220px; font-size: 9.5px; }
            .sig-space { height: 50px; }
            .sig-name { font-weight: bold; text-decoration: underline; margin-bottom: 2px; }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body onload="window.print()">
          <div class="header-container">
            ${branding.logoUrl ? `<img class="logo-placeholder" src="${branding.logoUrl}" referrerPolicy="no-referrer" />` : `<div style="width: 55px; height: 55px; display: flex; align-items: center; justify-content: center;"><svg style="width: 45px; height: 45px; color: #0f172a;" fill="currentColor" viewBox="0 0 24 24"><path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3z"/><path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z"/></svg></div>`}
            <div class="kop-text">
              ${branding.kopYayasan ? `<p style="font-weight: bold; text-transform: uppercase; font-size: 10px; letter-spacing: 1px;">${branding.kopYayasan}</p>` : ""}
              <h1>${branding.kopSekolah || branding.schoolName}</h1>
              ${branding.kopNpsn ? `<p style="font-weight: 600;">${branding.kopNpsn}</p>` : ""}
              ${branding.kopAlamat ? `<p>${branding.kopAlamat}</p>` : ""}
              ${branding.kopKontak ? `<p style="font-style: italic; color: #64748b;">${branding.kopKontak}</p>` : ""}
            </div>
            <div style="width: 55px;"></div>
          </div>

          <div class="report-title">
            <h2>REKAPITULASI KEHADIRAN GURU</h2>
            <p>PERIODE: BULAN ${monthLabel.toUpperCase()} ${selectedYear}</p>
          </div>

          <div class="legend">
            <span>KETERANGAN:</span>
            <span style="color: #15803d;">[H] HADIR</span>
            <span style="color: #b45309;">[S] SAKIT</span>
            <span style="color: #1d4ed8;">[I] IZIN</span>
            <span style="color: #b91c1c;">[A] ALFA</span>
            <span style="color: #cbd5e1;">[-] KOSONG</span>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 25px;">No</th>
                <th style="width: 80px;">NIP</th>
                <th style="text-align: left; min-width: 140px;">Nama Lengkap</th>
                ${dayHeaderHtml}
                <th style="width: 25px; color: #15803d; background-color: #f0fdf4;">H</th>
                <th style="width: 25px; color: #b45309; background-color: #fffbeb;">S</th>
                <th style="width: 25px; color: #1d4ed8; background-color: #eff6ff;">I</th>
                <th style="width: 25px; color: #b91c1c; background-color: #fef2f2;">A</th>
                <th style="width: 40px; background-color: #f8fafc;">Total</th>
                <th style="width: 40px; background-color: #eff6ff;">%</th>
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
              <p class="sig-name">${kepsekNama}</p>
              <p style="font-size: 8.5px; color: #64748b; margin-top: -5px;">NIP. ${kepsekNipStr}</p>
            </div>
            
            <div class="sig-box">
              <p>${(branding as any)?.kotaSurat || "Sampang"}, ${dateStr}</p>
              <p style="font-weight: bold; margin-top: -3px;">Bendahara Sekolah</p>
              <div class="sig-space"></div>
              <p class="sig-name">${bendaharaNama}</p>
              <p style="font-size: 8.5px; color: #64748b; margin-top: -5px;">NIP. ${bendaharaNipStr}</p>
            </div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Export monthly rekap to Excel
  const exportMonthlyRekapToExcel = () => {
    const monthsName = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    const monthLabel = monthsName[selectedMonth - 1];
    
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const excelData = teachers.map((t, idx) => {
      const stats = getTeacherMonthlyStats(t.nip);
      const row: any = {
        "No": idx + 1,
        "NIP": t.nip,
        "Nama Guru": t.nama,
      };

      // Add each day column
      daysArray.forEach((d) => {
        const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const record = attendanceRecords.find(r => r.tanggal === dateStr && r.nip === t.nip);
        let statusChar = "-";
        if (record) {
          if (record.status === "Hadir") statusChar = "H";
          else if (record.status === "Sakit") statusChar = "S";
          else if (record.status === "Izin") statusChar = "I";
          else if (record.status === "Alfa") statusChar = "A";
        }
        row[`Tgl ${d}`] = statusChar;
      });

      row["🟢 Hadir"] = stats.Hadir;
      row["🟡 Sakit"] = stats.Sakit;
      row["🔵 Izin"] = stats.Izin;
      row["🔴 Alfa"] = stats.Alfa;
      row["Total Presensi"] = stats.totalDays;
      row["Persentase Kehadiran (%)"] = `${stats.percentage.toFixed(1)}%`;

      return row;
    });

    const ws = XLSX.utils.json_to_sheet(excelData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Rekap Guru`);

    ws["!cols"] = [
      { wch: 5 },  // No
      { wch: 15 }, // NIP
      { wch: 30 }, // Nama
      ...daysArray.map(() => ({ wch: 6 })), // Tgl columns
      { wch: 10 }, // H
      { wch: 10 }, // S
      { wch: 10 }, // I
      { wch: 10 }, // A
      { wch: 15 }, // Total
      { wch: 22 }  // Persentase
    ];

    XLSX.writeFile(wb, `Rekap_Kehadiran_Guru_${monthLabel}_${selectedYear}.xlsx`);
  };

  return (
    <div className={hideHeaderTabs ? "space-y-6" : "bg-white p-6 rounded-2xl shadow-md border border-gray-100 space-y-6"}>
      
      {/* Tab Navigation header */}
      {!hideHeaderTabs && (
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-gray-100">
          <div>
            <h3 className="text-xl font-display font-black text-gray-800 flex items-center space-x-2">
              <Briefcase className="h-6 w-6 text-amber-500" />
              <span>📋 Kelola Absensi & Data Guru</span>
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Presensi harian guru, kelola basis data, dan rekap persentase kehadiran bulanan.
            </p>
          </div>

          {/* Option Tabs */}
          <div className="inline-flex bg-gray-100 p-1 rounded-xl self-stretch md:self-auto">
            <button
              onClick={() => setCurrentSubTab("absen")}
              className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition duration-150 ${
                currentSubTab === "absen"
                  ? "bg-white text-gray-950 shadow-sm"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              Absen Harian
            </button>
            <button
              onClick={() => setCurrentSubTab("data")}
              className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition duration-150 ${
                currentSubTab === "data"
                  ? "bg-white text-gray-950 shadow-sm"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              Data Guru
            </button>
            <button
              onClick={() => setCurrentSubTab("rekap")}
              className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition duration-150 ${
                currentSubTab === "rekap"
                  ? "bg-white text-gray-950 shadow-sm"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              Rekap Bulanan
            </button>
          </div>
        </div>
      )}

      {/* Dynamic Alerts */}
      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center gap-2.5 shadow-sm text-xs">
          <CheckCircle className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
          <span className="font-bold">{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl flex items-center gap-2.5 shadow-sm text-xs">
          <AlertCircle className="h-4.5 w-4.5 text-red-600 shrink-0" />
          <span className="font-bold">{errorMsg}</span>
        </div>
      )}


      {/* ======================= TAB 1: ABSEN HARIAN ======================= */}
      {currentSubTab === "absen" && (
        <div className="space-y-6">
          {/* Controls */}
          <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-gray-50/50 p-4 rounded-xl border border-gray-100">
            <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Tanggal Presensi</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="border border-gray-200 p-2 text-sm rounded-lg bg-white font-bold text-gray-700 outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <div className="bg-amber-100 text-amber-900 text-xs px-3 py-1.5 rounded-lg font-bold border border-amber-200">
                📅 Hari: <span className="font-black">{activeDayName}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full xl:w-auto">
              {/* Filter toggle */}
              <div className="flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200 text-xs shadow-xs">
                <button
                  onClick={() => setFilterHariSaja(true)}
                  className={`flex-1 px-3 py-2 rounded-lg font-bold transition-all ${
                    filterHariSaja 
                      ? "bg-amber-500 text-white shadow-xs" 
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  Jadwal {activeDayName} Saja
                </button>
                <button
                  onClick={() => setFilterHariSaja(false)}
                  className={`flex-1 px-3 py-2 rounded-lg font-bold transition-all ${
                    !filterHariSaja 
                      ? "bg-amber-500 text-white shadow-xs" 
                      : "text-gray-500 hover:text-gray-900"
                  }`}
                >
                  Semua Guru
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={setAllTeachersAlfa}
                  className="bg-red-50 hover:bg-red-100 text-red-700 px-3.5 py-2.5 rounded-xl text-xs font-extrabold shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                  title="Tandai seluruh guru yang ditampilkan sebagai Alfa"
                >
                  <AlertCircle className="h-4 w-4" />
                  Setel {filterHariSaja ? "Semua Terjadwal" : "Semua"} Alfa
                </button>
                <button
                  type="button"
                  onClick={setAllTeachersHadir}
                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3.5 py-2.5 rounded-xl text-xs font-extrabold shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                  title="Tandai seluruh guru yang ditampilkan sebagai Hadir"
                >
                  <CheckCircle className="h-4 w-4" />
                  Setel {filterHariSaja ? "Semua Terjadwal" : "Semua"} Hadir
                </button>
              </div>
            </div>
          </div>

          {/* Teacher List Table with full colored status buttons */}
          {teachers.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <Users className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <p className="text-sm">Silakan tambahkan data guru di menu "Data Guru" terlebih dahulu.</p>
            </div>
          ) : teachersToDisplay.length === 0 ? (
            <div className="text-center py-12 text-gray-500 bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
              <AlertCircle className="h-10 w-10 text-amber-500 mx-auto mb-3 animate-pulse" />
              <p className="text-sm font-bold text-gray-800">Tidak Ada Guru Terjadwal Hari {activeDayName}</p>
              <p className="text-xs text-gray-400 mt-1 max-w-md mx-auto">
                Tidak ada guru yang dikonfigurasi masuk mengajar pada hari <strong>{activeDayName}</strong>. Klik tombol <strong>"Semua Guru"</strong> di atas jika ingin menampilkan dan mengabsen seluruh guru.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-100">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-700 font-bold">
                    <th className="p-4 border w-12 text-center">No</th>
                    <th className="p-4 border">Identitas Guru</th>
                    <th className="p-4 border min-w-[280px] text-center">Status Kehadiran Guru</th>
                    <th className="p-4 border min-w-[180px]">Catatan / Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {teachersToDisplay.map((guru, index) => {
                    const status = getTeacherStatusOnDate(guru.nip);
                    const savedComment = getTeacherCommentOnDate(guru.nip);
                    const currentComment = comments[guru.nip] !== undefined ? comments[guru.nip] : savedComment;

                    return (
                      <tr key={guru.nip} className="hover:bg-gray-50/20 transition">
                        <td className="p-4 border text-center text-gray-500 font-medium">{index + 1}</td>
                        <td className="p-4 border">
                          <div className="font-bold text-gray-900 text-xs sm:text-sm">{guru.nama}</div>
                          <div className="text-[10px] text-gray-400 mt-0.5 font-mono">
                            NIP: {guru.nip} | Jabatan: <span className="font-sans font-bold text-amber-800">{guru.jabatan || "Guru"}</span>
                          </div>
                          
                          {/* Schedule Badges */}
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            <span className="text-[9px] text-gray-400 self-center mr-1 font-bold">Hari Mengajar:</span>
                            {(guru.hariMasuk && guru.hariMasuk.length > 0 ? guru.hariMasuk : ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]).map((h) => {
                              const isToday = h === activeDayName;
                              return (
                                <span
                                  key={h}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${
                                    isToday
                                      ? "bg-amber-100 text-amber-800 border-amber-300 shadow-xs"
                                      : "bg-gray-50 text-gray-400 border-gray-100"
                                  }`}
                                >
                                  {h}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        
                        {/* Status Buttons (Full Color - Entire button is colored) */}
                        <td className="p-4 border text-center">
                          <div className="inline-flex rounded-xl bg-gray-100 p-1 select-none">
                            {[
                              { id: "Hadir", label: "Hadir", emoji: "🟢", color: "peer-checked:bg-emerald-600 peer-checked:text-white hover:bg-emerald-50/50" },
                              { id: "Sakit", label: "Sakit", emoji: "🟡", color: "peer-checked:bg-amber-500 peer-checked:text-white hover:bg-amber-50/50" },
                              { id: "Izin", label: "Izin", emoji: "🔵", color: "peer-checked:bg-blue-600 peer-checked:text-white hover:bg-blue-50/50" },
                              { id: "Alfa", label: "Alfa", emoji: "🔴", color: "peer-checked:bg-red-600 peer-checked:text-white hover:bg-red-50/50" },
                            ].map((statusObj) => (
                              <label key={statusObj.id} className="relative cursor-pointer">
                                <input
                                  type="radio"
                                  name={`status-guru-${guru.nip}`}
                                  checked={status === statusObj.id}
                                  onChange={() => handleTeacherStatusChange(guru.nip, statusObj.id as StatusKehadiran)}
                                  className="peer sr-only"
                                />
                                <span className={`block px-3 sm:px-4 py-2 rounded-lg text-xs font-black text-gray-600 transition duration-150 peer-checked:shadow-md ${statusObj.color}`}>
                                  {statusObj.emoji} {statusObj.label}
                                </span>
                              </label>
                            ))}
                          </div>
                        </td>

                        {/* Catatan / Keterangan */}
                        <td className="p-3 border">
                          <input
                            type="text"
                            placeholder="Alasan sakit / keterangan..."
                            value={currentComment}
                            onChange={(e) => handleCommentChange(guru.nip, e.target.value)}
                            className="w-full text-xs p-2 border border-gray-200 rounded-lg focus:border-amber-400 focus:ring-1 focus:ring-amber-400 outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}


      {/* ======================= TAB 2: KELOLA DATA GURU ======================= */}
      {currentSubTab === "data" && (
        <div className="space-y-6">
          <div className="space-y-4">
            
            {/* List and search */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                
                {/* Search bar */}
                <div className="relative w-full sm:max-w-xs">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari NIP, nama, jabatan..."
                    className="pl-9 pr-4 py-2 text-xs w-full border border-gray-200 bg-white rounded-xl focus:ring-2 focus:ring-amber-400 outline-none font-medium"
                  />
                </div>

                {/* Import / Export Options */}
                <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setNip("");
                      setNama("");
                      setJenisKelamin("Laki-laki");
                      setKontak("");
                      setJabatan("");
                      setSelectedHariMasuk(["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]);
                      setEditIndex(null);
                      setErrorMsg("");
                      setIsFormOpen(true);
                    }}
                    className="text-[10px] font-bold text-white bg-amber-500 hover:bg-amber-600 px-3 py-2 rounded-lg transition flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Tambah Guru</span>
                  </button>

                  <button
                    type="button"
                    onClick={downloadTeacherTemplate}
                    className="text-[10px] font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 px-2.5 py-2 rounded-lg transition flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="h-3 w-3" />
                    <span>Template</span>
                  </button>

                  <label className="text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-2 rounded-lg transition flex items-center gap-1 cursor-pointer">
                    <Upload className="h-3 w-3" />
                    <span>Import Excel</span>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleTeacherExcelUpload}
                      accept=".xlsx,.xls"
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Data Table */}
              <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white max-h-[600px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-30 shadow-xs">
                    <tr className="bg-gray-50 border-b border-gray-200 text-gray-700 font-bold">
                      <th className="p-3 text-center w-12 bg-gray-100 sticky left-0 z-40 shadow-xs">No</th>
                      <th className="p-3 min-w-[100px]">NIP</th>
                      <th className="p-3 min-w-[160px] bg-gray-100 sticky left-12 z-40 shadow-md">Nama Lengkap</th>
                      <th className="p-3 min-w-[150px]">Jabatan</th>
                      <th className="p-3 min-w-[60px]">L/P</th>
                      <th className="p-3 min-w-[120px]">Kontak</th>
                      <th className="p-3 text-center min-w-[100px]">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredTeachers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-8 text-gray-400">
                          Tidak ada data guru ditemukan.
                        </td>
                      </tr>
                    ) : (
                      filteredTeachers.map((g, index) => (
                        <tr key={g.nip} className="hover:bg-gray-50/20">
                          <td className="p-3 text-center text-gray-500 font-medium bg-gray-50/50 sticky left-0 z-20">{index + 1}</td>
                          <td className="p-3 font-mono text-gray-700">{g.nip}</td>
                          <td className="p-3 bg-white sticky left-12 z-20 shadow-md">
                            <div className="font-bold text-gray-900">{g.nama}</div>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {(g.hariMasuk && g.hariMasuk.length > 0 ? g.hariMasuk : ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]).map((h) => (
                                <span key={h} className="px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded text-[9px] font-bold">
                                  {h}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 bg-amber-50 text-amber-800 rounded-md border border-amber-100 text-[10px] font-bold">
                              {g.jabatan || "Guru Mata Pelajaran"}
                            </span>
                          </td>
                          <td className="p-3 text-gray-600">{g.jenisKelamin === "Laki-laki" ? "L" : "P"}</td>
                          <td className="p-3 text-gray-500 font-mono">{g.kontak || "-"}</td>
                          <td className="p-3 text-center">
                            <div className="flex justify-center gap-1">
                              <button
                                onClick={() => {
                                  // Find index in master teachers array
                                  const idx = teachers.findIndex(item => item.nip === g.nip);
                                  handleEditTeacher(idx);
                                }}
                                className="p-1 text-gray-500 hover:text-amber-600 hover:bg-amber-50 rounded-md transition cursor-pointer"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => setGuruToDeleteNip(g.nip)}
                                className="p-1 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-md transition cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>

          {/* Floating Form Modal / Overlay */}
          {isFormOpen && (
            <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl p-5 sm:p-6 w-full max-w-lg space-y-4 relative my-8">
                
                {/* Close Button */}
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>

                <h4 className="text-sm font-bold text-gray-800 flex items-center gap-1.5 border-b border-gray-100 pb-3 pr-8">
                  <Plus className="h-4.5 w-4.5 text-amber-500" />
                  <span>{editIndex !== null ? "Ubah Data Guru" : "Tambah Guru Baru"}</span>
                </h4>

                <form onSubmit={handleTeacherSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">NIP (Nomor Induk Pegawai)</label>
                    <input
                      type="text"
                      value={nip}
                      onChange={(e) => setNip(e.target.value)}
                      placeholder="Contoh: 19810512"
                      className="w-full p-2.5 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-amber-400 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Nama Lengkap & Gelar</label>
                    <input
                      type="text"
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      placeholder="Contoh: Pak Budi Hartono, S.Kom."
                      className="w-full p-2.5 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-amber-400 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Jenis Kelamin</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setJenisKelamin("Laki-laki")}
                        className={`flex-1 p-2 rounded-xl text-xs font-bold border transition ${
                          jenisKelamin === "Laki-laki"
                            ? "bg-amber-50 border-amber-300 text-amber-900"
                            : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        👨 Laki-laki
                      </button>
                      <button
                        type="button"
                        onClick={() => setJenisKelamin("Perempuan")}
                        className={`flex-1 p-2 rounded-xl text-xs font-bold border transition ${
                          jenisKelamin === "Perempuan"
                            ? "bg-amber-50 border-amber-300 text-amber-900"
                            : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        👩 Perempuan
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Hari Kerja / Mengajar</label>
                    <div className="grid grid-cols-3 gap-1.5 bg-white p-2.5 rounded-xl border border-gray-100 mb-2">
                      {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].map((day) => {
                        const isChecked = selectedHariMasuk.includes(day);
                        return (
                          <label key={day} className="flex items-center space-x-1.5 cursor-pointer text-[11px] select-none">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedHariMasuk([...selectedHariMasuk, day]);
                                } else {
                                  setSelectedHariMasuk(selectedHariMasuk.filter((d) => d !== day));
                                }
                              }}
                              className="rounded text-amber-500 focus:ring-amber-400"
                            />
                            <span className={`font-semibold ${isChecked ? "text-gray-900 font-bold" : "text-gray-400"}`}>
                              {day}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">No. Kontak / HP</label>
                    <input
                      type="text"
                      value={kontak}
                      onChange={(e) => setKontak(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      className="w-full p-2.5 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-amber-400 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Jabatan / Peran Dokumen</label>
                    <input
                      type="text"
                      value={jabatan}
                      onChange={(e) => setJabatan(e.target.value)}
                      placeholder="Contoh: Kepala Sekolah, Wali Kelas XI PPLG, Bendahara"
                      list="list-jabatan"
                      className="w-full p-2.5 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-amber-400 outline-none"
                    />
                    <datalist id="list-jabatan">
                      <option value="Kepala Sekolah" />
                      <option value="Bendahara Sekolah" />
                      <option value="Wali Kelas XI PPLG" />
                      <option value="Wali Kelas XI TKJ" />
                      <option value="Guru Mata Pelajaran" />
                      <option value="Wakil Kepala Sekolah" />
                      <option value="Staf Tata Usaha" />
                    </datalist>
                    <p className="text-[9px] text-gray-400 mt-1">
                      Digunakan untuk menghubungkan tanda tangan dokumen secara dinamis.
                    </p>
                  </div>

                  <div className="pt-3 flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-bold py-2.5 rounded-xl text-xs shadow-sm flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Save className="h-4 w-4" />
                      <span>Simpan</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold px-4 rounded-xl text-xs transition"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Delete Dialog Confirmation Modal */}
          {guruToDeleteNip && (
            <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-gray-100 shadow-xl space-y-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-6 w-6 text-red-500 shrink-0 mt-0.5" />
                  <div>
                    <h5 className="font-bold text-gray-900 text-sm">Hapus Guru Ini?</h5>
                    <p className="text-xs text-gray-400 mt-1">
                      Apakah Anda yakin ingin menghapus data guru dengan NIP <strong>{guruToDeleteNip}</strong>? Rekaman jadwal terkait guru mungkin perlu disesuaikan.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => setGuruToDeleteNip(null)}
                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs font-bold rounded-xl transition"
                  >
                    Batal
                  </button>
                  <button
                    onClick={() => handleDeleteTeacher(guruToDeleteNip)}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                  >
                    Hapus Data
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}


      {/* ======================= TAB 3: REKAP BULANAN GURU ======================= */}
      {currentSubTab === "rekap" && (() => {
        const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
        const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
        const monthsName = [
          "Januari", "Februari", "Maret", "April", "Mei", "Juni",
          "Juli", "Agustus", "September", "Oktober", "November", "Desember"
        ];

        return (
          <div className="space-y-6">
            
            {/* Filters Month/Year and Download Buttons (Excel & PDF) */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gray-50/80 p-4 rounded-xl border border-gray-100 no-print">
              <div className="flex flex-wrap items-center gap-4">
                {/* Month Selection */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Bulan</span>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                    className="border border-gray-200 p-2 text-xs rounded-lg bg-white font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-400"
                  >
                    {monthsName.map((m, idx) => (
                      <option key={idx + 1} value={idx + 1}>{m}</option>
                    ))}
                  </select>
                </div>

                {/* Year Selection */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Tahun</span>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                    className="border border-gray-200 p-2 text-xs rounded-lg bg-white font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-400"
                  >
                    {[2024, 2025, 2026, 2027].map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                <button
                  onClick={exportMonthlyRekapToExcel}
                  className="flex-1 sm:flex-initial bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs font-extrabold shadow-2xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>Download Excel</span>
                </button>

                <button
                  onClick={handlePrintPDF}
                  className="flex-1 sm:flex-initial bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl text-xs font-extrabold shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>Download PDF / Cetak Rekap</span>
                </button>
              </div>
            </div>

            {/* Information legend */}
            <div className="flex flex-wrap gap-4 text-xs font-semibold bg-gray-50/60 p-3 rounded-xl border border-gray-100 items-center justify-start no-print">
              <span className="text-gray-400 uppercase tracking-wider text-[10px]">Keterangan:</span>
              <span className="flex items-center gap-1"><span className="w-5 h-5 bg-emerald-50 text-emerald-700 rounded border border-emerald-200 inline-flex items-center justify-center font-bold text-[10px]">H</span> Hadir</span>
              <span className="flex items-center gap-1"><span className="w-5 h-5 bg-amber-50 text-amber-600 rounded border border-amber-200 inline-flex items-center justify-center font-bold text-[10px]">S</span> Sakit</span>
              <span className="flex items-center gap-1"><span className="w-5 h-5 bg-blue-50 text-blue-700 rounded border border-blue-200 inline-flex items-center justify-center font-bold text-[10px]">I</span> Izin</span>
              <span className="flex items-center gap-1"><span className="w-5 h-5 bg-red-50 text-red-600 rounded border border-red-200 inline-flex items-center justify-center font-bold text-[10px]">A</span> Alfa</span>
              <span className="flex items-center gap-1"><span className="text-gray-300 font-bold">-</span> Belum ada data</span>
            </div>

            {/* Print & Official View Document Container */}
            <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-xs space-y-4 print:p-2 print:border-0 print:shadow-none print:space-y-2">
              
              {/* KOP RESMI SEKOLAH */}
              <div className="text-center pb-2 border-b-2 border-black print:pb-1">
                <div className="flex items-center justify-between gap-4">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center shrink-0 print:w-14 print:h-14">
                    {branding.logoUrl ? (
                      <img src={branding.logoUrl} alt="Logo Sekolah" className="max-h-16 max-w-16 sm:max-h-20 sm:max-w-20 object-contain print:max-h-14 print:max-w-14" />
                    ) : (
                      <GraduationCap className="w-12 h-12 sm:w-16 sm:h-16 text-gray-800 print:w-10 print:h-10" />
                    )}
                  </div>
                  <div className="flex-1 text-center">
                    <h4 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-gray-700 leading-tight print:text-[10px]">
                      {branding.kopYayasan || "YAYASAN AL-MU'ALLAM INFOKOM"}
                    </h4>
                    <h2 className="text-base sm:text-xl font-black uppercase tracking-tight text-gray-900 leading-snug print:text-sm">
                      {branding.kopSekolah || branding.schoolName}
                    </h2>
                    <p className="text-[10px] font-bold text-gray-700 leading-tight mt-0.5 print:text-[8px]">
                      {branding.kopNpsn || "NPSN: 69979314 - Status Akreditasi: B"}
                    </p>
                    <p className="text-[9px] text-gray-600 leading-tight mt-0.5 print:text-[7.5px]">
                      {branding.kopAlamat}
                    </p>
                    <p className="text-[9px] text-gray-500 italic leading-tight print:text-[7px]">
                      {branding.kopKontak}
                    </p>
                  </div>
                  <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 hidden sm:block print:hidden"></div>
                </div>

                {/* GARIS KOP RESMI */}
                <div className="border-b-4 border-black mt-2 mb-0.5 print:mt-1"></div>
                <div className="border-b border-black mb-2 print:mb-1"></div>

                {/* JUDUL DITARUH DI BAWAH GARIS */}
                <div className="text-center my-3 print:my-1">
                  <h3 className="text-xs sm:text-sm md:text-base font-black text-gray-900 uppercase tracking-wide underline print:text-xs">
                    REKAP KEHADIRAN GURU
                  </h3>
                  <p className="text-[10px] sm:text-xs font-bold text-gray-700 mt-0.5 print:text-[9px]">
                    PERIODE BULAN {monthsName[selectedMonth - 1].toUpperCase()} {selectedYear}
                  </p>
                </div>
              </div>

              {/* Rekap Table with Compact Rows */}
              {teachers.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <Users className="h-10 w-10 text-gray-300 mx-auto mb-3" />
                  <p className="text-sm">Tidak ada data guru.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-gray-300 print:border-black print:rounded-none">
                  <table className="w-full text-left border-collapse text-[10px] sm:text-xs print:text-[8px] print:leading-none">
                    <thead>
                      <tr className="bg-gray-100 border-b border-gray-300 text-gray-800 font-bold text-center print:bg-gray-200">
                        <th className="p-1.5 border border-gray-300 w-8 text-center print:p-0.5 print:w-5">No</th>
                        <th className="p-1.5 border border-gray-300 text-left min-w-[80px] print:p-0.5 print:min-w-0">NIP</th>
                        <th className="p-1.5 border border-gray-300 text-left min-w-[150px] print:p-0.5 print:min-w-0">Nama Lengkap</th>
                        
                        {/* Render each day of the month */}
                        {daysArray.map((d) => {
                          const dayOfWeek = new Date(selectedYear, selectedMonth - 1, d).getDay();
                          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                          return (
                            <th 
                              key={d} 
                              className={`p-0.5 border border-gray-300 text-center w-6 text-[9px] min-w-[22px] print:p-0 print:w-auto print:min-w-0 print:text-[7.5px] ${
                                isWeekend ? "text-red-600 bg-red-100/50" : "text-gray-700"
                              }`}
                            >
                              {d}
                            </th>
                          );
                        })}

                        <th className="p-1.5 border border-gray-300 w-10 text-emerald-700 bg-emerald-50 print:p-0.5 print:w-auto print:text-emerald-900">H</th>
                        <th className="p-1.5 border border-gray-300 w-10 text-amber-700 bg-amber-50 print:p-0.5 print:w-auto print:text-amber-900">S</th>
                        <th className="p-1.5 border border-gray-300 w-10 text-blue-700 bg-blue-50 print:p-0.5 print:w-auto print:text-blue-900">I</th>
                        <th className="p-1.5 border border-gray-300 w-10 text-red-700 bg-red-50 print:p-0.5 print:w-auto print:text-red-900">A</th>
                        <th className="p-1.5 border border-gray-300 min-w-[65px] print:p-0.5 print:min-w-0">Total</th>
                        <th className="p-1.5 border border-gray-300 min-w-[55px] bg-indigo-50/50 print:p-0.5 print:min-w-0">%</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {teachers.map((guru, index) => {
                        const stats = getTeacherMonthlyStats(guru.nip);

                        return (
                          <tr key={guru.nip} className="hover:bg-gray-50/50 text-center font-medium leading-tight">
                            <td className="p-1 border border-gray-300 text-center text-gray-600 print:p-0.5">{index + 1}</td>
                            <td className="p-1 border border-gray-300 text-left font-mono text-gray-700 text-[10px] print:p-0.5 print:text-[7.5px]">{guru.nip}</td>
                            <td className="p-1 border border-gray-300 text-left font-bold text-gray-900 print:p-0.5 print:text-[8px]">{guru.nama}</td>
                            
                            {/* Daily attendance markers */}
                            {daysArray.map((d) => {
                              const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                              const record = attendanceRecords.find(r => r.tanggal === dateStr && r.nip === guru.nip);
                              
                              let statusChar = "-";
                              let cellColorClass = "text-gray-300 font-light";

                              if (record) {
                                if (record.status === "Hadir") {
                                  statusChar = "H";
                                  cellColorClass = "text-emerald-800 bg-emerald-100/80 font-bold";
                                } else if (record.status === "Sakit") {
                                  statusChar = "S";
                                  cellColorClass = "text-amber-800 bg-amber-100/80 font-bold";
                                } else if (record.status === "Izin") {
                                  statusChar = "I";
                                  cellColorClass = "text-blue-800 bg-blue-100/80 font-bold";
                                } else if (record.status === "Alfa") {
                                  statusChar = "A";
                                  cellColorClass = "text-red-800 bg-red-100/80 font-bold";
                                }
                              }

                              const dayOfWeek = new Date(selectedYear, selectedMonth - 1, d).getDay();
                              const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

                              return (
                                <td 
                                  key={d} 
                                  className={`p-0.5 border border-gray-300 text-center text-[9px] w-6 min-w-[22px] print:p-0 print:w-auto print:min-w-0 print:text-[7.5px] ${cellColorClass} ${
                                    isWeekend && !record ? "bg-red-50/30 text-red-300" : ""
                                  }`}
                                >
                                  {statusChar}
                                </td>
                              );
                            })}

                            <td className="p-1 border border-gray-300 bg-emerald-50/20 font-bold text-emerald-800 print:p-0.5">{stats.Hadir}</td>
                            <td className="p-1 border border-gray-300 bg-amber-50/20 font-bold text-amber-800 print:p-0.5">{stats.Sakit}</td>
                            <td className="p-1 border border-gray-300 bg-blue-50/20 font-bold text-blue-800 print:p-0.5">{stats.Izin}</td>
                            <td className="p-1 border border-gray-300 bg-red-50/20 font-bold text-red-800 print:p-0.5">{stats.Alfa}</td>
                            <td className="p-1 border border-gray-300 text-gray-700 font-medium print:p-0.5">{stats.totalDays} hr</td>
                            <td className="p-1 border border-gray-300 bg-indigo-50/20 font-bold text-indigo-900 print:p-0.5">
                              {stats.percentage.toFixed(0)}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tanda Tangan Dokumen (Signatures) */}
              {(() => {
                const kepsekGuru = teachers.find(t => 
                  t.jabatan && (
                    t.jabatan.toLowerCase().includes("kepala sekolah") || 
                    t.jabatan.toLowerCase().includes("kepsek") ||
                    t.jabatan.toLowerCase().includes("kepala")
                  )
                );
                const bendaharaGuru = teachers.find(t => 
                  t.jabatan && (
                    t.jabatan.toLowerCase().includes("bendahara") || 
                    t.jabatan.toLowerCase().includes("keuangan") ||
                    t.jabatan.toLowerCase().includes("kasir")
                  )
                );

                const kepsekNama = kepsekGuru ? kepsekGuru.nama : (teachers.find(t => t.nip === "19780415")?.nama || "Pak Ahmad, S.Pd.");
                const kepsekNipStr = kepsekGuru ? (kepsekGuru.nip || "-") : (teachers.find(t => t.nip === "19780415")?.nip || "19780415");

                // Dynamic Bendahara linked directly to "Surat Permohonan Dana" (smk_surat_details)
                let bendaharaNama = bendaharaGuru ? bendaharaGuru.nama : (teachers.find(t => t.nip === "19891102")?.nama || "Bu Indah, M.Pd.");
                let bendaharaNipStr = bendaharaGuru ? (bendaharaGuru.nip || "-") : (teachers.find(t => t.nip === "19891102")?.nip || "19891102");
                try {
                  const savedSurat = localStorage.getItem("smk_surat_details");
                  if (savedSurat) {
                    const p = JSON.parse(savedSurat);
                    if (p.petitionerNama && p.petitionerNama.trim() !== "") {
                      bendaharaNama = p.petitionerNama;
                      if (p.petitionerNoId) bendaharaNipStr = p.petitionerNoId;
                    }
                  }
                } catch (e) {}

                return (
                  <div className="pt-6 mt-6 border-t border-gray-200 grid grid-cols-2 gap-8 text-center text-[10px] sm:text-xs font-semibold text-gray-800 break-inside-avoid print:pt-3 print:mt-3 print:text-[8px]">
                    <div>
                      <p className="text-gray-500">Mengetahui,</p>
                      <p className="font-bold text-gray-900 mt-0.5">Kepala Sekolah</p>
                      <div className="h-14 print:h-9"></div>
                      <p className="font-bold underline uppercase text-gray-900">
                        {kepsekNama}
                      </p>
                      <p className="text-[9px] text-gray-500 font-mono mt-0.5 print:text-[7px]">
                        NIP. {kepsekNipStr}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">
                        {(branding as any)?.kotaSurat || "Sampang"}, {new Date().getDate()} {monthsName[selectedMonth - 1]} {selectedYear}
                      </p>
                      <p className="font-bold text-gray-900 mt-0.5">Bendahara Sekolah</p>
                      <div className="h-14 print:h-9"></div>
                      <p className="font-bold underline uppercase text-gray-900">
                        {bendaharaNama}
                      </p>
                      <p className="text-[9px] text-gray-500 font-mono mt-0.5 print:text-[7px]">
                        NIP. {bendaharaNipStr}
                      </p>
                    </div>
                  </div>
                );
              })()}

            </div>

          </div>
        );
      })()}

    </div>
  );
}
