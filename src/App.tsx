import React, { useState, useEffect } from "react";
import { Siswa, RekorAbsen, Jadwal, AppBranding, Pengguna } from "./types";
import { syncToFirestore, subscribeToDataset, fetchDatabaseAttendance, syncDailyAttendanceToFirestore, deleteAttendanceFromServer, normalizeDateToISO } from "./services/firebaseSync";
import Header from "./components/Header";
import AdminPanel from "./components/AdminPanel";
import AttendanceManual from "./components/AttendanceManual";
import AttendanceReport from "./components/AttendanceReport";
import AbsenGuruManager from "./components/AbsenGuruManager";
import NilaiManager from "./components/NilaiManager";
import AdminLoginModal from "./components/AdminLoginModal";
import { DEFAULT_BRANDING } from "./components/BrandingManager";
import { Sparkles, UserCheck, Shield, Lock } from "lucide-react";

import { MASTER_SMK_STUDENTS } from "./data/defaultStudents";
import { MASTER_SMK_JADWAL } from "./data/defaultJadwal";

// Initial student database (matching full master student database of SMK Al-Mu'allam)
const DUMMY_SISWA: Siswa[] = MASTER_SMK_STUDENTS;

const DEFAULT_JADWAL: Jadwal[] = MASTER_SMK_JADWAL;

// Generate fallback records including realistic distribution of Hadir, Sakit, Izin, and Alfa
const generateDummyRecords = (): RekorAbsen[] => {
  const today = new Date().toISOString().split("T")[0];
  const list: RekorAbsen[] = [];
  MASTER_SMK_STUDENTS.slice(0, 45).forEach((s, idx) => {
    let status: "Hadir" | "Sakit" | "Izin" | "Alfa" = "Hadir";
    let ket: string | undefined = undefined;

    if (idx % 12 === 0) {
      status = "Alfa";
      ket = "Tanpa Keterangan";
    } else if (idx % 9 === 0) {
      status = "Izin";
      ket = "Keperluan Keluarga";
    } else if (idx % 7 === 0) {
      status = "Sakit";
      ket = "Demam / Sakit";
    }

    list.push(
      { tanggal: today, nis: s.nis, nama: s.nama, kelas: s.kelas, status, metode: "Manual", waktu: "07:15", jamKe: "J1", keterangan: ket },
      { tanggal: today, nis: s.nis, nama: s.nama, kelas: s.kelas, status, metode: "Manual", waktu: "09:30", jamKe: "J2", keterangan: ket },
      { tanggal: today, nis: s.nis, nama: s.nama, kelas: s.kelas, status, metode: "Manual", waktu: "11:15", jamKe: "J3", keterangan: ket }
    );
  });
  return list;
};

