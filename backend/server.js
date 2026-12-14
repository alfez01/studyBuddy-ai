import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const MODELS = ["gemini-2.5-flash", "gemini-3.5-flash-lite"];

app.use(cors());
app.use(express.json({ limit: "2mb" }));

// Root URL khulte hi Student Login page dikhane ke liye (Landing page /index.html par available rahega)
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "login.html"));
});

// Serve Frontend HTML/CSS/JS files when deployed live
app.use(express.static(path.join(__dirname, "..")));

// --- OTP SETUP (GOOGLE APPS SCRIPT HTTPS ENDPOINT) ---
const otpStore = new Map();

app.post("/api/send-otp", async (req, res) => {
  try {
    const { email, name } = req.body || {};
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Please enter a valid Gmail address." });
    }
    if (!process.env.GMAIL_SCRIPT_URL) {
      return res.status(500).json({ error: "GMAIL_SCRIPT_URL is not configured on server." });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    otpStore.set(email.toLowerCase(), {
      otp,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    const response = await fetch(process.env.GMAIL_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: email,
        subject: `${otp} is your StudyBuddy AI Login Verification OTP`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #2563eb; margin-bottom: 8px;">StudyBuddy AI — Email Verification</h2>
            <p style="color: #334155;">Hi <strong>${name || "Student"}</strong>,</p>
            <p style="color: #334155;">Use this 6-digit OTP to verify your email and unlock your Personal Exam Arena:</p>
            <div style="font-size: 28px; font-weight: 800; letter-spacing: 6px; background: #eff6ff; color: #1d4ed8; padding: 14px; text-align: center; border-radius: 10px; margin: 18px 0;">
              ${otp}
            </div>
            <p style="font-size: 13px; color: #64748b;">Valid for 5 minutes. Do not share with anyone.</p>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      return res.status(500).json({ error: "Failed to send OTP via Gmail Script." });
    }

    const result = await response.json().catch(() => ({}));
    if (result && result.success === false) {
      console.error("Apps Script Mail Error:", result.error);
      return res.status(500).json({ error: result.error || "Failed to send OTP via Gmail Script." });
    }

    return res.json({ success: true, message: "OTP sent to your Gmail!" });
  } catch (err) {
    console.error("OTP Mail Error:", err.message);
    return res.status(500).json({ error: "Failed to send OTP email." });
  }
});

app.post("/api/verify-otp", (req, res) => {
  const { email, otp } = req.body || {};
  if (!email || !otp) return res.status(400).json({ error: "Email and OTP are required." });

  const normalizedEmail = email.toLowerCase().trim();
  const record = otpStore.get(normalizedEmail);
  if (!record) return res.status(400).json({ error: "No OTP requested for this email. Click Send OTP first." });
  if (Date.now() > record.expiresAt) {
    otpStore.delete(normalizedEmail);
    return res.status(400).json({ error: "OTP expired! Please request a new OTP." });
  }
  if (record.otp !== String(otp).trim()) {
    return res.status(400).json({ error: "Invalid OTP! Check your Gmail and try again." });
  }

  otpStore.delete(normalizedEmail);
  return res.json({ success: true, email: normalizedEmail, message: "Email verified successfully!" });
});

async function callGeminiWithFallback(apiKey, payload) {
  let lastError = "Gemini API request failed";
  for (const model of MODELS) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await response.json();
    if (response.ok) return data;
    lastError = data?.error?.message || lastError;
  }
  throw new Error(lastError);
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true, aiReady: Boolean(process.env.GEMINI_API_KEY) });
});

async function handleGeminiRequest(req, res) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY missing in server environment" });

    const { prompt, feature, systemInstruction } = req.body || {};
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    const featurePrompts = {
      "smart-notes": "You are StudyBuddy AI, an academic assistant. Summarize the student's lecture notes into clear, concise revision bullet points.",
      "assignment-helper": "You are StudyBuddy AI, an academic mentor. Break down the assignment question into a clear step-by-step outline, key points, and structured explanation.",
      chatbot: "You are StudyBuddy AI, a friendly and helpful college study assistant. Answer academic doubts clearly and concisely.",
    };

    const finalSystemInstruction = systemInstruction || featurePrompts[feature] || featurePrompts.chatbot;

    const data = await callGeminiWithFallback(apiKey, {
      systemInstruction: { parts: [{ text: finalSystemInstruction }] },
      contents: [{ role: "user", parts: [{ text: prompt.trim() }] }],
    });

    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || "").join("").trim() || "";
    return res.json({ reply: text, text });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
}

function hasDevanagari(questions) {
  if (!Array.isArray(questions) || questions.length === 0) return false;
  return /[\u0900-\u097F]/.test(questions[0]?.question || "");
}

