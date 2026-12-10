import React, { useState, useEffect } from "react";
import { Siswa, AppBranding } from "../types";
import { 
  Printer, 
  Download, 
  Search, 
  QrCode, 
  User, 
  CreditCard, 
  Smartphone, 
  Sparkles, 
  Check, 
  Users, 
  ShieldCheck,
  Award
} from "lucide-react";
import QRCode from "qrcode";

interface KartuQRSiswaManagerProps {
  students: Siswa[];
  branding?: AppBranding;
  initialSelectedStudent?: Siswa | null;
}

export type CardOrientation = "potret" | "lanskap";

export interface PatternOption {
  id: string;
  name: string;
  desc: string;
  bgColor: string;
  textColor: string;
  headerBg: string;
  headerTextColor: string;
  borderColor: string;
  accentColor: string;
  patternSvg: string;
}

export const PATTERN_OPTIONS: PatternOption[] = [
  {
    id: "wave",
    name: "Gelombang Modern",
    desc: "Vektor gelombang biru & nila transparan",
    bgColor: "#ffffff",
    textColor: "#0f172a",
    headerBg: "linear-gradient(135deg, #1d4ed8 0%, #1e40af 50%, #312e81 100%)",
    headerTextColor: "#ffffff",
    borderColor: "#cbd5e1",
    accentColor: "#2563eb",
    patternSvg: `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 320'><path fill='%233b82f6' fill-opacity='0.12' d='M0,192L48,197.3C96,203,192,213,288,229.3C384,245,480,267,576,250.7C672,235,768,181,864,181.3C960,181,1056,235,1152,234.7C1248,235,1344,181,1392,154.7L1440,128L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z'></path><path fill='%236366f1' fill-opacity='0.08' d='M0,96L48,128C96,160,192,224,288,213.3C384,203,480,117,576,117.3C672,117,768,203,864,224C960,245,1056,203,1152,176C1248,149,1344,139,1392,133.3L1440,128L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z'></path></svg>`
  },
  {
    id: "batik",
    name: "Batik Nusantara",
    desc: "Motif ornamen batik etnik Indonesia",
    bgColor: "#fffdfa",
    textColor: "#1e1b4b",
    headerBg: "linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)",
    headerTextColor: "#ffffff",
    borderColor: "#e0e7ff",
    accentColor: "#4f46e5",
    patternSvg: `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60' viewBox='0 0 60 60'><path d='M30 0 L60 30 L30 60 L0 30 Z' fill='none' stroke='%234f46e5' stroke-width='0.8' stroke-opacity='0.15'/><circle cx='30' cy='30' r='12' fill='none' stroke='%234f46e5' stroke-width='0.8' stroke-opacity='0.12'/><path d='M30 10 L50 30 L30 50 L10 30 Z' fill='none' stroke='%233b82f6' stroke-width='0.6' stroke-opacity='0.1'/></svg>`
  },
  {
    id: "hexagon",
    name: "High-Tech Hexagon",
    desc: "Pola sarang lebah geometris modern",
    bgColor: "#f8fafc",
    textColor: "#0f172a",
    headerBg: "linear-gradient(135deg, #0284c7 0%, #0369a1 50%, #075985 100%)",
    headerTextColor: "#ffffff",
    borderColor: "#bae6fd",
    accentColor: "#0284c7",
    patternSvg: `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='28' height='49' viewBox='0 0 28 49'><path fill='none' stroke='%230284c7' stroke-width='0.8' stroke-opacity='0.18' d='M13.99 9.25l13 7.5v15l-13 7.5L1 31.75v-15l12.99-7.5zM1 16.75l12.99-7.5 13 7.5M1 31.75l12.99 7.5 13-7.5'/></svg>`
  },
  {
    id: "gold",
    name: "Guilloche Emas",
    desc: "Motif sekuritas sertifikat & emas resmi",
    bgColor: "#fffdf5",
    textColor: "#292524",
    headerBg: "linear-gradient(135deg, #78350f 0%, #92400e 50%, #b45309 100%)",
    headerTextColor: "#fef3c7",
    borderColor: "#fde68a",
    accentColor: "#d97706",
    patternSvg: `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'><circle cx='40' cy='40' r='35' fill='none' stroke='%23d97706' stroke-width='0.8' stroke-opacity='0.2' stroke-dasharray='3,2'/><path d='M0 40 Q 20 0, 40 40 T 80 40' fill='none' stroke='%23b45309' stroke-width='0.6' stroke-opacity='0.15'/></svg>`
  },
  {
    id: "navy",
    name: "Deep Navy Luxury",
    desc: "Warna biru gelap dengan aura eksklusif",
    bgColor: "#0f172a",
    textColor: "#f8fafc",
    headerBg: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
    headerTextColor: "#38bdf8",
    borderColor: "#334155",
    accentColor: "#38bdf8",
    patternSvg: `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'><rect width='100' height='100' fill='%230f172a'/><circle cx='90' cy='10' r='60' fill='%231d4ed8' opacity='0.25'/><circle cx='10' cy='90' r='50' fill='%230284c7' opacity='0.2'/></svg>`
  },
  {
    id: "minimalist",
    name: "Bersih / Minimalis",
    desc: "Desain putih bersih dengan aksen garis tipis",
    bgColor: "#ffffff",
    textColor: "#1e293b",
    headerBg: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
    headerTextColor: "#ffffff",
    borderColor: "#e2e8f0",
    accentColor: "#2563eb",
    patternSvg: `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'><rect width='40' height='40' fill='%23ffffff'/><path d='M0 0 L40 40 M40 0 L0 40' stroke='%23cbd5e1' stroke-width='0.3' opacity='0.3'/></svg>`
  }
];

