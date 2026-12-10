import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Siswa, NilaiSiswa, Jadwal } from "../types";
import { MASTER_SMK_JADWAL } from "../data/defaultJadwal";
import { syncToFirestore, subscribeToDataset } from "../services/firebaseSync";
import { 
  FileSpreadsheet, 
  Layers, 
  HelpCircle,
  BookMarked,
  Trophy,
  Medal,
  Printer,
  Search,
  Award,
  Edit3,
  X,
  Save,
  CheckCircle2,
  Calendar
} from "lucide-react";
import * as XLSX from "xlsx";

interface LegerManagerProps {
  students: Siswa[];
  subjects: string[];
  availableClasses: string[];
  jadwalList: Jadwal[];
}

interface QuickGradeModalData {
  siswa: Siswa;
  subject: string;
  istilah: string;
  minggu1: number;
  minggu2: number;
  minggu3: number;
  minggu4: number;
  uts: number;
  uas: number;
}

export default function LegerManager({
  students,
  subjects,
  availableClasses,
  jadwalList
}: LegerManagerProps) {
  // Combine all available classes ensuring the 5 official classes are always present
  const allClassOptions = useMemo(() => {
    const set = new Set<string>();
    ["X-A", "XI-A", "XI-B", "XII-A", "XII-B"].forEach((c) => set.add(c));
    availableClasses.forEach((c) => set.add(c));
    return Array.from(set);
  }, [availableClasses]);

  // Semester & Tahun Pelajaran defaults
  const currYear = new Date().getFullYear();
  const currMonth = new Date().getMonth() + 1;
  const defaultSemester: "Ganjil" | "Genap" = currMonth >= 7 ? "Ganjil" : "Genap";
  const defaultTahunPelajaran = currMonth >= 7 ? `${currYear}/${currYear + 1}` : `${currYear - 1}/${currYear}`;

  const listTahunPelajaran = useMemo(() => {
    const base = ["2024/2025", "2025/2026", "2026/2027", "2027/2028", "2028/2029"];
    if (!base.includes(defaultTahunPelajaran)) base.unshift(defaultTahunPelajaran);
    return base;
  }, [defaultTahunPelajaran]);

  // Filters and pagination
  const [selectedClass, setSelectedClass] = useState<string>(
    allClassOptions.length > 0 ? allClassOptions[0] : "X-A"
  );
  const [selectedSemester, setSelectedSemester] = useState<"Ganjil" | "Genap">(defaultSemester);
  const [selectedTahunPelajaran, setSelectedTahunPelajaran] = useState<string>(defaultTahunPelajaran);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const semesterLabel = selectedSemester === "Ganjil" ? "1 (Ganjil)" : "2 (Genap)";

  // Grades database loaded from localStorage & synced with Firestore
  const [grades, setGrades] = useState<Record<string, NilaiSiswa>>({});
  
  // Teachers list loaded from localStorage
  const [teachers, setTeachers] = useState<any[]>([]);

  // Quick Grade Editing Modal State
  const [editingModal, setEditingModal] = useState<QuickGradeModalData | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string>("");

  const monthsName = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  // Initial load & real-time sync for grades
  useEffect(() => {
    const savedGrades = localStorage.getItem("smk_nilai_siswa");
    if (savedGrades) {
      try {
        setGrades(JSON.parse(savedGrades));
      } catch (e) {
        console.error("Failed to parse grades:", e);
      }
    }

    const unsubGrades = subscribeToDataset("smk_nilai_siswa", (data) => {
      if (data && typeof data === "object") {
        setGrades(data);
      }
    });

    const savedTeachers = localStorage.getItem("smk_teachers_db");
    if (savedTeachers) {
      try {
        setTeachers(JSON.parse(savedTeachers));
      } catch (e) {
        console.error("Failed to parse teachers inside LegerManager:", e);
      }
    }

    return () => {
      unsubGrades();
    };
  }, []);

  // Sync class selection if unavailable
  useEffect(() => {
    if (allClassOptions.length > 0 && !allClassOptions.includes(selectedClass) && selectedClass !== "Semua") {
      setSelectedClass(allClassOptions[0]);
    }
  }, [allClassOptions]);

  // Reset page on filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedClass, selectedSemester, selectedTahunPelajaran, searchQuery, pageSize]);

  // Helper to resolve grade entry for selected Semester & Tahun Pelajaran (with legacy fallback on active default period)
  const getScopedGradeKey = useCallback(
    (nis: string, sub: string) => `${nis}_${sub}__${selectedSemester}__${selectedTahunPelajaran}`,
    [selectedSemester, selectedTahunPelajaran]
  );

  const getGradeForPeriod = useCallback(
    (nis: string, sub: string): NilaiSiswa | undefined => {
      const scopedKey = `${nis}_${sub}__${selectedSemester}__${selectedTahunPelajaran}`;
      if (grades[scopedKey]) return grades[scopedKey];
      const isDefaultPeriod =
        selectedSemester === defaultSemester && selectedTahunPelajaran === defaultTahunPelajaran;
      if (isDefaultPeriod) {
        return grades[`${nis}_${sub}`];
      }
      return undefined;
    },
    [grades, selectedSemester, selectedTahunPelajaran, defaultSemester, defaultTahunPelajaran]
  );

  // Find Kepala Sekolah dynamically
  const kepsek = teachers.find(t => t.jabatan?.toLowerCase().includes("kepala sekolah"));
  const kepsekNama = kepsek ? kepsek.nama : "Halili Maulana, M.Pd";
  const kepsekNip = kepsek ? `NIP. ${kepsek.nip}` : "NIP. 20579486-001";

  // Find Wali Kelas dynamically based on selected class
  const waliKelas = teachers.find(t => 
    t.jabatan?.toLowerCase().includes("wali kelas") && 
    t.jabatan?.toLowerCase().includes(selectedClass.toLowerCase())
  ) || teachers.find(t => t.jabatan?.toLowerCase().includes("wali kelas"));

  const waliNama = waliKelas ? waliKelas.nama : (
    selectedClass === "X-A" ? "Quddus, S.Kom" :
    selectedClass === "XI-A" ? "Akh. Taufiq Hidayat, S.Si" :
    selectedClass === "XI-B" ? "Syaiful Bahar, S.Hum" :
    selectedClass === "XII-A" ? "Darul Ulum, S.Kom" :
    selectedClass === "XII-B" ? "Halili, S.Pd.I" : "______________________"
  );
  const waliNip = waliKelas ? `NIP. ${waliKelas.nip}` : "NIP. ..................................";

  // Fast memoized lookup map for schedule istilah
  const istilahMap = useMemo(() => {
    const map = new Map<string, string>();
    // Pre-populate with MASTER_SMK_JADWAL
    MASTER_SMK_JADWAL.forEach((j) => {
      const keyClass = `${j.mataPelajaran.toLowerCase().trim()}_${j.kelas.toLowerCase().trim()}`;
      map.set(keyClass, j.istilah);
    });
    // Overlay any custom or edited schedules
    jadwalList.forEach((j) => {
      const keyClass = `${j.mataPelajaran.toLowerCase().trim()}_${j.kelas.toLowerCase().trim()}`;
      if (j.istilah) {
        map.set(keyClass, j.istilah);
      }
    });
    return map;
  }, [jadwalList]);

  const getSubjectIstilah = useCallback((subName: string) => {
    if (selectedClass !== "Semua") {
      const keyClass = `${subName.toLowerCase().trim()}_${selectedClass.toLowerCase().trim()}`;
      if (istilahMap.has(keyClass)) return istilahMap.get(keyClass)!;
      // Match from MASTER_SMK_JADWAL for that class
      const masterMatch = MASTER_SMK_JADWAL.find(
        (j) => j.kelas === selectedClass && j.mataPelajaran.toLowerCase().trim() === subName.toLowerCase().trim()
      );
      if (masterMatch && masterMatch.istilah) return masterMatch.istilah;
    }
    const match = jadwalList.find((j) => j.mataPelajaran.toLowerCase().trim() === subName.toLowerCase().trim());
    if (match && match.istilah) return match.istilah;
    const masterFallback = MASTER_SMK_JADWAL.find((j) => j.mataPelajaran.toLowerCase().trim() === subName.toLowerCase().trim());
    return masterFallback ? masterFallback.istilah : "";
  }, [istilahMap, selectedClass, jadwalList]);

  // Determine active subjects specifically for the selected class (memoized)
  // Combines:
  // 1. Subjects from current jadwalList for this class
  // 2. Official master curriculum subjects from MASTER_SMK_JADWAL for this class (11-12 mapel)
  // 3. Any subject with recorded grades for students in this class
  const activeSubjects = useMemo(() => {
    // 1. Current jadwalList
    const scheduleSubjects = (
      selectedClass === "Semua"
        ? [...new Set<string>(jadwalList.map((j) => j.mataPelajaran))]
        : [...new Set<string>(jadwalList.filter((j) => j.kelas === selectedClass).map((j) => j.mataPelajaran))]
    ).filter(Boolean);

    // 2. Official Master Schedule
    const masterSubjects = (
      selectedClass === "Semua"
        ? [...new Set<string>(MASTER_SMK_JADWAL.map((j) => j.mataPelajaran))]
        : [...new Set<string>(MASTER_SMK_JADWAL.filter((j) => j.kelas === selectedClass).map((j) => j.mataPelajaran))]
    ).filter(Boolean);

    // 3. Subjects with recorded grades for students in this class
    const studentNisSet = new Set(
      students
        .filter((s) => selectedClass === "Semua" || s.kelas === selectedClass)
        .map((s) => s.nis)
    );
    const gradeSubjects = new Set<string>();
    const activePeriodSuffix = `__${selectedSemester}__${selectedTahunPelajaran}`;
    const isDefaultPeriod =
      selectedSemester === defaultSemester && selectedTahunPelajaran === defaultTahunPelajaran;
    Object.keys(grades).forEach((key) => {
      const hasPeriodSuffix = key.includes("__");
      if (hasPeriodSuffix && !key.endsWith(activePeriodSuffix)) return;
      if (!hasPeriodSuffix && !isDefaultPeriod) return;

      const basePart = hasPeriodSuffix ? key.slice(0, key.indexOf("__")) : key;
      const parts = basePart.split("_");
      const nis = parts[0];
      const subName = parts.slice(1).join("_");
      if (studentNisSet.has(nis) && subName) {
        gradeSubjects.add(subName);
      }
    });

    // Merge without duplicates preserving curriculum order
    const combined = new Set<string>();
    scheduleSubjects.forEach((s) => combined.add(s));
    masterSubjects.forEach((s) => combined.add(s));
    gradeSubjects.forEach((s) => combined.add(s));

    const result = Array.from(combined);
    return result.length > 0 ? result : subjects;
  }, [selectedClass, selectedSemester, selectedTahunPelajaran, defaultSemester, defaultTahunPelajaran, jadwalList, subjects, students, grades]);

  // Filter students based on chosen class (memoized)
  const filteredStudents = useMemo(() => {
    return students.filter(
      (s) => selectedClass === "Semua" || s.kelas === selectedClass
    );
  }, [students, selectedClass]);

  // Build the list of student records equipped with grades, average, and rank (memoized)
  const studentsWithRank = useMemo(() => {
    const studentsWithSummary = filteredStudents.map((siswa) => {
      let totalScore = 0;
      let scoredCount = 0;
      const subjectScores: Record<string, number> = {};

      activeSubjects.forEach((sub) => {
        const g = getGradeForPeriod(siswa.nis, sub);
        if (g) {
          const avgWeeks = (g.minggu1 + g.minggu2 + g.minggu3 + g.minggu4) / 4;
          const score = parseFloat((avgWeeks * 0.4 + g.uts * 0.3 + g.uas * 0.3).toFixed(1));
          subjectScores[sub] = score;
          totalScore += score;
          scoredCount++;
        } else {
          subjectScores[sub] = 0;
        }
      });

      const average = scoredCount > 0 ? parseFloat((totalScore / scoredCount).toFixed(1)) : 0;

      return {
        ...siswa,
        subjectScores,
        average,
        totalScore
      };
    });

    // Sort by total score for ranking
    const rankedStudents = [...studentsWithSummary]
      .filter((s) => s.totalScore > 0)
      .sort((a, b) => b.totalScore - a.totalScore);

    return studentsWithSummary.map((siswa) => {
      let rank = 0;
      if (siswa.totalScore > 0) {
        rank = rankedStudents.findIndex((r) => r.totalScore === siswa.totalScore) + 1;
      }
      return {
        ...siswa,
        rank
      };
    });
  }, [filteredStudents, activeSubjects, getGradeForPeriod]);

  // Search filter for students
  const searchedStudents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return studentsWithRank;
    return studentsWithRank.filter(
      (s) => s.nama.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)
    );
  }, [studentsWithRank, searchQuery]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(searchedStudents.length / (pageSize === -1 ? 1 : pageSize)));

  const displayedStudents = useMemo(() => {
    if (pageSize === -1) return searchedStudents;
    const start = (currentPage - 1) * pageSize;
    return searchedStudents.slice(start, start + pageSize);
  }, [searchedStudents, currentPage, pageSize]);

  // Quick Grade Editor Handlers
  const handleOpenGradeEditor = (siswa: Siswa, sub: string) => {
    const existing = getGradeForPeriod(siswa.nis, sub);
    setEditingModal({
      siswa,
      subject: sub,
      istilah: getSubjectIstilah(sub),
      minggu1: existing ? existing.minggu1 : 0,
      minggu2: existing ? existing.minggu2 : 0,
      minggu3: existing ? existing.minggu3 : 0,
      minggu4: existing ? existing.minggu4 : 0,
      uts: existing ? existing.uts : 0,
      uas: existing ? existing.uas : 0,
    });
  };

  const handleSaveModalGrade = () => {
    if (!editingModal) return;
    const scopedKey = getScopedGradeKey(editingModal.siswa.nis, editingModal.subject);
    const gradeEntry: NilaiSiswa = {
      nis: editingModal.siswa.nis,
      nama: editingModal.siswa.nama,
      kelas: editingModal.siswa.kelas,
      mataPelajaran: editingModal.subject,
      minggu1: editingModal.minggu1,
      minggu2: editingModal.minggu2,
      minggu3: editingModal.minggu3,
      minggu4: editingModal.minggu4,
      uts: editingModal.uts,
      uas: editingModal.uas,
    };

    const isDefaultPeriod =
      selectedSemester === defaultSemester && selectedTahunPelajaran === defaultTahunPelajaran;

    const updatedGrades: Record<string, NilaiSiswa> = {
      ...grades,
      [scopedKey]: gradeEntry,
      ...(isDefaultPeriod
        ? { [`${editingModal.siswa.nis}_${editingModal.subject}`]: gradeEntry }
        : {}),
    };

    setGrades(updatedGrades);
    try {
      localStorage.setItem("smk_nilai_siswa", JSON.stringify(updatedGrades));
    } catch (e) {}
    syncToFirestore("smk_nilai_siswa", updatedGrades);

    setSaveSuccessMsg(
      `Nilai ${editingModal.subject} untuk ${editingModal.siswa.nama} (Semester ${semesterLabel} TP ${selectedTahunPelajaran}) berhasil diperbarui!`
    );
    setTimeout(() => setSaveSuccessMsg(""), 3500);
    setEditingModal(null);
  };

  // Export Leger to actual native Excel
  const exportLegerToExcel = () => {
    if (studentsWithRank.length === 0) return;

    const dataForExcel = studentsWithRank.map((s, index) => {
      const row: any = {
        "No": index + 1,
        "NIS": s.nis,
        "Nama Siswa": s.nama,
        "Kelas": s.kelas,
        "Semester": semesterLabel,
        "Tahun Pelajaran": selectedTahunPelajaran,
      };

      // Add each subject's score
      activeSubjects.forEach((sub) => {
        const score = s.subjectScores[sub];
        const istilah = getSubjectIstilah(sub);
        const colHeader = istilah ? `${sub} (${istilah})` : sub;
        row[colHeader] = score > 0 ? score : "-";
      });

      row["Jumlah Nilai"] = s.totalScore > 0 ? s.totalScore : "-";
      row["Rata-Rata Nilai"] = s.average > 0 ? s.average : "-";
      row["Peringkat (Ranking)"] = s.totalScore > 0 ? s.rank : "-";
      return row;
    });

    const worksheet = XLSX.utils.json_to_sheet(dataForExcel);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Leger Kelas ${selectedClass}`);

    // Dynamic width calculation
    const max_widths = [
      { wch: 5 },  // No
      { wch: 15 }, // NIS
      { wch: 25 }, // Nama
      { wch: 10 }, // Kelas
      { wch: 16 }, // Semester
      { wch: 16 }, // Tahun Pelajaran
    ];
    activeSubjects.forEach(() => {
      max_widths.push({ wch: 20 }); // Subject columns
    });
    max_widths.push({ wch: 15 }); // Jumlah Nilai
    max_widths.push({ wch: 15 }); // Rata-Rata
    max_widths.push({ wch: 18 }); // Peringkat

    worksheet["!cols"] = max_widths;

    XLSX.writeFile(
      workbook, 
      `Leger_Nilai_Kelas_${selectedClass.replace(/\s+/g, "_")}_${selectedSemester}_${selectedTahunPelajaran.replace("/", "-")}.xlsx`
    );
  };

  const printLeger = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Popup blocker aktif! Mohon izinkan popup untuk mencetak laporan PDF.");
      return;
    }

    const titleStr = `LEGER NILAI SISWA - KELAS ${selectedClass}`;
    const subtitleStr = `SMK AL-MU'ALLAM • Semester ${semesterLabel} • Tahun Pelajaran ${selectedTahunPelajaran}`;
    const dateStr = `${new Date().getDate()} ${monthsName[new Date().getMonth()]} ${new Date().getFullYear()}`;

    // Table headers for subjects
    let subjectHeaderHtml = "";
    activeSubjects.forEach(sub => {
      const istilah = getSubjectIstilah(sub);
      subjectHeaderHtml += `
        <th style="border: 1px solid #1e293b; padding: 6px 4px; text-align: center; background-color: #f1f5f9; font-size: 9px; line-height: 1.2;">
          <div style="font-size: 8px; font-weight: 800; color: #4338ca; margin-bottom: 2px;">${istilah ? istilah : "-"}</div>
          <div style="font-weight: bold; color: #0f172a;">${sub}</div>
        </th>
      `;
    });

    // Student rows
    let rowsHtml = "";
    studentsWithRank.forEach((s, idx) => {
      let subjectCellsHtml = "";
      activeSubjects.forEach(sub => {
        const score = s.subjectScores[sub];
        subjectCellsHtml += `
          <td style="border: 1px solid #e2e8f0; padding: 6px 4px; text-align: center; font-size: 10px; font-weight: 600;">
            ${score > 0 ? (score >= 75 ? score.toFixed(1) : `<span style="color: #ef4444;">${score.toFixed(1)}</span>`) : "-"}
          </td>
        `;
      });

      let rankLabel = `Peringkat ${s.rank}`;
      if (s.totalScore > 0) {
        if (s.rank === 1) rankLabel = "🏆 Juara 1";
        else if (s.rank === 2) rankLabel = "🥈 Juara 2";
        else if (s.rank === 3) rankLabel = "🥉 Juara 3";
      } else {
        rankLabel = "-";
      }

      rowsHtml += `
        <tr>
          <td style="border: 1px solid #e2e8f0; padding: 6px 4px; text-align: center; font-size: 10px;">${idx + 1}</td>
          <td style="border: 1px solid #e2e8f0; padding: 6px 4px; font-family: monospace; font-size: 10px;">${s.nis}</td>
          <td style="border: 1px solid #e2e8f0; padding: 6px 4px; font-weight: bold; font-size: 10px; white-space: nowrap;">${s.nama}</td>
          ${subjectCellsHtml}
          <td style="border: 1px solid #e2e8f0; padding: 6px 4px; text-align: center; font-weight: bold; background-color: #f8fafc; font-size: 10px;">${s.totalScore > 0 ? s.totalScore.toFixed(1) : "-"}</td>
          <td style="border: 1px solid #e2e8f0; padding: 6px 4px; text-align: center; font-weight: bold; background-color: #f8fafc; font-size: 10px;">${s.average > 0 ? s.average.toFixed(1) : "-"}</td>
          <td style="border: 1px solid #e2e8f0; padding: 6px 4px; text-align: center; font-weight: bold; background-color: #f8fafc; font-size: 10px; white-space: nowrap;">${rankLabel}</td>
        </tr>
      `;
    });

    printWindow.document.write(`
      <html>
        <head>
          <title>${titleStr}</title>
          <style>
            body { font-family: 'Inter', system-ui, -apple-system, sans-serif; padding: 20px; color: #1e293b; line-height: 1.3; font-size: 11px; }
            .header { text-align: center; margin-bottom: 20px; }
            .header h2 { margin: 0; font-size: 16px; text-transform: uppercase; letter-spacing: 0.5px; }
            .header p { margin: 4px 0 0 0; font-size: 11px; color: #64748b; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th { border: 1px solid #1e293b; padding: 6px 4px; font-weight: bold; font-size: 9px; text-transform: uppercase; background-color: #f8fafc; }
            td { border: 1px solid #cbd5e1; padding: 6px 4px; }
            .footer-sig { display: flex; justify-content: space-between; margin-top: 40px; page-break-inside: avoid; }
            .sig-box { text-align: center; width: 250px; font-size: 11px; }
            .sig-space { height: 60px; }
            .sig-name { font-weight: bold; text-decoration: underline; margin-bottom: 2px; }
            @media print {
              body { padding: 0; }
              @page { size: landscape; margin: 1cm; }
            }
          </style>
        </head>
        <body onload="window.print()">
          <div class="header">
            <h2>${titleStr}</h2>
            <p>${subtitleStr}</p>
          </div>
          <table>
            <thead>
              <tr>
                <th rowspan="2" style="width: 30px; text-align: center; background-color: #f1f5f9;">No</th>
                <th rowspan="2" style="width: 70px; text-align: center; background-color: #f1f5f9;">NIS</th>
                <th rowspan="2" style="text-align: left; background-color: #f1f5f9; min-width: 140px;">Nama Siswa</th>
                <th colspan="${activeSubjects.length}" style="text-align: center; background-color: #e2e8f0;">Daftar Mata Pelajaran (${activeSubjects.length} Mapel Sesuai Kurikulum)</th>
                <th rowspan="2" style="width: 65px; text-align: center; background-color: #f1f5f9;">Jumlah</th>
                <th rowspan="2" style="width: 65px; text-align: center; background-color: #f1f5f9;">Rata-Rata</th>
                <th rowspan="2" style="width: 90px; text-align: center; background-color: #f1f5f9;">Peringkat</th>
              </tr>
              <tr>
                ${subjectHeaderHtml}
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
              <p style="font-size: 10px; color: #64748b; margin-top: -6px;">${kepsekNip}</p>
            </div>
            
            <div class="sig-box">
              <p>Sampang, ${dateStr}</p>
              <p style="font-weight: bold; margin-top: -3px;">Wali Kelas ${selectedClass}</p>
              <div class="sig-space"></div>
              <p class="sig-name">${waliNama}</p>
              <p style="font-size: 10px; color: #64748b; margin-top: -6px;">${waliNip}</p>
            </div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="bg-white p-3.5 sm:p-6 rounded-xl sm:rounded-2xl shadow-md border border-gray-100 space-y-4 sm:space-y-6">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 pb-3 sm:pb-4 border-b border-gray-100">
        <div>
          <h3 className="text-sm sm:text-lg font-display font-bold text-gray-800 flex items-center space-x-2">
            <BookMarked className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-indigo-600" />
            <span>📊 Leger Nilai Terintegrasi</span>
          </h3>
          <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
            Rekapitulasi lengkap seluruh mata pelajaran per kelas ({activeSubjects.length} mapel). Klik kolom nilai pada siswa mana pun untuk melihat rincian atau mengubah nilai secara langsung.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={printLeger}
            disabled={studentsWithRank.length === 0}
            className={`text-[10px] sm:text-xs font-bold px-3.5 py-2 rounded-lg sm:rounded-xl flex items-center gap-1.5 transition ${
              studentsWithRank.length === 0 
                ? "bg-gray-100 text-gray-400 cursor-not-allowed" 
                : "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer shadow-sm"
            }`}
          >
            <Printer className="h-4 w-4" />
            <span>Cetak Leger (PDF)</span>
          </button>

          <button
            onClick={exportLegerToExcel}
            disabled={studentsWithRank.length === 0}
            className={`text-[10px] sm:text-xs font-semibold px-3.5 py-2 rounded-lg sm:rounded-xl flex items-center gap-1.5 transition ${
              studentsWithRank.length === 0 
                ? "bg-gray-100 text-gray-400 cursor-not-allowed" 
                : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer shadow-sm"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Unduh Leger Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Success Notification Alert */}
      {saveSuccessMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Class, Semester, Tahun Pelajaran filter selection & Student Search */}
      <div className="bg-gray-50/70 p-3 sm:p-4 rounded-lg sm:rounded-xl border border-gray-150 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1">
            <Layers className="h-3 w-3 text-indigo-600" />
            <span>Pilihan Kelas Leger</span>
          </label>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="border border-gray-200 p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-bold text-gray-800 focus:ring-2 focus:ring-indigo-400 outline-none cursor-pointer shadow-xs"
          >
            {allClassOptions.map((cls) => (
              <option key={cls} value={cls}>
                🏫 Kelas {cls}
              </option>
            ))}
            <option value="Semua">🌐 Semua Kelas (Sekolah)</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1">
            <Calendar className="h-3 w-3 text-indigo-600" />
            <span>Semester</span>
          </label>
          <select
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(e.target.value as "Ganjil" | "Genap")}
            className="border border-gray-200 p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-bold text-gray-800 focus:ring-2 focus:ring-indigo-400 outline-none cursor-pointer shadow-xs"
          >
            <option value="Ganjil">Semester 1 (Ganjil)</option>
            <option value="Genap">Semester 2 (Genap)</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1">
            <BookMarked className="h-3 w-3 text-indigo-600" />
            <span>Tahun Pelajaran</span>
          </label>
          <select
            value={selectedTahunPelajaran}
            onChange={(e) => setSelectedTahunPelajaran(e.target.value)}
            className="border border-gray-200 p-2 text-xs sm:text-sm rounded-lg sm:rounded-xl bg-white w-full font-bold text-gray-800 focus:ring-2 focus:ring-indigo-400 outline-none cursor-pointer shadow-xs"
          >
            {listTahunPelajaran.map((tp) => (
              <option key={tp} value={tp}>
                TP {tp}
              </option>
            ))}
          </select>
        </div>

        {/* Student search input */}
        <div>
          <label className="block text-[10px] sm:text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1">
            <Search className="h-3 w-3 text-indigo-600" />
            <span>Cari Nama / NIS Siswa</span>
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="Cari siswa di leger..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full border border-gray-200 pl-8 pr-3 py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm bg-white text-gray-800 font-medium focus:ring-2 focus:ring-indigo-400 outline-none shadow-xs"
            />
            <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Main Ledger Table */}
      {students.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <HelpCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm">Silakan tambahkan data siswa di menu "Kelola Siswa" terlebih dahulu.</p>
        </div>
      ) : studentsWithRank.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <HelpCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm">Tidak ada siswa terdaftar di kelas "{selectedClass}".</p>
        </div>
      ) : (
        <div className="space-y-3 sm:space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-[10px] sm:text-xs font-semibold">
            <div className="text-gray-600 font-bold flex flex-wrap items-center gap-2">
              <span>
                Daftar Nilai Leger Kelas {selectedClass} • Semester {semesterLabel} • TP {selectedTahunPelajaran}
              </span>
              <span className="text-[10px] font-normal text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full">
                💡 Klik nilai untuk ubah
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="bg-indigo-50 text-indigo-800 px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-black border border-indigo-100">
                📚 {activeSubjects.length} Mata Pelajaran
              </span>
              <span className="bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-black border border-emerald-100">
                👥 {searchedStudents.length} Siswa
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg sm:rounded-xl border border-gray-200 shadow-xs max-h-[620px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-[11px] sm:text-sm">
              <thead className="sticky top-0 z-30 shadow-xs">
                <tr className="bg-gray-100 border-b border-gray-200 text-gray-700 font-bold text-[10px] sm:text-xs">
                  <th className="p-2 sm:p-2.5 border text-center w-12 sticky left-0 bg-gray-100 z-40 border-r shadow-xs">No</th>
                  <th className="p-2 sm:p-2.5 border text-left min-w-[90px] sticky left-12 bg-gray-100 z-40 border-r shadow-xs">NIS</th>
                  <th className="p-2 sm:p-2.5 border text-left min-w-[170px] sticky left-32 bg-gray-100 z-40 border-r shadow-md">Nama Siswa</th>

                  {/* Dynamically render subject column headers for all curriculum subjects */}
                  {activeSubjects.map((sub) => {
                    const istilah = getSubjectIstilah(sub);
                    return (
                      <th key={sub} className="p-2 sm:p-2.5 border text-center min-w-[140px] align-top bg-slate-50/90 hover:bg-slate-100 transition">
                        <div className="inline-block px-1.5 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[9px] font-extrabold uppercase tracking-wide mb-1 border border-indigo-200 truncate max-w-[130px]" title={istilah || "-"}>
                          {istilah ? istilah : "Jadwal: -"}
                        </div>
                        <div className="font-extrabold text-gray-900 text-xs leading-tight line-clamp-2" title={sub}>
                          {sub}
                        </div>
                      </th>
                    );
                  })}

                  <th className="p-2 sm:p-2.5 border text-center bg-indigo-50 text-indigo-950 font-black min-w-[95px]">
                    Jumlah
                  </th>
                  <th className="p-2 sm:p-2.5 border text-center bg-amber-50 text-amber-950 font-black min-w-[95px]">
                    Rata-Rata
                  </th>
                  <th className="p-2 sm:p-2.5 border text-center bg-emerald-50 text-emerald-950 font-black min-w-[115px]">
                    Peringkat
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {displayedStudents.map((siswa, idx) => {
                  const globalIdx = (pageSize === -1 ? 0 : (currentPage - 1) * pageSize) + idx + 1;
                  return (
                    <tr key={siswa.nis} className="hover:bg-indigo-50/20 transition">
                      {/* No - Sticky Left */}
                      <td className="p-2 sm:p-2.5 border text-center text-gray-500 font-medium sticky left-0 bg-white z-20 border-r">
                        {globalIdx}
                      </td>

                      {/* NIS - Sticky Left */}
                      <td className="p-2 sm:p-2.5 border text-gray-600 font-mono font-medium sticky left-12 bg-white z-20 border-r">
                        {siswa.nis}
                      </td>

                      {/* Student Name - Sticky Left */}
                      <td className="p-2 sm:p-2.5 border font-bold text-gray-900 sticky left-32 bg-white z-20 border-r shadow-md">
                        {siswa.nama}
                      </td>

                      {/* Dynamic subject grades - Clickable to edit directly */}
                      {activeSubjects.map((sub) => {
                        const score = siswa.subjectScores[sub];
                        return (
                          <td 
                            key={sub} 
                            onClick={() => handleOpenGradeEditor(siswa, sub)}
                            className="p-2 sm:p-2.5 border text-center font-semibold cursor-pointer hover:bg-indigo-100/70 transition group relative"
                            title={`Klik untuk ubah nilai ${sub} - ${siswa.nama}`}
                          >
                            <div className="flex items-center justify-center gap-1">
                              {score > 0 ? (
                                <span className={`text-xs ${score >= 75 ? "text-gray-900 font-bold" : "text-red-500 font-bold"}`}>
                                  {score.toFixed(1)}
                                </span>
                              ) : (
                                <span className="text-gray-300 font-light">-</span>
                              )}
                              <Edit3 className="h-2.5 w-2.5 text-indigo-400 opacity-0 group-hover:opacity-100 transition shrink-0" />
                            </div>
                          </td>
                        );
                      })}

                      {/* Total Score */}
                      <td className="p-2 sm:p-2.5 border text-center font-extrabold bg-indigo-50/20">
                        {siswa.totalScore > 0 ? (
                          <span className="text-indigo-900 bg-indigo-100/80 px-2 py-0.5 rounded-md text-[11px] sm:text-xs font-black border border-indigo-200">
                            {siswa.totalScore.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-gray-300">-</span>
                        )}
                      </td>

                      {/* Average */}
                      <td className="p-2 sm:p-2.5 border text-center font-extrabold bg-amber-50/20">
                        {siswa.average > 0 ? (
                          <span className="text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded-md text-[11px] sm:text-xs font-black border border-amber-200">
                            {siswa.average.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-gray-300">-</span>
                        )}
                      </td>

                      {/* Class Rank */}
                      <td className="p-2 sm:p-2.5 border text-center font-extrabold bg-emerald-50/20">
                        {siswa.totalScore > 0 ? (
                          siswa.rank === 1 ? (
                            <span className="inline-flex items-center gap-1 text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-lg text-[10px] sm:text-xs shadow-xs font-black">
                              <Trophy className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                              <span>🏆 Juara 1</span>
                            </span>
                          ) : siswa.rank === 2 ? (
                            <span className="inline-flex items-center gap-1 text-slate-800 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded-lg text-[10px] sm:text-xs shadow-xs font-bold">
                              <Medal className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                              <span>🥈 Juara 2</span>
                            </span>
                          ) : siswa.rank === 3 ? (
                            <span className="inline-flex items-center gap-1 text-amber-950 bg-orange-100 border border-orange-300 px-2 py-0.5 rounded-lg text-[10px] sm:text-xs shadow-xs font-bold">
                              <Medal className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                              <span>🥉 Juara 3</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-semibold">
                              <Award className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              <span>Peringkat {siswa.rank}</span>
                            </span>
                          )
                        ) : (
                          <span className="text-gray-300 font-light">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls Footer for Leger */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-gray-500 font-medium">
            <div className="flex items-center gap-2">
              <span>Tampilkan:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="border border-gray-200 px-2 py-1 rounded-lg text-xs font-bold bg-white text-gray-700 outline-none"
              >
                <option value={10}>10 siswa per halaman</option>
                <option value={20}>20 siswa per halaman</option>
                <option value={50}>50 siswa per halaman</option>
                <option value={100}>100 siswa per halaman</option>
                <option value={-1}>Semua Siswa ({searchedStudents.length})</option>
              </select>
              <span className="text-gray-400">
                (Menampilkan {displayedStudents.length} dari {searchedStudents.length} siswa)
              </span>
            </div>

            {pageSize !== -1 && totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold"
                >
                  ‹ Sblm
                </button>
                <span className="px-2 font-bold text-gray-700">
                  Halaman {currentPage} dari {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold"
                >
                  Sljn ›
                </button>
              </div>
            )}
          </div>

          {/* On-screen Signature Mappings Preview */}
          <div className="mt-6 border-t border-gray-150 pt-5">
            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Penandatangan Dokumen Terkait</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-100/70 flex items-start gap-3">
                <div className="h-8 w-8 rounded-lg bg-amber-100 flex items-center justify-center font-black text-amber-800 text-xs shrink-0">KS</div>
                <div>
                  <div className="text-[10px] text-amber-800 font-bold uppercase tracking-wide">Kepala Sekolah</div>
                  <div className="text-xs font-bold text-gray-900 mt-0.5">{kepsekNama}</div>
                  <div className="text-[10px] text-gray-500 font-mono">{kepsekNip}</div>
                </div>
              </div>
              <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100/70 flex items-start gap-3">
                <div className="h-8 w-8 rounded-lg bg-indigo-100 flex items-center justify-center font-black text-indigo-800 text-xs shrink-0">WK</div>
                <div>
                  <div className="text-[10px] text-indigo-800 font-bold uppercase tracking-wide">Wali Kelas {selectedClass}</div>
                  <div className="text-xs font-bold text-gray-900 mt-0.5">{waliNama}</div>
                  <div className="text-[10px] text-gray-500 font-mono">{waliNip}</div>
                </div>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* Quick Grade Editor Modal */}
      {editingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-gray-100 overflow-hidden animate-scaleUp">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 px-5 py-4 text-white flex justify-between items-start">
              <div>
                <h4 className="font-bold text-base flex items-center gap-2">
                  <Edit3 className="h-4 w-4" />
                  <span>Ubah Nilai Langsung dari Leger</span>
                </h4>
                <p className="text-xs text-indigo-100 mt-1">
                  {editingModal.siswa.nama} ({editingModal.siswa.nis}) • Kelas {editingModal.siswa.kelas}
                </p>
                <div className="text-[11px] font-semibold text-amber-200 mt-0.5 flex flex-wrap items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  <span>Mapel: {editingModal.subject}</span>
                  {editingModal.istilah && <span className="text-indigo-200">({editingModal.istilah})</span>}
                  <span className="text-indigo-100">• Semester {semesterLabel} • TP {selectedTahunPelajaran}</span>
                </div>
              </div>
              <button 
                onClick={() => setEditingModal(null)}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                  Komponen Tugas Mingguan (Bobot 40%)
                </span>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-600 text-center mb-1">Minggu 1</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={editingModal.minggu1}
                      onChange={(e) => setEditingModal({ ...editingModal, minggu1: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
                      className="w-full text-center border border-gray-200 p-2 rounded-lg font-bold text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-600 text-center mb-1">Minggu 2</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={editingModal.minggu2}
                      onChange={(e) => setEditingModal({ ...editingModal, minggu2: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
                      className="w-full text-center border border-gray-200 p-2 rounded-lg font-bold text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-600 text-center mb-1">Minggu 3</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={editingModal.minggu3}
                      onChange={(e) => setEditingModal({ ...editingModal, minggu3: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
                      className="w-full text-center border border-gray-200 p-2 rounded-lg font-bold text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-600 text-center mb-1">Minggu 4</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={editingModal.minggu4}
                      onChange={(e) => setEditingModal({ ...editingModal, minggu4: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
                      className="w-full text-center border border-gray-200 p-2 rounded-lg font-bold text-sm focus:ring-2 focus:ring-indigo-400 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-200/80">
                  <label className="block text-[10px] font-bold text-amber-900 uppercase tracking-wider mb-1">
                    UTS (Bobot 30%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editingModal.uts}
                    onChange={(e) => setEditingModal({ ...editingModal, uts: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
                    className="w-full text-center border border-amber-300 p-2 rounded-lg font-bold text-base bg-white focus:ring-2 focus:ring-amber-400 outline-none"
                  />
                </div>
                <div className="bg-indigo-50/60 p-3 rounded-xl border border-indigo-200/80">
                  <label className="block text-[10px] font-bold text-indigo-900 uppercase tracking-wider mb-1">
                    UAS (Bobot 30%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editingModal.uas}
                    onChange={(e) => setEditingModal({ ...editingModal, uas: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)) })}
                    className="w-full text-center border border-indigo-300 p-2 rounded-lg font-bold text-base bg-white focus:ring-2 focus:ring-indigo-400 outline-none"
                  />
                </div>
              </div>

              {/* Calculated Final Score Preview */}
              {(() => {
                const avgWeeks = (editingModal.minggu1 + editingModal.minggu2 + editingModal.minggu3 + editingModal.minggu4) / 4;
                const finalScore = (avgWeeks * 0.4 + editingModal.uts * 0.3 + editingModal.uas * 0.3).toFixed(1);
                return (
                  <div className="p-3 bg-gradient-to-r from-indigo-50 to-emerald-50 rounded-xl border border-indigo-100 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-bold text-gray-500 uppercase">Perhitungan Nilai Akhir</div>
                      <div className="text-[11px] text-gray-600">Rata-rata Tugas: {avgWeeks.toFixed(1)}</div>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-black text-indigo-950">{finalScore}</span>
                      <span className="block text-[9px] font-extrabold text-emerald-700 uppercase">
                        {parseFloat(finalScore) >= 75 ? "✓ Tuntas" : "Belum Tuntas"}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="bg-gray-50 px-5 py-3 border-t border-gray-150 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-200 transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveModalGrade}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-md shadow-indigo-200 transition"
              >
                <Save className="h-4 w-4" />
                <span>Simpan Nilai</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
