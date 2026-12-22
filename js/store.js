(function () {
  const KEY = "hocvui-cap1-v1";

  function todayStamp() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
  }

  function yesterdayStamp() {
    const now = new Date();
    now.setDate(now.getDate() - 1);
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
  }

  function emptyState() {
    return {
      profile: null,
      progress: {
        lessons: {},
        wrongIds: [],
        streak: 0,
        lastStudyDate: null,
        sessions: [],
      },
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return emptyState();
      const parsed = JSON.parse(raw);
      return {
        ...emptyState(),
        ...parsed,
        progress: { ...emptyState().progress, ...(parsed.progress || {}) },
      };
    } catch (error) {
      return emptyState();
    }
  }

  function save(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
  }

  function update(mutator) {
    const state = load();
    mutator(state);
    save(state);
    return state;
  }

  function createProfile(childName, pin) {
    return update((state) => {
      state.profile = {
        childName: childName.trim(),
        pin: String(pin),
        grade: 1,
        createdAt: new Date().toISOString(),
      };
    });
  }

  function markStudyDay(state) {
    const today = todayStamp();
    if (state.progress.lastStudyDate === today) return;
    if (state.progress.lastStudyDate === yesterdayStamp()) {
      state.progress.streak += 1;
    } else {
      state.progress.streak = 1;
    }
    state.progress.lastStudyDate = today;
  }

  function starsFor(score) {
    if (score >= 90) return 3;
    if (score >= 70) return 2;
    if (score >= 40) return 1;
    return 0;
  }

  function rememberResult(questionId, ok) {
    return update((state) => {
      const wrong = new Set(state.progress.wrongIds);
      if (ok) wrong.delete(questionId);
      else wrong.add(questionId);
      state.progress.wrongIds = Array.from(wrong);
    });
  }

  function recordSession(payload) {
    return update((state) => {
      markStudyDay(state);
      if (payload.lessonId !== "review") {
        const previous = state.progress.lessons[payload.lessonId] || {
          bestScore: 0,
          attempts: 0,
          completed: false,
          stars: 0,
        };
        const bestScore = Math.max(previous.bestScore, payload.score);
        state.progress.lessons[payload.lessonId] = {
          bestScore,
          attempts: previous.attempts + 1,
          completed: previous.completed || payload.score >= 70,
          stars: starsFor(bestScore),
          lastScore: payload.score,
          lastPlayedAt: new Date().toISOString(),
        };
      }

      const wrong = new Set(state.progress.wrongIds);
      payload.wrongIds.forEach((id) => wrong.add(id));
      payload.correctIds.forEach((id) => wrong.delete(id));
      state.progress.wrongIds = Array.from(wrong);

      state.progress.sessions.unshift({
        lessonId: payload.lessonId,
        lessonTitle: payload.lessonTitle,
        score: payload.score,
        correct: payload.correct,
        total: payload.total,
        playedAt: new Date().toISOString(),
      });
      state.progress.sessions = state.progress.sessions.slice(0, 20);
    });
  }

  function resetProgress() {
    return update((state) => {
      state.progress = emptyState().progress;
    });
  }

  window.HocVuiStore = {
    load,
    createProfile,
    rememberResult,
    recordSession,
    resetProgress,
    todayStamp,
  };
})();
