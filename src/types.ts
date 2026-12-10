export type StatusKehadiran = "Hadir" | "Sakit" | "Izin" | "Alfa";

export interface Siswa {
  nis: string;
  nisn?: string;
  nama: string;
  kelas: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  alamat?: string;
  namaAyah?: string;
  namaIbu?: string;
  namaWali?: string; // Nama Orang Tua / Wali
  kontakWali?: string; // No. WhatsApp Wali (format: 628xxx atau 08xxx)
  foto?: string; // Base64 data URL for student photo
}

export interface RekorAbsen {
  tanggal: string; // format YYYY-MM-DD
  nis: string;
  nama: string;
  kelas: string;
  status: StatusKehadiran;
  metode: "Manual" | "Kamera AI" | "QR";
  waktu?: string; // Jam pencatatan
  mataPelajaran?: string; // Mata pelajaran saat absensi
  jamKe?: "J1" | "J2" | "J3"; // Sesi jam absensi (Jam 1 - Jam 3)
  keterangan?: string; // Keterangan izin/sakit/alasan
  updatedAt?: number | string; // Timestamp for atomic real-time sync & deduplication
}

export interface ObjekTerdeteksi {
  label: string;
  confidence: number;
  box_2d?: [number, number, number, number]; // [ymin, xmin, ymax, xmax]
  is_student: boolean;
  student_match?: {
    nis: string;
    nama: string;
    kelas: string;
  } | null;
}

export interface Jadwal {
  id: string;
  mataPelajaran: string;
  guru: string;
  istilah: string; // e.g. Ganjil, Jam 1-4, etc.
  kelas: string;
}

export interface HasilDeteksiAI {
  objects: ObjekTerdeteksi[];
  classroom_summary: string;
  suggestions: string;
}

export interface NilaiSiswa {
  nis: string;
  nama: string;
  kelas: string;
  mataPelajaran: string;
  minggu1: number;
  minggu2: number;
  minggu3: number;
  minggu4: number;
  uts: number;
  uas: number;
}

export interface Guru {
  nip: string;
  nama: string;
  mataPelajaran?: string;
  jenisKelamin: "Laki-laki" | "Perempuan";
  kontak?: string;
  hariMasuk?: string[]; // Hari mengajar/masuk kerja dalam seminggu
  jabatan?: string;     // Jabatan / Peran (e.g. Kepala Sekolah, Wali Kelas, Bendahara, etc.)
}

export interface RekorAbsenGuru {
  tanggal: string; // format YYYY-MM-DD
  nip: string;
  nama: string;
  status: StatusKehadiran;
  waktu?: string;
  keterangan?: string;
}

export interface Pengguna {
  id: string;
  username: string;
  nama: string;
  role: "Administrator" | "Guru" | "Piket";
  status: "Aktif" | "Nonaktif";
  password?: string;
}

export interface AppBranding {
  logoUrl: string;       // Data URL (base64) or online image URL
  schoolName: string;    // e.g. SMK Al-Mu'allam
  appTitle: string;      // e.g. Sistem Presensi Siswa Mandiri
  kopYayasan: string;    // e.g. YAYASAN AL-MU'ALLAM INFOKOM
  kopSekolah: string;    // e.g. SMK AL-MU'ALLAM
  kopNpsn: string;       // e.g. Terakreditasi B - NPSN: 69979314
  kopAlamat: string;     // e.g. Jl. Raya Sukawangi No. 5, Bekasi
  kopKontak: string;     // e.g. Telp: (021) 123456 - Email: info@smkalmuallam.sch.id
  headerBgColor?: string; // Custom header background solid or gradient (e.g. Hex or tailwind-style CSS)
  headerBgImageUrl?: string; // Custom background image URL or base64
  headerTextColor?: string; // Custom text color (e.g. Hex)
  headerOverlayOpacity?: number; // BG Image Overlay opacity (0 to 1)
  
  // Custom Card Design fields:
  cardBgColor?: string;      // Card background (color, gradient)
  cardTextColor?: string;    // Card main text color
  cardHeaderColor?: string;   // Card header background color
  cardHeaderTextColor?: string; // Card header text color
  cardBorderColor?: string;  // Card border color
  cardHidePhoto?: boolean;   // Hide/show photo option
  cardLogoSize?: number;     // Custom logo size in pixels
  cardBgImageUrl?: string;   // Base64 or URL for custom card background/design image
  cardUseOfficialKop?: boolean; // Use official centered Kop Surat layout on card
  cardHeaderCenter?: boolean;   // Center-align the header text and logo on card
  cardPhotoShape?: "circle" | "rectangle"; // Photo shape on card
}

export type MuatanKategori =
  | "Muatan Nasional"
  | "Muatan Kewilayahan"
  | "Muatan Peminatan Kejuruan";

export interface TranskripMapelItem {
  id: string;
  kategori: MuatanKategori;
  isMuatanLokal?: boolean;
  isMuatanLokalHeader?: boolean;
  noLabel?: string;
  namaMapel: string;
  nilai: number | null;
}

export type StatusKelulusan = "Lulus" | "Tidak Lulus" | "Belum Ditentukan";

export interface TranskripSiswa {
  nis: string;
  namaLengkap: string;
  nisn: string;
  tempatTanggalLahir: string;
  nomorTranskrip: string;
  nomorIjazah: string;
  tanggalKelulusan: string;
  peminatan: string;
  statusKelulusan: StatusKelulusan;
  mapelList: TranskripMapelItem[];
  updatedAt?: number;
}

export interface KelulusanConfig {
  kopYayasan: string;
  kopSekolah: string;
  kopAkreditasi: string;
  kopNpsnNss: string;
  kopAlamat: string;
  kopKontak: string;
  satuanPendidikan: string;
  npsn: string;
  prefixNomorTranskrip: string;
  suffixNomorTranskrip: string;
  defaultTanggalKelulusan: string;
  defaultPeminatan: string;
  tempatTtd: string;
  tanggalTtd: string;
  namaKepsek: string;
  nipKepsek: string;
}

export type DknKategori =
  | "MUATAN NASIONAL"
  | "MUATAN KEWILAYAHAN"
  | "MUATAN KEJURUAN (C-1)*"
  | "(C-2)*"
  | "(C-3)*";

export interface DknSubjectEntry {
  subjectId: string;
  s1: number | null;
  s2: number | null;
  s3: number | null;
  s4: number | null;
  s5: number | null;
  nilaiAkhirSekolah: number | null;
  nr: number | null;
  nusp: number | null;
  nsp: number | null;
}

export interface DknStudentRecord {
  nis: string;
  subjects: Record<string, DknSubjectEntry>;
  updatedAt?: number;
}

export interface DknConfig {
  tahunPelajaran: string;
  kabupaten: string;
  namaSekolah: string;
  npsn: string;
  kompetensiKeahlian: string;
  alamat: string;
  tempatTanggalTtd: string;
  cabdinLabel: string;
  cabdinNama: string;
  cabdinPangkat: string;
  cabdinNip: string;
  pengawasLabel: string;
  pengawasNama: string;
  pengawasPangkat: string;
  pengawasNip: string;
  kepsekLabel: string;
  kepsekNama: string;
}

export interface KelulusanDatabase {
  config: KelulusanConfig;
  transcripts: Record<string, TranskripSiswa>; // keyed by nis
  dknConfig?: DknConfig;
  dknRecords?: Record<string, DknStudentRecord>; // keyed by nis
}
