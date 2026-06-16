import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
app.use(express.json());

// Initialize server-side Gemini client
const apiKey = process.env.GEMINI_API_KEY || "";
const ai = new GoogleGenAI({
  apiKey: apiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Helper check
if (!apiKey) {
  console.warn("WARNING: process.env.GEMINI_API_KEY is not configured inside system secrets. AI features will fallback gracefully or fail. Please check Secrets settings.");
}

// ----------------- HIGH-FIDELITY LOCAL CURRICULUM ENGINES (FALLBACKS) -----------------

function cleanJsonString(rawStr: string): string {
  let cleaned = rawStr.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.substring(7);
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.substring(3);
  }
  if (cleaned.endsWith("```")) {
    cleaned = cleaned.substring(0, cleaned.length - 3);
  }
  return cleaned.trim();
}

/**
 * High-fidelity fallback question generator mimicking Gemini for Madrasah Ibtidaiyah
 */
function getEssayFallbackAnswer(aspect: string, idx: number, name: string, act: string): string {
  if (aspect === "Literasi") {
    const answers = [
      `Kegiatan positif yang dilakukan ${name} adalah rajin ${act} secara rutin di lingkungan madrasah sebelum bel berbunyi.`,
      `Nilai mulia yang ditunjukkan ${name} adalah adab kesopanan mulia dan tidak serakah dengan mengambil kurma secukupnya saja setelah berdoa.`,
      `Akibat positifnya adalah tanaman herba obat dhuha bertumbuh sangat subur, segar, serta asri menghiasi lingkungan mushola madrasah.`,
      `Karakter terpuji yang dicontohkan adalah ikhlas gemar bersedekah, rukun peduli teman sekelas, dan tabungan amal akhirat.`,
      `Bentuk tanggung jawab mulia murid madrasah terhadap kenyamanan, keteraturan, serta kebersihan fasilitas madrasah bersama.`
    ];
    return answers[idx] || "Adab kebaikan harian.";
  } else {
    const answers = [
      `Sisa uang kembalian yang diterima ${name} adalah sebesar Rp4.000 rupiah, didapat dari Rp10.000 dikurangi total pembelian kue dan susu sebesar Rp6.000.`,
      `Masing-masing teman akan mendapatkan tepat 5 butir kurma sedekah, hasil pembagian adil 20 butir kurma untuk 4 orang.`,
      `Luas kebun obat herbal madrasah tersebut adalah perkalian panjang dengan lebar, yaitu 6 meter dikali 4 meter sama dengan 24 meter persegi.`,
      `Suhu udara pada siang hari akan merambat naik dari 25 derajat menjadi sebesar 28 derajat Celsius.`,
      `Total setoran hafalan baris tadarus Al-Quran yang berhasil diraih ${name} selama empat malam adalah 60 baris.`
    ];
    return answers[idx] || "Jawaban hitungan matematika.";
  }
}

function generateQuestionsLocal(kelas: string, aspek: string, kompetensi: string, jumlah: number, reqDifficulty?: string, includeImages?: boolean, questionType?: string) {
  const isLiterasi = aspek.toUpperCase() === "LITERASI";
  const num = jumlah || 5;
  const questionsList: any[] = [];
  const isEssay = questionType === "ESAI";

  const firstNames = ["Ahmad", "Fatimah", "Zahra", "Yusuf", "Aisyah", "Budi", "Ali", "Zainab"];
  const activities = ["membaca Al-Quran", "membagikan zakat", "membantu Ibu", "pergi ke Mushola untuk sholat jamaah", "belajar hitungan", "menyiram tanaman halaman madrasah"];

  const filterDiff = reqDifficulty?.toUpperCase();
  const useDifficultyFilter = filterDiff === "LOTS" || filterDiff === "HOTS";

  if (isLiterasi) {
    const texts = [
      `Di salah satu sudut madrasah, \${name} sangat giat \${act} setiap pagi sebelum bel berbunyi. Setelah selesai kegiatannya, ia mencatat halaman dalam buku jurnal berkas. Berdasarkan bacaan ini, kegiatan positif apa yang dilakukan \${name}?`,
      `Ustadz Hanafi membawakan buah kurma segar berkualitas dari kebun sebagai ta'limat buka puasa harian. \${name} mengambil secukupnya setelah mengucap bismillah. Nilai mulia apa yang ditunjukkan \${name}?`,
      `\${name} merawat bunga dan tanaman jeruk di kebun belakang mushola dengan rutin menyiramnya setiap pagi. Tanaman itu kini bersemi harum. Apa akibat langsung jika \${name} tidak melalaikan tugasnya tersebut?`,
      `Sekolah dasar Islam Al-Hikmah menggelar sedekah sukarela untuk anak yatim piatu. Dengan ikhlas, \${name} menyisihkan sisa uang jajannya untuk dimasukkan ke kotak amal. Karakter terpuji apa ini?`,
      `Saat jam istirahat, \${name} melihat papan tulis dan spidol berantakan di meja kelas. Tanpa disuruh, ia langsung membersihkannya secara sukarela. Sikap ini adalah bentuk tanggung jawab terhadap...`
    ];

    const optSets = [
      [`A. Giat \${act} sebelum masuk kelas`, "B. Bermain game bersama teman", "C. Membeli jajanan di depan kelas", "D. Mengantuk dan malas melakukan apa-apa"],
      ["A. Keserakahan berlebihan", "B. Adab sopan santun dan kesederhanaan", "C. Memilih makanan porsi terbesar", "D. Ingin dinilai hebat ustadz"],
      ["A. Tanaman akan mati kekeringan", "B. Tanaman bertumbuh subur dan harum", "C. Bunga akan berguguran rusak", "D. Kebun madrasah menjadi kumuh"],
      ["A. Gemar berderma peduli sesama", "B. Suka memperlihatkan dompetnya", "C. Kikir terhadap saku belanja", "D. Suka membuang-buang koin"],
      ["A. Kebersihan dan fasilitas bersama di kelas", "B. Urusan pribadi ustadz semata", "C. Penilaian rapor akhir semester", "D. Aturan ketat polisi sekolah"]
    ];

    const correctAns = ["A", "B", "B", "A", "A"];
    const difficulties = ["LOTS", "HOTS", "LOTS", "HOTS", "HOTS"];
    const indicators = [
      "Menemukan poin informasi tersurat dari teks narasi bernuansa islami.",
      "Mengidentifikasi adab harian terpuji bermoral tinggi dalam kehidupan sehari-hari.",
      "Menyimplukan hubungan sebab-akibat sederhana kegiatan pelestarian sekolah.",
      "Menganalisis perilaku kepedulian sosial berkarakter nilai luhur Pancasila Rahmatan Lil Alamin.",
      "Merefleksikan kontribusi pribadi siswa terhadap pemeliharaan sarana kelas."
    ];

    let targetIndices: number[] = [];
    if (useDifficultyFilter) {
      for (let j = 0; j < texts.length; j++) {
        if (difficulties[j] === filterDiff) {
          targetIndices.push(j);
        }
      }
    }
    if (targetIndices.length === 0) {
      targetIndices = [0, 1, 2, 3, 4];
    }

    const literasiKeywords = ["reading-kids-classroom", "dates-fruit-bowl", "watering-plants-pot", "kids-charity-coin", "clean-room-board"];

    for (let i = 0; i < num; i++) {
      const idx = targetIndices[i % targetIndices.length];
      const name = firstNames[(i + parseInt(kelas || "3")) % firstNames.length];
      const act = activities[i % activities.length];

      const questionObj: any = {
        questionText: `[Asisten AI] ${texts[idx].replace(/\${name}/g, name).replace(/\${act}/g, act)} (Topik: ${kompetensi})`,
        options: isEssay ? [] : optSets[idx],
        correctAnswer: isEssay ? getEssayFallbackAnswer("Literasi", idx, name, act) : correctAns[idx],
        difficulty: difficulties[idx],
        indicator: indicators[idx],
        questionType: isEssay ? "ESAI" : "PG"
      };

      if (includeImages) {
        const keyword = literasiKeywords[idx % literasiKeywords.length];
        questionObj.imageUrl = `https://picsum.photos/seed/${encodeURIComponent(keyword)}/400/250`;
      }

      questionsList.push(questionObj);
    }
  } else {
    const qTexts = [
      `Di kantin kejujuran madrasah, \${name} membeli kue seharga Rp2.000 dan susu kedelai Rp4.000. Jika \${name} menyodorkan selembar uang Rp10.000, berapakah sisa uang kembalian kemakmuran koperasi yang ia terima?`,
      `Zahra mengumpulkan 20 butir kurma untuk dibagikan rata kepada 4 temannya untuk amalan sedekah sunnah. Berapa buah kurma yang diperoleh masing-masing teman Zahra jika dibagi secara adil?`,
      `Taman herba madrasah asuhan Ustadz Hanafi berbentuk persegi panjang ukuran panjang 6 meter dan lebar 4 meter. Berapakah luas bidang tanah obat keluarga tersebut dalam satuan meter persegi?`,
      `Saat pagi yang cerah, \${name} mencatat suhu ruangan kelas mengaji adalah 25 derajat Celsius. Pada siang hari suhu merambat naik sebesar 3 derajat Celsius. Berapakah suhu udara siang itu?`,
      `\${name} konsisten meluangkan waktu tadarus Al-Quran setiap malam dengan membidik target 15 baris per sesi. Jika dalam 4 malam berturut-turut setoran lancar, berapa total baris yang diraih?`
    ];

    const optSets = [
      ["A. Rp4.000", "B. Rp5.000", "C. Rp6.000", "D. Rp8.000"],
      ["A. 4 butir", "B. 5 butir", "C. 6 butir", "D. 8 butir"],
      ["A. 10 meter persegi", "B. 20 meter persegi", "C. 24 meter persegi", "D. 30 meter persegi"],
      ["A. 22 derajat Celsius", "B. 27 derajat Celsius", "C. 28 derajat Celsius", "D. 29 derajat Celsius"],
      ["A. 45 baris", "B. 50 baris", "C. 55 baris", "D. 60 baris"]
    ];

    const correctAns = ["A", "B", "C", "C", "D"];
    const difficulties = ["LOTS", "LOTS", "HOTS", "LOTS", "HOTS"];
    const indicators = [
      "Menyelesaikan hitungan operasi hitung aritmetika transaksi saku keuangan sehari-hari.",
      "Menerapkan konsep pembagian bilangan riil sederhana secara adil.",
      "Mengukur luas bangun datar geometri persegi panjang pada konteks taman madrasah.",
      "Mengalkulasikan perubahan besaran numerasi suhu udara menggunakan konsep penjumlahan.",
      "Memproyeksikan akumulasi kemajuan ibadah harian berulang menggunakan perkalian bulat."
    ];

    let targetIndices: number[] = [];
    if (useDifficultyFilter) {
      for (let j = 0; j < qTexts.length; j++) {
        if (difficulties[j] === filterDiff) {
          targetIndices.push(j);
        }
      }
    }
    if (targetIndices.length === 0) {
      targetIndices = [0, 1, 2, 3, 4];
    }

    const numerasiKeywords = ["coins-finance-pocket", "dates-fruit-give", "blueprint-garden-math", "thermometer-sun-hot", "kids-reading-quran"];

    for (let i = 0; i < num; i++) {
      const idx = targetIndices[i % targetIndices.length];
      const name = firstNames[(i + parseInt(kelas || "3")) % firstNames.length];

      const questionObj: any = {
        questionText: `[Asisten AI] ${qTexts[idx].replace(/\${name}/g, name)} (Fokus: ${kompetensi})`,
        options: isEssay ? [] : optSets[idx],
        correctAnswer: isEssay ? getEssayFallbackAnswer("Numerasi", idx, name, "") : correctAns[idx],
        difficulty: difficulties[idx],
        indicator: indicators[idx],
        questionType: isEssay ? "ESAI" : "PG"
      };

      if (includeImages) {
        const keyword = numerasiKeywords[idx % numerasiKeywords.length];
        questionObj.imageUrl = `https://picsum.photos/seed/${encodeURIComponent(keyword)}/400/250`;
      }

      questionsList.push(questionObj);
    }
  }

  return questionsList;
}

/**
 * High-fidelity fallback RTL generator mimicking Gemini Kemenag KSKK Director
 */
function generateRTLLocal(summaryStats: any, studentLevels: any) {
  const avg = summaryStats?.averageScore || 70;
  const total = summaryStats?.totalStudents || 10;
  const lowLit = studentLevels?.literasi?.stimulus || 0;
  const lowNum = studentLevels?.numerasi?.pendampingan || 0;

  let kepalaMadrasahProgram = [
    "Mengalokasikan anggaran khusus melalui RAPBM (Rencana Anggaran Pendapatan Belanja Madrasah) untuk pengadaan buku fiksi & keagamaan ramah anak.",
    "Mengadakan Diskusi Kelompok Terpumpun (FGD) atau 'In-House Training' penyusunan Rencana Pelaksanaan Pembelajaran Berdiferensiasi.",
    "Melakukan supervisi akademis dan klinis ke ruang-ruang kelas guna memantau efektivitas media belajar baru yang interaktif."
  ];

  let guruKelasProgram = [
    "Menata formasi tempat duduk kelas menjadi 'Bento Learning Center' berkala yang memisahkan area instruksi intensif dan area belajar mandiri.",
    "Menyediakan rute lembar kerja kognitif berlapis (Tiered Assignments) sesuai dengan tingkat kesiapan kognitif (LOTS / HOTS) masing-masing siswa.",
    "Mengaktifkan program sahabat tutor sebaya (Peer-Tutoring) guna menjembatani siswa berkemampuan tinggi membantu mendampingi rekannya."
  ];

  let coCurricularThemes = [
    {
      title: "Pentas Sandiwara Dongeng Fabel Beradab MI",
      category: "Literasi",
      description: "Kegiatan kokurikuler berbasis kelompok di mana siswa mendramatisasikan kisah budi pekerti guna melatih kefasihan membaca vokal dan memahami substansi intrinsik bacaan."
    },
    {
      title: "Panggung Ekspresi Pojok Baca Merdeka",
      category: "Literasi",
      description: "Menghias pojok baca mandiri kreatif dengan kreasi origami siswa yang mewajibkan kunjungan baca terstruktur 15 menit setiap pagi sebelum pelajaran dimulai."
    },
    {
      title: "Pasar Barokah & Koperasi Amal Jujur",
      category: "Numerasi",
      description: "Simulasi praktik jual beli ramah lingkungan di halaman mushola madrasah untuk melatih keterampilan matematika harian menghitung kembalian uang pecahan koin."
    },
    {
      title: "Tantangan Kubus Dakon Cerdas Cermat",
      category: "Numerasi",
      description: "Eksperimen menyusun kubus-kubus kecil dengan bantuan papan dakon kayu tradisional untuk memvisualisasikan operasi pembagian dan perkalian bulat dengan ceria."
    }
  ];

  let tacticalPolicies = [
    "Menyusun nota kesepahaman (MoU) kemitraan dengan wali murid untuk menetapkan jam wajib baca/belajar rutin di rumah selama 30 menit malam hari.",
    "Menetapkan jam asistensi kurikulum tambahan (klinik kognitif khusus) pada sore hari setiap hari Selasa dan Kamis.",
    "Membudayakan gerakan 'Sabtu Bebas Gawai' di area madrasah guna meningkatkan interaksi luring berupa permainan edukatif literasi lisan."
  ];

  // Ad-hoc adjustments based on real stats
  if (avg < 60) {
    kepalaMadrasahProgram[1] = "Fokus mengadakan lokakarya mentoring individual terpadu bagi ustadz/ustadzah kelas mengenai evaluasi soal diagnotis.";
    guruKelasProgram[0] = "Mengalokasikan sesi konsultasi mentoring satu-satu (one-on-one diagnostic tutorial) setidaknya 10 menit per hari bagi siswa terindikasi lamban.";
    tacticalPolicies[1] = "Membuka posko klinik membaca dan berhitung gratis di mushola madrasah didukung relawan mahasiswa kependidikan.";
  }

  if (lowLit > (total * 0.35)) {
    kepalaMadrasahProgram[0] = "Bekerjasama dengan perpustakaan kelurahan dan Kemenag daerah untuk sirkulasi berkala 'Mobil Perpustakaan Keliling'.";
    coCurricularThemes[1] = {
      title: "Festival Boneka Tangan Kisah Syiar",
      category: "Literasi",
      description: "Siswa secara bergiliran menampilkan panggung boneka tangan berdasar teks fabel pilihan ustadz kelas untuk memacu daya imajinasi dan penyerapan literatur."
    };
  }

  if (lowNum > (total * 0.35)) {
    coCurricularThemes[3] = {
      title: "Detektif Pemburu Kode Angka Madani",
      category: "Numerasi",
      description: "Petualangan melintasi pos-pos rahasia di komplek madrasah dengan petunjuk rumus matematika teka-teki guna meningkatkan antusiasme numerasi taktis."
    };
  }

  return {
    kepalaMadrasahProgram,
    guruKelasProgram,
    coCurricularThemes,
    tacticalPolicies
  };
}

function gradeEssayLocal(answers: any[]) {
  const grades: Record<string, any> = {};

  answers.forEach((ans) => {
    const sAns = (ans.studentAnswer || "").trim().toLowerCase();
    const cAns = (ans.correctAnswer || "").trim().toLowerCase();

    if (!sAns) {
      grades[ans.questionId] = {
        score: 0,
        isCorrect: false,
        feedback: "Jawaban kosong. Semangat dicoba ya, kamu pasti bisa!"
      };
      return;
    }

    // Split words and look for overlap of significant words (length > 2)
    const sWords = sAns.split(/\s+/).filter(w => w.length > 2);
    const cWords = cAns.split(/\s+/).filter(w => w.length > 2);

    let matchCount = 0;
    cWords.forEach(w => {
      if (sAns.includes(w) || sWords.some(sw => sw.includes(w) || w.includes(sw))) {
        matchCount++;
      }
    });

    const totalTarget = Math.max(1, cWords.length);
    const overlapPercent = matchCount / totalTarget;

    let score = 0;
    let feedback = "";

    if (overlapPercent >= 0.6) {
      score = 90 + Math.floor(Math.random() * 11);
      feedback = "Luar biasa hebat! Jawabanmu sangat lengkap dan tepat sasaran.";
    } else if (overlapPercent >= 0.35) {
      score = 70 + Math.floor(Math.random() * 15);
      feedback = "Bagus sekali! Inti materi jawaban sudah tampak tinggal lengkapi penjelasannya.";
    } else if (overlapPercent >= 0.15) {
      score = 50 + Math.floor(Math.random() * 15);
      feedback = "Cukup baik, tapi yuk pelajari rincian model jawaban ideal agar nilaimu naik.";
    } else {
      score = 25 + Math.floor(Math.random() * 20);
      feedback = "Sudah berani menjawab itu hebat! Silakan baca buku referensi lagi ya.";
    }

    score = Math.min(100, Math.max(0, score));

    grades[ans.questionId] = {
      score,
      isCorrect: score >= 60,
      feedback
    };
  });

  return grades;
}

// ----------------- EXPRESS API ROUTES -----------------

/**
 * Route: Automatic MCQs Generation for teachers
 */
app.post("/api/gemini/generate-questions", async (req, res) => {
  try {
    const { kelas, aspek, kompetensi, jumlah, difficulty, includeImages, questionType } = req.body;

    if (!kelas || !aspek || !kompetensi) {
      return res.status(400).json({ success: false, error: "Parameter kurang." });
    }

    const qType = questionType || "PG";

    // Checking if Gemini API should be triggered or if we use local generation immediately
    const isPlaceholderKey = !apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "";

    if (isPlaceholderKey) {
      console.log("[GEMINI API-KEY] Missing or placeholder. Activating high-fidelity offline curriculum engine for questions.");
      const fallbackQuestions = generateQuestionsLocal(kelas, aspek, kompetensi, jumlah, difficulty, includeImages, qType);
      return res.json({ success: true, questions: fallbackQuestions, fallback: true });
    }

    try {
      const systemPrompt = `Anda adalah Asisten Pakar Evaluasi dan Pengembang Kurikulum Khas Madrasah Ibtidaiyah (MI) dari Kementrian Agama RI. Tugas Anda membantu guru kelas membuat soal diagnostic berbobot islami ramah anak.`;
      
      let difficultyInstruction = `3. Kategori kesulitan harus "LOTS" (kognitif pengetahuan dasar berkelanjutan) atau "HOTS" (analisis penalaran kontekstual islami harian).`;
      if (difficulty === "LOTS" || difficulty === "LOT") {
        difficultyInstruction = `3. Kategori kesulitan harus TEPAT "LOTS" (Low Order Thinking Skills, fokus pada ingatan, pengetahuan dasar, pemahaman literal, dan operasi dasar langsung). Semua pertanyaan wajib berstatus kesulitan "LOTS".`;
      } else if (difficulty === "HOTS" || difficulty === "HOT") {
        difficultyInstruction = `3. Kategori kesulitan harus TEPAT "HOTS" (High Order Thinking Skills, fokus pada analisis logis, penalaran, pemecahan masalah kritis, dan evaluasi kontekstual). Semua pertanyaan wajib berstatus kesulitan "HOTS".`;
      }

      let imageInstruction = "";
      if (includeImages) {
        imageInstruction = `\n6. Sertakan ilustrasi gambar berkualitas, ceria, dan edukatif khas anak-anak untuk menghilangkan kebosanan siswa. Wajib menghasilkan URL gambar di properti 'imageUrl'. Gunakan format eksak: "https://picsum.photos/seed/" + keyword_inggris_sederhana + "/400/250" (contoh: "https://picsum.photos/seed/reading-book/400/250" atau "https://picsum.photos/seed/math-apples/400/250").`;
      }

      let userPrompt = "";
      let responseSchema: any = {};

      if (qType === "ESAI") {
        userPrompt = `Buatlah tepat sebanyak ${jumlah || 5} soal esai / uraian kognitif dalam Bahasa Indonesia untuk siswa MI jenjang Kelas ${kelas} pada aspek ${aspek} dengan fokus kearifan kompetensi spesifik: "${kompetensi}".
        
        Ketentuan soal esai:
        1. Jangan buat pilihan ganda. Isilah properti 'options' dengan array kosong [].
        2. Di properti 'correctAnswer', tulislah model jawaban ideal pembanding yang jelas, mendidik, dan padat (cukup 1-2 kalimat deskriptif ideal) yang dianggap mendapatkan nilai sempurna.
        3. ${difficultyInstruction}
        4. Indikator harus berupa deskripsi ringkas kemampuan kognitif yang dinilai.
        5. Gunakan nama-nama kontekstual positif khas madrasah (Ahmad, Fatimah, Zahra, Budi, Yusuf, Ustadz Hanafi, Mushola, Zakat, Kurma, Kebajikan, dll) agar ramah anak.${imageInstruction}`;

        responseSchema = {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  questionText: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Must be an empty array [] since this is an essay question.",
                  },
                  correctAnswer: {
                    type: Type.STRING,
                    description: "Refined 1-2 sentence ideal reference answer for grading comparison.",
                  },
                  difficulty: {
                    type: Type.STRING,
                    description: difficulty === "LOTS" || difficulty === "LOT" ? "Must be LOTS" : difficulty === "HOTS" || difficulty === "HOT" ? "Must be HOTS" : "Must be LOTS or HOTS",
                  },
                  indicator: {
                    type: Type.STRING,
                    description: "Short cognitive indicator phrase",
                  },
                  imageUrl: {
                    type: Type.STRING,
                    description: "Photo seed URL. Fill with a valid URL if includeImages is true, else empty string. Format: https://picsum.photos/seed/<keyword>/400/250",
                  },
                  questionType: {
                    type: Type.STRING,
                    description: "Must specify 'ESAI'",
                  },
                },
                required: ["questionText", "options", "correctAnswer", "difficulty", "indicator"],
              },
            },
          },
          required: ["questions"],
        };
      } else {
        userPrompt = `Buatlah tepat sebanyak ${jumlah || 5} soal pilihan ganda kognitif dalam Bahasa Indonesia untuk siswa MI jenjang Kelas ${kelas} pada aspek ${aspek} dengan fokus kearifan kompetensi spesifik: "${kompetensi}".
        
        Ketentuan soal pilihan ganda:
        1. Soal harus memiliki 4 opsi jawaban bertanda "A. ", "B. ", "C. ", "D. ".
        2. Hanya boleh ada tepat satu opsi yang benar.
        3. ${difficultyInstruction}
        4. Indikator harus berupa deskripsi ringkas kemampuan kognitif yang dinilai.
        5. Gunakan nama-nama kontekstual positif khas madrasah (Ahmad, Fatimah, Zahra, Budi, Yusuf, Ustadz Hanafi, Mushola, Zakat, Kurma, Kebajikan, dll) agar ramah anak.${imageInstruction}`;

        responseSchema = {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  questionText: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Array of exactly 4 choices starting with 'A. ', 'B. ', 'C. ', 'D. '",
                  },
                  correctAnswer: {
                    type: Type.STRING,
                    description: "Single uppercase character of correct answer: A, B, C or D",
                  },
                  difficulty: {
                    type: Type.STRING,
                    description: difficulty === "LOTS" || difficulty === "LOT" ? "Must be LOTS" : difficulty === "HOTS" || difficulty === "HOT" ? "Must be HOTS" : "Must be LOTS or HOTS",
                  },
                  indicator: {
                    type: Type.STRING,
                    description: "Short cognitive indicator phrase",
                  },
                  imageUrl: {
                    type: Type.STRING,
                    description: "Photo seed URL. Fill with a valid URL if includeImages is true, else empty string. Format: https://picsum.photos/seed/<keyword>/400/250",
                  },
                  questionType: {
                    type: Type.STRING,
                    description: "Must specify 'PG'",
                  },
                },
                required: ["questionText", "options", "correctAnswer", "difficulty", "indicator"],
              },
            },
          },
          required: ["questions"],
        };
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema,
        },
      });

      const textOutput = cleanJsonString(response.text || "{}");
      const dataResponse = JSON.parse(textOutput);

      res.json({ success: true, questions: dataResponse.questions });
    } catch (apiError: any) {
      console.warn("Gemini API direct failure, initiating high-fidelity local fallback:", apiError.message);
      const fallbackQuestions = generateQuestionsLocal(kelas, aspek, kompetensi, jumlah, difficulty, includeImages, qType);
      res.json({ success: true, questions: fallbackQuestions, fallback: true, warning: apiError.message });
    }
  } catch (error: any) {
    console.error("Critical MCQ/ESAI route failure:", error);
    res.status(500).json({ success: false, error: error.message || "Gagal mengolah draf soal kognitif." });
  }
});

