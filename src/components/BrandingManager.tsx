import React, { useState, useEffect } from "react";
import { AppBranding } from "../types";
import { 
  Upload, RotateCcw, Save, CheckCircle, Image as ImageIcon, 
  GraduationCap, Settings, Sparkles, HelpCircle, Eye,
  Palette, Sliders
} from "lucide-react";

export const COLOR_PRESETS = [
  {
    name: "Navy Blue (Bawaan)",
    bgColor: "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)",
    textColor: "#ffffff",
  },
  {
    name: "Emerald Green (Islami/Modern)",
    bgColor: "linear-gradient(to right, #059669, #047857, #064e3b)",
    textColor: "#ffffff",
  },
  {
    name: "Obsidian Black (Tech/Premium)",
    bgColor: "linear-gradient(to right, #1f2937, #111827, #030712)",
    textColor: "#ffffff",
  },
  {
    name: "Burgundy Wine (Warm/Eksklusif)",
    bgColor: "linear-gradient(to right, #be123c, #9f1239, #4c0519)",
    textColor: "#ffffff",
  },
  {
    name: "Royal Purple (Kreatif)",
    bgColor: "linear-gradient(to right, #7c3aed, #6d28d9, #4c1d95)",
    textColor: "#ffffff",
  },
  {
    name: "Deep Teal (Segar/Kalem)",
    bgColor: "linear-gradient(to right, #0d9488, #0f766e, #114e4c)",
    textColor: "#ffffff",
  }
];

export const DEFAULT_BRANDING: AppBranding = {
  logoUrl: "",
  schoolName: "SMK Al-Mu'allam",
  appTitle: "Sistem Presensi Siswa Mandiri",
  kopYayasan: "YAYASAN AL-MU'ALLAM INFOKOM",
  kopSekolah: "SMK AL-MU'ALLAM BEKASI",
  kopNpsn: "NPSN: 69979314 - Status Akreditasi: B",
  kopAlamat: "Jl. KH. Mu'allam No. 05 Kp. Sasak Tiga, Sukawangi, Kab. Bekasi, Jawa Barat",
  kopKontak: "Email: smkalmuallam@gmail.com - Website: www.smkalmuallam.sch.id",
  headerBgColor: "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)",
  headerBgImageUrl: "",
  headerTextColor: "#ffffff",
  headerOverlayOpacity: 0.4,
};

interface BrandingManagerProps {
  branding: AppBranding;
  onUpdateBranding: (newBranding: AppBranding) => void;
}

