import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

// Local persistent attendance & dataset store
const SERVER_DATA_DIR = path.join(process.cwd(), "server_data");
const ATTENDANCE_FILE = path.join(SERVER_DATA_DIR, "attendance.json");
const DATASETS_DIR = path.join(SERVER_DATA_DIR, "datasets");

if (!fs.existsSync(SERVER_DATA_DIR)) {
  fs.mkdirSync(SERVER_DATA_DIR, { recursive: true });
}
if (!fs.existsSync(DATASETS_DIR)) {
  fs.mkdirSync(DATASETS_DIR, { recursive: true });
}

let inMemoryAttendance: any[] = [];
try {
  if (fs.existsSync(ATTENDANCE_FILE)) {
    const raw = fs.readFileSync(ATTENDANCE_FILE, "utf-8");
    inMemoryAttendance = JSON.parse(raw);
  }
} catch (err) {
  console.warn("Could not read attendance file on start:", err);
}

let saveDiskTimeout: any = null;
function persistAttendanceToDisk() {
  if (saveDiskTimeout) clearTimeout(saveDiskTimeout);
  saveDiskTimeout = setTimeout(() => {
    try {
      fs.writeFileSync(ATTENDANCE_FILE, JSON.stringify(inMemoryAttendance), "utf-8");
    } catch (err) {
      console.error("Failed to write attendance to disk:", err);
    }
  }, 200);
}

// Active SSE clients for real-time live sync across devices
const sseClients = new Set<express.Response>();

function broadcastAttendanceUpdate(records: any[]) {
  const payload = JSON.stringify({ type: "attendance_update", records, timestamp: Date.now() });
  for (const client of sseClients) {
    try {
      client.write(`data: ${payload}\n\n`);
    } catch (e) {
      sseClients.delete(client);
    }
  }
}

// Increase body limit for base64 image uploads
app.use(express.json({ limit: "20mb" }));

// Initialize Gemini client (lazy validation to avoid crashing on start if key is missing)
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not defined. Please set it in the Settings > Secrets panel.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// API Route for Object Detection and Attendance matching
app.post("/api/detect", async (req, res) => {
  try {
    const { image, students } = req.body;

    if (!image) {
      return res.status(400).json({ error: "Missing image data" });
    }

    // Clean base64 image prefix if present
    const base64Data = image.replace(/^data:image\/[a-z]+;base64,/, "");

    const ai = getGeminiClient();

    const studentsListString = Array.isArray(students)
      ? students.map(s => `- NIS: ${s.nis}, Nama: ${s.nama}, Kelas: ${s.kelas}`).join("\n")
      : "Tidak ada data siswa terdaftar.";

    const prompt = `
Anda adalah sistem AI deteksi objek dan presensi otomatis untuk SMK Al-Mu'allam.
Tugas Anda adalah:
1. Deteksi semua objek penting di dalam gambar (seperti: "Siswa", "Guru", "Buku Pelajaran", "Pena", "Tas", "Laptop", "Smartphone", "Papan Tulis", "Meja", "Kursi").
2. Jika mendeteksi wajah atau sosok siswa, coba cocokkan wajah/orang tersebut dengan daftar siswa resmi berikut:
${studentsListString}

Kembalikan hasil analisis dalam format JSON terstruktur yang berisi:
- "objects": array objek terdeteksi, masing-masing dengan:
  - "label": nama objek atau nama siswa yang cocok (misalnya: "Ahmad Zaki (Siswa)" atau "Laptop")
  - "confidence": skor keyakinan dari 0.0 sampai 1.0
  - "box_2d": koordinat kotak pembatas sebagai [ymin, xmin, ymax, xmax] dengan skala 0 hingga 1000 (0 = atas/kiri, 1000 = bawah/kanan)
  - "is_student": boolean apakah objek ini adalah siswa terdaftar
  - "student_match": objek jika ini adalah siswa terdaftar yang cocok, berisi "nis", "nama", "kelas" (null jika bukan siswa terdaftar)
- "classroom_summary": satu kalimat bahasa Indonesia yang merangkum suasana kelas atau apa yang sedang terjadi di depan kamera.
- "suggestions": saran tindakan absensi (misalnya: "Siti Nurhaliza terdeteksi, tandai Hadir otomatis").

Berikan koordinat box_2d seakurat mungkin jika terdeteksi objek. Jika tidak ada objek yang jelas, array "objects" boleh kosong atau hanya mendeteksi "Ruangan". Jawab dengan bahasa Indonesia yang ramah dan profesional.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Data,
          },
        },
        { text: prompt },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            objects: {
              type: Type.ARRAY,
              description: "Daftar objek atau siswa terdeteksi dalam gambar",
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  confidence: { type: Type.NUMBER },
                  box_2d: {
                    type: Type.ARRAY,
                    description: "Kotak pembatas [ymin, xmin, ymax, xmax] skala 0-1000",
                    items: { type: Type.INTEGER }
                  },
                  is_student: { type: Type.BOOLEAN },
                  student_match: {
                    type: Type.OBJECT,
                    nullable: true,
                    properties: {
                      nis: { type: Type.STRING },
                      nama: { type: Type.STRING },
                      kelas: { type: Type.STRING }
                    }
                  }
                },
                required: ["label", "confidence", "is_student"]
              }
            },
            classroom_summary: { type: Type.STRING },
            suggestions: { type: Type.STRING }
          },
          required: ["objects", "classroom_summary", "suggestions"]
        }
      }
    });

    const resultText = response.text || "{}";
    const data = JSON.parse(resultText);
    res.json(data);
  } catch (error: any) {
    console.error("Error in /api/detect:", error);
    res.status(500).json({ error: error.message || "Gagal mendeteksi objek" });
  }
});

// GET all attendance records from server's permanent disk store
app.get("/api/attendance", (req, res) => {
  res.json({
    records: inMemoryAttendance,
    total: inMemoryAttendance.length,
    timestamp: Date.now(),
  });
});

// POST save daily or batch attendance records (guarantees cross-device persistence)
app.post("/api/attendance/save", (req, res) => {
  try {
    const { records } = req.body;
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ error: "Missing or empty records array" });
    }

    const recordMap = new Map<string, any>();
    for (let i = 0; i < inMemoryAttendance.length; i++) {
      const r = inMemoryAttendance[i];
      const k = `${r.tanggal}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
      recordMap.set(k, r);
    }

    const updatedItems: any[] = [];
    const nowTs = Date.now();

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const k = `${r.tanggal}_${(r.nis || "").trim()}_${r.jamKe || "J1"}`;
      const existing = recordMap.get(k);
      const merged = {
        ...(existing || {}),
        ...r,
        updatedAt: nowTs,
      };
      recordMap.set(k, merged);
      updatedItems.push(merged);
    }

    inMemoryAttendance = Array.from(recordMap.values());
    persistAttendanceToDisk();
    broadcastAttendanceUpdate(updatedItems);

    res.json({
      success: true,
      saved: updatedItems.length,
      total: inMemoryAttendance.length,
    });
  } catch (err: any) {
    console.error("Error saving attendance to server:", err);
    res.status(500).json({ error: err.message || "Failed to save attendance" });
  }
});

