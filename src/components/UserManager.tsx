import React, { useState, useEffect, useMemo } from "react";
import {
  UserPlus,
  Edit2,
  Trash2,
  Search,
  Filter,
  ShieldAlert,
  UserCheck,
  UserX,
  Key,
  Shield,
  X,
  Eye,
  EyeOff,
  GraduationCap,
  RefreshCw,
  CheckCircle2,
  Users,
  Sparkles,
} from "lucide-react";
import { Pengguna, Guru, Jadwal } from "../types";
import { syncToFirestore, subscribeToDataset } from "../services/firebaseSync";
import { MASTER_SMK_JADWAL } from "../data/defaultJadwal";

// Default dummy users if none exist in localStorage
const DUMMY_USERS: Pengguna[] = [
  { id: "u1", username: "admin", nama: "Ahmad Junaedi, S.Kom.", role: "Administrator", status: "Aktif", password: "admin" },
  { id: "u2", username: "budi", nama: "Pak Budi, S.Kom.", role: "Guru", status: "Aktif", password: "budi" },
  { id: "u4", username: "guru", nama: "Guru Mata Pelajaran", role: "Guru", status: "Aktif", password: "guru" },
  { id: "u3", username: "retno", nama: "Bu Retno, S.Pd.", role: "Piket", status: "Aktif", password: "retno" },
];

interface UserManagerProps {
  jadwalList?: Jadwal[];
}

interface SyncedTeacherOption {
  nip: string;
  nama: string;
  jabatan: string;
  mapelList: string[];
  source: "db" | "jadwal";
}

