import React, { useState } from "react";
import { Users, BookOpen, Award, BookMarked, Briefcase, Shield, ChevronRight, Settings, Info, User, CalendarDays, DollarSign, X, LogOut, ShieldCheck, QrCode, UserCheck, Receipt, Database, ClipboardList, GraduationCap } from "lucide-react";
import SiswaManager from "./SiswaManager";
import SubjectManager from "./SubjectManager";
import NilaiManager from "./NilaiManager";
import LegerManager from "./LegerManager";
import UserManager from "./UserManager";
import AbsenGuruManager from "./AbsenGuruManager";
import BrandingManager from "./BrandingManager";
import GajiGuruManager from "./GajiGuruManager";
import KartuQRSiswaManager from "./KartuQRSiswaManager";
import AttendanceReport from "./AttendanceReport";
import AttendanceManual from "./AttendanceManual";
import UangLKSManager from "./UangLKSManager";
import SuratIzinManager from "./SuratIzinManager";
import DatabaseRestoreManager from "./DatabaseRestoreManager";
import PerlengkapanUASManager from "./PerlengkapanUASManager";
import KelulusanManager from "./KelulusanManager";
import { Siswa, Jadwal, AppBranding, Pengguna, RekorAbsen } from "../types";


interface AdminPanelProps {
  students: Siswa[];
  onAddStudent: (newStudent: Siswa) => void;
  onUpdateStudent: (index: number, updatedStudent: Siswa) => void;
  onDeleteStudent: (index: number) => void;
  onImportStudents: (importedStudents: Siswa[]) => void;
  jadwalList: Jadwal[];
  onAddJadwal: (newJadwal: Omit<Jadwal, "id">) => void;
  onUpdateJadwal: (id: string, updatedJadwal: Omit<Jadwal, "id">) => void;
  onDeleteJadwal: (id: string) => void;
  onDeleteMultipleJadwal?: (ids: string[]) => void;
  onImportJadwal: (importedJadwal: Omit<Jadwal, "id">[]) => void;
  availableClasses: string[];
  subjects: string[];
  branding: AppBranding;
  onUpdateBranding: (newBranding: AppBranding) => void;
  onLinkToCard?: (student: Siswa) => void;
  selectedStudentForCard?: Siswa | null;
  records?: RekorAbsen[];
  onSaveAttendance?: (records: RekorAbsen[], immediate?: boolean) => void;
  onDeleteRecord?: (tanggal: string, nis: string, mataPelajaran?: string, jamKe?: "J1" | "J2" | "J3") => void;
  onRecordsUpdated?: (newRecords: RekorAbsen[]) => void;
  adminUser?: Pengguna | null;
  onLogout?: () => void;
  onRestoreMasterStudents?: () => void;
  onRestoreMasterJadwal?: () => void;
  onBatchUpdateStudents?: (updatedStudents: Siswa[]) => void;
  onJadwalUpdated?: (newJadwal: Jadwal[]) => void;
  initialTab?: string;
}

const TEACHER_ALLOWED_IDS = ["absenHarian", "leger", "nilai"];

