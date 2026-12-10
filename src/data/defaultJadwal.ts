import { Jadwal } from "../types";

/**
 * Official Master Schedule / Timetable for SMK Al-Mu'allam
 * Covering all 5 classes (X-A, XI-A, XI-B, XII-A, XII-B) with the complete
 * curriculum (11-12 subjects per class) and authentic SMK Al-Mu'allam faculty.
 */
export const MASTER_SMK_JADWAL: Jadwal[] = [
  // ==========================================
  // Kelas X-A (Fase E - 11 Mata Pelajaran)
  // Wali Kelas: Quddus, S.Kom
  // ==========================================
  {
    id: "jadwal_xa_1",
    mataPelajaran: "Pendidikan Agama Islam dan Budi Pekerti",
    guru: "K. Nor Kholis",
    istilah: "Senin, Jam 1-3",
    kelas: "X-A",
  },
  {
    id: "jadwal_xa_2",
    mataPelajaran: "Pendidikan Pancasila (PPKn)",
    guru: "Abd Syakur, S.H",
    istilah: "Senin, Jam 4-5",
    kelas: "X-A",
  },
  {
    id: "jadwal_xa_3",
    mataPelajaran: "Dasar-Dasar TKJ",
    guru: "Suadi, S.Pd",
    istilah: "Selasa, Jam 1-4",
    kelas: "X-A",
  },
  {
    id: "jadwal_xa_4",
    mataPelajaran: "Bahasa Indonesia",
    guru: "Muhtar, S.Pd",
    istilah: "Selasa, Jam 5-8",
    kelas: "X-A",
  },
  {
    id: "jadwal_xa_5",
    mataPelajaran: "Matematika",
    guru: "Moh. Rois, S.Pd",
    istilah: "Rabu, Jam 1-4",
    kelas: "X-A",
  },
  {
    id: "jadwal_xa_6",
    mataPelajaran: "Informatika & Komputer",
    guru: "Quddus, S.Kom",
    istilah: "Rabu, Jam 5-8",
    kelas: "X-A",
  },
  {
    id: "jadwal_xa_7",
    mataPelajaran: "Bahasa Inggris",
    guru: "Abil Faraj Asfahani, S.Pd",
    istilah: "Kamis, Jam 1-3",
    kelas: "X-A",
  },
  {
    id: "jadwal_xa_8",
    mataPelajaran: "Proyek IPAS",
    guru: "Akh. Taufiq Hidayat, S.Si",
    istilah: "Kamis, Jam 4-7",
    kelas: "X-A",
  },
  {
    id: "jadwal_xa_9",
    mataPelajaran: "Pendidikan Jasmani, Olahraga & Kesehatan (PJOK)",
    guru: "Sugianto, S.Pd",
    istilah: "Sabtu, Jam 1-3",
    kelas: "X-A",
  },
  {
    id: "jadwal_xa_10",
    mataPelajaran: "Sejarah Indonesia",
    guru: "Abd Syakur, S.H",
    istilah: "Sabtu, Jam 4-5",
    kelas: "X-A",
  },
  {
    id: "jadwal_xa_11",
    mataPelajaran: "Seni Budaya & Muatan Lokal",
    guru: "Sahrullah, S.Hum",
    istilah: "Minggu, Jam 1-3",
    kelas: "X-A",
  },

  // ==========================================
  // Kelas XI-A (Fase F - 12 Mata Pelajaran)
  // Wali Kelas: Akh. Taufiq Hidayat, S.Si
  // ==========================================
  {
    id: "jadwal_xia_1",
    mataPelajaran: "Administrasi Infrastruktur Jaringan (AIJ)",
    guru: "Darul Ulum, S.Kom",
    istilah: "Senin, Jam 1-4",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_2",
    mataPelajaran: "Dasar-Dasar TKJ",
    guru: "Akh. Taufiq Hidayat, S.Si",
    istilah: "Senin, Jam 5-8",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_3",
    mataPelajaran: "Teknologi Layanan Jaringan (TLJ)",
    guru: "Moh. Ma'ruf, ST",
    istilah: "Selasa, Jam 1-4",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_4",
    mataPelajaran: "Administrasi Sistem Jaringan (ASJ)",
    guru: "Syaiful Bahar, S.Hum",
    istilah: "Selasa, Jam 5-8",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_5",
    mataPelajaran: "Bahasa Indonesia",
    guru: "Muhtar, S.Pd",
    istilah: "Rabu, Jam 1-4",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_6",
    mataPelajaran: "Teknologi Jaringan Berbasis Luas (WAN)",
    guru: "Iman Zaka Andrian, S.Kom",
    istilah: "Rabu, Jam 5-8",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_7",
    mataPelajaran: "Matematika",
    guru: "Moh. Rois, S.Pd",
    istilah: "Kamis, Jam 1-3",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_8",
    mataPelajaran: "Bahasa Inggris",
    guru: "Abil Faraj Asfahani, S.Pd",
    istilah: "Kamis, Jam 4-6",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_9",
    mataPelajaran: "Pendidikan Agama & Budi Pekerti",
    guru: "K. Nor Kholis",
    istilah: "Sabtu, Jam 1-3",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_10",
    mataPelajaran: "Pendidikan Pancasila (PPKn)",
    guru: "Abd Syakur, S.H",
    istilah: "Sabtu, Jam 4-5",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_11",
    mataPelajaran: "Produk Kreatif & Kewirausahaan (PKK)",
    guru: "Abd Mahwi, S.E",
    istilah: "Minggu, Jam 1-4",
    kelas: "XI-A",
  },
  {
    id: "jadwal_xia_12",
    mataPelajaran: "Pendidikan Jasmani, Olahraga & Kesehatan (PJOK)",
    guru: "Sugianto, S.Pd",
    istilah: "Minggu, Jam 5-7",
    kelas: "XI-A",
  },

  // ==========================================
  // Kelas XI-B (Fase F - 12 Mata Pelajaran)
  // Wali Kelas: Syaiful Bahar, S.Hum
  // ==========================================
  {
    id: "jadwal_xib_1",
    mataPelajaran: "Pendidikan Agama Islam dan Budi Pekerti",
    guru: "K. Nor Kholis",
    istilah: "Senin, Jam 1-3",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_2",
    mataPelajaran: "Pendidikan Pancasila (PPKn)",
    guru: "Abd Syakur, S.H",
    istilah: "Senin, Jam 4-5",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_3",
    mataPelajaran: "Bahasa Indonesia",
    guru: "Muhtar, S.Pd",
    istilah: "Selasa, Jam 1-4",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_4",
    mataPelajaran: "Administrasi Sistem Jaringan (ASJ)",
    guru: "Syaiful Bahar, S.Hum",
    istilah: "Selasa, Jam 5-8",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_5",
    mataPelajaran: "Bahasa Inggris",
    guru: "Abil Faraj Asfahani, S.Pd",
    istilah: "Rabu, Jam 1-4",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_6",
    mataPelajaran: "Teknologi Jaringan Berbasis Luas (WAN)",
    guru: "Iman Zaka Andrian, S.Kom",
    istilah: "Rabu, Jam 5-8",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_7",
    mataPelajaran: "Teknologi Layanan Jaringan (TLJ)",
    guru: "Moh. Ma'ruf, ST",
    istilah: "Kamis, Jam 1-4",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_8",
    mataPelajaran: "Administrasi Infrastruktur Jaringan (AIJ)",
    guru: "Darul Ulum, S.Kom",
    istilah: "Kamis, Jam 5-8",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_9",
    mataPelajaran: "Matematika",
    guru: "Moh. Rois, S.Pd",
    istilah: "Sabtu, Jam 1-3",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_10",
    mataPelajaran: "Pendidikan Jasmani, Olahraga & Kesehatan (PJOK)",
    guru: "Sugianto, S.Pd",
    istilah: "Sabtu, Jam 4-6",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_11",
    mataPelajaran: "Produk Kreatif & Kewirausahaan (PKK)",
    guru: "Abd Mahwi, S.E",
    istilah: "Minggu, Jam 1-4",
    kelas: "XI-B",
  },
  {
    id: "jadwal_xib_12",
    mataPelajaran: "Muatan Lokal / Aswaja",
    guru: "Sahrullah, S.Hum",
    istilah: "Minggu, Jam 5-7",
    kelas: "XI-B",
  },

  // ==========================================
  // Kelas XII-A (Fase F Tingkat Akhir - 11 Mata Pelajaran)
  // Wali Kelas: Darul Ulum, S.Kom
  // ==========================================
  {
    id: "jadwal_xiia_1",
    mataPelajaran: "Bahasa Indonesia",
    guru: "Muhtar, S.Pd",
    istilah: "Senin, Jam 1-3",
    kelas: "XII-A",
  },
  {
    id: "jadwal_xiia_2",
    mataPelajaran: "Pendidikan Agama Islam dan Budi Pekerti",
    guru: "Halili, S.Pd.I",
    istilah: "Selasa, Jam 1-3",
    kelas: "XII-A",
  },
  {
    id: "jadwal_xiia_3",
    mataPelajaran: "Pendidikan Pancasila (PPKn)",
    guru: "Abd Syakur, S.H",
    istilah: "Selasa, Jam 4-5",
    kelas: "XII-A",
  },
  {
    id: "jadwal_xiia_4",
    mataPelajaran: "Administrasi Infrastruktur Jaringan (AIJ)",
    guru: "Darul Ulum, S.Kom",
    istilah: "Rabu, Jam 1-4",
    kelas: "XII-A",
  },
  {
    id: "jadwal_xiia_5",
    mataPelajaran: "Administrasi Sistem Jaringan (ASJ)",
    guru: "Syaiful Bahar, S.Hum",
    istilah: "Rabu, Jam 5-8",
    kelas: "XII-A",
  },
  {
    id: "jadwal_xiia_6",
    mataPelajaran: "Teknologi Layanan Jaringan (TLJ)",
    guru: "Moh. Ma'ruf, ST",
    istilah: "Kamis, Jam 1-4",
    kelas: "XII-A",
  },
  {
    id: "jadwal_xiia_7",
    mataPelajaran: "Teknologi Jaringan Berbasis Luas (WAN)",
    guru: "Iman Zaka Andrian, S.Kom",
    istilah: "Kamis, Jam 5-8",
    kelas: "XII-A",
  },
  {
    id: "jadwal_xiia_8",
    mataPelajaran: "Matematika",
    guru: "Moh. Rois, S.Pd",
    istilah: "Sabtu, Jam 1-4",
    kelas: "XII-A",
  },
  {
    id: "jadwal_xiia_9",
    mataPelajaran: "Praktik Kerja Lapangan (PKL) / Kejuruan",
    guru: "Iman Zaka Andrian, S.Kom",
    istilah: "Sabtu, Jam 5-8",
    kelas: "XII-A",
  },
  {
    id: "jadwal_xiia_10",
    mataPelajaran: "Produk Kreatif & Kewirausahaan (PKK)",
    guru: "Abd Mahwi, S.E",
    istilah: "Minggu, Jam 1-4",
    kelas: "XII-A",
  },
  {
    id: "jadwal_xiia_11",
    mataPelajaran: "Bahasa Inggris",
    guru: "Abil Faraj Asfahani, S.Pd",
    istilah: "Minggu, Jam 5-7",
    kelas: "XII-A",
  },

  // ==========================================
  // Kelas XII-B (Fase F Tingkat Akhir - 11 Mata Pelajaran)
  // Wali Kelas: Halili, S.Pd.I
  // ==========================================
  {
    id: "jadwal_xiib_1",
    mataPelajaran: "Dasa Dasar Teknik Komputer Dan Telekomonikasi",
    guru: "Halili, S.Pd.I",
    istilah: "Senin, Jam 1-4",
    kelas: "XII-B",
  },
  {
    id: "jadwal_xiib_2",
    mataPelajaran: "Bahasa Indonesia",
    guru: "Muhtar, S.Pd",
    istilah: "Senin, Jam 5-7",
    kelas: "XII-B",
  },
  {
    id: "jadwal_xiib_3",
    mataPelajaran: "Pendidikan Agama Dan  Budi Pekerti",
    guru: "Halili, S.Pd.I",
    istilah: "Selasa, Jam 1-3",
    kelas: "XII-B",
  },
  {
    id: "jadwal_xiib_4",
    mataPelajaran: "Pendidikan Pancasila (PPKn)",
    guru: "Abd Syakur, S.H",
    istilah: "Selasa, Jam 4-5",
    kelas: "XII-B",
  },
  {
    id: "jadwal_xiib_5",
    mataPelajaran: "Matematika",
    guru: "Moh. Rois, S.Pd",
    istilah: "Rabu, Jam 1-3",
    kelas: "XII-B",
  },
  {
    id: "jadwal_xiib_6",
    mataPelajaran: "Administrasi Infrastruktur Jaringan (AIJ)",
    guru: "Sahrullah, S.Hum",
    istilah: "Rabu, Jam 4-7",
    kelas: "XII-B",
  },
  {
    id: "jadwal_xiib_7",
    mataPelajaran: "Teknologi Layanan Jaringan (TLJ)",
    guru: "Moh. Ma'ruf, ST",
    istilah: "Kamis, Jam 1-4",
    kelas: "XII-B",
  },
  {
    id: "jadwal_xiib_8",
    mataPelajaran: "Teknologi Jaringan Berbasis Luas (WAN)",
    guru: "Iman Zaka Andrian, S.Kom",
    istilah: "Kamis, Jam 5-8",
    kelas: "XII-B",
  },
  {
    id: "jadwal_xiib_9",
    mataPelajaran: "Administrasi Sistem Jaringan (ASJ)",
    guru: "Syaiful Bahar, S.Hum",
    istilah: "Sabtu, Jam 1-4",
    kelas: "XII-B",
  },
  {
    id: "jadwal_xiib_10",
    mataPelajaran: "Produk Kreatif & Kewirausahaan (PKK)",
    guru: "Abd Mahwi, S.E",
    istilah: "Sabtu, Jam 5-8",
    kelas: "XII-B",
  },
  {
    id: "jadwal_xiib_11",
    mataPelajaran: "Bahasa Inggris",
    guru: "Abil Faraj Asfahani, S.Pd",
    istilah: "Minggu, Jam 5-7",
    kelas: "XII-B",
  },
];