export default function BrandingManager({ branding, onUpdateBranding }: BrandingManagerProps) {
  // Input states pre-filled with the current branding
  const [logoUrl, setLogoUrl] = useState<string>(branding?.logoUrl || "");
  const [schoolName, setSchoolName] = useState<string>(branding?.schoolName || "SMK Al-Mu'allam");
  const [appTitle, setAppTitle] = useState<string>(branding?.appTitle || "Sistem Presensi Siswa Mandiri");
  
  // Kop Surat states
  const [kopYayasan, setKopYayasan] = useState<string>(branding?.kopYayasan || "YAYASAN AL-MU'ALLAM INFOKOM");
  const [kopSekolah, setKopSekolah] = useState<string>(branding?.kopSekolah || "SMK AL-MU'ALLAM BEKASI");
  const [kopNpsn, setKopNpsn] = useState<string>(branding?.kopNpsn || "NPSN: 69979314 - Status Akreditasi: B");
  const [kopAlamat, setKopAlamat] = useState<string>(branding?.kopAlamat || "Jl. KH. Mu'allam No. 05 Kp. Sasak Tiga, Sukawangi, Kab. Bekasi, Jawa Barat");
  const [kopKontak, setKopKontak] = useState<string>(branding?.kopKontak || "Email: smkalmuallam@gmail.com - Website: www.smkalmuallam.sch.id");

  // Header Style states
  const [headerBgColor, setHeaderBgColor] = useState<string>(branding?.headerBgColor || "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)");
  const [headerBgImageUrl, setHeaderBgImageUrl] = useState<string>(branding?.headerBgImageUrl || "");
  const [headerTextColor, setHeaderTextColor] = useState<string>(branding?.headerTextColor || "#ffffff");
  const [headerOverlayOpacity, setHeaderOverlayOpacity] = useState<number>(branding?.headerOverlayOpacity !== undefined ? branding.headerOverlayOpacity : 0.4);

  // Card Design states
  const [cardBgColor, setCardBgColor] = useState<string>(branding?.cardBgColor || "#ffffff");
  const [cardTextColor, setCardTextColor] = useState<string>(branding?.cardTextColor || "#111827");
  const [cardHeaderColor, setCardHeaderColor] = useState<string>(branding?.cardHeaderColor || "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)");
  const [cardHeaderTextColor, setCardHeaderTextColor] = useState<string>(branding?.cardHeaderTextColor || "#ffffff");
  const [cardBorderColor, setCardBorderColor] = useState<string>(branding?.cardBorderColor || "#e5e7eb");
  const [cardHidePhoto, setCardHidePhoto] = useState<boolean>(branding?.cardHidePhoto || false);
  const [cardLogoSize, setCardLogoSize] = useState<number>(branding?.cardLogoSize || 36);
  const [cardBgImageUrl, setCardBgImageUrl] = useState<string>(branding?.cardBgImageUrl || "");
  const [cardUseOfficialKop, setCardUseOfficialKop] = useState<boolean>(branding?.cardUseOfficialKop || false);
  const [cardHeaderCenter, setCardHeaderCenter] = useState<boolean>(branding?.cardHeaderCenter || false);
  const [cardPhotoShape, setCardPhotoShape] = useState<"circle" | "rectangle">(branding?.cardPhotoShape || "rectangle");

  const [successMsg, setSuccessMsg] = useState<string>("");
  const [logoInputType, setLogoInputType] = useState<"file" | "url">("file");
  const [headerBgInputType, setHeaderBgInputType] = useState<"file" | "url">("file");

  // Keep internal input states in sync with external prop updates if any
  useEffect(() => {
    if (branding) {
      setLogoUrl(branding.logoUrl || "");
      setSchoolName(branding.schoolName || "SMK Al-Mu'allam");
      setAppTitle(branding.appTitle || "Sistem Presensi Siswa Mandiri");
      setKopYayasan(branding.kopYayasan || "YAYASAN AL-MU'ALLAM INFOKOM");
      setKopSekolah(branding.kopSekolah || "SMK AL-MU'ALLAM BEKASI");
      setKopNpsn(branding.kopNpsn || "NPSN: 69979314 - Status Akreditasi: B");
      setKopAlamat(branding.kopAlamat || "Jl. KH. Mu'allam No. 05 Kp. Sasak Tiga, Sukawangi, Kab. Bekasi, Jawa Barat");
      setKopKontak(branding.kopKontak || "Email: smkalmuallam@gmail.com - Website: www.smkalmuallam.sch.id");
      setHeaderBgColor(branding.headerBgColor || "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)");
      setHeaderBgImageUrl(branding.headerBgImageUrl || "");
      setHeaderTextColor(branding.headerTextColor || "#ffffff");
      setHeaderOverlayOpacity(branding.headerOverlayOpacity !== undefined ? branding.headerOverlayOpacity : 0.4);
      
      setCardBgColor(branding.cardBgColor || "#ffffff");
      setCardTextColor(branding.cardTextColor || "#111827");
      setCardHeaderColor(branding.cardHeaderColor || "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)");
      setCardHeaderTextColor(branding.cardHeaderTextColor || "#ffffff");
      setCardBorderColor(branding.cardBorderColor || "#e5e7eb");
      setCardHidePhoto(branding.cardHidePhoto || false);
      setCardLogoSize(branding.cardLogoSize || 36);
      setCardBgImageUrl(branding.cardBgImageUrl || "");
      setCardUseOfficialKop(branding.cardUseOfficialKop || false);
      setCardHeaderCenter(branding.cardHeaderCenter || false);
      setCardPhotoShape(branding.cardPhotoShape || "rectangle");
    }
  }, [branding]);

  // Handle local image upload as base64 data URL
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith("image/")) {
        alert("Harap unggah file gambar yang valid (.png, .jpg, .svg).");
        return;
      }
      
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setLogoUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle header background image upload as base64 data URL
  const handleHeaderBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        alert("Harap unggah file gambar yang valid (.png, .jpg, .svg, .webp).");
        return;
      }
      
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setHeaderBgImageUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle card background/design template image upload as base64 data URL
  const handleCardBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        alert("Harap unggah file gambar yang valid (.png, .jpg, .svg, .webp).");
        return;
      }
      
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setCardBgImageUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Reset to default branding
  const handleResetToDefault = () => {
    if (confirm("Apakah Anda yakin ingin mengembalikan logo, nama, kop surat, tema warna, dan desain kartu ke pengaturan bawaan?")) {
      setLogoUrl(DEFAULT_BRANDING.logoUrl);
      setSchoolName(DEFAULT_BRANDING.schoolName);
      setAppTitle(DEFAULT_BRANDING.appTitle);
      setKopYayasan(DEFAULT_BRANDING.kopYayasan);
      setKopSekolah(DEFAULT_BRANDING.kopSekolah);
      setKopNpsn(DEFAULT_BRANDING.kopNpsn);
      setKopAlamat(DEFAULT_BRANDING.kopAlamat);
      setKopKontak(DEFAULT_BRANDING.kopKontak);
      setHeaderBgColor(DEFAULT_BRANDING.headerBgColor || "");
      setHeaderBgImageUrl(DEFAULT_BRANDING.headerBgImageUrl || "");
      setHeaderTextColor(DEFAULT_BRANDING.headerTextColor || "");
      setHeaderOverlayOpacity(DEFAULT_BRANDING.headerOverlayOpacity !== undefined ? DEFAULT_BRANDING.headerOverlayOpacity : 0.4);
      
      setCardBgColor("#ffffff");
      setCardTextColor("#111827");
      setCardHeaderColor("linear-gradient(to right, #1d4ed8, #1e40af, #312e81)");
      setCardHeaderTextColor("#ffffff");
      setCardBorderColor("#e5e7eb");
      setCardHidePhoto(false);
      setCardLogoSize(36);
      setCardBgImageUrl("");
      setCardUseOfficialKop(false);
      setCardHeaderCenter(false);
      setCardPhotoShape("rectangle");

      const defaultReset: AppBranding = {
        ...DEFAULT_BRANDING,
        cardBgColor: "#ffffff",
        cardTextColor: "#111827",
        cardHeaderColor: "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)",
        cardHeaderTextColor: "#ffffff",
        cardBorderColor: "#e5e7eb",
        cardHidePhoto: false,
        cardLogoSize: 36,
        cardBgImageUrl: "",
        cardUseOfficialKop: false,
        cardHeaderCenter: false,
        cardPhotoShape: "rectangle",
      };
      
      onUpdateBranding(defaultReset);
      setSuccessMsg("Identitas visual, tema warna, dan desain kartu telah dikembalikan ke pengaturan bawaan.");
      setTimeout(() => setSuccessMsg(""), 4000);
    }
  };

  // Submit/Save configuration
  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    
    const updated: AppBranding = {
      logoUrl: logoUrl.trim(),
      schoolName: schoolName.trim() || "SMK Al-Mu'allam",
      appTitle: appTitle.trim() || "Sistem Presensi Siswa Mandiri",
      kopYayasan: kopYayasan.trim() || "YAYASAN AL-MU'ALLAM INFOKOM",
      kopSekolah: kopSekolah.trim() || "SMK AL-MU'ALLAM BEKASI",
      kopNpsn: kopNpsn.trim(),
      kopAlamat: kopAlamat.trim(),
      kopKontak: kopKontak.trim(),
      headerBgColor: headerBgColor.trim() || "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)",
      headerBgImageUrl: headerBgImageUrl.trim(),
      headerTextColor: headerTextColor.trim() || "#ffffff",
      headerOverlayOpacity: Number(headerOverlayOpacity),
      cardBgColor: cardBgColor.trim() || "#ffffff",
      cardTextColor: cardTextColor.trim() || "#111827",
      cardHeaderColor: cardHeaderColor.trim() || "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)",
      cardHeaderTextColor: cardHeaderTextColor.trim() || "#ffffff",
      cardBorderColor: cardBorderColor.trim() || "#e5e7eb",
      cardHidePhoto: cardHidePhoto,
      cardLogoSize: Number(cardLogoSize),
      cardBgImageUrl: cardBgImageUrl.trim(),
      cardUseOfficialKop: cardUseOfficialKop,
      cardHeaderCenter: cardHeaderCenter,
      cardPhotoShape: cardPhotoShape,
    };

    onUpdateBranding(updated);
    setSuccessMsg("Identitas sekolah, kop surat, tema warna, dan desain kartu QR berhasil disimpan & diterapkan!");
    setTimeout(() => setSuccessMsg(""), 4000);
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      
      {/* Introduction Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-gray-100">
        <div>
          <h3 className="text-xl font-display font-black text-gray-800 flex items-center space-x-2">
            <Settings className="h-6 w-6 text-blue-600 animate-spin-slow" />
            <span>🎨 Branding & Kop Surat Sekolah</span>
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Kustomisasi identitas aplikasi: unggah logo sekolah, ubah judul header, serta kelola format Kop Surat resmi untuk cetak laporan PDF.
          </p>
        </div>
        
        <button
          type="button"
          onClick={handleResetToDefault}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-gray-500 hover:text-red-600 bg-gray-50 hover:bg-red-50 border border-gray-200 hover:border-red-100 rounded-xl transition duration-150 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Default</span>
        </button>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4 flex items-start space-x-3 text-emerald-800 shadow-sm animate-fade-in">
          <CheckCircle className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs sm:text-sm font-bold">Pembaruan Berhasil!</p>
            <p className="text-[11px] sm:text-xs text-emerald-600 font-medium mt-0.5">{successMsg}</p>
          </div>
        </div>
      )}

      {/* Grid Layout: Config Form (Left) & Live Preview (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 sm:gap-8">
        
        {/* Left Column: Input Form (Takes 7 Cols) */}
        <form onSubmit={handleSaveBranding} className="xl:col-span-7 space-y-6 sm:space-y-8">
          
          {/* Box 1: Visual Identity */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-5">
            <div className="flex items-center space-x-2 pb-3 border-b border-gray-100">
              <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg font-bold text-xs">A</span>
              <h4 className="text-sm sm:text-base font-display font-bold text-gray-800">Visual Identity & Header App</h4>
            </div>

            <div className="space-y-4">
              
              {/* Row: School Name & App Subtitle */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Nama Sekolah / Instansi
                  </label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="Contoh: SMK Al-Mu'allam"
                    className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none font-semibold text-gray-700"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Nama Aplikasi (Subtitle)
                  </label>
                  <input
                    type="text"
                    value={appTitle}
                    onChange={(e) => setAppTitle(e.target.value)}
                    placeholder="Contoh: Sistem Presensi Siswa Mandiri"
                    className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none font-semibold text-gray-700"
                    required
                  />
                </div>
              </div>

              {/* Logo Settings */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    Logo Sekolah / Instansi
                  </label>
                  <div className="flex space-x-2">
                    <button
                      type="button"
                      onClick={() => setLogoInputType("file")}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                        logoInputType === "file" 
                          ? "bg-blue-100 text-blue-700" 
                          : "text-gray-400 hover:text-gray-600 bg-gray-50"
                      }`}
                    >
                      Unggah File
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogoInputType("url")}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                        logoInputType === "url" 
                          ? "bg-blue-100 text-blue-700" 
                          : "text-gray-400 hover:text-gray-600 bg-gray-50"
                      }`}
                    >
                      Input URL
                    </button>
                  </div>
                </div>

                {logoInputType === "file" ? (
                  <div className="flex items-center space-x-4 p-4 border border-dashed border-gray-200 rounded-xl hover:bg-gray-50/50 transition duration-150">
                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 shrink-0">
                      {logoUrl ? (
                        <img 
                          src={logoUrl} 
                          alt="Uploaded school logo" 
                          className="h-10 w-10 object-contain rounded"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <ImageIcon className="h-10 w-10 text-gray-300" />
                      )}
                    </div>
                    <div className="flex-grow">
                      <p className="text-xs font-bold text-gray-700">Pilih gambar logo dari perangkat</p>
                      <p className="text-[10px] text-gray-400 font-light mt-0.5">Mendukung format PNG, JPG, SVG. Maks 1 MB.</p>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                        id="logo-file-picker"
                      />
                      <label
                        htmlFor="logo-file-picker"
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-600 text-[11px] font-bold rounded-lg transition duration-150 cursor-pointer shadow-sm"
                      >
                        <Upload className="h-3 w-3" />
                        <span>Pilih File Gambar</span>
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type="text"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="Masukkan URL Gambar (e.g. https://domain.com/logo.png)"
                      className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl pl-9 pr-3.5 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none text-gray-700"
                    />
                    <ImageIcon className="h-4 w-4 text-gray-400 absolute left-3 top-3.5" />
                  </div>
                )}
                
                {logoUrl && (
                  <div className="flex items-center justify-between mt-2 px-3 py-1.5 bg-gray-50 rounded-lg text-[10px]">
                    <span className="text-gray-400 truncate max-w-[80%]">Logo kustom aktif (tipe: {logoUrl.startsWith("data:") ? "Base64 upload" : "URL external"})</span>
                    <button
                      type="button"
                      onClick={() => setLogoUrl("")}
                      className="text-red-500 hover:text-red-700 font-bold"
                    >
                      Hapus logo kustom (Gunakan Cap Bawaan)
                    </button>
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Box B: Desain & Warna Kepala (Header Theme) */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-5">
            <div className="flex items-center space-x-2 pb-3 border-b border-gray-100">
              <span className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg font-bold text-xs">B</span>
              <h4 className="text-sm sm:text-base font-display font-bold text-gray-800">Desain & Warna Kepala (Header Theme)</h4>
            </div>

            <div className="space-y-6">
              {/* Preset Selection */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2.5">
                  Pilih Preset Warna Kepala
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setHeaderBgColor(preset.bgColor);
                        setHeaderTextColor(preset.textColor);
                      }}
                      className={`group relative p-2.5 rounded-xl border text-left transition duration-150 cursor-pointer overflow-hidden ${
                        headerBgColor === preset.bgColor
                          ? "border-indigo-600 bg-indigo-50/20 shadow-sm"
                          : "border-gray-150 bg-white hover:border-gray-300"
                      }`}
                    >
                      {/* Gradient preview circle */}
                      <div className="flex items-center space-x-2 relative z-10">
                        <div 
                          className="h-4.5 w-4.5 rounded-full border border-white/20 shrink-0 shadow-sm" 
                          style={{ background: preset.bgColor }}
                        />
                        <span className="text-[11px] font-bold text-gray-700 truncate group-hover:text-gray-900">
                          {preset.name.split(" (")[0]}
                        </span>
                      </div>
                      
                      {/* Active indicator dot */}
                      {headerBgColor === preset.bgColor && (
                        <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-indigo-600 rounded-full animate-pulse" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Advanced / Custom Colors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>Warna Latar Kepala (CSS)</span>
                    <span className="text-[9px] text-gray-400 lowercase font-normal">(Mendukung Hex atau linear-gradient)</span>
                  </label>
                  <div className="flex gap-2">
                    {/* Basic color picker button */}
                    <div className="relative shrink-0">
                      <input
                        type="color"
                        value={headerBgColor.startsWith("#") ? headerBgColor : "#1e40af"}
                        onChange={(e) => setHeaderBgColor(e.target.value)}
                        className="w-10 h-10 rounded-xl border border-gray-200 cursor-pointer p-0.5"
                      />
                    </div>
                    <input
                      type="text"
                      value={headerBgColor}
                      onChange={(e) => setHeaderBgColor(e.target.value)}
                      placeholder="e.g. #1e3a8a atau linear-gradient(...)"
                      className="w-full text-xs border border-gray-200 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none font-mono font-semibold text-gray-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>Warna Teks Kepala</span>
                    <span className="text-[9px] text-gray-400 lowercase font-normal">(Mengubah warna nama & subtitle)</span>
                  </label>
                  <div className="flex gap-2">
                    <div className="relative shrink-0">
                      <input
                        type="color"
                        value={headerTextColor.startsWith("#") ? headerTextColor : "#ffffff"}
                        onChange={(e) => setHeaderTextColor(e.target.value)}
                        className="w-10 h-10 rounded-xl border border-gray-200 cursor-pointer p-0.5"
                      />
                    </div>
                    <input
                      type="text"
                      value={headerTextColor}
                      onChange={(e) => setHeaderTextColor(e.target.value)}
                      placeholder="e.g. #ffffff atau #e0f2fe"
                      className="w-full text-xs border border-gray-200 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none font-mono font-semibold text-gray-700"
                    />
                  </div>
                </div>
              </div>

              {/* Background Image Settings */}
              <div className="border-t border-gray-100 pt-4 space-y-3">
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    Gambar Latar Kepala (Pattern/Motif)
                  </label>
                  <div className="flex space-x-2">
                    <button
                      type="button"
                      onClick={() => setHeaderBgInputType("file")}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                        headerBgInputType === "file" 
                          ? "bg-indigo-100 text-indigo-700" 
                          : "text-gray-400 hover:text-gray-600 bg-gray-55"
                      }`}
                    >
                      Unggah File
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeaderBgInputType("url")}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                        headerBgInputType === "url" 
                          ? "bg-indigo-100 text-indigo-700" 
                          : "text-gray-400 hover:text-gray-600 bg-gray-55"
                      }`}
                    >
                      Input URL
                    </button>
                  </div>
                </div>

                {headerBgInputType === "file" ? (
                  <div className="flex items-center space-x-4 p-4 border border-dashed border-gray-200 rounded-xl hover:bg-gray-50/50 transition duration-150">
                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 shrink-0 w-16 h-16 flex items-center justify-center">
                      {headerBgImageUrl ? (
                        <img 
                          src={headerBgImageUrl} 
                          alt="Uploaded header bg" 
                          className="h-12 w-12 object-cover rounded border border-gray-200"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <ImageIcon className="h-8 w-8 text-gray-300" />
                      )}
                    </div>
                    <div className="flex-grow min-w-0">
                      <p className="text-xs font-bold text-gray-700">Pilih gambar dekoratif untuk latar belakang</p>
                      <p className="text-[10px] text-gray-400 font-light mt-0.5">Mendukung file PNG, JPG, WebP. Direkomendasikan motif/pattern.</p>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleHeaderBgUpload}
                        className="hidden"
                        id="header-bg-picker"
                      />
                      <label
                        htmlFor="header-bg-picker"
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-600 text-[11px] font-bold rounded-lg transition duration-150 cursor-pointer shadow-sm"
                      >
                        <Upload className="h-3 w-3" />
                        <span>Pilih File Gambar</span>
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type="text"
                      value={headerBgImageUrl}
                      onChange={(e) => setHeaderBgImageUrl(e.target.value)}
                      placeholder="Masukkan URL Gambar (e.g. https://domain.com/pattern.png)"
                      className="w-full text-xs border border-gray-200 rounded-xl pl-9 pr-3.5 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none text-gray-700 font-mono"
                    />
                    <ImageIcon className="h-4 w-4 text-gray-400 absolute left-3 top-3.5" />
                  </div>
                )}

                {headerBgImageUrl && (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between px-3 py-1.5 bg-gray-50 rounded-lg text-[10px]">
                      <span className="text-gray-400 truncate max-w-[80%]">Gambar aktif (tipe: {headerBgImageUrl.startsWith("data:") ? "Base64 upload" : "URL external"})</span>
                      <button
                        type="button"
                        onClick={() => setHeaderBgImageUrl("")}
                        className="text-red-500 hover:text-red-700 font-bold"
                      >
                        Hapus Gambar Latar
                      </button>
                    </div>

                    {/* Image Opacity slider */}
                    <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                          Opasitas Gambar Latar (Transparansi Motif)
                        </label>
                        <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                          {Math.round(headerOverlayOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={headerOverlayOpacity}
                        onChange={(e) => setHeaderOverlayOpacity(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                      />
                      <p className="text-[9.5px] text-gray-400 mt-1 leading-normal">
                        Saran: Atur ke 10%-40% agar motif berpadu indah dengan warna dasar di bawahnya tanpa menutupi keterbacaan teks nama sekolah.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Box C: Kop Surat Resmi (Letterhead) */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-6 space-y-5">
            <div className="flex items-center space-x-2 pb-3 border-b border-gray-100">
              <span className="p-1.5 bg-amber-50 text-amber-600 rounded-lg font-bold text-xs">C</span>
              <h4 className="text-sm sm:text-base font-display font-bold text-gray-800">Kop Surat Resmi (Letterhead)</h4>
            </div>

            <div className="space-y-4">
              
              {/* Line 1: Yayasan */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Kop Baris 1: Nama Yayasan / Komite Atas
                </label>
                <input
                  type="text"
                  value={kopYayasan}
                  onChange={(e) => setKopYayasan(e.target.value)}
                  placeholder="Contoh: YAYASAN AL-MU'ALLAM INFOKOM"
                  className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none font-semibold text-gray-700"
                />
              </div>

              {/* Line 2: Nama Sekolah */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Kop Baris 2: Nama Satuan Pendidikan (Besar/Bold)
                </label>
                <input
                  type="text"
                  value={kopSekolah}
                  onChange={(e) => setKopSekolah(e.target.value)}
                  placeholder="Contoh: SMK AL-MU'ALLAM BEKASI"
                  className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none font-bold text-gray-800"
                  required
                />
              </div>

              {/* Line 3: NPSN / Akreditasi */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Kop Baris 3: NPSN, Akreditasi, Status Izin
                </label>
                <input
                  type="text"
                  value={kopNpsn}
                  onChange={(e) => setKopNpsn(e.target.value)}
                  placeholder="Contoh: NPSN: 69979314 - Status Akreditasi: B"
                  className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none font-medium text-gray-600"
                />
              </div>

              {/* Line 4: Alamat Lengkap */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Kop Baris 4: Alamat Jalan, RT/RW, Kecamatan, Kabupaten
                </label>
                <input
                  type="text"
                  value={kopAlamat}
                  onChange={(e) => setKopAlamat(e.target.value)}
                  placeholder="Contoh: Jl. KH. Mu'allam No. 05 Kp. Sasak Tiga, Jariraga, Sukawangi..."
                  className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none font-light text-gray-600"
                />
              </div>

              {/* Line 5: Kontak, Email, Web */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Kop Baris 5: Nomor Telepon, Email, Website Sekolah
                </label>
                <input
                  type="text"
                  value={kopKontak}
                  onChange={(e) => setKopKontak(e.target.value)}
                  placeholder="Contoh: Email: smkalmuallam@gmail.com - Website: www.smkalmuallam.sch.id"
                  className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-blue-400 outline-none font-light text-gray-500"
                />
              </div>

            </div>
          </div>

          {/* Box D: Desain Kartu QR Siswa */}
          <div className="bg-white rounded-2xl border border-gray-150 p-5 shadow-xs space-y-4">
            <div className="flex items-center space-x-2 pb-2 border-b border-gray-100">
              <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
                <Palette className="h-4.5 w-4.5" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-black font-display text-gray-900">
                  Box D: Desain Kartu QR Siswa
                </h4>
                <p className="text-[10px] text-gray-400 font-medium">
                  Atur visual kartu absen QR siswa yang dicetak
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Card Background Color */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Warna Latar Belakang Kartu
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={cardBgColor}
                    onChange={(e) => setCardBgColor(e.target.value)}
                    className="h-10 w-10 border border-gray-200 rounded-lg cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={cardBgColor}
                    onChange={(e) => setCardBgColor(e.target.value)}
                    className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3 py-2 outline-none font-mono text-gray-700"
                  />
                </div>
              </div>

              {/* Card Text Color */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Warna Teks Utama Kartu
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={cardTextColor}
                    onChange={(e) => setCardTextColor(e.target.value)}
                    className="h-10 w-10 border border-gray-200 rounded-lg cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={cardTextColor}
                    onChange={(e) => setCardTextColor(e.target.value)}
                    className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3 py-2 outline-none font-mono text-gray-700"
                  />
                </div>
              </div>

              {/* Card Header Background Color */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Warna Header Kartu
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={cardHeaderColor.startsWith("linear-gradient") ? "#1d4ed8" : cardHeaderColor}
                    onChange={(e) => setCardHeaderColor(e.target.value)}
                    className="h-10 w-10 border border-gray-200 rounded-lg cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={cardHeaderColor}
                    onChange={(e) => setCardHeaderColor(e.target.value)}
                    placeholder="Warna hex atau css gradient..."
                    className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3 py-2 outline-none font-mono text-gray-700"
                  />
                </div>
              </div>

              {/* Card Header Text Color */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Warna Teks Header Kartu
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={cardHeaderTextColor}
                    onChange={(e) => setCardHeaderTextColor(e.target.value)}
                    className="h-10 w-10 border border-gray-200 rounded-lg cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={cardHeaderTextColor}
                    onChange={(e) => setCardHeaderTextColor(e.target.value)}
                    className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3 py-2 outline-none font-mono text-gray-700"
                  />
                </div>
              </div>

              {/* Card Border Color */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Warna Bingkai Kartu
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={cardBorderColor}
                    onChange={(e) => setCardBorderColor(e.target.value)}
                    className="h-10 w-10 border border-gray-200 rounded-lg cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={cardBorderColor}
                    onChange={(e) => setCardBorderColor(e.target.value)}
                    className="w-full text-xs sm:text-sm border border-gray-200 rounded-xl px-3 py-2 outline-none font-mono text-gray-700"
                  />
                </div>
              </div>

              {/* Logo Size */}
              <div>
                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Ukuran Logo Sekolah (px): {cardLogoSize}px
                </label>
                <div className="flex items-center gap-3 h-10">
                  <input
                    type="range"
                    min="24"
                    max="60"
                    value={cardLogoSize}
                    onChange={(e) => setCardLogoSize(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Hide Photo Toggle */}
            <div className="flex items-center space-x-2.5 pt-1.5">
              <input
                type="checkbox"
                id="cardHidePhoto"
                checked={cardHidePhoto}
                onChange={(e) => setCardHidePhoto(e.target.checked)}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded cursor-pointer animate-fade-in"
              />
              <label htmlFor="cardHidePhoto" className="text-xs font-bold text-gray-700 cursor-pointer select-none">
                Sembunyikan foto siswa di kartu QR (hanya tampilkan inisial/kosong)
              </label>
            </div>

            {/* Kop Surat Resmi & Center Alignment Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3.5 border-t border-gray-100">
              <div className="flex items-start space-x-2.5">
                <input
                  type="checkbox"
                  id="cardUseOfficialKop"
                  checked={cardUseOfficialKop}
                  onChange={(e) => {
                    setCardUseOfficialKop(e.target.checked);
                    if (e.target.checked) {
                      setCardHeaderCenter(true); // default center if official kop is checked
                    }
                  }}
                  className="h-4 w-4 mt-0.5 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded cursor-pointer"
                />
                <div className="space-y-0.5 select-none">
                  <label htmlFor="cardUseOfficialKop" className="text-xs font-bold text-gray-700 cursor-pointer block">
                    Kop Surat Resmi di Kartu
                  </label>
                  <p className="text-[10px] text-gray-400 font-medium">
                    Tampilkan nama yayasan dan nama sekolah resmi dari Kop Surat di bagian header kartu.
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <input
                  type="checkbox"
                  id="cardHeaderCenter"
                  checked={cardHeaderCenter}
                  onChange={(e) => setCardHeaderCenter(e.target.checked)}
                  className="h-4 w-4 mt-0.5 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded cursor-pointer"
                />
                <div className="space-y-0.5 select-none">
                  <label htmlFor="cardHeaderCenter" className="text-xs font-bold text-gray-700 cursor-pointer block">
                    Posisikan Header di Tengah (Center)
                  </label>
                  <p className="text-[10px] text-gray-400 font-medium">
                    Posisikan logo dan teks header di bagian tengah (rata tengah) agar terlihat resmi & simetris.
                  </p>
                </div>
              </div>
            </div>

            {/* Format Foto Siswa (Shape) */}
            <div className="pt-3.5 border-t border-gray-100">
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">
                Bentuk & Ukuran Foto Siswa di Kartu
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setCardPhotoShape("rectangle")}
                  className={`p-3 rounded-xl border text-left transition flex items-center space-x-3 cursor-pointer ${
                    cardPhotoShape === "rectangle"
                      ? "border-indigo-600 bg-indigo-50/40 text-indigo-900 font-bold"
                      : "border-gray-200 bg-white hover:bg-gray-50 text-gray-700"
                  }`}
                >
                  <div className="h-9 w-7 rounded border border-gray-300 bg-gray-200 shrink-0 flex items-center justify-center font-bold text-[9px] text-gray-500 shadow-xs">
                    3x4
                  </div>
                  <div className="leading-tight">
                    <p className="text-xs font-bold">Kotak Resmi (Pasfoto 3x4)</p>
                    <p className="text-[10px] text-gray-400 font-medium">Standar pasfoto sekolah resmi</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setCardPhotoShape("circle")}
                  className={`p-3 rounded-xl border text-left transition flex items-center space-x-3 cursor-pointer ${
                    cardPhotoShape === "circle"
                      ? "border-indigo-600 bg-indigo-50/40 text-indigo-900 font-bold"
                      : "border-gray-200 bg-white hover:bg-gray-50 text-gray-700"
                  }`}
                >
                  <div className="h-8 w-8 rounded-full border border-gray-300 bg-gray-200 shrink-0 flex items-center justify-center font-bold text-[9px] text-gray-500 shadow-xs">
                    O
                  </div>
                  <div className="leading-tight">
                    <p className="text-xs font-bold">Lingkaran (Bulat)</p>
                    <p className="text-[10px] text-gray-400 font-medium">Bentuk modern melingkar</p>
                  </div>
                </button>
              </div>
            </div>

            {/* Custom Background Image Upload for Card */}
            <div className="border-t border-gray-100 pt-4">
              <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">
                Desain Gambar Latar Belakang Kartu (Background Template)
              </label>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 bg-gray-50 border border-gray-150 rounded-xl">
                <div className="relative h-16 w-24 bg-white border border-gray-200 rounded-lg overflow-hidden shrink-0 flex items-center justify-center shadow-xs">
                  {cardBgImageUrl ? (
                    <img 
                      src={cardBgImageUrl} 
                      alt="Card Background Preview" 
                      className="h-full w-full object-cover" 
                      referrerPolicy="no-referrer" 
                    />
                  ) : (
                    <div className="text-gray-300 flex flex-col items-center justify-center text-center">
                      <ImageIcon className="h-5 w-5 mb-1" />
                      <span className="text-[8px] uppercase font-bold tracking-wider">Polos (Warna)</span>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5 flex-grow">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => document.getElementById("card_bg_image_uploader")?.click()}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] sm:text-xs font-bold py-1.5 px-3 rounded-lg transition duration-150 shadow-xs cursor-pointer flex items-center gap-1.5"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Unggah Desain Latar
                    </button>
                    {cardBgImageUrl && (
                      <button
                        type="button"
                        onClick={() => setCardBgImageUrl("")}
                        className="bg-red-50 hover:bg-red-100 text-red-600 text-[10px] sm:text-xs font-bold py-1.5 px-3 rounded-lg transition duration-150 cursor-pointer"
                      >
                        Hapus Desain
                      </button>
                    )}
                  </div>
                  <p className="text-[9px] text-gray-400 font-medium">
                    Unggah desain / bingkai template kartu kosong. Mendukung PNG, JPG, WEBP. Maks 2MB.
                  </p>
                  <input
                    id="card_bg_image_uploader"
                    type="file"
                    accept="image/*"
                    onChange={handleCardBgUpload}
                    className="hidden"
                  />
                </div>
              </div>
            </div>

          </div>

          {/* Form Action Submit Button */}
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-6 sm:py-3.5 sm:px-8 rounded-xl sm:rounded-2xl shadow-md hover:shadow-lg hover:shadow-blue-200 transition duration-150 flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer w-full sm:w-auto"
            >
              <Save className="h-4 sm:h-5 w-4 sm:w-5" />
              <span>Simpan & Terapkan Perubahan</span>
            </button>
          </div>

        </form>

        {/* Right Column: Interactive Live Preview (Takes 5 Cols) */}
        <div className="xl:col-span-5 space-y-6">
          
          <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center space-x-2 text-blue-400 font-bold text-xs uppercase tracking-wider pb-2 border-b border-slate-800">
              <Eye className="h-3.5 w-3.5" />
              <span>Live Preview Header Utama</span>
            </div>

            <p className="text-[10px] text-slate-400 font-light leading-relaxed">
              Tampilan logo, nama sekolah, dan judul sistem di bagian atas aplikasi (Header Navigasi):
            </p>

            {/* Simulated Header Container */}
            <div 
              className="rounded-xl p-4 border border-white/10 shadow-lg text-white relative overflow-hidden"
              style={{
                background: headerBgColor || "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)"
              }}
            >
              {headerBgImageUrl && (
                <div 
                  className="absolute inset-0 pointer-events-none bg-cover bg-center mix-blend-overlay"
                  style={{ 
                    backgroundImage: `url(${headerBgImageUrl})`,
                    opacity: headerOverlayOpacity
                  }}
                />
              )}
              <div className="flex items-center space-x-3 relative z-10">
                <div className="p-2 bg-white/10 rounded-lg backdrop-blur-md border border-white/20 shadow-inner shrink-0">
                  {logoUrl ? (
                    <img 
                      src={logoUrl} 
                      alt="Logo Preview" 
                      className="h-8 w-8 object-contain rounded"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <GraduationCap className="h-8 w-8 text-blue-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <h1 
                    className="text-sm font-display font-black tracking-tight leading-tight truncate"
                    style={{ color: headerTextColor || "#ffffff" }}
                  >
                    {schoolName || "SMK Al-Mu'allam"}
                  </h1>
                  <p 
                    className="text-[9px] font-light tracking-wider truncate mt-0.5"
                    style={{ color: headerTextColor ? `${headerTextColor}cc` : "#bfdbfe" }}
                  >
                    {appTitle || "Sistem Presensi Siswa Mandiri"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-md space-y-4">
            <div className="flex items-center space-x-2 text-amber-600 font-bold text-xs uppercase tracking-wider pb-2 border-b border-gray-100">
              <Eye className="h-3.5 w-3.5" />
              <span>Live Preview Kop Surat Resmi</span>
            </div>

            <p className="text-[10px] text-gray-400 font-light leading-relaxed">
              Format kop surat resmi yang akan dicetak di bagian atas lembar Laporan PDF/Cetak:
            </p>

            {/* Simulated Printed Kop Surat */}
            <div className="bg-white rounded-xl p-4 border border-gray-300 shadow-inner text-gray-900 font-sans leading-tight relative overflow-hidden select-none">
              
              <div className="flex items-center space-x-4 border-b-2 border-double border-gray-800 pb-3">
                
                {/* Logo left */}
                <div className="shrink-0 w-12 h-12 border border-gray-200 rounded bg-gray-50 flex items-center justify-center p-1">
                  {logoUrl ? (
                    <img 
                      src={logoUrl} 
                      alt="Kop Logo Preview" 
                      className="h-10 w-10 object-contain"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <GraduationCap className="h-8 w-8 text-blue-600" />
                  )}
                </div>

                {/* Kop Lines */}
                <div className="flex-grow text-center text-[10px]">
                  {kopYayasan && (
                    <p className="text-[9px] font-semibold text-gray-700 tracking-wide uppercase">
                      {kopYayasan}
                    </p>
                  )}
                  <p className="text-xs font-extrabold text-black tracking-tight uppercase leading-normal mt-0.5">
                    {kopSekolah || "SMK AL-MU'ALLAM BEKASI"}
                  </p>
                  {kopNpsn && (
                    <p className="text-[8px] font-medium text-gray-600 tracking-normal mt-0.5">
                      {kopNpsn}
                    </p>
                  )}
                  {kopAlamat && (
                    <p className="text-[7.5px] font-normal text-gray-500 tracking-tight leading-relaxed">
                      {kopAlamat}
                    </p>
                  )}
                  {kopKontak && (
                    <p className="text-[7px] font-light text-gray-400 tracking-tight leading-tight italic">
                      {kopKontak}
                    </p>
                  )}
                </div>

                {/* Empty block to balance logo spacing on the right side if centered */}
                <div className="w-12 h-12 shrink-0 opacity-0"></div>

              </div>

              {/* Watermark/Label */}
              <div className="absolute right-2 bottom-1 text-[8px] text-gray-300 font-mono font-bold tracking-widest uppercase">
                Preview Kertas A4
              </div>

            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-md space-y-4">
            <div className="flex items-center space-x-2 text-indigo-600 font-bold text-xs uppercase tracking-wider pb-2 border-b border-gray-100">
              <Eye className="h-3.5 w-3.5" />
              <span>Live Preview Desain Kartu QR</span>
            </div>

            <p className="text-[10px] text-gray-400 font-light leading-relaxed">
              Format visual Kartu Identitas Absen QR Siswa dengan setelan kustomisasi saat ini:
            </p>

            {/* Simulated Student Card */}
            <div className="flex justify-center select-none">
              <div 
                className="w-[280px] rounded-2xl p-4 space-y-3.5 text-center relative overflow-hidden transition-all duration-300 animate-fade-in"
                style={{
                  background: cardBgColor,
                  color: cardTextColor,
                  borderColor: cardBorderColor,
                  borderWidth: "2px",
                  boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
                  backgroundImage: cardBgImageUrl ? `url(${cardBgImageUrl})` : undefined,
                  backgroundSize: "cover",
                  backgroundPosition: "center"
                }}
              >
                {/* Header bar */}
                <div 
                  className={`absolute top-0 left-0 right-0 px-2.5 flex items-center overflow-hidden transition-all duration-300 ${
                    cardUseOfficialKop ? 'h-16 py-1' : 'h-12'
                  } ${
                    cardHeaderCenter ? 'justify-center text-center' : 'justify-start text-left'
                  }`}
                  style={{
                    background: cardHeaderColor,
                    color: cardHeaderTextColor
                  }}
                >
                  <div className={`flex w-full items-center ${cardHeaderCenter ? 'flex-col justify-center space-y-0.5' : 'flex-row space-x-1.5'}`}>
                    {logoUrl ? (
                      <img 
                        src={logoUrl} 
                        alt="Logo" 
                        className={`object-contain rounded-sm shrink-0 bg-white/15 p-0.5 ${cardHeaderCenter ? 'mb-0.5' : ''}`}
                        style={{ height: `${Math.min(cardLogoSize, cardUseOfficialKop ? 26 : 36)}px`, width: `${Math.min(cardLogoSize, cardUseOfficialKop ? 26 : 36)}px` }}
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className={`bg-white/20 rounded-sm flex items-center justify-center shrink-0 font-bold text-[8px] ${cardHeaderCenter ? 'mb-0.5' : ''}`} style={{ height: `22px`, width: `22px` }}>
                        SMK
                      </div>
                    )}
                    <div className={`min-w-0 flex-grow ${cardHeaderCenter ? 'text-center' : 'text-left'}`}>
                      {cardUseOfficialKop ? (
                        <>
                          {kopYayasan && (
                            <h6 className="text-[6px] font-semibold tracking-tight uppercase leading-none truncate opacity-90" style={{ color: cardHeaderTextColor }}>
                              {kopYayasan}
                            </h6>
                          )}
                          <h5 className="text-[7.5px] font-black tracking-tight uppercase leading-tight truncate" style={{ color: cardHeaderTextColor }}>
                            {kopSekolah || schoolName || "SMK Al-Mu'allam"}
                          </h5>
                          <p className="text-[5.5px] font-medium tracking-wide truncate opacity-85 mt-0.5" style={{ color: cardHeaderTextColor }}>
                            KARTU ABSENSI DIGITAL SISWA
                          </p>
                        </>
                      ) : (
                        <>
                          <h5 className="text-[8.5px] font-black tracking-tight uppercase truncate" style={{ color: cardHeaderTextColor }}>
                            {schoolName || "SMK Al-Mu'allam"}
                          </h5>
                          <p className="text-[6.5px] font-light tracking-wide truncate" style={{ color: cardHeaderTextColor ? `${cardHeaderTextColor}b3` : "rgba(255,255,255,0.7)" }}>
                            KARTU ABSENSI DIGITAL SISWA
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Spacer for header */}
                <div style={{ height: cardUseOfficialKop ? "52px" : "32px" }} />

                {/* Student Photo / Initials */}
                <div className="flex flex-col items-center space-y-2.5">
                  {!cardHidePhoto ? (
                    <div className={`${
                      cardPhotoShape === "rectangle" ? "h-16 w-12 rounded-md" : "h-14 w-14 rounded-full"
                    } bg-indigo-50 border border-indigo-150 text-indigo-700 flex items-center justify-center text-lg font-black font-display shadow-inner shrink-0`}>
                      JS
                    </div>
                  ) : (
                    <div className={`${
                      cardPhotoShape === "rectangle" ? "h-16 w-12 rounded-md" : "h-14 w-14 rounded-full"
                    } bg-gray-50 border border-dashed border-gray-200 text-gray-400 flex items-center justify-center text-[10px] shrink-0`}>
                      No Foto
                    </div>
                  )}

                  <div className="space-y-0.5">
                    <h4 className="text-sm font-black leading-tight tracking-tight" style={{ color: cardTextColor }}>John Student</h4>
                    <p className="text-[10px] opacity-70 font-bold" style={{ color: cardTextColor }}>XI PPLG</p>
                    <p className="text-[9px] font-mono bg-indigo-50/50 border border-indigo-100/30 px-2 py-0.5 rounded-full inline-block font-extrabold tracking-wide mt-1" style={{ color: cardTextColor }}>
                      NIS 26001
                    </p>
                  </div>

                  {/* QR Code Placeholder */}
                  <div className="p-1.5 bg-white border border-gray-150 rounded-lg shadow-inner flex items-center justify-center">
                    <div className="h-20 w-20 bg-gray-50 rounded border border-gray-100 flex flex-col items-center justify-center text-[8px] text-indigo-600 font-bold font-mono">
                      <span>[ QR CODE ]</span>
                      <span className="text-[6px] text-gray-400 mt-1">NIS 26001</span>
                    </div>
                  </div>
                </div>

                <div className="text-[7.5px] opacity-50 border-t border-gray-150/50 pt-2 font-medium" style={{ color: cardTextColor }}>
                  Pindai kartu ini di kamera scanner absensi kelas.
                </div>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