export default function AdminPanel({
  students,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onImportStudents,
  jadwalList,
  onAddJadwal,
  onUpdateJadwal,
  onDeleteJadwal,
  onDeleteMultipleJadwal,
  onImportJadwal,
  availableClasses,
  subjects,
  branding,
  onUpdateBranding,
  onLinkToCard,
  selectedStudentForCard,
  records = [],
  onSaveAttendance = () => {},
  onDeleteRecord = () => {},
  adminUser,
  onLogout,
  onRestoreMasterStudents,
  onRestoreMasterJadwal,
  onRecordsUpdated,
  onBatchUpdateStudents,
  onJadwalUpdated,
  initialTab,
}: AdminPanelProps) {
  const isGuru = adminUser?.role === "Guru";
  const [adminTab, setAdminTab] = useState<string>(() => {
    if (adminUser?.role === "Guru") return "absenHarian";
    return initialTab || "students";
  });
  const [showMenuDrawer, setShowMenuDrawer] = useState<boolean>(false);

  React.useEffect(() => {
    if (isGuru) {
      if (!TEACHER_ALLOWED_IDS.includes(adminTab)) {
        setAdminTab("absenHarian");
      }
    } else if (initialTab) {
      setAdminTab(initialTab);
    }
  }, [isGuru, initialTab]);

  // If a student is selected for card linking (Admin only), switch to kartuQR subtab
  React.useEffect(() => {
    if (selectedStudentForCard && !isGuru) {
      setAdminTab("kartuQR");
    }
  }, [selectedStudentForCard, isGuru]);

  const menuItems = [
    {
      id: "students",
      label: "Kelola Siswa",
      description: "Tambah, edit, hapus, dan import database siswa",
      icon: Users,
      color: "from-blue-500 to-indigo-500",
      textColor: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      id: "kartuQR",
      label: "Kartu Pelajar (KTS)",
      description: "Desain, cetak & unduh Kartu Pelajar (KTS) resmi mode Potret/Lanskap dengan motif sekuritas",
      icon: QrCode,
      color: "from-indigo-500 to-blue-600",
      textColor: "text-indigo-600",
      bgColor: "bg-indigo-50",
    },
    {
      id: "absenHarian",
      label: "Absen Harian",
      description: "Input absensi harian siswa (Manual, QR & Rekap Harian)",
      icon: UserCheck,
      color: "from-emerald-500 to-teal-600",
      textColor: "text-emerald-600",
      bgColor: "bg-emerald-50",
    },
    {
      id: "rekapSiswa",
      label: "Rekap Bulanan Siswa",
      description: "Laporan rekapitulasi kehadiran bulanan seluruh siswa",
      icon: UserCheck,
      color: "from-emerald-500 to-teal-600",
      textColor: "text-emerald-600",
      bgColor: "bg-emerald-50",
    },
    {
      id: "databaseRestore",
      label: "Pemulihan Database",
      description: "Ambil, pulihkan & sesuaikan data dari database dengan rentang tanggal (mulai 01 Sep 2026)",
      icon: Database,
      color: "from-blue-600 to-indigo-700",
      textColor: "text-blue-700",
      bgColor: "bg-blue-50",
    },
    {
      id: "uangLKS",
      label: "Pembayaran Uang LKS",
      description: "Kelola rincian pembayaran Lembar Kerja Siswa (LKS) per semester",
      icon: DollarSign,
      color: "from-amber-500 to-orange-600",
      textColor: "text-amber-600",
      bgColor: "bg-amber-50",
    },
    {
      id: "suratIzin",
      label: "Surat Izin (Struk/Ticket)",
      description: "Terbitkan & cetak surat izin siswa format struk thermal/biasa",
      icon: Receipt,
      color: "from-blue-600 to-indigo-600",
      textColor: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      id: "subjects",
      label: "Kelola Jadwal",
      description: "Atur jadwal pelajaran, guru, dan rombongan belajar",
      icon: BookOpen,
      color: "from-indigo-500 to-purple-500",
      textColor: "text-indigo-600",
      bgColor: "bg-indigo-50",
    },
    {
      id: "nilai",
      label: "Nilai Siswa",
      description: "Input dan kelola nilai tugas/ujian siswa per mapel",
      icon: Award,
      color: "from-amber-500 to-orange-500",
      textColor: "text-amber-600",
      bgColor: "bg-amber-50",
    },
    {
      id: "leger",
      label: "Leger Nilai",
      description: "Rekapitulasi nilai seluruh mapel untuk satu kelas",
      icon: BookMarked,
      color: "from-purple-500 to-pink-500",
      textColor: "text-purple-600",
      bgColor: "bg-purple-50",
    },
    {
      id: "perlengkapanUAS",
      label: "Perlengkapan UAS",
      description: "Cetak Kartu Peserta Ujian & Daftar Hadir Ujian UAS",
      icon: ClipboardList,
      color: "from-blue-600 to-indigo-700",
      textColor: "text-blue-700",
      bgColor: "bg-blue-50",
    },
    {
      id: "kelulusan",
      label: "Kelulusan & Transkrip",
      description: "Kelola kelulusan, Rekap Nilai (NR/NUSP/NSP) & cetak PDF Transkrip Nilai",
      icon: GraduationCap,
      color: "from-indigo-600 to-slate-800",
      textColor: "text-indigo-700",
      bgColor: "bg-indigo-50",
    },
    {
      id: "dataGuru",
      label: "Data Guru",
      description: "Manajemen profil, kontak, & jadwal mengajar guru",
      icon: Briefcase,
      color: "from-teal-500 to-emerald-500",
      textColor: "text-teal-600",
      bgColor: "bg-teal-50",
    },
    {
      id: "rekapGuru",
      label: "Rekap Bulanan Guru",
      description: "Laporan rekapitulasi kehadiran bulanan guru piket",
      icon: CalendarDays,
      color: "from-rose-500 to-orange-500",
      textColor: "text-rose-600",
      bgColor: "bg-rose-50",
    },
    {
      id: "gajiGuru",
      label: "Gaji Guru",
      description: "Laporan & rincian nominal penggajian bulanan guru",
      icon: DollarSign,
      color: "from-emerald-500 to-teal-500",
      textColor: "text-emerald-600",
      bgColor: "bg-emerald-50",
    },
    {
      id: "users",
      label: "Kelola User",
      description: "Manajemen akun pengguna dan hak akses sistem",
      icon: User,
      color: "from-slate-500 to-gray-600",
      textColor: "text-slate-600",
      bgColor: "bg-slate-50",
    },
    {
      id: "branding",
      label: "Branding & Kop Surat",
      description: "Kustomisasi logo, nama instansi, subtitle, & kop surat laporan",
      icon: Settings,
      color: "from-blue-500 to-indigo-500",
      textColor: "text-blue-600",
      bgColor: "bg-blue-50",
    },
  ];

  // Role-based menu filtering:
  // - Akun Guru: ONLY Menu Khusus Guru (Absen Harian, Leger Nilai, Nilai Siswa)
  // - Admin Utama: ALL menus visible
  const visibleMenuItems = isGuru
    ? TEACHER_ALLOWED_IDS.map((id) => menuItems.find((item) => item.id === id)).filter(
        (item): item is (typeof menuItems)[number] => Boolean(item)
      )
    : menuItems;

  return (
    <div className="w-full space-y-4">
      
      {/* Logged in Admin / Guru Header Info Bar */}
      {adminUser && (
        <div
          className={`text-white p-3.5 sm:p-4 rounded-2xl shadow-sm border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print ${
            isGuru
              ? "bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 border-emerald-800"
              : "bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 border-blue-800"
          }`}
        >
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-400/30">
              {isGuru ? <GraduationCap className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-xs sm:text-sm text-white">{adminUser.nama}</span>
                <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-mono px-2 py-0.5 rounded-md border border-emerald-500/30 font-bold uppercase">
                  {isGuru ? "Menu Khusus Guru" : adminUser.role}
                </span>
              </div>
              <p className="text-[11px] text-blue-100/80 mt-0.5">
                {isGuru
                  ? `Sesi Guru Aktif • Akses Khusus: Absen Harian, Leger Nilai & Nilai Siswa (Username: ${adminUser.username})`
                  : `Sesi Admin Utama Aktif • Semua Menu Terbuka (Username: ${adminUser.username})`}
              </p>
            </div>
          </div>

          {onLogout && (
            <button
              onClick={onLogout}
              className="bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/30 hover:border-rose-400 font-semibold text-xs py-1.5 px-3 rounded-xl transition flex items-center gap-1.5 cursor-pointer ml-auto sm:ml-0"
            >
              <LogOut className="h-3.5 w-3.5 text-rose-400" />
              <span>{isGuru ? "Keluar Portal Guru" : "Kunci / Logout Admin"}</span>
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 items-start w-full relative">
      
      {/* Mobile/Tablet Menu Trigger Bar - Hidden on Desktop (lg) */}
      <div className="lg:hidden w-full bg-white p-3.5 sm:p-4 rounded-2xl border border-gray-100 shadow-sm space-y-3 no-print">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-gradient-to-tr from-emerald-500 to-teal-600 text-white rounded-xl shadow-md">
              {isGuru ? <GraduationCap className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
            </div>
            <div>
              <h2 className="font-display font-bold text-gray-800 text-xs sm:text-sm">
                {isGuru ? "Menu Khusus Guru" : "Panel Kontrol Admin"}
              </h2>
              <p className="text-[10px] text-gray-400">
                {isGuru ? "Absen Harian, Leger Nilai & Nilai Siswa" : "Pilih modul administrasi"}
              </p>
            </div>
          </div>
          
          <button
            onClick={() => setShowMenuDrawer(true)}
            className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold py-1.5 px-3 rounded-xl transition flex items-center gap-1 cursor-pointer"
          >
            <span>Semua ({visibleMenuItems.length})</span>
            <ChevronRight className="h-3 w-3 rotate-90" />
          </button>
        </div>

        {/* Scrollable Horizontal Sub-menu Pill Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 scrollbar-none">
          {visibleMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = adminTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setAdminTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 border ${
                  isActive
                    ? isGuru
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                      : "bg-blue-600 text-white border-blue-600 shadow-xs"
                    : "bg-gray-50 hover:bg-gray-100 text-gray-700 border-gray-200"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${isActive ? "text-white" : "text-gray-500"}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating Menu Drawer / Overlay for mobile and tablet */}
      {showMenuDrawer && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center z-50 p-4 no-print animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-5 sm:p-6 w-full max-w-md max-h-[85vh] overflow-y-auto shadow-2xl border border-gray-100 relative animate-in fade-in zoom-in-95 duration-200">
            
            {/* Close button */}
            <button
              onClick={() => setShowMenuDrawer(false)}
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-xl transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center space-x-3 pb-3 border-b border-gray-100">
              <div className="p-2 bg-gradient-to-tr from-emerald-500 to-teal-600 text-white rounded-xl shadow-md">
                {isGuru ? <GraduationCap className="h-5 w-5" /> : <Shield className="h-5 w-5" />}
              </div>
              <div>
                <h2 className="font-display font-bold text-gray-900 text-sm">
                  {isGuru ? "Menu Khusus Guru" : "Panel Kontrol Admin"}
                </h2>
                <p className="text-[10px] text-gray-400">
                  {isGuru ? "Pilih menu khusus guru" : "Silakan pilih menu administrasi"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-2">
              {visibleMenuItems.map((item) => {
                const Icon = item.icon;
                const isActive = adminTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setAdminTab(item.id);
                      setShowMenuDrawer(false);
                    }}
                    className={`flex items-start space-x-3 p-3 rounded-xl text-left transition-all duration-200 cursor-pointer border ${
                      isActive
                        ? "bg-blue-50 border-blue-200 shadow-xs"
                        : "hover:bg-gray-50 border-transparent"
                    }`}
                  >
                    <div className={`p-2 rounded-lg transition-colors ${
                      isActive ? "bg-blue-600 text-white shadow-xs" : "bg-gray-50 text-gray-500"
                    }`}>
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div className="flex-grow min-w-0">
                      <div className={`text-xs font-bold transition-colors ${
                        isActive ? "text-blue-900 font-extrabold" : "text-gray-700"
                      }`}>
                        {item.label}
                      </div>
                      <p className="text-[10px] text-gray-400 font-light mt-0.5 leading-snug">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sidebar Navigation - Sticky/Visible on Desktop (lg), Hidden on Mobile/Tablet */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4 no-print">
        <div className="flex items-center space-x-3 pb-4 border-b border-gray-100">
          <div className="p-2 bg-gradient-to-tr from-emerald-500 to-teal-600 text-white rounded-xl shadow-md">
            {isGuru ? <GraduationCap className="h-5 w-5" /> : <Shield className="h-5 w-5" />}
          </div>
          <div>
            <h2 className="font-display font-bold text-gray-800 text-sm sm:text-base">
              {isGuru ? "Menu Khusus Guru" : "Panel Kontrol Admin"}
            </h2>
            <p className="text-[10px] sm:text-xs text-gray-400 font-light">
              {isGuru ? "Portal khusus tugas guru" : "Kelola administrasi sekolah"}
            </p>
          </div>
        </div>

        {/* Desktop Vertical Menu */}
        <nav className="flex flex-col space-y-1">
          {visibleMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = adminTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setAdminTab(item.id)}
                className={`group flex items-start space-x-3 p-3 rounded-xl text-left transition-all duration-200 cursor-pointer ${
                  isActive
                    ? isGuru
                      ? "bg-gradient-to-r from-emerald-50 to-teal-50 border-l-4 border-emerald-600 shadow-sm"
                      : "bg-gradient-to-r from-blue-50 to-indigo-50 border-l-4 border-blue-600 shadow-sm"
                    : "hover:bg-gray-50 border-l-4 border-transparent"
                }`}
              >
                <div className={`p-2 rounded-lg transition-colors ${
                  isActive
                    ? isGuru
                      ? "bg-white text-emerald-600 shadow-sm"
                      : "bg-white text-blue-600 shadow-sm"
                    : "bg-gray-50 text-gray-400 group-hover:bg-gray-100 group-hover:text-gray-600"
                }`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-grow min-w-0">
                  <div className={`text-xs font-bold transition-colors ${
                    isActive
                      ? isGuru
                        ? "text-emerald-900 font-extrabold"
                        : "text-blue-900 font-extrabold"
                      : "text-gray-700 group-hover:text-gray-900"
                  }`}>
                    {item.label}
                  </div>
                  <p className="text-[10px] text-gray-400 font-light mt-0.5 leading-snug truncate">
                    {item.description}
                  </p>
                </div>
                <ChevronRight className={`h-3 w-3 self-center text-gray-400 transition-transform ${
                  isActive ? "translate-x-0.5 text-blue-500 font-bold" : "opacity-0 group-hover:opacity-100"
                }`} />
              </button>
            );
          })}
        </nav>

        {/* Dynamic Quick Info Widget */}
        <div className="bg-gradient-to-br from-slate-50 to-gray-50/50 p-4 rounded-xl border border-gray-100 text-[11px] text-gray-500">
          <div className="flex items-center gap-1.5 font-bold text-gray-700 mb-1.5">
            <Info className="h-3.5 w-3.5 text-blue-500" />
            <span>{isGuru ? "Informasi Portal Guru" : "Informasi Database"}</span>
          </div>
          <p className="font-light leading-normal">
            {isGuru
              ? "Portal khusus guru untuk mencatat absensi harian siswa, menginput nilai siswa, dan melihat leger nilai kelas."
              : "Gunakan fitur ini untuk konfigurasi sistem, data referensi master, penilaian, dan administrasi guru piket."}
          </p>
          <div className="mt-3 pt-2.5 border-t border-gray-200/60 flex justify-between text-[10px]">
            <span>Total Siswa:</span>
            <span className="font-bold text-gray-700">{students.length} Siswa</span>
          </div>
          <div className="flex justify-between text-[10px] mt-1">
            <span>Total Jadwal/Mapel:</span>
            <span className="font-bold text-gray-700">{jadwalList.length} Entri</span>
          </div>
        </div>
      </aside>

      {/* Main Panel Output */}
      <section className="flex-grow w-full bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 lg:p-8 min-h-[500px]">
        {adminTab === "absenHarian" && (
          <AttendanceManual
            students={students}
            savedRecords={records}
            onSaveAttendance={onSaveAttendance}
            subjects={subjects}
            branding={branding}
          />
        )}

        {!isGuru && adminTab === "students" && (
          <SiswaManager
            students={students}
            onAddStudent={onAddStudent}
            onUpdateStudent={onUpdateStudent}
            onDeleteStudent={onDeleteStudent}
            onImportStudents={onImportStudents}
            onLinkToCard={onLinkToCard}
            onRestoreMasterStudents={onRestoreMasterStudents}
            onOpenDatabaseRestore={() => setAdminTab("databaseRestore")}
            onBatchUpdateStudents={onBatchUpdateStudents}
          />
        )}

        {!isGuru && adminTab === "kartuQR" && (
          <KartuQRSiswaManager
            students={students}
            branding={branding}
            initialSelectedStudent={selectedStudentForCard}
          />
        )}

        {!isGuru && adminTab === "rekapSiswa" && (
          <AttendanceReport
            students={students}
            records={records}
            onDeleteRecord={onDeleteRecord}
            subjects={subjects}
            branding={branding}
            initialSubTab="rekap_bulanan"
            onNavigateToRestore={() => setAdminTab("databaseRestore")}
            onRecordsUpdated={onRecordsUpdated}
          />
        )}

        {!isGuru && adminTab === "databaseRestore" && (
          <DatabaseRestoreManager
            students={students}
            records={records}
            onRecordsUpdated={(newRecords) => {
              if (onRecordsUpdated) onRecordsUpdated(newRecords);
            }}
            onStudentsUpdated={(newStudents) => {
              if (onBatchUpdateStudents) onBatchUpdateStudents(newStudents);
              else onImportStudents(newStudents);
            }}
            onJadwalUpdated={(newJadwal) => {
              if (onJadwalUpdated) onJadwalUpdated(newJadwal);
            }}
            onNavigateToRekap={() => setAdminTab("rekapSiswa")}
          />
        )}

        {!isGuru && adminTab === "uangLKS" && (
          <UangLKSManager
            students={students}
            availableClasses={availableClasses}
            branding={branding}
          />
        )}

        {!isGuru && adminTab === "suratIzin" && (
          <SuratIzinManager
            students={students}
            branding={branding}
            adminUser={adminUser}
          />
        )}

        {!isGuru && adminTab === "subjects" && (
          <SubjectManager
            jadwalList={jadwalList}
            onAddJadwal={onAddJadwal}
            onUpdateJadwal={onUpdateJadwal}
            onDeleteJadwal={onDeleteJadwal}
            onDeleteMultipleJadwal={onDeleteMultipleJadwal}
            onImportJadwal={onImportJadwal}
            availableClasses={availableClasses}
            onRestoreMasterJadwal={onRestoreMasterJadwal}
          />
        )}

        {adminTab === "nilai" && (
          <NilaiManager
            students={students}
            subjects={subjects}
            availableClasses={availableClasses}
            jadwalList={jadwalList}
            adminUser={adminUser}
          />
        )}

        {adminTab === "leger" && (
          <LegerManager
            students={students}
            subjects={subjects}
            availableClasses={availableClasses}
            jadwalList={jadwalList}
          />
        )}

        {!isGuru && adminTab === "perlengkapanUAS" && (
          <PerlengkapanUASManager
            students={students}
            availableClasses={availableClasses}
            jadwalList={jadwalList}
            branding={branding}
          />
        )}

        {!isGuru && adminTab === "kelulusan" && (
          <KelulusanManager
            students={students}
            subjects={subjects}
            availableClasses={availableClasses}
            jadwalList={jadwalList}
            branding={branding}
            adminUser={adminUser}
          />
        )}

        {!isGuru && adminTab === "dataGuru" && (
          <AbsenGuruManager jadwalList={jadwalList} forceTab="data" hideHeaderTabs={true} />
        )}

        {!isGuru && adminTab === "rekapGuru" && (
          <AbsenGuruManager jadwalList={jadwalList} forceTab="rekap" hideHeaderTabs={true} />
        )}

        {!isGuru && adminTab === "gajiGuru" && (
          <GajiGuruManager branding={branding} />
        )}

        {!isGuru && adminTab === "users" && (
          <UserManager jadwalList={jadwalList} />
        )}

        {!isGuru && adminTab === "branding" && (
          <BrandingManager branding={branding} onUpdateBranding={onUpdateBranding} />
        )}
      </section>
    </div>
    </div>
  );
}
