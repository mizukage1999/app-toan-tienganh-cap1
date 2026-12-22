(function () {
  const data = window.HocVuiData;
  const store = window.HocVuiStore;
  const root = document.getElementById("app");

  const ui = {
    screen: "home",
    parentUnlocked: false,
    play: null,
    message: "",
  };

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function speakQuestion(question) {
    window.HocVuiSpeech.speakQuestion(question);
  }

  function stopSpeak() {
    window.HocVuiSpeech.stop();
  }

  function beep(ok) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = ok ? 740 : 220;
      gain.gain.value = 0.05;
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch (error) {
      /* ignore */
    }
  }

  function lessonProgress(state, lessonId) {
    return state.progress.lessons[lessonId] || { bestScore: 0, completed: false, stars: 0, attempts: 0 };
  }

  function isUnlocked(state, index) {
    if (index === 0) return true;
    const previous = data.lessons[index - 1];
    return lessonProgress(state, previous.id).completed;
  }

  function nextLesson(state) {
    return data.lessons.find((lesson, index) => isUnlocked(state, index) && !lessonProgress(state, lesson.id).completed)
      || data.lessons[data.lessons.length - 1];
  }

  function completedCount(state) {
    return data.lessons.filter((lesson) => lessonProgress(state, lesson.id).completed).length;
  }

  function averageScore(state) {
    const scores = data.lessons
      .map((lesson) => state.progress.lessons[lesson.id])
      .filter(Boolean)
      .map((item) => item.bestScore);
    if (!scores.length) return 0;
    return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
  }

  function weakSkills(state) {
    return data.lessons
      .map((lesson) => ({ lesson, progress: lessonProgress(state, lesson.id) }))
      .filter((item) => item.progress.attempts > 0 && item.progress.bestScore < 80)
      .sort((a, b) => a.progress.bestScore - b.progress.bestScore)
      .slice(0, 4);
  }

  function starsText(count) {
    return "★".repeat(count) + "☆".repeat(3 - count);
  }

  function nav(active) {
    return `
      <nav class="nav">
        <button data-go="home" class="${active === "home" ? "active" : ""}">Nhà</button>
        <button data-go="path" class="${active === "path" ? "active" : ""}">Lộ trình</button>
        <button data-go="review" class="${active === "review" ? "active" : ""}">Ôn sai</button>
        <button data-go="parent" class="${active === "parent" ? "active" : ""}">Phụ huynh</button>
      </nav>
    `;
  }

  function topbar(state, subtitle) {
    return `
      <header class="topbar">
        <div class="brand">
          <div class="brand-mark">☀</div>
          <div>
            <h1>Học Vui</h1>
            <p>${escapeHtml(subtitle)}</p>
          </div>
        </div>
        <div class="chip">🔥 ${state.progress.streak} ngày</div>
      </header>
    `;
  }

  function renderVisual(visual) {
    if (!visual) return "";
    if (visual.kind === "count") {
      return `<div class="visual">${Array.from({ length: visual.n }, () => `<span>${visual.emoji}</span>`).join("")}</div>`;
    }
    if (visual.kind === "groups") {
      const left = Array.from({ length: visual.left.n }, () => visual.left.emoji).join("");
      const right = Array.from({ length: visual.right.n }, () => visual.right.emoji).join("");
      return `<div class="visual"><div>${left}</div><div> | </div><div>${right}</div></div>`;
    }
    return `<div class="visual equation">${escapeHtml(visual.text)}</div>`;
  }

  function renderSetup() {
    root.innerHTML = `
      <section class="setup-card">
        <div class="mascot">🌞</div>
        <h2>Chào phụ huynh</h2>
        <p class="muted">Tạo hồ sơ để bé học Toán lớp 1 mỗi ngày khoảng 10 phút.</p>
        <form id="setup-form">
          <label for="childName">Tên của bé</label>
          <input id="childName" name="childName" maxlength="24" placeholder="Ví dụ: Bông" required />
          <label for="pin">Mã phụ huynh 4 số</label>
          <input id="pin" name="pin" inputmode="numeric" maxlength="4" placeholder="Ví dụ: 2580" required />
          <p class="tiny">Mã này dùng để mở trang theo dõi, tránh bé tự vào phần phụ huynh.</p>
          <div class="hero-actions" style="margin-top:16px">
            <button class="btn" type="submit">Bắt đầu học</button>
          </div>
        </form>
        <p class="tiny" id="setup-error"></p>
      </section>
    `;

    document.getElementById("setup-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const childName = document.getElementById("childName").value.trim();
      const pin = document.getElementById("pin").value.trim();
      const error = document.getElementById("setup-error");
      if (childName.length < 1) {
        error.textContent = "Hãy nhập tên của bé.";
        return;
      }
      if (!/^\d{4}$/.test(pin)) {
        error.textContent = "Mã phụ huynh cần đúng 4 chữ số.";
        return;
      }
      store.createProfile(childName, pin);
      ui.screen = "home";
      render();
    });
  }

  function renderHome(state) {
    const lesson = nextLesson(state);
    const done = completedCount(state);
    root.innerHTML = `
      ${topbar(state, `Toán lớp 1 · ${state.profile.childName}`)}
      <section class="hero">
        <div class="mascot">📘</div>
        <p class="muted">Hôm nay học gì?</p>
        <h2>${escapeHtml(lesson.title)}</h2>
        <p class="muted">${escapeHtml(lesson.unit)} · 8 câu · khoảng 10 phút</p>
        <div class="hero-actions" style="margin-top:16px">
          <button class="btn" data-play="${lesson.id}">Học bài này</button>
          <button class="btn ghost" data-go="path">Xem lộ trình</button>
        </div>
      </section>
      <section class="stats">
        <div class="stat"><strong>${done}/12</strong><span class="stat-label">Bài hoàn thành</span></div>
        <div class="stat"><strong>${averageScore(state)}%</strong><span class="stat-label">Điểm trung bình</span></div>
        <div class="stat"><strong>${state.progress.wrongIds.length}</strong><span class="stat-label">Câu cần ôn</span></div>
      </section>
      ${nav("home")}
    `;
  }

  function renderPath(state) {
    const items = data.lessons
      .map((lesson, index) => {
        const progress = lessonProgress(state, lesson.id);
        const unlocked = isUnlocked(state, index);
        return `
          <button class="lesson" data-play="${lesson.id}" ${unlocked ? "" : "disabled"}>
            <div class="lesson-icon">${lesson.icon}</div>
            <div>
              <h3>${escapeHtml(lesson.title)}</h3>
              <p>${unlocked ? escapeHtml(lesson.unit) : "Hoàn thành bài trước để mở"}</p>
            </div>
            <div class="stars">${starsText(progress.stars)}</div>
          </button>
        `;
      })
      .join("");

    root.innerHTML = `
      ${topbar(state, "Lộ trình Toán lớp 1")}
      <h2 class="section-title">12 bài học đầu tiên</h2>
      <div class="lesson-list">${items}</div>
      ${nav("path")}
    `;
  }

  function currentQuestion() {
    return ui.play.questions[ui.play.index];
  }

  function startPlay(lessonId, reviewQuestions) {
    const lesson = data.lessons.find((item) => item.id === lessonId);
    const questions = reviewQuestions || data.questions[lessonId];
    ui.play = {
      lessonId: lessonId || "review",
      lessonTitle: lesson ? lesson.title : "Ôn câu sai",
      questions,
      index: 0,
      correct: 0,
      selected: "",
      checked: false,
      lastCorrect: false,
      wrongIds: [],
      correctIds: [],
    };
    ui.screen = "play";
    render();
    speakQuestion(questions[0]);
  }

  function renderPlay() {
    const play = ui.play;
    const question = currentQuestion();
    const percent = Math.round((play.index / play.questions.length) * 100);
    const choices = (question.choices || [])
      .map((choice) => {
        let className = "choice";
        if (play.selected === choice) className += " selected";
        if (play.checked && choice === question.answer) className += " correct";
        if (play.checked && play.selected === choice && choice !== question.answer) className += " wrong";
        return `<button class="${className}" data-choice="${escapeHtml(choice)}" ${play.checked ? "disabled" : ""}>${escapeHtml(choice)}</button>`;
      })
      .join("");

    const answerBox =
      question.type === "number"
        ? `<input class="answer-input" id="number-answer" inputmode="numeric" placeholder="Điền số" value="${escapeHtml(play.selected)}" ${play.checked ? "disabled" : ""} />`
        : `<div class="choice-grid">${choices}</div>`;

    const feedback = play.checked
      ? `<div class="feedback ${play.lastCorrect ? "ok" : "bad"}">${play.lastCorrect ? "Giỏi lắm! " : "Chưa đúng. "}${escapeHtml(question.explain)}</div>`
      : "";

    root.innerHTML = `
      <header class="topbar">
        <button class="btn ghost" data-go="home">Thoát</button>
        <div class="chip">${play.index + 1}/${play.questions.length}</div>
      </header>
      <div class="progress"><span style="width:${percent}%"></span></div>
      <section class="question-card">
        <button class="speak-btn" id="speak-btn" type="button">🔊 Đọc đề</button>
        <h2>${escapeHtml(question.prompt)}</h2>
        ${renderVisual(question.visual)}
        ${answerBox}
        ${feedback}
        <div class="hero-actions" style="margin-top:16px">
          ${
            play.checked
              ? `<button class="btn" id="next-btn">${play.index + 1 === play.questions.length ? "Xem kết quả" : "Câu tiếp"}</button>`
              : `<button class="btn" id="check-btn">Kiểm tra</button>`
          }
        </div>
      </section>
    `;
  }

  function checkAnswer() {
    const play = ui.play;
    const question = currentQuestion();
    if (question.type === "number") {
      play.selected = (document.getElementById("number-answer").value || "").trim();
    }
    if (!play.selected) return;
    const ok = String(play.selected) === String(question.answer);
    play.checked = true;
    play.lastCorrect = ok;
    if (ok) {
      play.correct += 1;
      play.correctIds.push(question.id);
    } else {
      play.wrongIds.push(question.id);
    }
    store.rememberResult(question.id, ok);
    beep(ok);
    render();
  }

  function finishPlay() {
    const play = ui.play;
    const total = play.questions.length;
    const score = Math.round((play.correct / total) * 100);
    if (play.lessonId !== "review") {
      store.recordSession({
        lessonId: play.lessonId,
        lessonTitle: play.lessonTitle,
        score,
        correct: play.correct,
        total,
        wrongIds: play.wrongIds,
        correctIds: play.correctIds,
      });
    } else {
      store.recordSession({
        lessonId: "review",
        lessonTitle: "Ôn câu sai",
        score,
        correct: play.correct,
        total,
        wrongIds: play.wrongIds,
        correctIds: play.correctIds,
      });
    }
    ui.screen = "result";
    ui.play.score = score;
    render();
  }

  function renderResult(state) {
    const play = ui.play;
    const passed = play.score >= data.passScore;
    root.innerHTML = `
      ${topbar(state, play.lessonTitle)}
      <section class="hero">
        <div class="mascot">${passed ? "🎉" : "💪"}</div>
        <h2>${play.score} điểm</h2>
        <p class="muted">Đúng ${play.correct}/${play.questions.length} câu</p>
        <p>${
          play.lessonId === "review"
            ? passed
              ? "Các câu ôn đã làm tốt. Bé có thể quay lại bài học."
              : "Vẫn còn câu chưa vững. Mình ôn lại nhé."
            : passed
              ? "Bé đã mở được bài tiếp theo."
              : "Cần từ 70 điểm để mở bài tiếp theo. Mình luyện lại nhé."
        }</p>
        <div class="hero-actions" style="margin-top:16px">
          <button class="btn" id="retry-btn">${play.lessonId === "review" ? "Ôn tiếp" : "Làm lại bài"}</button>
          <button class="btn secondary" data-go="home">Về trang chủ</button>
        </div>
      </section>
      ${nav("home")}
    `;
  }

  function renderReview(state) {
    const wrong = state.progress.wrongIds
      .map((id) => data.questionById[id])
      .filter(Boolean);
    root.innerHTML = `
      ${topbar(state, "Ôn lại câu sai")}
      <section class="hero">
        <h2>${wrong.length ? `${wrong.length} câu cần luyện lại` : "Chưa có câu sai"}</h2>
        <p class="muted">${wrong.length ? "Làm lại các câu bé chưa vững." : "Khi làm sai, câu hỏi sẽ được lưu vào đây."}</p>
        <div class="hero-actions" style="margin-top:16px">
          <button class="btn" id="start-review" ${wrong.length ? "" : "disabled"}>Bắt đầu ôn</button>
        </div>
      </section>
      ${nav("review")}
    `;
  }

  function renderParentGate() {
    root.innerHTML = `
      <section class="setup-card">
        <h2>Trang phụ huynh</h2>
        <p class="muted">Nhập mã 4 số để xem tiến độ của bé.</p>
        <label class="pin-label" for="parent-pin">Mã phụ huynh</label>
        <input class="pin-input" id="parent-pin" inputmode="numeric" maxlength="4" />
        <p class="tiny" id="pin-error"></p>
        <div class="hero-actions" style="margin-top:16px">
          <button class="btn" id="unlock-parent">Mở báo cáo</button>
          <button class="btn ghost" data-go="home">Quay lại</button>
        </div>
      </section>
      ${nav("parent")}
    `;
  }

  function renderParent(state) {
    const weak = weakSkills(state);
    const sessions = state.progress.sessions
      .slice(0, 6)
      .map(
        (session) => `
          <div class="list-row">
            <span>${escapeHtml(session.lessonTitle)}</span>
            <span>${session.score} điểm</span>
          </div>
        `
      )
      .join("");

    const weakHtml = weak.length
      ? weak
          .map(
            (item) => `
              <div class="list-row">
                <span>${escapeHtml(item.lesson.skill)}</span>
                <span>${item.progress.bestScore}%</span>
              </div>
            `
          )
          .join("")
      : `<p class="muted">Chưa có kỹ năng yếu. Bé đang học tốt.</p>`;

    root.innerHTML = `
      ${topbar(state, `Theo dõi ${state.profile.childName}`)}
      <section class="stats">
        <div class="stat"><strong>${state.progress.streak}</strong><span class="stat-label">Ngày liên tiếp</span></div>
        <div class="stat"><strong>${completedCount(state)}</strong><span class="stat-label">Bài hoàn thành</span></div>
        <div class="stat"><strong>${averageScore(state)}%</strong><span class="stat-label">Điểm TB</span></div>
      </section>
      <section class="card" style="padding:18px;margin-bottom:12px">
        <h2 class="section-title">Kỹ năng cần luyện thêm</h2>
        ${weakHtml}
      </section>
      <section class="card" style="padding:18px;margin-bottom:12px">
        <h2 class="section-title">Buổi học gần đây</h2>
        ${sessions || `<p class="muted">Bé chưa có buổi học nào.</p>`}
      </section>
      <button class="btn ghost" id="reset-progress">Xóa tiến độ học</button>
      ${nav("parent")}
    `;
  }

  function bindCommon() {
    root.querySelectorAll("[data-go]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = button.getAttribute("data-go");
        if (!target) return;
        ui.screen = target;
        if (target !== "parent") ui.parentUnlocked = false;
        render();
      });
    });

    root.querySelectorAll("[data-play]").forEach((button) => {
      button.addEventListener("click", () => {
        const lessonId = button.getAttribute("data-play");
        if (!lessonId) return;
        startPlay(lessonId);
      });
    });
  }

  function render() {
    window.scrollTo(0, 0);
    if (ui.screen !== "play") stopSpeak();
    const state = store.load();
    if (!state.profile) {
      renderSetup();
      return;
    }

    if (ui.screen === "home") renderHome(state);
    else if (ui.screen === "path") renderPath(state);
    else if (ui.screen === "play") renderPlay();
    else if (ui.screen === "result") renderResult(state);
    else if (ui.screen === "review") renderReview(state);
    else if (ui.screen === "parent") {
      if (ui.parentUnlocked) renderParent(state);
      else renderParentGate();
    } else renderHome(state);

    bindCommon();

    const speakBtn = document.getElementById("speak-btn");
    if (speakBtn) {
      speakBtn.addEventListener("click", () => {
        const question = currentQuestion();
        speakQuestion(question);
      });
    }

    root.querySelectorAll("[data-choice]").forEach((button) => {
      button.addEventListener("click", () => {
        ui.play.selected = button.getAttribute("data-choice");
        render();
      });
    });

    const checkBtn = document.getElementById("check-btn");
    if (checkBtn) checkBtn.addEventListener("click", checkAnswer);

    const nextBtn = document.getElementById("next-btn");
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (ui.play.index + 1 >= ui.play.questions.length) {
          finishPlay();
          return;
        }
        ui.play.index += 1;
        ui.play.selected = "";
        ui.play.checked = false;
        render();
        const question = currentQuestion();
        speakQuestion(question);
      });
    }

    const startReview = document.getElementById("start-review");
    if (startReview) {
      startReview.addEventListener("click", () => {
        const questions = store.load().progress.wrongIds.map((id) => data.questionById[id]).filter(Boolean);
        if (questions.length) startPlay("review", questions);
      });
    }

    const unlockParent = document.getElementById("unlock-parent");
    if (unlockParent) {
      unlockParent.addEventListener("click", () => {
        const pin = document.getElementById("parent-pin").value.trim();
        if (pin === state.profile.pin) {
          ui.parentUnlocked = true;
          render();
        } else {
          document.getElementById("pin-error").textContent = "Mã chưa đúng.";
        }
      });
    }

    const retryBtn = document.getElementById("retry-btn");
    if (retryBtn) {
      retryBtn.addEventListener("click", () => {
        if (ui.play.lessonId === "review") {
          ui.screen = "review";
          render();
          return;
        }
        startPlay(ui.play.lessonId);
      });
    }

    const resetBtn = document.getElementById("reset-progress");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        if (window.confirm("Xóa toàn bộ tiến độ học của bé?")) {
          store.resetProgress();
          render();
        }
      });
    }
  }

  render();
})();
