import React, { useState, useEffect, useRef, useMemo } from "react";
import { 
  BookOpen, Plus, Trash2, Search, AlertCircle, CheckCircle2, Edit2, X, 
  User, Layers, Clock, Download, Upload, RotateCcw, CheckSquare, Square
} from "lucide-react";
import { Jadwal } from "../types";
import { MASTER_SMK_JADWAL } from "../data/defaultJadwal";
import * as XLSX from "xlsx";

interface SubjectManagerProps {
  jadwalList: Jadwal[];
  onAddJadwal: (jadwal: Omit<Jadwal, "id">) => void;
  onUpdateJadwal: (id: string, updatedJadwal: Omit<Jadwal, "id">) => void;
  onDeleteJadwal: (id: string) => void;
  onDeleteMultipleJadwal?: (ids: string[]) => void;
  onImportJadwal: (importedJadwal: Omit<Jadwal, "id">[]) => void;
  availableClasses: string[];
  onRestoreMasterJadwal?: () => void;
}

export default function SubjectManager({
  jadwalList,
  onAddJadwal,
  onUpdateJadwal,
  onDeleteJadwal,
  onDeleteMultipleJadwal,
  onImportJadwal,
  availableClasses,
  onRestoreMasterJadwal,
}: SubjectManagerProps) {
  const [mataPelajaran, setMataPelajaran] = useState("");
  const [guru, setGuru] = useState("");
  const [istilah, setIstilah] = useState("");
  const [kelas, setKelas] = useState("");

  // Edit Mode state
  const [editId, setEditId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClassFilter, setSelectedClassFilter] = useState("Semua");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [scheduleToDelete, setScheduleToDelete] = useState<Jadwal | null>(null);
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);

  // Checkbox state for mass / bulk deletion
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  
  // Teachers state for synchronization
  const [teachers, setTeachers] = useState<{ nip: string; nama: string }[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync teachers with database
  useEffect(() => {
    const saved = localStorage.getItem("smk_teachers_db");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTeachers(parsed.map((t: any) => ({
            nip: t.nip || "",
            nama: t.nama || "",
          })));
          return;
        }
      } catch (e) {
        console.error("Error loading teachers for subject manager:", e);
      }
    }
    // Fallback default teachers matching SMK Al-Mu'allam faculty
    setTeachers([
      { nip: "20579486-001", nama: "Halili Maulana, M.Pd" },
      { nip: "20579486-002", nama: "M. Nasir, S.kom" },
      { nip: "20579486-003", nama: "Halili, S.Pd.I" },
      { nip: "20579486-004", nama: "Suadi, S.Pd" },
      { nip: "20579486-005", nama: "Moh. Ma'ruf, ST" },
      { nip: "20579486-006", nama: "Muhtar, S.Pd" },
      { nip: "20579486-007", nama: "Muslim, S.Kom" },
      { nip: "20579486-008", nama: "Moh. Rois, S.Pd" },
      { nip: "20579486-009", nama: "Abil Faraj Asfahani, S.Pd" },
      { nip: "20579486-010", nama: "Darul Ulum, S.Kom" },
      { nip: "20579486-011", nama: "Abd Syakur, S.H" },
      { nip: "20579486-012", nama: "Sugianto, S.Pd" },
      { nip: "20579486-013", nama: "Akh. Taufiq Hidayat, S.Si" },
      { nip: "20579486-014", nama: "Syaiful Bahar, S.Hum" },
      { nip: "20579486-015", nama: "K. Nor Kholis" },
      { nip: "20579486-016", nama: "Quddus, S.Kom" },
      { nip: "20579486-017", nama: "Sahrullah, S.Hum" },
      { nip: "20579486-018", nama: "Iman Zaka Andrian, S.Kom" },
      { nip: "20579486-019", nama: "Abd Mahwi, S.E" },
    ]);
  }, [isFormOpen]);

  // Clean up selectedIds if deleted externally
  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => jadwalList.some((j) => j.id === id)));
  }, [jadwalList]);

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedClassFilter, pageSize]);

  // Download Excel Template for Jadwal
  const downloadExcelTemplate = () => {
    setErrorMsg("");
    setSuccessMsg("");
    const header = [["Mata Pelajaran", "Guru Pengampu", "Istilah", "Kelas"]];
    const sampleRows = [
      ["Dasar-Dasar TKJ", "Akh. Taufiq Hidayat, S.Si", "Senin, Jam 1-4", "XI-A"],
      ["Informatika & Komputer", "Quddus, S.Kom", "Rabu, Jam 1-4", "X-A"],
      ["Administrasi Infrastruktur Jaringan", "Darul Ulum, S.Kom", "Rabu, Jam 1-4", "XII-A"],
      ["Dasa Dasar Teknik Komputer Dan Telekomonikasi", "Halili, S.Pd.I", "Senin, Jam 1-4", "XII-B"],
    ];
    const aoaData = [...header, ...sampleRows];

    const ws = XLSX.utils.aoa_to_sheet(aoaData);
    ws["!cols"] = [
      { wch: 25 }, // Mata Pelajaran
      { wch: 25 }, // Guru Pengampu
      { wch: 20 }, // Hari dan Sesi
      { wch: 15 }, // Kelas
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template_Jadwal");
    XLSX.writeFile(wb, "Template_Jadwal_SMK_Al_Muallam.xlsx");
    setSuccessMsg("Format template jadwal berhasil diunduh. Silakan isi dan unggah kembali.");
  };

  // Upload Excel handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    setSuccessMsg("");
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 });

        if (!data || data.length < 2) {
          setErrorMsg("Berkas Excel kosong atau tidak memiliki baris data.");
          return;
        }

        const headers = (data[0] || []).map((h: any) => String(h || "").trim());

        let mapelIdx = -1;
        let guruIdx = -1;
        let istilahIdx = -1;
        let kelasIdx = -1;

        headers.forEach((headerVal, idx) => {
          const cleanHeader = headerVal.toLowerCase();
          if (cleanHeader.includes("mata pelajaran") || cleanHeader.includes("mapel") || cleanHeader.includes("pelajaran") || cleanHeader.includes("subject")) {
            mapelIdx = idx;
          } else if (cleanHeader.includes("guru") || cleanHeader.includes("pengampu") || cleanHeader.includes("teacher")) {
            guruIdx = idx;
          } else if (cleanHeader.includes("hari") || cleanHeader.includes("sesi") || cleanHeader.includes("istilah") || cleanHeader.includes("waktu") || cleanHeader.includes("time") || cleanHeader.includes("schedule")) {
            istilahIdx = idx;
          } else if (cleanHeader.includes("kelas") || cleanHeader.includes("class") || cleanHeader.includes("rombel")) {
            kelasIdx = idx;
          }
        });

        // Fallbacks
        if (mapelIdx === -1) mapelIdx = 0;
        if (guruIdx === -1) guruIdx = 1;
        if (istilahIdx === -1) istilahIdx = 2;
        if (kelasIdx === -1) kelasIdx = 3;

        const importedJadwal: Omit<Jadwal, "id">[] = [];

        for (let i = 1; i < data.length; i++) {
          const row = data[i];
          if (!row || row.length === 0) continue;

          const mapel = row[mapelIdx] !== undefined ? String(row[mapelIdx]).trim() : "";
          const guruName = row[guruIdx] !== undefined ? String(row[guruIdx]).trim() : "";
          const istilahName = row[istilahIdx] !== undefined ? String(row[istilahIdx]).trim() : "";
          const kelasName = row[kelasIdx] !== undefined ? String(row[kelasIdx]).trim() : "";

          if (!mapel || !guruName || !kelasName) continue;

          importedJadwal.push({
            mataPelajaran: mapel,
            guru: guruName,
            istilah: istilahName || "Senin, Jam 1-4",
            kelas: kelasName,
          });
        }

        if (importedJadwal.length === 0) {
          setErrorMsg("Tidak ada data jadwal valid yang dapat diimpor dari Excel.");
          return;
        }

        onImportJadwal(importedJadwal);
        setSuccessMsg(`Berhasil mengimpor ${importedJadwal.length} jadwal pelajaran dari Excel!`);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      } catch (err) {
        console.error(err);
        setErrorMsg("Gagal membaca berkas Excel. Pastikan format berkas sesuai.");
      }
    };

    reader.readAsBinaryString(file);
  };

  // Restore Master SMK Schedules in 1-click
  const handleRestoreMaster = () => {
    if (onRestoreMasterJadwal) {
      onRestoreMasterJadwal();
    } else {
      onImportJadwal(MASTER_SMK_JADWAL.map(({ id, ...rest }) => rest));
    }
    setSelectedClassFilter("Semua");
    setSearchQuery("");
    setSelectedIds([]);
    setShowRestoreConfirm(false);
    setSuccessMsg(`✓ Berhasil memulihkan seluruh ${MASTER_SMK_JADWAL.length} isian jadwal pelajaran master resmi SMK Al-Mu'allam (seluruh kelas X-A, XI-A, XI-B, XII-A, XII-B) dan tersimpan permanen!`);
    setErrorMsg("");
  };

  // Handle Edit click
  const handleEdit = (item: Jadwal) => {
    setEditId(item.id);
    setMataPelajaran(item.mataPelajaran);
    setGuru(item.guru);
    setIstilah(item.istilah);
    setKelas(item.kelas);
    setErrorMsg("");
    setSuccessMsg("");
    setIsFormOpen(true);
  };

  // Cancel edit mode
  const handleCancel = () => {
    setEditId(null);
    setMataPelajaran("");
    setGuru("");
    setIstilah("");
    setKelas("");
    setErrorMsg("");
    setIsFormOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const mapelClean = mataPelajaran.trim();
    const guruClean = guru.trim();
    const istilahClean = istilah.trim();
    const kelasClean = kelas.trim();

    if (!mapelClean || !guruClean || !istilahClean || !kelasClean) {
      setErrorMsg("Semua kolom input jadwal wajib diisi!");
      return;
    }

    if (editId) {
      const isDuplicate = jadwalList.some(
        (j) =>
          j.id !== editId &&
          j.mataPelajaran.toLowerCase() === mapelClean.toLowerCase() &&
          j.kelas.toLowerCase() === kelasClean.toLowerCase() &&
          j.istilah.toLowerCase() === istilahClean.toLowerCase()
      );

      if (isDuplicate) {
        setErrorMsg(`Jadwal "${mapelClean}" untuk kelas "${kelasClean}" pada istilah "${istilahClean}" sudah ada!`);
        return;
      }

      onUpdateJadwal(editId, {
        mataPelajaran: mapelClean,
        guru: guruClean,
        istilah: istilahClean,
        kelas: kelasClean,
      });

      setSuccessMsg(`Berhasil memperbarui jadwal pelajaran "${mapelClean}"!`);
      handleCancel();
    } else {
      const isDuplicate = jadwalList.some(
        (j) =>
          j.mataPelajaran.toLowerCase() === mapelClean.toLowerCase() &&
          j.kelas.toLowerCase() === kelasClean.toLowerCase() &&
          j.istilah.toLowerCase() === istilahClean.toLowerCase()
      );

      if (isDuplicate) {
        setErrorMsg(`Jadwal "${mapelClean}" untuk kelas "${kelasClean}" pada istilah "${istilahClean}" sudah terdaftar!`);
        return;
      }

      onAddJadwal({
        mataPelajaran: mapelClean,
        guru: guruClean,
        istilah: istilahClean,
        kelas: kelasClean,
      });

      setSuccessMsg(`Berhasil menambahkan jadwal pelajaran baru "${mapelClean}"!`);
      setMataPelajaran("");
      setGuru("");
      setIstilah("");
      setKelas("");
      setIsFormOpen(false);
    }
  };

  // Single delete execution
  const handleConfirmSingleDelete = () => {
    if (!scheduleToDelete) return;
    const deletedName = scheduleToDelete.mataPelajaran;
    const deletedKelas = scheduleToDelete.kelas;
    onDeleteJadwal(scheduleToDelete.id);
    setSelectedIds((prev) => prev.filter((id) => id !== scheduleToDelete.id));
    setScheduleToDelete(null);
    setSuccessMsg(`✓ Berhasil menghapus jadwal pelajaran "${deletedName}" kelas ${deletedKelas}!`);
    setErrorMsg("");
  };

  // Extract list of unique classes for schedule filter
  const scheduleClasses = useMemo(() => {
    const list = new Set<string>();
    ["X-A", "XI-A", "XI-B", "XII-A", "XII-B"].forEach((c) => list.add(c));
    jadwalList.forEach((j) => {
      if (j.kelas) list.add(j.kelas);
    });
    return ["Semua", ...Array.from(list)];
  }, [jadwalList]);

  // Filtered schedules memoized
  const filteredJadwal = useMemo(() => {
    return jadwalList.filter((j) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        j.mataPelajaran.toLowerCase().includes(q) ||
        j.guru.toLowerCase().includes(q) ||
        j.istilah.toLowerCase().includes(q) ||
        j.kelas.toLowerCase().includes(q);

      const matchesClass =
        selectedClassFilter === "Semua" ||
        j.kelas.toLowerCase() === selectedClassFilter.toLowerCase();

      return matchesSearch && matchesClass;
    });
  }, [jadwalList, searchQuery, selectedClassFilter]);

  // Total pages
  const totalPages = Math.max(1, Math.ceil(filteredJadwal.length / (pageSize === -1 ? 1 : pageSize)));

  // Paginated schedules memoized
  const paginatedJadwal = useMemo(() => {
    if (pageSize === -1) return filteredJadwal;
    const start = (currentPage - 1) * pageSize;
    return filteredJadwal.slice(start, start + pageSize);
  }, [filteredJadwal, currentPage, pageSize]);

  // Checkbox Selection Logic
  const isAllPageSelected = paginatedJadwal.length > 0 && paginatedJadwal.every((item) => selectedIds.includes(item.id));
  const isAllFilteredSelected = filteredJadwal.length > 0 && filteredJadwal.every((item) => selectedIds.includes(item.id));

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllPage = () => {
    if (isAllPageSelected) {
      const pageIds = new Set(paginatedJadwal.map((j) => j.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const combined = new Set([...selectedIds, ...paginatedJadwal.map((j) => j.id)]);
      setSelectedIds(Array.from(combined));
    }
  };

  const handleSelectAllFiltered = () => {
    if (isAllFilteredSelected) {
      const filteredSet = new Set(filteredJadwal.map((j) => j.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      setSelectedIds(filteredJadwal.map((j) => j.id));
    }
  };

  const handleDeselectAll = () => {
    setSelectedIds([]);
  };

  // Perform bulk deletion
  const handleConfirmBulkDelete = () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    if (onDeleteMultipleJadwal) {
      onDeleteMultipleJadwal(selectedIds);
    } else {
      selectedIds.forEach((id) => onDeleteJadwal(id));
    }
    setSelectedIds([]);
    setShowBulkDeleteConfirm(false);
    setSuccessMsg(`✓ Berhasil menghapus ${count} jadwal pelajaran secara masal!`);
    setErrorMsg("");
  };

  // Preview items for bulk deletion modal
  const selectedItemsPreview = useMemo(() => {
    const idSet = new Set(selectedIds);
    return jadwalList.filter((j) => idSet.has(j.id)).slice(0, 5);
  }, [jadwalList, selectedIds]);

  return (
    <div className="space-y-4">
      {/* Hidden File Input for Excel Import */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept=".xlsx, .xls"
        className="hidden"
      />

      {/* List Schedules Card */}
      <div className="bg-white p-3.5 sm:p-6 rounded-xl sm:rounded-2xl shadow-md border border-gray-100">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 pb-3 sm:pb-4 border-b border-gray-100 mb-4">
          <div>
            <h3 className="text-sm sm:text-lg font-display font-bold text-gray-800 flex items-center space-x-2">
              <BookOpen className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-indigo-600" />
              <span>Daftar Jadwal Pelajaran</span>
            </h3>
            <p className="text-[10px] sm:text-xs text-gray-400 mt-1">
              Atur mata pelajaran, guru pengampu, istilah sesi, dan kelas untuk kebutuhan absensi dan leger nilai. Centang kotak untuk menghapus secara masal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Filter Kelas */}
            <div className="w-full sm:w-auto">
              <select
                value={selectedClassFilter}
                onChange={(e) => setSelectedClassFilter(e.target.value)}
                className="w-full sm:w-auto border border-gray-200 px-3 py-2 rounded-xl text-xs bg-white font-semibold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer shadow-xs"
              >
                {scheduleClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls === "Semua" ? "Semua Kelas" : `Kelas ${cls}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Search Input */}
            <div className="relative flex-1 sm:w-48 md:w-56">
              <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-gray-400">
                <Search className="h-3.5 w-3.5" />
              </span>
              <input
                type="text"
                placeholder="Cari mapel/guru..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full border border-gray-200 pl-8.5 pr-3 py-2 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-400 transition font-medium"
              />
            </div>

            {/* Action buttons */}
            <button
              type="button"
              onClick={() => {
                setMataPelajaran("");
                setGuru("");
                setIstilah("");
                setKelas("");
                setEditId(null);
                setErrorMsg("");
                setSuccessMsg("");
                setIsFormOpen(true);
              }}
              className="text-[10px] sm:text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah</span>
            </button>

            <button
              type="button"
              onClick={downloadExcelTemplate}
              className="text-[10px] sm:text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 px-3 py-2.5 rounded-xl transition flex items-center gap-1 cursor-pointer"
              title="Unduh format pengisian jadwal"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Format</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-[10px] sm:text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-2.5 rounded-xl transition flex items-center gap-1 cursor-pointer"
              title="Unggah berkas excel jadwal"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Impor Excel</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRestoreConfirm(true)}
              className="text-[10px] sm:text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
              title="Pulihkan seluruh isian jadwal master resmi SMK Al-Mu'allam"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
              <span>Pulihkan Isian Jadwal</span>
            </button>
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

        {/* Bulk Action Bar (Bar Hapus Masal) */}
        {selectedIds.length > 0 && (
          <div className="mb-4 p-3.5 bg-red-50 border-2 border-red-300 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-lg bg-red-600 text-white flex items-center justify-center font-black text-xs">
                {selectedIds.length}
              </div>
              <div>
                <span className="text-xs font-extrabold text-red-950 block">
                  {selectedIds.length} jadwal pelajaran terpilih untuk dihapus
                </span>
                {selectedIds.length < filteredJadwal.length && (
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="text-[11px] text-indigo-700 hover:text-indigo-900 underline font-semibold cursor-pointer"
                  >
                    Pilih semua {filteredJadwal.length} jadwal yang sesuai filter
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={handleDeselectAll}
                className="px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 text-xs font-bold rounded-lg transition cursor-pointer"
              >
                Batal Pilih
              </button>
              <button
                type="button"
                onClick={() => setShowBulkDeleteConfirm(true)}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold rounded-lg transition flex items-center gap-1.5 cursor-pointer shadow-md shadow-red-200"
              >
                <Trash2 className="h-4 w-4" />
                <span>Hapus {selectedIds.length} Terpilih</span>
              </button>
            </div>
          </div>
        )}

        {filteredJadwal.length === 0 ? (
          jadwalList.length === 0 ? (
            <div className="text-center py-12 px-6 bg-gradient-to-b from-amber-50/70 to-orange-50/30 rounded-2xl border border-amber-200/80 my-4 space-y-4 max-w-lg mx-auto">
              <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                <BookOpen className="h-8 w-8" />
              </div>
              <div>
                <h4 className="text-base font-bold text-gray-800">Isian Jadwal Pelajaran Kosong</h4>
                <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                  Belum ada isian jadwal pelajaran aktif. Anda dapat memulihkan seluruh {MASTER_SMK_JADWAL.length} jadwal pelajaran master resmi SMK Al-Mu'allam (rombel: X-A, XI-A, XI-B, XII-A, XII-B) secara instan.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRestoreMaster}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition shadow-md cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Pulihkan {MASTER_SMK_JADWAL.length} Isian Jadwal Master Sekarang</span>
              </button>
            </div>
          ) : (
            <div className="text-center py-12 text-gray-400">
              <AlertCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <p className="text-sm">Tidak ada jadwal pelajaran yang cocok dengan kriteria pencarian.</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedClassFilter("Semua");
                  setSearchQuery("");
                }}
                className="mt-3 text-xs font-bold text-indigo-600 hover:underline cursor-pointer inline-block"
              >
                Reset Filter &amp; Tampilkan Semua
              </button>
            </div>
          )
        ) : (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-lg sm:rounded-xl border border-gray-150 shadow-xs max-h-[600px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-[11px] sm:text-sm border border-gray-200">
                <thead className="sticky top-0 z-30 shadow-xs">
                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 text-[10px] sm:text-xs font-bold uppercase tracking-wider">
                    {/* Checkbox Select All */}
                    <th className="p-2 sm:p-3 text-center w-12 border-r border-gray-200 bg-gray-100 sticky left-0 z-40">
                      <div className="flex items-center justify-center">
                        <input
                          type="checkbox"
                          checked={isAllPageSelected}
                          onChange={handleSelectAllPage}
                          title="Pilih semua jadwal di halaman ini"
                          className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                      </div>
                    </th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 text-center w-12 bg-gray-100 sticky left-12 z-40 shadow-xs">No</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 min-w-[170px] bg-gray-100 sticky left-24 z-40 shadow-md">Mata Pelajaran</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 min-w-[170px]">Nama Guru</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 min-w-[130px]">Istilah</th>
                    <th className="p-2 sm:p-3 border-r border-gray-200 min-w-[90px] text-center">Kelas</th>
                    <th className="p-2 sm:p-3 text-center min-w-[100px]">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {paginatedJadwal.map((item, index) => {
                    const rowNum = (pageSize === -1 ? 0 : (currentPage - 1) * pageSize) + index + 1;
                    const isSelected = selectedIds.includes(item.id);
                    return (
                      <tr 
                        key={item.id} 
                        className={`transition ${isSelected ? "bg-red-50/70 hover:bg-red-100/50" : "hover:bg-gray-50/60"}`}
                      >
                        {/* Row Checkbox */}
                        <td className={`p-2 sm:p-3 text-center border-r border-gray-200 sticky left-0 z-20 ${isSelected ? "bg-red-50" : "bg-white"}`}>
                          <div className="flex items-center justify-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelect(item.id)}
                              className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                              title={`Centang untuk hapus masal: ${item.mataPelajaran}`}
                            />
                          </div>
                        </td>

                        {/* No */}
                        <td className={`p-2 sm:p-3 border-r border-gray-200 text-center font-semibold text-gray-500 sticky left-12 z-20 ${isSelected ? "bg-red-50" : "bg-gray-50/60"}`}>
                          {rowNum}
                        </td>

                        {/* Mata Pelajaran */}
                        <td className={`p-2 sm:p-3 border-r border-gray-200 font-bold text-gray-900 sticky left-24 z-20 shadow-md ${isSelected ? "bg-red-50 text-red-950" : "bg-white"}`}>
                          <div className="flex items-center gap-1.5">
                            {isSelected && <CheckSquare className="h-3.5 w-3.5 text-red-600 shrink-0" />}
                            <span>{item.mataPelajaran}</span>
                          </div>
                        </td>

                        {/* Nama Guru */}
                        <td className="p-2 sm:p-3 border-r border-gray-200 text-gray-700 font-medium">{item.guru}</td>

                        {/* Istilah */}
                        <td className="p-2 sm:p-3 border-r border-gray-200 text-gray-600 font-mono text-xs">{item.istilah}</td>

                        {/* Kelas */}
                        <td className="p-2 sm:p-3 border-r border-gray-200 text-center">
                          <span className="inline-block px-2.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-full text-[10px] sm:text-xs font-bold border border-indigo-150">
                            {item.kelas}
                          </span>
                        </td>

                        {/* Action buttons */}
                        <td className="p-2 sm:p-3 text-center">
                          <div className="flex justify-center items-center gap-1.5 sm:gap-2">
                            <button
                              type="button"
                              onClick={() => handleEdit(item)}
                              className="bg-amber-50 hover:bg-amber-100 text-amber-700 p-1.5 sm:p-2 rounded-lg transition cursor-pointer"
                              title="Edit Jadwal"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setScheduleToDelete(item);
                              }}
                              className="bg-red-50 text-red-600 hover:bg-red-100 p-1.5 sm:p-2 rounded-lg transition cursor-pointer"
                              title="Hapus Jadwal Ini"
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

            {/* Pagination & Controls Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-gray-500 font-medium">
              <div className="flex items-center gap-2">
                <span>Tampilkan:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="border border-gray-200 px-2 py-1 rounded-lg text-xs font-bold bg-white text-gray-700 outline-none"
                >
                  <option value={10}>10 per halaman</option>
                  <option value={20}>20 per halaman</option>
                  <option value={50}>50 per halaman</option>
                  <option value={100}>100 per halaman</option>
                  <option value={-1}>Semua Data ({filteredJadwal.length})</option>
                </select>
                <span className="text-gray-400">
                  (Menampilkan {paginatedJadwal.length} dari {filteredJadwal.length} jadwal)
                </span>
              </div>

              {pageSize !== -1 && totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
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
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold"
                  >
                    Sljn ›
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Floating Form Modal / Overlay for Schedule Form */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl p-5 sm:p-6 w-full max-w-lg space-y-4 relative my-8">
            {/* Close Button */}
            <button
              type="button"
              onClick={handleCancel}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition p-1.5 rounded-xl hover:bg-gray-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <h4 className="text-base sm:text-lg font-bold font-display text-gray-800 flex items-center space-x-2">
              <BookOpen className="h-5 w-5 text-indigo-600" />
              <span>{editId ? "Edit Jadwal Pelajaran" : "Tambah Jadwal Pelajaran"}</span>
            </h4>

            {errorMsg && (
              <div className="p-3 bg-red-50 text-red-700 text-xs sm:text-sm rounded-xl flex items-start space-x-2 border border-red-100">
                <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
              <div>
                <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <User className="h-3.5 w-3.5 text-indigo-500" />
                  <span>Pilih Guru Pengampu</span>
                </label>
                <select
                  value={guru}
                  onChange={(e) => setGuru(e.target.value)}
                  className="w-full border border-gray-200 px-3 py-2.5 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-400 outline-none transition font-semibold bg-white cursor-pointer"
                  required
                >
                  <option value="">-- Pilih Guru Pengampu --</option>
                  {teachers.map((t) => (
                    <option key={t.nip} value={t.nama}>
                      {t.nama}
                    </option>
                  ))}
                </select>
                <p className="text-[9px] text-gray-400 mt-1">
                  Nama guru diambil langsung dari menu Data Guru
                </p>
              </div>

              <div>
                <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Mata Pelajaran
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Pemrograman Web"
                  value={mataPelajaran}
                  onChange={(e) => setMataPelajaran(e.target.value)}
                  className="w-full border border-gray-200 px-3 py-2.5 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-400 outline-none transition font-semibold"
                  required
                />
                <p className="text-[9px] text-gray-400 mt-1">
                  Mata pelajaran dikelola dan diatur khusus pada menu Kelola Jadwal ini
                </p>
              </div>

              <div>
                <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-gray-400" />
                  <span>Istilah</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Istilah 1 / Senin, Jam 1-4"
                  value={istilah}
                  onChange={(e) => setIstilah(e.target.value)}
                  className="w-full border border-gray-200 px-3 py-2.5 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-400 outline-none transition font-semibold"
                  required
                />
                <p className="text-[9px] text-indigo-500 mt-1 font-medium">
                  * Terhubung langsung ke header kolom Leger Nilai siswa
                </p>
              </div>

              <div>
                <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5 text-gray-400" />
                  <span>Kelas</span>
                </label>
                <input
                  type="text"
                  list="classes-datalist-modal"
                  placeholder="Contoh: X-A / XI-A / XII-A"
                  value={kelas}
                  onChange={(e) => setKelas(e.target.value)}
                  className="w-full border border-gray-200 px-3 py-2.5 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-400 outline-none transition font-semibold"
                  required
                />
                <datalist id="classes-datalist-modal">
                  {availableClasses.map((cls) => (
                    <option key={cls} value={cls} />
                  ))}
                </datalist>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition shadow-sm hover:shadow flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{editId ? "Simpan Perubahan" : "Tambah Jadwal Baru"}</span>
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

      {/* Confirmation Modal for Single Delete */}
      {scheduleToDelete !== null && (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-gray-100 animate-in scale-in duration-150">
            <div className="flex items-center space-x-3 text-red-600 mb-4">
              <div className="p-3 bg-red-50 rounded-2xl">
                <Trash2 className="h-6 w-6" />
              </div>
              <div>
                <h4 className="text-lg font-bold font-display text-gray-900">Hapus Jadwal Pelajaran</h4>
                <p className="text-xs text-gray-500">Konfirmasi penghapusan permanen</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Apakah Anda yakin ingin menghapus jadwal pelajaran <strong className="text-gray-900">"{scheduleToDelete.mataPelajaran}"</strong> untuk kelas <strong className="text-indigo-600">{scheduleToDelete.kelas}</strong>?
            </p>
            <div className="flex space-x-3 justify-end">
              <button
                type="button"
                onClick={() => setScheduleToDelete(null)}
                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold rounded-xl transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmSingleDelete}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-md shadow-red-200"
              >
                <Trash2 className="h-4 w-4" />
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal (Hapus Masal) */}
      {showBulkDeleteConfirm && (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-gray-100 animate-in scale-in duration-150">
            <div className="flex items-center space-x-3 text-red-600 mb-4">
              <div className="p-3 bg-red-100 rounded-2xl">
                <Trash2 className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <h4 className="text-lg font-bold font-display text-gray-900">Hapus Masal Jadwal</h4>
                <p className="text-xs text-red-600 font-bold">{selectedIds.length} jadwal dipilih</p>
              </div>
            </div>

            <p className="text-sm text-gray-600 mb-3 leading-relaxed">
              Apakah Anda yakin ingin menghapus <strong className="text-red-600">{selectedIds.length} jadwal pelajaran</strong> yang dipilih secara masal? Tindakan ini akan menghapus jadwal tersebut secara permanen dari database.
            </p>

            {/* List preview of items to delete */}
            <div className="max-h-36 overflow-y-auto bg-gray-50 border border-gray-200 rounded-xl p-2.5 mb-5 space-y-1.5">
              {selectedItemsPreview.map((item) => (
                <div key={item.id} className="text-xs text-gray-700 flex items-center justify-between">
                  <span className="font-bold truncate max-w-[220px]">{item.mataPelajaran}</span>
                  <span className="text-[10px] bg-indigo-50 text-indigo-700 font-bold px-1.5 py-0.5 rounded border border-indigo-150">
                    {item.kelas}
                  </span>
                </div>
              ))}
              {selectedIds.length > 5 && (
                <div className="text-[11px] text-gray-400 italic pt-1 text-center">
                  ... dan {selectedIds.length - 5} jadwal lainnya
                </div>
              )}
            </div>

            <div className="flex space-x-3 justify-end">
              <button
                type="button"
                onClick={() => setShowBulkDeleteConfirm(false)}
                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold rounded-xl transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmBulkDelete}
                className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-md shadow-red-200"
              >
                <Trash2 className="h-4 w-4" />
                <span>Ya, Hapus Masal ({selectedIds.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore Master Schedule Confirmation Modal */}
      {showRestoreConfirm && (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in no-print">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-gray-100 animate-in scale-in duration-150 space-y-4">
            <div className="flex items-center space-x-3 text-amber-600">
              <div className="p-3 bg-amber-50 rounded-2xl">
                <RotateCcw className="h-6 w-6 text-amber-600" />
              </div>
              <div>
                <h4 className="text-base font-bold font-display text-gray-900">Pulihkan Isian Jadwal</h4>
                <p className="text-[11px] text-gray-400">Jadwal Master Resmi SMK Al-Mu'allam</p>
              </div>
            </div>
            
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              Apakah Anda yakin ingin memulihkan seluruh <strong className="text-gray-900">{MASTER_SMK_JADWAL.length} isian jadwal pelajaran master</strong> untuk seluruh rombel (<strong className="text-indigo-600">X-A, XI-A, XI-B, XII-A, XII-B</strong>)? Seluruh mata pelajaran dan data guru pengampu resmi akan dimuat dan disinkronkan ke database secara permanen.
            </p>

            <div className="flex space-x-2.5 justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowRestoreConfirm(false)}
                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleRestoreMaster}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Ya, Pulihkan Isian Jadwal</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