// POST delete an attendance record
app.post("/api/attendance/delete", (req, res) => {
  try {
    const { tanggal, nis, mataPelajaran, jamKe } = req.body;
    inMemoryAttendance = inMemoryAttendance.filter((r) => {
      const match =
        r.tanggal === tanggal &&
        (r.nis || "").trim() === (nis || "").trim() &&
        (r.mataPelajaran === mataPelajaran || (!r.mataPelajaran && !mataPelajaran)) &&
        (!jamKe || (r.jamKe || "J1") === jamKe);
      return !match;
    });
    persistAttendanceToDisk();
    broadcastAttendanceUpdate([]);
    res.json({ success: true, total: inMemoryAttendance.length });
  } catch (err: any) {
    console.error("Error deleting attendance record:", err);
    res.status(500).json({ error: err.message || "Failed to delete record" });
  }
});

// SSE endpoint for live multi-device streaming
app.get("/api/attendance/live-stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  sseClients.add(res);

  req.on("close", () => {
    sseClients.delete(res);
  });
});

// Generic persistent JSON dataset endpoints (resilient fallback when Firestore free quota is reached)
function getSafeDatasetPath(rawKey: string): string | null {
  const safeKey = (rawKey || "").replace(/[^a-zA-Z0-9_-]/g, "_");
  if (!safeKey) return null;
  return path.join(DATASETS_DIR, `${safeKey}.json`);
}

app.get("/api/datasets/:key", (req, res) => {
  try {
    const filePath = getSafeDatasetPath(req.params.key);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.json({ exists: false, data: null });
    }
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    res.json({ exists: true, data: parsed });
  } catch (err: any) {
    console.warn("Error reading dataset from disk:", err?.message);
    res.json({ exists: false, data: null });
  }
});

app.post("/api/datasets/:key", (req, res) => {
  try {
    const filePath = getSafeDatasetPath(req.params.key);
    if (!filePath) {
      return res.status(400).json({ error: "Invalid dataset key" });
    }
    const { data } = req.body;
    if (data === undefined) {
      return res.status(400).json({ error: "Missing dataset payload" });
    }
    fs.writeFileSync(filePath, JSON.stringify(data), "utf-8");
    if (req.params.key === "smk_absen" && Array.isArray(data)) {
      inMemoryAttendance = data;
      persistAttendanceToDisk();
    }
    res.json({ success: true });
  } catch (err: any) {
    console.error("Error writing dataset to disk:", err);
    res.status(500).json({ error: err?.message || "Failed to persist dataset" });
  }
});

// Configure Vite or serve static assets
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
