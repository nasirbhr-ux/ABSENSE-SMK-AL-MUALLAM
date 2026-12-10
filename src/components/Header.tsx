import React, { useState, useEffect, useRef } from "react";
import { GraduationCap, Calendar, Clock, LayoutDashboard, UserCheck, Users, BookOpen, Award, BookMarked, Briefcase, ChevronLeft, ChevronRight, Shield, ChevronDown, Wifi, LogOut, User, Lock } from "lucide-react";
import { AppBranding, Pengguna } from "../types";

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  siswaCount: number;
  branding: AppBranding;
  adminUser?: Pengguna | null;
  onOpenAdminLogin?: () => void;
  onAdminLogout?: () => void;
}

export default function Header({ 
  activeTab, 
  setActiveTab, 
  siswaCount, 
  branding,
  adminUser,
  onOpenAdminLogin,
  onAdminLogout
}: HeaderProps) {
  const [time, setTime] = useState<string>("");
  const [dateStr, setDateStr] = useState<string>("");

  const navRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);

  const checkScroll = () => {
    if (navRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = navRef.current;
      setShowLeftArrow(scrollLeft > 5);
      setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 5);
    }
  };

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        })
      );
      setDateStr(
        now.toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      );
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const el = navRef.current;
    if (el) {
      el.addEventListener("scroll", checkScroll);
      // Initial checks
      checkScroll();
      const timeoutId = setTimeout(checkScroll, 150);

      window.addEventListener("resize", checkScroll);
      
      return () => {
        el.removeEventListener("scroll", checkScroll);
        window.removeEventListener("resize", checkScroll);
        clearTimeout(timeoutId);
      };
    }
  }, []);

  // Smooth scroll active tab into view
  useEffect(() => {
    if (navRef.current) {
      const activeEl = navRef.current.querySelector('[data-active="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "center",
        });
      }
      setTimeout(checkScroll, 300);
    }
  }, [activeTab]);

  const scroll = (direction: "left" | "right") => {
    if (navRef.current) {
      const { clientWidth } = navRef.current;
      const scrollAmount = clientWidth * 0.6;
      navRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const isGuruUser = adminUser?.role === "Guru";

  const navItems = [
    { id: "dashboard", label: "Dashboard & Rekap", icon: LayoutDashboard },
    { id: "attendance", label: "Absen Harian", icon: UserCheck },
    { id: "nilai", label: "Nilai Siswa", icon: Award },
    { id: "guru", label: "Absen Guru", icon: Briefcase },
    {
      id: "admin",
      label: !adminUser ? "Portal Admin" : isGuruUser ? "Menu Khusus Guru" : "Panel Admin",
      icon: Shield,
    },
  ];

  const customTextColor = branding.headerTextColor || "#ffffff";
  const customTextSecColor = branding.headerTextColor ? `${branding.headerTextColor}cc` : "#bfdbfe";
  const customTextMutedColor = branding.headerTextColor ? `${branding.headerTextColor}aa` : "#93c5fd";

  const headerStyle: React.CSSProperties = {
    position: "relative",
    overflow: "hidden",
  };

  if (branding.headerBgColor) {
    headerStyle.background = branding.headerBgColor;
  } else {
    headerStyle.background = "linear-gradient(to right, #1d4ed8, #1e40af, #312e81)";
  }

  return (
    <header className="text-white shadow-xl no-print" style={headerStyle}>
      {/* Background Image Layer with Adjustable Opacity */}
      {branding.headerBgImageUrl && (
        <div 
          className="absolute inset-0 pointer-events-none bg-cover bg-center mix-blend-overlay"
          style={{ 
            backgroundImage: `url(${branding.headerBgImageUrl})`,
            opacity: branding.headerOverlayOpacity !== undefined ? branding.headerOverlayOpacity : 0.4
          }}
        />
      )}
      
      {/* Top Bar */}
      <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4.5 relative z-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 sm:gap-4">
          
          {/* Logo & Brand */}
          <div className="flex items-center space-x-3 sm:space-x-5">
            <div className="p-1 sm:p-1.5 bg-white/15 rounded-xl sm:rounded-2xl backdrop-blur-md border border-white/25 shadow-md shrink-0 w-12 h-12 sm:w-20 sm:h-20 md:w-24 md:h-24 flex items-center justify-center">
              {branding.logoUrl ? (
                <img 
                  src={branding.logoUrl} 
                  alt="School Logo" 
                  className="h-full w-full object-contain rounded-lg"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <GraduationCap className="h-8 w-8 sm:h-12 sm:w-12 text-blue-300" />
              )}
            </div>
            <div className="min-w-0">
              <h1 
                className="text-xl sm:text-3xl md:text-4xl lg:text-5xl font-display font-black tracking-tight leading-tight truncate"
                style={branding.headerTextColor ? { color: customTextColor } : { backgroundImage: "linear-gradient(to right, #ffffff, #dbeafe, #c7d2fe)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}
              >
                {branding.schoolName}
              </h1>
              <p 
                className="text-[10px] sm:text-xs md:text-sm font-light tracking-wider mt-1 truncate"
                style={{ color: customTextSecColor }}
              >
                {branding.appTitle}
              </p>
            </div>
          </div>

          {/* Clock & Stats */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <div 
              className="flex items-center space-x-1.5 sm:space-x-2 bg-black/20 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-white/5 backdrop-blur-sm text-[11px] sm:text-xs md:text-sm"
              style={{ borderColor: branding.headerTextColor ? `${branding.headerTextColor}15` : undefined }}
            >
              <Calendar className="h-3 w-3 sm:h-3.5 sm:w-3.5" style={{ color: customTextMutedColor }} />
              <span className="font-medium" style={{ color: branding.headerTextColor ? customTextColor : "#f3f4f6" }}>{dateStr}</span>
            </div>
            
            <div className="flex items-center space-x-1.5 sm:space-x-2 bg-black/20 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-white/5 backdrop-blur-sm text-[11px] sm:text-xs md:text-sm font-mono">
              <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-emerald-400 animate-pulse" />
              <span className="font-semibold text-emerald-300">{time}</span>
            </div>

            <div className="hidden md:flex items-center space-x-1.5 bg-emerald-500/20 px-2.5 py-1.5 rounded-lg border border-emerald-400/30 text-[11px] text-emerald-200 font-sans font-medium">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <Wifi className="h-3 w-3 text-emerald-300" />
              <span>Realtime Multi-Device</span>
            </div>

            {adminUser && (
              <div className="flex items-center gap-1.5 bg-emerald-500/20 border border-emerald-400/30 p-1 px-2.5 rounded-xl shadow-sm">
                <div className="flex items-center gap-1.5 text-emerald-200 text-xs font-semibold">
                  <Shield className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="truncate max-w-[120px] sm:max-w-[160px]">
                    {adminUser.nama} ({isGuruUser ? "Guru" : "Admin"})
                  </span>
                </div>
                {onAdminLogout && (
                  <button
                    onClick={onAdminLogout}
                    title={isGuruUser ? "Keluar Menu Guru" : "Kunci / Logout Panel Admin"}
                    className="p-1 text-rose-300 hover:text-rose-100 hover:bg-rose-500/20 rounded-lg transition cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Tabs / Navigation */}
      <div className="border-t border-white/10 bg-black/15 relative">
        <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 relative flex items-center">
          
          {/* Left Arrow Button for Sliding on Mobile */}
          {showLeftArrow && (
            <button
              onClick={() => scroll("left")}
              className="absolute left-1 z-10 bg-blue-900/90 text-white p-2 rounded-full shadow-lg border border-white/20 backdrop-blur-md focus:outline-none hover:bg-blue-800 transition active:scale-90 flex items-center justify-center cursor-pointer animate-fade-in"
              style={{ top: "50%", transform: "translateY(-50%)" }}
              aria-label="Geser Kiri"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}

          {/* Right Arrow Button for Sliding on Mobile */}
          {showRightArrow && (
            <button
              onClick={() => scroll("right")}
              className="absolute right-1 z-10 bg-blue-900/90 text-white p-2 rounded-full shadow-lg border border-white/20 backdrop-blur-md focus:outline-none hover:bg-blue-800 transition active:scale-90 flex items-center justify-center cursor-pointer animate-fade-in"
              style={{ top: "50%", transform: "translateY(-50%)" }}
              aria-label="Geser Kanan"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}

          <nav 
            ref={navRef}
            className="flex space-x-1 py-1.5 sm:py-2 w-full overflow-x-auto scrollbar-none scroll-smooth" 
            aria-label="Tabs"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const handleTabClick = () => {
                if (item.id === "admin" && !adminUser && onOpenAdminLogin) {
                  onOpenAdminLogin();
                } else {
                  setActiveTab(item.id);
                }
              };
              return (
                <button
                  key={item.id}
                  data-active={isActive}
                  onClick={handleTabClick}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-lg font-sans font-medium text-xs sm:text-sm transition-all duration-200 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "bg-white text-blue-900 shadow-md transform scale-102 font-bold"
                      : "text-blue-100 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${isActive ? "text-blue-700" : "text-blue-300"}`} />
                  <span>{item.label}</span>
                  {item.id === "admin" && !adminUser && (
                    <Lock className="h-3 w-3 text-amber-300 ml-0.5" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
