import React, { useState, useEffect } from "react";
import { Siswa, AppBranding } from "../types";
import { syncToFirestore, subscribeToDataset } from "../services/firebaseSync";
import {
  BookOpen,
  Save,
  Download,
  Search,
  CheckCircle2,
  Filter,
  CheckSquare,
  Square,
  Settings2,
  Plus,
  Minus,
  LayoutGrid,
  Table as TableIcon,
  Smartphone,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface PembayaranLKS {
  nis: string;
  sudahAmbil: boolean;
  sudahBayar?: boolean; // Checkbox Sudah Bayar / Lunas
  jumlahLKS: number;
  hargaSatuan: number;
  rpSemester1?: number; // legacy fallback
  rpSemester2?: number; // legacy fallback
}

interface UangLKSManagerProps {
  students: Siswa[];
  availableClasses: string[];
  branding?: AppBranding;
}

export default function UangLKSManager({
  students,
  availableClasses,
  branding,
}: UangLKSManagerProps) {
  const [selectedClass, setSelectedClass] = useState<string>(
    availableClasses.length > 0 ? availableClasses[0] : "Semua Kelas"
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [lksPayments, setLksPayments] = useState<Record<string, PembayaranLKS>>({});
  const [isSaved, setIsSaved] = useState<boolean>(false);

  // View Mode for Mobile vs Desktop
  const [viewMode, setViewMode] = useState<"auto" | "cards" | "table">("auto");

  // Batch Setting per Kelas
  const [classJumlahLKS, setClassJumlahLKS] = useState<number>(5);
  const [classHargaPerBuku, setClassHargaPerBuku] = useState<number>(15000);

  // Load stored payments from localStorage & subscribe to Firestore
  useEffect(() => {
    try {
      const saved = localStorage.getItem("absen_lks_payments");
      if (saved) {
        const parsed = JSON.parse(saved);
        Object.keys(parsed).forEach((key) => {
          if (parsed[key].hargaSatuan === undefined) {
            parsed[key].hargaSatuan =
              parsed[key].rpSemester1 && parsed[key].rpSemester1 > 0
                ? parsed[key].rpSemester1
                : 15000;
          }
        });
        setLksPayments(parsed);
      }
    } catch (e) {
      console.error("Gagal membaca data LKS dari localStorage", e);
    }

    const unsub = subscribeToDataset("absen_lks_payments", (data) => {
      if (data && typeof data === "object") {
        setLksPayments(data);
      }
    });

    return () => unsub();
  }, []);

  // Sync default values for students who don't have records yet
  useEffect(() => {
    setLksPayments((prev) => {
      const updated = { ...prev };
      let changed = false;

      students.forEach((s) => {
        if (!updated[s.nis]) {
          updated[s.nis] = {
            nis: s.nis,
            sudahAmbil: false,
            jumlahLKS: 5,
            hargaSatuan: 15000,
          };
          changed = true;
        }
      });

      return changed ? updated : prev;
    });
  }, [students]);

  // Handler for individual student input change
  const handleInputChange = (
    nis: string,
    field: "jumlahLKS" | "hargaSatuan",
    val: number
  ) => {
    setLksPayments((prev) => {
      const current = prev[nis] || {
        nis,
        sudahAmbil: false,
        jumlahLKS: 5,
        hargaSatuan: 15000,
      };

      return {
        ...prev,
        [nis]: {
          ...current,
          [field]: isNaN(val) ? 0 : val,
        },
      };
    });
    setIsSaved(false);
  };

  // Step quantity handler for easy mobile touch (+ / -)
  const handleStepJumlahLKS = (nis: string, delta: number) => {
    setLksPayments((prev) => {
      const current = prev[nis] || {
        nis,
        sudahAmbil: false,
        jumlahLKS: 5,
        hargaSatuan: 15000,
      };
      const newQty = Math.max(0, (current.jumlahLKS || 0) + delta);
      return {
        ...prev,
        [nis]: {
          ...current,
          jumlahLKS: newQty,
        },
      };
    });
    setIsSaved(false);
  };

  // Handler for toggle sudahBayar LKS
  const handleToggleBayar = (nis: string, val: boolean) => {
    setLksPayments((prev) => {
      const current = prev[nis] || {
        nis,
        sudahAmbil: false,
        sudahBayar: false,
        jumlahLKS: 5,
        hargaSatuan: 15000,
      };
      return {
        ...prev,
        [nis]: {
          ...current,
          sudahBayar: val,
          // When marking as paid, default to also marking as took LKS if not already
          sudahAmbil: val ? true : current.sudahAmbil,
        },
      };
    });
    setIsSaved(false);
  };

  // Handler for toggle sudahAmbil LKS
  const handleToggleAmbil = (nis: string, val: boolean) => {
    setLksPayments((prev) => ({
      ...prev,
      [nis]: {
        ...(prev[nis] || {
          nis,
          sudahAmbil: false,
          sudahBayar: false,
          jumlahLKS: 5,
          hargaSatuan: 15000,
        }),
        sudahAmbil: val,
      },
    }));
    setIsSaved(false);
  };

  // Mass action: Toggle all "Sudah Bayar / Lunas"
  const handleSetAllBayarStatus = (status: boolean) => {
    setLksPayments((prev) => {
      const updated = { ...prev };
      filteredStudents.forEach((s) => {
        if (updated[s.nis]) {
          updated[s.nis].sudahBayar = status;
          if (status) updated[s.nis].sudahAmbil = true;
        } else {
          updated[s.nis] = {
            nis: s.nis,
            sudahAmbil: status,
            sudahBayar: status,
            jumlahLKS: classJumlahLKS,
            hargaSatuan: classHargaPerBuku,
          };
        }
      });
      return updated;
    });
    setIsSaved(false);
  };

  // Mass action: Apply class default LKS count & price to current filtered students
  const handleApplyClassDefaults = () => {
    if (filteredStudents.length === 0) {
      alert("Tidak ada siswa di kelas ini untuk diterapkan.");
      return;
    }

    setLksPayments((prev) => {
      const updated = { ...prev };
      filteredStudents.forEach((s) => {
        const existing = updated[s.nis] || {
          nis: s.nis,
          sudahAmbil: false,
          sudahBayar: false,
          jumlahLKS: classJumlahLKS,
          hargaSatuan: classHargaPerBuku,
        };
        updated[s.nis] = {
          ...existing,
          jumlahLKS: classJumlahLKS,
          hargaSatuan: classHargaPerBuku,
        };
      });
      return updated;
    });

    setIsSaved(false);
  };

  // Mass action: Toggle all "Sudah Ambil LKS"
  const handleSetAllAmbilStatus = (status: boolean) => {
    setLksPayments((prev) => {
      const updated = { ...prev };
      filteredStudents.forEach((s) => {
        if (updated[s.nis]) {
          updated[s.nis].sudahAmbil = status;
        } else {
          updated[s.nis] = {
            nis: s.nis,
            sudahAmbil: status,
            sudahBayar: false,
            jumlahLKS: classJumlahLKS,
            hargaSatuan: classHargaPerBuku,
          };
        }
      });
      return updated;
    });
    setIsSaved(false);
  };

  // Save payments to localStorage & Firestore
  const handleSave = () => {
    try {
      syncToFirestore("absen_lks_payments", lksPayments);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } catch (e) {
      console.error("Gagal menyimpan pembayaran LKS", e);
      alert("Gagal menyimpan data LKS!");
    }
  };

  // Filter students based on selected class & search
  const filteredStudents = students.filter((s) => {
    const matchClass = selectedClass === "Semua Kelas" || s.kelas === selectedClass;
    const matchSearch =
      s.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.nis.includes(searchQuery);
    return matchClass && matchSearch;
  });

  // Calculate totals
  const totalLunas = filteredStudents.filter((s) => {
    const p = lksPayments[s.nis];
    return p && p.sudahBayar;
  }).length;

  const totalAmbil = filteredStudents.filter((s) => {
    const p = lksPayments[s.nis];
    return p && p.sudahAmbil;
  }).length;

  const totalLKS = filteredStudents.reduce((acc, s) => {
    const p = lksPayments[s.nis];
    if (!p || !p.sudahBayar) return acc; // Only sum LKS for paid students!
    return acc + (p.jumlahLKS || 0);
  }, 0);

  const grandTotal = filteredStudents.reduce((acc, s) => {
    const p = lksPayments[s.nis];
    if (!p || !p.sudahBayar) return acc; // Only sum total price for paid students!
    const harga = p.hargaSatuan ?? p.rpSemester1 ?? 0;
    return acc + (p.jumlahLKS || 0) * harga;
  }, 0);

  // Export to PDF
  const handleDownloadPDF = () => {
    if (filteredStudents.length === 0) {
      alert("Tidak ada data siswa untuk diunduh.");
      return;
    }

    const doc = new jsPDF("portrait", "mm", "a4");

    // Header / Kop
    let startY = 15;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(30, 58, 138); // Blue 900
    doc.text(
      branding?.schoolName ? branding.schoolName.toUpperCase() : "SMK AL-MU'ALLAM BEKASI",
      105,
      startY,
      { align: "center" }
    );

    startY += 6;
    doc.setFontSize(11);
    doc.setTextColor(17, 24, 39);
    doc.text("LAPORAN REKAPITULASI PEMBAYARAN UANG LKS SISWA", 105, startY, {
      align: "center",
    });

    startY += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(75, 85, 99);
    doc.text(
      `Kelas: ${selectedClass}   |   Lunas: ${totalLunas}/${filteredStudents.length} Siswa   |   Ambil: ${totalAmbil}/${filteredStudents.length} Siswa   |   Tgl: ${new Date().toLocaleDateString("id-ID")}`,
      105,
      startY,
      { align: "center" }
    );

    startY += 3;
    doc.setDrawColor(209, 213, 219);
    doc.line(14, startY, 196, startY);

    const tableData = filteredStudents.map((s, index) => {
      const p = lksPayments[s.nis] || {
        sudahAmbil: false,
        sudahBayar: false,
        jumlahLKS: 5,
        hargaSatuan: 15000,
      };
      const hargaSatuan = p.hargaSatuan ?? p.rpSemester1 ?? 0;
      const total = (p.jumlahLKS || 0) * hargaSatuan;
      const isPaid = !!p.sudahBayar;

      return [
        index + 1,
        s.nis,
        s.nama,
        isPaid ? "LUNAS" : "BELUM BAYAR",
        p.sudahAmbil ? "Sudah" : "Belum",
        isPaid ? p.jumlahLKS || 0 : 0,
        `Rp ${hargaSatuan.toLocaleString("id-ID")}`,
        isPaid ? `Rp ${total.toLocaleString("id-ID")}` : "Rp 0 (Belum Bayar)",
      ];
    });

    // Add total summary row
    tableData.push([
      "",
      "",
      "TOTAL LUNAS",
      `${totalLunas} Lunas`,
      `${totalAmbil} Ambil`,
      `${totalLKS} Buku`,
      "-",
      `Rp ${grandTotal.toLocaleString("id-ID")}`,
    ]);

    autoTable(doc, {
      startY: startY + 5,
      head: [
        [
          "No",
          "NIS",
          "Nama Siswa",
          "Status Bayar",
          "Ambil LKS",
          "Jml LKS",
          "Harga Satuan",
          "Total Nominal",
        ],
      ],
      body: tableData,
      theme: "grid",
      margin: { left: 14, right: 14 },
      headStyles: {
        fillColor: [30, 58, 138],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
        fontSize: 8.5,
      },
      styles: {
        fontSize: 8,
        cellPadding: 2,
        valign: "middle",
        overflow: "linebreak",
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 10 },
        1: { halign: "center", cellWidth: 20 },
        2: { halign: "left", cellWidth: 46 },
        3: { halign: "center", cellWidth: 24 },
        4: { halign: "center", cellWidth: 18 },
        5: { halign: "center", cellWidth: 16 },
        6: { halign: "right", cellWidth: 22 },
        7: { halign: "right", cellWidth: 26, fontStyle: "bold" },
      },
      didParseCell: (data) => {
        if (data.row.index === tableData.length - 1) {
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.fillColor = [236, 253, 245];
          if (data.column.index === 7) {
            data.cell.styles.textColor = [6, 78, 59];
          }
        } else if (data.section === "body") {
          if (data.column.index === 3) {
            const val = String(data.cell.raw);
            if (val === "LUNAS") {
              data.cell.styles.textColor = [16, 122, 68];
              data.cell.styles.fontStyle = "bold";
            } else {
              data.cell.styles.textColor = [185, 28, 28];
              data.cell.styles.fontStyle = "bold";
            }
          }
          if (data.column.index === 4) {
            const val = String(data.cell.raw);
            if (val === "Sudah") {
              data.cell.styles.textColor = [29, 78, 216];
            } else {
              data.cell.styles.textColor = [107, 114, 128];
            }
          }
        }
      },
    });

    // Add signature block
    const finalY = (doc as any).lastAutoTable?.finalY || startY + 50;
    let sigY = finalY + 12;

    if (sigY > 245) {
      doc.addPage();
      sigY = 20;
    }

    const currentDateStr = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const kotaStr = (branding as any)?.kotaSurat || "Sampang";
    const kepsekStr = (branding as any)?.kepalaSekolah || "HALILI MAULANA, M.Pd";

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(31, 41, 55);

    doc.text(`${kotaStr}, ${currentDateStr}`, 155, sigY, { align: "center" });
    doc.text("Kepala Sekolah / Pengelola LKS", 155, sigY + 5, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.text(kepsekStr, 155, sigY + 22, { align: "center" });
    const kepsekWidth = doc.getTextWidth(kepsekStr);
    doc.setLineWidth(0.3);
    doc.setDrawColor(0, 0, 0);
    doc.line(155 - kepsekWidth / 2, sigY + 23, 155 + kepsekWidth / 2, sigY + 23);

    doc.save(`Laporan_Uang_LKS_${selectedClass.replace(/\s+/g, "_")}.pdf`);
  };

  return (
    <div className="bg-white p-3 sm:p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4 sm:space-y-6">
      {/* Header Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-gradient-to-tr from-amber-500 to-orange-600 text-white rounded-xl shadow-md">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-gray-800 text-sm sm:text-base">
              📚 Pembayaran Uang LKS Siswa
            </h3>
            <p className="text-[11px] text-gray-400 font-light">
              Optimasi responsive untuk HP, Tablet, & Komputer
            </p>
          </div>
        </div>

        {/* Action Buttons & View Toggles */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 sm:flex-none justify-center px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-xl transition duration-150 shadow-sm flex items-center gap-1.5 cursor-pointer min-h-[42px]"
          >
            {isSaved ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            <span>{isSaved ? "Tersimpan!" : "Simpan Data"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPDF}
            className="flex-1 sm:flex-none justify-center px-3.5 py-2.5 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold text-xs rounded-xl transition duration-150 shadow-sm flex items-center gap-1.5 cursor-pointer min-h-[42px]"
          >
            <Download className="h-4 w-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar & Class Config Panel */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50/70 p-3 sm:p-3.5 rounded-2xl border border-gray-150">
          {/* Class Dropdown */}
          <div>
            <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Filter className="h-3 w-3 text-blue-500" />
              <span>Pilihan Kelas</span>
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full text-xs border border-gray-200 rounded-xl px-3 py-2.5 bg-white font-bold text-gray-800 focus:ring-2 focus:ring-blue-400 outline-none shadow-xs cursor-pointer min-h-[42px]"
            >
              <option value="Semua Kelas">-- Semua Kelas --</option>
              {availableClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          {/* Search Input */}
          <div>
            <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Search className="h-3 w-3 text-blue-500" />
              <span>Cari Nama / NIS</span>
            </label>
            <input
              type="text"
              placeholder="Cari nama atau NIS..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs border border-gray-200 rounded-xl px-3 py-2.5 bg-white font-medium text-gray-800 focus:ring-2 focus:ring-blue-400 outline-none shadow-xs min-h-[42px]"
            />
          </div>
        </div>

        {/* Set Jumlah & Harga LKS Per Kelas Panel */}
        <div className="p-3 sm:p-3.5 bg-amber-50/50 border border-amber-200/70 rounded-2xl space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-amber-600 shrink-0" />
              <h4 className="text-xs font-bold text-amber-950">
                Set Serentak Kelas ({selectedClass}):
              </h4>
            </div>
            <p className="text-[10px] text-amber-700 font-medium">
              Samakan jumlah & harga LKS untuk semua siswa di kelas ini.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-end">
            <div>
              <label className="block text-[10px] font-bold text-amber-800 mb-1">
                Jml Buku LKS
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="30"
                value={classJumlahLKS}
                onChange={(e) => setClassJumlahLKS(parseInt(e.target.value) || 0)}
                className="w-full text-xs font-bold border border-amber-200 rounded-xl px-2.5 py-2 bg-white text-gray-800 outline-none focus:ring-2 focus:ring-amber-400 min-h-[40px]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-amber-800 mb-1">
                Harga Satuan (Rp)
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-2.5 text-gray-400 text-[10px] font-bold">Rp</span>
                <input
                  type="number"
                  inputMode="numeric"
                  step="1000"
                  min="0"
                  value={classHargaPerBuku}
                  onChange={(e) => setClassHargaPerBuku(parseInt(e.target.value) || 0)}
                  className="w-full text-xs font-bold border border-amber-200 rounded-xl pl-7 pr-2 py-2 bg-white text-gray-800 outline-none focus:ring-2 focus:ring-amber-400 min-h-[40px]"
                />
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[10px] font-bold text-amber-800 mb-1">
                Total per Siswa
              </label>
              <div className="px-3 py-2 bg-white/90 border border-amber-200 rounded-xl text-xs font-black text-amber-900 flex items-center h-[40px]">
                Rp {(classJumlahLKS * classHargaPerBuku).toLocaleString("id-ID")}
              </div>
            </div>

            <button
              type="button"
              onClick={handleApplyClassDefaults}
              className="col-span-2 sm:col-span-1 w-full py-2 px-3 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white font-bold text-xs rounded-xl transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5 min-h-[40px]"
            >
              <span>⚡ Terapkan Ke Kelas</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="p-2.5 sm:p-3 bg-blue-50/60 border border-blue-100 rounded-xl">
          <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Total Siswa</p>
          <p className="text-sm sm:text-lg font-black text-blue-900">{filteredStudents.length} Siswa</p>
        </div>
        <div className="p-2.5 sm:p-3 bg-emerald-50/60 border border-emerald-100 rounded-xl">
          <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Status Pembayaran</p>
          <p className="text-sm sm:text-lg font-black text-emerald-900">
            {totalLunas} <span className="text-xs font-semibold text-emerald-700">Lunas</span> / {filteredStudents.length}
          </p>
        </div>
        <div className="p-2.5 sm:p-3 bg-indigo-50/60 border border-indigo-100 rounded-xl">
          <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">Total LKS Terbayar</p>
          <p className="text-sm sm:text-lg font-black text-indigo-900">{totalLKS} Buku</p>
        </div>
        <div className="p-2.5 sm:p-3 bg-amber-50/60 border border-amber-100 rounded-xl col-span-2 sm:col-span-1">
          <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Total Terbayar (Lunas)</p>
          <p className="text-sm sm:text-lg font-black text-amber-900">Rp {grandTotal.toLocaleString("id-ID")}</p>
        </div>
      </div>

      {/* Toolbar Mode & Quick Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 text-xs pt-1 border-t border-gray-100">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleSetAllBayarStatus(true)}
            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold rounded-lg transition text-[11px] flex items-center gap-1 cursor-pointer shadow-xs min-h-[36px]"
          >
            <CheckSquare className="h-3.5 w-3.5 text-white" />
            <span>Centang Semua Lunas</span>
          </button>
          <button
            type="button"
            onClick={() => handleSetAllBayarStatus(false)}
            className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-lg border border-gray-300 transition text-[11px] flex items-center gap-1 cursor-pointer min-h-[36px]"
          >
            <Square className="h-3.5 w-3.5 text-gray-500" />
            <span>Belum Bayar Semua</span>
          </button>
          <button
            type="button"
            onClick={() => handleSetAllAmbilStatus(true)}
            className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg border border-blue-200 transition text-[11px] flex items-center gap-1 cursor-pointer min-h-[36px]"
          >
            <CheckSquare className="h-3.5 w-3.5 text-blue-600" />
            <span>Semua Ambil LKS</span>
          </button>
          <button
            type="button"
            onClick={() => handleSetAllAmbilStatus(false)}
            className="px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 font-semibold rounded-lg border border-gray-200 transition text-[11px] flex items-center gap-1 cursor-pointer min-h-[36px]"
          >
            <Square className="h-3.5 w-3.5 text-gray-400" />
            <span>Hapus Centang Ambil</span>
          </button>
        </div>

        {/* View Mode Selector for Mobile */}
        <div className="flex items-center justify-between sm:justify-end gap-1.5 bg-gray-100/80 p-1 rounded-xl">
          <span className="text-[10px] font-bold text-gray-500 px-1.5 flex items-center gap-1">
            <Smartphone className="h-3 w-3 text-blue-500" />
            <span className="hidden sm:inline">Mode Tampilan:</span>
          </span>
          <button
            type="button"
            onClick={() => setViewMode("auto")}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
              viewMode === "auto"
                ? "bg-white text-blue-700 shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Otomatis
          </button>
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 ${
              viewMode === "cards"
                ? "bg-white text-blue-700 shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <LayoutGrid className="h-3 w-3" />
            <span>Kartu HP</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 ${
              viewMode === "table"
                ? "bg-white text-blue-700 shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <TableIcon className="h-3 w-3" />
            <span>Tabel</span>
          </button>
        </div>
      </div>

      {/* MOBILE CARD VIEW (Active when viewMode === 'cards' OR (viewMode === 'auto' on small screens)) */}
      <div className={`space-y-3 ${viewMode === "table" ? "hidden" : viewMode === "cards" ? "block" : "block md:hidden"}`}>
        {filteredStudents.length === 0 ? (
          <div className="p-8 text-center bg-gray-50 rounded-2xl border border-gray-200 text-gray-400 font-light text-xs">
            Tidak ada data siswa ditemukan
          </div>
        ) : (
          filteredStudents.map((s, index) => {
            const pay = lksPayments[s.nis] || {
              nis: s.nis,
              sudahAmbil: false,
              sudahBayar: false,
              jumlahLKS: 5,
              hargaSatuan: 15000,
            };
            const hargaSatuan = pay.hargaSatuan ?? pay.rpSemester1 ?? 0;
            const totalNominal = (pay.jumlahLKS || 0) * hargaSatuan;

            return (
              <div
                key={s.nis}
                className={`p-3.5 rounded-2xl border transition duration-150 space-y-3 ${
                  pay.sudahBayar
                    ? "bg-emerald-50/20 border-emerald-300 shadow-2xs"
                    : "bg-white border-gray-200 shadow-2xs"
                }`}
              >
                {/* Top Row: Student info & Bayar/Ambil Checkboxes */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-gray-100">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-800 text-xs font-black flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <div>
                      <h4 className="font-bold text-gray-900 text-xs sm:text-sm">{s.nama}</h4>
                      <p className="text-[10px] text-gray-500 font-mono">
                        NIS {s.nis} • <span className="font-semibold text-blue-600">{s.kelas}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Centang Sudah Bayar */}
                    <label className={`inline-flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded-xl border transition ${
                      pay.sudahBayar
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}>
                      <input
                        type="checkbox"
                        checked={!!pay.sudahBayar}
                        onChange={(e) => handleToggleBayar(s.nis, e.target.checked)}
                        className="h-4 w-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                      />
                      <span className="text-[11px] font-extrabold">
                        {pay.sudahBayar ? "✓ LUNAS" : "BELUM BAYAR"}
                      </span>
                    </label>

                    {/* Centang Ambil LKS */}
                    <label className="inline-flex items-center gap-1.5 cursor-pointer bg-gray-50 px-2.5 py-1.5 rounded-xl border border-gray-200">
                      <input
                        type="checkbox"
                        checked={!!pay.sudahAmbil}
                        onChange={(e) => handleToggleAmbil(s.nis, e.target.checked)}
                        className="h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                      />
                      <span className={`text-[11px] font-bold ${pay.sudahAmbil ? "text-blue-700" : "text-gray-500"}`}>
                        {pay.sudahAmbil ? "Sudah Ambil" : "Belum Ambil"}
                      </span>
                    </label>
                  </div>
                </div>

                {/* Bottom Row: Touch-friendly Qty Stepper & Price Input */}
                <div className="grid grid-cols-2 gap-2.5 items-center pt-1">
                  {/* Quantity Stepper */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 mb-1 uppercase">
                      Jumlah LKS
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStepJumlahLKS(s.nis, -1)}
                        className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-black flex items-center justify-center active:scale-95 transition cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        value={pay.jumlahLKS}
                        onChange={(e) =>
                          handleInputChange(s.nis, "jumlahLKS", parseInt(e.target.value) || 0)
                        }
                        className="w-12 text-center font-bold border border-gray-300 rounded-lg py-1 text-xs focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleStepJumlahLKS(s.nis, 1)}
                        className="w-8 h-8 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 font-black flex items-center justify-center active:scale-95 transition cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Harga Satuan */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 mb-1 uppercase">
                      Harga Satuan (Rp)
                    </label>
                    <div className="relative">
                      <span className="absolute left-2 top-1.5 text-gray-400 text-[10px] font-bold">Rp</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        step="1000"
                        value={hargaSatuan}
                        onChange={(e) =>
                          handleInputChange(s.nis, "hargaSatuan", parseInt(e.target.value) || 0)
                        }
                        className="w-full text-right font-bold border border-gray-300 rounded-lg py-1 pl-6 pr-2 text-xs focus:ring-2 focus:ring-blue-500 outline-none bg-white text-emerald-700"
                      />
                    </div>
                  </div>
                </div>

                {/* Total Summary Footer for Card */}
                <div className={`flex items-center justify-between pt-2 border-t border-gray-100 p-2.5 rounded-xl ${
                  pay.sudahBayar ? "bg-emerald-50/60" : "bg-gray-100/60"
                }`}>
                  <span className="text-[10px] font-bold text-gray-500 uppercase">
                    Total Harga Siswa
                  </span>
                  {pay.sudahBayar ? (
                    <span className="text-xs font-black text-emerald-800">
                      Rp {totalNominal.toLocaleString("id-ID")} <span className="text-[10px] bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded font-bold ml-1">LUNAS</span>
                    </span>
                  ) : (
                    <div className="text-right">
                      <span className="text-xs font-bold text-gray-400 line-through">
                        Rp {totalNominal.toLocaleString("id-ID")}
                      </span>
                      <span className="block text-[10px] text-amber-700 font-bold">
                        ❌ Belum Bayar (Rp 0 - Tidak Aktif)
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* DESKTOP TABLE VIEW (Active when viewMode === 'table' OR (viewMode === 'auto' on desktop screens)) */}
      <div className={`overflow-x-auto border border-gray-200 rounded-2xl shadow-xs bg-white ${viewMode === "cards" ? "hidden" : viewMode === "table" ? "block" : "hidden md:block"}`}>
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white font-bold text-[11px] uppercase tracking-wider">
              <th className="p-3 text-center w-12 border-b border-blue-800">No</th>
              <th className="p-3 border-b border-blue-800">Nama Siswa</th>
              <th className="p-3 text-center w-32 border-b border-blue-800">Status Bayar</th>
              <th className="p-3 text-center w-28 border-b border-blue-800">Ambil LKS</th>
              <th className="p-3 text-center w-28 border-b border-blue-800">Jumlah LKS</th>
              <th className="p-3 text-right w-36 border-b border-blue-800">Harga Satuan</th>
              <th className="p-3 text-right w-44 border-b border-blue-800">Total Nominal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-gray-400 font-light">
                  Tidak ada data siswa ditemukan
                </td>
              </tr>
            ) : (
              filteredStudents.map((s, index) => {
                const pay = lksPayments[s.nis] || {
                  nis: s.nis,
                  sudahAmbil: false,
                  sudahBayar: false,
                  jumlahLKS: 5,
                  hargaSatuan: 15000,
                };
                const hargaSatuan = pay.hargaSatuan ?? pay.rpSemester1 ?? 0;
                const totalNominal = (pay.jumlahLKS || 0) * hargaSatuan;

                return (
                  <tr
                    key={s.nis}
                    className={`hover:bg-blue-50/30 transition duration-150 ${
                      pay.sudahBayar ? "bg-emerald-50/20" : ""
                    }`}
                  >
                    <td className="p-2.5 sm:p-3 text-center font-bold text-gray-500">
                      {index + 1}
                    </td>
                    <td className="p-2.5 sm:p-3">
                      <p className="font-bold text-gray-900 text-xs sm:text-sm">{s.nama}</p>
                      <p className="text-[10px] text-gray-500 font-mono">
                        NIS {s.nis} • <span className="font-semibold text-blue-600">{s.kelas}</span>
                      </p>
                    </td>

                    {/* Column Checkbox Status Bayar */}
                    <td className="p-2.5 sm:p-3 text-center">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!pay.sudahBayar}
                          onChange={(e) => handleToggleBayar(s.nis, e.target.checked)}
                          className="h-4 w-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                        />
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded transition ${
                            pay.sudahBayar
                              ? "bg-emerald-600 text-white shadow-2xs"
                              : "bg-amber-100 text-amber-900 border border-amber-300"
                          }`}
                        >
                          {pay.sudahBayar ? "✓ LUNAS" : "BELUM BAYAR"}
                        </span>
                      </label>
                    </td>

                    {/* Column Checkbox Ambil LKS */}
                    <td className="p-2.5 sm:p-3 text-center">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!pay.sudahAmbil}
                          onChange={(e) => handleToggleAmbil(s.nis, e.target.checked)}
                          className="h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                        />
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded transition ${
                            pay.sudahAmbil
                              ? "bg-blue-100 text-blue-800 border border-blue-300"
                              : "bg-gray-100 text-gray-400"
                          }`}
                        >
                          {pay.sudahAmbil ? "Sudah Ambil" : "Belum"}
                        </span>
                      </label>
                    </td>

                    {/* Column Jumlah LKS */}
                    <td className="p-2.5 sm:p-3 text-center">
                      <div className="inline-flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleStepJumlahLKS(s.nis, -1)}
                          className="w-6 h-6 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs flex items-center justify-center transition cursor-pointer"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          value={pay.jumlahLKS}
                          onChange={(e) =>
                            handleInputChange(s.nis, "jumlahLKS", parseInt(e.target.value) || 0)
                          }
                          className="w-14 text-center font-bold border border-gray-300 rounded-lg py-1 px-1 focus:ring-2 focus:ring-blue-500 outline-none bg-gray-50 focus:bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleStepJumlahLKS(s.nis, 1)}
                          className="w-6 h-6 rounded bg-blue-100 hover:bg-blue-200 text-blue-800 font-black text-xs flex items-center justify-center transition cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </td>

                    {/* Column HARGA SATUAN */}
                    <td className="p-2.5 sm:p-3 text-right">
                      <div className="relative inline-block w-full max-w-[130px]">
                        <span className="absolute left-2.5 top-1.5 text-gray-400 text-[10px] font-bold">Rp</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          step="1000"
                          value={hargaSatuan}
                          onChange={(e) =>
                            handleInputChange(s.nis, "hargaSatuan", parseInt(e.target.value) || 0)
                          }
                          className="w-full text-right font-bold border border-gray-300 rounded-lg py-1 pl-7 pr-2 text-xs focus:ring-2 focus:ring-blue-500 outline-none bg-gray-50 focus:bg-white text-emerald-700"
                        />
                      </div>
                    </td>

                    {/* Column Total Nominal (Only active if paid!) */}
                    <td className={`p-2.5 sm:p-3 text-right ${pay.sudahBayar ? "bg-emerald-50/40" : "bg-gray-50/80"}`}>
                      {pay.sudahBayar ? (
                        <span className="font-black text-xs sm:text-sm text-emerald-900">
                          Rp {totalNominal.toLocaleString("id-ID")}
                        </span>
                      ) : (
                        <div>
                          <span className="text-gray-400 font-medium line-through text-xs">
                            Rp {totalNominal.toLocaleString("id-ID")}
                          </span>
                          <span className="block text-[10px] text-amber-700 font-bold">
                            Rp 0 (Belum Bayar)
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {filteredStudents.length > 0 && (
            <tfoot>
              <tr className="bg-gray-100 font-bold text-xs text-gray-800 border-t-2 border-gray-300">
                <td colSpan={2} className="p-3 text-right font-black uppercase text-gray-700">
                  Total Terkonfirmasi Lunas:
                </td>
                <td className="p-3 text-center font-black text-emerald-700">
                  {totalLunas}/{filteredStudents.length} Lunas
                </td>
                <td className="p-3 text-center font-black text-blue-700">
                  {totalAmbil}/{filteredStudents.length} Ambil
                </td>
                <td className="p-3 text-center font-black text-indigo-700">
                  {totalLKS} Buku
                </td>
                <td className="p-3 text-right font-black text-gray-500 text-[11px] italic">
                  (Jumlah LKS × Harga)
                </td>
                <td className="p-3 text-right font-black text-emerald-900 text-sm bg-emerald-100/70">
                  Rp {grandTotal.toLocaleString("id-ID")}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
