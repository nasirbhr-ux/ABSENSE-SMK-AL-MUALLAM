import React, { useState, useEffect } from "react";
import { Siswa, AppBranding, Pengguna } from "../types";
import { syncToFirestore, subscribeToDataset } from "../services/firebaseSync";
import {
  FileText,
  Printer,
  Receipt,
  Search,
  Plus,
  Trash2,
  DollarSign,
  Clock,
  CheckCircle2,
  AlertCircle,
  User,
  History,
  X,
  Filter,
  Download,
  Calendar,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface SuratIzinRecord {
  id: string;
  noStruk: string;
  noSuratResmi?: string; // Format: 001/SKIS/SMK-AM/VII/2026
  nis: string;
  nomorAbsen?: string;
  nama: string;
  kelas: string;
  jenisIzin: string;
  alasan: string;
  biaya: number;
  tanggal: string; // YYYY-MM-DD
  waktu: string; // HH:mm:ss
  tanggalMulai?: string; // YYYY-MM-DD
  tanggalSelesai?: string; // YYYY-MM-DD
  kotaSurat?: string; // e.g., "Sampang"
  tanggalSurat?: string; // YYYY-MM-DD
  kepalaSekolah?: string; // e.g., "HALILI MAULANA, M.Pd"
  petugas: string;
  catatan?: string;
}

interface SuratIzinManagerProps {
  students: Siswa[];
  branding?: AppBranding;
  adminUser?: Pengguna | null;
}

const ROMAN_MONTHS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
];