export default function KartuQRSiswaManager({
  students,
  branding,
  initialSelectedStudent,
}: KartuQRSiswaManagerProps) {
  const [selectedStudent, setSelectedStudent] = useState<Siswa | null>(
    initialSelectedStudent || (students.length > 0 ? students[0] : null)
  );
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterKelas, setFilterKelas] = useState<string>("Semua");
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});
  
  // Custom Card Layout States
  const [orientation, setOrientation] = useState<CardOrientation>("potret");
  const [selectedPatternId, setSelectedPatternId] = useState<string>("wave");

  useEffect(() => {
    if (initialSelectedStudent) {
      setSelectedStudent(initialSelectedStudent);
    } else if (!selectedStudent && students.length > 0) {
      setSelectedStudent(students[0]);
    }
  }, [initialSelectedStudent, students]);

  // Generate QR codes for all students
  useEffect(() => {
    const generateAllQrs = async () => {
      const urls: Record<string, string> = {};
      for (const student of students) {
        try {
          const url = await QRCode.toDataURL(student.nis, {
            margin: 1,
            width: 240,
            color: {
              dark: "#1e3a8a",
              light: "#ffffff",
            },
          });
          urls[student.nis] = url;
        } catch (e) {
          console.error("Gagal generate QR untuk", student.nis, e);
        }
      }
      setQrUrls(urls);
    };

    if (students.length > 0) {
      generateAllQrs();
    }
  }, [students]);

  // Get unique class list
  const classList = ["Semua", ...Array.from(new Set(students.map((s) => s.kelas)))];

  const filteredStudents = students.filter((s) => {
    const matchesSearch =
      s.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.nis.includes(searchQuery) ||
      s.kelas.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesKelas = filterKelas === "Semua" || s.kelas === filterKelas;
    return matchesSearch && matchesKelas;
  });

  const activePattern = PATTERN_OPTIONS.find((p) => p.id === selectedPatternId) || PATTERN_OPTIONS[0];

  // Colors priority: Branding settings -> Selected Pattern
  const cardBgColor = branding?.cardBgColor || activePattern.bgColor;
  const cardTextColor = branding?.cardTextColor || activePattern.textColor;
  const cardHeaderBg = branding?.cardHeaderColor || branding?.headerBgColor || activePattern.headerBg;
  const cardHeaderTextColor = branding?.cardHeaderTextColor || activePattern.headerTextColor;
  const cardBorderColor = branding?.cardBorderColor || activePattern.borderColor;
  const schoolName = branding?.kopSekolah || branding?.schoolName || "SMK AL-MU'ALLAM BEKASI";
  const yayasanName = branding?.kopYayasan || "YAYASAN AL-MU'ALLAM INFOKOM";
  const kepsekNama = (branding as any)?.kepalaSekolah || "HALILI MAULANA, M.Pd";
  const kotaSurat = (branding as any)?.kotaSurat || "Bekasi";

  // Print single card
  const handlePrintSingle = () => {
    if (!selectedStudent) return;
    printCards([selectedStudent]);
  };

  // Print all filtered cards (Batch)
  const handlePrintBatch = () => {
    if (filteredStudents.length === 0) return;
    printCards(filteredStudents);
  };

  // Printing Core Function
  const printCards = (studentList: Siswa[]) => {
    const win = window.open("", "_blank");
    if (!win) return;

    const isLanskap = orientation === "lanskap";
    const patternBg = branding?.cardBgImageUrl
      ? `url(${branding.cardBgImageUrl})`
      : `url("${activePattern.patternSvg}")`;

    let cardsHtml = "";

    studentList.forEach((s) => {
      const qrDataUrl = qrUrls[s.nis] || "";
      const initials = s.nama.split(" ").slice(0, 2).map((n) => n[0]).join("");

      if (isLanskap) {
        // Lanskap Layout HTML String for Print
        const ttlText = [s.tempatLahir, s.tanggalLahir].filter(Boolean).join(", ");
        cardsHtml += `
          <div class="card-item card-lanskap">
            <div class="card-header">
              <div class="header-content">
                ${branding?.logoUrl ? `<img src="${branding.logoUrl}" class="logo-img" />` : `<div class="logo-placeholder">SMK</div>`}
                <div class="header-text">
                  <div class="yayasan-title">${yayasanName}</div>
                  <div class="school-title">${schoolName}</div>
                  <div class="card-tag">KARTU TANDA SISWA (KTS)</div>
                </div>
              </div>
            </div>

            <div class="card-body-lanskap">
              <div class="left-col">
                <div class="photo-frame">
                  ${s.foto ? `<img src="${s.foto}" class="student-photo" />` : `<div class="photo-initials">${initials}</div>`}
                </div>
                <div class="class-badge">KELAS ${s.kelas}</div>
                <div class="qr-box">
                  ${qrDataUrl ? `<img src="${qrDataUrl}" class="qr-img" />` : ''}
                </div>
              </div>

              <div class="right-col">
                <div class="student-info-table">
                  <div class="info-row">
                    <span class="info-label">NAMA</span>
                    <span class="info-val font-bold">${s.nama}</span>
                  </div>
                  <div class="info-row">
                    <span class="info-label">NIS/NISN</span>
                    <span class="info-val font-mono">${s.nis}${s.nisn ? ` / ${s.nisn}` : ''}</span>
                  </div>
                  <div class="info-row">
                    <span class="info-label">KELAS</span>
                    <span class="info-val">${s.kelas}</span>
                  </div>
                  ${ttlText ? `
                  <div class="info-row">
                    <span class="info-label">TTL</span>
                    <span class="info-val">${ttlText}</span>
                  </div>` : ''}
                  ${(s.namaWali || s.namaAyah || s.namaIbu) ? `
                  <div class="info-row">
                    <span class="info-label">ORTU/WALI</span>
                    <span class="info-val">${s.namaWali || s.namaAyah || s.namaIbu}</span>
                  </div>` : ''}
                  ${s.alamat ? `
                  <div class="info-row">
                    <span class="info-label">ALAMAT</span>
                    <span class="info-val">${s.alamat}</span>
                  </div>` : ''}
                </div>

                <div class="signature-block">
                  <div class="sig-city">${kotaSurat}, Kepala Sekolah</div>
                  <div class="sig-space"></div>
                  <div class="sig-name">${kepsekNama}</div>
                </div>
              </div>
            </div>

            <div class="card-footer-bar">
              <span>Kartu Identitas Presensi Digital • SMK Al-Mu'allam</span>
            </div>
          </div>
        `;
      } else {
        // Potret Layout HTML String for Print
        const ttlText = [s.tempatLahir, s.tanggalLahir].filter(Boolean).join(", ");
        cardsHtml += `
          <div class="card-item card-potret">
            <div class="card-header">
              <div class="header-content flex-col">
                ${branding?.logoUrl ? `<img src="${branding.logoUrl}" class="logo-img" />` : `<div class="logo-placeholder">SMK</div>`}
                <div class="header-text text-center">
                  <div class="yayasan-title">${yayasanName}</div>
                  <div class="school-title">${schoolName}</div>
                  <div class="card-tag">KARTU TANDA SISWA (KTS)</div>
                </div>
              </div>
            </div>

            <div class="card-body-potret">
              <div class="photo-frame">
                ${s.foto ? `<img src="${s.foto}" class="student-photo" />` : `<div class="photo-initials">${initials}</div>`}
              </div>

              <div class="student-name">${s.nama}</div>
              <div class="nis-pill">NIS: ${s.nis}${s.nisn ? ` • NISN: ${s.nisn}` : ''}</div>
              <div class="class-pill">Kelas: ${s.kelas}${ttlText ? ` • ${ttlText}` : ''}</div>

              <div class="qr-box-potret">
                ${qrDataUrl ? `<img src="${qrDataUrl}" class="qr-img-potret" />` : ''}
                <div class="qr-label">PINDAI UNTUK ABSENSI</div>
              </div>

              <div class="sig-potret">
                <div class="sig-city">${kotaSurat}, Kepala Sekolah</div>
                <div class="sig-space"></div>
                <div class="sig-name">${kepsekNama}</div>
              </div>
            </div>

            <div class="card-footer-bar">
              <span>Kartu Identitas Presensi Resmi</span>
            </div>
          </div>
        `;
      }
    });

    const styleStr = `
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        @page {
          size: ${isLanskap ? "landscape" : "portrait"};
          margin: 8mm;
        }
        body {
          font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
          background-color: #f1f5f9;
          color: #1e293b;
          padding: 15px;
          display: flex;
          flex-wrap: wrap;
          gap: 15px;
          justify-content: center;
          align-items: flex-start;
        }

        .card-item {
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
          border: 2px solid ${cardBorderColor};
          background-color: ${cardBgColor};
          background-image: ${patternBg};
          background-size: cover;
          background-position: center;
          color: ${cardTextColor};
          overflow: hidden;
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          page-break-inside: avoid;
          border-radius: 14px;
        }

        /* LANSKAP DIMENSIONS (CR80 ratio: 85.6mm x 54mm) */
        .card-lanskap {
          width: 85.6mm;
          min-height: 54.0mm;
          max-height: 54.0mm;
          padding: 2.2mm;
        }

        /* POTRET DIMENSIONS (CR80 ratio: 54mm x 85.6mm) */
        .card-potret {
          width: 54.0mm;
          min-height: 85.6mm;
          max-height: 85.6mm;
          padding: 2.2mm;
        }

        /* HEADER */
        .card-header {
          background: ${cardHeaderBg};
          color: ${cardHeaderTextColor};
          padding: 1.5mm 2mm;
          border-radius: 1.5mm;
          margin-bottom: 1.5mm;
        }
        .header-content {
          display: flex;
          align-items: center;
          gap: 1.8mm;
        }
        .flex-col { flex-direction: column; }
        .text-center { text-align: center; }
        .logo-img {
          height: 6mm;
          width: 6mm;
          object-fit: contain;
          background: rgba(255, 255, 255, 0.2);
          border-radius: 0.8mm;
          padding: 0.3mm;
        }
        .logo-placeholder {
          height: 6mm;
          width: 6mm;
          background: rgba(255,255,255,0.25);
          color: white;
          font-weight: 900;
          font-size: 7pt;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 0.8mm;
        }
        .header-text { min-width: 0; flex: 1; }
        .yayasan-title { font-size: 4.5pt; font-weight: 600; text-transform: uppercase; opacity: 0.9; line-height: 1; }
        .school-title { font-size: 6.5pt; font-weight: 900; text-transform: uppercase; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .card-tag { font-size: 4.8pt; font-weight: 800; letter-spacing: 0.2pt; opacity: 0.9; margin-top: 0.3mm; }

        /* BODY LANSKAP */
        .card-body-lanskap {
          display: flex;
          gap: 2mm;
          flex: 1;
        }
        .left-col {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 22mm;
          flex-shrink: 0;
        }
        .photo-frame {
          width: 14mm;
          height: 18mm;
          border-radius: 1.5mm;
          border: 1px solid #cbd5e1;
          overflow: hidden;
          background: white;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 0.8mm;
        }
        .student-photo {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .photo-initials {
          font-size: 9pt;
          font-weight: 900;
          color: #3b82f6;
          text-transform: uppercase;
        }
        .class-badge {
          font-size: 4.8pt;
          font-weight: 800;
          background: #3b82f6;
          color: white;
          padding: 0.3mm 1.5mm;
          border-radius: 2mm;
          margin-bottom: 0.8mm;
        }
        .qr-box {
          background: white;
          border: 1px solid #e2e8f0;
          padding: 0.5mm;
          border-radius: 1mm;
        }
        .qr-img {
          width: 11mm;
          height: 11mm;
          display: block;
        }

        .right-col {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-width: 0;
        }
        .student-info-table {
          font-size: 5.5pt;
          display: flex;
          flex-direction: column;
          gap: 0.8mm;
        }
        .info-row {
          display: flex;
          align-items: center;
          gap: 1mm;
        }
        .info-label {
          width: 9mm;
          font-size: 4.5pt;
          font-weight: 800;
          color: #64748b;
          text-transform: uppercase;
          flex-shrink: 0;
        }
        .info-val {
          font-size: 5.8pt;
          color: ${cardTextColor};
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .font-bold { font-weight: 900; }
        .font-mono { font-family: monospace; font-weight: 700; }
        .text-active { color: #16a34a; font-weight: 800; font-size: 5pt; }

        .signature-block {
          text-align: right;
          font-size: 4.5pt;
          margin-top: 0.5mm;
        }
        .sig-city { font-size: 4.2pt; color: #64748b; }
        .sig-space { height: 3mm; }
        .sig-name { font-weight: 800; text-decoration: underline; font-size: 5pt; }

        /* BODY POTRET */
        .card-body-potret {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          flex: 1;
          padding-top: 0.5mm;
        }
        .card-potret .photo-frame {
          width: 15mm;
          height: 19mm;
          border-radius: 1.8mm;
          margin-bottom: 1mm;
        }
        .student-name {
          font-size: 7.2pt;
          font-weight: 900;
          line-height: 1.1;
          margin-bottom: 0.5mm;
          max-width: 48mm;
          word-break: break-word;
        }
        .nis-pill {
          font-size: 5pt;
          font-family: monospace;
          font-weight: 800;
          background: rgba(37, 99, 235, 0.1);
          color: #2563eb;
          padding: 0.3mm 2mm;
          border-radius: 2mm;
          margin-bottom: 0.3mm;
        }
        .class-pill {
          font-size: 5.5pt;
          font-weight: 800;
          color: #475569;
          margin-bottom: 1mm;
        }
        .qr-box-potret {
          background: white;
          border: 1px solid #e2e8f0;
          padding: 0.8mm;
          border-radius: 1.5mm;
          margin-bottom: 1mm;
          display: flex;
          flex-direction: column;
          align-items: center;
        }
        .qr-img-potret {
          width: 14mm;
          height: 14mm;
          display: block;
        }
        .qr-label {
          font-size: 3.8pt;
          font-weight: 800;
          color: #94a3b8;
          margin-top: 0.3mm;
        }
        .sig-potret {
          font-size: 4.5pt;
          text-align: center;
          margin-top: auto;
        }

        .card-footer-bar {
          font-size: 4pt;
          text-align: center;
          color: #94a3b8;
          border-top: 1px border-dashed #e2e8f0;
          padding-top: 0.5mm;
          margin-top: 0.5mm;
        }

        @media print {
          body {
            background-color: transparent !important;
            padding: 0 !important;
          }
          .card-item {
            box-shadow: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      </style>
    `;

    win.document.write(`
      <html>
        <head>
          <title>Cetak Kartu Tanda Siswa - ${studentList.length} Kartu</title>
          ${styleStr}
        </head>
        <body>
          ${cardsHtml}
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
              }, 300);
            }
          </script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="bg-white p-3.5 sm:p-6 rounded-2xl shadow-sm border border-gray-100 space-y-5">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-gray-100 gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-gradient-to-tr from-indigo-600 to-purple-600 text-white rounded-2xl shadow-md">
            <CreditCard className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-display font-black text-gray-800 text-base sm:text-lg flex items-center gap-2">
              <span>🎴 Cetak Kartu Pelajar Siswa (KTS)</span>
              <span className="text-[10px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold uppercase">
                Fitur Resmi
              </span>
            </h3>
            <p className="text-xs text-gray-400 font-light mt-0.5">
              Cetak Kartu Tanda Siswa resmi dengan dua pilihan bentuk (Potret/Tegak & Lanskap/Miring) dan pola motif sekuritas.
            </p>
          </div>
        </div>

        {/* Global Batch Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrintBatch}
            disabled={filteredStudents.length === 0}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition flex items-center gap-2 shadow-sm shadow-indigo-200 cursor-pointer active:scale-95"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak Seluruh Class ({filteredStudents.length} Siswa)</span>
          </button>
        </div>
      </div>

      {/* Control Bar: Orientation & Motif Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 bg-gray-50/80 p-4 rounded-2xl border border-gray-150">
        
        {/* Layout Orientation Options */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
            <Smartphone className="h-4 w-4 text-indigo-600" />
            <span>Pilihan Bentuk / Orientasi Kartu:</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setOrientation("potret")}
              className={`p-3 rounded-xl border transition flex items-center gap-3 cursor-pointer ${
                orientation === "potret"
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm font-bold"
                  : "bg-white text-gray-700 border-gray-200 hover:border-indigo-300 font-semibold"
              }`}
            >
              <div className={`p-1.5 rounded-lg ${orientation === "potret" ? "bg-white/20" : "bg-indigo-50 text-indigo-600"}`}>
                <Smartphone className="h-5 w-5" />
              </div>
              <div className="text-left">
                <div className="text-xs">📱 Potret / Tegak</div>
                <div className={`text-[10px] font-normal ${orientation === "potret" ? "text-indigo-100" : "text-gray-400"}`}>
                  54mm × 85.6mm (Vertical)
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setOrientation("lanskap")}
              className={`p-3 rounded-xl border transition flex items-center gap-3 cursor-pointer ${
                orientation === "lanskap"
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm font-bold"
                  : "bg-white text-gray-700 border-gray-200 hover:border-indigo-300 font-semibold"
              }`}
            >
              <div className={`p-1.5 rounded-lg ${orientation === "lanskap" ? "bg-white/20" : "bg-indigo-50 text-indigo-600"}`}>
                <CreditCard className="h-5 w-5" />
              </div>
              <div className="text-left">
                <div className="text-xs">💳 Lanskap / Miring</div>
                <div className={`text-[10px] font-normal ${orientation === "lanskap" ? "text-indigo-100" : "text-gray-400"}`}>
                  85.6mm × 54mm (Horizontal)
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Card Background Pattern Selector */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <span>Pilihan Pola & Motif Latar Belakang:</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {PATTERN_OPTIONS.map((pat) => {
              const isSelected = selectedPatternId === pat.id;
              return (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => setSelectedPatternId(pat.id)}
                  className={`p-2 rounded-xl border text-left transition relative overflow-hidden cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? "border-purple-600 ring-2 ring-purple-400 bg-white font-bold"
                      : "border-gray-200 bg-white hover:border-gray-300 font-medium text-gray-600"
                  }`}
                  style={{
                    backgroundImage: `url("${pat.patternSvg}")`,
                    backgroundSize: "cover"
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-extrabold text-gray-800 truncate">{pat.name}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 text-purple-600 shrink-0" />}
                  </div>
                  <span className="text-[9px] text-gray-400 line-clamp-1">{pat.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

      </div>

      {/* Main Grid: Student List vs Preview Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Column: Student Filter & Selection List */}
        <div className="lg:col-span-4 border border-gray-150 rounded-2xl p-4 bg-gray-50/50 flex flex-col space-y-3 max-h-[520px]">
          
          <div className="space-y-2">
            {/* Class Filter */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Filter Kelas
              </label>
              <select
                value={filterKelas}
                onChange={(e) => setFilterKelas(e.target.value)}
                className="w-full text-xs border border-gray-200 rounded-xl px-3 py-2 bg-white font-bold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-400"
              >
                {classList.map((c) => (
                  <option key={c} value={c}>
                    {c === "Semua" ? "🏫 Semua Kelas" : `Kelas ${c}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Student Search Input */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                <span>Cari Nama / NIS</span>
                <span className="text-[10px] text-indigo-600 font-mono">{filteredStudents.length} Siswa</span>
              </label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Ketik nama atau NIS..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs pl-8 pr-3 py-2 border border-gray-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-indigo-400 font-medium"
                />
              </div>
            </div>
          </div>

          {/* Student List View */}
          <div className="overflow-y-auto divide-y divide-gray-100 flex-grow pr-1 space-y-1">
            {filteredStudents.length === 0 ? (
              <p className="text-center py-10 text-xs text-gray-400 font-light">
                Tidak ada data siswa ditemukan.
              </p>
            ) : (
              filteredStudents.map((siswa) => {
                const isSelected = selectedStudent?.nis === siswa.nis;
                return (
                  <button
                    key={siswa.nis}
                    type="button"
                    onClick={() => setSelectedStudent(siswa)}
                    className={`w-full text-left p-2.5 transition duration-150 flex items-center justify-between text-xs rounded-xl cursor-pointer ${
                      isSelected
                        ? "bg-indigo-600 text-white font-bold shadow-xs"
                        : "hover:bg-white text-gray-700"
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className={`truncate font-bold ${isSelected ? "text-white" : "text-gray-900"}`}>
                        {siswa.nama}
                      </p>
                      <p className={`text-[10px] font-mono ${isSelected ? "text-indigo-100" : "text-gray-400"}`}>
                        NIS {siswa.nis} • Kelas {siswa.kelas}
                      </p>
                    </div>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold shrink-0 ${
                        isSelected ? "bg-white/20 text-white" : "bg-gray-200/60 text-gray-600"
                      }`}
                    >
                      {siswa.nis}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Interactive Card Live Preview */}
        <div className="lg:col-span-8 border border-gray-150 rounded-2xl p-4 sm:p-6 bg-slate-50/50 flex flex-col items-center justify-center min-h-[520px]">
          {selectedStudent ? (
            <div className="w-full space-y-6 flex flex-col items-center">
              
              {/* Preview Status Banner */}
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Pratinjau Kartu Pelajar Mode <strong>{orientation === "potret" ? "Potret / Tegak" : "Lanskap / Miring"}</strong> • Motif: <strong>{activePattern.name}</strong></span>
              </div>

              {/* CARD PREVIEW RENDER */}
              <div className="relative group flex justify-center w-full">
                {orientation === "potret" ? (
                  /* ================= POTRET / TEGAK CARD PREVIEW ================= */
                  <div
                    id="student-id-card-preview"
                    className="w-[300px] min-h-[460px] rounded-2xl border-2 shadow-xl overflow-hidden relative flex flex-col justify-between p-3.5 space-y-3 text-center transition-all duration-300"
                    style={{
                      backgroundColor: cardBgColor,
                      color: cardTextColor,
                      borderColor: cardBorderColor,
                      backgroundImage: branding?.cardBgImageUrl
                        ? `url(${branding.cardBgImageUrl})`
                        : `url("${activePattern.patternSvg}")`,
                      backgroundSize: "cover",
                      backgroundPosition: "center"
                    }}
                  >
                    {/* Header Kop */}
                    <div
                      className="w-full py-2 px-3 rounded-xl flex items-center justify-center shadow-xs"
                      style={{
                        background: cardHeaderBg,
                        color: cardHeaderTextColor
                      }}
                    >
                      <div className="flex flex-col items-center text-center space-y-0.5 w-full">
                        {branding?.logoUrl ? (
                          <img
                            src={branding.logoUrl}
                            alt="Logo"
                            className="h-7 w-7 object-contain rounded bg-white/20 p-0.5"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="h-7 w-7 bg-white/25 text-white font-black text-[10px] rounded flex items-center justify-center">
                            SMK
                          </div>
                        )}
                        <h6 className="text-[7px] font-semibold uppercase tracking-wider opacity-90 leading-none">
                          {yayasanName}
                        </h6>
                        <h5 className="text-[9.5px] font-black uppercase tracking-tight leading-tight truncate w-full">
                          {schoolName}
                        </h5>
                        <p className="text-[7px] font-extrabold tracking-widest text-white/90 uppercase mt-0.5">
                          KARTU TANDA SISWA (KTS)
                        </p>
                      </div>
                    </div>

                    {/* Student Photo & Particulars */}
                    <div className="flex flex-col items-center space-y-2 flex-grow">
                      <div className="h-20 w-16 rounded-xl border-2 border-indigo-200 overflow-hidden shadow-xs shrink-0 flex items-center justify-center bg-white relative">
                        {selectedStudent.foto ? (
                          <img
                            src={selectedStudent.foto}
                            alt={selectedStudent.nama}
                            className="h-full w-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="h-full w-full bg-indigo-50 text-indigo-700 flex items-center justify-center text-base font-black font-display uppercase">
                            {selectedStudent.nama.split(" ").slice(0, 2).map((n) => n[0]).join("")}
                          </div>
                        )}
                      </div>

                      <div className="space-y-0.5 max-w-[260px]">
                        <h4 className="text-sm font-black leading-tight tracking-tight text-gray-900" style={{ color: cardTextColor }}>
                          {selectedStudent.nama}
                        </h4>
                        <div className="flex items-center justify-center gap-1.5 pt-0.5">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold tracking-wide" style={{ color: activePattern.accentColor, background: `${activePattern.accentColor}15` }}>
                            NIS: {selectedStudent.nis}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-600 text-white">
                            {selectedStudent.kelas}
                          </span>
                        </div>
                      </div>

                      {/* Display QR Code */}
                      <div className="p-1.5 bg-white border border-gray-200 rounded-xl shadow-xs flex flex-col items-center justify-center">
                        {qrUrls[selectedStudent.nis] ? (
                          <img
                            src={qrUrls[selectedStudent.nis]}
                            alt={`QR ${selectedStudent.nis}`}
                            className="h-24 w-24 object-contain"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="h-24 w-24 flex items-center justify-center text-[10px] text-gray-400 font-light">
                            Menghasilkan...
                          </div>
                        )}
                        <span className="text-[8px] font-extrabold text-gray-400 uppercase mt-0.5 tracking-wider">
                          PINDAI PRESENSI
                        </span>
                      </div>
                    </div>

                    {/* Signature Block */}
                    <div className="text-[8px] text-gray-500 pt-1 border-t border-gray-150 flex items-center justify-between">
                      <div className="text-left font-medium">
                        <p>Status: <span className="text-emerald-600 font-bold">● Siswa Aktif</span></p>
                        <p className="text-[7px] text-gray-400">Resmi SMK Al-Mu'allam</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[7px] opacity-80">{kotaSurat}, Kepala Sekolah</p>
                        <p className="font-extrabold underline mt-2">{kepsekNama}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* ================= LANSKAP / MIRING CARD PREVIEW ================= */
                  <div
                    id="student-id-card-preview-lanskap"
                    className="w-[460px] min-h-[290px] rounded-2xl border-2 shadow-xl overflow-hidden relative flex flex-col justify-between p-3.5 space-y-2.5 transition-all duration-300"
                    style={{
                      backgroundColor: cardBgColor,
                      color: cardTextColor,
                      borderColor: cardBorderColor,
                      backgroundImage: branding?.cardBgImageUrl
                        ? `url(${branding.cardBgImageUrl})`
                        : `url("${activePattern.patternSvg}")`,
                      backgroundSize: "cover",
                      backgroundPosition: "center"
                    }}
                  >
                    {/* Header Kop Lanskap */}
                    <div
                      className="w-full py-2 px-3 rounded-xl flex items-center justify-between shadow-xs"
                      style={{
                        background: cardHeaderBg,
                        color: cardHeaderTextColor
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        {branding?.logoUrl ? (
                          <img
                            src={branding.logoUrl}
                            alt="Logo"
                            className="h-8 w-8 object-contain rounded bg-white/20 p-0.5 shrink-0"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="h-8 w-8 bg-white/25 text-white font-black text-[11px] rounded flex items-center justify-center shrink-0">
                            SMK
                          </div>
                        )}
                        <div>
                          <h6 className="text-[7.5px] font-semibold uppercase tracking-wider opacity-90 leading-none">
                            {yayasanName}
                          </h6>
                          <h5 className="text-[11px] font-black uppercase tracking-tight leading-tight">
                            {schoolName}
                          </h5>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[8px] font-black tracking-wider uppercase px-2 py-0.5 bg-white/20 text-white rounded-full">
                          KARTU TANDA SISWA (KTS)
                        </span>
                      </div>
                    </div>

                    {/* Body Lanskap Split Grid */}
                    <div className="grid grid-cols-12 gap-3 flex-grow items-center">
                      
                      {/* Left Column: Photo & QR */}
                      <div className="col-span-4 flex flex-col items-center justify-center space-y-1.5 border-r border-gray-200/60 pr-2">
                        <div className="h-20 w-16 rounded-xl border-2 border-indigo-200 overflow-hidden shadow-xs shrink-0 flex items-center justify-center bg-white">
                          {selectedStudent.foto ? (
                            <img
                              src={selectedStudent.foto}
                              alt={selectedStudent.nama}
                              className="h-full w-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="h-full w-full bg-indigo-50 text-indigo-700 flex items-center justify-center text-sm font-black font-display uppercase">
                              {selectedStudent.nama.split(" ").slice(0, 2).map((n) => n[0]).join("")}
                            </div>
                          )}
                        </div>

                        <div className="p-1 bg-white border border-gray-200 rounded-lg shadow-xs">
                          {qrUrls[selectedStudent.nis] ? (
                            <img
                              src={qrUrls[selectedStudent.nis]}
                              alt={`QR ${selectedStudent.nis}`}
                              className="h-14 w-14 object-contain"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="h-14 w-14 flex items-center justify-center text-[8px] text-gray-400">
                              QR
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Column: Particulars & Signature */}
                      <div className="col-span-8 flex flex-col justify-between space-y-2 h-full py-1">
                        <div className="space-y-1 text-left">
                          <div>
                            <span className="text-[8px] font-bold text-gray-400 uppercase tracking-wider block">Nama Lengkap Siswa</span>
                            <h4 className="text-sm font-black leading-tight" style={{ color: cardTextColor }}>
                              {selectedStudent.nama}
                            </h4>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                            <div>
                              <span className="text-[8px] font-bold text-gray-400 uppercase block">NIS / NISN</span>
                              <span className="font-mono font-extrabold text-indigo-600 text-xs">{selectedStudent.nis}{selectedStudent.nisn ? ` / ${selectedStudent.nisn}` : ''}</span>
                            </div>
                            <div>
                              <span className="text-[8px] font-bold text-gray-400 uppercase block">Kelas & Rombel</span>
                              <span className="font-extrabold text-gray-800 text-xs">{selectedStudent.kelas}</span>
                            </div>
                          </div>

                          {(selectedStudent.tempatLahir || selectedStudent.tanggalLahir) && (
                            <div>
                              <span className="text-[8px] font-bold text-gray-400 uppercase block">Tempat, Tgl Lahir</span>
                              <span className="font-semibold text-gray-700 text-xs">{[selectedStudent.tempatLahir, selectedStudent.tanggalLahir].filter(Boolean).join(", ")}</span>
                            </div>
                          )}

                          {(selectedStudent.namaWali || selectedStudent.namaAyah || selectedStudent.namaIbu) && (
                            <div>
                              <span className="text-[8px] font-bold text-gray-400 uppercase block">Nama Orang Tua / Wali</span>
                              <span className="font-semibold text-gray-700 text-xs">{selectedStudent.namaWali || selectedStudent.namaAyah || selectedStudent.namaIbu}</span>
                            </div>
                          )}

                          {selectedStudent.alamat && (
                            <div>
                              <span className="text-[8px] font-bold text-gray-400 uppercase block">Alamat</span>
                              <span className="font-normal text-gray-600 text-[11px] block truncate">{selectedStudent.alamat}</span>
                            </div>
                          )}
                        </div>

                        {/* Signature Block */}
                        <div className="text-right pt-1 border-t border-gray-150 text-[8px]">
                          <span className="text-gray-400">{kotaSurat}, Kepala Sekolah</span>
                          <p className="font-extrabold underline text-gray-800 text-[9px] mt-2">{kepsekNama}</p>
                        </div>
                      </div>

                    </div>

                    {/* Footer bar */}
                    <div className="text-[7.5px] border-t border-gray-150 pt-1 font-medium text-gray-400 flex items-center justify-between">
                      <span>Pindai QR ini di scanner presensi kelas.</span>
                      <span className="text-emerald-600 font-bold">● Status Siswa Aktif</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons for Selected Student */}
              <div className="flex flex-wrap gap-3 w-full max-w-md justify-center">
                <button
                  type="button"
                  onClick={handlePrintSingle}
                  className="flex-1 min-w-[160px] py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl transition duration-150 shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  <Printer className="h-4 w-4" />
                  <span>Cetak Kartu Siswa Ini</span>
                </button>

                <a
                  href={qrUrls[selectedStudent.nis]}
                  download={`QR_Absen_${selectedStudent.nama.replace(/\s+/g, "_")}.png`}
                  className="py-3 px-4 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-xs sm:text-sm rounded-xl transition duration-150 flex items-center justify-center gap-2 cursor-pointer text-center"
                >
                  <Download className="h-4 w-4" />
                  <span>Unduh QR (PNG)</span>
                </a>
              </div>

            </div>
          ) : (
            <div className="text-center py-12 text-gray-400 space-y-2">
              <User className="h-10 w-10 mx-auto text-gray-300" />
              <p className="text-xs font-bold text-gray-600">Pilih Siswa</p>
              <p className="text-[11px] text-gray-400 max-w-xs mx-auto">
                Silakan pilih nama siswa di daftar sebelah kiri untuk memunculkan dan mencetak Kartu Pelajar.
              </p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