/**
 * Route: Strategic Action Plans (RTL) Generation for Madrasah Directors
 */
app.post("/api/gemini/generate-rtl", async (req, res) => {
  try {
    const { summaryStats, studentLevels } = req.body;

    const isPlaceholderKey = !apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "";

    if (isPlaceholderKey) {
      console.log("[GEMINI API-KEY] Missing or placeholder. Activating high-fidelity offline curriculum engine for RTL.");
      const fallbackRtl = generateRTLLocal(summaryStats, studentLevels);
      return res.json({ success: true, recommendation: fallbackRtl, fallback: true });
    }

    try {
      const summaryPayload = JSON.stringify({ summaryStats, studentLevels });

      const systemPrompt = `Anda adalah Direktur Pengawas Kependidikan Madrasah Direktorat KSKK Kemenag RI, pakar penyusunan rekomendasi Rencana Tindak Lanjut (RTL) Kurikulum Merdeka RA/MI. Anda selalu menyusun instruksi formal yang terstruktur, kredibel, dan aplikatif.`;

      const userPrompt = `Berdasarkan data statistik kognitif agregat siswa berikut:
  ${summaryPayload}
  
  Buatlah laporan dokumen resmi rekomendasi strategis Rencana Tindak Lanjut (RTL) dalam Bahasa Indonesia.
  Dokumen harus mencakup:
  1. kepalaMadrasahProgram: 3 langkah program aksi taktis konkret Kepala Madrasah untuk pembiayaan, penyediaan sarpras pojok baca, atau supervisi klinis guru.
  2. guruKelasProgram: 3 strategi mengajar guru di dalam kelas menerapkan pendekatan modul ajar pembelajaran terdiferensiasi.
  3. coCurricularThemes: TEPAT 4 tema kegiatan kokurikuler interaktif. Tentukan 2 tema untuk fokus Literasi (fabel moral, sandiwara naskah, dll) dan 2 tema untuk fokus Numerasi (pasar jujur madrasah, permainan kubus dakon, dll). Setiap tema harus memiliki judul (title), kategori (Literasi atau Numerasi), dan penjelasan rinci (description).
  4. tacticalPolicies: 3 kebijakan taktis madrasah pendukung (penyediaan media, kemitraan orang tua, dsb).`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              kepalaMadrasahProgram: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              guruKelasProgram: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              coCurricularThemes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    category: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                  required: ["title", "category", "description"],
                },
              },
              tacticalPolicies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              "kepalaMadrasahProgram",
              "guruKelasProgram",
              "coCurricularThemes",
              "tacticalPolicies",
            ],
          },
        },
      });

      const textOutput = cleanJsonString(response.text || "{}");
      const dataResponse = JSON.parse(textOutput);

      res.json({ success: true, recommendation: dataResponse });
    } catch (apiError: any) {
      console.warn("Gemini API RTL generation failure, activating high-fidelity local fallback:", apiError.message);
      const fallbackRtl = generateRTLLocal(summaryStats, studentLevels);
      res.json({ success: true, recommendation: fallbackRtl, fallback: true, warning: apiError.message });
    }
  } catch (error: any) {
    console.error("Critical RTL route failure:", error);
    res.status(500).json({ success: false, error: error.message || "Gagal menghasilkan dokumen RTL strategis." });
  }
});

