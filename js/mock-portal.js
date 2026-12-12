document.addEventListener("DOMContentLoaded", async () => {
  // 0. GMAIL OTP VERIFICATION GUARD
  const verifiedUser = JSON.parse(localStorage.getItem("studybuddy_verified_user") || "null");
  if (!verifiedUser || !verifiedUser.verified || !verifiedUser.email) {
    window.location.href = "login.html";
    return;
  }

  const API_BASE =
  window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost"
    ? "http://localhost:3000"
    : window.location.origin;

  const escapeHTML = (str) =>
    String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

  // 1. Check Backend AI Status
  const statusBadge = document.getElementById("aiStatusBadge");
  const statusText = document.getElementById("aiStatusText");
  try {
    const hRes = await fetch(`${API_BASE}/api/health`);
    const hData = await hRes.json();
    statusText.textContent = hData.aiReady
      ? `Verified: ${verifiedUser.name} • AI Ready`
      : "Add API Key in .env";
    if (hData.aiReady) statusBadge.classList.add("connected");
  } catch {
    statusText.textContent = "AI Backend Offline";
  }

  // 2. STRICT EXAM-TO-TOPIC MAPPING
  const EXAM_TOPICS_MAP = {
    "BDS (Bachelor of Dental Surgery - RUHS / DCI / NEET MDS)": [
      "General Human Anatomy (Head & Neck)",
      "General Human Physiology & Biochemistry",
      "Dental Anatomy, Embryology & Oral Histology",
      "General Pathology & Microbiology",
      "General & Dental Pharmacology and Therapeutics",
      "Dental Materials",
      "Pre-Clinical Conservative Dentistry",
      "Pre-Clinical Prosthodontics & Crown and Bridge",
      "Oral Pathology & Oral Microbiology",
      "Prosthodontics & Crown and Bridge",
      "Conservative Dentistry & Endodontics",
      "Orthodontics & Dentofacial Orthopedics",
      "Oral & Maxillofacial Surgery",
      "Periodontology & Pedodontics",
      "BDS Full Syllabus 10-Year PYQs (RUHS / DCI / NEET MDS)",
    ],
    "RUHS (B.Sc Nursing / Paramedical / Pharmacy)": [
      "Biology (Cell, Genetics, Human Physiology & Ecology)",
      "Physics (Optics, Electrostatics, Current & Magnetism)",
      "Chemistry (Organic, Inorganic & Biomolecules)",
      "Human Anatomy & Physiology (B.Sc Nursing)",
      "Nursing Foundation, Community Health & First Aid",
      "RUHS Full Syllabus Paper (Physics + Chemistry + Biology)",
    ],
    "Police SI & State Constable": [
      "General Hindi (सामान्य हिन्दी व्याकरण)",
      "Indian Constitution & Polity (भारतीय संविधान)",
      "Basic Law (IPC, CrPC & मूल विधि)",
      "Reasoning & Mental Ability (तर्कशक्ति)",
      "Rajasthan / State GK & Current Affairs",
    ],
    "Engineering (B.Tech / GATE)": [
      "Data Structures & Algorithms (DSA)",
      "Operating Systems & DBMS",
      "Computer Networks",
      "Digital Electronics & Signals",
      "Engineering Mathematics",
    ],
    "SSC & Railways (CBT)": [
      "Quantitative Aptitude (Maths)",
      "General Intelligence & Reasoning",
      "General Awareness & Static GK",
      "English Comprehension & Grammar",
    ],
    "Banking (IBPS / SBI)": [
      "Banking & Financial Awareness",
      "Data Interpretation & Quantitative Aptitude",
      "Puzzles & Seating Arrangement",
      "English Language & Cloze Test",
    ],
    "UPSC / State PSC": [
      "Indian Polity & Governance",
      "Modern Indian History & Culture",
      "Indian & World Geography",
      "Indian Economy & Budget",
      "Environment, Ecology & Science Tech",
    ],
  };

  function setupDependentTopics(categorySelectId, topicSelectId, labelId, chipsContainerId) {
    const catSelect = document.getElementById(categorySelectId);
    const topicSelect = document.getElementById(topicSelectId);
    const labelEl = document.getElementById(labelId);
    const chipsBox = document.getElementById(chipsContainerId);

    function refreshTopics() {
      const selectedExam = catSelect.value;
      const topics = EXAM_TOPICS_MAP[selectedExam] || [];

      labelEl.textContent = `Available Topics for ${selectedExam}:`;

      topicSelect.innerHTML = topics
        .map((t) => `<option value="${escapeHTML(t)}">${escapeHTML(t)}</option>`)
        .join("");

      chipsBox.innerHTML = topics
        .map((t) => `<button type="button" class="preset-chip">${escapeHTML(t)}</button>`)
        .join("");

      chipsBox.querySelectorAll(".preset-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          topicSelect.value = chip.textContent;
        });
      });
    }

    catSelect.addEventListener("change", refreshTopics);
    refreshTopics();
  }

  setupDependentTopics("testCategory", "testSubject", "testFilteredLabel", "testFilteredChips");
  setupDependentTopics("readCategory", "readTopic", "readFilteredLabel", "readFilteredChips");

  // 3. Portal Tab Switcher
  const tabBtns = document.querySelectorAll(".portal-tab-btn");
  const panels = document.querySelectorAll(".portal-panel");
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => b.classList.remove("active"));
      panels.forEach((p) => (p.style.display = "none"));
      btn.classList.add("active");
      const targetPanel = document.getElementById(btn.dataset.panel);
      if (targetPanel) targetPanel.style.display = "block";
    });
  });

  // 4. VIEW-ONLY READING MATERIAL & 10-YR PYQs READER
  const protectedReaderBox = document.getElementById("protectedReaderBox");
  const readerContent = document.getElementById("readerContent");
  const readerMetaBadge = document.getElementById("readerMetaBadge");

  ["contextmenu", "copy", "cut", "selectstart", "dragstart"].forEach((evt) => {
    protectedReaderBox.addEventListener(evt, (e) => e.preventDefault());
  });

  document.addEventListener("keydown", (e) => {
    if (protectedReaderBox.style.display === "block" && (e.ctrlKey || e.metaKey)) {
      const key = e.key.toLowerCase();
      if (key === "s" || key === "p" || key === "c" || key === "u") {
        e.preventDefault();
      }
    }
  });

  document.getElementById("readingMaterialForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const category = document.getElementById("readCategory").value;
    const topic = document.getElementById("readTopic").value;
    const materialType = document.getElementById("readType").value;
    const language = document.getElementById("readLanguage").value;

    const btn = document.getElementById("loadMaterialBtn");
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Loading View-Only Content...`;

    try {
      const res = await fetch(`${API_BASE}/api/study-material`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, topic, materialType, language }),
      });
      const data = await res.json();

      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-eye"></i> Open View-Only Material`;

      if (!res.ok || !data.content) {
        alert(data.error || "Could not load material. Try again.");
        return;
      }

      readerMetaBadge.textContent = `${category} • ${materialType} (${language})`;
      readerContent.textContent = data.content;
      protectedReaderBox.style.display = "block";
      protectedReaderBox.scrollIntoView({ behavior: "smooth" });
    } catch {
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-eye"></i> Open View-Only Material`;
      alert("Backend offline! Start backend server with 'npm start'.");
    }
  });

  // 5. STUDENT LEVEL & DAILY STREAK SYSTEM
  const STATS_KEY = "studybuddy_exam_stats";
  function getTodayStr() { return new Date().toISOString().split("T")[0]; }
  function getYesterdayStr() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().split("T")[0];
  }

  function loadStats() {
    const defaultStats = { xp: 0, streak: 0, lastTestDate: null, testsCompleted: 0, totalCorrect: 0, totalQuestions: 0 };
    const stats = { ...defaultStats, ...(JSON.parse(localStorage.getItem(STATS_KEY)) || {}) };
    if (stats.lastTestDate && stats.lastTestDate !== getTodayStr() && stats.lastTestDate !== getYesterdayStr()) {
      stats.streak = 0;
    }
    return stats;
  }

  function getLevelTitle(level) {
    if (level <= 2) return "Beginner";
    if (level <= 4) return "Scholar";
    if (level <= 7) return "Contender";
    if (level <= 10) return "Topper";
    return "Grandmaster";
  }

  function renderStudentStats() {
    const stats = loadStats();
    const level = Math.floor(stats.xp / 100) + 1;
    const currentLevelXP = stats.xp % 100;
    const avgAcc = stats.totalQuestions > 0 ? Math.round((stats.totalCorrect / stats.totalQuestions) * 100) : 0;

    document.getElementById("studentLevelText").textContent = `Level ${level} • ${getLevelTitle(level)}`;
    document.getElementById("xpProgressBar").style.width = `${currentLevelXP}%`;
    document.getElementById("xpDetailText").textContent = `${currentLevelXP} / 100 XP (Total: ${stats.xp} XP)`;
    document.getElementById("streakCountText").textContent = `${stats.streak} Day${stats.streak === 1 ? "" : "s"} 🔥`;
    document.getElementById("streakSubText").textContent =
      stats.lastTestDate === getTodayStr() ? "Today's streak secured!" : "Complete 1 test today to boost streak!";
    document.getElementById("totalTestsText").textContent = `${stats.testsCompleted} Test${stats.testsCompleted === 1 ? "" : "s"}`;
    document.getElementById("avgAccuracyText").textContent = `Avg Accuracy: ${avgAcc}%`;
  }

  function recordTestResult(correct, total) {
    const stats = loadStats();
    const today = getTodayStr();
    const yesterday = getYesterdayStr();
    if (stats.lastTestDate === yesterday) stats.streak += 1;
    else if (stats.lastTestDate !== today) stats.streak = 1;
    stats.lastTestDate = today;

    const earnedXP = correct * 10 + 20;
    stats.xp += earnedXP;
    stats.testsCompleted += 1;
    stats.totalCorrect += correct;
    stats.totalQuestions += total;

    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    renderStudentStats();
    return earnedXP;
  }

  renderStudentStats();

  // 6. EXAM ENGINE + ONLY-TEST SCREEN + 3-WARNING PROCTORING
  const portalSetupView = document.getElementById("portalSetupView");
  const mockTestForm = document.getElementById("mockTestForm");
  const examOverlay = document.getElementById("examFullscreenOverlay");
  const mcqContainer = document.getElementById("mcqContainer");
  const scoreSummaryArea = document.getElementById("scoreSummaryArea");
  const submitTestBtn = document.getElementById("submitTestBtn");
  const topSubmitBtn = document.getElementById("topSubmitBtn");
  const closeAfterSubmitBtn = document.getElementById("closeAfterSubmitBtn");
  const testTimerEl = document.getElementById("testTimer");
  const warningCounterBadge = document.getElementById("warningCounterBadge");
  const warningModalBackdrop = document.getElementById("warningModalBackdrop");
  const warningModalTitle = document.getElementById("warningModalTitle");
  const warningModalMsg = document.getElementById("warningModalMsg");
  const resumeFullscreenBtn = document.getElementById("resumeFullscreenBtn");

  let currentQuestions = [];
  let timerInterval = null;
  let examActive = false;
  let testSubmitted = false;
  let warningCount = 0;
  let lastViolationTime = 0;

  function updateWarningBadge() {
    warningCounterBadge.innerHTML = `Warnings: <strong>${warningCount} / 3</strong>`;
  }

  function requestFull() {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }

  function triggerProctorViolation(reasonText) {
    if (!examActive || testSubmitted) return;
    const now = Date.now();
    if (now - lastViolationTime < 1000) return;
    lastViolationTime = now;

    warningCount += 1;
    updateWarningBadge();

    if (warningCount >= 3) {
      warningModalBackdrop.style.display = "none";
      evaluateMockTest(true);
      return;
    }

    warningModalTitle.textContent = `⚠️ WARNING ${warningCount} OF 3`;
    warningModalMsg.textContent = `${reasonText} If you reach 3 warnings, your test will be automatically submitted!`;
    warningModalBackdrop.style.display = "flex";
  }

  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && examActive && !testSubmitted) {
      triggerProctorViolation("You exited full screen mode (Esc pressed).");
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && examActive && !testSubmitted) {
      triggerProctorViolation("Tab switching or minimizing the exam window is not allowed.");
    }
  });

  resumeFullscreenBtn.addEventListener("click", () => {
    warningModalBackdrop.style.display = "none";
    requestFull();
  });

  function startCountdown(seconds) {
    clearInterval(timerInterval);
    let remaining = seconds;
    const updateDisplay = () => {
      const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
      const secs = String(remaining % 60).padStart(2, "0");
      testTimerEl.textContent = `${mins}:${secs}`;
    };
    updateDisplay();
    timerInterval = setInterval(() => {
      remaining--;
      updateDisplay();
      if (remaining <= 0) {
        clearInterval(timerInterval);
        if (!testSubmitted) evaluateMockTest(false);
      }
    }, 1000);
  }

  function renderQuestions() {
    scoreSummaryArea.innerHTML = "";
    submitTestBtn.style.display = "inline-flex";
    topSubmitBtn.style.display = "inline-flex";
    closeAfterSubmitBtn.style.display = "none";
    examOverlay.scrollTop = 0;

    mcqContainer.innerHTML = currentQuestions
      .map(
        (q, qIdx) => `
      <div class="mcq-card" id="mcq-card-${qIdx}">
        <div class="mcq-question">
          Q${qIdx + 1}. ${escapeHTML(q.question)}
          ${q.tag ? `<span class="pyq-tag">${escapeHTML(q.tag)}</span>` : ""}
        </div>
        <div class="mcq-options">
          ${q.options
            .map(
              (opt, oIdx) => `
            <label class="mcq-option" id="opt-${qIdx}-${oIdx}">
              <input type="radio" name="q_${qIdx}" value="${oIdx}" />
              <span>${escapeHTML(opt)}</span>
            </label>`
            )
            .join("")}
        </div>
        <div class="mcq-explanation" id="exp-${qIdx}" style="display: none;">
          <strong>Explanation:</strong> ${escapeHTML(q.explanation)}
        </div>
      </div>`
      )
      .join("");
  }

  function evaluateMockTest(autoSubmittedByCheat = false) {
    if (testSubmitted) return;
    testSubmitted = true;
    examActive = false;
    clearInterval(timerInterval);
    warningModalBackdrop.style.display = "none";

    submitTestBtn.style.display = "none";
    topSubmitBtn.style.display = "none";
    closeAfterSubmitBtn.style.display = "inline-flex";

    let correct = 0;
    let attempted = 0;

    currentQuestions.forEach((q, qIdx) => {
      const selected = document.querySelector(`input[name="q_${qIdx}"]:checked`);
      const userAns = selected ? Number(selected.value) : -1;
      if (userAns !== -1) attempted++;
      if (userAns === q.answerIndex) correct++;

      q.options.forEach((_, oIdx) => {
        const label = document.getElementById(`opt-${qIdx}-${oIdx}`);
        const radio = label.querySelector("input");
        radio.disabled = true;
        if (oIdx === q.answerIndex) label.classList.add("correct");
        else if (oIdx === userAns && userAns !== q.answerIndex) label.classList.add("wrong");
      });

      document.getElementById(`exp-${qIdx}`).style.display = "block";
    });

    const earnedXP = recordTestResult(correct, currentQuestions.length);
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

    scoreSummaryArea.innerHTML = `
      <div class="score-banner" style="${autoSubmittedByCheat ? "background: linear-gradient(135deg, #dc2626, #991b1b);" : ""}">
        <div>
          <h3 style="margin-bottom: 4px;">
            ${autoSubmittedByCheat ? "🚨 Auto-Submitted (3/3 Warnings Reached)!" : "🎉 Exam Completed!"} 
            Score: ${correct} / ${currentQuestions.length} (+${earnedXP} XP)
          </h3>
          <p style="font-size: 0.9rem; opacity: 0.95;">
            Attempted: ${attempted} | Correct: ${correct} | Wrong: ${attempted - correct} | Accuracy: ${accuracy}%
          </p>
        </div>
        <div style="font-size: 1.5rem; font-weight: 800;">${Math.round((correct / currentQuestions.length) * 100)}%</div>
      </div>`;
    examOverlay.scrollTo({ top: 0, behavior: "smooth" });
  }

  mockTestForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const category = document.getElementById("testCategory").value;
    const subject = document.getElementById("testSubject").value;
    const testMode = document.getElementById("testMode").value;
    const language = document.getElementById("testLanguage").value;
    const difficulty = document.getElementById("testDifficulty").value;
    const count = Number(document.getElementById("testCount").value);

    const btn = document.getElementById("startTestBtn");
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Generating ${count} Questions (${language})...`;

    try {
      const response = await fetch(`${API_BASE}/api/mock-test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, subject, difficulty, count, language, testMode }),
      });
      const res = await response.json();

      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-shield-halved"></i> Launch Proctored Fullscreen Exam`;

      if (!response.ok || !res.questions || !res.questions.length) {
        alert(res.error || "Could not generate questions. Please try again.");
        return;
      }

      currentQuestions = res.questions;
      testSubmitted = false;
      examActive = true;
      warningCount = 0;
      updateWarningBadge();

      document.getElementById("activeTestTitle").textContent = `${subject} — ${testMode} (${language})`;
      document.getElementById("activeTestMeta").textContent = `${category} • ${difficulty} • ${currentQuestions.length} Questions`;

      portalSetupView.style.display = "none";
      examOverlay.style.display = "flex";
      requestFull();
      renderQuestions();

      const durationMinutes = count === 50 ? 45 : count === 100 ? 90 : count === 150 ? 120 : count;
      startCountdown(durationMinutes * 60);
    } catch {
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-shield-halved"></i> Launch Proctored Fullscreen Exam`;
      alert("Backend offline! Start backend server with 'npm start'.");
    }
  });

  submitTestBtn.addEventListener("click", () => {
    if (confirm("Submit your exam now?")) evaluateMockTest(false);
  });

  topSubmitBtn.addEventListener("click", () => {
    if (confirm("Submit your exam now?")) evaluateMockTest(false);
  });

  closeAfterSubmitBtn.addEventListener("click", () => {
    examOverlay.style.display = "none";
    portalSetupView.style.display = "block";
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  });
});
