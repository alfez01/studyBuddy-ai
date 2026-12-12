document.addEventListener("DOMContentLoaded", async () => {
  const escapeHTML = (str) =>
    String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

  // 1. Check Backend AI Status
  const statusBadge = document.getElementById("aiStatusBadge");
  const statusText = document.getElementById("aiStatusText");
  const status = await AIService.checkStatus();
  statusText.textContent = status.message;
  if (status.connected) statusBadge.classList.add("connected");

  // 2. Sidebar Tab Switching
  const navLinks = document.querySelectorAll(".sidebar-link");
  const sections = document.querySelectorAll(".tool-section");
  const pageTitle = document.getElementById("pageTitle");

  navLinks.forEach((btn) => {
    btn.addEventListener("click", () => {
      navLinks.forEach((b) => b.classList.remove("active"));
      sections.forEach((s) => s.classList.remove("active"));
      btn.classList.add("active");
      const target = document.getElementById(btn.dataset.target);
      if (target) target.classList.add("active");
      pageTitle.textContent = btn.textContent.trim();
    });
  });

  // 3. TASK MANAGER
  const TASKS_KEY = "studybuddy_tasks";
  let tasks = JSON.parse(localStorage.getItem(TASKS_KEY)) || [];
  let currentFilter = "all";

  const taskForm = document.getElementById("taskForm");
  const taskList = document.getElementById("taskList");
  const taskCount = document.getElementById("taskCount");

  function renderTasks() {
    const filtered = tasks.filter((t) =>
      currentFilter === "all" ? true : currentFilter === "completed" ? t.completed : !t.completed
    );
    taskCount.textContent = tasks.length;

    if (filtered.length === 0) {
      taskList.innerHTML = `<div class="empty-state"><p>No tasks found here. Add your assignment above!</p></div>`;
      return;
    }

    taskList.innerHTML = filtered
      .map(
        (t) => `
      <div class="task-item ${t.completed ? "completed" : ""}">
        <div class="task-left">
          <input type="checkbox" ${t.completed ? "checked" : ""} onchange="toggleTask('${t.id}')" />
          <div>
            <div class="task-title" style="font-weight: 600;">${escapeHTML(t.title)}</div>
            <div style="font-size: 0.82rem; color: var(--text-muted);">${escapeHTML(t.subject || "General")} • Due: ${t.deadline}</div>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
          <span class="priority-badge priority-${t.priority}">${t.priority}</span>
          <button class="icon-btn delete" onclick="deleteTask('${t.id}')"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>`
      )
      .join("");
  }

  taskForm.addEventListener("submit", (e) => {
    e.preventDefault();
    tasks.unshift({
      id: Date.now().toString(),
      title: document.getElementById("taskTitle").value.trim(),
      subject: document.getElementById("taskSubject").value.trim(),
      deadline: document.getElementById("taskDeadline").value,
      priority: document.getElementById("taskPriority").value,
      completed: false
    });
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    taskForm.reset();
    renderTasks();
  });

  window.toggleTask = (id) => {
    tasks = tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t));
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    renderTasks();
  };

  window.deleteTask = (id) => {
    tasks = tasks.filter((t) => t.id !== id);
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    renderTasks();
  };

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentFilter = btn.dataset.filter;
      renderTasks();
    });
  });
  renderTasks();

  // 4. STUDY PLANNER
  const PLANS_KEY = "studybuddy_plans";
  let plans = JSON.parse(localStorage.getItem(PLANS_KEY)) || [];
  const plannerForm = document.getElementById("plannerForm");
  const plannerGrid = document.getElementById("plannerGrid");
  const planCount = document.getElementById("planCount");

  function renderPlans() {
    planCount.textContent = plans.length;
    if (plans.length === 0) {
      plannerGrid.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;"><p>No study slots yet. Create your schedule above!</p></div>`;
      return;
    }
    plannerGrid.innerHTML = plans
      .map(
        (p) => `
      <div class="plan-card">
        <div>
          <div class="plan-card-top">
            <span class="day-badge">${escapeHTML(p.day)}</span>
            <button class="icon-btn delete" onclick="deletePlan('${p.id}')"><i class="fa-solid fa-trash"></i></button>
          </div>
          <h4 style="margin-top:10px;">${escapeHTML(p.subject)}</h4>
          <p style="font-size:0.85rem; color:var(--text-muted); margin-top:4px;"><i class="fa-regular fa-clock"></i> ${escapeHTML(p.time)}</p>
        </div>
      </div>`
      )
      .join("");
  }

  plannerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    plans.push({
      id: Date.now().toString(),
      day: document.getElementById("planDay").value,
      time: document.getElementById("planTime").value.trim(),
      subject: document.getElementById("planSubject").value.trim()
    });
    localStorage.setItem(PLANS_KEY, JSON.stringify(plans));
    plannerForm.reset();
    renderPlans();
  });

  window.deletePlan = (id) => {
    plans = plans.filter((p) => p.id !== id);
    localStorage.setItem(PLANS_KEY, JSON.stringify(plans));
    renderPlans();
  };
  renderPlans();

  // 5. SMART NOTES & SUMMARIZER
  const NOTES_KEY = "studybuddy_notes";
  let savedNotes = JSON.parse(localStorage.getItem(NOTES_KEY)) || [];
  const notesForm = document.getElementById("notesForm");
  const notesList = document.getElementById("notesList");
  const notesCount = document.getElementById("notesCount");

  function renderNotes() {
    notesCount.textContent = savedNotes.length;
    if (savedNotes.length === 0) {
      notesList.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;"><p>No saved notes yet. Paste your lecture notes above!</p></div>`;
      return;
    }
    notesList.innerHTML = savedNotes
      .map(
        (n) => `
      <div class="plan-card" style="border-left-color: var(--primary-blue);">
        <div>
          <div class="plan-card-top">
            <span class="day-badge" style="background:#dbeafe; color:var(--primary-blue);">${escapeHTML(n.subject || "General")}</span>
            <button class="icon-btn delete" onclick="deleteNote('${n.id}')"><i class="fa-solid fa-trash"></i></button>
          </div>
          <h4 style="margin-top:10px;">${escapeHTML(n.title)}</h4>
          <p class="note-preview" style="margin-top:6px;">${escapeHTML(n.content)}</p>
        </div>
        <div style="font-size:0.78rem; color:var(--text-muted); margin-top:8px;">Saved on ${n.date}</div>
      </div>`
      )
      .join("");
  }

  notesForm.addEventListener("submit", (e) => {
    e.preventDefault();
    savedNotes.unshift({
      id: Date.now().toString(),
      title: document.getElementById("noteTitle").value.trim(),
      subject: document.getElementById("noteSubject").value.trim(),
      content: document.getElementById("noteContent").value.trim(),
      date: new Date().toLocaleDateString()
    });
    localStorage.setItem(NOTES_KEY, JSON.stringify(savedNotes));
    notesForm.reset();
    renderNotes();
  });

  document.getElementById("summarizeNoteBtn").addEventListener("click", async () => {
    const content = document.getElementById("noteContent").value.trim();
    if (!content) return alert("Please enter some notes first!");
    const box = document.getElementById("summaryResultBox");
    const out = document.getElementById("summaryResultText");
    box.style.display = "block";
    out.textContent = "Generating summary with Gemini AI...";
    const res = await AIService.generateResponse("smart-notes", content);
    out.textContent = res.text;
  });

  window.deleteNote = (id) => {
    savedNotes = savedNotes.filter((n) => n.id !== id);
    localStorage.setItem(NOTES_KEY, JSON.stringify(savedNotes));
    renderNotes();
  };
  renderNotes();

  // 6. AI CHATBOT
  const chatForm = document.getElementById("chatForm");
  const chatWindow = document.getElementById("chatWindow");
  const chatInput = document.getElementById("chatInput");

  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const question = chatInput.value.trim();
    if (!question) return;

    chatWindow.innerHTML += `<div class="chat-msg user">${escapeHTML(question)}</div>`;
    chatInput.value = "";
    const loadingId = "loading-" + Date.now();
    chatWindow.innerHTML += `<div class="chat-msg ai" id="${loadingId}">Thinking...</div>`;
    chatWindow.scrollTop = chatWindow.scrollHeight;

    const res = await AIService.generateResponse("chatbot", question);
    document.getElementById(loadingId).textContent = res.text;
    chatWindow.scrollTop = chatWindow.scrollHeight;
  });

  // 7. ASSIGNMENT HELPER
  document.getElementById("assignmentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const prompt = document.getElementById("assignmentPrompt").value.trim();
    const box = document.getElementById("assignmentResultBox");
    const out = document.getElementById("assignmentResultText");
    box.style.display = "block";
    out.textContent = "Generating assignment outline with Gemini AI...";
    const res = await AIService.generateResponse("assignment-helper", prompt);
    out.textContent = res.text;
  });

  // 8. MOCK TEST SERIES (TESTBOOK STYLE)
  const mockTestForm = document.getElementById("mockTestForm");
  const activeTestCard = document.getElementById("activeTestCard");
  const mcqContainer = document.getElementById("mcqContainer");
  const scoreSummaryArea = document.getElementById("scoreSummaryArea");
  const submitTestBtn = document.getElementById("submitTestBtn");
  const testTimerEl = document.getElementById("testTimer");

  let currentQuestions = [];
  let timerInterval = null;
  let testSubmitted = false;

  document.querySelectorAll(".preset-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.getElementById("testCategory").value = chip.dataset.cat;
      document.getElementById("testSubject").value = chip.dataset.sub;
    });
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
        if (!testSubmitted) evaluateMockTest();
      }
    }, 1000);
  }

  function renderQuestions() {
    scoreSummaryArea.innerHTML = "";
    submitTestBtn.style.display = "inline-flex";
    mcqContainer.innerHTML = currentQuestions
      .map(
        (q, qIdx) => `
      <div class="mcq-card" id="mcq-card-${qIdx}">
        <div class="mcq-question">Q${qIdx + 1}. ${escapeHTML(q.question)}</div>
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

  function evaluateMockTest() {
    if (testSubmitted) return;
    testSubmitted = true;
    clearInterval(timerInterval);
    submitTestBtn.style.display = "none";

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

    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    scoreSummaryArea.innerHTML = `
      <div class="score-banner">
        <div>
          <h3 style="margin-bottom: 4px;">Test Completed! Score: ${correct} / ${currentQuestions.length}</h3>
          <p style="font-size: 0.9rem; opacity: 0.95;">Attempted: ${attempted} | Correct: ${correct} | Wrong: ${attempted - correct} | Accuracy: ${accuracy}%</p>
        </div>
        <div style="font-size: 1.4rem; font-weight: 800;">${Math.round((correct / currentQuestions.length) * 100)}%</div>
      </div>`;
  }

  mockTestForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const category = document.getElementById("testCategory").value;
    const subject = document.getElementById("testSubject").value.trim();
    const difficulty = document.getElementById("testDifficulty").value;
    const count = Number(document.getElementById("testCount").value);

    const btn = document.getElementById("startTestBtn");
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Generating Exam Paper...`;

    const res = await AIService.generateMockTest({ category, subject, difficulty, count });
    btn.disabled = false;
    btn.innerHTML = `<i class="fa-solid fa-play"></i> Generate & Start Mock Test`;

    if (!res.success || !res.questions.length) {
      alert(res.error || "Could not generate questions. Please try again.");
      return;
    }

    currentQuestions = res.questions;
    testSubmitted = false;
    document.getElementById("activeTestTitle").textContent = `${subject} — Mock Test`;
    document.getElementById("activeTestMeta").textContent = `${category} • Difficulty: ${difficulty} • ${count} Questions`;
    activeTestCard.style.display = "block";

    renderQuestions();
    startCountdown(count * 60);
    activeTestCard.scrollIntoView({ behavior: "smooth" });
  });

  submitTestBtn.addEventListener("click", evaluateMockTest);
});