function stripAcademicTitles(name: string): string {
  // Remove text after comma (e.g. ", S.Pd", ", M.Pd", ", S.Kom.")
  const beforeComma = name.split(",")[0] || name;
  return beforeComma
    .replace(/\b(S\.?Pd\.?I?|M\.?Pd\.?I?|S\.?Kom|M\.?Kom|S\.?Ag|S\.?E|S\.?T|M\.?T|M\.?A|S\.?Si|M\.?Si|Drs?|Dra|Prof|H|Hj|Gr)\b\.?/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTeacherCompareKey(name: string): string {
  return stripAcademicTitles(name)
    .replace(/^(pak|bapak|bpk|bu|ibu|ust|ustadz|ustadzah|ms|mr|mrs)\.?\s+/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function generateUniqueUsername(
  nama: string,
  existingUsers: Pengguna[],
  excludeUserId?: string | null,
  reservedUsernames: Set<string> = new Set()
): string {
  const withoutTitle = stripAcademicTitles(nama)
    .replace(/^(pak|bapak|bpk|bu|ibu|ust|ustadz|ustadzah|ms|mr|mrs)\.?\s+/i, "");
  let base = withoutTitle
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  if (!base) base = "guru";
  if (base.length > 20) base = base.slice(0, 20);

  const taken = new Set(
    existingUsers
      .filter((u) => !excludeUserId || u.id !== excludeUserId)
      .map((u) => u.username.trim().toLowerCase())
  );
  reservedUsernames.forEach((r) => taken.add(r.toLowerCase()));

  if (!taken.has(base)) return base;

  let counter = 2;
  while (taken.has(`${base}${counter}`)) {
    counter++;
  }
  return `${base}${counter}`;
}

export default function UserManager({ jadwalList = [] }: UserManagerProps) {
  const [users, setUsers] = useState<Pengguna[]>([]);
  const [teachersDb, setTeachersDb] = useState<Guru[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("Semua");
  const [statusFilter, setStatusFilter] = useState<string>("Semua");

  // Form State
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedTeacherKey, setSelectedTeacherKey] = useState<string>("");
  const [formData, setFormData] = useState({
    username: "",
    nama: "",
    password: "",
    role: "Guru" as "Administrator" | "Guru" | "Piket",
    status: "Aktif" as "Aktif" | "Nonaktif",
  });

  // Batch Sync Modal State
  const [showBatchSyncModal, setShowBatchSyncModal] = useState(false);
  const [batchPasswordMode, setBatchPasswordMode] = useState<"username" | "123456" | "nip">("username");
  const [selectedBatchTeachers, setSelectedBatchTeachers] = useState<Record<string, boolean>>({});

  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [userToDelete, setUserToDelete] = useState<Pengguna | null>(null);

  // Load and save users from localStorage + Firestore
  useEffect(() => {
    const saved = localStorage.getItem("smk_users");
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Pengguna[];
        let migrated = false;
        const mapped = parsed.map((user) => {
          if (!user.password) {
            migrated = true;
            return { ...user, password: user.username || "123456" };
          }
          return user;
        });
        if (migrated) {
          saveUsers(mapped);
        } else {
          setUsers(parsed);
        }
      } catch (e) {
        setUsers(DUMMY_USERS);
      }
    } else {
      setUsers(DUMMY_USERS);
      localStorage.setItem("smk_users", JSON.stringify(DUMMY_USERS));
    }

    const unsub = subscribeToDataset("smk_users", (data) => {
      if (Array.isArray(data)) setUsers(data);
    });

    return () => {
      unsub();
    };
  }, []);

  // Real-time sync with Data Guru (smk_teachers_db)
  useEffect(() => {
    const loadTeachersFromStorage = () => {
      const savedTeachers = localStorage.getItem("smk_teachers_db");
      if (savedTeachers) {
        try {
          const parsed = JSON.parse(savedTeachers);
          if (Array.isArray(parsed)) {
            setTeachersDb(parsed);
          }
        } catch (e) {
          console.error("Error parsing smk_teachers_db:", e);
        }
      }
    };

    loadTeachersFromStorage();
    window.addEventListener("smk_teachers_updated", loadTeachersFromStorage);
    window.addEventListener("storage", loadTeachersFromStorage);

    const unsubTeachers = subscribeToDataset("smk_teachers_db", (data) => {
      if (Array.isArray(data)) {
        setTeachersDb(data);
      }
    });

    return () => {
      window.removeEventListener("smk_teachers_updated", loadTeachersFromStorage);
      window.removeEventListener("storage", loadTeachersFromStorage);
      unsubTeachers();
    };
  }, []);

  const saveUsers = (newUsers: Pengguna[]) => {
    setUsers(newUsers);
    syncToFirestore("smk_users", newUsers);
  };

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // Merge teachers from smk_teachers_db + active jadwalList (with MASTER_SMK_JADWAL fallback)
  const syncedTeachers: SyncedTeacherOption[] = useMemo(() => {
    const effectiveJadwal: Jadwal[] = (() => {
      if (jadwalList && jadwalList.length > 0) return jadwalList;
      try {
        const savedJ = localStorage.getItem("smk_jadwal");
        if (savedJ) {
          const parsed = JSON.parse(savedJ);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {}
      return MASTER_SMK_JADWAL;
    })();

    // Collect subjects taught per teacher normalized key
    const subjectsByTeacher = new Map<string, Set<string>>();
    effectiveJadwal.forEach((item) => {
      const rawName = (item.guru || "").trim();
      if (!rawName || rawName === "-" || rawName.toLowerCase() === "tim pengajar") return;
      const key = normalizeTeacherCompareKey(rawName);
      if (!key) return;
      if (!subjectsByTeacher.has(key)) subjectsByTeacher.set(key, new Set());
      if (item.mataPelajaran) subjectsByTeacher.get(key)!.add(item.mataPelajaran.trim());
    });

    const teacherMap = new Map<string, SyncedTeacherOption>();

    // 1. Primary source: Data Guru (smk_teachers_db)
    teachersDb.forEach((g) => {
      const cleanName = (g.nama || "").trim();
      if (!cleanName) return;
      const key = normalizeTeacherCompareKey(cleanName) || cleanName.toLowerCase();
      if (!teacherMap.has(key)) {
        const mapelSet = subjectsByTeacher.get(key);
        teacherMap.set(key, {
          nip: g.nip || "",
          nama: cleanName,
          jabatan: g.jabatan || g.mataPelajaran || "Guru Mata Pelajaran",
          mapelList: mapelSet ? Array.from(mapelSet) : g.mataPelajaran ? [g.mataPelajaran] : [],
          source: "db",
        });
      }
    });

    // 2. Fallback / supplement: Teachers listed in Jadwal Pelajaran
    effectiveJadwal.forEach((item) => {
      const cleanName = (item.guru || "").trim();
      if (!cleanName || cleanName === "-" || cleanName.toLowerCase() === "tim pengajar") return;
      const key = normalizeTeacherCompareKey(cleanName) || cleanName.toLowerCase();
      if (!teacherMap.has(key)) {
        const mapelSet = subjectsByTeacher.get(key);
        teacherMap.set(key, {
          nip: "",
          nama: cleanName,
          jabatan: "Guru Mata Pelajaran",
          mapelList: mapelSet ? Array.from(mapelSet) : [],
          source: "jadwal",
        });
      }
    });

    return Array.from(teacherMap.values()).sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }, [teachersDb, jadwalList]);

  // Match teacher to existing user account
  const findExistingAccount = (teacherNama: string): Pengguna | undefined => {
    const exactLower = teacherNama.trim().toLowerCase();
    const normKey = normalizeTeacherCompareKey(teacherNama);
    return users.find((u) => {
      if (u.nama.trim().toLowerCase() === exactLower) return true;
      if (normKey && normalizeTeacherCompareKey(u.nama) === normKey) return true;
      return false;
    });
  };

  const { teachersWithoutAccount, teachersWithAccount } = useMemo(() => {
    const withoutAcc: SyncedTeacherOption[] = [];
    const withAcc: { teacher: SyncedTeacherOption; account: Pengguna }[] = [];

    syncedTeachers.forEach((t) => {
      const acc = findExistingAccount(t.nama);
      if (acc) {
        withAcc.push({ teacher: t, account: acc });
      } else {
        withoutAcc.push(t);
      }
    });

    return { teachersWithoutAccount: withoutAcc, teachersWithAccount: withAcc };
  }, [syncedTeachers, users]);

  const selectedTeacherObj = useMemo(() => {
    if (!selectedTeacherKey) return null;
    return syncedTeachers.find((t) => t.nama === selectedTeacherKey) || null;
  }, [selectedTeacherKey, syncedTeachers]);

  const selectedTeacherExistingAccount = useMemo(() => {
    if (!selectedTeacherObj) return null;
    return findExistingAccount(selectedTeacherObj.nama) || null;
  }, [selectedTeacherObj, users]);

  const togglePasswordVisibility = (userId: string) => {
    setVisiblePasswords((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  };

  // Reset Form
  const resetForm = () => {
    setFormData({
      username: "",
      nama: "",
      password: "",
      role: "Guru",
      status: "Aktif",
    });
    setSelectedTeacherKey("");
    setIsEditing(false);
    setEditingId(null);
    setShowForm(false);
  };

  const openAddModalForGuru = () => {
    setIsEditing(false);
    setEditingId(null);
    setSelectedTeacherKey("");
    setFormData({
      username: "",
      nama: "",
      password: "",
      role: "Guru",
      status: "Aktif",
    });
    setShowForm(true);
  };

  // Auto-fill form when picking a teacher from synced dropdown
  const handleSelectTeacher = (teacherNama: string) => {
    setSelectedTeacherKey(teacherNama);
    if (!teacherNama) return;

    const teacher = syncedTeachers.find((t) => t.nama === teacherNama);
    if (!teacher) return;

    const generatedUsername = generateUniqueUsername(teacher.nama, users, editingId);
    setFormData((prev) => ({
      ...prev,
      nama: teacher.nama,
      username: isEditing && prev.username ? prev.username : generatedUsername,
      password:
        isEditing && prev.password
          ? prev.password
          : generatedUsername,
      role: isEditing ? prev.role : "Guru",
      status: "Aktif",
    }));
  };

  // Open Batch Create Modal
  const openBatchModal = () => {
    const initialChecks: Record<string, boolean> = {};
    teachersWithoutAccount.forEach((t) => {
      initialChecks[t.nama] = true;
    });
    setSelectedBatchTeachers(initialChecks);
    setBatchPasswordMode("username");
    setShowBatchSyncModal(true);
  };

  const batchPreviewList = useMemo(() => {
    const reserved = new Set<string>();
    return teachersWithoutAccount.map((teacher) => {
      const uname = generateUniqueUsername(teacher.nama, users, null, reserved);
      reserved.add(uname);
      let pwd = uname;
      if (batchPasswordMode === "123456") {
        pwd = "123456";
      } else if (batchPasswordMode === "nip" && teacher.nip && teacher.nip.trim()) {
        pwd = teacher.nip.trim();
      }
      return {
        teacher,
        username: uname,
        password: pwd,
      };
    });
  }, [teachersWithoutAccount, users, batchPasswordMode]);

  const handleConfirmBatchCreate = () => {
    const toCreate = batchPreviewList.filter((item) => selectedBatchTeachers[item.teacher.nama]);
    if (toCreate.length === 0) {
      showNotification("error", "Pilih minimal satu guru untuk dibuatkan akun.");
      return;
    }

    const baseTime = Date.now();
    const newAccounts: Pengguna[] = toCreate.map((item, idx) => ({
      id: `u_${baseTime}_${idx}_${Math.random().toString(36).substr(2, 4)}`,
      username: item.username,
      nama: item.teacher.nama,
      password: item.password,
      role: "Guru",
      status: "Aktif",
    }));

    saveUsers([...users, ...newAccounts]);
    setShowBatchSyncModal(false);
    showNotification(
      "success",
      `Berhasil membuat ${newAccounts.length} akun Guru sekaligus dari Data Guru!`
    );
  };

  // Handle Form Submit
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.username.trim() || !formData.nama.trim()) {
      showNotification("error", "Username dan Nama Lengkap wajib diisi!");
      return;
    }

    const cleanUsername = formData.username.trim().toLowerCase();

    const isDuplicate = users.some(
      (u) => u.username.toLowerCase() === cleanUsername && (!isEditing || u.id !== editingId)
    );

    if (isDuplicate) {
      showNotification("error", `Username "${cleanUsername}" sudah digunakan!`);
      return;
    }

    if (isEditing && editingId) {
      const updated = users.map((u) =>
        u.id === editingId
          ? {
              ...u,
              username: cleanUsername,
              nama: formData.nama.trim(),
              password: formData.password.trim() || u.password || cleanUsername,
              role: formData.role,
              status: formData.status,
            }
          : u
      );
      saveUsers(updated);
      showNotification("success", "Data user berhasil diperbarui!");
    } else {
      const newUser: Pengguna = {
        id: "u_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4),
        username: cleanUsername,
        nama: formData.nama.trim(),
        password: formData.password.trim() || cleanUsername || "123456",
        role: formData.role,
        status: formData.status,
      };
      saveUsers([...users, newUser]);
      showNotification("success", `User baru "@${cleanUsername}" (${formData.nama.trim()}) berhasil ditambahkan!`);
    }

    resetForm();
  };

  // Edit Trigger
  const handleEdit = (user: Pengguna) => {
    setFormData({
      username: user.username,
      nama: user.nama,
      password: user.password || "",
      role: user.role,
      status: user.status,
    });
    const matchedTeacher = syncedTeachers.find(
      (t) =>
        t.nama.trim().toLowerCase() === user.nama.trim().toLowerCase() ||
        normalizeTeacherCompareKey(t.nama) === normalizeTeacherCompareKey(user.nama)
    );
    setSelectedTeacherKey(matchedTeacher ? matchedTeacher.nama : "");
    setEditingId(user.id);
    setIsEditing(true);
    setShowForm(true);
  };

  // Delete Trigger
  const handleDeleteClick = (user: Pengguna) => {
    setUserToDelete(user);
  };

  const confirmDelete = () => {
    if (userToDelete) {
      const updated = users.filter((u) => u.id !== userToDelete.id);
      saveUsers(updated);
      showNotification("success", `User "${userToDelete.username}" berhasil dihapus.`);
      setUserToDelete(null);
    }
  };

  // Toggle status shortcut
  const toggleStatus = (user: Pengguna) => {
    const newStatus = user.status === "Aktif" ? "Nonaktif" : "Aktif";
    const updated = users.map((u) => (u.id === user.id ? { ...u, status: newStatus as "Aktif" | "Nonaktif" } : u));
    saveUsers(updated);
    showNotification("success", `Status user ${user.username} diubah menjadi ${newStatus}.`);
  };

  // Filtered Users
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.username.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === "Semua" || u.role === roleFilter;
    const matchesStatus = statusFilter === "Semua" || u.status === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const selectedBatchCount = batchPreviewList.filter((i) => selectedBatchTeachers[i.teacher.nama]).length;

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-gray-800 flex items-center gap-2">
            <Shield className="h-5 w-5 text-indigo-500" />
            <span>Manajemen Pengguna (User)</span>
          </h2>
          <p className="text-xs text-gray-400 font-light mt-0.5">
            Daftar pengguna dengan akses ke sistem administrasi, portal guru, dan absensi sekolah
          </p>
        </div>

        <button
          onClick={() => {
            if (showForm) resetForm();
            else openAddModalForGuru();
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition cursor-pointer self-start sm:self-auto"
        >
          <UserPlus className="h-4 w-4" />
          <span>{showForm ? "Sembunyikan Form" : "Tambah User Baru"}</span>
        </button>
      </div>

      {/* Sync Data Guru Quick Banner */}
      <div className="bg-gradient-to-r from-emerald-50 via-teal-50/70 to-indigo-50/60 border border-emerald-200/80 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-white rounded-xl border border-emerald-100 shadow-xs text-emerald-600 shrink-0">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-gray-800">
                Sinkronisasi Nama Guru ke Akun Pengguna
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                <RefreshCw className="h-2.5 w-2.5" />
                <span>{syncedTeachers.length} Guru Tersinkron</span>
              </span>
            </div>
            <p className="text-[11px] text-gray-600 mt-0.5 leading-relaxed">
              {teachersWithoutAccount.length > 0 ? (
                <>
                  Terdapat <strong className="text-emerald-700">{teachersWithoutAccount.length} guru</strong> dari Data Guru &amp; Jadwal yang belum memiliki akun login. Klik tombol di kanan untuk buat akun otomatis atau pilih satu per satu di form Tambah User Baru.
                </>
              ) : (
                <>
                  Semua <strong className="text-emerald-700">{syncedTeachers.length} guru</strong> dari Data Guru sudah memiliki akun pengguna. Anda tetap dapat menambah atau mengedit akun kapan saja.
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openAddModalForGuru}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-xs rounded-xl shadow-xs transition cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Pilih Nama Guru</span>
          </button>

          {teachersWithoutAccount.length > 0 && (
            <button
              type="button"
              onClick={openBatchModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Buat Akun {teachersWithoutAccount.length} Guru Sekaligus</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications Alert */}
      {notification && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 animate-fade-in text-xs ${
            notification.type === "success"
              ? "bg-emerald-50 border-emerald-100 text-emerald-800"
              : "bg-red-50 border-red-100 text-red-800"
          }`}
        >
          <ShieldAlert
            className={`h-4 w-4 shrink-0 mt-0.5 ${
              notification.type === "success" ? "text-emerald-500" : "text-red-500"
            }`}
          />
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      {/* Floating Form Modal / Overlay for Add / Edit User */}
      {showForm && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl p-5 sm:p-6 w-full max-w-lg space-y-4 relative my-8 animate-fade-in">
            {/* Close Button */}
            <button
              type="button"
              onClick={resetForm}
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-sm sm:text-lg font-bold font-display text-gray-800 flex items-center gap-2 border-b border-gray-100 pb-3 pr-8">
              <Key className="h-4.5 w-4.5 text-indigo-600" />
              <span>{isEditing ? `Edit User: @${formData.username}` : "Tambah Pengguna Baru"}</span>
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Synced Teacher Picker */}
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] sm:text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Ambil Nama dari Data Guru (Isi Otomatis)</span>
                  </label>
                  <span className="text-[10px] font-semibold text-emerald-700 bg-white px-2 py-0.5 rounded-md border border-emerald-200">
                    {syncedTeachers.length} Guru
                  </span>
                </div>

                <select
                  value={selectedTeacherKey}
                  onChange={(e) => handleSelectTeacher(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 rounded-xl border border-emerald-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400/20 focus:border-emerald-500 font-semibold text-gray-800 cursor-pointer"
                >
                  <option value="">-- Pilih Nama Guru (atau ketik manual di bawah) --</option>
                  {teachersWithoutAccount.length > 0 && (
                    <optgroup label={`Belum Punya Akun (${teachersWithoutAccount.length} Guru)`}>
                      {teachersWithoutAccount.map((t) => {
                        const info = t.mapelList.length > 0 ? t.mapelList[0] : t.jabatan;
                        return (
                          <option key={`noacc_${t.nama}`} value={t.nama}>
                            {t.nama} {info ? `— ${info}` : ""} (Belum punya akun)
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  {teachersWithAccount.length > 0 && (
                    <optgroup label={`Sudah Terdaftar (${teachersWithAccount.length} Guru)`}>
                      {teachersWithAccount.map(({ teacher, account }) => (
                        <option key={`hasacc_${teacher.nama}`} value={teacher.nama}>
                          ✓ {teacher.nama} (Sudah ada: @{account.username})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>

                {selectedTeacherObj && !isEditing && (
                  <div
                    className={`text-[11px] px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 ${
                      selectedTeacherExistingAccount
                        ? "bg-amber-100/80 text-amber-800"
                        : "bg-white text-emerald-700 border border-emerald-100"
                    }`}
                  >
                    {selectedTeacherExistingAccount ? (
                      <>
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Guru ini sudah memiliki akun <strong>@{selectedTeacherExistingAccount.username}</strong>. Anda tetap bisa membuat akun baru jika diperlukan.
                        </span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>
                          Nama, username &amp; password otomatis diisi dengan Role <strong>Guru</strong>. Tinggal klik Simpan!
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  placeholder="Contoh: Pak Budi, S.Kom."
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-400/20 focus:border-indigo-500 bg-white shadow-xs font-semibold"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider">
                    Username (untuk Login)
                  </label>
                  {formData.nama.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        const autoUname = generateUniqueUsername(formData.nama, users, editingId);
                        setFormData((prev) => ({ ...prev, username: autoUname }));
                      }}
                      className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      Buat Otomatis dari Nama
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) =>
                    setFormData({ ...formData, username: e.target.value.replace(/\s+/g, "").toLowerCase() })
                  }
                  placeholder="Contoh: budi123 (tanpa spasi)"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-400/20 focus:border-indigo-500 bg-white shadow-xs font-mono font-semibold"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Password
                </label>
                <input
                  type="text"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Masukkan password login"
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-400/20 focus:border-indigo-500 bg-white shadow-xs font-mono font-semibold"
                  required
                />
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  <span className="text-[10px] text-gray-400">Isi cepat:</span>
                  {formData.username.trim() && (
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, password: prev.username.trim() }))}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-gray-100 hover:bg-indigo-100 text-gray-700 hover:text-indigo-700 font-semibold transition cursor-pointer"
                    >
                      Sama dgn Username
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, password: "123456" }))}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-gray-100 hover:bg-indigo-100 text-gray-700 hover:text-indigo-700 font-semibold transition cursor-pointer"
                  >
                    123456
                  </button>
                  {selectedTeacherObj?.nip && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, password: selectedTeacherObj.nip.trim() }))
                      }
                      className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold transition cursor-pointer"
                    >
                      Pakai NIP ({selectedTeacherObj.nip})
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Hak Akses (Role)
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-400/20 focus:border-indigo-500 bg-white shadow-xs font-semibold cursor-pointer"
                  >
                    <option value="Guru">Akun Guru (Menu Khusus Guru)</option>
                    <option value="Administrator">Admin Utama (Semua Menu)</option>
                    <option value="Piket">Guru Piket / Staff Adm</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Status Akun
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-400/20 focus:border-indigo-500 bg-white shadow-xs font-semibold cursor-pointer"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif (Blokir Akses)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="submit"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition shadow-sm hover:shadow flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{isEditing ? "Simpan Perubahan" : "Simpan & Buat Akun"}</span>
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold px-4 py-2.5 rounded-xl text-xs transition cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch Create Teacher Accounts Modal */}
      {showBatchSyncModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto no-print">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl p-5 sm:p-6 w-full max-w-2xl space-y-4 relative my-8 animate-fade-in">
            <button
              type="button"
              onClick={() => setShowBatchSyncModal(false)}
              className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="border-b border-gray-100 pb-3 pr-8">
              <h3 className="text-sm sm:text-base font-bold font-display text-gray-800 flex items-center gap-2">
                <Users className="h-5 w-5 text-emerald-600" />
                <span>Buat Akun Guru Sekaligus dari Data Guru</span>
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Semua akun di bawah ini otomatis mendapat Role <strong>Guru</strong> (akses ke Absen Harian, Nilai Siswa &amp; Leger Nilai).
              </p>
            </div>

            {/* Password Default Selector */}
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-700">Format Password Awal:</span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "username", label: "Sama dengan Username" },
                  { id: "123456", label: "Standar (123456)" },
                  { id: "nip", label: "Pakai NIP Guru" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBatchPasswordMode(opt.id as any)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      batchPasswordMode === opt.id
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-white text-gray-600 border-gray-200 hover:border-emerald-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Teacher List Preview Table */}
            <div className="border border-gray-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                  <tr>
                    <th className="p-2.5 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedBatchCount === batchPreviewList.length && batchPreviewList.length > 0}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          const next: Record<string, boolean> = {};
                          batchPreviewList.forEach((i) => {
                            next[i.teacher.nama] = checked;
                          });
                          setSelectedBatchTeachers(next);
                        }}
                        className="rounded cursor-pointer"
                      />
                    </th>
                    <th className="p-2.5 font-bold text-gray-600">Nama Guru</th>
                    <th className="p-2.5 font-bold text-gray-600">Username Login</th>
                    <th className="p-2.5 font-bold text-gray-600">Password Awal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {batchPreviewList.map((item) => {
                    const isChecked = !!selectedBatchTeachers[item.teacher.nama];
                    return (
                      <tr
                        key={item.teacher.nama}
                        onClick={() =>
                          setSelectedBatchTeachers((prev) => ({
                            ...prev,
                            [item.teacher.nama]: !prev[item.teacher.nama],
                          }))
                        }
                        className={`cursor-pointer transition ${
                          isChecked ? "bg-emerald-50/40 hover:bg-emerald-50/70" : "opacity-60 hover:bg-gray-50"
                        }`}
                      >
                        <td className="p-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) =>
                              setSelectedBatchTeachers((prev) => ({
                                ...prev,
                                [item.teacher.nama]: e.target.checked,
                              }))
                            }
                            className="rounded cursor-pointer"
                          />
                        </td>
                        <td className="p-2.5">
                          <div className="font-bold text-gray-800">{item.teacher.nama}</div>
                          <div className="text-[10px] text-gray-400">
                            {item.teacher.nip ? `NIP: ${item.teacher.nip} • ` : ""}
                            {item.teacher.mapelList.length > 0
                              ? item.teacher.mapelList.slice(0, 2).join(", ")
                              : item.teacher.jabatan}
                          </div>
                        </td>
                        <td className="p-2.5 font-mono font-bold text-indigo-700">@{item.username}</td>
                        <td className="p-2.5 font-mono font-semibold text-gray-700">{item.password}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <span className="text-xs text-gray-500">
                Terpilih: <strong className="text-emerald-700">{selectedBatchCount}</strong> dari {batchPreviewList.length} guru
              </span>
              <div className="flex gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setShowBatchSyncModal(false)}
                  className="flex-1 sm:flex-none px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={selectedBatchCount === 0}
                  onClick={handleConfirmBatchCreate}
                  className="flex-1 sm:flex-none px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold rounded-xl text-xs transition shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Buat {selectedBatchCount} Akun Guru</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter and Search Section */}
      <div className="bg-white p-4 rounded-xl border border-gray-100 flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:max-w-xs">
          <Search className="absolute left-3 top-3.5 h-3.5 w-3.5 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari user (nama/username)..."
            className="w-full text-xs pl-9 pr-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50/50 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 transition shadow-inner"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <Filter className="h-3 w-3 text-gray-400" />
            <span>Filter:</span>
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white focus:outline-none cursor-pointer"
          >
            <option value="Semua">Semua Role</option>
            <option value="Administrator">Administrator</option>
            <option value="Guru">Guru</option>
            <option value="Piket">Piket</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white focus:outline-none cursor-pointer"
          >
            <option value="Semua">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="border border-gray-200 rounded-2xl overflow-hidden shadow-sm bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold">
                <th className="p-3.5 font-medium text-left w-12">No</th>
                <th className="p-3.5 font-medium">Username</th>
                <th className="p-3.5 font-medium">Nama Lengkap</th>
                <th className="p-3.5 font-medium text-center">Password</th>
                <th className="p-3.5 font-medium text-center">Hak Akses (Role)</th>
                <th className="p-3.5 font-medium text-center">Status</th>
                <th className="p-3.5 font-medium text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-400">
                    Tidak ada data pengguna yang cocok.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user, idx) => {
                  let roleBadge = "bg-gray-100 text-gray-700";
                  if (user.role === "Administrator") roleBadge = "bg-purple-100 text-purple-700 font-extrabold";
                  else if (user.role === "Guru") roleBadge = "bg-blue-100 text-blue-700 font-semibold";
                  else if (user.role === "Piket") roleBadge = "bg-amber-100 text-amber-700 font-medium";

                  const isPasswordVisible = !!visiblePasswords[user.id];

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/50 transition">
                      <td className="p-3.5 font-mono text-gray-400">{idx + 1}</td>
                      <td className="p-3.5 font-mono font-semibold text-gray-800">@{user.username}</td>
                      <td className="p-3.5 font-bold text-gray-900">{user.nama}</td>
                      <td className="p-3.5 text-center font-mono">
                        <div className="inline-flex items-center gap-1.5 bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-xl">
                          <span className="font-semibold text-xs tracking-wide">
                            {isPasswordVisible ? user.password || user.username : "••••••••"}
                          </span>
                          <button
                            type="button"
                            onClick={() => togglePasswordVisibility(user.id)}
                            className="text-gray-400 hover:text-gray-600 transition cursor-pointer"
                            title={isPasswordVisible ? "Sembunyikan Password" : "Tampilkan Password"}
                          >
                            {isPasswordVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </td>
                      <td className="p-3.5 text-center">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] ${roleBadge}`}>
                          {user.role}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <button
                          onClick={() => toggleStatus(user)}
                          title="Klik untuk mengubah status"
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition ${
                            user.status === "Aktif"
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-red-100 text-red-800 hover:bg-red-200"
                          }`}
                        >
                          {user.status === "Aktif" ? (
                            <>
                              <UserCheck className="h-3 w-3" />
                              <span>Aktif</span>
                            </>
                          ) : (
                            <>
                              <UserX className="h-3 w-3" />
                              <span>Nonaktif</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleEdit(user)}
                            className="p-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition cursor-pointer"
                            title="Edit data user"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteClick(user)}
                            className="p-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition cursor-pointer"
                            title="Hapus user"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Custom Delete Confirmation Modal */}
      {userToDelete !== null && (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in no-print">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl p-6 w-full max-w-md text-center space-y-4">
            <div className="w-12 h-12 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto animate-pulse">
              <Trash2 className="h-6 w-6" />
            </div>

            <div className="space-y-1">
              <h3 className="font-display font-bold text-gray-800 text-base">Hapus Pengguna (User)?</h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Apakah Anda yakin ingin menghapus user <span className="font-bold text-gray-700">@{userToDelete.username}</span> ({userToDelete.nama})? Tindakan ini permanen dan tidak dapat dibatalkan.
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={confirmDelete}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer shadow-xs"
              >
                Hapus Akun
              </button>
              <button
                type="button"
                onClick={() => setUserToDelete(null)}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

