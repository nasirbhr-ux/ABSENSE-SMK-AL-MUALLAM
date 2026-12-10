import React, { useState, useEffect, useMemo } from "react";
import { Siswa, NilaiSiswa, Pengguna } from "../types";
import { syncToFirestore, subscribeToDataset } from "../services/firebaseSync";
import { MASTER_SMK_JADWAL } from "../data/defaultJadwal";
import { 
  Award, 
  FileSpreadsheet, 
  FileText,
  Save, 
  BookOpen, 
  Layers, 
  CheckCircle, 
  CheckCircle2,
  Loader2,
  X,
  Info,
  HelpCircle,
  TrendingUp,
  Percent,
  Download,
  Lock,
  ShieldCheck
} from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface NilaiManagerProps {
  students: Siswa[];
  subjects: string[];
  availableClasses: string[];
  jadwalList: any[];
  adminUser?: Pengguna | null;
}

export default function NilaiManager({
  students,
  subjects,
  availableClasses,
  jadwalList,
  adminUser
}: NilaiManagerProps) {
  // Filters
  const [selectedClass, setSelectedClass] = useState<string>(
    availableClasses.length > 0 ? availableClasses[0] : "Semua"
  );
  const [selectedSubject, setSelectedSubject] = useState<string>(
    subjects.length > 0 ? subjects[0] : "Umum"
  );

  // Dynamic state for grades
  // Key: `${nis}_${subject}`
  const [grades, setGrades] = useState<Record<string, NilaiSiswa>>({});
  const [isSavedRecently, setIsSavedRecently] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [savedTime, setSavedTime] = useState<string>("");

  // Role & bulk fill toggle (disabled by default; only Admin Utama can toggle & use)
  const isMainAdmin = adminUser?.role === "Administrator";
  const [bulkFillEnabled, setBulkFillEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("smk_nilai_config");
      if (saved) {
        const parsed = JSON.parse(saved);
        return Boolean(parsed?.bulkFillEnabled);
      }
    } catch {
      // ignore
    }
    return false;
  });

  // Load grades and nilai config from localStorage on mount & subscribe to Firestore
  useEffect(() => {
    const savedGrades = localStorage.getItem("smk_nilai_siswa");
    if (savedGrades) {
      try {
        setGrades(JSON.parse(savedGrades));
      } catch (e) {
        console.error("Failed to parse grades:", e);
      }
    }

    const unsub = subscribeToDataset("smk_nilai_siswa", (data) => {
      if (data && typeof data === "object") setGrades(data);
    });

    const unsubConfig = subscribeToDataset("smk_nilai_config", (data) => {
      if (data && typeof data === "object" && typeof data.bulkFillEnabled === "boolean") {
        setBulkFillEnabled(data.bulkFillEnabled);
      }
    });

    return () => {
      unsub();
      unsubConfig();
    };
  }, []);

  const toggleBulkFillFeature = () => {
    if (!isMainAdmin) return;
    const next = !bulkFillEnabled;
    setBulkFillEnabled(next);
    syncToFirestore("smk_nilai_config", { bulkFillEnabled: next }, true);
  };

  // Sync selectedClass / selectedSubject if list changes
  useEffect(() => {
    if (availableClasses.length > 0 && !availableClasses.includes(selectedClass) && selectedClass !== "Semua") {
      setSelectedClass(availableClasses[0]);
    }
  }, [availableClasses]);

  // Derive class-specific subjects for the chosen class
  const classSubjects = useMemo(() => {
    if (selectedClass === "Semua") return subjects;
    const fromJadwal = (jadwalList || [])
      .filter((j: any) => j.kelas === selectedClass)
      .map((j: any) => j.mataPelajaran)
      .filter(Boolean);
    const fromMaster = MASTER_SMK_JADWAL
      .filter((j) => j.kelas === selectedClass)
      .map((j) => j.mataPelajaran)
      .filter(Boolean);
    const combined = Array.from(new Set([...fromJadwal, ...fromMaster]));
    return combined.length > 0 ? combined : subjects;
  }, [selectedClass, jadwalList, subjects]);

  useEffect(() => {
    if (classSubjects.length > 0 && !classSubjects.includes(selectedSubject)) {
      setSelectedSubject(classSubjects[0]);
    }
  }, [classSubjects, selectedSubject]);

  // Filter students based on selected class
  const filteredStudents = students.filter(
    (s) => selectedClass === "Semua" || s.kelas === selectedClass
  );

  // Handler to update an individual grade field in local state
  const handleGradeChange = (nis: string, field: keyof Omit<NilaiSiswa, "nis" | "nama" | "kelas" | "mataPelajaran">, value: string) => {
    setIsSavedRecently(false);
    const numVal = Math.min(100, Math.max(0, parseFloat(value) || 0));
    const key = `${nis}_${selectedSubject}`;
    
    // Find student name and class
    const student = students.find(s => s.nis === nis);
    const nama = student ? student.nama : "";
    const kelas = student ? student.kelas : "";

    setGrades((prev) => {
      const existing = prev[key] || {
        nis,
        nama,
        kelas,
        mataPelajaran: selectedSubject,
        minggu1: 0,
        minggu2: 0,
        minggu3: 0,
        minggu4: 0,
        uts: 0,
        uas: 0
      };

      return {
        ...prev,
        [key]: {
          ...existing,
          [field]: numVal
        }
      };
    });
  };

  // Helper to bulk fill/set grades to a default score (strictly Admin Utama only when enabled)
  const handleBulkFill = (score: number) => {
    if (!isMainAdmin || !bulkFillEnabled) return;
    setIsSavedRecently(false);
    const updated = { ...grades };
    filteredStudents.forEach((s) => {
      const key = `${s.nis}_${selectedSubject}`;
      updated[key] = {
        nis: s.nis,
        nama: s.nama,
        kelas: s.kelas,
        mataPelajaran: selectedSubject,
        minggu1: score,
        minggu2: score,
        minggu3: score,
        minggu4: score,
        uts: score,
        uas: score
      };
    });
    setGrades(updated);
  };

  // Save all grades to localStorage and Firestore real-time database with active confirmation alert
  const handleSaveGrades = () => {
    setIsSaving(true);
    try {
      localStorage.setItem("smk_nilai_siswa", JSON.stringify(grades));
    } catch (e) {
      console.warn("Failed to save to localStorage:", e);
    }
    syncToFirestore("smk_nilai_siswa", grades);

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;

    setTimeout(() => {
      setIsSaving(false);
      setIsSavedRecently(true);
      setSavedTime(timeStr);
    }, 300);

    setTimeout(() => {
      setIsSavedRecently(false);
    }, 6000);
  };

  // Export to Excel file format
  const exportToExcel = () => {
    if (filteredStudents.length === 0) return;

    const dataForExcel = filteredStudents.map((s, index) => {
      const key = `${s.nis}_${selectedSubject}`;
      const g = grades[key] || {
        minggu1: 0,
        minggu2: 0,
        minggu3: 0,
        minggu4: 0,
        uts: 0,
        uas: 0
      };
      
      const sumWeeks = g.minggu1 + g.minggu2 + g.minggu3 + g.minggu4;
      const avgWeeks = sumWeeks / 4;
      const finalGrade = parseFloat((avgWeeks * 0.4 + g.uts * 0.3 + g.uas * 0.3).toFixed(1));

      return {
        "No": index + 1,
        "NIS": s.nis,
        "Nama Siswa": s.nama,
        "Kelas": s.kelas,
        "Mata Pelajaran": selectedSubject,
        "Minggu 1": g.minggu1,
        "Minggu 2": g.minggu2,
        "Minggu 3": g.minggu3,
        "Minggu 4": g.minggu4,
        "Jumlah Tugas": sumWeeks,
        "Rata-Rata Tugas (40%)": avgWeeks,
        "UTS (30%)": g.uts,
        "UAS (30%)": g.uas,
        "Nilai Akhir": finalGrade
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataForExcel);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Format Nilai");
    
    // Fit column widths
    const max_widths = [
      { wch: 5 },  // No
      { wch: 10 }, // NIS
      { wch: 25 }, // Nama Siswa
      { wch: 12 }, // Kelas
      { wch: 20 }, // Mapel
      { wch: 10 }, // M1
      { wch: 10 }, // M2
      { wch: 10 }, // M3
      { wch: 10 }, // M4
      { wch: 15 }, // Jumlah Tugas
      { wch: 20 }, // Rata-Rata Tugas
      { wch: 12 }, // UTS
      { wch: 12 }, // UAS
      { wch: 15 }  // Nilai Akhir
    ];
    worksheet["!cols"] = max_widths;

    XLSX.writeFile(
      workbook, 
      `Daftar_Nilai_${selectedClass.replace(/\s+/g, "_")}_${selectedSubject.replace(/\s+/g, "_")}.xlsx`
    );
  };

  // Export to PDF format
  const exportToPDF = () => {
    if (filteredStudents.length === 0) return;

    const doc = new jsPDF("landscape", "mm", "a4");

    // Title & Header Kop
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(30, 58, 138); // Blue 900
    doc.text("LAPORAN REKAPITULASI NILAI AKADEMIK SISWA", 14, 15);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(75, 85, 99); // Gray 600
    doc.text(`Kelas: ${selectedClass}   |   Mata Pelajaran: ${selectedSubject}   |   Tanggal Cetak: ${new Date().toLocaleDateString("id-ID")}`, 14, 22);

    const tableData = filteredStudents.map((s, index) => {
      const key = `${s.nis}_${selectedSubject}`;
      const g = grades[key] || {
        minggu1: 0,
        minggu2: 0,
        minggu3: 0,
        minggu4: 0,
        uts: 0,
        uas: 0
      };
      
      const sumWeeks = g.minggu1 + g.minggu2 + g.minggu3 + g.minggu4;
      const avgWeeks = sumWeeks / 4;
      const finalGrade = parseFloat((avgWeeks * 0.4 + g.uts * 0.3 + g.uas * 0.3).toFixed(1));

      return [
        index + 1,
        s.nis,
        s.nama,
        s.kelas,
        g.minggu1,
        g.minggu2,
        g.minggu3,
        g.minggu4,
        avgWeeks.toFixed(1),
        g.uts,
        g.uas,
        finalGrade
      ];
    });

    autoTable(doc, {
      startY: 28,
      head: [
        [
          "No",
          "NIS",
          "Nama Siswa",
          "Kelas",
          "M1",
          "M2",
          "M3",
          "M4",
          "Rata Tugas",
          "UTS",
          "UAS",
          "Nilai Akhir"
        ]
      ],
      body: tableData,
      theme: "grid",
      headStyles: { 
        fillColor: [30, 64, 175], 
        textColor: [255, 255, 255], 
        fontStyle: "bold",
        halign: "center"
      },
      styles: { 
        fontSize: 9, 
        cellPadding: 2.5,
        valign: "middle"
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 12 },
        1: { halign: "center", cellWidth: 22 },
        2: { cellWidth: 60 },
        3: { halign: "center", cellWidth: 25 },
        4: { halign: "center" },
        5: { halign: "center" },
        6: { halign: "center" },
        7: { halign: "center" },
        8: { halign: "center", fontStyle: "bold" },
        9: { halign: "center" },
        10: { halign: "center" },
        11: { halign: "center", fontStyle: "bold", fillColor: [243, 244, 246] }
      }
    });

    doc.save(`Laporan_Nilai_${selectedClass.replace(/\s+/g, "_")}_${selectedSubject.replace(/\s+/g, "_")}.pdf`);
  };

  return (
    <div className="bg-white p-3.5 sm:p-6 rounded-xl sm:rounded-2xl shadow-md border border-gray-100 space-y-4 sm:space-y-6">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 pb-3 sm:pb-4 border-b border-gray-100">
        <div>
          <h3 className="text-sm sm:text-lg font-display font-bold text-gray-800 flex items-center space-x-2">
            <Award className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-amber-500" />
            <span>📝 Input Nilai Akademik Siswa</span>
          </h3>
          <p className="text-[10px] sm:text-xs text-gray-400 mt-1">
            Kelola nilai tugas mingguan (Minggu 1-4), UTS, dan UAS. Nilai Akhir akan dihitung secara otomatis.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={exportToExcel}
            disabled={filteredStudents.length === 0}
            className={`text-[10px] sm:text-xs font-semibold px-3.5 py-2 rounded-lg sm:rounded-xl flex items-center gap-1.5 transition ${
              filteredStudents.length === 0 
                ? "bg-gray-100 text-gray-400 cursor-not-allowed" 
                : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer shadow-sm border border-emerald-200/60"
            }`}
            title="Unduh daftar nilai format Excel"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Unduh Excel</span>
          </button>

          <button
            onClick={exportToPDF}
            disabled={filteredStudents.length === 0}
            className={`text-[10px] sm:text-xs font-semibold px-3.5 py-2 rounded-lg sm:rounded-xl flex items-center gap-1.5 transition ${
              filteredStudents.length === 0 
                ? "bg-gray-100 text-gray-400 cursor-not-allowed" 
                : "bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer shadow-sm border border-rose-200/60"
            }`}
            title="Unduh cetak rekap nilai format PDF"
          >
            <FileText className="h-4 w-4 text-rose-600" />
            <span>Unduh PDF</span>
          </button>
        </div>
      </div>

      {/* Filter panel */}
      <div className="bg-gray-50/50 p-3 sm:p-4 rounded-lg sm:rounded-xl border border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        <div>
          <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mb-1 flex items-center gap-1">
            <Layers className="h-3 w-3 text-blue-500" />
            <span>Pilihan Kelas</span>
          </label>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="border border-gray-200 p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-medium text-gray-700 focus:ring-2 focus:ring-amber-400 outline-none"
          >
            {availableClasses.map((cls) => (
              <option key={cls} value={cls}>
                🏫 Kelas {cls}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mb-1 flex items-center gap-1">
            <BookOpen className="h-3 w-3 text-indigo-500" />
            <span>Mata Pelajaran</span>
          </label>
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="border border-gray-200 p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-medium text-gray-700 focus:ring-2 focus:ring-amber-400 outline-none"
          >
            {classSubjects.length === 0 ? (
              <option value="Umum">Umum</option>
            ) : (
              classSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  📚 {sub}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {/* Success Notification Banner */}
      {isSavedRecently && (
        <div className="p-3.5 sm:p-4 bg-emerald-50 border-2 border-emerald-400 text-emerald-900 rounded-xl sm:rounded-2xl flex items-start sm:items-center justify-between gap-3 shadow-md animate-fadeIn">
          <div className="flex items-start sm:items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="font-extrabold text-emerald-950 text-xs sm:text-sm flex items-center gap-2">
                <span>✓ Nilai Siswa Berhasil Disimpan & Disinkronkan!</span>
                {savedTime && (
                  <span className="text-[10px] bg-emerald-200/60 text-emerald-800 font-mono px-2 py-0.5 rounded-md font-normal">
                    Pukul {savedTime} WIB
                  </span>
                )}
              </p>
              <p className="text-[11px] sm:text-xs text-emerald-800 font-medium mt-0.5">
                Nilai seluruh siswa kelas <strong>{selectedClass}</strong> untuk mata pelajaran <strong>{selectedSubject}</strong> telah tersimpan aman secara permanen di database dan dapat diakses dari perangkat lain.
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={() => setIsSavedRecently(false)}
            className="text-emerald-700 hover:text-emerald-950 p-1.5 rounded-lg hover:bg-emerald-100/60 transition cursor-pointer shrink-0"
            title="Tutup pemberitahuan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Table */}
      {students.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <HelpCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm">Silakan tambahkan data siswa di menu "Kelola Siswa" terlebih dahulu.</p>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <HelpCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm">Tidak ada siswa terdaftar di kelas "{selectedClass}".</p>
        </div>
      ) : (
        <div className="space-y-3 sm:space-y-4">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-2">
            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-100">
              <Info className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              <span>
                Rumus Nilai Akhir = (Rata-rata Tugas * 40%) + (UTS * 30%) + (UAS * 30%)
              </span>
            </div>
            
            {/* Quick action buttons: disabled by default, controllable & usable ONLY by Admin Utama */}
            {isMainAdmin ? (
              <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
                <button
                  type="button"
                  onClick={toggleBulkFillFeature}
                  className={`text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-lg border transition flex items-center gap-1.5 cursor-pointer ${
                    bulkFillEnabled
                      ? "bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-100"
                      : "bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200"
                  }`}
                  title="Hanya Admin Utama yang dapat mengaktifkan atau menonaktifkan fitur isi nilai massal"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Setel Semua (Khusus Admin Utama): {bulkFillEnabled ? "Aktif" : "Nonaktif"}</span>
                </button>

                {bulkFillEnabled && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleBulkFill(80)}
                      className="text-[10px] sm:text-[11px] font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200 px-2.5 py-1 rounded-lg transition cursor-pointer"
                    >
                      📝 Setel Semua 80
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkFill(75)}
                      className="text-[10px] sm:text-[11px] font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200 px-2.5 py-1 rounded-lg transition cursor-pointer"
                    >
                      📝 Setel Semua 75 (KKM)
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold text-gray-400 bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-lg">
                <Lock className="h-3 w-3 text-gray-400" />
                <span>Isi Nilai Massal Dinonaktifkan (Khusus Admin Utama)</span>
              </div>
            )}
          </div>

          <div className="overflow-x-auto rounded-lg sm:rounded-xl border border-gray-100 max-h-[600px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-[11px] sm:text-sm">
              <thead className="sticky top-0 z-30 shadow-xs">
                <tr className="bg-gray-50 border-b border-gray-200 text-gray-700 text-center font-semibold text-[10px] sm:text-xs">
                  <th className="p-2 sm:p-3 border text-center w-12 bg-gray-100 sticky left-0 z-40 shadow-xs">No</th>
                  <th className="p-2 sm:p-3 border text-left min-w-[180px] bg-gray-100 sticky left-12 z-40 shadow-md">Nama Siswa</th>
                  <th className="p-2 sm:p-3 border w-20 bg-gray-50">Mng 1</th>
                  <th className="p-2 sm:p-3 border w-20 bg-gray-50">Mng 2</th>
                  <th className="p-2 sm:p-3 border w-20 bg-gray-50">Mng 3</th>
                  <th className="p-2 sm:p-3 border w-20 bg-gray-50">Mng 4</th>
                  <th className="p-2 sm:p-3 border w-20 bg-gray-100">Jumlah</th>
                  <th className="p-2 sm:p-3 border w-20 bg-gray-100">Rata-Rata</th>
                  <th className="p-2 sm:p-3 border w-20 bg-gray-50">UTS</th>
                  <th className="p-2 sm:p-3 border w-20 bg-gray-50">UAS</th>
                  <th className="p-2 sm:p-3 border w-24 bg-amber-100 text-amber-900 font-bold">N. Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {filteredStudents.map((siswa, idx) => {
                  const key = `${siswa.nis}_${selectedSubject}`;
                  const g = grades[key] || {
                    minggu1: 0,
                    minggu2: 0,
                    minggu3: 0,
                    minggu4: 0,
                    uts: 0,
                    uas: 0
                  };

                  const sumWeeks = g.minggu1 + g.minggu2 + g.minggu3 + g.minggu4;
                  const avgWeeks = sumWeeks / 4;
                  const finalGrade = parseFloat((avgWeeks * 0.4 + g.uts * 0.3 + g.uas * 0.3).toFixed(1));

                  return (
                    <tr key={siswa.nis} className="hover:bg-gray-50/30 transition">
                      {/* No */}
                      <td className="p-2 sm:p-3 border text-center text-gray-500 font-medium bg-gray-50/50 sticky left-0 z-20">
                        {idx + 1}
                      </td>

                      {/* Student info */}
                      <td className="p-2 sm:p-3 border bg-white sticky left-12 z-20 shadow-md">
                        <div className="font-bold text-gray-900">{siswa.nama}</div>
                        <div className="text-[9px] sm:text-[10px] text-gray-400 font-mono mt-0.5">NIS: {siswa.nis}</div>
                      </td>

                      {/* Weeks */}
                      <td className="p-1 sm:p-2 border">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={g.minggu1 === 0 ? "" : g.minggu1}
                          placeholder="0"
                          onChange={(e) => handleGradeChange(siswa.nis, "minggu1", e.target.value)}
                          className="w-full text-center p-1 border border-gray-200 rounded-md focus:border-amber-400 focus:ring-1 focus:ring-amber-400 outline-none font-medium text-gray-800"
                        />
                      </td>

                      <td className="p-1 sm:p-2 border">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={g.minggu2 === 0 ? "" : g.minggu2}
                          placeholder="0"
                          onChange={(e) => handleGradeChange(siswa.nis, "minggu2", e.target.value)}
                          className="w-full text-center p-1 border border-gray-200 rounded-md focus:border-amber-400 focus:ring-1 focus:ring-amber-400 outline-none font-medium text-gray-800"
                        />
                      </td>

                      <td className="p-1 sm:p-2 border">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={g.minggu3 === 0 ? "" : g.minggu3}
                          placeholder="0"
                          onChange={(e) => handleGradeChange(siswa.nis, "minggu3", e.target.value)}
                          className="w-full text-center p-1 border border-gray-200 rounded-md focus:border-amber-400 focus:ring-1 focus:ring-amber-400 outline-none font-medium text-gray-800"
                        />
                      </td>

                      <td className="p-1 sm:p-2 border">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={g.minggu4 === 0 ? "" : g.minggu4}
                          placeholder="0"
                          onChange={(e) => handleGradeChange(siswa.nis, "minggu4", e.target.value)}
                          className="w-full text-center p-1 border border-gray-200 rounded-md focus:border-amber-400 focus:ring-1 focus:ring-amber-400 outline-none font-medium text-gray-800"
                        />
                      </td>

                      {/* Sum of weeks */}
                      <td className="p-2 sm:p-3 border text-center font-bold text-gray-600 bg-gray-50/50">
                        {sumWeeks}
                      </td>

                      {/* Average of weeks */}
                      <td className="p-2 sm:p-3 border text-center font-semibold text-gray-500 bg-gray-50/50">
                        {avgWeeks.toFixed(1)}
                      </td>

                      {/* UTS */}
                      <td className="p-1 sm:p-2 border">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={g.uts === 0 ? "" : g.uts}
                          placeholder="0"
                          onChange={(e) => handleGradeChange(siswa.nis, "uts", e.target.value)}
                          className="w-full text-center p-1 border border-gray-200 rounded-md focus:border-amber-400 focus:ring-1 focus:ring-amber-400 outline-none font-medium text-gray-800"
                        />
                      </td>

                      {/* UAS */}
                      <td className="p-1 sm:p-2 border">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={g.uas === 0 ? "" : g.uas}
                          placeholder="0"
                          onChange={(e) => handleGradeChange(siswa.nis, "uas", e.target.value)}
                          className="w-full text-center p-1 border border-gray-200 rounded-md focus:border-amber-400 focus:ring-1 focus:ring-amber-400 outline-none font-medium text-gray-800"
                        />
                      </td>

                      {/* Final Score */}
                      <td className="p-2 sm:p-3 border text-center font-black bg-amber-50/30">
                        <span className={`inline-block px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-md text-[10px] sm:text-sm ${
                          finalGrade >= 75 
                            ? "text-emerald-700 bg-emerald-50/80" 
                            : "text-red-600 bg-red-50/80"
                        }`}>
                          {finalGrade.toFixed(1)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Action Footer with Prominent Save Button and Real-Time Alert */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-gray-150">
            {isSavedRecently ? (
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs font-bold animate-fadeIn shadow-xs">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 animate-bounce" />
                <div>
                  <div className="font-extrabold text-xs text-emerald-950">
                    ✓ Nilai Berhasil Disimpan & Disinkronkan!
                  </div>
                  <div className="text-[10px] text-emerald-700 font-medium">
                    Kelas {selectedClass} • {selectedSubject} {savedTime ? `(Tersimpan pukul ${savedTime} WIB)` : ""}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-gray-500 italic flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                <span>Tekan tombol di sebelah kanan untuk menyimpan semua nilai yang telah diisi.</span>
              </div>
            )}

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={handleSaveGrades}
                disabled={isSaving}
                className={`font-bold py-2.5 px-6 sm:py-3 sm:px-8 text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer ${
                  isSavedRecently
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200 ring-2 ring-emerald-400"
                    : isSaving
                    ? "bg-amber-400 text-white cursor-wait"
                    : "bg-amber-500 hover:bg-amber-600 active:scale-95 text-white shadow-amber-200 hover:shadow-lg"
                }`}
                title="Simpan seluruh nilai ke database lokal & cloud"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4.5 w-4.5 sm:h-5 sm:w-5 animate-spin" />
                    <span>Menyimpan Nilai...</span>
                  </>
                ) : isSavedRecently ? (
                  <>
                    <CheckCircle2 className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-white" />
                    <span>✓ Tersimpan Permanen!</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                    <span>Simpan Semua Nilai</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Alert Notification */}
      {isSavedRecently && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm sm:max-w-md bg-white border-2 border-emerald-500 text-gray-800 p-4 rounded-2xl shadow-2xl flex items-start gap-3 animate-slideUp">
          <div className="h-9 w-9 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="flex-1">
            <h5 className="font-extrabold text-sm text-emerald-950 flex items-center gap-1.5">
              <span>Nilai Siswa Berhasil Disimpan!</span>
            </h5>
            <p className="text-xs text-gray-600 mt-1 leading-relaxed">
              Seluruh nilai siswa kelas <strong>{selectedClass}</strong> untuk mata pelajaran <strong>{selectedSubject}</strong> telah aman tersimpan secara permanen {savedTime ? `pada pukul ${savedTime} WIB` : ""} dan tersinkronisasi ke seluruh perangkat.
            </p>
          </div>
          <button 
            type="button"
            onClick={() => setIsSavedRecently(false)}
            className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition cursor-pointer"
            title="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