async function forceTranslateToHindi(apiKey, questions) {
  const data = await callGeminiWithFallback(apiKey, {
    systemInstruction: {
      parts: [
        {
          text: "You are an expert Hindi exam translator. Translate every 'question', 'tag', 'options' (all 4 items), and 'explanation' in the provided JSON array into pure Hindi (Devanagari script - हिन्दी देवनागरी). Keep 'answerIndex' exact same integer. Return ONLY valid JSON.",
        },
      ],
    },
    contents: [{ role: "user", parts: [{ text: JSON.stringify(questions) }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
  });

  const raw = data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || "").join("").trim() || "[]";
  const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  const translated = JSON.parse(cleaned);
  return Array.isArray(translated) && translated.length ? translated : questions;
}

async function fetchQuestionBatch({ apiKey, category, subject, difficulty, batchSize, batchNum, isHindi, isPYQ }) {
  const prompt = isHindi
    ? `आप एक भारतीय प्रतियोगी एवं मेडिकल/डेंटल/नर्सिंग परीक्षा के प्रश्न-पत्र निर्माता हैं।
विषय "${subject.trim()}" (${category || "प्रतियोगी परीक्षा"}) पर ${batchSize} बहुविकल्पीय प्रश्न (MCQs) बनाएं।
स्तर: ${difficulty} | प्रकार: ${isPYQ ? "पिछले 10 वर्षों के प्रश्न (2016–2026 PYQs)" : "मॉक टेस्ट"} | बैच: #${batchNum}
केवल शुद्ध हिन्दी (देवनागरी लिपि) में लिखें। केवल वैध JSON array लौटाएं keys: "question", "tag", "options" (4 strings), "answerIndex" (0-3), "explanation".`
    : `Generate Batch #${batchNum} with ${batchSize} unique MCQ questions on "${subject.trim()}" for ${category || "Competitive Exam"}.
Difficulty: ${difficulty}. Mode: ${isPYQ ? "Last 10 Years Previous Year Questions (2016-2026) asked in actual exams including BDS/DCI/RUHS, GATE, SSC, Police SI, IBPS, UPSC" : "Fresh Exam-Level Mock Test"}.
Write everything in clear English.
Return ONLY a valid JSON array with keys: "question", "tag", "options" (4 strings), "answerIndex" (0-3), "explanation".`;

  const data = await callGeminiWithFallback(apiKey, {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
  });

  const rawText = data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || "").join("").trim() || "[]";
  const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  let parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) parsed = [];

  if (isHindi && parsed.length > 0 && !hasDevanagari(parsed)) {
    parsed = await forceTranslateToHindi(apiKey, parsed);
  }
  return parsed;
}

app.post("/api/mock-test", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY missing in server environment" });

    const { category, subject, difficulty = "Medium", count = 10, language = "English", testMode = "Mock Test" } = req.body || {};
    if (!subject || !subject.trim()) return res.status(400).json({ error: "Subject or topic is required" });

    const totalQuestions = Math.min(Math.max(Number(count) || 10, 5), 150);
    const isHindi = String(language).trim().toLowerCase().includes("hindi");
    const isPYQ = testMode === "10-Year PYQs";

    const chunkSize = 25;
    const batches = [];
    let remaining = totalQuestions;
    let batchNum = 1;

    while (remaining > 0) {
      const currentBatch = Math.min(remaining, chunkSize);
      batches.push(fetchQuestionBatch({ apiKey, category, subject, difficulty, batchSize: currentBatch, batchNum, isHindi, isPYQ }));
      remaining -= currentBatch;
      batchNum++;
    }

    const results = await Promise.all(batches);
    return res.json({ questions: results.flat().slice(0, totalQuestions) });
  } catch (err) {
    console.error("Mock test error:", err);
    return res.status(500).json({ error: err.message || "Could not generate mock test questions." });
  }
});

app.post("/api/study-material", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY missing in server environment" });

    const { category, topic, materialType = "Revision Notes", language = "English" } = req.body || {};
    if (!topic || !topic.trim()) return res.status(400).json({ error: "Topic is required" });

    const isHindi = String(language).trim().toLowerCase().includes("hindi");
    const isPYQBook = materialType === "10-Year PYQs";

    const prompt = isPYQBook
      ? isHindi
        ? `परीक्षा "${category}" के विषय "${topic.trim()}" के लिए पिछले 10 वर्षों (2016–2026) के 20 सबसे महत्वपूर्ण प्रश्न (PYQs) सही उत्तर और संक्षिप्त व्याख्या के साथ लिखें। केवल शुद्ध हिन्दी (देवनागरी लिपि) में लिखें।`
        : `Provide 20 most important Last 10 Years Previous Year Questions (2016–2026) with Exam Year tag, Correct Answer, and Short Explanation for Exam: "${category}", Topic: "${topic.trim()}". Write in clear English.`
      : isHindi
      ? `परीक्षा "${category}" के विषय "${topic.trim()}" पर परीक्षा-उपयोगी शॉर्ट रिवीजन नोट्स, महत्वपूर्ण सूत्र/तथ्य (Key Facts), और संभावित प्रश्न बिंदु लिखें। केवल शुद्ध हिन्दी (देवनागरी लिपि) में लिखें।`
      : `Create comprehensive, exam-focused Reading & Revision Notes for Exam: "${category}", Topic: "${topic.trim()}". Include Key Concepts, Important Formulas/Articles/Facts, and Quick Revision Points in clear English.`;

    const data = await callGeminiWithFallback(apiKey, {
      systemInstruction: {
        parts: [
          {
            text: isHindi
              ? "आप एक वरिष्ठ भारतीय परीक्षा शिक्षक हैं। संपूर्ण अध्ययन सामग्री केवल शुद्ध हिन्दी (देवनागरी लिपि) में स्पष्ट बिंदुओं के साथ लिखें।"
              : "You are a senior Indian exam educator. Write clean, structured, easy-to-read study notes and solved PYQs.",
          },
        ],
      },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3 },
    });

    const content = data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || "").join("").trim() || "";
    return res.json({ content });
  } catch (err) {
    console.error("Study material error:", err);
    return res.status(500).json({ error: err.message || "Failed to load study material." });
  }
});

app.post("/api/ai", handleGeminiRequest);
app.post("/api/gemini", handleGeminiRequest);

app.listen(PORT, () => {
  console.log(`StudyBuddy AI Full-Stack Server running on port ${PORT}`);
});