export default function App() {
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [students, setStudents] = useState<Siswa[]>([]);
  const [records, setRecords] = useState<RekorAbsen[]>([]);
  const [jadwalList, setJadwalList] = useState<Jadwal[]>([]);
  const [branding, setBranding] = useState<AppBranding>(DEFAULT_BRANDING);
  const [selectedStudentForCard, setSelectedStudentForCard] = useState<Siswa | null>(null);
  const [teachers, setTeachers] = useState<any[]>([]);
  
  // Admin Authentication State
  const [adminUser, setAdminUser] = useState<Pengguna | null>(null);
  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(false);

  // Load active admin session from localStorage
  useEffect(() => {
    const savedSession = localStorage.getItem("smk_admin_session");
    if (savedSession) {
      try {
        setAdminUser(JSON.parse(savedSession));
      } catch (e) {
        console.error("Error loading smk_admin_session:", e);
      }
    }
  }, []);

  const handleAdminLoginSuccess = (user: Pengguna) => {
    setAdminUser(user);
    localStorage.setItem("smk_admin_session", JSON.stringify(user));
    setShowAdminLoginModal(false);
    setActiveTab("admin");
  };

  const handleAdminLogout = () => {
    setAdminUser(null);
    localStorage.removeItem("smk_admin_session");
    if (activeTab === "admin") {
      setActiveTab("dashboard");
    }
  };

  // Sync teachers list with database in real-time
  useEffect(() => {
    const handleStorageChange = () => {
      const savedTeachers = localStorage.getItem("smk_teachers_db");
      if (savedTeachers) {
        try {
          setTeachers(JSON.parse(savedTeachers));
        } catch (e) {
          console.error("Error loading teachers for synchronization:", e);
        }
      }
    };

    handleStorageChange();
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("smk_teachers_updated", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("smk_teachers_updated", handleStorageChange);
    };
  }, [activeTab]);

  // Load Initial State & Subscribe to Firestore Real-time Updates across devices
  useEffect(() => {
    const savedSiswa = localStorage.getItem("smk_siswa");
    const savedAbsen = localStorage.getItem("smk_absen");
    const savedJadwal = localStorage.getItem("smk_jadwal");
    const savedBranding = localStorage.getItem("smk_branding");

    if (savedBranding) {
      try {
        setBranding(JSON.parse(savedBranding));
      } catch (e) {
        setBranding(DEFAULT_BRANDING);
      }
    } else {
      setBranding(DEFAULT_BRANDING);
      localStorage.setItem("smk_branding", JSON.stringify(DEFAULT_BRANDING));
    }

    if (savedSiswa) {
      try {
        const parsed = JSON.parse(savedSiswa) as Siswa[];
        if (Array.isArray(parsed) && parsed.length >= 10) {
          const migrated = parsed.map((s) => {
            if (!s.namaWali || !s.kontakWali) {
              const match = MASTER_SMK_STUDENTS.find((ds) => ds.nis === s.nis);
              return {
                ...s,
                namaWali: s.namaWali || match?.namaWali || `Orang Tua / Wali ${s.nama}`,
                kontakWali: s.kontakWali || match?.kontakWali || "087850405647",
              };
            }
            return s;
          });
          setStudents(migrated);
        } else {
          setStudents(MASTER_SMK_STUDENTS);
          localStorage.setItem("smk_siswa", JSON.stringify(MASTER_SMK_STUDENTS));
        }
      } catch (e) {
        setStudents(MASTER_SMK_STUDENTS);
        localStorage.setItem("smk_siswa", JSON.stringify(MASTER_SMK_STUDENTS));
      }
    } else {
      setStudents(MASTER_SMK_STUDENTS);
      localStorage.setItem("smk_siswa", JSON.stringify(MASTER_SMK_STUDENTS));
    }

    if (savedAbsen) {
      try {
        const parsed = JSON.parse(savedAbsen);
        if (Array.isArray(parsed)) {
          setRecords(parsed);
        } else {
          setRecords([]);
        }
      } catch (e) {
        setRecords([]);
      }
    } else {
      setRecords([]);
    }

    // Direct live fetch from Firestore database assembling all chunks (guarantees cross-device availability)
    fetchDatabaseAttendance()
      .then((res) => {
        if (res.records && res.records.length > 0) {
          setRecords((prevRecords) => {
            const map = new Map<string, RekorAbsen>();
            // 1. Seed with authoritative database records
            res.records.forEach((r) => {
              const iso = normalizeDateToISO(r.tanggal);
              const k = `${iso}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
              map.set(k, { ...r, tanggal: iso });
            });
            // 2. Only merge in local records if they have an active updatedAt timestamp newer than database
            prevRecords.forEach((r) => {
              const iso = normalizeDateToISO(r.tanggal);
              const k = `${iso}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
              const dbRec = map.get(k);
              if (!dbRec) {
                if (r.updatedAt) {
                  map.set(k, { ...r, tanggal: iso });
                }
              } else {
                const prevTs = typeof r.updatedAt === "number" ? r.updatedAt : (r.updatedAt ? new Date(r.updatedAt).getTime() : 0);
                const dbTs = typeof dbRec.updatedAt === "number" ? dbRec.updatedAt : (dbRec.updatedAt ? new Date(dbRec.updatedAt).getTime() : 0);
                if (prevTs > dbTs) {
                  map.set(k, { ...dbRec, ...r, tanggal: iso });
                }
              }
            });
            const merged = Array.from(map.values());
            try {
              localStorage.setItem("smk_absen", JSON.stringify(merged));
            } catch (storageErr) {
              // LocalStorage quota may be exceeded for large chunks, state holds complete data
            }
            return merged;
          });
        }
      })
      .catch((err) => {
        console.warn("Could not load initial full attendance database:", err);
      });

    const isV2Migrated = localStorage.getItem("smk_jadwal_migrated_v2");
    if (savedJadwal) {
      try {
        const parsed = JSON.parse(savedJadwal) as Jadwal[];
        const hasDummy = Array.isArray(parsed) && parsed.some((j) => j.kelas?.includes("PPLG") || j.guru?.includes("Budi"));
        if (!isV2Migrated && (!Array.isArray(parsed) || parsed.length < 50 || hasDummy)) {
          const masterKeys = new Set(MASTER_SMK_JADWAL.map((m) => `${m.kelas}_${m.mataPelajaran.toLowerCase().trim()}`));
          const customEntries = Array.isArray(parsed) ? parsed.filter((p) => !hasDummy && !masterKeys.has(`${p.kelas}_${p.mataPelajaran.toLowerCase().trim()}`)) : [];
          const completeJadwal = [...MASTER_SMK_JADWAL, ...customEntries];
          setJadwalList(completeJadwal);
          saveJadwalToStorage(completeJadwal);
          localStorage.setItem("smk_jadwal_migrated_v2", "true");
        } else if (hasDummy) {
          setJadwalList(MASTER_SMK_JADWAL);
          saveJadwalToStorage(MASTER_SMK_JADWAL);
          localStorage.setItem("smk_jadwal_migrated_v2", "true");
        } else if (Array.isArray(parsed)) {
          setJadwalList(parsed);
          localStorage.setItem("smk_jadwal_migrated_v2", "true");
        }
      } catch (e) {
        setJadwalList(MASTER_SMK_JADWAL);
        saveJadwalToStorage(MASTER_SMK_JADWAL);
        localStorage.setItem("smk_jadwal_migrated_v2", "true");
      }
    } else {
      setJadwalList(MASTER_SMK_JADWAL);
      saveJadwalToStorage(MASTER_SMK_JADWAL);
      localStorage.setItem("smk_jadwal_migrated_v2", "true");
    }

    // Subscribe to real-time Firestore listeners for multi-device live sync
    const unsubStudents = subscribeToDataset("smk_siswa", (data) => {
      if (Array.isArray(data)) {
        if (data.length >= 10) {
          setStudents(data);
        } else if (data.length > 0 && data.length < 10) {
          // Auto-heal: If data has only dummy entries (<10), restore MASTER_SMK_STUDENTS
          const existingNisSet = new Set(data.map((s) => s.nis));
          const missingMaster = MASTER_SMK_STUDENTS.filter((m) => !existingNisSet.has(m.nis));
          const merged = [...data, ...missingMaster];
          setStudents(merged);
          syncToFirestore("smk_siswa", merged);
        } else {
          setStudents(MASTER_SMK_STUDENTS);
          syncToFirestore("smk_siswa", MASTER_SMK_STUDENTS);
        }
      }
    });

    const unsubRecords = subscribeToDataset("smk_absen", (data) => {
      if (Array.isArray(data) && data.length > 0) {
        setRecords((prevRecords) => {
          const map = new Map<string, RekorAbsen>();
          // 1. Existing records in current state
          prevRecords.forEach((r) => {
            const iso = normalizeDateToISO(r.tanggal);
            const k = `${iso}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
            map.set(k, { ...r, tanggal: iso });
          });
          // 2. Incoming remote updates from another device or cloud
          data.forEach((r) => {
            const iso = normalizeDateToISO(r.tanggal);
            const k = `${iso}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
            const existing = map.get(k);
            if (!existing) {
              map.set(k, { ...r, tanggal: iso });
            } else {
              const prevTs = typeof existing.updatedAt === "number" ? existing.updatedAt : (existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0);
              const remoteTs = typeof r.updatedAt === "number" ? r.updatedAt : (r.updatedAt ? new Date(r.updatedAt).getTime() : 0);
              if (remoteTs >= prevTs) {
                map.set(k, { ...existing, ...r, tanggal: iso });
              }
            }
          });
          const merged = Array.from(map.values());
          try {
            localStorage.setItem("smk_absen", JSON.stringify(merged));
          } catch (storageErr) {}
          return merged;
        });
      }
    });

    const unsubJadwal = subscribeToDataset("smk_jadwal", (data) => {
      if (Array.isArray(data)) {
        const hasDummy = data.some((j: Jadwal) => j.kelas?.includes("PPLG") || j.guru?.includes("Budi"));
        if (hasDummy) {
          setJadwalList(MASTER_SMK_JADWAL);
          syncToFirestore("smk_jadwal", MASTER_SMK_JADWAL);
          try {
            localStorage.setItem("smk_jadwal", JSON.stringify(MASTER_SMK_JADWAL));
          } catch (e) {}
        } else {
          setJadwalList(data);
          try {
            localStorage.setItem("smk_jadwal", JSON.stringify(data));
          } catch (e) {}
        }
      }
    });

    const unsubBranding = subscribeToDataset("smk_branding", (data) => {
      if (data && typeof data === "object") setBranding(data);
    });

    const unsubTeachers = subscribeToDataset("smk_teachers_db", (data) => {
      if (Array.isArray(data)) setTeachers(data);
    });

    return () => {
      unsubStudents();
      unsubRecords();
      unsubJadwal();
      unsubBranding();
      unsubTeachers();
    };
  }, []);

  // Helper to clean name for fuzzy comparison
  const cleanString = (str?: string) => {
    if (!str) return "";
    return str.toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .replace(/(spd|mpd|skom|mt|ma|se|sspd|sh|si|ssi|pak|bu|ms|mr)$/g, "");
  };

  // Dynamically resolve/link schedules with the latest teacher database (memoized)
  const linkedJadwalList = React.useMemo(() => {
    if (!jadwalList || !jadwalList.length) return [];
    
    // Quick lookup map for exact name matches
    const teacherNameMap = new Map<string, string>();
    teachers.forEach((t) => {
      if (t.nama) {
        teacherNameMap.set(t.nama.toLowerCase().trim(), t.nama);
      }
    });

    return jadwalList.map((item) => {
      const gCleanKey = item.guru ? item.guru.toLowerCase().trim() : "";
      if (gCleanKey && teacherNameMap.has(gCleanKey)) {
        return {
          ...item,
          guru: teacherNameMap.get(gCleanKey)!,
        };
      }

      const itemGuruClean = cleanString(item.guru);
      if (itemGuruClean) {
        const matchedTeacher = teachers.find((t) => {
          const tNamaClean = cleanString(t.nama);
          return tNamaClean && (tNamaClean.includes(itemGuruClean) || itemGuruClean.includes(tNamaClean));
        });

        if (matchedTeacher) {
          return {
            ...item,
            guru: matchedTeacher.nama,
          };
        }
      }

      return item;
    });
  }, [jadwalList, teachers]);

  // Dynamically derive unique subject names for attendance components
  const subjects: string[] = React.useMemo(() => {
    return [...new Set<string>(linkedJadwalList.map((j) => j.mataPelajaran).filter(Boolean))];
  }, [linkedJadwalList]);

  // Get dynamic unique classes from student lists
  const availableClasses: string[] = React.useMemo(() => {
    return [...new Set<string>(students.map((s) => s.kelas).filter(Boolean))].sort();
  }, [students]);

  // Sync state helpers to update local storage and Firestore real-time database
  const saveStudentsToStorage = (newStudents: Siswa[]) => {
    setStudents(newStudents);
    syncToFirestore("smk_siswa", newStudents);
  };

  const saveRecordsToStorage = (newRecords: RekorAbsen[]) => {
    setRecords(newRecords);
    syncToFirestore("smk_absen", newRecords);
  };

  const handleUpdateBranding = (newBranding: AppBranding) => {
    setBranding(newBranding);
    syncToFirestore("smk_branding", newBranding);
  };

  const saveJadwalToStorage = (newJadwal: Jadwal[]) => {
    setJadwalList(newJadwal);
    try {
      localStorage.setItem("smk_jadwal", JSON.stringify(newJadwal));
    } catch (e) {}
    syncToFirestore("smk_jadwal", newJadwal);
  };

  // Add a new student
  const handleAddStudent = (newStudent: Siswa) => {
    setStudents((prevStudents) => {
      const updated = [...prevStudents.filter((s) => s.nis !== newStudent.nis), newStudent];
      saveStudentsToStorage(updated);
      return updated;
    });
  };

  // Import multiple students from Excel
  const handleImportStudents = (importedStudents: Siswa[]) => {
    setStudents((prevStudents) => {
      const existingNisSet = new Set(prevStudents.map((s) => s.nis));
      const filteredNew = importedStudents.filter((s) => !existingNisSet.has(s.nis));
      const updated = [...prevStudents, ...filteredNew];
      saveStudentsToStorage(updated);
      return updated;
    });
  };

  // Mass Edit (Batch Update) students via Excel with fixed NIS key
  // Adjusts: nama, kelas, tempatLahir, alamat, ayah / ibu / wali, etc.
  const handleBatchUpdateStudents = (updatedStudentsList: Siswa[]) => {
    setStudents((prevStudents) => {
      const updateMap = new Map<string, Siswa>();
      updatedStudentsList.forEach((s) => updateMap.set(s.nis.trim(), s));

      const updatedList = prevStudents.map((s) => {
        const update = updateMap.get(s.nis.trim());
        if (update) {
          return {
            ...s,
            nama: update.nama || s.nama,
            kelas: update.kelas || s.kelas,
            tempatLahir: update.tempatLahir !== undefined ? update.tempatLahir : s.tempatLahir,
            tanggalLahir: update.tanggalLahir !== undefined ? update.tanggalLahir : s.tanggalLahir,
            alamat: update.alamat !== undefined ? update.alamat : s.alamat,
            namaAyah: update.namaAyah !== undefined ? update.namaAyah : s.namaAyah,
            namaIbu: update.namaIbu !== undefined ? update.namaIbu : s.namaIbu,
            namaWali: update.namaWali !== undefined ? update.namaWali : s.namaWali,
            kontakWali: update.kontakWali !== undefined ? update.kontakWali : s.kontakWali,
            nisn: update.nisn !== undefined ? update.nisn : s.nisn,
          };
        }
        return s;
      });

      // Also append any new students from the import if their NIS wasn't in prevStudents
      const existingNisSet = new Set(prevStudents.map((s) => s.nis.trim()));
      const brandNew = updatedStudentsList.filter((s) => !existingNisSet.has(s.nis.trim()));
      const finalList = [...updatedList, ...brandNew];

      saveStudentsToStorage(finalList);

      // Reconcile and synchronize names and classes in attendance records
      setRecords((prevRecords) => {
        let recordsChanged = false;
        const updatedRecords = prevRecords.map((r) => {
          const studentUpdate = updateMap.get(r.nis.trim());
          if (studentUpdate && (studentUpdate.nama !== r.nama || studentUpdate.kelas !== r.kelas)) {
            recordsChanged = true;
            return {
              ...r,
              nama: studentUpdate.nama || r.nama,
              kelas: studentUpdate.kelas || r.kelas,
            };
          }
          return r;
        });
        if (recordsChanged) {
          saveRecordsToStorage(updatedRecords);
          return updatedRecords;
        }
        return prevRecords;
      });

      return finalList;
    });
  };

  // Update existing student details
  const handleUpdateStudent = (index: number, updatedStudent: Siswa, originalNis?: string) => {
    setStudents((prevStudents) => {
      const searchNis = originalNis || updatedStudent.nis;
      let targetIndex = prevStudents.findIndex((s) => s.nis === searchNis);
      if (targetIndex === -1 && index >= 0 && index < prevStudents.length) {
        targetIndex = index;
      }

      let updatedList: Siswa[];
      let originalStudent: Siswa | undefined;

      if (targetIndex !== -1) {
        originalStudent = prevStudents[targetIndex];
        updatedList = [...prevStudents];
        updatedList[targetIndex] = updatedStudent;
      } else {
        updatedList = [...prevStudents, updatedStudent];
      }

      saveStudentsToStorage(updatedList);

      // Cascade name/class edits down into the attendance records as well
      if (originalStudent && (originalStudent.nis !== updatedStudent.nis || originalStudent.nama !== updatedStudent.nama || originalStudent.kelas !== updatedStudent.kelas)) {
        setRecords((prevRecords) => {
          const updatedRecords = prevRecords.map((record) => {
            if (record.nis === originalStudent!.nis || record.nis === searchNis) {
              return {
                ...record,
                nis: updatedStudent.nis,
                nama: updatedStudent.nama,
                kelas: updatedStudent.kelas,
              };
            }
            return record;
          });
          saveRecordsToStorage(updatedRecords);
          return updatedRecords;
        });
      }

      return updatedList;
    });
  };

  // Delete student and their records
  const handleDeleteStudent = (index: number) => {
    setStudents((prevStudents) => {
      if (index < 0 || index >= prevStudents.length) return prevStudents;
      const studentToDelete = prevStudents[index];
      const updatedList = prevStudents.filter((_, idx) => idx !== index);
      saveStudentsToStorage(updatedList);

      // Delete attendance history as well to keep data clean
      if (studentToDelete) {
        setRecords((prevRecords) => {
          const updatedRecords = prevRecords.filter((r) => r.nis !== studentToDelete.nis);
          saveRecordsToStorage(updatedRecords);
          return updatedRecords;
        });
      }

      return updatedList;
    });
  };

  // Add a new schedule (Jadwal)
  const handleAddJadwal = (newJadwal: Omit<Jadwal, "id">) => {
    const item: Jadwal = {
      ...newJadwal,
      id: "j_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4),
    };
    const updated = [...jadwalList, item];
    saveJadwalToStorage(updated);
  };

  // Import multiple schedules from Excel with deduplication
  const handleImportJadwal = (importedJadwal: Omit<Jadwal, "id">[]) => {
    // Existing keys set
    const existingKeys = new Set(
      jadwalList.map(
        (j) => `${j.mataPelajaran.toLowerCase().trim()}_${j.kelas.toLowerCase().trim()}_${j.istilah.toLowerCase().trim()}_${j.guru.toLowerCase().trim()}`
      )
    );

    const newItems: Jadwal[] = [];
    const seenImportKeys = new Set<string>();

    importedJadwal.forEach((j, idx) => {
      const key = `${j.mataPelajaran.toLowerCase().trim()}_${j.kelas.toLowerCase().trim()}_${j.istilah.toLowerCase().trim()}_${j.guru.toLowerCase().trim()}`;
      if (!existingKeys.has(key) && !seenImportKeys.has(key)) {
        seenImportKeys.add(key);
        newItems.push({
          ...j,
          id: "j_" + Date.now() + "_" + idx + "_" + Math.random().toString(36).substr(2, 4),
        });
      }
    });

    if (newItems.length === 0) {
      return;
    }

    const updated = [...jadwalList, ...newItems];
    saveJadwalToStorage(updated);
  };

  // Update an existing schedule (Jadwal)
  const handleUpdateJadwal = (id: string, updatedJadwal: Omit<Jadwal, "id">) => {
    const updated = jadwalList.map((j) => (j.id === id ? { ...j, ...updatedJadwal } : j));
    saveJadwalToStorage(updated);
  };

  // Delete a schedule (Jadwal)
  const handleDeleteJadwal = (id: string) => {
    setJadwalList((prev) => {
      const updated = prev.filter((j) => j.id !== id);
      saveJadwalToStorage(updated);
      return updated;
    });
  };

  // Delete multiple schedules in bulk (Hapus Masal)
  const handleDeleteMultipleJadwal = (ids: string[]) => {
    const idSet = new Set(ids);
    setJadwalList((prev) => {
      const updated = prev.filter((j) => !idSet.has(j.id));
      saveJadwalToStorage(updated);
      return updated;
    });
  };

  // Delete a specific attendance log
  const handleDeleteRecord = (tanggal: string, nis: string, mataPelajaran?: string, jamKe?: "J1" | "J2" | "J3") => {
    const isoTanggal = normalizeDateToISO(tanggal);
    const updated = records.filter(
      (r) => 
        !(
          normalizeDateToISO(r.tanggal) === isoTanggal && 
          (r.nis || "").trim() === (nis || "").trim() && 
          (r.mataPelajaran === mataPelajaran || (!r.mataPelajaran && !mataPelajaran)) &&
          (!jamKe || (r.jamKe || "J1") === jamKe)
        )
    );
    deleteAttendanceFromServer(tanggal, nis, mataPelajaran, jamKe).catch(() => {});
    saveRecordsToStorage(updated);
  };

  // Save manual/camera daily attendance list with atomic real-time merging
  const handleSaveAttendance = (newRecords: RekorAbsen[], immediate: boolean = false) => {
    setRecords((prevRecords) => {
      // Map-based deduplication guaranteeing no dropped records and latest status wins
      const recordMap = new Map<string, RekorAbsen>();
      for (let i = 0; i < prevRecords.length; i++) {
        const r = prevRecords[i];
        const k = `${normalizeDateToISO(r.tanggal)}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
        recordMap.set(k, r);
      }

      const nowTime = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
      const nowTs = Date.now();
      const recordsToPersist: RekorAbsen[] = [];

      for (let i = 0; i < newRecords.length; i++) {
        const newRec = newRecords[i];
        const iso = normalizeDateToISO(newRec.tanggal);
        const nis = (newRec.nis || "").trim();
        const targetJam = newRec.jamKe || "J1";
        const k = `${iso}_${nis}_${targetJam}`;
        const existing = recordMap.get(k);

        const mergedRec: RekorAbsen = {
          ...(existing || {}),
          ...newRec,
          tanggal: iso,
          nis,
          jamKe: targetJam,
          waktu: newRec.waktu || existing?.waktu || nowTime,
          mataPelajaran: newRec.mataPelajaran || existing?.mataPelajaran || "Umum",
          updatedAt: nowTs,
        };

        recordMap.set(k, mergedRec);
        recordsToPersist.push(mergedRec);
      }

      const updated = Array.from(recordMap.values());

      // 1. Instant sync to Firestore live document so other devices update immediately (<100ms)
      syncDailyAttendanceToFirestore(recordsToPersist).catch((err) => {
        console.warn("Live daily sync notice:", err);
      });

      // 2. Permanent archive sync to Firestore smk_absen
      syncToFirestore("smk_absen", updated, immediate);

      return updated;
    });
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50/70 font-sans antialiased text-gray-800">
      
      {/* Dynamic Navigation Header */}
      <Header 
        activeTab={activeTab} 
        setActiveTab={(tab) => {
          if (tab === "admin" && !adminUser) {
            setShowAdminLoginModal(true);
          } else {
            setActiveTab(tab);
          }
        }} 
        siswaCount={students.length} 
        branding={branding}
        adminUser={adminUser}
        onOpenAdminLogin={() => setShowAdminLoginModal(true)}
        onAdminLogout={handleAdminLogout}
      />

      {/* Main Container */}
      <main className="w-full max-w-[1600px] mx-auto px-2.5 sm:px-5 lg:px-8 xl:px-10 py-3 sm:py-6 flex-grow space-y-4 sm:space-y-6">
        
        {/* Render Tab Screens */}
        {activeTab === "dashboard" && (
          <div className="space-y-4 sm:space-y-6">
            
            {/* Class overview banner */}
            <div className="bg-white p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-3 sm:gap-4">
              <div className="space-y-1">
                <h2 className="text-base sm:text-xl font-display font-bold text-gray-800 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-amber-500 shrink-0" />
                  <span>Selamat Datang di Panel Presensi Mandiri</span>
                </h2>
                <p className="text-xs sm:text-sm font-light text-gray-500 leading-relaxed">
                  Kelola data kehadiran dan input absen harian siswa secara mandiri dan cepat.
                </p>
              </div>

              <div className="flex gap-2 w-full md:w-auto">
                <button
                  onClick={() => setActiveTab("attendance")}
                  className="w-full md:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-xs py-2 px-3.5 sm:py-2.5 sm:px-4 rounded-lg sm:rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <UserCheck className="h-4 w-4" />
                  <span>Absen Manual</span>
                </button>
              </div>
            </div>

            {/* Attendance Report & PDF Export */}
            <AttendanceReport 
              students={students} 
              records={records} 
              onDeleteRecord={handleDeleteRecord}
              onSaveAttendance={handleSaveAttendance}
              subjects={subjects}
              branding={branding}
              onNavigateToRestore={() => {
                if (!adminUser) {
                  setShowAdminLoginModal(true);
                } else {
                  setActiveTab("admin");
                }
              }}
              onRecordsUpdated={(newRecords) => saveRecordsToStorage(newRecords)}
            />
          </div>
        )}

        {activeTab === "attendance" && (
          <AttendanceManual 
            students={students} 
            savedRecords={records}
            onSaveAttendance={handleSaveAttendance} 
            subjects={subjects}
            branding={branding}
            initialSelectedStudentForCard={selectedStudentForCard}
            onClearInitialStudentForCard={() => setSelectedStudentForCard(null)}
          />
        )}

        {activeTab === "nilai" && (
          <NilaiManager
            students={students}
            subjects={subjects}
            availableClasses={availableClasses}
            jadwalList={linkedJadwalList}
            adminUser={adminUser}
          />
        )}

        {activeTab === "guru" && (
          <AbsenGuruManager jadwalList={linkedJadwalList} forceTab="absen" hideHeaderTabs={true} />
        )}

        {activeTab === "admin" && (
          <AdminPanel
            students={students}
            onAddStudent={handleAddStudent}
            onUpdateStudent={handleUpdateStudent}
            onDeleteStudent={handleDeleteStudent}
            onImportStudents={handleImportStudents}
            jadwalList={linkedJadwalList}
            onAddJadwal={handleAddJadwal}
            onUpdateJadwal={handleUpdateJadwal}
            onDeleteJadwal={handleDeleteJadwal}
            onDeleteMultipleJadwal={handleDeleteMultipleJadwal}
            onImportJadwal={handleImportJadwal}
            availableClasses={availableClasses}
            subjects={subjects}
            branding={branding}
            onUpdateBranding={handleUpdateBranding}
            onLinkToCard={(student) => {
              setSelectedStudentForCard(student);
              if (!adminUser) {
                setShowAdminLoginModal(true);
              } else {
                setActiveTab("admin");
              }
            }}
            selectedStudentForCard={selectedStudentForCard}
            records={records}
            onSaveAttendance={handleSaveAttendance}
            onDeleteRecord={handleDeleteRecord}
            onRecordsUpdated={(newRecords) => setRecords(newRecords)}
            adminUser={adminUser}
            onLogout={handleAdminLogout}
            onRestoreMasterStudents={() => saveStudentsToStorage(MASTER_SMK_STUDENTS)}
            onRestoreMasterJadwal={() => saveJadwalToStorage(MASTER_SMK_JADWAL)}
            onBatchUpdateStudents={handleBatchUpdateStudents}
            onJadwalUpdated={(newJadwal) => saveJadwalToStorage(newJadwal)}
          />
        )}

      </main>

      {/* Floating Login Modal Popup */}
      <AdminLoginModal
        isOpen={showAdminLoginModal}
        onClose={() => setShowAdminLoginModal(false)}
        onLoginSuccess={handleAdminLoginSuccess}
      />

      {/* Footer */}
      <footer className="bg-white border-t border-gray-100 py-6 text-center text-xs text-gray-400 no-print">
        <div className="w-full max-w-[1600px] mx-auto px-4">
          <p>© 2026 {branding.schoolName}. All Rights Reserved.</p>
          <p className="mt-1 font-light">{branding.appTitle}.</p>
        </div>
      </footer>

    </div>
  );
}
