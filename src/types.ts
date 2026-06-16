export type MapelType = "Literasi" | "Numerasi";
export type DifficultyType = "LOTS" | "HOTS";

export interface Siswa {
  id: string;
  nama: string;
  kelas: string; // e.g., "3-A", "3-B", "4-A"
  nisn: string;
  password?: string;
}

export interface Jadwal {
  id: string;
  namaUjian: string;
  mapel: MapelType;
  tanggal: string; // YYYY-MM-DD
  waktuMulai: string; // HH:MM
  waktuSelesai: string; // HH:MM
  durasi: number; // in minutes
  kelas: string; // target class number, e.g. "3", "4"
  sesi: number; // exam session: 1, 2, or 3
}

export interface Soal {
  id: string;
  questionText: string;
  options: string[]; // e.g., ["A. Kaki", "B. Tangan"]
  correctAnswer: string; // Can be "A"/"B"/"C"/"D" or essay template model answer
  difficulty: DifficultyType;
  indicator: string; // Cognitive indicator
  mapel: MapelType;
  kelas: string; // class level, e.g. "3"
  imageUrl?: string;
  questionType?: "PG" | "ESAI";
}

export interface HasilUjian {
  id: string;
  siswaId: string;
  namaSiswa: string;
  kelasSiswa: string;
  jadwalId: string;
  namaUjian: string;
  mapel: MapelType;
  nilai: number; // calculated score out of 100
  benar: number;
  salah: number;
  tanggalSelesai: string;
  deskripsiKompetensi: string;
  answers: Record<string, string>; // answers map
  essayGrades?: Record<string, {
    score: number;
    feedback: string;
    isCorrect: boolean;
    questionText: string;
    modelAnswer: string;
    studentAnswer: string;
  }>;
}

export interface CoCurricularTheme {
  title: string;
  category: "Literasi" | "Numerasi";
  description: string;
}

export interface RencanaTindakLanjut {
  kepalaMadrasahProgram: string[];
  guruKelasProgram: string[];
  coCurricularThemes: CoCurricularTheme[];
  tacticalPolicies: string[];
}

export interface HistoryRTL {
  id: string;
  tanggal: string;
  recommendation: RencanaTindakLanjut;
  summaryStats: {
    totalStudents: number;
    averageScore: number;
    maxScore: number;
    minScore: number;
  };
  headmasterName?: string;
  madrasahLogo?: string;
}

export interface AdminUser {
  id: string;
  username: string;
  nama: string;
  password: string;
}

export interface Guru {
  id: string;
  nama: string;
  nip: string; // NIP/NUPTK or unique teacher code
  mapelInduk: string; // e.g. "Guru Kelas", "Literasi", "Numerasi", "Pendidikan Agama Islam"
  password?: string;
}

export interface JadwalRefleksi {
  id: string;
  namaAgenda: string;
  guruId: string; // ID from guruList, or "Semua Guru"
  tanggal: string; // YYYY-MM-DD
  waktuMulai: string; // HH:MM
  waktuSelesai: string; // HH:MM
  topik: string;
  status: "Belum Mulai" | "Selesai";
  catatanRefleksi?: string; // Teacher feedback
  tanggalSelesai?: string; // YYYY-MM-DD HH:MM
  instrumentId?: string; // Associated instrument
  instrumentType?: "LIKERT" | "ESAI" | "RATING";
  jawabanInstrument?: Record<string, string | number>; // item.id -> rating (1-5) or essay text string
}

export interface InstrumentItem {
  id: string;
  text: string;
}

export interface InstrumentConfig {
  id: string;
  type: "LIKERT" | "ESAI" | "RATING";
  judul: string;
  deskripsi: string;
  items: InstrumentItem[];
  isActive?: boolean;
}