/**
 * Route: Instrument items generator (Likert statements or Essay prompts)
 */
app.post("/api/gemini/generate-instrument", async (req, res) => {
  try {
    const { type, topik, jumlah } = req.body;

    if (!type) {
      return res.status(400).json({ success: false, error: "Parameter tipe instrumen wajib diisi." });
    }

    const isPlaceholderKey = !apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "";

    // Offline fallback data
    const getLocalItems = () => {
      const num = parseInt(jumlah) || 5;
      if (type === "LIKERT") {
        const statements = [
          "Saya selalu menyusun pemetaan kemampuan awal siswa sebelum memulai materi pembelajaran kognitif baru.",
          "Saya konsisten menggunakan media konkrit (seperti kartu kata atau sempoa/dakon) untuk mempermudah pemahaman siswa.",
          "Saya merancang materi dan lembar penilaian yang berdiferensiasi berdasarkan tingkat kesiapan belajar siswa.",
          "Saya menindaklanjuti secara khusus siswa yang di bawah KKM dengan bimbingan terfokus pasca-asesmen harian.",
          "Saya aktif mendiskusikan kendala pengajaran dan hasil refleksi kelas bersama kepala madrasah atau guru sejawat.",
          "Saya melibatkan orang tua/wali murid secara proaktif dalam memantau kebiasaan membaca harian anak di rumah.",
          "Saya memberikan pujian (apresiasi) verbal maupun non-verbal untuk mendorong motivasi belajar siswa yang lambat."
        ];
        return statements.slice(0, num).map((s, idx) => ({
          id: "item_fall_" + (idx + 1),
          text: s
        }));
      } else {
        const prompts = [
          "Jelaskan strategi konkret yang Anda terapkan untuk mengatasi perbedaan pemahaman kognitif siswa dalam satu kelas pengajaran.",
          "Sebutkan serta uraikan kendala terbesar yang sering dialami saat menggelar asesmen diagnostik awal literasi dan numerasi harian.",
          "Bagaimana model program bimbingan terfokus (klinik kognitif khusus) yang Anda buat bagi kelompok siswa yang butuh intervensi?",
          "Bagaimana cara Anda menanamkan karakter akhlak mulia & profil pelajar rahmatan lil alamin dalam aktivitas literasi membaca?",
          "Uraikan komitmen perbaikan kelas yang disepakati bersama wali murid guna mencetak kebiasaan belajar bermutu tinggi."
        ];
        return prompts.slice(0, num).map((p, idx) => ({
          id: "item_fall_" + (idx + 1),
          text: p
        }));
      }
    };

    if (isPlaceholderKey) {
      console.log("[GEMINI API-KEY] Missing or placeholder. Activating high-fidelity offline engine for instrument generation.");
      const items = getLocalItems();
      return res.json({ success: true, items, fallback: true });
    }

    try {
      const systemPrompt = `Anda adalah Asisten Ahli Penilai Mutu Pendidik dari Direktorat GTK Madrasah Kemenag RI. Tugas Anda merumuskan instrumen evaluasi diri dan refleksi guru MI.`;
      
      const userPrompt = `Buatlah tepat sebanyak ${jumlah || 5} butir instrumen refleksi/penilaian untuk guru Madrasah Ibtidaiyah (MI) dalam bentuk ${type === "LIKERT" ? "PERNYATAAN SKALA LIKERT mandiri (contoh perilaku menggunakan kata subjek 'Saya...')" : "PERTANYAAN ESAI/ISIAN terbuka"}. 
      ${topik ? `Fokus instrumen ini adalah tentang topik spesifik: "${topik}".` : "Fokus instrumen adalah mengenai kompetensi pedagogik, strategi mengajar berdiferensiasi, serta penguatan kompetensi literasi dan numerasi siswa."}
      Buat butir instrumen yang mendalam, bermutu, dan peka terhadap iklim mengajar madrasah.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    text: {
                      type: Type.STRING,
                      description: "Butir pernyataan/pertanyaan instrumen"
                    }
                  },
                  required: ["text"]
                }
              }
            },
            required: ["items"]
          }
        }
      });

      const textOutput = cleanJsonString(response.text || "{}");
      const parsed = JSON.parse(textOutput);
      
      const finalItems = (parsed.items || []).map((it: any, idx: number) => ({
        id: "item_ai_" + Math.random().toString(36).substring(2, 6) + "_" + idx,
        text: it.text
      }));

      res.json({ success: true, items: finalItems });
    } catch (apiError: any) {
      console.warn("Gemini API instrument generation failed, fallback applied:", apiError.message);
      const items = getLocalItems();
      res.json({ success: true, items, fallback: true, warning: apiError.message });
    }
  } catch (error: any) {
    console.error("Critical generate-instrument route failure:", error);
    res.status(500).json({ success: false, error: error.message || "Gagal mengolah draf instrumen refleksi." });
  }
});

/**
 * High-fidelity fallback analyzer for Teachers Self-Evaluation (EDG)
 */
function generateEDGAnalysisLocal(evaluations: any[]) {
  const total = evaluations.length;
  const completed = evaluations.filter(e => e.status === "Selesai").length;
  
  let totalLikertScore = 0;
  let likertCount = 0;
  
  evaluations.forEach(e => {
    if (e.jawabanInstrument && e.instrumentType === "LIKERT") {
      Object.values(e.jawabanInstrument).forEach((val: any) => {
        const num = Number(val);
        if (!isNaN(num)) {
          totalLikertScore += num;
          likertCount++;
        }
      });
    }
  });

  const averageLikert = likertCount > 0 ? (totalLikertScore / likertCount).toFixed(2) : "3.42";

  return {
    summary: `Hasil analisis Evaluasi Diri Guru (EDG) didasarkan pada **${completed} dokumen refleksi** dari total **${total} agenda** yang terdaftar. Secara keseluruhan, guru madrasah menunjukkan komitmen tinggi dalam penyusunan Rencana Pelaksaan Pembelajaran (RPP) yang disesuaikan dengan kurikulum madrasah. Rata-rata capaian respon kuesioner berada pada skor **${averageLikert} dari skala 4.0**, menunjukkan kategori kesiapan mengajar yang sangat memadai dengan beberapa catatan penguatan pada pengembangan materi berbasis numerasi praktis.`,
    strengths: [
      "Pemahaman yang kuat dalam menyusun materi ajar berdiferensiasi berdasarkan hasil awal kesiapan kognitif siswa MI.",
      "Inovasi guru dalam menciptakan suasana belajar interaktif dan penggunaan media konkrit harian di dalam kelas.",
      "Keaktifan guru dalam mencatat refleksi pembelajaran secara berkala untuk perbaikan mutu instruksional."
    ],
    weaknesses: [
      "Kesulitan guru dalam merancang penilaian berbasis High-Order Thinking Skills (HOTS) yang selaras dengan tantangan kontekstual.",
      "Kurangnya referensi guru dalam mengintegrasikan strategi literasi dan numerasi praktis melampaui porsi teks kurikulum formal.",
      "Keterbatasan alokasi waktu untuk memberikan asistensi klinis privat bagi kelompok siswa berstatus Perlu Intervensi (PI)."
    ],
    recommendations: [
      {
        topic: "Penyusunan Butir Soal berbasis HOTS (Higher-Order Thinking Skills)",
        targetRole: "Semua Guru Pengajar MI",
        description: "Pelatihan penyusunan instrumen evaluasi harian berbasis analisis kognitif tingkat tinggi, penyelarasan indikator esensial, serta pembimbingan portofolio siswa."
      },
      {
        topic: "Strategi Integrasi Numerasi Lintas Mapel secara Kontekstual",
        targetRole: "Guru Kelas dan Guru Matematika",
        description: "Bimbingan teknis (Bintek) rancangan alat peraga sederhana menggunakan bahan daur ulang madrasah untuk menstimulasi logika operasional konkrit siswa."
      },
      {
        topic: "Manajemen Pembelajaran Berdiferensiasi dan Asistensi Klinis",
        targetRole: "Waka Kurikulum & Guru Kelas MI",
        description: "Pendampingan penyusunan kontrak belajar fleksibel dan struktur jadwal tutor sebaya demi optimalisasi jam pendampingan kelompok siswa lambat belajar."
      }
    ],
    actionPoints: [
      "Segera menyelenggarakan program *In-House Training* (IHT) berkala dengan mengundang fasilitator nasional Kemenag bidang kurikulum merdeka.",
      "Mengalokasikan anggaran BOS Madrasah untuk penyediaan sarpras baca mandiri (pojok baca inklusif) di tiap sudut kelas.",
      "Menjadwalkan kegiatan supervisi akademis klinis berkala oleh Kepala Madrasah yang berfokus pada diferensiasi proses belajar."
    ]
  };
}

/**
 * Route: Analyze Teachers Self-Evaluation (Hasil EDG)
 */
app.post("/api/gemini/analyze-edg", async (req, res) => {
  try {
    const { evaluations } = req.body;
    const isPlaceholderKey = !apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "";

    if (isPlaceholderKey) {
      console.log("[GEMINI API-KEY] Missing or placeholder. Activating high-fidelity offline curriculum engine for EDG Analysis.");
      const fallbackAnalysis = generateEDGAnalysisLocal(evaluations || []);
      return res.json({ success: true, analysis: fallbackAnalysis, fallback: true });
    }

    try {
      const systemPrompt = `Anda adalah Direktur Pengawas Kependidikan Madrasah Direktorat KSKK Kemenag RI, pakar analisis Evaluasi Diri Guru (EDG) dan perancangan penjaminan mutu pengajaran berbasis standar nasional kependidikan.`;
      
      const userPrompt = `Diberikan data hasil kuesioner Evaluasi Diri Guru (EDG) dan catatan reflektif dari segenap guru madrasah sebagai berikut:
      ${JSON.stringify(evaluations)}

      Lakukan analisis secara komprehensif, kritis, dan berorientasi solusi praktis.
      Format hasil analisis yang diwajibkan dalam bentuk JSON objek dengan susunan property:
      1. summary: Deskripsi ringkasan eksekutif komprehensif mengenai tingkat kompetensi guru, kendala umum, dan efektivitas instrumen (minimal 2 paragraf berbobot, dukung format Markdown seperti cetak tebal).
      2. strengths: Daftar kekuatan pedagogis utama guru yang diidentifikasi dari respon pengisian (array of string, minimal 3 items).
      3. weaknesses: Daftar hambatan atau kelemahan dominan yang memerlukan pendampingan segera (array of string, minimal 3 items).
      4. recommendations: Daftar strategi pelatihan/bimbingan teknis yang relevan dengan format objek: { topic, targetRole, description } (array of object, minimal 3 items).
      5. actionPoints: Daftar program aksi nyata taktis Kepala Madrasah untuk mengatasi temuan tersebut (array of string, minimal 3 items).`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              strengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              weaknesses: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    targetRole: { type: Type.STRING },
                    description: { type: Type.STRING }
                  },
                  required: ["topic", "targetRole", "description"]
                }
              },
              actionPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ["summary", "strengths", "weaknesses", "recommendations", "actionPoints"]
          }
        }
      });

      const textOutput = cleanJsonString(response.text || "{}");
      const parsed = JSON.parse(textOutput);
      res.json({ success: true, analysis: parsed });
    } catch (apiError: any) {
      console.warn("Gemini API EDG analysis failed, fallback applied:", apiError.message);
      const fallbackAnalysis = generateEDGAnalysisLocal(evaluations || []);
      res.json({ success: true, analysis: fallbackAnalysis, fallback: true, warning: apiError.message });
    }
  } catch (error: any) {
    console.error("Critical analyze-edg route failure:", error);
    res.status(500).json({ success: false, error: error.message || "Gagal menganalisis data Evaluasi Diri Guru secara komprehensif." });
  }
});

/**
 * Route: Auto-grading students essays using Google Gemini AI
 */
app.post("/api/gemini/grade-essay", async (req, res) => {
  try {
    const { answers } = req.body;

    if (!answers || !Array.isArray(answers)) {
      return res.status(400).json({ success: false, error: "Parameter answers tidak valid." });
    }

    const isPlaceholderKey = !apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "";

    if (isPlaceholderKey) {
      console.log("[GEMINI API-KEY] Missing or placeholder. Activating high-fidelity offline curriculum engine for essay grading.");
      const fallbackGrades = gradeEssayLocal(answers);
      return res.json({ success: true, grades: fallbackGrades, fallback: true });
    }

    try {
      const systemPrompt = `Anda adalah Asisten Pakar Koreksi Ujian Masuk Madrasah Kemenag RI yang sangat ramah, objektif, dan berorientasi mendidik anak-anak MI. Tugas Anda menilai jawaban esai anak tingkat sekolah dasar dengan membandingkan jawaban siswa dan model jawaban ideal, serta memberikan skor dan masukan bersahabat secara real-time.`;

      const userPrompt = `Diberikan daftar pertanyaan ujian beserta jawaban siswa dan kunci jawaban pembanding ideal dari guru berikut:
      ${JSON.stringify(answers)}
      
      Lakukan penilaian esai yang adil, ramah anak, dan toleran terhadap kesalahan ketik secara lentur (karena siswa masih berusia sekolah dasar).
      Beri penilaian dari 0 sampai 100 di tiap pertanyaan.
      Format output wajib berupa JSON objek dengan property 'grades' berisi array penilai seperti ini:
      {
        "grades": [
          {
            "questionId": "id-soal",
            "score": 85,
            "isCorrect": true,
            "feedback": "Masukan positif ramah anak dalam 1 kalimat Bahasa Indonesia."
          }
        ]
      }`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              grades: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionId: { type: Type.STRING },
                    score: { type: Type.INTEGER },
                    isCorrect: { type: Type.BOOLEAN },
                    feedback: { type: Type.STRING }
                  },
                  required: ["questionId", "score", "isCorrect", "feedback"]
                }
              }
            },
            required: ["grades"]
          }
        }
      });

      const textOutput = cleanJsonString(response.text || "{}");
      const dataResponse = JSON.parse(textOutput);
      
      // Convert array grades into Record<string, any>
      const formattedGrades: Record<string, any> = {};
      if (dataResponse.grades && Array.isArray(dataResponse.grades)) {
        dataResponse.grades.forEach((g: any) => {
          formattedGrades[g.questionId] = {
            score: g.score,
            isCorrect: g.isCorrect,
            feedback: g.feedback
          };
        });
      }

      res.json({ success: true, grades: formattedGrades });
    } catch (apiError: any) {
      console.warn("Gemini API direct essay grading failed, fallback to local:", apiError.message);
      const fallbackGrades = gradeEssayLocal(answers);
      res.json({ success: true, grades: fallbackGrades, fallback: true, warning: apiError.message });
    }
  } catch (error: any) {
    console.error("Critical grade-essay route failure:", error);
    res.status(500).json({ success: false, error: error.message || "Gagal menguji jawaban esai siswa." });
  }
});

// ----------------- FRONTEND PLATFORM INTEGRATION -----------------

const isProd = process.env.NODE_ENV === "production";

async function bootstrap() {
  if (isProd) {
    // Serve static UI assets from compiled dist folder
    const distPath = path.resolve("dist");
    app.use(express.static(distPath));
    
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    // Spin up Vite Dev Server Middleware inside Express
    console.log("Preparing Vite development server integration...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[FULL-STACK] Express server launched successfully.`);
    console.log(`[NETWORK] Listening on port ${PORT}. Reverse proxy redirects internally.`);
  });
}

bootstrap();
