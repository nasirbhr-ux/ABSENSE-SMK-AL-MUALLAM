import React, { useState, useEffect, useRef } from "react";
import { Siswa, RekorAbsen, StatusKehadiran, AppBranding } from "../types";
import { 
  Calendar, CheckCircle, HelpCircle, Save, Info, BookOpen, Layers, X, Send, Bell,
  QrCode, Camera, Printer, ScanLine, AlertCircle, RefreshCw, Volume2, UserCheck, Download, Clock
} from "lucide-react";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { normalizeDateToISO, getLocalISODate } from "../services/firebaseSync";

interface AttendanceManualProps {
  students: Siswa[];
  savedRecords: RekorAbsen[];
  onSaveAttendance: (records: RekorAbsen[], immediate?: boolean) => void;
  subjects: string[];
  branding?: AppBranding;
  initialSelectedStudentForCard?: Siswa | null;
  onClearInitialStudentForCard?: () => void;
}

export default function AttendanceManual({
  students,
  savedRecords,
  onSaveAttendance,
  subjects,
  branding,
  initialSelectedStudentForCard,
  onClearInitialStudentForCard,
}: AttendanceManualProps) {
  const [selectedDate, setSelectedDate] = useState<string>(getLocalISODate());
  
  // Class Filter, Subject & Jam Ke (J1 - J3)
  const [filterKelas, setFilterKelas] = useState<string>("Semua");
  const [selectedSubject, setSelectedSubject] = useState<string>(
    subjects.length > 0 ? subjects[0] : "Umum"
  );
  const [selectedJam, setSelectedJam] = useState<"J1" | "J2" | "J3">("J1");

  const jamOptions: { id: "J1" | "J2" | "J3"; label: string; short: string; desc: string }[] = [
    { id: "J1", label: "Jam 1 (J1)", short: "J1", desc: "Absensi Jam Ke-1" },
    { id: "J2", label: "Jam 2 (J2)", short: "J2", desc: "Absensi Jam Ke-2" },
    { id: "J3", label: "Jam 3 (J3)", short: "J3", desc: "Absensi Jam Ke-3" },
  ];

  // Local states for storing selected attendance options before saving
  const [attendanceState, setAttendanceState] = useState<Record<string, StatusKehadiran>>({});
  const [isSavedRecently, setIsSavedRecently] = useState<boolean>(false);
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<string>("");
  const [autoSaveNotice, setAutoSaveNotice] = useState<string>("");

  // WhatsApp states
  const [showWAModal, setShowWAModal] = useState<boolean>(false);
  const [alpaStudentsForWA, setAlpaStudentsForWA] = useState<Siswa[]>([]);
  const [waSentStatus, setWaSentStatus] = useState<Record<string, boolean>>({});

  // Method Tabs state
  const [activeMethodTab, setActiveMethodTab] = useState<"manual" | "qr" | "cards">("manual");

  // QR Scanning States
  const [cameraError, setCameraError] = useState<string>("");
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanLog, setScanLog] = useState<{ nis: string; nama: string; kelas: string; waktu: string; status: string }[]>([]);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const [scanFeedback, setScanFeedback] = useState<{ student: Siswa; time: string; alreadyScanned?: boolean } | null>(null);
  const [qrSavedNotice, setQrSavedNotice] = useState<string>("");

  // Preload speech synthesis voices for Indonesian pronunciation
  useEffect(() => {
    if ("speechSynthesis" in window) {
      const loadVoices = () => {
        window.speechSynthesis.getVoices();
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // QR Generator States
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});
  const [selectedStudentForCard, setSelectedStudentForCard] = useState<Siswa | null>(null);
  const [searchCardQuery, setSearchCardQuery] = useState<string>("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameId = useRef<number | null>(null);

  // Ensure selectedSubject resets to first available if subjects list changes
  useEffect(() => {
    if (subjects.length > 0 && !subjects.includes(selectedSubject)) {
      setSelectedSubject(subjects[0]);
    }
  }, [subjects]);

  // Reset recently saved state on filter, date, or jam change
  useEffect(() => {
    setIsSavedRecently(false);
  }, [selectedDate, filterKelas, selectedSubject, selectedJam]);

  // Pre-index saved records for all slots of the selected date for O(1) fast lookup
  const savedRecordsAllSlotsForDateMap = React.useMemo(() => {
    const map = new Map<string, StatusKehadiran>();
    const selIso = normalizeDateToISO(selectedDate);
    savedRecords.forEach((r) => {
      const rIso = normalizeDateToISO(r.tanggal);
      if (rIso === selIso) {
        const nis = (r.nis || "").trim();
        const jam = r.jamKe || "J1";
        map.set(`${nis}_${jam}`, r.status);
      }
    });
    return map;
  }, [savedRecords, selectedDate]);

  // When date, students, subject, or jamKe changes, load existing attendance if saved
  useEffect(() => {
    const newState: Record<string, StatusKehadiran> = {};
    
    students.forEach((s) => {
      const cleanNis = (s.nis || "").trim();
      const matchStatus = savedRecordsAllSlotsForDateMap.get(`${cleanNis}_${selectedJam}`);
      if (matchStatus) {
        newState[s.nis] = matchStatus;
      } else {
        newState[s.nis] = "Hadir"; // Default status
      }
    });
    
    setAttendanceState(newState);
  }, [selectedDate, students, savedRecordsAllSlotsForDateMap, selectedSubject, selectedJam]);

  // Generate QR Codes for all students
  useEffect(() => {
    const generateAllQrs = async () => {
      const urls: Record<string, string> = {};
      for (const student of students) {
        try {
          const url = await QRCode.toDataURL(student.nis, {
            margin: 1,
            width: 200,
            color: {
              dark: "#1e3a8a",
              light: "#ffffff"
            }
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

  // Clean up camera on tab change or component unmount
  useEffect(() => {
    if (activeMethodTab !== "qr") {
      stopCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMethodTab]);

  useEffect(() => {
    if (initialSelectedStudentForCard) {
      setSelectedStudentForCard(initialSelectedStudentForCard);
      setActiveMethodTab("cards");
      if (onClearInitialStudentForCard) {
        onClearInitialStudentForCard();
      }
    }
  }, [initialSelectedStudentForCard, onClearInitialStudentForCard]);

  useEffect(() => {
    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const playBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 note
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      
      oscillator.start();
      gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.15);
      oscillator.stop(audioCtx.currentTime + 0.15);
    } catch (e) {
      console.error("Audio beep failed", e);
    }
  };

  const formatNamaUntukBahasaIndonesia = (nama: string): string => {
    if (!nama) return "";
    let text = nama.trim();

    // Expands common abbreviations in Indonesian names for speech synthesis
    text = text.replace(/\bM\.\s*/gi, "Muhammad ");
    text = text.replace(/\bMuhamad\b/gi, "Muhammad ");
    text = text.replace(/\bMh\.\s*/gi, "Muhammad ");
    text = text.replace(/\bA\.\s*/gi, "Ahmad ");
    text = text.replace(/\bAb\.\s*/gi, "Abdul ");
    text = text.replace(/\bR\.\s*/gi, "Raden ");
    text = text.replace(/\bS\.\s*/gi, "Siti ");
    text = text.replace(/\bSt\.\s*/gi, "Siti ");
    text = text.replace(/\bN\.\s*/gi, "Nur ");

    // Strip academic degrees or titles
    text = text.replace(/,?\s*(S\.Pd|S\.Kom|M\.Pd|M\.T|S\.T|S\.E|S\.H|S\.Si|S\.Ag|S\.IP|A\.Md|M\.Ag|M\.M|M\.Kom)(\.[a-zA-Z]*)?/gi, "");

    // Remove punctuation causing TTS engines to spell out "dot" or stutter
    text = text.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, " ");

    return text.replace(/\s+/g, " ").trim();
  };

  const speakGreeting = (nama: string) => {
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const namaFormatted = formatNamaUntukBahasaIndonesia(nama);
        // Ejaan Bahasa Indonesia yang jelas
        const textToSpeak = `Hadir, ${namaFormatted}`;
        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        utterance.lang = "id-ID";
        utterance.rate = 0.9;
        utterance.pitch = 1.0;

        // Cari suara Bahasa Indonesia
        const voices = window.speechSynthesis.getVoices();
        const idVoice = voices.find(
          (v) =>
            v.lang === "id-ID" ||
            v.lang === "id_ID" ||
            v.lang.toLowerCase().startsWith("id") ||
            v.name.toLowerCase().includes("indonesia") ||
            v.name.toLowerCase().includes("indonesian")
        );
        if (idVoice) {
          utterance.voice = idVoice;
        }

        window.speechSynthesis.speak(utterance);
      }
    } catch (e) {
      console.error("Speech synthesis failed", e);
    }
  };

  const playWarningBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const playBeepAtTime = (startTime: number) => {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.type = "sawtooth";
        oscillator.frequency.setValueAtTime(330, startTime);
        gainNode.gain.setValueAtTime(0.08, startTime);
        
        oscillator.start(startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.00001, startTime + 0.12);
        oscillator.stop(startTime + 0.12);
      };

      playBeepAtTime(audioCtx.currentTime);
      playBeepAtTime(audioCtx.currentTime + 0.15);
    } catch (e) {
      console.error("Audio warning beep failed", e);
    }
  };

  const speakWarning = (nama: string) => {
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const namaFormatted = formatNamaUntukBahasaIndonesia(nama);
        const textToSpeak = `Peringatan! ${namaFormatted} sudah melakukan presensi`;
        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        utterance.lang = "id-ID";
        utterance.rate = 0.9;
        utterance.pitch = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const idVoice = voices.find(
          (v) =>
            v.lang === "id-ID" ||
            v.lang === "id_ID" ||
            v.lang.toLowerCase().startsWith("id") ||
            v.name.toLowerCase().includes("indonesia") ||
            v.name.toLowerCase().includes("indonesian")
        );
        if (idVoice) {
          utterance.voice = idVoice;
        }

        window.speechSynthesis.speak(utterance);
      }
    } catch (e) {
      console.error("Speech synthesis failed", e);
    }
  };

  const startCamera = async () => {
    setCameraError("");
    setIsScanning(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute("playsinline", "true");
        videoRef.current.play();
      }
      // Start scanning loop
      animationFrameId.current = requestAnimationFrame(scanFrame);
    } catch (err: any) {
      console.error("Error accessing camera:", err);
      setCameraError("Gagal mengakses kamera. Pastikan Anda memberikan izin akses kamera.");
      setIsScanning(false);
    }
  };

  const stopCamera = () => {
    setIsScanning(false);
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "dontInvert",
        });
        
        if (code && code.data) {
          handleQrScanned(code.data);
        }
      }
    }
    
    // Continue loop if still scanning
    if (streamRef.current) {
      animationFrameId.current = requestAnimationFrame(scanFrame);
    }
  };

  const handleQrScanned = (decodedText: string) => {
    const scannedNis = decodedText.trim();
    
    // Cooldown check (5 seconds)
    const now = Date.now();
    if (cooldowns[scannedNis] && now - cooldowns[scannedNis] < 5000) {
      return;
    }
    
    // Find student by NIS
    const student = students.find((s) => s.nis === scannedNis);
    if (!student) {
      return;
    }
    
    setCooldowns((prev) => ({
      ...prev,
      [scannedNis]: now,
    }));
    
    const timeStr = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

    // Check if student has already been marked as 'Hadir' on this date and Jam (J1/J2/J3)
    const existingRecord = savedRecords.find(
      (r) => 
        r.tanggal === selectedDate && 
        r.nis === student.nis && 
        (r.jamKe || "J1") === selectedJam
    );

    const isAlreadyHadir = existingRecord && existingRecord.status === "Hadir";

    if (isAlreadyHadir) {
      // Already marked as Present! Play warning sound and speak warning
      playWarningBeep();
      speakWarning(student.nama);

      setScanFeedback({
        student,
        time: existingRecord.waktu || timeStr,
        alreadyScanned: true,
      });

      // Add warning to scanning logs
      setScanLog((prev) => [
        {
          nis: student.nis,
          nama: student.nama,
          kelas: student.kelas,
          waktu: timeStr,
          status: "Ditolak (Sudah Hadir)",
        },
        ...prev.slice(0, 49),
      ]);

      // Clear feedback after 3.5 seconds
      setTimeout(() => {
        setScanFeedback((prev) => {
          if (prev?.student.nis === student.nis) {
            return null;
          }
          return prev;
        });
      }, 3500);

      return;
    }
    
    // Play sound and voice
    playBeep();
    speakGreeting(student.nama);
    
    // Show visual confirmation popup
    setScanFeedback({
      student,
      time: timeStr,
    });
    
    // Automatically save record via onSaveAttendance
    const newRecord: RekorAbsen = {
      tanggal: selectedDate,
      nis: student.nis,
      nama: student.nama,
      kelas: student.kelas,
      status: "Hadir",
      metode: "QR",
      waktu: timeStr,
      mataPelajaran: selectedSubject,
      jamKe: selectedJam,
    };
    
    onSaveAttendance([newRecord]);
    
    // Add to scanning logs
    setScanLog((prev) => [
      {
        nis: student.nis,
        nama: student.nama,
        kelas: student.kelas,
        waktu: timeStr,
        status: "Hadir",
      },
      ...prev.slice(0, 49),
    ]);
    
    // Clear feedback after 3.5 seconds
    setTimeout(() => {
      setScanFeedback((prev) => {
        if (prev?.student.nis === student.nis) {
          return null;
        }
        return prev;
      });
    }, 3500);
  };

  const handleSaveQrLog = () => {
    const validLogs = scanLog.filter((log) => log.status === "Hadir");
    if (validLogs.length === 0) {
      if (scanLog.length === 0) {
        setQrSavedNotice("⚠️ Belum ada pindaian QR pada sesi ini.");
      } else {
        setQrSavedNotice("⚠️ Semua pindaian QR pada histori sesi ini sudah tersimpan atau ditolak karena ganda.");
      }
      setTimeout(() => setQrSavedNotice(""), 4000);
      return;
    }

    const recordsToSave: RekorAbsen[] = validLogs.map((log) => ({
      tanggal: selectedDate,
      nis: log.nis,
      nama: log.nama,
      kelas: log.kelas,
      status: "Hadir",
      metode: "QR",
      waktu: log.waktu,
      mataPelajaran: selectedSubject,
      jamKe: selectedJam,
    }));

    onSaveAttendance(recordsToSave);
    playBeep();

    setQrSavedNotice(`✓ Berhasil menyimpan ${recordsToSave.length} data presensi siswa (${selectedJam}) dari pindaian QR ke Histori Presensi & Database!`);
    setIsSavedRecently(true);

    setTimeout(() => {
      setQrSavedNotice("");
      setIsSavedRecently(false);
    }, 4000);
  };

  const handleStatusChange = (nis: string, status: StatusKehadiran) => {
    // 1. Immediately update local state
    setAttendanceState((prev) => ({
      ...prev,
      [nis]: status,
    }));

    // 2. Find student details
    const student = students.find((s) => s.nis === nis);
    if (!student) return;

    // 3. Construct attendance record with all details
    const timeNow = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    const singleRecord: RekorAbsen = {
      tanggal: selectedDate,
      nis: student.nis,
      nama: student.nama,
      kelas: student.kelas,
      status: status,
      metode: "Manual",
      waktu: timeNow,
      mataPelajaran: selectedSubject,
      jamKe: selectedJam,
    };

    // 4. Save immediately and automatically to records and database!
    onSaveAttendance([singleRecord], true);

    // 5. Update UI feedback
    const timeWithSec = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setLastAutoSavedAt(timeWithSec);
    setAutoSaveNotice(`✓ ${student.nama} (${status}) tersimpan otomatis (${selectedJam})!`);
    setIsSavedRecently(true);

    // 6. Handle WhatsApp alert modal preparation if Alfa
    if (status === "Alfa") {
      setAlpaStudentsForWA((prev) => {
        if (prev.some((s) => s.nis === student.nis)) return prev;
        return [...prev, student];
      });
    } else {
      setAlpaStudentsForWA((prev) => prev.filter((s) => s.nis !== student.nis));
    }
  };

  // Get unique classes for filtering
  const classes = ["Semua", ...Array.from(new Set(students.map((s) => s.kelas)))];

  // Filter students based on dropdown
  const displayedStudents = students.filter(
    (s) => filterKelas === "Semua" || s.kelas === filterKelas
  );

  const handleMarkAllHadir = () => {
    const timeNow = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    const newState = { ...attendanceState };
    const recordsToSave: RekorAbsen[] = [];

    displayedStudents.forEach((s) => {
      newState[s.nis] = "Hadir";
      recordsToSave.push({
        tanggal: selectedDate,
        nis: s.nis,
        nama: s.nama,
        kelas: s.kelas,
        status: "Hadir",
        metode: "Manual",
        waktu: timeNow,
        mataPelajaran: selectedSubject,
        jamKe: selectedJam,
      });
    });

    setAttendanceState(newState);
    onSaveAttendance(recordsToSave, true);

    const timeWithSec = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setLastAutoSavedAt(timeWithSec);
    setAutoSaveNotice(`✓ Seluruh siswa (${displayedStudents.length} siswa) berhasil ditandai Hadir & tersimpan otomatis (${selectedJam})!`);
    setIsSavedRecently(true);
  };

  const handleMarkAllAlfa = () => {
    const timeNow = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    const newState = { ...attendanceState };
    const recordsToSave: RekorAbsen[] = [];

    displayedStudents.forEach((s) => {
      newState[s.nis] = "Alfa";
      recordsToSave.push({
        tanggal: selectedDate,
        nis: s.nis,
        nama: s.nama,
        kelas: s.kelas,
        status: "Alfa",
        metode: "Manual",
        waktu: timeNow,
        mataPelajaran: selectedSubject,
        jamKe: selectedJam,
        keterangan: "Tanpa Keterangan",
      });
    });

    setAttendanceState(newState);
    onSaveAttendance(recordsToSave, true);

    const timeWithSec = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setLastAutoSavedAt(timeWithSec);
    setAutoSaveNotice(`✓ Seluruh siswa (${displayedStudents.length} siswa) berhasil ditandai Tidak Masuk / Alfa & tersimpan otomatis (${selectedJam})!`);
    setIsSavedRecently(true);

    // Prepare WhatsApp alert list for absent students
    setAlpaStudentsForWA(displayedStudents);
  };

  // Helper to format phone number for WhatsApp
  const formatPhoneNumberForWA = (phone: string): string => {
    let clean = phone.replace(/[^0-9]/g, ""); // strip non-numeric
    if (clean.startsWith("0")) {
      clean = "62" + clean.slice(1);
    }
    return clean;
  };

  // Helper to generate custom WhatsApp message
  const generateWAMessage = (siswa: Siswa, dateStr: string, mapel: string, jamKe: string = selectedJam) => {
    const dateFormatted = new Date(dateStr).toLocaleDateString("id-ID", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const jamLabel = jamKe === "J1" ? "Jam ke-1 (J1)" : jamKe === "J2" ? "Jam ke-2 (J2)" : "Jam ke-3 (J3)";
    
    return `Assalamualaikum Wr. Wb.

Yth. Bapak/Ibu ${siswa.namaWali || "Wali Murid"}, orang tua dari ${siswa.nama} (Kelas ${siswa.kelas}).

Dengan ini kami menginformasikan bahwa pada hari *${dateFormatted}* pada sesi *${jamLabel}* kegiatan belajar mengajar mata pelajaran *${mapel}*, putra/putri Bapak/Ibu tercatat *ALPA* (Tidak Masuk Sekolah tanpa keterangan).

Mohon kerja samanya untuk mendampingi serta mengonfirmasi alasan ketidakhadiran ananda ke pihak sekolah. Terima kasih atas perhatian Bapak/Ibu.

Wassalamualaikum Wr. Wb.

-- SMK Al-Mu'allam --`;
  };

  const handleSendAllWA = () => {
    alpaStudentsForWA.forEach((siswa, index) => {
      const waText = generateWAMessage(siswa, selectedDate, selectedSubject, selectedJam);
      const waPhone = formatPhoneNumberForWA(siswa.kontakWali || "");
      const waUrl = `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(waText)}`;
      
      setTimeout(() => {
        window.open(waUrl, "_blank", "noopener,noreferrer");
        setWaSentStatus(prev => ({ ...prev, [siswa.nis]: true }));
      }, index * 1000);
    });
  };

  const handleSave = () => {
    const timeNow = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    const recordsToSave: RekorAbsen[] = displayedStudents.map((s) => ({
      tanggal: selectedDate,
      nis: s.nis,
      nama: s.nama,
      kelas: s.kelas,
      status: attendanceState[s.nis] || "Hadir",
      metode: "Manual",
      waktu: timeNow,
      mataPelajaran: selectedSubject,
      jamKe: selectedJam,
    }));

    onSaveAttendance(recordsToSave, true);
    setIsSavedRecently(true);

    const timeWithSec = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setLastAutoSavedAt(timeWithSec);
    setAutoSaveNotice(`✓ Semua ${recordsToSave.length} data presensi siswa (${selectedJam}) tersimpan ke database!`);

    // Identify students marked "Alfa" (Alpa) and prepare WhatsApp alerts
    const alpas = recordsToSave
      .filter((r) => r.status === "Alfa")
      .map((r) => students.find((s) => s.nis === r.nis))
      .filter((s): s is Siswa => !!s);

    if (alpas.length > 0) {
      setAlpaStudentsForWA(alpas);
      // Reset sent statuses for this session to false initially
      const initialSentStatus: Record<string, boolean> = {};
      alpas.forEach((siswa) => {
        initialSentStatus[siswa.nis] = false;
      });
      setWaSentStatus(initialSentStatus);
      setShowWAModal(true);
    }
  };

  // Check if attendance for this date & class & jamKe is already saved
  const isJamSaved = (jam: "J1" | "J2" | "J3") =>
    displayedStudents.length > 0 && displayedStudents.every((s) => 
      savedRecords.some((r) => 
        r.tanggal === selectedDate && 
        r.nis === s.nis && 
        (r.jamKe || "J1") === jam
      )
    );

  const isAlreadySaved = isJamSaved(selectedJam);

  return (
    <div className="bg-white p-3.5 sm:p-6 rounded-xl sm:rounded-2xl shadow-md border border-gray-100">
      
      {/* Title & Controls */}
      <div className="flex flex-col xl:flex-row justify-between xl:items-center gap-3 sm:gap-4 mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-gray-100">
        <div>
          <h3 className="text-sm sm:text-lg font-display font-bold text-gray-800 flex items-center space-x-2">
            <Calendar className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-600" />
            <span>📝 Menu Absen Harian Mandiri</span>
          </h3>
          <p className="text-[10px] sm:text-xs text-gray-400 mt-1">
            Pilih mata pelajaran, kelas, dan tanggal absensi lalu tandai kehadiran siswa di bawah ini.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 w-full xl:w-auto">
          {/* Jam Ke Selector (Jam 1 - Jam 3) */}
          <div>
            <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1">
              <Clock className="h-3 w-3 text-emerald-600" />
              <span>Pilihan Jam Absen</span>
            </label>
            <select
              value={selectedJam}
              onChange={(e) => setSelectedJam(e.target.value as "J1" | "J2" | "J3")}
              className="border-2 border-emerald-500 bg-emerald-50/50 p-2 text-xs sm:text-sm rounded-xl focus:ring-2 focus:ring-emerald-400 outline-none w-full font-extrabold text-emerald-900 cursor-pointer"
            >
              <option value="J1">⏰ Jam 1 (J1)</option>
              <option value="J2">⏰ Jam 2 (J2)</option>
              <option value="J3">⏰ Jam 3 (J3)</option>
            </select>
          </div>

          {/* Subject Filter */}
          <div>
            <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1">
              <BookOpen className="h-3 w-3 text-indigo-500" />
              <span>Mata Pelajaran</span>
            </label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="border border-gray-200 p-2 text-xs sm:text-sm rounded-xl bg-white focus:ring-2 focus:ring-emerald-400 outline-none w-full font-semibold text-gray-700"
            >
              {subjects.length === 0 ? (
                <option value="Umum">Umum / Semua Pelajaran</option>
              ) : (
                subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    📚 {sub}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Class Filter */}
          <div>
            <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1 flex items-center gap-1">
              <Layers className="h-3 w-3 text-blue-500" />
              <span>Filter Kelas</span>
            </label>
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="border border-gray-200 p-2 text-xs sm:text-sm rounded-xl bg-white focus:ring-2 focus:ring-emerald-400 outline-none w-full font-medium text-gray-700"
            >
              {classes.map((cls) => (
                <option key={cls} value={cls}>
                  {cls === "Semua" ? "🏫 Semua Kelas" : cls}
                </option>
              ))}
            </select>
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wider mb-0.5 sm:mb-1">
              Tanggal Absen
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="border border-gray-200 p-2 text-xs sm:text-sm rounded-xl focus:ring-2 focus:ring-emerald-400 outline-none transition font-medium text-gray-700 w-full"
            />
          </div>
        </div>
      </div>

      {/* Quick Session Selector Bar: Jam 1 (J1) - Jam 2 (J2) - Jam 3 (J3) */}
      <div className="mb-5 bg-slate-50 border border-slate-200/80 p-3 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-xs">
            <Clock className="h-4 w-4" />
          </div>
          <div>
            <span className="text-xs sm:text-sm font-extrabold text-slate-800 block">
              Sesi Absensi Harian (3 Kali Sehari: J1 - J3)
            </span>
            <span className="text-[10px] sm:text-xs text-slate-500">
              Pilih sesi jam pelajaran yang sedang berlangsung untuk mencatat kehadiran siswa:
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
          {jamOptions.map((jam) => {
            const active = selectedJam === jam.id;
            const saved = isJamSaved(jam.id);
            return (
              <button
                key={jam.id}
                type="button"
                onClick={() => setSelectedJam(jam.id)}
                className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-1.5 cursor-pointer border ${
                  active
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-md scale-[1.02]"
                    : "bg-white hover:bg-indigo-50/60 text-slate-700 border-slate-200"
                }`}
              >
                <span>{jam.label}</span>
                {saved && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                      active ? "bg-emerald-400 text-slate-950" : "bg-emerald-100 text-emerald-700"
                    }`}
                    title={`Absensi ${jam.label} sudah tersimpan`}
                  >
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Method Tabs Selector */}
      <div className="flex border-b border-gray-100 mb-6 gap-2">
        <button
          onClick={() => setActiveMethodTab("manual")}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition duration-150 cursor-pointer ${
            activeMethodTab === "manual"
              ? "border-emerald-600 text-emerald-600"
              : "border-transparent text-gray-400 hover:text-gray-600 font-medium"
          }`}
        >
          <UserCheck className="h-4 w-4" />
          <span>Input Manual</span>
        </button>
        <button
          onClick={() => setActiveMethodTab("qr")}
          className={`pb-3 px-4 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition duration-150 cursor-pointer ${
            activeMethodTab === "qr"
              ? "border-emerald-600 text-emerald-600"
              : "border-transparent text-gray-400 hover:text-gray-600 font-medium"
          }`}
        >
          <QrCode className="h-4 w-4" />
          <span>Kamera QR Scanner</span>
          <span className="bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full font-bold animate-pulse">LIVE</span>
        </button>
      </div>

      {activeMethodTab === "manual" && (
        <>
          {/* Saved / Auto-Save Sync Status Marker */}
          <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center space-x-3 text-xs sm:text-sm">
              <div className="relative flex h-3 w-3 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-600"></span>
              </div>
              <div>
                <p className="font-bold text-emerald-950 flex items-center gap-2">
                  <span>⚡ Presensi Otomatis Real-Time ({selectedJam})</span>
                  <span className="text-[10px] bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full font-extrabold">AUTO-SAVE AKTIF</span>
                </p>
                <p className="text-[10px] sm:text-xs text-emerald-700 font-light mt-0.5">
                  {autoSaveNotice ? (
                    <strong className="font-semibold text-emerald-900">{autoSaveNotice}</strong>
                  ) : (
                    <span>
                      Setiap klik <strong>Hadir (🟢)</strong>, <strong>Izin (🔵)</strong>, <strong>Sakit (🟡)</strong>, atau <strong>Alfa (🔴)</strong> langsung tersimpan otomatis & tampil di <strong>Rekap Bulanan</strong>.
                    </span>
                  )}
                </p>
              </div>
            </div>
            {lastAutoSavedAt ? (
              <span className="text-[10px] font-mono font-bold bg-white/90 border border-emerald-200 text-emerald-800 px-2.5 py-1 rounded-lg shadow-2xs shrink-0 self-end sm:self-auto">
                ✓ Tersimpan: {lastAutoSavedAt}
              </span>
            ) : isAlreadySaved ? (
              <span className="text-[10px] font-bold bg-emerald-200 text-emerald-900 px-2 py-1 rounded-lg shrink-0 self-end sm:self-auto">
                ✓ DATA TERDAFTAR
              </span>
            ) : (
              <span className="text-[10px] font-bold bg-blue-100 text-blue-800 px-2 py-1 rounded-lg shrink-0 self-end sm:self-auto">
                SIAP MENCATAT
              </span>
            )}
          </div>

      {/* Table Section */}
      {students.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <HelpCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm Silakan tambahkan data siswa di menu 'Kelola Siswa' terlebih dahulu.">Silakan tambahkan data siswa di menu "Kelola Siswa" terlebih dahulu.</p>
        </div>
      ) : displayedStudents.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <HelpCircle className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm">Tidak ada siswa yang terdaftar di kelas "{filterKelas}".</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <span className="text-xs sm:text-sm font-bold text-gray-600 tracking-wide">
              📋 DAFTAR KEHADIRAN SISWA ({displayedStudents.length} SISWA)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMarkAllHadir}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl transition cursor-pointer shadow-xs flex items-center gap-1.5"
                title="Tandai semua siswa hadir di sesi ini"
              >
                <span>🟢</span>
                <span>Hadir Semua</span>
              </button>
              <button
                type="button"
                onClick={handleMarkAllAlfa}
                className="text-xs font-bold text-red-700 hover:text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl transition cursor-pointer shadow-xs flex items-center gap-1.5"
                title="Tandai semua siswa tidak masuk / alfa di sesi ini"
              >
                <span>🔴</span>
                <span>Tidak Masuk / Alfa Semua</span>
              </button>
            </div>
          </div>

          {/* Expanded Table Container without max-height limits */}
          <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-sm bg-white">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-gray-100 text-gray-700 text-xs font-bold uppercase tracking-wider border-b border-gray-200">
                  <th className="p-2.5 sm:p-3.5 border-r border-gray-200 text-center w-9 sm:w-12 bg-gray-100 sticky left-0 z-20">No</th>
                  <th className="p-2.5 sm:p-3.5 border-r border-gray-200 hidden sm:table-cell min-w-[90px]">NIS</th>
                  <th className="p-2.5 sm:p-3.5 border-r border-gray-200 min-w-[130px] sm:min-w-[180px] bg-gray-100 sticky left-9 sm:left-12 z-20 shadow-xs">Nama Siswa</th>
                  <th className="p-2.5 sm:p-3.5 border-r border-gray-200 hidden md:table-cell min-w-[90px]">Kelas</th>
                  <th className="p-2.5 sm:p-3.5 border-r border-gray-200 text-center min-w-[120px]">Rekap Hari Ini (J1-J3)</th>
                  <th className="p-2.5 sm:p-3.5 border-gray-200 text-center min-w-[210px] sm:min-w-[260px]">
                    Status Kehadiran ({selectedJam === "J1" ? "Jam 1" : selectedJam === "J2" ? "Jam 2" : "Jam 3"})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {displayedStudents.map((siswa, index) => {
                  const getSlotBadge = (jam: "J1" | "J2" | "J3") => {
                    const cleanNis = (siswa.nis || "").trim();
                    const savedSt = savedRecordsAllSlotsForDateMap.get(`${cleanNis}_${jam}`);
                    const st = (selectedJam === jam && attendanceState[siswa.nis])
                      ? attendanceState[siswa.nis]
                      : savedSt;
                    const isCurrentJam = selectedJam === jam;
                    let bg = "bg-gray-100 text-gray-400 border-gray-200";
                    let code = "-";
                    if (st === "Hadir") { code = "H"; bg = "bg-emerald-100 text-emerald-800 border-emerald-300"; }
                    else if (st === "Sakit") { code = "S"; bg = "bg-amber-100 text-amber-800 border-amber-300"; }
                    else if (st === "Izin") { code = "I"; bg = "bg-blue-100 text-blue-800 border-blue-300"; }
                    else if (st === "Alfa") { code = "A"; bg = "bg-red-100 text-red-800 border-red-300"; }

                    return (
                      <button
                        key={jam}
                        type="button"
                        onClick={() => setSelectedJam(jam)}
                        title={`Klik untuk pindah ke ${jam} (${st || "Belum diisi"})`}
                        className={`flex flex-col items-center justify-center px-1.5 py-1 rounded-md border text-[10px] font-bold transition cursor-pointer ${bg} ${
                          isCurrentJam ? "ring-2 ring-indigo-500 scale-105" : "opacity-80 hover:opacity-100"
                        }`}
                      >
                        <span className="text-[8px] font-extrabold text-gray-500 leading-none">{jam}</span>
                        <span className="font-black text-[11px] leading-tight mt-0.5">{code}</span>
                      </button>
                    );
                  };

                  return (
                    <tr key={siswa.nis} className="hover:bg-blue-50/30 transition">
                      <td className="p-2.5 sm:p-3.5 border-r border-gray-200 text-center font-bold text-gray-500 bg-gray-50/80 sticky left-0 z-10">{index + 1}</td>
                      <td className="p-2.5 sm:p-3.5 border-r border-gray-200 font-mono text-xs text-gray-500 hidden sm:table-cell">{siswa.nis}</td>
                      <td className="p-2.5 sm:p-3.5 border-r border-gray-200 font-bold text-gray-900 bg-white sticky left-9 sm:left-12 z-10 shadow-xs">
                        <div className="line-clamp-2">{siswa.nama}</div>
                        <span className="text-[10px] text-gray-400 font-normal md:hidden block mt-0.5">Kelas: {siswa.kelas}</span>
                      </td>
                      <td className="p-2.5 sm:p-3.5 border-r border-gray-200 text-gray-600 font-medium hidden md:table-cell">{siswa.kelas}</td>
                      <td className="p-2 border-r border-gray-200 text-center">
                        <div className="inline-flex items-center gap-1">
                          {getSlotBadge("J1")}
                          {getSlotBadge("J2")}
                          {getSlotBadge("J3")}
                        </div>
                      </td>
                      <td className="p-2 sm:p-3 border-gray-200 text-center">
                        <div className="inline-flex rounded-xl bg-gray-100/90 p-1 border border-gray-200/60 select-none gap-1">
                          {[
                            { id: "Hadir", label: "Hadir", code: "H", emoji: "🟢", color: "peer-checked:bg-emerald-600 peer-checked:text-white text-gray-700 hover:bg-emerald-100/60" },
                            { id: "Izin", label: "Izin", code: "I", emoji: "🔵", color: "peer-checked:bg-blue-600 peer-checked:text-white text-gray-700 hover:bg-blue-100/60" },
                            { id: "Sakit", label: "Sakit", code: "S", emoji: "🟡", color: "peer-checked:bg-amber-500 peer-checked:text-white text-gray-700 hover:bg-amber-100/60" },
                            { id: "Alfa", label: "Alfa", code: "A", emoji: "🔴", color: "peer-checked:bg-red-600 peer-checked:text-white text-gray-700 hover:bg-red-100/60" },
                          ].map((statusObj) => (
                            <label key={statusObj.id} className="relative cursor-pointer">
                              <input
                                type="radio"
                                name={`status-${siswa.nis}-${selectedJam}`}
                                value={statusObj.id}
                                checked={attendanceState[siswa.nis] === statusObj.id}
                                onChange={() => handleStatusChange(siswa.nis, statusObj.id as StatusKehadiran)}
                                className="peer sr-only"
                              />
                              <span className={`flex items-center justify-center min-w-[44px] sm:min-w-[54px] px-2 sm:px-3 py-2 sm:py-2.5 rounded-lg text-xs font-bold transition duration-150 peer-checked:shadow-md peer-checked:scale-102 active:scale-95 ${statusObj.color}`}>
                                <span className="mr-1 text-xs">{statusObj.emoji}</span>
                                <span className="font-black text-xs sm:text-sm">{statusObj.code}</span>
                              </span>
                            </label>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Floating/Sticky Save Bar at the bottom */}
          <div className="sticky bottom-3 z-30 pt-2 flex justify-end">
            <div className="bg-white/95 backdrop-blur-md p-2 sm:p-3 rounded-2xl border border-emerald-200 shadow-xl flex flex-wrap items-center justify-between gap-3 w-full sm:w-auto">
              <div className="flex items-center gap-2 text-xs text-emerald-800 font-medium px-2">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                <span className="truncate max-w-[280px] sm:max-w-none">
                  {autoSaveNotice || "Semua perubahan kehadiran tersimpan otomatis & real-time."}
                </span>
              </div>
              <button
                onClick={handleSave}
                className="font-bold py-2 px-5 sm:py-2.5 sm:px-7 text-xs sm:text-sm rounded-xl shadow-md hover:shadow-lg transition-all duration-200 transform hover:scale-101 flex items-center space-x-2 cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 ml-auto"
                title="Tekan untuk memastikan seluruh data presensi tersimpan ke database"
              >
                <CheckCircle className="h-4 w-4 text-white" />
                <span>Simpan Ulang Semua ({selectedJam})</span>
              </button>
            </div>
          </div>
        </div>
      )}
      </>
      )}

      {/* QR Scanning Content */}
      {activeMethodTab === "qr" && (
        <div className="space-y-4 animate-fade-in">
          {/* Status/Save Banner Notice */}
          {qrSavedNotice && (
            <div className="p-4 bg-emerald-50 border-2 border-emerald-400 text-emerald-950 rounded-2xl flex items-center justify-between shadow-md animate-fade-in">
              <div className="flex items-center space-x-3 text-xs sm:text-sm">
                <div className="bg-emerald-600 text-white p-1.5 rounded-xl shadow-xs shrink-0">
                  <CheckCircle className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-bold text-emerald-950 text-xs sm:text-sm">{qrSavedNotice}</p>
                  <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
                    Pelajaran: <strong>"{selectedSubject}"</strong> • Tanggal: <strong>{selectedDate}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQrSavedNotice("")}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-100 hover:bg-emerald-200 px-2.5 py-1 rounded-lg transition"
              >
                ✕
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Scanner Card */}
            <div className="lg:col-span-2 bg-gray-50 border border-gray-100 p-4 sm:p-6 rounded-2xl flex flex-col justify-between space-y-4">
              <div className="space-y-1">
                <h4 className="text-sm sm:text-base font-bold font-display text-gray-800 flex items-center gap-2">
                  <Camera className="h-5 w-5 text-emerald-600" />
                  <span>Kamera Pindai Absen Siswa</span>
                </h4>
                <p className="text-xs text-gray-400">
                  Pilih mata pelajaran & tanggal di atas, aktifkan kamera, lalu arahkan kartu QR siswa ke lensa.
                </p>
              </div>

              {cameraError && (
                <div className="p-3 bg-red-50 border border-red-100 text-red-800 rounded-xl text-xs flex items-center gap-2.5">
                  <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                  <span>{cameraError}</span>
                </div>
              )}

              {/* Video Preview Canvas container */}
              <div className="relative aspect-video w-full max-w-xl mx-auto rounded-xl overflow-hidden bg-black border border-gray-200 flex items-center justify-center">
                {isScanning ? (
                  <>
                    <video
                      ref={videoRef}
                      className="w-full h-full object-cover"
                      playsInline
                      muted
                    />
                    <canvas ref={canvasRef} className="hidden" />
                    
                    {/* Hologram viewfinder overlay */}
                    <div className="absolute inset-0 border-[3px] border-emerald-500/20 pointer-events-none">
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border-2 border-emerald-500 border-dashed rounded-lg animate-pulse">
                        {/* Laser scanner line */}
                        <div className="w-full h-0.5 bg-emerald-400 absolute top-0 left-0 shadow-[0_0_15px_#10b981] animate-bounce" style={{ animationDuration: "2s" }} />
                      </div>
                    </div>
                    
                    {/* Floating badge */}
                    <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md text-white text-[10px] font-bold px-2 py-1 rounded-md flex items-center gap-1">
                      <ScanLine className="h-3.5 w-3.5 text-emerald-400 animate-spin" style={{ animationDuration: "3s" }} />
                      <span>MEMINDAI...</span>
                    </div>
                  </>
                ) : (
                  <div className="text-center p-6 text-gray-400 space-y-3">
                    <div className="h-14 w-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-inner border border-emerald-100">
                      <Camera className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-700">Kamera Belum Aktif</p>
                      <p className="text-[11px] text-gray-400 max-w-xs mx-auto mt-0.5 font-light">
                        Untuk memulai absensi via QR Code, ketuk tombol "Aktifkan Kamera" di bawah.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="flex justify-center pt-2">
                {isScanning ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold rounded-xl transition duration-150 cursor-pointer shadow-md flex items-center gap-1.5"
                  >
                    <X className="h-4 w-4" />
                    <span>Matikan Kamera</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl transition duration-150 cursor-pointer shadow-md flex items-center gap-1.5 hover:scale-102 active:scale-98"
                  >
                    <Camera className="h-4 w-4 animate-pulse" />
                    <span>Aktifkan Kamera</span>
                  </button>
                )}
              </div>
            </div>

            {/* Feedback & Scan History Log */}
            <div className="space-y-4">
              {/* Scan Feedback Popup card */}
              {scanFeedback ? (
                scanFeedback.alreadyScanned ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl shadow-sm text-amber-900 animate-in fade-in slide-in-from-bottom-3 duration-200">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-amber-500 text-white rounded-xl flex items-center justify-center shrink-0 font-bold shadow-md">
                        ⚠️
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold uppercase tracking-widest text-amber-700">Sudah Di-scan!</p>
                        <p className="text-sm font-black text-amber-950 truncate">{scanFeedback.student.nama}</p>
                        <p className="text-[11px] text-amber-800 font-semibold">
                          Siswa ini sudah absen pada pukul {scanFeedback.time}.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl shadow-sm text-emerald-900 animate-in fade-in slide-in-from-bottom-3 duration-200">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-emerald-500 text-white rounded-xl flex items-center justify-center shrink-0 font-bold shadow-md">
                        ✓
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-700">Scan Berhasil!</p>
                        <p className="text-sm font-black text-emerald-950 truncate">{scanFeedback.student.nama}</p>
                        <p className="text-[11px] text-emerald-800 font-medium">
                          NIS: {scanFeedback.student.nis} • Kelas {scanFeedback.student.kelas} • {scanFeedback.time}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              ) : (
                <div className="p-4 bg-gray-50 border border-gray-100 rounded-2xl text-center text-gray-400 py-6 text-xs font-light">
                  <Volume2 className="h-5 w-5 text-gray-400 mx-auto mb-1.5" />
                  <span>Arahkan kamera ke kartu QR siswa. Kehadiran siswa akan langsung tercatat & disuarakan!</span>
                </div>
              )}

              {/* Log List */}
              <div className="bg-white border border-gray-150 rounded-2xl shadow-xs overflow-hidden">
                <div className="bg-gray-50/50 px-4 py-3 border-b border-gray-100 flex justify-between items-center">
                  <h5 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">Histori Pemindaian Sesi Ini</h5>
                  <button 
                    onClick={() => setScanLog([])}
                    className="text-[10px] text-red-500 hover:text-red-700 font-bold bg-red-50 hover:bg-red-100 px-2 py-0.5 rounded transition cursor-pointer"
                  >
                    Bersihkan
                  </button>
                </div>
                
                {scanLog.length === 0 ? (
                  <div className="text-center py-10 text-gray-400 text-xs font-light">
                    <RefreshCw className="h-5 w-5 text-gray-300 mx-auto mb-1.5 animate-spin" style={{ animationDuration: "8s" }} />
                    <span>Belum ada rekam pindaian sesi ini.</span>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50 max-h-[300px] overflow-y-auto">
                    {scanLog.map((log, idx) => {
                      const isRejected = log.status.includes("Ditolak");
                      return (
                        <div key={idx} className={`p-3 text-xs flex justify-between items-center transition ${isRejected ? "bg-amber-50/30" : "hover:bg-gray-50/30"}`}>
                          <div className="min-w-0">
                            <p className="font-bold text-gray-800 truncate">{log.nama}</p>
                            <p className="text-[10px] text-gray-400 font-mono">NIS {log.nis} • {log.kelas}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${isRejected ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>{log.waktu}</span>
                            <p className={`text-[9px] font-bold mt-0.5 uppercase tracking-wider ${isRejected ? "text-amber-600" : "text-emerald-500"}`}>
                              {isRejected ? "Sudah Absen" : "Hadir (QR)"}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Tombol Simpan Hasil Scan */}
              <button
                type="button"
                onClick={handleSaveQrLog}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold text-xs sm:text-sm rounded-xl transition duration-150 shadow-md flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                <Save className="h-4 w-4" />
                <span>Simpan Presensi Hasil Scan ({scanLog.filter((l) => l.status === "Hadir").length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Auto-Report Modal */}
      {showWAModal && alpaStudentsForWA.length > 0 && (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl border border-gray-100 animate-in scale-in duration-150">
            
            <div className="flex justify-between items-start border-b border-gray-100 pb-3.5 mb-4">
              <div className="flex items-center space-x-3 text-emerald-600">
                <div className="p-2.5 bg-emerald-50 rounded-xl">
                  <Bell className="h-5.5 w-5.5 text-emerald-600 animate-bounce" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold font-display text-gray-900">
                    📱 Laporan Otomatis WhatsApp Wali (Alpa)
                  </h4>
                  <p className="text-[10px] sm:text-xs text-gray-400 mt-0.5 font-medium">
                    Hubungkan langsung ke WhatsApp Wali Murid yang absen tanpa keterangan
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setShowWAModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-50 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed mb-4">
              Sistem mendeteksi <strong className="text-red-600">{alpaStudentsForWA.length} siswa</strong> dengan status <span className="bg-red-50 text-red-600 px-1.5 py-0.5 rounded font-bold text-xs uppercase">Alpa</span> pada tanggal <strong>{selectedDate}</strong> untuk pelajaran <strong>"{selectedSubject}"</strong>. 
              Klik tombol di bawah untuk membuka obrolan dan mengirim pesan laporan otomatis ke masing-masing Wali Siswa:
            </p>

            {/* Batch Action Button */}
            {alpaStudentsForWA.length > 1 && (
              <div className="mb-5 p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex flex-col sm:flex-row justify-between items-center gap-3 animate-fade-in shadow-xs">
                <div className="space-y-0.5 text-center sm:text-left">
                  <span className="font-bold text-emerald-900 text-xs sm:text-sm block">🚀 Kirim Laporan Massal Sekaligus</span>
                  <span className="text-[10px] text-emerald-600 font-medium block">
                    Buka tab obrolan WhatsApp untuk semua {alpaStudentsForWA.length} wali murid secara otomatis berantai.
                  </span>
                </div>
                <button
                  onClick={handleSendAllWA}
                  className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm py-2 px-4 rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer transition transform hover:scale-102 active:scale-98"
                >
                  <Send className="h-4 w-4" />
                  <span>Kirim Semua ({alpaStudentsForWA.length})</span>
                </button>
              </div>
            )}

            <div className="space-y-4 mb-6">
              {alpaStudentsForWA.map((siswa) => {
                const isSent = !!waSentStatus[siswa.nis];
                const waText = generateWAMessage(siswa, selectedDate, selectedSubject);
                const waPhone = formatPhoneNumberForWA(siswa.kontakWali || "");
                const waUrl = `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(waText)}`;

                return (
                  <div key={siswa.nis} className={`p-4 rounded-xl border transition-all duration-200 ${isSent ? "bg-emerald-50/20 border-emerald-200" : "bg-gray-50/50 border-gray-100 hover:bg-gray-50 hover:border-gray-200"}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-900 text-sm">{siswa.nama}</span>
                          <span className="text-[10px] bg-gray-200/70 text-gray-700 px-1.5 py-0.5 rounded-md font-mono font-bold">NIS: {siswa.nis}</span>
                          <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-100 px-1.5 py-0.5 rounded-md font-bold">{siswa.kelas}</span>
                        </div>
                        <div className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="flex items-center gap-1 font-medium">
                            👤 Wali: <span className="text-gray-700 font-bold">{siswa.namaWali || `Orang Tua ${siswa.nama}`}</span>
                          </span>
                          <span className="text-gray-300">|</span>
                          <span className="flex items-center gap-1 font-mono font-medium text-emerald-600">
                            📞 WA: {siswa.kontakWali || "081234567890"}
                          </span>
                        </div>
                      </div>

                      <div>
                        <button
                          onClick={() => {
                            window.open(waUrl, "_blank", "noopener,noreferrer");
                            setWaSentStatus(prev => ({ ...prev, [siswa.nis]: true }));
                          }}
                          className={`w-full sm:w-auto text-xs font-bold px-3.5 py-2 rounded-xl flex items-center justify-center gap-1.5 transition duration-150 cursor-pointer ${
                            isSent 
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-200" 
                              : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs hover:shadow-md animate-pulse"
                          }`}
                        >
                          {isSent ? (
                            <>
                              <CheckCircle className="h-4 w-4" />
                              <span>Laporan Dibuka (Kirim Ulang)</span>
                            </>
                          ) : (
                            <>
                              <Send className="h-3.5 w-3.5" />
                              <span>Kirim WA ke Wali</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expandable Preview Section */}
                    <details className="mt-3 text-xs bg-white border border-gray-100 rounded-lg p-2.5 group">
                      <summary className="text-[10px] font-bold text-gray-400 uppercase tracking-wider cursor-pointer list-none select-none flex items-center justify-between">
                        <span>🔍 Tampilkan Preview Isi Laporan</span>
                        <span className="text-emerald-600 group-open:rotate-180 transition-transform duration-150">▼</span>
                      </summary>
                      <pre className="mt-2 text-[11px] font-sans text-gray-600 whitespace-pre-wrap leading-relaxed bg-gray-50/70 p-3 rounded-md border border-gray-100/50 max-h-40 overflow-y-auto font-mono">
                        {waText}
                      </pre>
                    </details>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2.5 border-t border-gray-100 pt-3.5">
              <button
                onClick={() => setShowWAModal(false)}
                className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs sm:text-sm font-bold rounded-xl transition cursor-pointer"
              >
                Selesai / Tutup Laporan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