export default function SuratIzinManager({
  students,
  branding,
  adminUser,
}: SuratIzinManagerProps) {
  // Input Form States
  const [inputNis, setInputNis] = useState<string>("");
  const [selectedStudent, setSelectedStudent] = useState<Siswa | null>(null);
  const [nomorAbsen, setNomorAbsen] = useState<string>("");
  const [jenisIzin, setJenisIzin] = useState<string>("Izin Tidak Masuk / Sakit");
  const [alasan, setAlasan] = useState<string>("");
  const [biaya, setBiaya] = useState<number>(2000); // Default Rp 2.000
  const [petugas, setPetugas] = useState<string>(
    adminUser?.nama || "Guru Piket"
  );
  const [catatan, setCatatan] = useState<string>(
    "Harap tunjukkan surat ini ke Satpam saat keluar gerbang sekolah."
  );

  // States for Official Letter (Printer Biasa / A4/A5)
  const [noUrut, setNoUrut] = useState<string>("001");
  const [bulanRomawi, setBulanRomawi] = useState<string>(() => {
    return ROMAN_MONTHS[new Date().getMonth()] || "VII";
  });
  const [tahunSurat, setTahunSurat] = useState<string>("2026");
  const [tanggalMulai, setTanggalMulai] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [tanggalSelesai, setTanggalSelesai] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [kotaSurat, setKotaSurat] = useState<string>("Sampang");
  const [tanggalSurat, setTanggalSurat] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [kepalaSekolah, setKepalaSekolah] = useState<string>(
    "HALILI MAULANA, M.Pd"
  );

  // Search & Filter States
  const [studentSearchQuery, setStudentSearchQuery] = useState<string>("");
  const [showStudentDropdown, setShowStudentDropdown] =
    useState<boolean>(false);
  const [historySearch, setHistorySearch] = useState<string>("");

  // History & Modal States
  const [history, setHistory] = useState<SuratIzinRecord[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<SuratIzinRecord | null>(
    null
  );
  const [showReceiptModal, setShowReceiptModal] = useState<boolean>(false);
  const [receiptPaperType, setReceiptPaperType] = useState<
    "thermal" | "standard"
  >("standard");
  const [standardPaperFormat, setStandardPaperFormat] = useState<
    "10x15" | "20x12_miring" | "20x10_miring"
  >("10x15");

  // Load history from localStorage & subscribe to Firestore
  useEffect(() => {
    try {
      const saved = localStorage.getItem("absen_surat_izin_history");
      if (saved) {
        const parsed: SuratIzinRecord[] = JSON.parse(saved);
        setHistory(parsed);
        const nextSeq = String(parsed.length + 1).padStart(3, "0");
        setNoUrut(nextSeq);
      }
    } catch (e) {
      console.error("Gagal membaca riwayat surat izin dari localStorage", e);
    }

    const unsub = subscribeToDataset("absen_surat_izin_history", (data) => {
      if (Array.isArray(data)) {
        setHistory(data);
        const nextSeq = String(data.length + 1).padStart(3, "0");
        setNoUrut(nextSeq);
      }
    });

    return () => unsub();
  }, []);

  // Sync petugas name if adminUser changes
  useEffect(() => {
    if (adminUser?.nama) {
      setPetugas(adminUser.nama);
    }
  }, [adminUser]);

  // Save history to localStorage and Firestore
  const saveHistoryToStorage = (updatedHistory: SuratIzinRecord[]) => {
    setHistory(updatedHistory);
    try {
      syncToFirestore("absen_surat_izin_history", updatedHistory);
    } catch (e) {
      console.error("Gagal menyimpan riwayat surat izin", e);
    }
  };

  // Compute student's Nomor Absen based on class roster position
  const getStudentNomorAbsen = (student: Siswa): string => {
    const classStudents = students.filter((s) => s.kelas === student.kelas);
    const idx = classStudents.findIndex((s) => s.nis === student.nis);
    return idx >= 0 ? String(idx + 1).padStart(2, "0") : student.nis;
  };

  // Auto-find student when typing NIS directly
  const handleNisChange = (val: string) => {
    setInputNis(val);
    const matched = students.find(
      (s) => s.nis.toLowerCase() === val.trim().toLowerCase()
    );
    if (matched) {
      setSelectedStudent(matched);
      setNomorAbsen(getStudentNomorAbsen(matched));
      setShowStudentDropdown(false);
    } else {
      setSelectedStudent(null);
      setNomorAbsen("");
    }
  };

  // Select student from search dropdown
  const handleSelectStudent = (student: Siswa) => {
    setSelectedStudent(student);
    setInputNis(student.nis);
    setNomorAbsen(getStudentNomorAbsen(student));
    setStudentSearchQuery("");
    setShowStudentDropdown(false);
  };

  // Generate unique transaction / receipt number
  const generateNoStruk = () => {
    const now = new Date();
    const dateStr =
      now.getFullYear().toString() +
      String(now.getMonth() + 1).padStart(2, "0") +
      String(now.getDate()).padStart(2, "0");
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return `IZIN-${dateStr}-${randomNum}`;
  };

  // Format date string YYYY-MM-DD into Indonesian date format (e.g., 25 Juli 2026)
  const formatIndoDate = (dateStr?: string) => {
    if (!dateStr) return "....................";
    try {
      const parts = dateStr.split("-");
      if (parts.length === 3) {
        const year = parts[0];
        const monthIdx = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const months = [
          "Januari",
          "Februari",
          "Maret",
          "April",
          "Mei",
          "Juni",
          "Juli",
          "Agustus",
          "September",
          "Oktober",
          "November",
          "Desember",
        ];
        if (monthIdx >= 0 && monthIdx < 12) {
          return `${day} ${months[monthIdx]} ${year}`;
        }
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  // Full Official No Surat String
  const getFullNoSuratResmi = () => {
    return `${noUrut.trim() || "001"}/SKIS/SMK-AM/${
      bulanRomawi.trim() || "VII"
    }/${tahunSurat.trim() || "2026"}`;
  };

  // Create new Surat Izin record
  const handleCreateSuratIzin = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedStudent) {
      alert("Silakan masukkan NIS atau pilih siswa terlebih dahulu!");
      return;
    }

    if (!alasan.trim()) {
      alert("Silakan isi alasan surat izin!");
      return;
    }

    const now = new Date();
    const dateFormatted = now.toISOString().split("T")[0];
    const timeFormatted = now.toTimeString().split(" ")[0];

    const resolvedNomorAbsen =
      nomorAbsen.trim() || getStudentNomorAbsen(selectedStudent);

    const newRecord: SuratIzinRecord = {
      id: "SIZ-" + Date.now(),
      noStruk: generateNoStruk(),
      noSuratResmi: getFullNoSuratResmi(),
      nis: selectedStudent.nis,
      nomorAbsen: resolvedNomorAbsen,
      nama: selectedStudent.nama,
      kelas: selectedStudent.kelas,
      jenisIzin,
      alasan: alasan.trim(),
      biaya: isNaN(biaya) ? 0 : biaya,
      tanggal: dateFormatted,
      waktu: timeFormatted,
      tanggalMulai,
      tanggalSelesai,
      kotaSurat,
      tanggalSurat,
      kepalaSekolah,
      petugas: petugas.trim() || "Guru Piket",
      catatan: catatan.trim(),
    };

    const updatedHistory = [newRecord, ...history];
    saveHistoryToStorage(updatedHistory);

    // Auto set next sequence number
    const nextSeq = String(updatedHistory.length + 1).padStart(3, "0");
    setNoUrut(nextSeq);

    // Show modal immediately
    setActiveReceipt(newRecord);
    setShowReceiptModal(true);

    // Automatically trigger direct print dialog to system default printer
    setTimeout(() => {
      handlePrintWindow();
    }, 350);

    // Reset form fields
    setInputNis("");
    setSelectedStudent(null);
    setNomorAbsen("");
    setAlasan("");
  };

  // Delete history item
  const handleDeleteRecord = (id: string) => {
    if (confirm("Apakah Anda yakin ingin menghapus data surat izin ini?")) {
      const updated = history.filter((item) => item.id !== id);
      saveHistoryToStorage(updated);
    }
  };

  // Clear all history
  const handleClearHistory = () => {
    if (
      confirm(
        "Apakah Anda yakin ingin MENGHAPUS SELURUH riwayat pembelian/penerbitan surat izin?"
      )
    ) {
      saveHistoryToStorage([]);
      setNoUrut("001");
    }
  };

  // Open receipt reprint modal
  const handleReprintReceipt = (record: SuratIzinRecord) => {
    setActiveReceipt(record);
    setShowReceiptModal(true);
  };

  // Trigger browser print dialog cleanly via isolated hidden iframe
  const handlePrintWindow = () => {
    const printableArea = document.getElementById("surat-izin-printable-area");
    if (!printableArea) {
      window.print();
      return;
    }

    try {
      let printFrame = document.getElementById("surat-izin-print-iframe") as HTMLIFrameElement;
      if (printFrame) {
        printFrame.remove();
      }

      printFrame = document.createElement("iframe");
      printFrame.id = "surat-izin-print-iframe";
      printFrame.style.position = "fixed";
      printFrame.style.right = "0";
      printFrame.style.bottom = "0";
      printFrame.style.width = "0px";
      printFrame.style.height = "0px";
      printFrame.style.border = "0px";
      document.body.appendChild(printFrame);

      const frameDoc = printFrame.contentWindow?.document || printFrame.contentDocument;
      if (frameDoc) {
        let pageSizeCss = "100mm 150mm portrait";
        if (receiptPaperType === "thermal") {
          pageSizeCss = "58mm auto portrait";
        } else if (standardPaperFormat === "20x12_miring") {
          pageSizeCss = "200mm 120mm landscape";
        } else if (standardPaperFormat === "20x10_miring") {
          pageSizeCss = "200mm 100mm landscape";
        }

        frameDoc.open();
        frameDoc.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>Surat Keterangan Izin Sekolah - ${activeReceipt?.nama || ""}</title>
              <style>
                @media print {
                  @page {
                    size: ${pageSizeCss};
                    margin: ${receiptPaperType === "thermal" ? "2mm" : "0mm"};
                  }
                  body {
                    margin: 0;
                    padding: 0;
                    background: #ffffff !important;
                    color: #000000 !important;
                    font-family: ${receiptPaperType === "thermal" ? "monospace" : "'Calibri', 'Segoe UI', Arial, sans-serif"};
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                  }
                }
                body {
                  margin: 0;
                  padding: 0;
                  background: #ffffff;
                  color: #000000;
                  font-family: ${receiptPaperType === "thermal" ? "monospace" : "'Calibri', 'Segoe UI', Arial, sans-serif"};
                }
                * {
                  box-sizing: border-box;
                }
              </style>
              <script src="https://cdn.tailwindcss.com"></script>
            </head>
            <body>
              <div style="width: ${
                receiptPaperType === "thermal"
                  ? "280px"
                  : standardPaperFormat === "20x12_miring" || standardPaperFormat === "20x10_miring"
                  ? "200mm"
                  : "100mm"
              }; max-width: 100%; min-height: ${
                receiptPaperType === "thermal"
                  ? "auto"
                  : standardPaperFormat === "20x12_miring"
                  ? "120mm"
                  : standardPaperFormat === "20x10_miring"
                  ? "100mm"
                  : "150mm"
              }; margin: 0 auto; padding: ${
                receiptPaperType === "thermal"
                  ? "4px"
                  : standardPaperFormat === "20x12_miring" || standardPaperFormat === "20x10_miring"
                  ? "10mm"
                  : "12px"
              }; background: #fff; color: #000; box-sizing: border-box;">
                ${printableArea.innerHTML}
              </div>
              <script>
                window.onload = function() {
                  setTimeout(function() {
                    window.focus();
                    window.print();
                  }, 300);
                };
              </script>
            </body>
          </html>
        `);
        frameDoc.close();
        return;
      }
    } catch (err) {
      console.warn("Iframe print fallback triggered:", err);
    }

    // Fallback to main window print if iframe blocked
    window.print();
  };

  // Helper to resolve Nomor Absen for any record
  const resolveRecordNomorAbsen = (record: SuratIzinRecord): string => {
    if (record.nomorAbsen && record.nomorAbsen.trim() !== "") {
      return record.nomorAbsen;
    }
    const found = students.find((s) => s.nis === record.nis);
    if (found) {
      return getStudentNomorAbsen(found);
    }
    return record.nis;
  };

  // Download Surat Izin / Struk directly as PDF (Size 10 cm x 15 cm = 100mm x 150mm)
  const handleDownloadSingleSuratPDF = (
    record: SuratIzinRecord,
    paperType: "standard" | "thermal"
  ) => {
    if (paperType === "standard") {
      const isLandscape = standardPaperFormat === "20x12_miring" || standardPaperFormat === "20x10_miring";
      const formatHeight = standardPaperFormat === "20x10_miring" ? 100 : standardPaperFormat === "20x12_miring" ? 120 : 150;
      const doc = new jsPDF({
        orientation: isLandscape ? "landscape" : "portrait",
        unit: "mm",
        format: isLandscape ? [formatHeight, 200] : [100, 150],
      });

      const leftX = isLandscape ? 10 : 6;
      const rightX = isLandscape ? 190 : 94;
      const maxW = rightX - leftX;
      const logoSize = isLandscape ? 18 : 14;
      const logoX = leftX + 1;
      const logoY = 6;
      const kopTextCenterX = leftX + logoSize + 3 + (maxW - logoSize - 3) / 2;
      const kopMaxW = maxW - logoSize - 4;
      const bodyCenterX = isLandscape ? 100 : 50;

      // Draw SMK AL MUALLAM Yellow/Red Shield Emblem
      if (branding?.logoUrl && branding.logoUrl.startsWith("data:image")) {
        try {
          doc.addImage(branding.logoUrl, "PNG", logoX, logoY, logoSize, logoSize);
        } catch {
          // fallback vector below
        }
      } else {
        const cx = logoX + logoSize / 2;
        const cy = logoY + logoSize / 2;
        const r = logoSize / 2 - 0.5;
        doc.setFillColor(250, 204, 21); // Yellow #facc15
        doc.setDrawColor(220, 38, 38); // Red #dc2626
        doc.setLineWidth(0.7);
        doc.circle(cx, cy, r, "FD");
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.25);
        doc.circle(cx, cy, r - 0.8, "S");
        // Blue center pillar / book emblem
        doc.setFillColor(30, 64, 175);
        doc.rect(cx - 1.2, cy - 2.5, 2.4, 5, "F");
        doc.setFillColor(220, 38, 38);
        doc.circle(cx, cy - 3.2, 1.0, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(3.2);
        doc.setTextColor(0, 0, 0);
        doc.text("SMK", cx, cy - 4.3, { align: "center" });
        doc.text("AL MUALLAM", cx, cy + 4.8, { align: "center" });
      }

      // Kop Sekolah Exact Text Matching Image
      doc.setFont("helvetica", "bold");
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(isLandscape ? 8.5 : 6.4);
      doc.text('YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH "AL-MUALLAM"', kopTextCenterX, 8.5, {
        align: "center",
        maxWidth: kopMaxW,
      });

      doc.setFontSize(isLandscape ? 14 : 11);
      doc.text("SMK AL MUALLAM", kopTextCenterX, 12.8, {
        align: "center",
        maxWidth: kopMaxW,
      });

      doc.setFontSize(isLandscape ? 8.5 : 6.8);
      doc.text("TERAKREDITASI", kopTextCenterX, 15.8, {
        align: "center",
        maxWidth: kopMaxW,
      });

      doc.setTextColor(30, 58, 138); // Navy Blue
      doc.setFontSize(isLandscape ? 7 : 5.3);
      doc.text("NPSN : 20579486          NSS : 322052713025", kopTextCenterX, 18.5, {
        align: "center",
        maxWidth: kopMaxW,
      });

      doc.setTextColor(0, 0, 0);
      doc.setFontSize(isLandscape ? 6.5 : 4.8);
      doc.text("Dusun Tlambah, Kec. Karangpenang, Kab. Sampang", kopTextCenterX, 20.8, {
        align: "center",
        maxWidth: kopMaxW,
      });

      doc.setFontSize(isLandscape ? 5.8 : 4.1);
      doc.text(
        "Telp. 087850405647 E-mail : skm.almuallam199@gmail.com, info@smkalmuallam.sch.id, Website: www.smkalmuallam.sch.id",
        kopTextCenterX,
        22.9,
        { align: "center", maxWidth: kopMaxW }
      );

      // Single crisp line under Kop
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.5);
      doc.line(leftX, 24.5, rightX, 24.5);

      // Title (NO underline, matches image)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(isLandscape ? 11.5 : 10);
      doc.setTextColor(0, 0, 0);
      doc.text("SURAT KETERANGAN IZIN SEKOLAH", bodyCenterX, 31, { align: "center" });

      // No Surat (normal weight, matches image)
      doc.setFont("helvetica", "normal");
      doc.setFontSize(isLandscape ? 10 : 9);
      const noSuratText = `No: ${record.noSuratResmi || record.noStruk}`;
      doc.text(noSuratText, bodyCenterX, 36, { align: "center" });

      // Paragraph 1
      let startY = 42.5;
      doc.setFontSize(isLandscape ? 10 : 8.8);
      doc.text(
        "Yang bertanda tangan di bawah ini, Kepala Sekolah SMK AL-MUALLAM, menerangkan bahwa:",
        leftX,
        startY,
        { maxWidth: maxW, lineHeightFactor: 1.35 }
      );

      // Student Details (Nama, kelas, Nomor Absen)
      const detailCol1X = leftX + (isLandscape ? 18 : 10);
      const detailCol2X = leftX + (isLandscape ? 48 : 34);
      const absenStr = resolveRecordNomorAbsen(record);

      startY += isLandscape ? 9 : 11;
      doc.text("Nama", detailCol1X, startY);
      doc.text(`: ${record.nama}`, detailCol2X, startY);

      startY += 5.5;
      doc.text("kelas", detailCol1X, startY);
      doc.text(`: ${record.kelas}`, detailCol2X, startY);

      startY += 5.5;
      doc.text("Nomor Absen", detailCol1X, startY);
      doc.text(`: ${absenStr}`, detailCol2X, startY);

      // Permission Paragraph
      startY += isLandscape ? 8 : 9.5;
      const tglMulaiStr = formatIndoDate(record.tanggalMulai || record.tanggal);
      const tglSelesaiStr = formatIndoDate(record.tanggalSelesai || record.tanggal);

      const bodyText = `Anak tersebut telah mendapat izin untuk tidak mengikuti pelajaran sejak tanggal ${tglMulaiStr} S/d ${tglSelesaiStr}`;
      doc.text(bodyText, leftX, startY, {
        maxWidth: maxW,
        lineHeightFactor: 1.45,
      });

      startY += isLandscape ? 10 : 12.5;
      doc.text(`Dengan Alasan ${record.alasan}`, leftX, startY, {
        maxWidth: maxW,
        lineHeightFactor: 1.4,
      });

      // Closing text
      startY += isLandscape ? 9 : 11;
      doc.text(
        "Demikian surat izin ini diberikan untuk menjadi maklum",
        leftX,
        startY
      );

      // Signature Block (Left-aligned within right half, matching image)
      startY += isLandscape ? 8 : 13;
      const sigX = isLandscape ? 132 : 52;
      const kotaStr = record.kotaSurat || kotaSurat || "Sampang";
      const tglSuratStr = formatIndoDate(record.tanggalSurat || record.tanggal);
      const kepsekStr = record.kepalaSekolah || kepalaSekolah || "HALILI MAULANA, M.Pd";

      doc.text(`${kotaStr}, ${tglSuratStr}`, sigX, startY);
      startY += 4.5;
      doc.text("Kepala Sekolah", sigX, startY);

      startY += isLandscape ? 16 : 20;
      doc.setFont("helvetica", "bold");
      doc.text(kepsekStr, sigX, startY);

      doc.save(
        `Surat_Izin_${record.nama.replace(/\s+/g, "_")}_${record.nis}.pdf`
      );
    } else {
      // Thermal receipt PDF
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [80, 150],
      });

      const schoolName = branding?.schoolName
        ? branding.schoolName.toUpperCase()
        : "SMK AL-MU'ALLAM";
      doc.setFont("courier", "bold");
      doc.setFontSize(10);
      doc.text(schoolName, 40, 10, { align: "center", maxWidth: 72 });

      doc.setFontSize(8);
      doc.setFont("courier", "normal");
      doc.text(branding?.kopAlamat || "Jl. Raya Bekasi No. 123", 40, 15, {
        align: "center",
        maxWidth: 72,
      });

      doc.text("------------------------------------------", 40, 20, {
        align: "center",
      });
      doc.setFont("courier", "bold");
      doc.text("*** SURAT IZIN SISWA ***", 40, 24, { align: "center" });
      doc.setFontSize(7);
      doc.text(record.noSuratResmi || record.noStruk, 40, 28, {
        align: "center",
      });

      doc.text("------------------------------------------", 40, 32, {
        align: "center",
      });

      let y = 37;
      doc.setFont("courier", "normal");
      doc.text(`TGL/WAKTU: ${record.tanggal} ${record.waktu}`, 5, y);
      y += 5;
      doc.text(`NIS      : ${record.nis}`, 5, y);
      y += 5;
      doc.text(`NAMA     : ${record.nama}`, 5, y);
      y += 5;
      doc.text(`KELAS    : ${record.kelas}`, 5, y);
      y += 5;

      doc.text("------------------------------------------", 40, y);
      y += 4;
      doc.text(`JENIS    : ${record.jenisIzin}`, 5, y);
      y += 5;
      doc.text(
        `MASA IZIN: ${formatIndoDate(record.tanggalMulai)} s/d ${formatIndoDate(
          record.tanggalSelesai
        )}`,
        5,
        y,
        { maxWidth: 70 }
      );
      y += 8;
      doc.text(`ALASAN   : ${record.alasan}`, 5, y, { maxWidth: 70 });
      y += 8;

      doc.text("------------------------------------------", 40, y);
      y += 4;
      doc.setFont("courier", "bold");
      doc.text(`BIAYA    : Rp ${record.biaya.toLocaleString("id-ID")}`, 5, y);
      y += 5;
      doc.setFont("courier", "normal");
      doc.text(`PETUGAS  : ${record.petugas}`, 5, y);
      y += 8;

      doc.text("------------------------------------------", 40, y);
      y += 4;
      doc.setFontSize(7);
      doc.text(`"${record.catatan || ""}"`, 40, y, {
        align: "center",
        maxWidth: 70,
      });
      y += 8;
      doc.text("TERIMA KASIH - RESMI & VALID", 40, y, { align: "center" });

      doc.save(`Struk_Izin_${record.nama.replace(/\s+/g, "_")}.pdf`);
    }
  };

  // Filtered student list for quick search
  const filteredSearchStudents = students.filter((s) => {
    const q = studentSearchQuery.toLowerCase();
    return (
      s.nama.toLowerCase().includes(q) ||
      s.nis.toLowerCase().includes(q) ||
      s.kelas.toLowerCase().includes(q)
    );
  });

  // Filtered history list
  const filteredHistory = history.filter((item) => {
    const q = historySearch.toLowerCase();
    return (
      item.nama.toLowerCase().includes(q) ||
      item.nis.toLowerCase().includes(q) ||
      item.noStruk.toLowerCase().includes(q) ||
      (item.noSuratResmi && item.noSuratResmi.toLowerCase().includes(q)) ||
      item.kelas.toLowerCase().includes(q) ||
      item.alasan.toLowerCase().includes(q)
    );
  });

  // Calculate stats
  const totalSurat = history.length;
  const totalPendapatan = history.reduce((acc, h) => acc + (h.biaya || 0), 0);
  const todayStr = new Date().toISOString().split("T")[0];
  const totalHariIni = history.filter((h) => h.tanggal === todayStr).length;

  // Export history to PDF
  const handleDownloadPDFHistory = () => {
    if (history.length === 0) {
      alert("Belum ada riwayat surat izin untuk diunduh.");
      return;
    }

    const doc = new jsPDF("portrait", "mm", "a4");
    let startY = 15;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(30, 58, 138);
    doc.text(
      branding?.schoolName
        ? branding.schoolName.toUpperCase()
        : "SMK AL-MU'ALLAM BEKASI",
      105,
      startY,
      { align: "center" }
    );

    startY += 6;
    doc.setFontSize(11);
    doc.setTextColor(17, 24, 39);
    doc.text(
      "LAPORAN JEJAK PEMBELIAN / PENERBITAN SURAT IZIN SISWA",
      105,
      startY,
      {
        align: "center",
      }
    );

    startY += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(75, 85, 99);
    doc.text(
      `Total Surat: ${totalSurat}   |   Total Biaya: Rp ${totalPendapatan.toLocaleString(
        "id-ID"
      )}   |   Tanggal Cetak: ${new Date().toLocaleDateString("id-ID")}`,
      105,
      startY,
      { align: "center" }
    );

    startY += 4;
    doc.setDrawColor(209, 213, 219);
    doc.line(14, startY, 196, startY);

    const tableData = filteredHistory.map((item, index) => [
      index + 1,
      item.noSuratResmi || item.noStruk,
      `${item.tanggal} ${item.waktu}`,
      item.nis,
      item.nama,
      item.kelas,
      `${item.jenisIzin} - ${item.alasan}`,
      `Rp ${item.biaya.toLocaleString("id-ID")}`,
      item.petugas,
    ]);

    autoTable(doc, {
      startY: startY + 5,
      head: [
        [
          "No",
          "No Surat / Struk",
          "Tanggal/Waktu",
          "NIS",
          "Nama Siswa",
          "Kelas",
          "Jenis & Alasan",
          "Biaya",
          "Petugas",
        ],
      ],
      body: tableData,
      theme: "grid",
      headStyles: {
        fillColor: [30, 64, 175],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },
      styles: {
        fontSize: 8,
        cellPadding: 2,
        valign: "middle",
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 8 },
        1: { halign: "center", cellWidth: 32 },
        2: { halign: "center", cellWidth: 24 },
        3: { halign: "center", cellWidth: 16 },
        4: { cellWidth: 30 },
        5: { halign: "center", cellWidth: 14 },
        6: { cellWidth: 38 },
        7: { halign: "right", cellWidth: 18 },
        8: { cellWidth: 18 },
      },
    });

    doc.save(`Laporan_Riwayat_Surat_Izin_${todayStr}.pdf`);
  };

  return (
    <div className="space-y-6">
      {/* Printable Area CSS Override */}
      <style>{`
        @media print {
          @page {
            size: ${
              receiptPaperType === "thermal"
                ? "58mm auto portrait"
                : standardPaperFormat === "20x12_miring"
                ? "200mm 120mm landscape"
                : standardPaperFormat === "20x10_miring"
                ? "200mm 100mm landscape"
                : "100mm 150mm portrait"
            };
            margin: 0;
          }
          body {
            background: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body * {
            visibility: hidden;
          }
          #surat-izin-printable-area, #surat-izin-printable-area * {
            visibility: visible;
          }
          #surat-izin-printable-area {
            position: absolute;
            left: 0;
            top: 0;
            width: ${
              receiptPaperType === "thermal"
                ? "280px"
                : standardPaperFormat === "20x12_miring" || standardPaperFormat === "20x10_miring"
                ? "200mm"
                : "10cm"
            } !important;
            min-height: ${
              receiptPaperType === "thermal"
                ? "auto"
                : standardPaperFormat === "20x12_miring"
                ? "120mm"
                : standardPaperFormat === "20x10_miring"
                ? "100mm"
                : "15cm"
            } !important;
            margin: 0 auto !important;
            padding: ${
              receiptPaperType === "thermal"
                ? "4px"
                : standardPaperFormat === "20x12_miring" || standardPaperFormat === "20x10_miring"
                ? "10mm"
                : "12px"
            } !important;
            background: white !important;
            color: black !important;
            z-index: 999999;
            box-sizing: border-box;
          }
          .no-print-controls {
            display: none !important;
          }
        }
      `}</style>

      {/* Header Banner */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl shadow-xs border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <div className="p-3 bg-gradient-to-tr from-blue-600 to-indigo-600 text-white rounded-2xl shadow-md shrink-0">
            <Receipt className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-display font-bold text-gray-900 text-base sm:text-lg flex items-center gap-2">
              🎫 Penerbitan Surat Keterangan Izin Sekolah (Printer Biasa & Struk POS)
            </h3>
            <p className="text-xs text-gray-500 font-light mt-0.5">
              Cukup masukan No NIS, data siswa otomatis terpanggil. Cetak format resmi surat sekolah (A4/A5) atau Struk Thermal POS.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleDownloadPDFHistory}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="h-4 w-4 text-slate-300" />
            <span>Download Laporan PDF</span>
          </button>
        </div>
      </div>

      {/* Stats Summary Widget */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50/50 p-3.5 rounded-2xl border border-blue-100">
          <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Surat Izin Hari Ini</p>
          <p className="text-lg sm:text-xl font-black text-blue-900 mt-0.5">{totalHariIni} Lembar</p>
        </div>
        <div className="bg-gradient-to-br from-emerald-50 to-teal-50/50 p-3.5 rounded-2xl border border-emerald-100">
          <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Total Pembelian/Penerbitan</p>
          <p className="text-lg sm:text-xl font-black text-emerald-900 mt-0.5">{totalSurat} Transaksi</p>
        </div>
        <div className="bg-gradient-to-br from-amber-50 to-orange-50/50 p-3.5 rounded-2xl border border-amber-100 col-span-2 sm:col-span-1">
          <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Total Saldo/Nominal Surat</p>
          <p className="text-lg sm:text-xl font-black text-amber-900 mt-0.5">
            Rp {totalPendapatan.toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      {/* Form Input Surat Izin & Student Lookup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Form Create Ticket */}
        <div className="lg:col-span-7 bg-white p-4 sm:p-6 rounded-2xl border border-gray-200 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <h4 className="font-bold text-gray-800 text-sm flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-600" />
              <span>Input Data Surat Izin Sekolah Baru</span>
            </h4>
            <span className="text-[11px] font-mono text-gray-400 bg-gray-50 px-2 py-1 rounded-lg border border-gray-150">
              Auto-Lookup NIS
            </span>
          </div>

          <form onSubmit={handleCreateSuratIzin} className="space-y-4">
            {/* Format Nomor Surat Resmi (Printer Biasa) */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <label className="block text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Format Nomor Surat Resmi (Printer Biasa)</span>
                <span className="text-[11px] font-mono text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 font-bold">
                  No: {getFullNoSuratResmi()}
                </span>
              </label>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-gray-500 font-semibold block mb-0.5">
                    No Urut
                  </span>
                  <input
                    type="text"
                    value={noUrut}
                    onChange={(e) => setNoUrut(e.target.value)}
                    placeholder="001"
                    className="w-full text-xs font-bold font-mono border border-gray-300 rounded-xl px-2.5 py-1.5 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <span className="text-[10px] text-gray-500 font-semibold block mb-0.5">
                    Bulan (Romawi)
                  </span>
                  <select
                    value={bulanRomawi}
                    onChange={(e) => setBulanRomawi(e.target.value)}
                    className="w-full text-xs font-bold font-mono border border-gray-300 rounded-xl px-2 py-1.5 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    {ROMAN_MONTHS.map((r, idx) => (
                      <option key={r} value={r}>
                        {r} (Bulan {idx + 1})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-gray-500 font-semibold block mb-0.5">
                    Tahun
                  </span>
                  <input
                    type="text"
                    value={tahunSurat}
                    onChange={(e) => setTahunSurat(e.target.value)}
                    placeholder="2026"
                    className="w-full text-xs font-bold font-mono border border-gray-300 rounded-xl px-2.5 py-1.5 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                    required
                  />
                </div>
              </div>
            </div>

            {/* NIS Input & Quick Student Search */}
            <div className="space-y-1.5 relative">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-gray-700">
                  Nomor NIS Siswa <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowStudentDropdown(!showStudentDropdown)}
                  className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Cari Dari Daftar Siswa</span>
                </button>
              </div>

              <div className="relative">
                <input
                  type="text"
                  placeholder="Ketik NIS siswa (contoh: 2024001)..."
                  value={inputNis}
                  onChange={(e) => handleNisChange(e.target.value)}
                  className="w-full text-xs font-mono font-bold border border-gray-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none bg-gray-50/50 focus:bg-white"
                  required
                />
                {selectedStudent && (
                  <span className="absolute right-3 top-2.5 text-xs font-bold text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Terpanggil
                  </span>
                )}
              </div>

              {/* Student Dropdown Quick Finder Modal */}
              {showStudentDropdown && (
                <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-2xl shadow-xl p-3 space-y-2 max-h-60 overflow-y-auto">
                  <div className="sticky top-0 bg-white pb-2">
                    <input
                      type="text"
                      placeholder="Cari nama atau kelas siswa..."
                      value={studentSearchQuery}
                      onChange={(e) => setStudentSearchQuery(e.target.value)}
                      className="w-full text-xs border border-gray-200 rounded-xl px-3 py-1.5 bg-gray-50 outline-none focus:ring-2 focus:ring-blue-400"
                      autoFocus
                    />
                  </div>
                  <div className="divide-y divide-gray-100">
                    {filteredSearchStudents.length === 0 ? (
                      <p className="text-xs text-gray-400 text-center py-3">
                        Tidak ada siswa ditemukan
                      </p>
                    ) : (
                      filteredSearchStudents.map((s) => (
                        <button
                          key={s.nis}
                          type="button"
                          onClick={() => handleSelectStudent(s)}
                          className="w-full text-left py-2 px-2.5 hover:bg-blue-50 rounded-xl transition flex items-center justify-between text-xs cursor-pointer"
                        >
                          <div>
                            <p className="font-bold text-gray-900">{s.nama}</p>
                            <p className="text-[10px] text-gray-400 font-mono">
                              NIS: {s.nis} • Kelas:{" "}
                              <span className="text-blue-600 font-semibold">
                                {s.kelas}
                              </span>
                            </p>
                          </div>
                          <span className="text-[10px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-md">
                            Pilih
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Student Info Confirmation Card */}
            {selectedStudent ? (
              <div className="p-3.5 bg-gradient-to-r from-blue-50/80 to-indigo-50/80 rounded-2xl border border-blue-200/80 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-sm shadow-xs shrink-0">
                    {selectedStudent.nama.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h5 className="font-bold text-gray-900 text-xs sm:text-sm">
                      {selectedStudent.nama}
                    </h5>
                    <p className="text-[11px] text-gray-600 font-mono">
                      NIS:{" "}
                      <span className="font-bold text-blue-700">
                        {selectedStudent.nis}
                      </span>{" "}
                      • Kelas:{" "}
                      <span className="font-bold text-indigo-700">
                        {selectedStudent.kelas}
                      </span>
                    </p>
                    {selectedStudent.namaWali && (
                      <p className="text-[10px] text-gray-400">
                        Wali: {selectedStudent.namaWali} (
                        {selectedStudent.kontakWali || "-"})
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStudent(null);
                    setInputNis("");
                    setNomorAbsen("");
                  }}
                  className="text-xs text-rose-600 hover:text-rose-800 font-bold p-1 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="p-3 bg-amber-50 border border-amber-200/70 rounded-2xl text-xs text-amber-800 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  Ketik nomor NIS siswa di atas, atau klik tombol "Cari Dari
                  Daftar Siswa" untuk auto-fill nama, kelas &amp; nomor absen.
                </span>
              </div>
            )}

            {/* Nomor Absen (Auto-filled, editable) */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Nomor Absen Siswa
              </label>
              <input
                type="text"
                placeholder="Otomatis terisi saat memilih siswa (atau ketik manual, misal: 06)"
                value={nomorAbsen}
                onChange={(e) => setNomorAbsen(e.target.value)}
                className="w-full text-xs font-bold border border-gray-300 rounded-xl px-3 py-2 bg-white text-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            {/* Rentang Tanggal Izin (Mulai s/d Selesai) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-blue-600" />
                  <span>Tanggal Mulai Izin</span>
                </label>
                <input
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => setTanggalMulai(e.target.value)}
                  className="w-full text-xs font-bold border border-gray-300 rounded-xl px-3 py-2 bg-white text-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-blue-600" />
                  <span>Tanggal Selesai (S/d)</span>
                </label>
                <input
                  type="date"
                  value={tanggalSelesai}
                  onChange={(e) => setTanggalSelesai(e.target.value)}
                  className="w-full text-xs font-bold border border-gray-300 rounded-xl px-3 py-2 bg-white text-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                />
              </div>
            </div>

            {/* Jenis Izin & Biaya Surat */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Jenis Surat Izin
                </label>
                <select
                  value={jenisIzin}
                  onChange={(e) => setJenisIzin(e.target.value)}
                  className="w-full text-xs font-bold border border-gray-300 rounded-xl px-3 py-2.5 bg-white text-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="Izin Pulang Cepat">Izin Pulang Cepat</option>
                  <option value="Izin Meninggalkan Sekolah">
                    Izin Meninggalkan Sekolah (Sementara)
                  </option>
                  <option value="Izin Masuk Terlambat">Izin Masuk Terlambat</option>
                  <option value="Izin Tidak Masuk / Sakit">
                    Izin Tidak Masuk / Sakit
                  </option>
                  <option value="Surat Izin Dispensasi Kegiatan">
                    Surat Izin Dispensasi Kegiatan
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Biaya / Nominal Surat (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-gray-400 text-xs font-bold">
                    Rp
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={biaya}
                    onChange={(e) => setBiaya(parseInt(e.target.value) || 0)}
                    className="w-full text-xs font-bold border border-gray-300 rounded-xl pl-9 pr-3 py-2.5 bg-white text-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Alasan Izin (Manual Textarea) */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Alasan Izin (Manual) <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={2}
                placeholder="Contoh: Sakit pusing/demam, ada acara keluarga mendadak, mengambil dokumen ke rumah..."
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                className="w-full text-xs border border-gray-300 rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none bg-white font-medium"
                required
              />
            </div>

            {/* Kota, Tanggal Surat, & Nama Kepala Sekolah */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Kota Surat
                </label>
                <input
                  type="text"
                  value={kotaSurat}
                  onChange={(e) => setKotaSurat(e.target.value)}
                  className="w-full text-xs font-bold border border-gray-300 rounded-xl px-3 py-2 bg-white text-gray-800 outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Sampang"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Tanggal Surat
                </label>
                <input
                  type="date"
                  value={tanggalSurat}
                  onChange={(e) => setTanggalSurat(e.target.value)}
                  className="w-full text-xs font-bold border border-gray-300 rounded-xl px-3 py-2 bg-white text-gray-800 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nama Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={kepalaSekolah}
                  onChange={(e) => setKepalaSekolah(e.target.value)}
                  className="w-full text-xs font-bold border border-gray-300 rounded-xl px-3 py-2 bg-white text-gray-800 outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="HALILI MAULANA, M.Pd"
                />
              </div>
            </div>

            {/* Petugas & Catatan Tambahan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nama Petugas / Guru Piket
                </label>
                <input
                  type="text"
                  value={petugas}
                  onChange={(e) => setPetugas(e.target.value)}
                  className="w-full text-xs font-bold border border-gray-300 rounded-xl px-3 py-2 bg-white text-gray-800 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Catatan Struk
                </label>
                <input
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2 bg-white text-gray-700 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-[0.99] text-white font-bold text-xs sm:text-sm rounded-xl transition duration-150 shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Terbitkan & Cetak Surat Izin Sekolah</span>
            </button>
          </form>
        </div>

        {/* Right Column: Live Pratinjau Surat Resmi Printer Biasa */}
        <div className="lg:col-span-5 bg-slate-900 text-white p-4 sm:p-5 rounded-2xl border border-slate-800 shadow-xl flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-blue-400" />
                <span>Pratinjau Cetak Printer</span>
              </span>
              <span className="text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded font-mono">
                Format Resmi (10 cm x 15 cm)
              </span>
            </div>

            {/* Official Letter Preview Box - Exact Match to Attached Image */}
            <div
              className="bg-white text-black p-4 rounded-xl shadow-inner border border-gray-300 space-y-2.5"
              style={{ fontFamily: "'Calibri', 'Segoe UI', Arial, sans-serif" }}
            >
              {/* Kop Surat Resmi */}
              <div className="flex items-center gap-2 pb-1.5 border-b-[1.5px] border-black">
                {branding?.logoUrl ? (
                  <img
                    src={branding.logoUrl}
                    alt="Logo SMK Al Muallam"
                    className="w-12 h-12 object-contain shrink-0"
                  />
                ) : (
                  <svg
                    viewBox="0 0 100 100"
                    className="w-12 h-12 shrink-0"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M50 4 L92 22 L84 74 C78 88 64 95 50 97 C36 95 22 88 16 74 L8 22 Z"
                      fill="#fde047"
                      stroke="#dc2626"
                      strokeWidth="5"
                    />
                    <path
                      d="M50 8 L88 24 L80 72 C75 84 62 91 50 93 C38 91 25 84 20 72 L12 24 Z"
                      fill="none"
                      stroke="#111827"
                      strokeWidth="1.5"
                    />
                    <rect x="46" y="34" width="8" height="32" rx="1" fill="#1d4ed8" />
                    <path d="M34 52 Q50 44 66 52 L66 64 Q50 56 34 64 Z" fill="#1e3a8a" />
                    <path d="M50 22 L54 32 L46 32 Z" fill="#dc2626" />
                    <circle cx="50" cy="48" r="7" fill="#38bdf8" stroke="#1e3a8a" strokeWidth="1.5" />
                    <text x="50" y="21" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#111827">
                      SMK AL MUALLAM
                    </text>
                    <text x="50" y="79" textAnchor="middle" fontSize="5" fontWeight="700" fill="#111827">
                      Tlambah Karang Penang
                    </text>
                    <text x="50" y="86" textAnchor="middle" fontSize="4.8" fontWeight="700" fill="#111827">
                      Sampang Madura
                    </text>
                  </svg>
                )}

                <div className="flex-1 text-center leading-tight">
                  <p className="font-extrabold text-[8px] tracking-tight uppercase text-black">
                    YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”
                  </p>
                  <p className="font-black text-[13px] tracking-tight uppercase text-black leading-none mt-0.5">
                    SMK AL MUALLAM
                  </p>
                  <p className="font-extrabold text-[8.5px] uppercase text-black mt-0.5">
                    TERAKREDITASI
                  </p>
                  <p className="font-bold text-[6.8px] text-[#1e3a8a] mt-0.5">
                    NPSN : 20579486 &nbsp;&nbsp;&nbsp;&nbsp; NSS : 322052713025
                  </p>
                  <p className="font-bold text-[6px] text-black mt-0.5">
                    Dusun Tlambah, Kec. Karangpenang, Kab. Sampang
                  </p>
                  <p className="font-bold text-[5.1px] text-black leading-tight mt-0.5">
                    Telp. 087850405647 E-mail : skm.almuallam199@gmail.com, info@smkalmuallam.sch.id, Website: www.smkalmuallam.sch.id
                  </p>
                </div>
              </div>

              {/* Title & No Surat */}
              <div className="text-center pt-1 space-y-0.5">
                <p className="font-bold text-[11.5px] uppercase text-black">
                  SURAT KETERANGAN IZIN SEKOLAH
                </p>
                <p className="text-[10.5px] text-black">
                  No: {getFullNoSuratResmi()}
                </p>
              </div>

              {/* Opening Paragraph */}
              <p className="text-[10.5px] leading-snug text-black pt-0.5">
                Yang bertanda tangan di bawah ini, Kepala Sekolah SMK AL-MUALLAM, menerangkan bahwa:
              </p>

              {/* Student Details */}
              <div className="pl-7 space-y-1 text-[10.5px] text-black">
                <div className="grid grid-cols-12">
                  <span className="col-span-4">Nama</span>
                  <span className="col-span-8">
                    : {selectedStudent ? selectedStudent.nama : "....................................."}
                  </span>
                </div>
                <div className="grid grid-cols-12">
                  <span className="col-span-4">kelas</span>
                  <span className="col-span-8">
                    : {selectedStudent ? selectedStudent.kelas : "....................................."}
                  </span>
                </div>
                <div className="grid grid-cols-12">
                  <span className="col-span-4">Nomor Absen</span>
                  <span className="col-span-8">
                    : {selectedStudent ? (nomorAbsen || getStudentNomorAbsen(selectedStudent)) : "....................................."}
                  </span>
                </div>
              </div>

              {/* Body Sentence */}
              <div className="text-[10.5px] leading-relaxed text-black space-y-1 pt-0.5">
                <p>
                  Anak tersebut telah mendapat izin untuk tidak mengikuti pelajaran sejak tanggal{" "}
                  <span>{formatIndoDate(tanggalMulai)}</span>{" "}
                  S/d{" "}
                  <span>{formatIndoDate(tanggalSelesai)}</span>
                </p>
                <p>
                  Dengan Alasan{" "}
                  <span>{alasan || "...................................................................."}</span>
                </p>
              </div>

              {/* Closing Sentence */}
              <p className="text-[10.5px] text-black">
                Demikian surat izin ini diberikan untuk menjadi maklum
              </p>

              {/* Signature Block (Left-aligned on right half, matching image) */}
              <div className="flex justify-end pt-2">
                <div className="w-44 text-left text-[10.5px] text-black">
                  <p>
                    {kotaSurat || "Sampang"}, {formatIndoDate(tanggalSurat)}
                  </p>
                  <p>Kepala Sekolah</p>
                  <div className="h-10"></div>
                  <p className="font-bold uppercase">
                    {kepalaSekolah || "HALILI MAULANA, M.Pd"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[10px] text-slate-400 italic text-center">
            *Dapat dicetak di printer biasa (A4/A5) atau printer thermal POS.
          </p>
        </div>
      </div>

      {/* Jejak Pembelian / History Log Table */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
          <div>
            <h4 className="font-bold text-gray-900 text-sm sm:text-base flex items-center gap-2">
              <History className="h-4 w-4 text-emerald-600" />
              <span>Jejak Pembelian & Penerbitan Surat Izin</span>
            </h4>
            <p className="text-xs text-gray-400 font-light mt-0.5">
              Riwayat log penerbitan surat izin sekolah beserta rincian biaya
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Cari no surat, nama, NIS..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              className="text-xs border border-gray-200 rounded-xl px-3 py-1.5 bg-gray-50 outline-none focus:ring-2 focus:ring-blue-400"
            />
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 transition flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Hapus Riwayat</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto border border-gray-200 rounded-2xl shadow-2xs">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white font-bold text-[11px] uppercase tracking-wider">
                <th className="p-3 text-center w-10">No</th>
                <th className="p-3">No Surat Resmi</th>
                <th className="p-3">Tanggal / Waktu</th>
                <th className="p-3">NIS & Nama Siswa</th>
                <th className="p-3">Kelas</th>
                <th className="p-3">Masa Izin & Alasan</th>
                <th className="p-3 text-right">Biaya</th>
                <th className="p-3">Petugas</th>
                <th className="p-3 text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="text-center py-8 text-gray-400 font-light"
                  >
                    Belum ada riwayat penerbitan surat izin.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item, index) => (
                  <tr key={item.id} className="hover:bg-gray-50 transition">
                    <td className="p-3 text-center font-bold text-gray-500">
                      {index + 1}
                    </td>
                    <td className="p-3 font-mono font-bold text-blue-700 text-xs">
                      {item.noSuratResmi || item.noStruk}
                    </td>
                    <td className="p-3 text-gray-600 font-mono text-[11px]">
                      {item.tanggal}{" "}
                      <span className="text-gray-400">({item.waktu})</span>
                    </td>
                    <td className="p-3">
                      <p className="font-bold text-gray-900">{item.nama}</p>
                      <p className="text-[10px] text-gray-400 font-mono">
                        NIS {item.nis}
                      </p>
                    </td>
                    <td className="p-3 font-semibold text-indigo-700">
                      {item.kelas}
                    </td>
                    <td className="p-3">
                      <p className="text-[11px] font-bold text-blue-900 mb-0.5">
                        {formatIndoDate(item.tanggalMulai || item.tanggal)} s/d{" "}
                        {formatIndoDate(item.tanggalSelesai || item.tanggal)}
                      </p>
                      <p className="text-gray-700 text-xs italic">
                        "{item.alasan}"
                      </p>
                    </td>
                    <td className="p-3 text-right font-black text-emerald-700">
                      Rp {item.biaya.toLocaleString("id-ID")}
                    </td>
                    <td className="p-3 text-gray-600 font-medium text-[11px]">
                      {item.petugas}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleReprintReceipt(item)}
                          className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg text-[11px] border border-blue-200 flex items-center gap-1 transition cursor-pointer"
                          title="Cetak Ulang Surat"
                        >
                          <Printer className="h-3 w-3" />
                          <span>Cetak</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(item.id)}
                          className="p-1 hover:bg-rose-50 text-rose-600 rounded-lg transition cursor-pointer"
                          title="Hapus"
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

      {/* Printable Dialog Modal */}
      {showReceiptModal && activeReceipt && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
          <div
            id="printable-surat-izin-modal"
            className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 space-y-4 border border-gray-200"
          >
            {/* Header Controls (Hidden on Print) */}
            <div className="no-print-controls flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Printer className="h-5 w-5 text-blue-600" />
                <h3 className="font-bold text-gray-900 text-sm">
                  Cetak Surat Keterangan Izin
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReceiptModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Paper Type Toggle Selector (Hidden on Print) */}
            <div className="no-print-controls space-y-2">
              <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setReceiptPaperType("standard")}
                  className={`flex-1 py-2 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    receiptPaperType === "standard"
                      ? "bg-white text-blue-800 shadow-xs border border-gray-200"
                      : "text-gray-600"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 text-blue-600" />
                  <span>📄 Surat Resmi</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptPaperType("thermal")}
                  className={`flex-1 py-2 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    receiptPaperType === "thermal"
                      ? "bg-white text-blue-800 shadow-xs border border-gray-200"
                      : "text-gray-600"
                  }`}
                >
                  <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                  <span>🖨️ Thermal POS (58/80mm)</span>
                </button>
              </div>

              {receiptPaperType === "standard" && (
                <div className="flex items-center justify-center gap-1.5 flex-wrap bg-blue-50/80 p-1.5 rounded-xl text-xs border border-blue-100">
                  <span className="text-blue-900 font-bold px-1 text-[11px]">Posisi/Ukuran:</span>
                  <button
                    type="button"
                    onClick={() => setStandardPaperFormat("10x15")}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer text-[11px] font-medium ${
                      standardPaperFormat === "10x15"
                        ? "bg-blue-600 text-white font-bold shadow-xs"
                        : "bg-white text-gray-700 hover:bg-gray-100 border border-gray-200"
                    }`}
                  >
                    10×15 cm (Tegak)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStandardPaperFormat("20x12_miring")}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer text-[11px] font-medium ${
                      standardPaperFormat === "20x12_miring"
                        ? "bg-blue-600 text-white font-bold shadow-xs"
                        : "bg-white text-gray-700 hover:bg-gray-100 border border-gray-200"
                    }`}
                  >
                    20×12 cm (Miring)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStandardPaperFormat("20x10_miring")}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer text-[11px] font-medium ${
                      standardPaperFormat === "20x10_miring"
                        ? "bg-blue-600 text-white font-bold shadow-xs"
                        : "bg-white text-gray-700 hover:bg-gray-100 border border-gray-200"
                    }`}
                  >
                    20×10 cm (Miring)
                  </button>
                </div>
              )}
            </div>

            {/* Printable Preview Area */}
            <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 flex justify-center overflow-x-auto">
              <div id="surat-izin-printable-area" className="w-full flex justify-center">
                {receiptPaperType === "standard" ? (
                  /* OFFICIAL LETTER TEMPLATE FOR STANDARD PRINTER - EXACT MATCH TO IMAGE */
                  <div
                    className={`bg-white text-black border border-gray-400 shadow-md rounded-lg flex flex-col justify-between mx-auto my-0 ${
                      standardPaperFormat === "20x12_miring"
                        ? "w-[20cm] max-w-full min-h-[12cm] p-5 text-[11.5px] space-y-2"
                        : standardPaperFormat === "20x10_miring"
                        ? "w-[20cm] max-w-full min-h-[10cm] p-4 text-[11px] space-y-1.5"
                        : "w-[10cm] max-w-full min-h-[15cm] p-4 text-[10.5px] space-y-2.5"
                    }`}
                    style={{ fontFamily: "'Calibri', 'Segoe UI', Arial, sans-serif" }}
                  >
                    <div className="space-y-2.5">
                      {/* Kop Sekolah */}
                      <div className="flex items-center gap-2 pb-1.5 border-b-[1.5px] border-black">
                        {branding?.logoUrl ? (
                          <img
                            src={branding.logoUrl}
                            alt="Logo SMK Al Muallam"
                            className="w-12 h-12 object-contain shrink-0"
                          />
                        ) : (
                          <svg
                            viewBox="0 0 100 100"
                            className="w-12 h-12 shrink-0"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <path
                              d="M50 4 L92 22 L84 74 C78 88 64 95 50 97 C36 95 22 88 16 74 L8 22 Z"
                              fill="#fde047"
                              stroke="#dc2626"
                              strokeWidth="5"
                            />
                            <path
                              d="M50 8 L88 24 L80 72 C75 84 62 91 50 93 C38 91 25 84 20 72 L12 24 Z"
                              fill="none"
                              stroke="#111827"
                              strokeWidth="1.5"
                            />
                            <rect x="46" y="34" width="8" height="32" rx="1" fill="#1d4ed8" />
                            <path d="M34 52 Q50 44 66 52 L66 64 Q50 56 34 64 Z" fill="#1e3a8a" />
                            <path d="M50 22 L54 32 L46 32 Z" fill="#dc2626" />
                            <circle cx="50" cy="48" r="7" fill="#38bdf8" stroke="#1e3a8a" strokeWidth="1.5" />
                            <text x="50" y="21" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#111827">
                              SMK AL MUALLAM
                            </text>
                            <text x="50" y="79" textAnchor="middle" fontSize="5" fontWeight="700" fill="#111827">
                              Tlambah Karang Penang
                            </text>
                            <text x="50" y="86" textAnchor="middle" fontSize="4.8" fontWeight="700" fill="#111827">
                              Sampang Madura
                            </text>
                          </svg>
                        )}

                        <div className="flex-1 text-center leading-tight">
                          <p className="font-extrabold text-[8px] tracking-tight uppercase text-black">
                            YAYASAN PENDIDIKAN, SOSIAL DAN DAKWAH “AL-MUALLAM”
                          </p>
                          <p className="font-black text-[13px] tracking-tight uppercase text-black leading-none mt-0.5">
                            SMK AL MUALLAM
                          </p>
                          <p className="font-extrabold text-[8.5px] uppercase text-black mt-0.5">
                            TERAKREDITASI
                          </p>
                          <p className="font-bold text-[6.8px] text-[#1e3a8a] mt-0.5">
                            NPSN : 20579486 &nbsp;&nbsp;&nbsp;&nbsp; NSS : 322052713025
                          </p>
                          <p className="font-bold text-[6px] text-black mt-0.5">
                            Dusun Tlambah, Kec. Karangpenang, Kab. Sampang
                          </p>
                          <p className="font-bold text-[5.1px] text-black leading-tight mt-0.5">
                            Telp. 087850405647 E-mail : skm.almuallam199@gmail.com, info@smkalmuallam.sch.id, Website: www.smkalmuallam.sch.id
                          </p>
                        </div>
                      </div>

                      {/* Title & No Surat */}
                      <div className="text-center space-y-0.5 pt-1">
                        <p className="font-bold text-[11.5px] uppercase text-black">
                          SURAT KETERANGAN IZIN SEKOLAH
                        </p>
                        <p className="text-[10.5px] text-black">
                          No: {activeReceipt.noSuratResmi || getFullNoSuratResmi()}
                        </p>
                      </div>

                      {/* Paragraph 1 */}
                      <p className="leading-snug text-[10.5px] text-black pt-0.5">
                        Yang bertanda tangan di bawah ini, Kepala Sekolah SMK AL-MUALLAM, menerangkan bahwa:
                      </p>

                      {/* Student Details */}
                      <div className="pl-7 space-y-1 text-[10.5px] text-black">
                        <div className="grid grid-cols-12">
                          <span className="col-span-4">Nama</span>
                          <span className="col-span-8">
                            : {activeReceipt.nama}
                          </span>
                        </div>
                        <div className="grid grid-cols-12">
                          <span className="col-span-4">kelas</span>
                          <span className="col-span-8">
                            : {activeReceipt.kelas}
                          </span>
                        </div>
                        <div className="grid grid-cols-12">
                          <span className="col-span-4">Nomor Absen</span>
                          <span className="col-span-8">
                            : {resolveRecordNomorAbsen(activeReceipt)}
                          </span>
                        </div>
                      </div>

                      {/* Sentence */}
                      <div className="leading-relaxed text-[10.5px] text-black space-y-1 pt-0.5">
                        <p>
                          Anak tersebut telah mendapat izin untuk tidak mengikuti pelajaran sejak tanggal{" "}
                          <span>
                            {formatIndoDate(
                              activeReceipt.tanggalMulai || activeReceipt.tanggal
                            )}
                          </span>{" "}
                          S/d{" "}
                          <span>
                            {formatIndoDate(
                              activeReceipt.tanggalSelesai || activeReceipt.tanggal
                            )}
                          </span>
                        </p>
                        <p>
                          Dengan Alasan <span>{activeReceipt.alasan}</span>
                        </p>
                      </div>

                      {/* Closing */}
                      <p className="text-[10.5px] text-black">
                        Demikian surat izin ini diberikan untuk menjadi maklum
                      </p>
                    </div>

                    {/* Signature Section (Left-aligned on right half, matching image) */}
                    <div className="flex justify-end pt-3">
                      <div className="text-left w-44 text-[10.5px] text-black">
                        <p>
                          {activeReceipt.kotaSurat || kotaSurat || "Sampang"},{" "}
                          {formatIndoDate(
                            activeReceipt.tanggalSurat || activeReceipt.tanggal
                          )}
                        </p>
                        <p>Kepala Sekolah</p>
                        <div className="h-10"></div>
                        <p className="font-bold uppercase">
                          {activeReceipt.kepalaSekolah ||
                            kepalaSekolah ||
                            "HALILI MAULANA, M.Pd"}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* POS THERMAL STRUK TICKET (58mm / 80mm) */
                  <div className="bg-white text-gray-900 p-4 font-mono shadow-md border border-gray-300 w-[240px] text-[10px] space-y-2 rounded-lg">
                    {/* Header */}
                    <div className="text-center space-y-0.5">
                      <p className="font-extrabold text-xs uppercase tracking-tight text-blue-950">
                        {branding?.schoolName || "SMK AL-MU'ALLAM BEKASI"}
                      </p>
                      <p className="text-[8.5px] text-gray-500">
                        {branding?.kopAlamat || "Jl. Raya Bekasi No. 123"}
                      </p>
                      <div className="border-b border-dashed border-gray-400 my-1"></div>
                      <p className="font-bold text-[10px] text-gray-800 uppercase">
                        *** SURAT IZIN SISWA ***
                      </p>
                      <p className="text-[9px] text-gray-500 font-bold">
                        {activeReceipt.noSuratResmi || activeReceipt.noStruk}
                      </p>
                    </div>

                    {/* Details */}
                    <div className="space-y-1 text-[10px]">
                      <div className="flex justify-between">
                        <span className="text-gray-500">TGL/WAKTU:</span>
                        <span className="font-bold">
                          {activeReceipt.tanggal} {activeReceipt.waktu}
                        </span>
                      </div>
                      <div className="border-b border-dashed border-gray-300 my-1"></div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">NIS:</span>
                        <span className="font-bold">{activeReceipt.nis}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">NAMA:</span>
                        <span className="font-bold">{activeReceipt.nama}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">KELAS:</span>
                        <span className="font-bold">{activeReceipt.kelas}</span>
                      </div>
                      <div className="border-b border-dashed border-gray-300 my-1"></div>
                      <div>
                        <span className="text-gray-500 block">JENIS IZIN:</span>
                        <span className="font-bold text-blue-900">
                          {activeReceipt.jenisIzin}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">
                          MASA IZIN:
                        </span>
                        <span className="font-bold text-gray-800">
                          {formatIndoDate(
                            activeReceipt.tanggalMulai || activeReceipt.tanggal
                          )}{" "}
                          s/d{" "}
                          {formatIndoDate(
                            activeReceipt.tanggalSelesai || activeReceipt.tanggal
                          )}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">ALASAN:</span>
                        <span className="font-semibold text-gray-800">
                          {activeReceipt.alasan}
                        </span>
                      </div>
                      <div className="border-b border-dashed border-gray-300 my-1"></div>
                      <div className="flex justify-between font-bold text-xs pt-0.5">
                        <span>BIAYA SURAT:</span>
                        <span className="text-emerald-700">
                          Rp {activeReceipt.biaya.toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div className="flex justify-between text-[9px] text-gray-500">
                        <span>PETUGAS:</span>
                        <span>{activeReceipt.petugas}</span>
                      </div>
                    </div>

                    {/* Footer */}
                    <div className="text-center pt-2 border-t border-dashed border-gray-400 space-y-1">
                      <p className="text-[8.5px] text-gray-600 italic">
                        "{activeReceipt.catatan}"
                      </p>
                      <p className="text-[8px] text-gray-400 uppercase font-sans font-bold">
                        TERIMA KASIH • RESMI & VALID
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Control Buttons (Hidden on Print) */}
            <div className="no-print-controls flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handlePrintWindow}
                className="flex-1 min-w-[140px] py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Cetak Surat Sekarang</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDownloadSingleSuratPDF(activeReceipt, receiptPaperType)
                }
                className="py-2.5 px-3.5 bg-slate-800 hover:bg-slate-900 active:scale-[0.98] text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
                title="Unduh Surat / Struk dalam format PDF"
              >
                <Download className="h-4 w-4 text-emerald-400" />
                <span>Unduh PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setShowReceiptModal(false)}
                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
