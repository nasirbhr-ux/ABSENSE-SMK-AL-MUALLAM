import React, { useState, useEffect } from "react";
import { Shield, Lock, User, Key, Eye, EyeOff, X, LogIn, AlertCircle, Sparkles, GraduationCap, CheckCircle2 } from "lucide-react";
import { Pengguna } from "../types";
import { subscribeToDataset } from "../services/firebaseSync";

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: Pengguna) => void;
}

type PortalLoginRole = "admin" | "guru";

// Fallback dummy users matching UserManager.tsx
const DUMMY_USERS: Pengguna[] = [
  { id: "u1", username: "admin", nama: "Ahmad Junaedi, S.Kom.", role: "Administrator", status: "Aktif", password: "admin" },
  { id: "u2", username: "budi", nama: "Pak Budi, S.Kom.", role: "Guru", status: "Aktif", password: "budi" },
  { id: "u4", username: "guru", nama: "Guru Mata Pelajaran", role: "Guru", status: "Aktif", password: "guru" },
  { id: "u3", username: "retno", nama: "Bu Retno, S.Pd.", role: "Piket", status: "Aktif", password: "retno" },
];

export default function AdminLoginModal({ isOpen, onClose, onLoginSuccess }: AdminLoginModalProps) {
  const [loginRoleChoice, setLoginRoleChoice] = useState<PortalLoginRole>("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [users, setUsers] = useState<Pengguna[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Load latest users database from localStorage / Firestore
  useEffect(() => {
    const loadUsers = () => {
      const saved = localStorage.getItem("smk_users");
      if (saved) {
        try {
          const parsed = JSON.parse(saved) as Pengguna[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setUsers(parsed);
            return;
          }
        } catch (e) {
          console.error("Error parsing smk_users:", e);
        }
      }
      setUsers(DUMMY_USERS);
    };

    loadUsers();

    // Subscribe to Firestore updates for real-time user verification
    const unsub = subscribeToDataset("smk_users", (data) => {
      if (Array.isArray(data) && data.length > 0) {
        setUsers(data);
      }
    });

    return () => unsub();
  }, [isOpen]);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setUsername("");
      setPassword("");
      setErrorMsg(null);
      setShowPassword(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isGuruMode = loginRoleChoice === "guru";

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUsername = username.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanUsername) {
      setErrorMsg("Silakan masukkan Username Anda!");
      return;
    }
    if (!cleanPassword) {
      setErrorMsg("Silakan masukkan Password Anda!");
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      setIsLoading(false);

      // Verify credentials against user database from "Kelola User"
      const matchedUser = users.find(
        (u) =>
          u.username.trim().toLowerCase() === cleanUsername &&
          (u.password ? u.password.trim() === cleanPassword : u.username.trim().toLowerCase() === cleanPassword)
      );

      if (!matchedUser) {
        setErrorMsg("Username atau Password yang Anda masukkan tidak sesuai!");
        return;
      }

      if (matchedUser.status === "Nonaktif") {
        setErrorMsg(`Akun "${matchedUser.nama}" saat ini dalam status Nonaktif. Hubungi Admin!`);
        return;
      }

      // Enforce portal choice matching account role
      if (loginRoleChoice === "guru" && matchedUser.role !== "Guru") {
        setErrorMsg(
          `Akun "${matchedUser.nama}" terdaftar sebagai ${matchedUser.role}. Silakan pilih opsi "Admin Utama" di atas untuk masuk.`
        );
        return;
      }

      if (loginRoleChoice === "admin" && matchedUser.role === "Guru") {
        setErrorMsg(
          `Akun "${matchedUser.nama}" adalah akun Guru. Silakan pilih opsi "Akun Guru" di atas untuk masuk ke Menu Khusus Guru.`
        );
        return;
      }

      // Login Successful!
      onLoginSuccess(matchedUser);
    }, 300);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
      
      {/* Floating Modal Box */}
      <div 
        className="bg-white rounded-3xl shadow-2xl border border-blue-100/80 w-full max-w-md overflow-hidden relative animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Decorative Banner */}
        <div
          className={`p-5 sm:p-6 text-white relative overflow-hidden transition-colors duration-300 ${
            isGuruMode
              ? "bg-gradient-to-r from-emerald-700 via-teal-700 to-cyan-800"
              : "bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800"
          }`}
        >
          {/* Background pattern circles */}
          <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-white/10 rounded-full blur-xl pointer-events-none" />
          <div className="absolute -left-6 -top-6 w-24 h-24 bg-white/15 rounded-full blur-lg pointer-events-none" />

          {/* Close Modal Button */}
          <button
            onClick={onClose}
            type="button"
            className="absolute top-4 right-4 text-white/80 hover:text-white hover:bg-white/20 p-2 rounded-full transition cursor-pointer"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center space-x-3.5 relative z-10">
            <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md border border-white/30 shadow-lg shrink-0">
              {isGuruMode ? (
                <GraduationCap className="h-7 w-7 text-amber-300" />
              ) : (
                <Shield className="h-7 w-7 text-amber-300" />
              )}
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-display font-black tracking-wide text-white flex items-center gap-1.5">
                <span>{isGuruMode ? "Login Menu Khusus Guru" : "Login Portal Admin"}</span>
                <Sparkles className="h-4 w-4 text-amber-300 animate-pulse" />
              </h3>
              <p className="text-xs text-white/85 font-light mt-0.5">
                {isGuruMode
                  ? "Akses Absen Harian, Leger Nilai & Nilai Siswa"
                  : "Pilih jenis akun lalu masuk dengan akun Kelola User"}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Form Content */}
        <form onSubmit={handleLoginSubmit} className="p-5 sm:p-6 space-y-4">

          {/* Role Choice Selector */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-gray-600 uppercase tracking-wider">
              Pilih Akses Masuk Portal
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setLoginRoleChoice("admin");
                  setErrorMsg(null);
                }}
                className={`relative p-3 rounded-2xl border-2 text-left transition cursor-pointer ${
                  loginRoleChoice === "admin"
                    ? "border-blue-600 bg-blue-50/80 shadow-sm"
                    : "border-gray-200 bg-gray-50/60 hover:bg-gray-100"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div
                    className={`p-1.5 rounded-lg ${
                      loginRoleChoice === "admin"
                        ? "bg-blue-600 text-white"
                        : "bg-gray-200 text-gray-500"
                    }`}
                  >
                    <Shield className="h-4 w-4" />
                  </div>
                  {loginRoleChoice === "admin" && (
                    <CheckCircle2 className="h-4 w-4 text-blue-600" />
                  )}
                </div>
                <div
                  className={`text-xs font-extrabold ${
                    loginRoleChoice === "admin" ? "text-blue-900" : "text-gray-700"
                  }`}
                >
                  Admin Utama
                </div>
                <div className="text-[10px] text-gray-500 leading-tight mt-0.5">
                  Semua menu sistem tampil
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLoginRoleChoice("guru");
                  setErrorMsg(null);
                }}
                className={`relative p-3 rounded-2xl border-2 text-left transition cursor-pointer ${
                  loginRoleChoice === "guru"
                    ? "border-emerald-600 bg-emerald-50/80 shadow-sm"
                    : "border-gray-200 bg-gray-50/60 hover:bg-gray-100"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div
                    className={`p-1.5 rounded-lg ${
                      loginRoleChoice === "guru"
                        ? "bg-emerald-600 text-white"
                        : "bg-gray-200 text-gray-500"
                    }`}
                  >
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  {loginRoleChoice === "guru" && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  )}
                </div>
                <div
                  className={`text-xs font-extrabold ${
                    loginRoleChoice === "guru" ? "text-emerald-900" : "text-gray-700"
                  }`}
                >
                  Akun Guru
                </div>
                <div className="text-[10px] text-gray-500 leading-tight mt-0.5">
                  Absen Harian, Leger &amp; Nilai
                </div>
              </button>
            </div>
          </div>
          
          {/* Error Message Box */}
          {errorMsg && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-start gap-2.5 animate-in fade-in duration-150">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="font-medium">{errorMsg}</div>
            </div>
          )}

          {/* Username Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
              <User className={`h-3.5 w-3.5 ${isGuruMode ? "text-emerald-600" : "text-blue-600"}`} />
              <span>{isGuruMode ? "Username Akun Guru" : "Username Admin"}</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={isGuruMode ? "Masukkan username guru..." : "Masukkan username admin..."}
                autoFocus
                className="w-full bg-gray-50 border border-gray-200 rounded-xl py-3 pl-3.5 pr-10 text-sm font-semibold text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
              />
              <Key className="absolute right-3.5 top-3.5 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* Password Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
              <Lock className={`h-3.5 w-3.5 ${isGuruMode ? "text-emerald-600" : "text-blue-600"}`} />
              <span>Password</span>
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password..."
                className="w-full bg-gray-50 border border-gray-200 rounded-xl py-3 pl-3.5 pr-11 text-sm font-semibold text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600 cursor-pointer p-0.5"
                title={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-1/3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 rounded-xl transition text-xs cursor-pointer text-center"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className={`w-2/3 text-white font-bold py-3 rounded-xl transition text-xs shadow-md hover:shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                isGuruMode
                  ? "bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 hover:from-emerald-700 hover:to-cyan-800"
                  : "bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
              }`}
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  <span>{isGuruMode ? "Masuk Menu Guru" : "Masuk Admin Utama"}</span>
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
