import React, { useState, useEffect, useRef } from "react";
import { Siswa } from "../types";
import { 
  Plus, Edit2, Trash2, Search, UserCheck, AlertCircle, Save, 
  RotateCcw, Download, Upload, FileSpreadsheet, CheckCircle2, QrCode, X, Eye, User, Database,
  Check, Sparkles, Filter, ArrowRight, Layers, AlertTriangle
} from "lucide-react";
import * as XLSX from "xlsx";
import { MASTER_SMK_STUDENTS } from "../data/defaultStudents";

interface SiswaManagerProps {
  students: Siswa[];
  onAddStudent: (student: Siswa) => void;
  onUpdateStudent: (index: number, student: Siswa, originalNis?: string) => void;
  onDeleteStudent: (index: number) => void;
  onImportStudents: (importedStudents: Siswa[]) => void;
  onLinkToCard?: (student: Siswa) => void;
  onRestoreMasterStudents?: () => void;
  onOpenDatabaseRestore?: () => void;
  onBatchUpdateStudents?: (updatedStudents: Siswa[]) => void;
}

export default function SiswaManager({
  students,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onImportStudents,
  onLinkToCard,
  onRestoreMasterStudents,
  onOpenDatabaseRestore,
  onBatchUpdateStudents,
}: SiswaManagerProps) {
  const [nis, setNis] = useState("");
  const [nisn, setNisn] = useState("");
  const [nama, setNama] = useState("");
  const [kelas, setKelas] = useState("");
  const [tempatLahir, setTempatLahir] = useState("");
  const [tanggalLahir, setTanggalLahir] = useState("");
  const [alamat, setAlamat] = useState("");
  const [namaAyah, setNamaAyah] = useState("");
  const [namaIbu, setNamaIbu] = useState("");
  const [namaWali, setNamaWali] = useState("");
  const [kontakWali, setKontakWali] = useState("");
  const [foto, setFoto] = useState("");

  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [originalNis, setOriginalNis] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [studentToDelete, setStudentToDelete] = useState<Siswa | null>(null);
  const [selectedStudentForDetail, setSelectedStudentForDetail] = useState<Siswa | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Mass Edit Modal & Parsing State (Kunci Tetap: NIS)
  const [isMassEditModalOpen, setIsMassEditModalOpen] = useState(false);
  const [massEditDiffs, setMassEditDiffs] = useState<{
    nis: string;
    oldStudent?: Siswa;
    newStudentData: Siswa;
    isNew: boolean;
    hasChanges: boolean;
    fieldDiffs: {
      nama?: { old?: string; new: string; changed: boolean };
      kelas?: { old?: string; new: string; changed: boolean };
      tempatLahir?: { old?: string; new: string; changed: boolean };
      tanggalLahir?: { old?: string; new: string; changed: boolean };
      alamat?: { old?: string; new: string; changed: boolean };
      namaAyah?: { old?: string; new: string; changed: boolean };
      namaIbu?: { old?: string; new: string; changed: boolean };
      namaWali?: { old?: string; new: string; changed: boolean };
      kontakWali?: { old?: string; new: string; changed: boolean };
      nisn?: { old?: string; new: string; changed: boolean };
    };
  }[]>([]);
  const [massEditFileName, setMassEditFileName] = useState("");
  const [massEditSearch, setMassEditSearch] = useState("");
  const [massEditFilter, setMassEditFilter] = useState<"all" | "changed" | "new" | "unchanged">("all");
  const [includeNewStudentsInMassEdit, setIncludeNewStudentsInMassEdit] = useState(true);
  const [isProcessingMassEdit, setIsProcessingMassEdit] = useState(false);
  const [massEditError, setMassEditError] = useState("");
  const massEditFileInputRef = useRef<HTMLInputElement | null>(null);

  // Helper to compress/resize student photo for fast and permanent Firestore storage
  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const MAX_DIM = 280;
          let w = img.width;
          let h = img.height;

          if (w > h) {
            if (w > MAX_DIM) {
              h = Math.round((h * MAX_DIM) / w);
              w = MAX_DIM;
            }
          } else {
            if (h > MAX_DIM) {
              w = Math.round((w * MAX_DIM) / h);
              h = MAX_DIM;
            }
          }

          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL("image/jpeg", 0.82));
          } else {
            resolve(typeof e.target?.result === "string" ? e.target.result : "");
          }
        };
        img.onerror = () => {
          resolve(typeof e.target?.result === "string" ? e.target.result : "");
        };
        img.src = typeof e.target?.result === "string" ? e.target.result : "";
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  };

  // Reset pagination when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const resetFormState = () => {
    setNis("");
    setNisn("");
    setNama("");
    setKelas("");
    setTempatLahir("");
    setTanggalLahir("");
    setAlamat("");
    setNamaAyah("");
    setNamaIbu("");
    setNamaWali("");
    setKontakWali("");
    setFoto("");
    setEditIndex(null);
    setOriginalNis("");
    setErrorMsg("");
    setSuccessMsg("");
    setIsFormOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const cleanNis = nis.trim();
    const cleanNama = nama.trim();
    const cleanKelas = kelas.trim();

    if (!cleanNis || !cleanNama || !cleanKelas) {
      setErrorMsg("Nomor Induk Siswa (NIS), Nama Lengkap, dan Kelas wajib diisi!");
      return;
    }

    // Check duplicate NIS (exclude self when editing)
    const duplicate = students.some(
      (s) => s.nis.toLowerCase() === cleanNis.toLowerCase() && (originalNis ? s.nis !== originalNis : editIndex !== null)
    );
    if (duplicate) {
      setErrorMsg(`Siswa dengan NIS ${cleanNis} sudah terdaftar! Gunakan NIS yang unik.`);
      return;
    }

    const studentData: Siswa = {
      nis: cleanNis,
      nama: cleanNama,
      kelas: cleanKelas,
      ...(nisn.trim() ? { nisn: nisn.trim() } : {}),
      ...(tempatLahir.trim() ? { tempatLahir: tempatLahir.trim() } : {}),
      ...(tanggalLahir.trim() ? { tanggalLahir: tanggalLahir.trim() } : {}),
      ...(alamat.trim() ? { alamat: alamat.trim() } : {}),
      ...(namaAyah.trim() ? { namaAyah: namaAyah.trim() } : {}),
      ...(namaIbu.trim() ? { namaIbu: namaIbu.trim() } : {}),
      ...(namaWali.trim() ? { namaWali: namaWali.trim() } : {}),
      ...(kontakWali.trim() ? { kontakWali: kontakWali.trim() } : {}),
      ...(foto ? { foto } : {}),
    };

    if (editIndex === null && !originalNis) {
      onAddStudent(studentData);
      setSuccessMsg(`✓ Berhasil menambahkan siswa baru: ${studentData.nama} (NIS: ${studentData.nis}) dan tersimpan permanen!`);
    } else {
      const targetIdx = originalNis ? students.findIndex((s) => s.nis === originalNis) : (editIndex ?? 0);
      onUpdateStudent(targetIdx !== -1 ? targetIdx : (editIndex ?? 0), studentData, originalNis);
      setSuccessMsg(`✓ Berhasil memperbarui profil siswa: ${studentData.nama} (NIS: ${studentData.nis}) dan tersimpan permanen!`);
    }

    resetFormState();
  };

  const handleEdit = (studentOrIndex: Siswa | number) => {
    let student: Siswa | undefined;
    let idx: number = 0;

    if (typeof studentOrIndex === "number") {
      student = students[studentOrIndex];
      idx = studentOrIndex;
    } else {
      student = studentOrIndex;
      const foundIdx = students.findIndex((s) => s.nis === studentOrIndex.nis);
      idx = foundIdx !== -1 ? foundIdx : 0;
    }

    if (!student) return;
    setNis(student.nis || "");
    setNisn(student.nisn || "");
    setNama(student.nama || "");
    setKelas(student.kelas || "");
    setTempatLahir(student.tempatLahir || "");
    setTanggalLahir(student.tanggalLahir || "");
    setAlamat(student.alamat || "");
    setNamaAyah(student.namaAyah || "");
    setNamaIbu(student.namaIbu || "");
    setNamaWali(student.namaWali || "");
    setKontakWali(student.kontakWali || "");
    setFoto(student.foto || "");
    setEditIndex(idx);
    setOriginalNis(student.nis);
    setErrorMsg("");
    setSuccessMsg("");
    setIsFormOpen(true);
  };

  const handleCancel = () => {
    resetFormState();
  };

  // Helper to download Excel Format Template
  const downloadExcelTemplate = () => {
    setErrorMsg("");
    setSuccessMsg("");
    // Columns: NIS, NISN, Nama Lengkap, Kelas, Tempat Lahir, Tanggal Lahir, Alamat, Nama Ayah, Nama Ibu, Nama Wali, No WA Wali
    const header = [["NIS", "NISN", "Nama Lengkap", "Kelas", "Tempat Lahir", "Tanggal Lahir", "Alamat", "Nama Ayah", "Nama Ibu", "Nama Wali", "No WA Wali"]];
    const sampleRows = [
      ["26004", "0051122334", "Farhan Alamsyah", "XII PPLG", "Semarang", "2006-03-15", "Jl. Pemuda No. 10, Semarang", "Bapak Hermawan", "Ibu Rosita", "Bapak Hermawan", "081234567890"],
      ["26005", "0052233445", "Siti Aisyah", "XII TKJ", "Kudus", "2006-07-22", "Jl. Sunan Kudus No. 12, Kudus", "Bapak Ahmad", "Ibu Aminah", "Ibu Aminah", "082345678901"],
      ["26006", "0053344556", "Rizky Ramadhan", "XI TKJ", "Demak", "2007-11-05", "Jl. Sultan Fatah No. 8, Demak", "Bapak Rudi", "Ibu Sumarni", "Bapak Rudi", "085678901234"],
    ];
    const aoaData = [...header, ...sampleRows];

    // Create sheet & workbook
    const ws = XLSX.utils.aoa_to_sheet(aoaData);
    
    // Auto-fit column widths for better visual look
    ws["!cols"] = [
      { wch: 12 }, // NIS
      { wch: 14 }, // NISN
      { wch: 25 }, // Nama Lengkap
      { wch: 12 }, // Kelas
      { wch: 15 }, // Tempat Lahir
      { wch: 14 }, // Tanggal Lahir
      { wch: 28 }, // Alamat
      { wch: 20 }, // Nama Ayah
      { wch: 20 }, // Nama Ibu
      { wch: 20 }, // Nama Wali
      { wch: 18 }  // No WA Wali
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Format_Siswa");

    // Save as .xlsx
    XLSX.writeFile(wb, "Format_Upload_Siswa_SMK_AlMuallam.xlsx");
    setSuccessMsg("Format excel berhasil diunduh. Silakan isi datanya lalu unggah kembali.");
  };

  // Restore Master SMK Students in 1-click
  const handleRestoreMaster = () => {
    if (onRestoreMasterStudents) {
      onRestoreMasterStudents();
    } else {
      onImportStudents(MASTER_SMK_STUDENTS);
    }
    setSuccessMsg(`✓ Berhasil memulihkan ${MASTER_SMK_STUDENTS.length} data master siswa SMK Al-Mu'allam (seluruh kelas X-A, XI-A, XI-B, XII-A, XII-B) dan tersimpan permanen!`);
    setErrorMsg("");
  };

  // Download existing students pre-filled in Excel for mass editing (Kunci Tetap: NIS)
  const downloadStudentsForMassEdit = () => {
    setErrorMsg("");
    setSuccessMsg("");
    const header = [
      "NIS (KUNCI TETAP)",
      "Nama Lengkap",
      "Kelas",
      "Tempat Lahir",
      "Alamat",
      "Nama Ayah",
      "Nama Ibu",
      "Nama Wali",
      "Tanggal Lahir",
      "No WA Wali",
      "NISN"
    ];

    // Sort students by class and name for neat editing
    const sorted = [...students].sort((a, b) => {
      const clsComp = (a.kelas || "").localeCompare(b.kelas || "");
      if (clsComp !== 0) return clsComp;
      return (a.nama || "").localeCompare(b.nama || "");
    });

    const rows = sorted.map((s) => [
      s.nis,
      s.nama || "",
      s.kelas || "",
      s.tempatLahir || "",
      s.alamat || "",
      s.namaAyah || "",
      s.namaIbu || "",
      s.namaWali || "",
      s.tanggalLahir || "",
      s.kontakWali || "",
      s.nisn || "",
    ]);

    const aoaData = [header, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(aoaData);

    ws["!cols"] = [
      { wch: 18 }, // NIS (KUNCI TETAP)
      { wch: 28 }, // Nama Lengkap
      { wch: 12 }, // Kelas
      { wch: 20 }, // Tempat Lahir
      { wch: 38 }, // Alamat
      { wch: 22 }, // Nama Ayah
      { wch: 22 }, // Nama Ibu
      { wch: 22 }, // Nama Wali
      { wch: 15 }, // Tanggal Lahir
      { wch: 18 }, // No WA Wali
      { wch: 15 }, // NISN
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data_Edit_Masal_Siswa");
    XLSX.writeFile(wb, "Data_Siswa_SMK_AlMuallam_Edit_Masal.xlsx");
    setSuccessMsg("✓ Berhasil mengunduh seluruh data siswa saat ini untuk diedit di Excel. Silakan sesuaikan nama, kelas, tempat lahir, alamat, atau ayah/ibu/wali (jangan ubah NIS), lalu unggah kembali.");
  };

  // Download blank template for mass edit
  const downloadBlankMassEditTemplate = () => {
    const header = [
      "NIS (KUNCI TETAP)",
      "Nama Lengkap",
      "Kelas",
      "Tempat Lahir",
      "Alamat",
      "Nama Ayah",
      "Nama Ibu",
      "Nama Wali",
      "Tanggal Lahir",
      "No WA Wali",
      "NISN"
    ];
    const sampleRows = [
      ["26001", "Ahmad Fauzi", "X-A", "Sumenep", "Jl. Trunojoyo No. 45, Sumenep", "H. Abdullah", "Hj. Fatimah", "H. Abdullah", "2008-05-12", "087850405647", "0081234567"],
      ["26002", "Budi Santoso", "X-A", "Pamekasan", "Jl. Jokotole No. 12, Pamekasan", "Santoso", "Siti Aminah", "Santoso", "2008-08-20", "081234567890", "0082345678"],
      ["26015", "Citra Lestari", "XI-A", "Sampang", "Jl. KH. Wahid Hasyim, Sampang", "Lestari", "Nurul Hidayah", "Lestari", "2007-02-14", "085678901234", "0073456789"],
    ];
    const ws = XLSX.utils.aoa_to_sheet([header, ...sampleRows]);
    ws["!cols"] = [
      { wch: 18 },
      { wch: 28 },
      { wch: 12 },
      { wch: 20 },
      { wch: 38 },
      { wch: 22 },
      { wch: 22 },
      { wch: 22 },
      { wch: 15 },
      { wch: 18 },
      { wch: 15 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Format_Edit_Masal");
    XLSX.writeFile(wb, "Template_Edit_Masal_Siswa_SMK.xlsx");
  };

  // Process Excel File Upload for Mass Edit
  const handleMassEditFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMassEditError("");
    const file = e.target.files?.[0];
    if (!file) return;

    setMassEditFileName(file.name);
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });

        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          setMassEditError("File Excel tidak memiliki lembar kerja (sheet)!");
          return;
        }

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const sheetData = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });

        if (!sheetData || sheetData.length < 2) {
          setMassEditError("File Excel kosong atau tidak mengandung data siswa!");
          return;
        }

        const headers = sheetData[0] as string[];
        let nisIdx = -1;
        let nisnIdx = -1;
        let namaIdx = -1;
        let kelasIdx = -1;
        let tempatLahirIdx = -1;
        let tglLahirIdx = -1;
        let alamatIdx = -1;
        let ayahIdx = -1;
        let ibuIdx = -1;
        let waliIdx = -1;
        let kontakWaliIdx = -1;

        headers.forEach((h, idx) => {
          if (h === undefined || h === null) return;
          const clean = String(h).trim().toLowerCase();

          if (clean === "nisn" || clean.includes("nisn")) {
            nisnIdx = idx;
          } else if (clean.includes("nis") || clean.includes("induk") || clean.includes("kunci")) {
            nisIdx = idx;
          } else if (clean.includes("nama") || clean.includes("lengkap")) {
            if (clean.includes("ayah") || clean.includes("bapak")) {
              ayahIdx = idx;
            } else if (clean.includes("ibu")) {
              ibuIdx = idx;
            } else if (clean.includes("wali") || clean.includes("ortu") || clean.includes("orang tua")) {
              waliIdx = idx;
            } else {
              namaIdx = idx;
            }
          } else if (clean.includes("kelas") || clean.includes("rombel") || clean.includes("jurusan") || clean.includes("prodi")) {
            kelasIdx = idx;
          } else if (clean.includes("tempat") || clean.includes("tmp") || clean.includes("kota lahir")) {
            tempatLahirIdx = idx;
          } else if (clean.includes("tanggal") || clean.includes("tgl") || clean.includes("lahir")) {
            if (clean.includes("tempat") || clean.includes("tmp")) {
              tempatLahirIdx = idx;
            } else {
              tglLahirIdx = idx;
            }
          } else if (clean.includes("alamat") || clean.includes("tinggal") || clean.includes("domisili") || clean.includes("desa")) {
            alamatIdx = idx;
          } else if (clean.includes("ayah") || clean.includes("bapak")) {
            ayahIdx = idx;
          } else if (clean.includes("ibu")) {
            ibuIdx = idx;
          } else if (clean.includes("wali") || clean.includes("orang tua") || clean.includes("ortu")) {
            if (clean.includes("no") || clean.includes("kontak") || clean.includes("hp") || clean.includes("wa") || clean.includes("telepon")) {
              kontakWaliIdx = idx;
            } else {
              waliIdx = idx;
            }
          } else if (clean.includes("no") || clean.includes("kontak") || clean.includes("hp") || clean.includes("wa") || clean.includes("telepon")) {
            kontakWaliIdx = idx;
          }
        });

        if (nisIdx === -1) {
          setMassEditError("Kolom NIS (Kunci Tetap) tidak ditemukan! Pastikan baris pertama memiliki header 'NIS'.");
          return;
        }

        const diffItems: typeof massEditDiffs = [];
        const seenNis = new Set<string>();

        for (let i = 1; i < sheetData.length; i++) {
          const row = sheetData[i] as any[];
          if (!row || row.length === 0) continue;

          const rawNis = row[nisIdx] !== undefined ? String(row[nisIdx]).trim() : "";
          if (!rawNis || seenNis.has(rawNis.toLowerCase())) continue;
          seenNis.add(rawNis.toLowerCase());

          const rawNama = namaIdx !== -1 && row[namaIdx] !== undefined ? String(row[namaIdx]).trim() : "";
          const rawKelas = kelasIdx !== -1 && row[kelasIdx] !== undefined ? String(row[kelasIdx]).trim() : "";
          const rawTmpLahir = tempatLahirIdx !== -1 && row[tempatLahirIdx] !== undefined ? String(row[tempatLahirIdx]).trim() : undefined;
          const rawTglLahir = tglLahirIdx !== -1 && row[tglLahirIdx] !== undefined ? String(row[tglLahirIdx]).trim() : undefined;
          const rawAlamat = alamatIdx !== -1 && row[alamatIdx] !== undefined ? String(row[alamatIdx]).trim() : undefined;
          const rawAyah = ayahIdx !== -1 && row[ayahIdx] !== undefined ? String(row[ayahIdx]).trim() : undefined;
          const rawIbu = ibuIdx !== -1 && row[ibuIdx] !== undefined ? String(row[ibuIdx]).trim() : undefined;
          const rawWali = waliIdx !== -1 && row[waliIdx] !== undefined ? String(row[waliIdx]).trim() : undefined;
          const rawKontak = kontakWaliIdx !== -1 && row[kontakWaliIdx] !== undefined ? String(row[kontakWaliIdx]).trim() : undefined;
          const rawNisn = nisnIdx !== -1 && row[nisnIdx] !== undefined ? String(row[nisnIdx]).trim() : undefined;

          // Find current student in database by fixed NIS key
          const match = students.find((s) => s.nis.trim().toLowerCase() === rawNis.toLowerCase());
          const isNew = !match;

          const oldNama = match?.nama || "";
          const oldKelas = match?.kelas || "";
          const oldTmp = match?.tempatLahir || "";
          const oldTgl = match?.tanggalLahir || "";
          const oldAlamat = match?.alamat || "";
          const oldAyah = match?.namaAyah || "";
          const oldIbu = match?.namaIbu || "";
          const oldWali = match?.namaWali || "";
          const oldKontak = match?.kontakWali || "";
          const oldNisn = match?.nisn || "";

          // Target values (prioritize excel if filled, fallback to existing student)
          const targetNama = rawNama || oldNama;
          const targetKelas = rawKelas || oldKelas;
          const targetTmp = rawTmpLahir !== undefined ? rawTmpLahir : oldTmp;
          const targetTgl = rawTglLahir !== undefined ? rawTglLahir : oldTgl;
          const targetAlamat = rawAlamat !== undefined ? rawAlamat : oldAlamat;
          const targetAyah = rawAyah !== undefined ? rawAyah : oldAyah;
          const targetIbu = rawIbu !== undefined ? rawIbu : oldIbu;
          const targetWali = rawWali !== undefined ? rawWali : (targetAyah || targetIbu || oldWali || `Orang Tua ${targetNama}`);
          const targetKontak = rawKontak !== undefined ? rawKontak : (oldKontak || "087850405647");
          const targetNisn = rawNisn !== undefined ? rawNisn : oldNisn;

          // Skip if both NIS and Nama are empty
          if (!targetNama && !targetKelas) continue;

          // Compute field-by-field differences
          const diffNama = isNew || (rawNama !== "" && rawNama !== oldNama);
          const diffKelas = isNew || (rawKelas !== "" && rawKelas !== oldKelas);
          const diffTmp = isNew || (rawTmpLahir !== undefined && rawTmpLahir !== oldTmp);
          const diffTgl = isNew || (rawTglLahir !== undefined && rawTglLahir !== oldTgl);
          const diffAlamat = isNew || (rawAlamat !== undefined && rawAlamat !== oldAlamat);
          const diffAyah = isNew || (rawAyah !== undefined && rawAyah !== oldAyah);
          const diffIbu = isNew || (rawIbu !== undefined && rawIbu !== oldIbu);
          const diffWali = isNew || (rawWali !== undefined && rawWali !== oldWali);
          const diffKontak = isNew || (rawKontak !== undefined && rawKontak !== oldKontak);
          const diffNisn = isNew || (rawNisn !== undefined && rawNisn !== oldNisn);

          const hasChanges = isNew || diffNama || diffKelas || diffTmp || diffTgl || diffAlamat || diffAyah || diffIbu || diffWali || diffKontak || diffNisn;

          const newStudentData: Siswa = {
            nis: rawNis,
            nama: targetNama,
            kelas: targetKelas,
            tempatLahir: targetTmp || undefined,
            tanggalLahir: targetTgl || undefined,
            alamat: targetAlamat || undefined,
            namaAyah: targetAyah || undefined,
            namaIbu: targetIbu || undefined,
            namaWali: targetWali || undefined,
            kontakWali: targetKontak || undefined,
            nisn: targetNisn || undefined,
            foto: match?.foto,
          };

          diffItems.push({
            nis: rawNis,
            oldStudent: match,
            newStudentData,
            isNew,
            hasChanges,
            fieldDiffs: {
              nama: { old: oldNama, new: targetNama, changed: diffNama },
              kelas: { old: oldKelas, new: targetKelas, changed: diffKelas },
              tempatLahir: { old: oldTmp, new: targetTmp, changed: diffTmp },
              tanggalLahir: { old: oldTgl, new: targetTgl, changed: diffTgl },
              alamat: { old: oldAlamat, new: targetAlamat, changed: diffAlamat },
              namaAyah: { old: oldAyah, new: targetAyah, changed: diffAyah },
              namaIbu: { old: oldIbu, new: targetIbu, changed: diffIbu },
              namaWali: { old: oldWali, new: targetWali, changed: diffWali },
              kontakWali: { old: oldKontak, new: targetKontak, changed: diffKontak },
              nisn: { old: oldNisn, new: targetNisn, changed: diffNisn },
            },
          });
        }

        if (diffItems.length === 0) {
          setMassEditError("Tidak ada baris data siswa yang valid ditemukan dalam berkas Excel.");
          return;
        }

        setMassEditDiffs(diffItems);
      } catch (err: any) {
        console.error("Gagal membaca berkas Excel:", err);
        setMassEditError(`Gagal membaca berkas Excel: ${err?.message || "Format berkas tidak sesuai"}`);
      } finally {
        if (massEditFileInputRef.current) massEditFileInputRef.current.value = "";
      }
    };

    reader.readAsArrayBuffer(file);
  };

  // Apply Mass Edit (Update database with fixed NIS key)
  const handleApplyMassEdit = () => {
    if (massEditDiffs.length === 0) return;
    setIsProcessingMassEdit(true);

    try {
      const itemsToApply = massEditDiffs.filter((item) => !item.isNew || includeNewStudentsInMassEdit);
      const studentMap = new Map<string, Siswa>();
      
      // Seed with existing students
      students.forEach((s) => studentMap.set(s.nis.trim(), s));

      // Overwrite/apply mass edits
      itemsToApply.forEach((item) => {
        studentMap.set(item.nis.trim(), item.newStudentData);
      });

      const updatedStudentsList = Array.from(studentMap.values());

      if (onBatchUpdateStudents) {
        onBatchUpdateStudents(updatedStudentsList);
      } else {
        onImportStudents(updatedStudentsList);
      }

      const updatedCount = massEditDiffs.filter((d) => !d.isNew && d.hasChanges).length;
      const newCount = massEditDiffs.filter((d) => d.isNew).length;

      let msg = `✓ Berhasil memperbarui data massal untuk ${updatedCount} siswa (kunci tetap NIS)!`;
      if (includeNewStudentsInMassEdit && newCount > 0) {
        msg += ` Serta menambahkan ${newCount} siswa baru ke sistem.`;
      }
      setSuccessMsg(msg);
      setErrorMsg("");

      // Close modal & reset
      setIsMassEditModalOpen(false);
      setMassEditDiffs([]);
      setMassEditFileName("");
    } catch (err: any) {
      console.error("Error applying mass edit:", err);
      setMassEditError(`Gagal menerapkan edit massal: ${err?.message || "Kesalahan tidak terduga"}`);
    } finally {
      setIsProcessingMassEdit(false);
    }
  };

  // Process Excel File Upload
  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    setSuccessMsg("");
    
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate extension
    const fileName = file.name.toLowerCase();
    if (!fileName.endsWith(".xlsx") && !fileName.endsWith(".xls")) {
      setErrorMsg("Harap unggah file spreadsheet Excel dengan format (.xlsx atau .xls)!");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        
        if (workbook.SheetNames.length === 0) {
          setErrorMsg("File Excel tidak memiliki lembar kerja (sheet)!");
          return;
        }

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert rows to 2D array of cells
        const sheetData = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });

        if (sheetData.length < 2) {
          setErrorMsg("File Excel kosong atau tidak mengandung data siswa!");
          return;
        }

        const headers = sheetData[0] as string[];
        let nisIdx = -1;
        let nisnIdx = -1;
        let namaIdx = -1;
        let kelasIdx = -1;
        let tempatLahirIdx = -1;
        let tglLahirIdx = -1;
        let alamatIdx = -1;
        let ayahIdx = -1;
        let ibuIdx = -1;
        let waliIdx = -1;
        let kontakWaliIdx = -1;

        // Smart mapping based on header column names
        headers.forEach((headerVal, idx) => {
          if (headerVal === undefined || headerVal === null) return;
          const cleanHeader = String(headerVal).trim().toLowerCase();
          
          if (cleanHeader === "nisn" || cleanHeader.includes("nisn")) {
            nisnIdx = idx;
          } else if (cleanHeader.includes("nis") || cleanHeader.includes("induk")) {
            nisIdx = idx;
          } else if (cleanHeader.includes("nama") || cleanHeader.includes("lengkap")) {
            if (cleanHeader.includes("ayah")) {
              ayahIdx = idx;
            } else if (cleanHeader.includes("ibu")) {
              ibuIdx = idx;
            } else if (cleanHeader.includes("wali") || cleanHeader.includes("ortu")) {
              waliIdx = idx;
            } else {
              namaIdx = idx;
            }
          } else if (cleanHeader.includes("kelas") || cleanHeader.includes("jurusan") || cleanHeader.includes("prodi")) {
            kelasIdx = idx;
          } else if (cleanHeader.includes("tempat")) {
            tempatLahirIdx = idx;
          } else if (cleanHeader.includes("tanggal") || cleanHeader.includes("tgl") || cleanHeader.includes("lahir")) {
            if (cleanHeader.includes("tempat") || cleanHeader.includes("tmp")) {
              tempatLahirIdx = idx;
            } else {
              tglLahirIdx = idx;
            }
          } else if (cleanHeader.includes("alamat") || cleanHeader.includes("tinggal") || cleanHeader.includes("domisili")) {
            alamatIdx = idx;
          } else if (cleanHeader.includes("ayah")) {
            ayahIdx = idx;
          } else if (cleanHeader.includes("ibu")) {
            ibuIdx = idx;
          } else if (cleanHeader.includes("wali") || cleanHeader.includes("orang tua") || cleanHeader.includes("ortu")) {
            if (cleanHeader.includes("no") || cleanHeader.includes("kontak") || cleanHeader.includes("hp") || cleanHeader.includes("wa") || cleanHeader.includes("telepon")) {
              kontakWaliIdx = idx;
            } else {
              waliIdx = idx;
            }
          }
        });

        if (nisIdx === -1 || namaIdx === -1 || kelasIdx === -1) {
          setErrorMsg("Struktur kolom Excel salah! Pastikan baris pertama memiliki kolom dengan nama 'NIS', 'Nama Lengkap', dan 'Kelas'.");
          return;
        }

        const importedList: Siswa[] = [];
        let duplicateCount = 0;

        for (let i = 1; i < sheetData.length; i++) {
          const row = sheetData[i] as any[];
          if (!row || row.length === 0) continue;

          // Convert cells to string safely
          const rawNis = row[nisIdx] !== undefined ? String(row[nisIdx]).trim() : "";
          const rawNisn = nisnIdx !== -1 && row[nisnIdx] !== undefined ? String(row[nisnIdx]).trim() : undefined;
          const rawNama = row[namaIdx] !== undefined ? String(row[namaIdx]).trim() : "";
          const rawKelas = row[kelasIdx] !== undefined ? String(row[kelasIdx]).trim() : "";
          const rawTmpLahir = tempatLahirIdx !== -1 && row[tempatLahirIdx] !== undefined ? String(row[tempatLahirIdx]).trim() : undefined;
          const rawTglLahir = tglLahirIdx !== -1 && row[tglLahirIdx] !== undefined ? String(row[tglLahirIdx]).trim() : undefined;
          const rawAlamat = alamatIdx !== -1 && row[alamatIdx] !== undefined ? String(row[alamatIdx]).trim() : undefined;
          const rawAyah = ayahIdx !== -1 && row[ayahIdx] !== undefined ? String(row[ayahIdx]).trim() : undefined;
          const rawIbu = ibuIdx !== -1 && row[ibuIdx] !== undefined ? String(row[ibuIdx]).trim() : undefined;
          const rawWali = waliIdx !== -1 && row[waliIdx] !== undefined ? String(row[waliIdx]).trim() : (rawAyah || rawIbu || `Orang Tua ${rawNama}`);
          const rawKontak = kontakWaliIdx !== -1 && row[kontakWaliIdx] !== undefined ? String(row[kontakWaliIdx]).trim() : "081234567890";

          // Skip rows with missing key info
          if (!rawNis || !rawNama || !rawKelas) continue;

          // Deduplicate
          const isDupActive = students.some((s) => s.nis === rawNis);
          const isDupImported = importedList.some((s) => s.nis === rawNis);

          if (isDupActive || isDupImported) {
            duplicateCount++;
            continue;
          }

          importedList.push({
            nis: rawNis,
            nisn: rawNisn,
            nama: rawNama,
            kelas: rawKelas,
            tempatLahir: rawTmpLahir,
            tanggalLahir: rawTglLahir,
            alamat: rawAlamat,
            namaAyah: rawAyah,
            namaIbu: rawIbu,
            namaWali: rawWali,
            kontakWali: rawKontak
          });
        }

        if (importedList.length === 0) {
          if (duplicateCount > 0) {
            setErrorMsg(`Gagal mengimpor. Semua ${duplicateCount} siswa dalam Excel sudah terdaftar di database!`);
          } else {
            setErrorMsg("Tidak ada data siswa baru yang valid untuk diimpor. Periksa kembali isi file Anda.");
          }
        } else {
          onImportStudents(importedList);
          let successText = `Berhasil mengimpor ${importedList.length} siswa secara massal!`;
          if (duplicateCount > 0) {
            successText += ` (${duplicateCount} data dilewati karena sudah terdaftar)`;
          }
          setSuccessMsg(successText);
        }

      } catch (err: any) {
        console.error("Gagal memproses file Excel:", err);
        setErrorMsg("Harap periksa kembali format file Excel Anda. Terjadi kesalahan saat membaca data.");
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const filteredStudents = students.filter(
    (s) =>
      s.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.nis.includes(searchQuery) ||
      (s.nisn && s.nisn.includes(searchQuery)) ||
      s.kelas.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = pageSize === -1 ? 1 : Math.ceil(filteredStudents.length / pageSize);
  const paginatedStudents = pageSize === -1
    ? filteredStudents
    : filteredStudents.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="space-y-4">
      {/* Hidden File Input for Excel Import */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleExcelUpload}
        accept=".xlsx, .xls"
        className="hidden"
      />

      {/* Tabel Data Siswa */}
      <div className="bg-white p-3.5 sm:p-6 rounded-xl sm:rounded-2xl shadow-md border border-gray-100 w-full">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 border-b border-gray-100 pb-4">
          <div>
            <h3 className="text-sm sm:text-lg font-display font-bold text-gray-800 flex items-center gap-2">
              <span>📂 Database Siswa Lengkap</span>
              <span className="bg-blue-50 px-2.5 py-0.5 rounded-full text-blue-700 text-xs font-bold">
                {students.length} Siswa
              </span>
            </h3>
            <p className="text-[10px] sm:text-xs text-gray-400 mt-1">
              Kelola data profil siswa (NIS, NISN, TTL, Alamat & Orang Tua/Wali), cetak KTS, dan impor Excel
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            {/* Search bar */}
            <div className="relative w-full sm:w-56">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <Search className="h-3.5 w-3.5 text-gray-400" />
              </span>
              <input
                type="text"
                placeholder="Cari nama, NIS, NISN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full border border-gray-200 pl-8.5 pr-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-400 transition font-medium"
              />
            </div>

            {/* Action buttons */}
            <button
              type="button"
              onClick={() => {
                resetFormState();
                setIsFormOpen(true);
              }}
              className="text-[10px] sm:text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Siswa</span>
            </button>

            <button
              type="button"
              onClick={downloadExcelTemplate}
              className="text-[10px] sm:text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 px-3.5 py-2.5 rounded-xl transition flex items-center gap-1 cursor-pointer"
              title="Unduh format pengisian excel"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Format Excel</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-[10px] sm:text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3.5 py-2.5 rounded-xl transition flex items-center gap-1 cursor-pointer"
              title="Unggah berkas excel yang sudah diisi"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Impor Excel</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsMassEditModalOpen(true);
                setMassEditDiffs([]);
                setMassEditFileName("");
                setMassEditError("");
                setMassEditSearch("");
                setMassEditFilter("all");
              }}
              className="text-[10px] sm:text-xs font-bold text-violet-800 bg-violet-50 hover:bg-violet-100 border border-violet-200 px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
              title="Edit masal profil siswa dari Excel dengan kunci tetap NIS (sesuaikan nama, kelas, tempat lahir, alamat, ayah/ibu/wali)"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-violet-600" />
              <span>Edit Masal (Excel)</span>
            </button>

            <button
              type="button"
              onClick={handleRestoreMaster}
              className="text-[10px] sm:text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Pulihkan seluruh data siswa master SMK Al-Mu'allam (113 siswa lengkap dengan kelas dan NIS)"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
              <span>Pulihkan Siswa Master</span>
            </button>

            {onOpenDatabaseRestore && (
              <button
                type="button"
                onClick={onOpenDatabaseRestore}
                className="text-[10px] sm:text-xs font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Buka panel pemulihan database dengan rentang tanggal (mulai 01 September 2026)"
              >
                <Database className="h-3.5 w-3.5 text-blue-600" />
                <span>Pemulihan Database (Rentang Tanggal)</span>
              </button>
            )}
          </div>
        </div>

        {errorMsg && !isFormOpen && (
          <div className="mb-4 p-3 bg-red-50 text-red-700 text-xs sm:text-sm rounded-xl flex items-start space-x-2 border border-red-100 animate-fade-in no-print">
            <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3 bg-emerald-50 text-emerald-800 text-xs sm:text-sm rounded-xl flex items-start space-x-2 border border-emerald-100 animate-fade-in">
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {filteredStudents.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <AlertCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-sm">Tidak ada data siswa ditemukan.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-lg sm:rounded-xl border border-gray-200 shadow-xs max-h-[600px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-[11px] sm:text-xs border border-gray-200">
                <thead className="sticky top-0 z-30 shadow-xs">
                  <tr className="bg-gray-50 text-gray-500 text-[10px] sm:text-xs font-bold uppercase tracking-wider border-b border-gray-200">
                    <th className="p-2 sm:p-3 border-r border-gray-200 text-center w-10 bg-gray-100 sticky left-0 z-40 shadow-xs">No</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 text-center min-w-[50px] bg-gray-100">Foto</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 min-w-[110px]">NIS / NISN</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 min-w-[150px] bg-gray-100 sticky left-10 z-40 shadow-md">Nama Siswa</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 min-w-[80px]">Kelas</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 min-w-[140px]">Tempat & Tgl Lahir</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 min-w-[150px]">Alamat</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 min-w-[160px]">Ayah / Ibu / Wali</th>
                    <th className="p-2 sm:p-3 text-center min-w-[130px]">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {paginatedStudents.map((siswa, index) => {
                    const rowNum = (pageSize === -1 ? 0 : (currentPage - 1) * pageSize) + index + 1;
                    const originalIndex = students.findIndex((s) => s.nis === siswa.nis);
                    return (
                      <tr key={siswa.nis} className="hover:bg-gray-50/50 transition">
                        <td className="p-2 sm:p-3 border-r border-gray-200 text-center font-semibold text-gray-500 bg-gray-50/50 sticky left-0 z-20">{rowNum}</td>
                        <td 
                          className="p-2 sm:p-3 border-r border-gray-200 text-center cursor-pointer hover:bg-indigo-50/30 transition group"
                          onClick={() => onLinkToCard?.(siswa)}
                          title="Klik untuk Cetak Kartu Pelajar (KTS)"
                        >
                          <div className="flex items-center justify-center relative">
                            {siswa.foto ? (
                              <img 
                                src={siswa.foto} 
                                alt={siswa.nama} 
                                className="h-8 w-8 object-cover rounded-full border border-gray-200 shadow-xs group-hover:scale-105 transition duration-150" 
                                referrerPolicy="no-referrer" 
                              />
                            ) : (
                              <div className="h-8 w-8 bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center text-[10px] font-black rounded-full shadow-inner group-hover:bg-indigo-100/50 transition duration-150 uppercase">
                                {siswa.nama.split(" ").slice(0, 2).map(n => n[0]).join("")}
                              </div>
                            )}
                            <div className="absolute -bottom-1 -right-1 bg-indigo-600 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition duration-150 shadow-sm">
                              <QrCode className="h-2 w-2" />
                            </div>
                          </div>
                        </td>
                        <td className="p-2 sm:p-3 border-r border-gray-200 font-mono">
                          <div className="font-bold text-gray-800">{siswa.nis}</div>
                          {siswa.nisn ? (
                            <div className="text-[10px] text-indigo-600 font-semibold">NISN: {siswa.nisn}</div>
                          ) : (
                            <div className="text-[9px] text-gray-300 italic">NISN: -</div>
                          )}
                        </td>
                        <td className="p-2 sm:p-3 border-r border-gray-200 font-bold text-gray-900 bg-white sticky left-10 z-20 shadow-md">
                          <div>{siswa.nama}</div>
                        </td>
                        <td className="p-2 sm:p-3 border-r border-gray-200 text-gray-700 font-medium">{siswa.kelas}</td>
                        <td className="p-2 sm:p-3 border-r border-gray-200 text-gray-700">
                          <div>{siswa.tempatLahir || "-"}</div>
                          <div className="text-[10px] text-gray-400 font-mono">{siswa.tanggalLahir || "-"}</div>
                        </td>
                        <td className="p-2 sm:p-3 border-r border-gray-200 text-gray-600 max-w-[150px] truncate" title={siswa.alamat || "-"}>
                          {siswa.alamat || "-"}
                        </td>
                        <td className="p-2 sm:p-3 border-r border-gray-200">
                          <div className="font-bold text-gray-800">{siswa.namaWali || siswa.namaAyah || siswa.namaIbu || "-"}</div>
                          {(siswa.namaAyah || siswa.namaIbu) && (
                            <div className="text-[9.5px] text-gray-500">
                              {siswa.namaAyah ? `Ayah: ${siswa.namaAyah}` : ''}
                              {siswa.namaAyah && siswa.namaIbu ? ' • ' : ''}
                              {siswa.namaIbu ? `Ibu: ${siswa.namaIbu}` : ''}
                            </div>
                          )}
                          <div className="text-[10px] text-emerald-600 font-mono font-semibold mt-0.5">{siswa.kontakWali || "-"}</div>
                        </td>
                        <td className="p-2 sm:p-3 text-center">
                          <div className="flex items-center justify-center space-x-1 sm:space-x-1.5">
                            <button
                              onClick={() => setSelectedStudentForDetail(siswa)}
                              className="bg-blue-50 text-blue-600 hover:bg-blue-100 p-1.5 rounded-lg transition cursor-pointer"
                              title="Lihat Biodata Lengkap"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {onLinkToCard && (
                              <button
                                onClick={() => onLinkToCard(siswa)}
                                className="bg-indigo-50 text-indigo-600 hover:bg-indigo-100 p-1.5 rounded-lg transition cursor-pointer"
                                title="Cetak Kartu Pelajar (KTS)"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleEdit(siswa)}
                              className="bg-amber-50 text-amber-600 hover:bg-amber-100 p-1.5 rounded-lg transition cursor-pointer"
                              title="Edit Data Siswa"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setStudentToDelete(siswa);
                              }}
                              className="bg-red-50 text-red-600 hover:bg-red-100 p-1.5 rounded-lg transition cursor-pointer"
                              title="Hapus Data Siswa"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-gray-500 font-medium">
              <div className="flex items-center gap-2">
                <span>Tampilkan:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="border border-gray-200 px-2 py-1 rounded-lg text-xs font-bold bg-white text-gray-700 outline-none"
                >
                  <option value={10}>10 siswa</option>
                  <option value={20}>20 siswa</option>
                  <option value={50}>50 siswa</option>
                  <option value={100}>100 siswa</option>
                  <option value={-1}>Semua ({filteredStudents.length})</option>
                </select>
                <span className="hidden sm:inline">
                  (Total: {filteredStudents.length} siswa)
                </span>
              </div>

              {pageSize !== -1 && totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-2.5 py-1 rounded-lg border border-gray-200 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition font-semibold cursor-pointer"
                  >
                    Sebelumnya
                  </button>
                  <span className="px-2 font-bold text-gray-700">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-2.5 py-1 rounded-lg border border-gray-200 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition font-semibold cursor-pointer"
                  >
                    Berikutnya
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Floating Form Modal / Overlay for Adding / Editing Student */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl p-5 sm:p-6 w-full max-w-2xl space-y-4 relative my-8">
            
            {/* Close Button */}
            <button
              type="button"
              onClick={handleCancel}
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <h4 className="text-sm sm:text-lg font-bold font-display text-gray-800 flex items-center gap-1.5 border-b border-gray-100 pb-3 pr-8">
              <UserCheck className="h-5 w-5 text-blue-600" />
              <span>{editIndex !== null ? "Edit Data Profil Siswa" : "Tambah Siswa Baru"}</span>
            </h4>

            {errorMsg && (
              <div className="p-3 bg-red-50 text-red-700 text-xs sm:text-sm rounded-xl flex items-start space-x-2 border border-red-100">
                <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
              
              {/* Section 1: Data Akademik & Identitas Utama */}
              <div className="bg-gray-50/70 p-3.5 rounded-xl border border-gray-150 space-y-3">
                <h5 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-blue-600" />
                  <span>1. Data Akademik & Identitas Siswa</span>
                </h5>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      Nomor Induk Siswa (NIS) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: 26001"
                      value={nis}
                      onChange={(e) => setNis(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      Nomor Induk Siswa Nasional (NISN)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: 0051234567"
                      value={nisn}
                      onChange={(e) => setNisn(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      Nama Lengkap Siswa <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Ahmad Zaki"
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      Kelas / Jurusan <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: XI PPLG"
                      value={kelas}
                      onChange={(e) => setKelas(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Data Kelahiran & Tempat Tinggal */}
              <div className="bg-gray-50/70 p-3.5 rounded-xl border border-gray-150 space-y-3">
                <h5 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>2. Tempat, Tanggal Lahir & Alamat</span>
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      Tempat Lahir
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Semarang"
                      value={tempatLahir}
                      onChange={(e) => setTempatLahir(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      Tanggal Lahir
                    </label>
                    <input
                      type="date"
                      value={tanggalLahir}
                      onChange={(e) => setTanggalLahir(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                    Alamat Tempat Tinggal
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Contoh: Jl. Pemuda No. 12, RT 02/05, Semarang"
                    value={alamat}
                    onChange={(e) => setAlamat(e.target.value)}
                    className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                  />
                </div>
              </div>

              {/* Section 3: Data Orang Tua / Wali */}
              <div className="bg-gray-50/70 p-3.5 rounded-xl border border-gray-150 space-y-3">
                <h5 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-purple-600" />
                  <span>3. Data Orang Tua (Ayah, Ibu) & Wali</span>
                </h5>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      Nama Ayah Kandung
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Bapak Hasan"
                      value={namaAyah}
                      onChange={(e) => setNamaAyah(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      Nama Ibu Kandung
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Ibu Maryam"
                      value={namaIbu}
                      onChange={(e) => setNamaIbu(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      Nama Wali / Penanggung Jawab
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Bapak Hasan"
                      value={namaWali}
                      onChange={(e) => setNamaWali(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                      No. WhatsApp / Telepon Wali
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: 081234567890"
                      value={kontakWali}
                      onChange={(e) => setKontakWali(e.target.value)}
                      className="w-full border border-gray-200 px-3 py-2 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-400 outline-none transition font-semibold bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Foto Profil */}
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Foto Profil Siswa
                </label>
                <div className="flex items-center space-x-3.5 p-3 bg-gray-50 border border-gray-150 rounded-xl">
                  <div className="relative h-14 w-14 bg-white border border-gray-200 rounded-xl overflow-hidden shrink-0 flex items-center justify-center shadow-inner">
                    {foto ? (
                      <img src={foto} alt="Preview" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="text-gray-300 flex flex-col items-center">
                        <Upload className="h-5 w-5 mb-0.5" />
                        <span className="text-[7px] uppercase font-bold tracking-wider font-sans">Kosong</span>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5 flex-grow">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => document.getElementById("foto_siswa_uploader_modal")?.click()}
                        className="bg-white hover:bg-gray-100 border border-gray-200 text-[10px] font-bold text-gray-700 py-1.5 px-2.5 rounded-lg transition duration-150 shadow-xs cursor-pointer"
                      >
                        Pilih Foto
                      </button>
                      {foto && (
                        <button
                          type="button"
                          onClick={() => setFoto("")}
                          className="bg-red-50 hover:bg-red-100 text-red-600 text-[10px] font-bold py-1.5 px-2.5 rounded-lg transition duration-150 cursor-pointer"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                    <p className="text-[9px] text-gray-400 font-medium leading-snug">
                      Mendukung capture kamera HP & file gambar. Maks 2MB.
                    </p>
                    <input
                      id="foto_siswa_uploader_modal"
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          try {
                            const compressedBase64 = await compressImage(file);
                            if (compressedBase64) {
                              setFoto(compressedBase64);
                            }
                          } catch (err) {
                            console.error("Gagal memproses gambar:", err);
                          }
                        }
                      }}
                      className="hidden"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="submit"
                  className={`flex-1 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition shadow-sm hover:shadow flex items-center justify-center space-x-1.5 cursor-pointer ${
                    editIndex !== null
                      ? "bg-amber-500 hover:bg-amber-600"
                      : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  {editIndex !== null ? (
                    <>
                      <Save className="h-4 w-4" />
                      <span>Simpan Perubahan</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>Tambah Siswa</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCancel}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold px-4 py-2.5 rounded-xl text-xs transition cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Biodata Siswa */}
      {selectedStudentForDetail && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in no-print">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl p-5 sm:p-6 w-full max-w-lg space-y-4 relative my-8">
            <button
              type="button"
              onClick={() => setSelectedStudentForDetail(null)}
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 border-b border-gray-100 pb-3 pr-8">
              <div className="h-12 w-12 rounded-xl bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center font-black text-lg shrink-0 uppercase">
                {selectedStudentForDetail.foto ? (
                  <img src={selectedStudentForDetail.foto} alt="Siswa" className="h-full w-full object-cover rounded-xl" referrerPolicy="no-referrer" />
                ) : (
                  selectedStudentForDetail.nama.substring(0, 2)
                )}
              </div>
              <div>
                <h4 className="text-base font-bold font-display text-gray-900">{selectedStudentForDetail.nama}</h4>
                <p className="text-xs text-gray-500 font-mono">NIS: {selectedStudentForDetail.nis} {selectedStudentForDetail.nisn ? `• NISN: ${selectedStudentForDetail.nisn}` : ''}</p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-gray-700 max-h-[65vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded-xl border border-gray-100">
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Nomor Induk Siswa (NIS)</span>
                  <span className="font-mono font-bold text-gray-800">{selectedStudentForDetail.nis}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">NISN</span>
                  <span className="font-mono font-bold text-indigo-600">{selectedStudentForDetail.nisn || "-"}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Kelas & Rombel</span>
                  <span className="font-bold text-gray-800">{selectedStudentForDetail.kelas}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Tempat, Tanggal Lahir</span>
                  <span className="font-medium text-gray-800">
                    {selectedStudentForDetail.tempatLahir || "-"}, {selectedStudentForDetail.tanggalLahir || "-"}
                  </span>
                </div>
              </div>

              <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 space-y-1">
                <span className="text-[10px] font-bold text-gray-400 uppercase block">Alamat Tempat Tinggal</span>
                <p className="font-medium text-gray-800 leading-relaxed">{selectedStudentForDetail.alamat || "-"}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded-xl border border-gray-100">
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Nama Ayah Kandung</span>
                  <span className="font-semibold text-gray-800">{selectedStudentForDetail.namaAyah || "-"}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Nama Ibu Kandung</span>
                  <span className="font-semibold text-gray-800">{selectedStudentForDetail.namaIbu || "-"}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Nama Wali / Ortu</span>
                  <span className="font-semibold text-gray-800">{selectedStudentForDetail.namaWali || "-"}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">No. WhatsApp Wali</span>
                  <span className="font-mono font-bold text-emerald-600">{selectedStudentForDetail.kontakWali || "-"}</span>
                </div>
              </div>
            </div>

            <div className="pt-2 flex gap-2">
              {onLinkToCard && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedStudentForDetail;
                    setSelectedStudentForDetail(null);
                    onLinkToCard(target);
                  }}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <QrCode className="h-4 w-4" />
                  <span>Cetak Kartu Pelajar (KTS)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedStudentForDetail(null)}
                className="py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal */}
      {studentToDelete !== null && (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl border border-gray-100 animate-in scale-in duration-150">
            <div className="flex items-center space-x-3 text-red-600 mb-4">
              <div className="p-3 bg-red-50 rounded-full">
                <Trash2 className="h-6 w-6" />
              </div>
              <h4 className="text-lg font-bold font-display text-gray-900">Hapus Data Siswa</h4>
            </div>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Apakah Anda yakin ingin menghapus siswa <strong className="text-gray-900">"{studentToDelete.nama}"</strong> (NIS: <span className="font-mono font-bold text-gray-800">{studentToDelete.nis}</span>)? Seluruh data absensi yang bersangkutan juga akan dihapus secara permanen dari sistem.
            </p>
            <div className="flex space-x-3 justify-end">
              <button
                onClick={() => setStudentToDelete(null)}
                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold rounded-xl transition cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  const targetIdx = students.findIndex((s) => s.nis === studentToDelete.nis);
                  if (targetIdx !== -1) {
                    onDeleteStudent(targetIdx);
                    setSuccessMsg(`✓ Berhasil menghapus siswa "${studentToDelete.nama}" beserta histori absennya secara permanen!`);
                  }
                  setStudentToDelete(null);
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

      {/* Modal Edit Masal Siswa via Excel (Kunci Tetap: NIS) */}
      {isMassEditModalOpen && (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 animate-fade-in no-print overflow-y-auto">
          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-5xl w-full shadow-2xl border border-gray-150 my-6 max-h-[92vh] flex flex-col space-y-4">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-gray-150 pb-3">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 sm:p-3 bg-violet-100 text-violet-700 rounded-2xl shadow-xs">
                  <FileSpreadsheet className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base sm:text-lg font-bold font-display text-gray-900">
                      Edit Masal Data Siswa via Excel
                    </h3>
                    <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider">
                      Kunci Tetap: NIS
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5">
                    Data yang disinkronkan: <strong className="text-gray-700">Nama Siswa</strong>, <strong className="text-gray-700">Kelas</strong>, <strong className="text-gray-700">Tempat Lahir</strong>, <strong className="text-gray-700">Alamat</strong>, serta <strong className="text-gray-700">Ayah / Ibu / Wali</strong> berdasarkan nomor induk siswa (NIS).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsMassEditModalOpen(false);
                  setMassEditDiffs([]);
                  setMassEditFileName("");
                  setMassEditError("");
                }}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-xl transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Hidden Input for Mass Edit Excel file */}
            <input
              type="file"
              ref={massEditFileInputRef}
              onChange={handleMassEditFileChange}
              accept=".xlsx, .xls"
              className="hidden"
            />

            {/* Step 1: Download Template or Current Data */}
            <div className="bg-gradient-to-r from-violet-50/70 via-indigo-50/50 to-blue-50/40 p-3 sm:p-4 rounded-xl border border-violet-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5 text-center sm:text-left">
                <span className="font-bold text-violet-950 flex items-center justify-center sm:justify-start gap-1.5">
                  <Sparkles className="h-4 w-4 text-violet-600" />
                  <span>Langkah 1: Siapkan &amp; Unduh Format Data</span>
                </span>
                <p className="text-[11px] text-gray-600">
                  Unduh data siswa yang sudah ada, edit di Excel (nama, kelas, tempat lahir, alamat, orang tua), lalu unggah kembali.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={downloadStudentsForMassEdit}
                  className="px-3 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs text-xs"
                  title="Unduh seluruh data siswa saat ini yang sudah terisi di sistem untuk langsung diedit"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Unduh Data Siswa Saat Ini (.xlsx)</span>
                </button>

                <button
                  type="button"
                  onClick={downloadBlankMassEditTemplate}
                  className="px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer text-xs"
                  title="Unduh template kosong untuk edit masal"
                >
                  <Download className="h-3.5 w-3.5 text-gray-500" />
                  <span>Template Kosong</span>
                </button>
              </div>
            </div>

            {/* Step 2: Upload Zone */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                  <Upload className="h-3.5 w-3.5 text-violet-600" />
                  <span>Langkah 2: Unggah Berkas Excel yang Telah Diedit</span>
                </span>
                {massEditFileName && (
                  <span className="text-[11px] text-gray-500 font-mono">
                    Berkas: <strong className="text-gray-800">{massEditFileName}</strong>
                  </span>
                )}
              </div>

              <div 
                onClick={() => massEditFileInputRef.current?.click()}
                className="border-2 border-dashed border-violet-200 hover:border-violet-400 bg-violet-50/20 hover:bg-violet-50/40 rounded-xl p-4 sm:p-5 text-center cursor-pointer transition flex flex-col items-center justify-center space-y-2 group"
              >
                <div className="p-3 bg-violet-100 text-violet-700 rounded-2xl group-hover:scale-110 transition duration-150">
                  <FileSpreadsheet className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-800">
                    Klik di sini untuk memilih berkas Excel (.xlsx / .xls)
                  </p>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Pastikan kolom <strong className="text-violet-700">NIS</strong> tidak diubah agar sistem dapat mencocokkan siswa yang tepat
                  </p>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {massEditError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                <span>{massEditError}</span>
              </div>
            )}

            {/* Step 3: Analysis & Diff Preview Table */}
            {massEditDiffs.length > 0 && (() => {
              const changedCount = massEditDiffs.filter((d) => !d.isNew && d.hasChanges).length;
              const newCount = massEditDiffs.filter((d) => d.isNew).length;
              const unchangedCount = massEditDiffs.filter((d) => !d.isNew && !d.hasChanges).length;

              // Filter preview rows
              const filteredDiffs = massEditDiffs.filter((item) => {
                // Tab filter
                if (massEditFilter === "changed" && (item.isNew || !item.hasChanges)) return false;
                if (massEditFilter === "new" && !item.isNew) return false;
                if (massEditFilter === "unchanged" && (item.isNew || item.hasChanges)) return false;

                // Search query filter
                if (massEditSearch.trim()) {
                  const q = massEditSearch.toLowerCase().trim();
                  const matchNis = item.nis.toLowerCase().includes(q);
                  const matchName = (item.newStudentData.nama || "").toLowerCase().includes(q) || (item.oldStudent?.nama || "").toLowerCase().includes(q);
                  const matchClass = (item.newStudentData.kelas || "").toLowerCase().includes(q) || (item.oldStudent?.kelas || "").toLowerCase().includes(q);
                  if (!matchNis && !matchName && !matchClass) return false;
                }

                return true;
              });

              return (
                <div className="space-y-3 flex-1 overflow-hidden flex flex-col">
                  {/* Analysis Statistics Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div className="p-2.5 rounded-xl border border-gray-150 bg-gray-50 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-gray-500">Total Baris Excel</span>
                      <span className="text-xs font-bold text-gray-800 font-mono">{massEditDiffs.length}</span>
                    </div>

                    <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-emerald-800">Siap Diperbarui</span>
                      <span className="text-xs font-bold text-emerald-700 font-mono">{changedCount} siswa</span>
                    </div>

                    <div className="p-2.5 rounded-xl border border-indigo-200 bg-indigo-50/60 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-indigo-800">Siswa Baru (NIS Baru)</span>
                      <span className="text-xs font-bold text-indigo-700 font-mono">{newCount} siswa</span>
                    </div>

                    <div className="p-2.5 rounded-xl border border-gray-150 bg-gray-50/80 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-gray-500">Tidak Ada Perubahan</span>
                      <span className="text-xs font-bold text-gray-600 font-mono">{unchangedCount}</span>
                    </div>
                  </div>

                  {/* Filter and Search Bar */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setMassEditFilter("all")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          massEditFilter === "all" ? "bg-violet-600 text-white shadow-xs" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                      >
                        Semua ({massEditDiffs.length})
                      </button>

                      <button
                        type="button"
                        onClick={() => setMassEditFilter("changed")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          massEditFilter === "changed" ? "bg-emerald-600 text-white shadow-xs" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        Perlu Update ({changedCount})
                      </button>

                      {newCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setMassEditFilter("new")}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                            massEditFilter === "new" ? "bg-indigo-600 text-white shadow-xs" : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                          }`}
                        >
                          Siswa Baru ({newCount})
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setMassEditFilter("unchanged")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          massEditFilter === "unchanged" ? "bg-gray-700 text-white shadow-xs" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                        }`}
                      >
                        Sama ({unchangedCount})
                      </button>
                    </div>

                    <div className="relative w-full sm:w-60">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-gray-400">
                        <Search className="h-3.5 w-3.5" />
                      </span>
                      <input
                        type="text"
                        placeholder="Cari NIS / Nama di pratinjau..."
                        value={massEditSearch}
                        onChange={(e) => setMassEditSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 border border-gray-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-violet-400 bg-white"
                      />
                    </div>
                  </div>

                  {/* Interactive Diff Table */}
                  <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-xs max-h-[320px] overflow-y-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="sticky top-0 bg-gray-50 z-20 shadow-xs border-b border-gray-200">
                        <tr className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">
                          <th className="p-2.5 border-r border-gray-200 w-24">NIS (Kunci)</th>
                          <th className="p-2.5 border-r border-gray-200 min-w-[170px]">Nama Lengkap</th>
                          <th className="p-2.5 border-r border-gray-200 w-24">Kelas</th>
                          <th className="p-2.5 border-r border-gray-200 min-w-[130px]">Tempat Lahir</th>
                          <th className="p-2.5 border-r border-gray-200 min-w-[160px]">Alamat</th>
                          <th className="p-2.5 border-r border-gray-200 min-w-[150px]">Ayah / Ibu / Wali</th>
                          <th className="p-2.5 text-center w-24">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-150 bg-white">
                        {filteredDiffs.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="p-8 text-center text-gray-400">
                              Tidak ada data yang cocok dengan filter atau pencarian.
                            </td>
                          </tr>
                        ) : (
                          filteredDiffs.map((item) => {
                            const { fieldDiffs } = item;
                            return (
                              <tr 
                                key={item.nis}
                                className={`transition ${
                                  item.isNew 
                                    ? "bg-indigo-50/30 hover:bg-indigo-50/60" 
                                    : item.hasChanges 
                                    ? "bg-emerald-50/30 hover:bg-emerald-50/60" 
                                    : "hover:bg-gray-50"
                                }`}
                              >
                                {/* NIS Kunci Tetap */}
                                <td className="p-2.5 border-r border-gray-200 font-mono font-bold text-gray-800 whitespace-nowrap">
                                  <span className="bg-gray-100 text-gray-800 px-2 py-0.5 rounded-md">
                                    {item.nis}
                                  </span>
                                </td>

                                {/* Nama Lengkap */}
                                <td className="p-2.5 border-r border-gray-200">
                                  {item.isNew ? (
                                    <span className="font-bold text-indigo-700">{item.newStudentData.nama}</span>
                                  ) : fieldDiffs.nama?.changed ? (
                                    <div className="space-y-0.5">
                                      <span className="line-through text-red-400 text-[10px] block leading-none">
                                        {fieldDiffs.nama.old || "-"}
                                      </span>
                                      <span className="font-bold text-emerald-700 block leading-tight">
                                        {fieldDiffs.nama.new}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="font-medium text-gray-700">{item.newStudentData.nama}</span>
                                  )}
                                </td>

                                {/* Kelas */}
                                <td className="p-2.5 border-r border-gray-200">
                                  {item.isNew ? (
                                    <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700 font-bold text-[10px]">
                                      {item.newStudentData.kelas}
                                    </span>
                                  ) : fieldDiffs.kelas?.changed ? (
                                    <div className="space-y-0.5">
                                      <span className="line-through text-red-400 text-[10px] block leading-none">
                                        {fieldDiffs.kelas.old || "-"}
                                      </span>
                                      <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                        {fieldDiffs.kelas.new}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="inline-block px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-bold text-[10px]">
                                      {item.newStudentData.kelas}
                                    </span>
                                  )}
                                </td>

                                {/* Tempat Lahir */}
                                <td className="p-2.5 border-r border-gray-200">
                                  {fieldDiffs.tempatLahir?.changed ? (
                                    <div className="space-y-0.5">
                                      {fieldDiffs.tempatLahir.old && (
                                        <span className="line-through text-red-400 text-[10px] block leading-none">
                                          {fieldDiffs.tempatLahir.old}
                                        </span>
                                      )}
                                      <span className="font-bold text-emerald-700 block leading-tight">
                                        {fieldDiffs.tempatLahir.new || "-"}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-gray-600">{item.newStudentData.tempatLahir || "-"}</span>
                                  )}
                                </td>

                                {/* Alamat */}
                                <td className="p-2.5 border-r border-gray-200 max-w-[180px]">
                                  {fieldDiffs.alamat?.changed ? (
                                    <div className="space-y-0.5">
                                      {fieldDiffs.alamat.old && (
                                        <span className="line-through text-red-400 text-[10px] block leading-none truncate max-w-[170px]">
                                          {fieldDiffs.alamat.old}
                                        </span>
                                      )}
                                      <span className="font-bold text-emerald-700 block leading-tight truncate max-w-[170px]" title={fieldDiffs.alamat.new}>
                                        {fieldDiffs.alamat.new || "-"}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-gray-600 truncate block max-w-[170px]" title={item.newStudentData.alamat}>
                                      {item.newStudentData.alamat || "-"}
                                    </span>
                                  )}
                                </td>

                                {/* Ayah / Ibu / Wali */}
                                <td className="p-2.5 border-r border-gray-200">
                                  <div className="text-[10px] space-y-0.5 leading-tight">
                                    {(fieldDiffs.namaAyah?.changed || item.newStudentData.namaAyah) && (
                                      <div>
                                        <span className="text-gray-400">A: </span>
                                        <span className={fieldDiffs.namaAyah?.changed ? "font-bold text-emerald-700" : "text-gray-700"}>
                                          {item.newStudentData.namaAyah || "-"}
                                        </span>
                                      </div>
                                    )}
                                    {(fieldDiffs.namaIbu?.changed || item.newStudentData.namaIbu) && (
                                      <div>
                                        <span className="text-gray-400">I: </span>
                                        <span className={fieldDiffs.namaIbu?.changed ? "font-bold text-emerald-700" : "text-gray-700"}>
                                          {item.newStudentData.namaIbu || "-"}
                                        </span>
                                      </div>
                                    )}
                                    {(fieldDiffs.namaWali?.changed || item.newStudentData.namaWali) && (
                                      <div>
                                        <span className="text-gray-400">W: </span>
                                        <span className={fieldDiffs.namaWali?.changed ? "font-bold text-emerald-700" : "text-gray-700"}>
                                          {item.newStudentData.namaWali || "-"}
                                        </span>
                                      </div>
                                    )}
                                    {!item.newStudentData.namaAyah && !item.newStudentData.namaIbu && !item.newStudentData.namaWali && (
                                      <span className="text-gray-400">-</span>
                                    )}
                                  </div>
                                </td>

                                {/* Status Badge */}
                                <td className="p-2.5 text-center whitespace-nowrap">
                                  {item.isNew ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700">
                                      <Plus className="h-3 w-3" />
                                      <span>Baru</span>
                                    </span>
                                  ) : item.hasChanges ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                      <Check className="h-3 w-3" />
                                      <span>Diperbarui</span>
                                    </span>
                                  ) : (
                                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-500">
                                      Sama
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Option for new students */}
                  {newCount > 0 && (
                    <div className="flex items-center gap-2 pt-1 text-xs text-gray-700 bg-gray-50 p-2.5 rounded-xl border border-gray-200">
                      <input
                        type="checkbox"
                        id="includeNewStudents"
                        checked={includeNewStudentsInMassEdit}
                        onChange={(e) => setIncludeNewStudentsInMassEdit(e.target.checked)}
                        className="rounded text-violet-600 focus:ring-violet-400 h-4 w-4 cursor-pointer"
                      />
                      <label htmlFor="includeNewStudents" className="cursor-pointer font-medium">
                        Sertakan juga <strong className="text-indigo-700">{newCount} siswa baru</strong> yang belum ada di database untuk otomatis ditambahkan
                      </label>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Modal Footer Controls */}
            <div className="pt-2 border-t border-gray-150 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-[11px] text-gray-500 text-center sm:text-left">
                {massEditDiffs.length > 0 ? (
                  <span>
                    Kunci pencocokan tetap: <strong className="text-gray-800">NIS</strong>. Data lama pada siswa dengan NIS tersebut akan diperbarui secara otomatis.
                  </span>
                ) : (
                  <span>Silakan unduh template atau data siswa saat ini untuk memulai edit masal.</span>
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setIsMassEditModalOpen(false);
                    setMassEditDiffs([]);
                    setMassEditFileName("");
                    setMassEditError("");
                  }}
                  className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs transition cursor-pointer w-full sm:w-auto"
                >
                  Batal
                </button>

                {massEditDiffs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleApplyMassEdit}
                    disabled={isProcessingMassEdit || (massEditDiffs.filter((d) => !d.isNew && d.hasChanges).length === 0 && (!includeNewStudentsInMassEdit || massEditDiffs.filter((d) => d.isNew).length === 0))}
                    className="px-5 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-md w-full sm:w-auto"
                  >
                    {isProcessingMassEdit ? (
                      <>
                        <RotateCcw className="h-4 w-4 animate-spin" />
                        <span>Menerapkan Perubahan...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          Terapkan Edit Masal ({
                            massEditDiffs.filter((d) => !d.isNew && d.hasChanges).length + 
                            (includeNewStudentsInMassEdit ? massEditDiffs.filter((d) => d.isNew).length : 0)
                          } Siswa)
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
