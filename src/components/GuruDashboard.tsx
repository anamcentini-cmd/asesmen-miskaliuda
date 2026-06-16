import React, { useState } from "react";
import { Guru, JadwalRefleksi, Siswa, HasilUjian, InstrumentConfig, HistoryRTL } from "../types";
import { 
  LogOut, 
  Calendar, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  BookOpen, 
  Users, 
  ArrowRight, 
  MessageSquare,
  Award,
  Sparkles,
  ChevronDown,
  UserCheck,
  User,
  ClipboardList,
  Map,
  ShieldAlert,
  UserCheck2,
  FileCheck2,
  Bookmark,
  TrendingUp,
  School,
  Heart,
  Download
} from "lucide-react";
import AdminLaporan from "./AdminLaporan";
import { 
  downloadGuruRekomendasiWord, 
  printGuruRekomendasiPDF, 
  downloadRtlKamadWord, 
  printRtlKamadPDF 
} from "../utils/reportGenerator";

interface GuruDashboardProps {
  activeGuru: Guru;
  jadwalRefleksiList: JadwalRefleksi[];
  siswaList: Siswa[];
  hasilList: HasilUjian[];
  onCompleteRefleksi: (
    id: string, 
    catatan: string, 
    instrumentType?: "LIKERT" | "ESAI" | "RATING", 
    jawabanInstrument?: Record<string, string | number>
  ) => void;
  onLogout: () => void;
  activeInstrument?: InstrumentConfig;
  instrumentList?: InstrumentConfig[];
  historyList?: HistoryRTL[];
}

const isScheduleStarted = (tanggal: string, waktuMulai: string): boolean => {
  try {
    const dateParts = tanggal.split("-").map(Number);
    if (dateParts.length !== 3) return true; // fallback
    
    const timeParts = waktuMulai.split(":").map(Number);
    if (timeParts.length < 2) return true; // fallback
    
    const now = new Date();
    const startDate = new Date(
      dateParts[0],
      dateParts[1] - 1,
      dateParts[2],
      timeParts[0],
      timeParts[1] || 0,
      0
    );
    
    return now >= startDate;
  } catch (e) {
    return true; // fallback
  }
};

export default function GuruDashboard({
  activeGuru,
  jadwalRefleksiList = [],
  siswaList = [],
  hasilList = [],
  onCompleteRefleksi,
  onLogout,
  activeInstrument,
  instrumentList = [],
  historyList = []
}: GuruDashboardProps) {
  // Navigation Tab State
  const [activeTab, setActiveTab] = useState<"AGENDA" | "PETA_SISWA" | "REKOMENDASI" | "PROFIL">("AGENDA");

  // States for reflection form
  const [selectedRefleksiId, setSelectedRefleksiId] = useState<string | null>(null);
  const [catatanInput, setCatatanInput] = useState("");
  const [jawabanInst, setJawabanInst] = useState<Record<string, string | number>>({});
  const [filterKelas, setFilterKelas] = useState(() => {
    // Attempt auto-guessing the class number the teacher is responsible for (e.g. "Guru Kelas 2" -> "2")
    const match = activeGuru.mapelInduk.match(/\d+/);
    return match ? match[0] : "Semua Kelas";
  });

  // Filter reflection agendas targeted to this teacher
  const reflectionAgendas = jadwalRefleksiList.filter(
    (ref) => ref.guruId === "Semua Guru" || ref.guruId === activeGuru.id
  );

  const pendingReflectionsCount = reflectionAgendas.filter((r) => r.status !== "Selesai").length;

  // Filter students based on teacher responsibility
  const relevantStudents = siswaList.filter((s) => {
    if (filterKelas === "Semua Kelas") return true;
    return s.kelas.charAt(0) === filterKelas || s.kelas.includes(filterKelas);
  });

  const handleOpenReflectionForm = (ref: JadwalRefleksi) => {
    const started = isScheduleStarted(ref.tanggal, ref.waktuMulai);
    if (!started && ref.status !== "Selesai") {
      return;
    }
    setSelectedRefleksiId(ref.id);
    setCatatanInput(ref.catatanRefleksi || "");
    setJawabanInst(ref.jawabanInstrument || {});
  };

  const handleSubmitReflection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRefleksiId) return;

    const currentItem = reflectionAgendas.find((r) => r.id === selectedRefleksiId);
    const resolvedInstrument = (currentItem && currentItem.instrumentId && instrumentList.length > 0)
      ? instrumentList.find(i => i.id === currentItem.instrumentId)
      : (currentItem ? (instrumentList.find(i => i.judul === currentItem.namaAgenda) || activeInstrument) : activeInstrument);

    onCompleteRefleksi(
      selectedRefleksiId, 
      catatanInput, 
      resolvedInstrument?.type, 
      jawabanInst
    );
    setSelectedRefleksiId(null);
    setCatatanInput("");
    setJawabanInst({});
  };

  // --- ANALISIS EVALUASI DIRI GURU SECARA OTOMATIS ---
  const completedReflections = reflectionAgendas.filter((r) => r.status === "Selesai");

  let scorePedagogik = 4.2;
  let scoreBudayaKerja = 4.0;
  let scoreSosial = 4.5;

  const customTriggers: string[] = [];

  if (completedReflections.length > 0) {
    let pedSum = 0, pedCount = 0;
    let budSum = 0, budCount = 0;
    let sosSum = 0, sosCount = 0;

    completedReflections.forEach((ref) => {
      const inst = (ref.instrumentId && instrumentList.length > 0)
        ? instrumentList.find(i => i.id === ref.instrumentId)
        : (instrumentList.find(i => i.judul === ref.namaAgenda) || activeInstrument);

      if (ref.jawabanInstrument) {
        Object.entries(ref.jawabanInstrument).forEach(([itemId, val]) => {
          const score = Number(val);
          if (!isNaN(score) && score > 0) {
            const itemText = inst?.items.find(it => it.id === itemId)?.text.toLowerCase() || "";
            
            if (itemText.includes("pedagogik") || itemText.includes("belajar") || itemText.includes("metode") || itemText.includes("literasi") || itemText.includes("numerasi") || itemText.includes("asesmen") || itemText.includes("murid") || itemText.includes("siswa")) {
              pedSum += score;
              pedCount++;
            } else if (itemText.includes("budaya") || itemText.includes("disiplin") || itemText.includes("waktu") || itemText.includes("kerja") || itemText.includes("madrasah") || itemText.includes("tugas") || itemText.includes("nip")) {
              budSum += score;
              budCount++;
            } else {
              sosSum += score;
              sosCount++;
            }
          }
        });
      }

      if (ref.catatanRefleksi) {
        const textLower = ref.catatanRefleksi.toLowerCase();
        if (textLower.includes("metode") || textLower.includes("pedagogik") || textLower.includes("materi") || textLower.includes("sulit") || textLower.includes("kurang paham")) {
          if (!customTriggers.includes("PEDAGOGIK")) customTriggers.push("PEDAGOGIK");
        }
        if (textLower.includes("disiplin") || textLower.includes("waktu") || textLower.includes("lambat") || textLower.includes("lelah") || textLower.includes("budaya") || textLower.includes("tertib") || textLower.includes("kosp")) {
          if (!customTriggers.includes("BUDAYA_KERJA")) customTriggers.push("BUDAYA_KERJA");
        }
        if (textLower.includes("ortu") || textLower.includes("orang tua") || textLower.includes("komunikasi") || textLower.includes("ribut") || textLower.includes("marah") || textLower.includes("emosi")) {
          if (!customTriggers.includes("SOSIAL")) customTriggers.push("SOSIAL");
        }
      }
    });

    if (pedCount > 0) {
      scorePedagogik = Number((pedSum / pedCount).toFixed(1));
    } else if (customTriggers.includes("PEDAGOGIK")) {
      scorePedagogik = 3.2; 
    }
    
    if (budCount > 0) {
      scoreBudayaKerja = Number((budSum / budCount).toFixed(1));
    } else if (customTriggers.includes("BUDAYA_KERJA")) {
      scoreBudayaKerja = 3.2; 
    }

    if (sosCount > 0) {
      scoreSosial = Number((sosSum / sosCount).toFixed(1));
    } else if (customTriggers.includes("SOSIAL")) {
      scoreSosial = 3.2; 
    }
  }

  // Pre-calculate averageScoreVal for display and download
  let totalSumVal = 0, totalCountVal = 0;
  completedReflections.forEach(ref => {
    if (ref.jawabanInstrument) {
      Object.values(ref.jawabanInstrument).forEach(val => {
        const num = Number(val);
        if (!isNaN(num) && num > 0) {
          totalSumVal += num;
          totalCountVal++;
        }
      });
    }
  });
  const averageScoreVal = totalCountVal > 0 ? (totalSumVal / totalCountVal).toFixed(1) : "Nilai Kualitatif";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans">
      <div>
        {/* Dynamic Premium Header */}
        <header className="bg-gradient-to-r from-teal-950 via-teal-900 to-emerald-950 p-6 md:p-8 text-white border-b border-teal-800 shadow-md">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-emerald-800/80 rounded-2xl flex items-center justify-center font-black text-white text-2xl shadow-inner select-none">
                👨‍🏫
              </div>
              <div>
                <span className="text-[9px] uppercase font-black text-emerald-400 tracking-widest bg-emerald-900/50 px-2.5 py-1 rounded-md border border-emerald-800/40">
                  Antarmuka Pendidik & Pengajar
                </span>
                <h2 className="text-xl md:text-2xl font-black mt-1.5 tracking-tight">{activeGuru.nama}</h2>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-1 text-xs text-teal-200 font-medium font-mono">
                  <span>NIP/ID: {activeGuru.nip}</span>
                  <span>•</span>
                  <span>Tugas: {activeGuru.mapelInduk}</span>
                </div>
              </div>
            </div>

            <button
              onClick={onLogout}
              className="px-4.5 py-2.5 bg-teal-900/60 hover:bg-rose-900/40 hover:text-rose-100 text-xs font-bold rounded-xl flex items-center gap-2 select-none cursor-pointer border border-teal-800/50 hover:border-rose-800/50 transition-all active:scale-95 duration-150"
            >
              <LogOut className="w-4 h-4 text-emerald-400" /> Keluar Sesi Guru
            </button>
          </div>
        </header>

        {/* Tab Navigation Menu */}
        <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
          <div className="max-w-5xl mx-auto px-4 md:px-6">
            <div className="flex overflow-x-auto gap-4 py-3 whitespace-nowrap scrollbar-none justify-start md:justify-center">
              <button
                onClick={() => setActiveTab("AGENDA")}
                className={`py-2 px-4 rounded-xl flex items-center gap-2 text-xs md:text-sm font-bold transition-all cursor-pointer select-none ${
                  activeTab === "AGENDA"
                    ? "bg-teal-50 text-teal-800 border-b-2 border-teal-600 shadow-xs"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                }`}
              >
                <ClipboardList className="w-4 h-4 shrink-0 text-teal-600" />
                <span>Agenda Refleksi</span>
                {pendingReflectionsCount > 0 && (
                  <span className="bg-amber-500 text-slate-950 font-black px-1.5 py-0.5 rounded-full text-[9px]">
                    {pendingReflectionsCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("PETA_SISWA")}
                className={`py-2 px-4 rounded-xl flex items-center gap-2 text-xs md:text-sm font-bold transition-all cursor-pointer select-none ${
                  activeTab === "PETA_SISWA"
                    ? "bg-teal-50 text-teal-800 border-b-2 border-teal-600 shadow-xs"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                }`}
              >
                <Map className="w-4 h-4 shrink-0 text-teal-600" />
                <span>Peta Kemampuan Siswa</span>
              </button>

              <button
                onClick={() => setActiveTab("REKOMENDASI")}
                className={`py-2 px-4 rounded-xl flex items-center gap-2 text-xs md:text-sm font-bold transition-all cursor-pointer select-none ${
                  activeTab === "REKOMENDASI"
                    ? "bg-teal-50 text-teal-800 border-b-2 border-teal-600 shadow-xs"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                }`}
              >
                <Award className="w-4 h-4 shrink-0 text-teal-600" />
                <span>Rekomendasi Kamad</span>
              </button>

              <button
                onClick={() => setActiveTab("PROFIL")}
                className={`py-2 px-4 rounded-xl flex items-center gap-2 text-xs md:text-sm font-bold transition-all cursor-pointer select-none ${
                  activeTab === "PROFIL"
                    ? "bg-teal-50 text-teal-800 border-b-2 border-teal-600 shadow-xs"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                }`}
              >
                <User className="w-4 h-4 shrink-0 text-teal-600" />
                <span>Profil Guru</span>
              </button>
            </div>
          </div>
        </div>

        {/* Dashboard Body with Dynamic Menu Rendering */}
        <main className="max-w-5xl mx-auto p-4 md:p-8 space-y-8 text-slate-800">
          
          {/* TAB 1: AGENDA REFLEKSI */}
          {activeTab === "AGENDA" && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              {/* IMPORTANT NOTIFICATION OR SYSTEM SUMMARY BANNER */}
              {pendingReflectionsCount > 0 ? (
                <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-5 rounded-2xl border border-amber-500/20 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="flex gap-3 items-start">
                    <div className="p-2.5 bg-amber-500/15 text-amber-800 rounded-xl mt-0.5 shrink-0">
                      <AlertCircle className="w-5 h-5 text-amber-500" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-sm text-slate-900">Agenda Refleksi Menunggu Tindak Lanjut!</h4>
                      <p className="text-xs text-slate-500 mt-1 max-w-xl">
                        Anda memiliki <span className="font-black text-amber-800">{pendingReflectionsCount} jadwal aktivitas refleksi guru</span> yang menanti ulasan evaluasi umpan balik Anda untuk perbaikan mutu pengajaran madrasah.
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                        const firstRef = reflectionAgendas.find(r => r.status !== "Selesai");
                        if (firstRef) handleOpenReflectionForm(firstRef);
                    }}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-xl flex items-center gap-1 shrink-0 shadow-sm transition-all cursor-pointer"
                  >
                    Ulas Sekarang <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="bg-gradient-to-r from-emerald-500/10 to-transparent p-5 rounded-2xl border border-emerald-500/20 shadow-xs flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/15 text-emerald-800 rounded-xl shrink-0">
                    <CheckCircle className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-slate-900">Kinerja Guru Luar Biasa!</h4>
                    <p className="text-xs text-slate-500">Seluruh agenda jadwal refleksi pembelajaran pemicu telah selesai Anda instrospeksi diri secara tuntas.</p>
                  </div>
                </div>
              )}

              {/* LIST OF REFLECTIONS */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-emerald-600" /> Agenda Refleksi & Notifikasi Evaluasi Anda
                  </h3>
                  <span className="text-xs text-slate-500 font-medium font-mono bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/60 shrink-0 self-start">
                    Total Diplot: {reflectionAgendas.length} Agenda
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {reflectionAgendas.length === 0 ? (
                    <div className="col-span-full py-12 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400 italic p-6">
                      Belum ada agenda jadwal refleksi yang diplotkan oleh administrator untuk Anda saat ini.
                    </div>
                  ) : (
                    reflectionAgendas.map((ref) => {
                      const isCompleted = ref.status === "Selesai";
                      const started = isScheduleStarted(ref.tanggal, ref.waktuMulai);
                      return (
                        <div 
                          key={ref.id}
                          className={`bg-white rounded-2xl border transition-all shadow-xs p-6 flex flex-col justify-between space-y-4 ${
                            isCompleted 
                              ? "border-slate-200 bg-slate-50/20 opacity-90" 
                              : (!started 
                                  ? "border-slate-200 bg-slate-50/45 opacity-80" 
                                  : "border-teal-200 shadow-sm bg-gradient-to-b from-white to-teal-500/5 hover:-translate-y-0.5 duration-150")
                          }`}
                        >
                          <div>
                            <div className="flex justify-between items-start gap-2">
                              <span className={`text-[9px] uppercase font-black px-2 py-0.5 rounded border ${
                                isCompleted 
                                  ? "bg-slate-100 text-slate-600 border-slate-200" 
                                  : "bg-teal-50 text-teal-805 border-teal-100"
                              }`}>
                                {ref.guruId === "Semua Guru" ? "Umum (Madrasah)" : "Personal Guru"}
                              </span>
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                isCompleted
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                                  : (started
                                      ? "bg-amber-50 text-amber-700 border border-amber-100"
                                      : "bg-slate-150 text-slate-550 border border-slate-200")
                              }`}>
                                {isCompleted ? "✓ Sudah Direfleksi" : (started ? "● Belum Mengisi" : "⏳ Belum Mulai")}
                              </span>
                            </div>

                            <h4 className="font-extrabold text-slate-900 mt-3 text-sm leading-snug">{ref.namaAgenda}</h4>
                            <p className="text-xs text-slate-500 font-medium mt-2 bg-slate-50 p-3 rounded-xl border border-slate-100 whitespace-pre-wrap italic">
                              "{ref.topik}"
                            </p>

                            {isCompleted && ref.catatanRefleksi && (
                              <div className="mt-3 bg-emerald-500/5 p-3 rounded-xl border border-emerald-500/10">
                                <span className="text-[10px] uppercase tracking-wider font-extrabold text-emerald-700 block">Komentar & Ide Tindak Lanjut Terkirim:</span>
                                <p className="text-xs text-slate-750 italic mt-1 font-medium bg-white/50 p-2 rounded-lg">
                                  "{ref.catatanRefleksi}"
                                </p>
                                {ref.tanggalSelesai && (
                                  <span className="text-[9px] text-slate-400 font-mono mt-1.5 block">Diserahkan pada: {ref.tanggalSelesai}</span>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-500">
                            <div className="flex flex-col text-[10px]">
                              <span className="font-bold flex items-center gap-1">📅 {ref.tanggal}</span>
                              <span className="text-slate-400 font-mono mt-0.5">⏱ {ref.waktuMulai} - {ref.waktuSelesai} WIB</span>
                            </div>

                            {!started && !isCompleted ? (
                              <button
                                disabled
                                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed select-none"
                                title="Tanggal atau waktu pengerjaan refleksi belum tiba"
                              >
                                ⏳ Belum Mulai
                              </button>
                            ) : (
                              <button
                                onClick={() => handleOpenReflectionForm(ref)}
                                className={`px-4 py-1.5 rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer ${
                                  isCompleted 
                                    ? "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200" 
                                    : "bg-teal-600 hover:bg-teal-500 text-white"
                                }`}
                              >
                                {isCompleted ? "Re-visi Catatan" : "Isi Catatan Refleksi"}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* ACTIVE INLINE REFLECTION FORM DRAWER/MODAL IF SELECTED */}
              {selectedRefleksiId && (() => {
                const currentItem = reflectionAgendas.find((r) => r.id === selectedRefleksiId);
                if (!currentItem) return null;

                const matchedInstrumentId = currentItem.instrumentId;
                const resolvedInstrument = (matchedInstrumentId && instrumentList.length > 0)
                  ? instrumentList.find(i => i.id === matchedInstrumentId)
                  : (instrumentList.find(i => i.judul === currentItem.namaAgenda) || activeInstrument);

                return (
                  <div className="bg-gradient-to-br from-teal-900 to-emerald-950 text-white rounded-3xl p-6 md:p-8 space-y-6 shadow-xl border border-emerald-800 animate-in zoom-in-95 duration-200 mt-6">
                    <div className="flex justify-between items-start gap-4">
                      <div className="space-y-1">
                        <span className="text-[10px] text-teal-300 font-black uppercase tracking-wider">Lembar Evaluasi Mandiri Guru</span>
                        <h3 className="text-lg font-black tracking-tight mt-0.5">{currentItem.namaAgenda}</h3>
                        <p className="text-xs text-emerald-200">Umpan balik yang Anda kirimkan tersinkronisasi otomatis dengan Dashboard Administrator.</p>
                      </div>
                      <button 
                        onClick={() => setSelectedRefleksiId(null)}
                        className="p-1 px-2.5 rounded-lg bg-teal-850 hover:bg-teal-800 cursor-pointer text-xs font-bold mt-1 text-teal-200 shadow-xs border border-teal-800"
                      >
                        Batal
                      </button>
                    </div>

                    <div className="bg-teal-950/60 p-4 rounded-xl border border-teal-800/80 text-xs">
                      <span className="font-extrabold text-teal-400">Pertanyaan Pemicu Refleksi:</span>
                      <p className="italic mt-1 text-slate-100 text-sm leading-relaxed">
                        "{currentItem.topik}"
                      </p>
                    </div>

                    <form onSubmit={handleSubmitReflection} className="space-y-5">
                      
                      {resolvedInstrument && (
                        <div className="bg-teal-950/40 p-5 rounded-2xl border border-teal-850 space-y-4">
                          <div>
                            <span className="text-[10px] text-teal-400 font-extrabold uppercase tracking-wider">Format Instrumen Aktif: {resolvedInstrument.type === "LIKERT" ? "Skala Likert (1-5)" : resolvedInstrument.type === "RATING" ? "Skala Rating (1-4)" : "Uraian Esai"}</span>
                            <h4 className="text-xs font-black text-white mt-0.5">{resolvedInstrument.judul}</h4>
                            <p className="text-[10px] text-teal-300 leading-normal mt-0.5">{resolvedInstrument.deskripsi}</p>
                          </div>

                          <div className="space-y-4">
                            {resolvedInstrument.items.map((item, idx) => (
                              <div key={item.id} className="p-3.5 bg-teal-900/40 rounded-xl border border-teal-855 text-xs">
                                <p className="font-extrabold text-slate-100 leading-relaxed">
                                  {idx + 1}. {item.text}
                                </p>

                                {resolvedInstrument.type === "LIKERT" ? (
                                  <div className="grid grid-cols-5 gap-1 md:gap-2 mt-2.5">
                                    {[1, 2, 3, 4, 5].map((score) => {
                                      const textMap: Record<number, string> = {
                                        1: "1 (STS)",
                                        2: "2 (TS)",
                                        3: "3 (N)",
                                        4: "4 (S)",
                                        5: "5 (SS)"
                                      };
                                      const labelMap: Record<number, string> = {
                                        1: "Sangat Tidak Setuju",
                                        2: "Tidak Setuju",
                                        3: "Netral / Ragu-Ragu",
                                        4: "Setuju",
                                        5: "Sangat Setuju"
                                      };
                                      const isSelected = jawabanInst[item.id] === score;
                                      return (
                                        <button
                                          type="button"
                                          key={score}
                                          onClick={() => setJawabanInst(prev => ({ ...prev, [item.id]: score }))}
                                          className={`py-2 px-1 rounded-lg text-[9px] font-black uppercase text-center transition-all cursor-pointer ${
                                            isSelected 
                                              ? "bg-teal-400 text-slate-950 font-black shadow-sm scale-[1.02]" 
                                              : "bg-teal-950 hover:bg-teal-900/60 text-teal-300 border border-teal-850"
                                          }`}
                                          title={labelMap[score]}
                                        >
                                          {textMap[score]}
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : resolvedInstrument.type === "RATING" ? (
                                  <div className="grid grid-cols-4 gap-1 md:gap-2 mt-2.5">
                                    {[1, 2, 3, 4].map((score) => {
                                      const textMap: Record<number, string> = {
                                        1: "1 (K)",
                                        2: "2 (C)",
                                        3: "3 (B)",
                                        4: "4 (SB)"
                                      };
                                      const labelMap: Record<number, string> = {
                                        1: "Kurang / Tidak Memuaskan",
                                        2: "Cukup",
                                        3: "Baik / Sesuai",
                                        4: "Sangat Baik / Sangat Memuaskan"
                                      };
                                      const isSelected = jawabanInst[item.id] === score;
                                      return (
                                        <button
                                          type="button"
                                          key={score}
                                          onClick={() => setJawabanInst(prev => ({ ...prev, [item.id]: score }))}
                                          className={`py-2 px-1 rounded-lg text-[9px] font-black uppercase text-center transition-all cursor-pointer ${
                                            isSelected 
                                              ? "bg-blue-450 text-slate-950 font-black shadow-sm scale-[1.02]" 
                                              : "bg-teal-950 hover:bg-teal-900/60 text-teal-300 border border-teal-850"
                                          }`}
                                          title={labelMap[score]}
                                        >
                                          {textMap[score]}
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <textarea
                                    required
                                    value={(jawabanInst[item.id] as string) || ""}
                                    onChange={(e) => setJawabanInst(prev => ({ ...prev, [item.id]: e.target.value }))}
                                    placeholder="Ketikan tanggapan deskriptif Anda secara lengkap..."
                                    className="w-full mt-2 text-xs font-semibold p-2.5 bg-teal-950 border border-teal-850 rounded-lg text-white focus:outline-none focus:border-teal-400 placeholder-teal-700"
                                    rows={2}
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-[10px] font-black text-teal-300 uppercase tracking-wider mb-1.5">
                          Catatan Deskripsi & Komitmen Tambahan Guru
                        </label>
                        <textarea
                          value={catatanInput}
                          onChange={(e) => setCatatanInput(e.target.value)}
                          placeholder="Contoh: Kami berkomitmen mengalokasikan slot waktu intervensi 15 menit setiap pagi..."
                          className="w-full text-xs px-4 py-3 bg-teal-950 border border-teal-850 rounded-xl focus:outline-none focus:border-teal-400 text-white placeholder-teal-600/70 font-semibold h-24"
                          required={!resolvedInstrument}
                        />
                      </div>

                      <div className="flex justify-end gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedRefleksiId(null)}
                          className="px-4 py-2 bg-teal-800/40 hover:bg-teal-800/80 rounded-xl text-teal-200 font-bold transition-all cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 bg-emerald-500 hover:bg-emerald-450 text-emerald-955 font-black rounded-xl transition-all shadow-md cursor-pointer flex items-center gap-1 text-slate-950"
                        >
                          <UserCheck className="w-4 h-4 text-slate-950" /> Kirim Jawaban Refleksi
                        </button>
                      </div>
                    </form>
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB 2: PETA KEMAMPUAN SISWA */}
          {activeTab === "PETA_SISWA" && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-teal-50 text-teal-800 rounded-2xl">
                    <Users className="w-6 h-6 text-teal-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">Peta Kemampuan Kognitif & Diagnostik Siswa</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Grafik sebaran kemampuan literasi & numerasi agregat, diimbangi tabel evaluasi detail serta skor diagnostik per jenjang kelas.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 md:p-6 rounded-2xl border border-slate-200 shadow-sm">
                <AdminLaporan hasilList={hasilList} />
              </div>
            </div>
          )}

          {/* TAB 3: REKOMENDASI KAMAD */}
          {activeTab === "REKOMENDASI" && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-emerald-50 text-emerald-800 rounded-2xl">
                    <Award className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">Rekomendasi Rencana Tindak Lanjut Kepala Madrasah (KAMAD)</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Daftar arahan program intervensi spesifik, tindak lanjut taktis, dan bimbingan guru yang dirumuskan Kepala Madrasah berdasarkan rekap tanggal pengumpulan refleksi.
                    </p>
                  </div>
                </div>
              </div>

              {/* REKOMENDASI KOMPETENSI & PENGEMBANGAN DIRIPERSONAL GURU (OTOMATIS BERDASARKAN HASIL EVALUASI DIRI) */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden border-teal-100 bg-gradient-to-br from-white to-teal-500/5">
                <div className="bg-gradient-to-r from-teal-900 to-emerald-950 text-white p-5 md:px-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-teal-850">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-800/80 flex items-center justify-center font-bold text-emerald-300 shadow-inner">
                      🎯
                    </div>
                    <div>
                      <span className="text-[10px] text-emerald-400 font-extrabold uppercase tracking-wider block">Hasil Evaluasi Diri Terintegrasi</span>
                      <h4 className="text-sm font-black text-white flex items-center gap-2">
                        Rekomendasi & Rencana Pengembangan Personal Guru
                      </h4>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {completedReflections.length > 0 && (
                      <>
                        <button
                          onClick={() => downloadGuruRekomendasiWord(
                            activeGuru,
                            { pedagogik: scorePedagogik, budayaKerja: scoreBudayaKerja, sosial: scoreSosial },
                            customTriggers,
                            completedReflections.length,
                            averageScoreVal,
                            "MIS Al-Jihad Kaliuda",
                            "Khoirul Anam, S.Pd.I."
                          )}
                          className="flex items-center gap-1.5 text-[11px] font-black bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-xl border border-blue-500 shadow-xs transition-colors cursor-pointer select-none"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Unduh Word
                        </button>
                        <button
                          onClick={() => printGuruRekomendasiPDF(
                            activeGuru,
                            { pedagogik: scorePedagogik, budayaKerja: scoreBudayaKerja, sosial: scoreSosial },
                            customTriggers,
                            completedReflections.length,
                            averageScoreVal,
                            "MIS Al-Jihad Kaliuda",
                            "Khoirul Anam, S.Pd.I."
                          )}
                          className="flex items-center gap-1.5 text-[11px] font-black bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-xl border border-rose-500 shadow-xs transition-colors cursor-pointer select-none"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Cetak PDF
                        </button>
                      </>
                    )}
                    <span className="text-xs bg-teal-950 font-mono font-bold px-3 py-1.5 rounded-xl border border-teal-800/80 text-emerald-300">
                      Sistem Panduan Mutu Pendidik
                    </span>
                  </div>
                </div>

                <div className="p-6 md:p-8 space-y-6">
                  {completedReflections.length === 0 ? (
                    <div className="space-y-4">
                      <div className="bg-amber-500/5 p-4.5 rounded-xl border border-amber-500/20 text-xs flex gap-3">
                        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-extrabold text-amber-900">Menunggu Pengisian Evaluasi Mandiri</p>
                          <p className="text-slate-500 mt-1 leading-relaxed font-semibold">
                            Sistem belum dapat mendeteksi kondisi personal Anda secara spesifik karena belum ada Agenda Refleksi yang Anda selesaikan. Silakan isi lembar evaluasi pada menu <span className="text-teal-800 hover:underline cursor-pointer font-bold" onClick={() => setActiveTab("AGENDA")}>Agenda Refleksi</span>. Berikut adalah panduan kompetensi umum untuk mengawali karir pengajaran Anda:
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
                        <div className="bg-slate-50 p-4.5 rounded-xl border border-slate-200 space-y-2">
                          <div className="flex items-center gap-2 text-teal-800">
                            <BookOpen className="w-4 h-4 text-teal-600" />
                            <h5 className="font-black text-xs uppercase tracking-wider">Kompetensi Pedagogik</h5>
                          </div>
                          <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                            Fokus: Mematangkan rancangan modul ajar berbasis kurikulum madrasah, menyediakan aktivitas ice-breaking pemicu minat, serta variasi metode pengajaran kognitif.
                          </p>
                        </div>

                        <div className="bg-slate-50 p-4.5 rounded-xl border border-slate-200 space-y-2">
                          <div className="flex items-center gap-2 text-emerald-800">
                            <UserCheck className="w-4 h-4 text-emerald-600" />
                            <h5 className="font-black text-xs uppercase tracking-wider">Budaya Kerja & Etos</h5>
                          </div>
                          <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                            Fokus: Menjaga kedisiplinan mengajar tepat waktu, merapikan dokumen administrasi (RPP, silabus), serta proaktif mengikuti forum bimbingan sejawat (KKG).
                          </p>
                        </div>

                        <div className="bg-slate-50 p-4.5 rounded-xl border border-slate-200 space-y-2">
                          <div className="flex items-center gap-2 text-rose-800">
                            <Heart className="w-4 h-4 text-rose-500" />
                            <h5 className="font-black text-xs uppercase tracking-wider">Interaksi Sosial & Emosi</h5>
                          </div>
                          <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                            Fokus: Penerapan Pembelajaran Sosial Emosional (PSE), memperkokoh nilai moral anak didik, dan menjaga sinergi komunikasi yang aktif-harmonistis dengan wali murid.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {/* Sub-header inside */}
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-emerald-500/5 p-4.5 rounded-2xl border border-emerald-500/15">
                        <div className="space-y-1">
                          <span className="text-[9px] bg-emerald-100 border border-emerald-200 text-emerald-800 font-extrabold px-2 py-0.5 rounded-full uppercase">Kondisi Saat Ini Teranalisis</span>
                          <h5 className="text-slate-800 text-xs font-black">Analisis Sistem Keadaan Personal Berdasarkan {completedReflections.length} Refleksi Selesai</h5>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px] bg-white border border-emerald-200 px-3 py-1.5 rounded-xl shadow-xs">
                          <span className="text-slate-500 font-bold">Rerata Skor Refleksi:</span>
                          <span className="font-black text-emerald-800 text-xs text-amber-600">
                            {averageScoreVal}  / 5.0
                          </span>
                        </div>
                      </div>

                      {/* Domain bento columns */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        
                        {/* 1. PEDAGOGIK */}
                        {(() => {
                          const isLow = scorePedagogik <= 3.5 || customTriggers.includes("PEDAGOGIK");
                          const scoreColor = isLow ? "text-amber-700 bg-amber-50 border-amber-200" : "text-emerald-700 bg-emerald-50 border-emerald-200";
                          const badgeText = isLow ? "⚠️ Perlu Peningkatan" : "✓ Sangat Optimal";
                          return (
                            <div className="bg-slate-50/50 rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4 shadow-3xs">
                              <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                  <div className="flex items-center gap-1.5 text-teal-900 font-black">
                                    <BookOpen className="w-4.5 h-4.5 text-teal-600" />
                                    <span className="text-xs font-black uppercase tracking-wider">Metode & Pedagogik</span>
                                  </div>
                                  <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${scoreColor}`}>
                                    {badgeText}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-650 leading-relaxed font-semibold">
                                  {isLow 
                                    ? "Anda harus terus meningkatkan pemahaman pedagogik dan inovasi modul ajar berdiferensiasi. Disarankan untuk memprioritaskan pemetaan keragaman kognitif awal siswa MIS AL-JIHAD agar materi ramah bagi seluruh tingkatan anak didik."
                                    : "Kualitas pedagogis dan penguasaan teknik pengajaran Anda sangat mumpuni. Pertahankan konsistensi mengajar aktif."
                                  }
                                </p>
                              </div>
                              <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 text-[10.5px]">
                                <span className="font-extrabold text-teal-800 block mb-1">Panduan Tindak Lanjut:</span>
                                <ul className="space-y-1.5 text-slate-500 list-disc list-inside">
                                  {isLow ? (
                                    <>
                                      <li className="leading-snug text-slate-600 font-medium">Berdiferensiasi: Sediakan buku bacaan 3 tingkat pemahaman ditiap bab kelas.</li>
                                      <li className="leading-snug text-slate-600 font-medium">Aktif: Menyisipkan minimal 1 alat peraga visual di tiap mata pelajaran dasar.</li>
                                    </>
                                  ) : (
                                    <>
                                      <li className="leading-snug text-slate-600 font-medium">Menjadi mentor sejawat untuk penulisan praktik belajar interaktif.</li>
                                      <li className="leading-snug text-slate-600 font-medium">Memperluas kuesioner asesmen diagnostik di kelas asuhan.</li>
                                    </>
                                  )}
                                </ul>
                              </div>
                            </div>
                          );
                        })()}

                        {/* 2. BUDAYA KERJA */}
                        {(() => {
                          const isLow = scoreBudayaKerja <= 3.5 || customTriggers.includes("BUDAYA_KERJA");
                          const scoreColor = isLow ? "text-rose-700 bg-rose-50 border-rose-200" : "text-emerald-700 bg-emerald-50 border-emerald-200";
                          const badgeText = isLow ? "⚠️ Perlu Peningkatan" : "✓ Budaya Unggul";
                          return (
                            <div className="bg-slate-50/50 rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4 shadow-3xs">
                              <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                  <div className="flex items-center gap-1.5 text-teal-900 font-bold">
                                    <UserCheck className="w-4.5 h-4.5 text-emerald-600" />
                                    <span className="text-xs font-black uppercase tracking-wider">Budaya Kerja & Etos</span>
                                  </div>
                                  <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${scoreColor}`}>
                                    {badgeText}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-650 leading-relaxed font-semibold">
                                  {isLow 
                                    ? "Anda disarankan memantapkan komitmen budaya kerja pendidik meliputi disiplin waktu, tertib administrasi mengajar murni, dan tidak menunda penyusunan modul kelas sebelum jadwal KBM madrasah berlangsung."
                                    : "Etika pelayanan, integritas, dan ketertiban administrasi mengajar Anda termasuk sangat disiplin, teliti, serta tertata dengan baik."
                                  }
                                </p>
                              </div>
                              <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 text-[10.5px]">
                                <span className="font-extrabold text-emerald-800 block mb-1">Panduan Tindak Lanjut:</span>
                                <ul className="space-y-1.5 text-slate-500 list-disc list-inside">
                                  {isLow ? (
                                    <>
                                      <li className="leading-snug text-slate-600 font-medium">Batas RPP: Selesaikan perangkat ajar minimal 3 hari sebelum tatap muka.</li>
                                      <li className="leading-snug text-slate-600 font-medium">Integritas: Sisihkan waktu 15 menit pagi hari untuk check-in sarana dhuha & kelas.</li>
                                    </>
                                  ) : (
                                    <>
                                      <li className="leading-snug text-slate-600 font-medium">Mengantar ketertiban administrasi kurikulum madrasah bersama tim jajaran Kamad.</li>
                                      <li className="leading-snug text-slate-600 font-medium">Pertahankan catatan disiplin serta memodernisasi presensi mandiri.</li>
                                    </>
                                  )}
                                </ul>
                              </div>
                            </div>
                          );
                        })()}

                        {/* 3. INTERAKSI SOSIAL EMOSIONAL */}
                        {(() => {
                          const isLow = scoreSosial <= 3.5 || customTriggers.includes("SOSIAL");
                          const scoreColor = isLow ? "text-amber-700 bg-amber-50 border-amber-200" : "text-emerald-700 bg-emerald-50 border-emerald-200";
                          const badgeText = isLow ? "⚠️ Perlu Bimbingan" : "✓ Sangat Harmonis";
                          return (
                            <div className="bg-slate-50/50 rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-4 shadow-3xs">
                              <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                  <div className="flex items-center gap-1.5 text-teal-900 font-bold">
                                    <Heart className="w-4.5 h-4.5 text-rose-500" />
                                    <span className="text-xs font-black uppercase tracking-wider">Interaksi Sosial & Emosi</span>
                                  </div>
                                  <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${scoreColor}`}>
                                    {badgeText}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-650 leading-relaxed font-semibold">
                                  {isLow 
                                    ? "Disarankan untuk meningkatkan jembatan relasi yang Islami dengan siswa serta wali murid. Upayakan menghindari reaksi emosional spontan ketika menjumpai kedisiplinan murid yang kurang sesuai."
                                    : "Bimbingan rohani yang lembut, inklusi Islami, serta keakraban interaksi sosial Anda kepada guru sebaya dan wali asuh teladan berjalan istimewa."
                                  }
                                </p>
                              </div>
                              <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 text-[10.5px]">
                                <span className="font-extrabold text-rose-800 block mb-1">Panduan Tindak Lanjut:</span>
                                <ul className="space-y-1.5 text-slate-500 list-disc list-inside">
                                  {isLow ? (
                                    <>
                                      <li className="leading-snug text-slate-600 font-medium">Relasi: Buka sesi coaching ringan 10 menit ditiap akhir pekan berasas kasih spiritual,</li>
                                      <li className="leading-snug text-slate-600 font-medium">Sinergi: Adakan grup komunikasi transparan & sopan bersama orang tua asuh mingguan.</li>
                                    </>
                                  ) : (
                                    <>
                                      <li className="leading-snug text-slate-600 font-medium">Menginisiasi Parenting Day madrasah guna sosialisasi kurikulum ramah emosi.</li>
                                      <li className="leading-snug text-slate-600 font-medium">Membagikan model ice-breaking spiritual terfavorit bagi guru junior.</li>
                                    </>
                                  )}
                                </ul>
                              </div>
                            </div>
                          );
                        })()}

                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* REKOMENDASI RTL KHUSUS DARI KAMAD (TIMELINE SEJARAH) */}
              <div className="border-t border-slate-200/60 pt-4 pb-2">
                <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                  <Bookmark className="w-4 h-4 text-emerald-600" /> Dokumen Rencana Tindak Lanjut Resmi Kepala Madrasah (RTL Kamad)
                </h4>
              </div>

              {historyList && historyList.length > 0 ? (
                <div className="space-y-6">
                  {historyList
                    .slice()
                    .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
                    .map((item, idx) => {
                      const hasKamadProg = item.recommendation?.kepalaMadrasahProgram?.length > 0;
                      const hasGuruProg = item.recommendation?.guruKelasProgram?.length > 0;
                      const hasTactProg = item.recommendation?.tacticalPolicies?.length > 0;
                      const hasCoProg = item.recommendation?.coCurricularThemes?.length > 0;

                      let resolvedHdmName = item.headmasterName || "Khoirul Anam, S.Pd.I.";
                      if (resolvedHdmName.includes("Zakaria") || resolvedHdmName.includes("Muhammad Zakaria") || resolvedHdmName === "Khoirul Anam, S.Pd.") {
                        resolvedHdmName = "Khoirul Anam, S.Pd.I.";
                      }

                      return (
                        <div 
                          key={item.id} 
                          className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden hover:border-slate-350 transition-all duration-250 animate-in slide-in-from-bottom-2"
                        >
                          {/* Card Header Timeline style */}
                          <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-5 md:px-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100">
                            <div className="flex items-center gap-2.5">
                              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                              <div>
                                <span className="text-[10px] text-teal-350 font-black uppercase tracking-wider block">Rencana Tindak Lanjut Resmi</span>
                                <h4 className="text-sm font-black text-white flex items-center gap-2">
                                  📅 Rekomendasi Berdasarkan Refleksi: {item.tanggal}
                                </h4>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                onClick={() => downloadRtlKamadWord(
                                  item,
                                  "MIS Al-Jihad Kaliuda",
                                  resolvedHdmName
                                )}
                                className="flex items-center gap-1.5 text-[11px] font-black bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-xl border border-blue-500 shadow-xs transition-colors cursor-pointer select-none"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Unduh Word
                              </button>
                              <button
                                onClick={() => printRtlKamadPDF(
                                  item,
                                  "MIS Al-Jihad Kaliuda",
                                  resolvedHdmName
                                )}
                                className="flex items-center gap-1.5 text-[11px] font-black bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-xl border border-rose-500 shadow-xs transition-colors cursor-pointer select-none"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Cetak PDF
                              </button>
                              <span className="text-xs bg-slate-820 font-bold px-3 py-1.5 rounded-xl border border-slate-700/80 bg-slate-800 text-teal-200">
                                Otoritas: {resolvedHdmName}
                              </span>
                            </div>
                          </div>

                          <div className="p-6 md:p-8 space-y-6">
                            {/* Summary conditions indicator */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50/80 p-4 rounded-2xl border border-slate-100 text-xs">
                              <div className="space-y-1">
                                <span className="text-slate-400 text-[10px] font-bold block uppercase">Kondisi Siswa</span>
                                <span className="font-extrabold text-slate-800">{item.summaryStats?.totalStudents || 0} Murid Diases</span>
                              </div>
                              <div className="space-y-1 border-l border-slate-200/60 pl-3">
                                <span className="text-slate-400 text-[10px] font-bold block uppercase">Rerata Skor</span>
                                <span className="font-extrabold text-slate-800">{item.summaryStats?.averageScore || 0}%</span>
                              </div>
                              <div className="space-y-1 border-l border-slate-200/60 pl-3 col-span-2">
                                <span className="text-slate-400 text-[10px] font-bold block uppercase">Batas Skor Tertinggi/Rendah</span>
                                <span className="font-semibold text-slate-700 font-mono">Max {item.summaryStats?.maxScore || 100}% • Min {item.summaryStats?.minScore || 0}%</span>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                              
                              {/* Kamad Programs */}
                              <div className="bg-amber-50/30 p-5 rounded-2xl border border-amber-100 space-y-3">
                                <div className="flex items-center gap-2">
                                  <span className="text-lg">🏛️</span>
                                  <h5 className="text-xs font-black text-amber-900 uppercase tracking-wider">
                                    Program Unggulan Kepala Madrasah (KAMAD)
                                  </h5>
                                </div>
                                {hasKamadProg ? (
                                  <ul className="space-y-2 text-xs text-slate-700 font-medium">
                                    {item.recommendation.kepalaMadrasahProgram.map((prog, pIdx) => (
                                      <li key={pIdx} className="flex gap-2 items-start leading-relaxed bg-white/70 p-2.5 rounded-lg border border-amber-200/40">
                                        <span className="text-emerald-700 font-bold shrink-0">{pIdx + 1}.</span>
                                        <span>{prog}</span>
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-xs text-slate-400 italic">Belum ada rincian program unggulan Kamad untuk sesi ini.</p>
                                )}
                              </div>

                              {/* Guru Kelas Programs */}
                              <div className="bg-teal-50/20 p-5 rounded-2xl border border-teal-100 space-y-3">
                                <div className="flex items-center gap-2">
                                  <span className="text-lg">👩‍🏫</span>
                                  <h5 className="text-xs font-black text-teal-900 uppercase tracking-wider">
                                    Instruksi / Arahan Teknis Guru Kelas dan Guru Mapel
                                  </h5>
                                </div>
                                {hasGuruProg ? (
                                  <ul className="space-y-2 text-xs text-slate-700 font-medium">
                                    {item.recommendation.guruKelasProgram.map((prog, pIdx) => (
                                      <li key={pIdx} className="flex gap-2 items-start leading-relaxed bg-white/70 p-2.5 rounded-lg border border-teal-200/40">
                                        <span className="text-teal-700 font-bold shrink-0">{pIdx + 1}.</span>
                                        <span>{prog}</span>
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-xs text-slate-400 italic">Belum ada instruksi guru kelas baru.</p>
                                )}
                              </div>

                              {/* Policy Tactic policies */}
                              <div className="bg-rose-50/15 p-5 rounded-2xl border border-rose-100 space-y-3">
                                <div className="flex items-center gap-2">
                                  <span className="text-lg">🎯</span>
                                  <h5 className="text-xs font-black text-rose-900 uppercase tracking-wider">
                                    Kebijakan Taktis Madrasah (Kurikulum)
                                  </h5>
                                </div>
                                {hasTactProg ? (
                                  <ul className="space-y-2 text-xs text-slate-700 font-medium">
                                    {item.recommendation.tacticalPolicies.map((prog, pIdx) => (
                                      <li key={pIdx} className="flex gap-2 items-start leading-relaxed bg-white/70 p-2 rounded-lg border border-rose-200/30">
                                        <span className="text-rose-600 font-bold shrink-0">●</span>
                                        <span>{prog}</span>
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-xs text-slate-400 italic">Belum ada kebijakan taktis formal.</p>
                                )}
                              </div>

                              {/* Co-Curricular Themes */}
                              <div className="bg-indigo-50/20 p-5 rounded-2xl border border-indigo-150 space-y-3">
                                <div className="flex items-center gap-2">
                                  <span className="text-lg">📚</span>
                                  <h5 className="text-xs font-black text-indigo-900 uppercase tracking-wider">
                                    Tema Proyek Kokurikuler Terpilih
                                  </h5>
                                </div>
                                {hasCoProg ? (
                                  <div className="space-y-2.5">
                                    {item.recommendation.coCurricularThemes.map((theme, tIdx) => (
                                      <div key={tIdx} className="bg-white/80 p-3 rounded-xl border border-indigo-100 space-y-1">
                                        <div className="flex justify-between items-center">
                                          <span className="text-xs font-extrabold text-indigo-950">{theme.title}</span>
                                          <span className="text-[9px] bg-indigo-100 text-indigo-805 px-2 py-0.5 rounded font-black uppercase text-indigo-800">
                                            {theme.category}
                                          </span>
                                        </div>
                                        <p className="text-[11px] text-slate-500 leading-normal">{theme.description}</p>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-xs text-slate-400 italic">Belum ada pemetaan tema kokurikuler baru.</p>
                                )}
                              </div>

                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 space-y-4 max-w-lg mx-auto">
                  <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 mx-auto text-2xl border border-slate-100">
                    📭
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-black text-slate-800">Rekomendasi Kamad Masih Kosong</h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Belum ada rencana tindak lanjut (RTL) tertulis dari Kepala Madrasah yang diarsipkan saat ini. 
                    </p>
                    <p className="text-[11.5px] text-teal-650 bg-teal-50/60 p-3 rounded-xl border border-teal-100/50 mt-3 italic font-medium">
                      💡 Tip: Rekomendasi program ini akan secara otomatis terlampir di sini setelah Kepala Madrasah membuat dan merumuskan program Tindak Lanjut pada menu "Tindak Lanjut & Rekomendasi" di Dashboard Administrator.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PROFIL GURU */}
          {activeTab === "PROFIL" && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-sky-50 text-sky-800 rounded-2xl">
                    <User className="w-6 h-6 text-sky-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">Profil & Biodata Pendidik MI</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Informasi resmi keanggotaan pendidik madrasah dan rangkuman aktivitas pelayanan pembelajaran serta refleksi guru sekelas.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Left card: Bio */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
                  <div className="text-center space-y-3">
                    <div className="w-24 h-24 bg-gradient-to-tr from-teal-800 to-emerald-600 rounded-full flex items-center justify-center text-4xl text-white mx-auto shadow-inner select-none font-bold">
                      {activeGuru.nama.charAt(0)}
                    </div>
                    <div>
                      <h4 className="font-extrabold text-slate-900 text-base">{activeGuru.nama}</h4>
                      <p className="text-xs text-slate-420 font-medium text-slate-500 mt-0.5">{activeGuru.mapelInduk}</p>
                    </div>
                    <span className="inline-block text-[10px] bg-emerald-50 text-emerald-800 font-extrabold px-3 py-1 rounded-full border border-emerald-100 uppercase tracking-widest select-none">
                      STATUS: AKTIF MENGAJAR
                    </span>
                  </div>

                  <div className="border-t border-slate-100 pt-4 space-y-3.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold">NIP / Kode Guru</span>
                      <span className="font-mono font-bold text-slate-700">{activeGuru.nip}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold">Asuhan Kelas</span>
                      <span className="font-bold text-slate-700 bg-slate-50 px-2.5 py-0.5 rounded border border-slate-100">{filterKelas === "Semua Kelas" ? "Wali Kelas Umum" : `Kelas ${filterKelas}`}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold">Kurikulum Acuan</span>
                      <span className="font-bold text-slate-700">KOSP Merdeka Kemenag</span>
                    </div>
                  </div>
                </div>

                {/* Right card: Stats & Dedication */}
                <div className="md:col-span-2 space-y-6">
                  {/* Grid stats */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between h-28">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Siswa Asuhan Terpantau</span>
                      <div className="flex justify-between items-end">
                        <span className="text-3xl font-black text-slate-800">{relevantStudents.length}</span>
                        <span className="text-xs font-bold text-teal-650 bg-teal-50 px-2 py-0.5 rounded-lg border border-teal-150 text-teal-700">Madrasah</span>
                      </div>
                    </div>

                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between h-28">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Total Agenda Refleksi Anda</span>
                      <div className="flex justify-between items-end">
                        <span className="text-3xl font-black text-slate-800">{reflectionAgendas.length}</span>
                        <span className="text-[10px] font-bold text-teal-650 bg-teal-50 px-1.5 py-0.5 rounded-md text-teal-700">Total Plot</span>
                      </div>
                    </div>

                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between h-28">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Refleksi Selesai Diserahkan</span>
                      <div className="flex justify-between items-end">
                        <span className="text-3xl font-black text-emerald-700">{reflectionAgendas.filter(r => r.status === "Selesai").length}</span>
                        <span className="text-[10px] font-extrabold text-emerald-805 bg-emerald-50 px-1.5 py-0.5 rounded text-emerald-700">Tuntas</span>
                      </div>
                    </div>

                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between h-28">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Refleksi Menanti Tindak Lanjut</span>
                      <div className="flex justify-between items-end">
                        <span className={`text-3xl font-black ${pendingReflectionsCount > 0 ? "text-amber-600 animate-pulse" : "text-slate-400"}`}>{pendingReflectionsCount}</span>
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md">Pending</span>
                      </div>
                    </div>
                  </div>

                  {/* Kemenag dedication text */}
                  <div className="bg-gradient-to-r from-teal-900 to-teal-950 p-6 rounded-2xl text-white space-y-3.5 shadow-sm border border-teal-850">
                    <div className="flex items-center gap-2 text-sm font-black text-emerald-400">
                      <Sparkles className="w-5 h-5 text-emerald-400" />
                      <span>Madrasah Ramah Anak & Berprestasi</span>
                    </div>
                    <p className="text-xs leading-relaxed text-teal-100">
                      Sebagai seorang pendidik di lingkungan Madrasah Ibtidaiyah, kompetensi kognitif yang Anda ulas melalui asesmen diagnostik berk berkala membantu menyusun peta jalan spiritual, moral, dan akademis yang berpihak kepada talenta unik setiap anak didik Madrasah.
                    </p>
                    <div className="flex items-center gap-1.5 text-[10px] text-teal-300 font-bold italic pt-1">
                      <span>“Pendidik Hebat, Madrasah Bermartabat.”</span>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

        </main>
      </div>

      {/* Footer information bar */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-slate-400 text-[11px] font-medium font-sans">
        <div className="max-w-5xl mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>&copy; {new Date().getFullYear()} Aplikasi Pintar Diagnostik Evaluasi MI.</span>
          <span className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Platform Penilaian Berbasis Analisis Umpan Balik Mutu Guru
          </span>
        </div>
      </footer>
    </div>
  );
}
