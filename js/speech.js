(function () {
  let currentAudio = null;
  let speakToken = 0;

  function stop() {
    speakToken += 1;
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.removeAttribute("src");
      currentAudio.load();
      currentAudio = null;
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }

  function vietnameseVoice() {
    if (!window.speechSynthesis) return null;
    return (
      window.speechSynthesis.getVoices().find((voice) => String(voice.lang || "").toLowerCase().startsWith("vi")) || null
    );
  }

  function speakWithVoice(text) {
    const voice = vietnameseVoice();
    if (!voice || !text) return false;
    const utter = new SpeechSynthesisUtterance(text);
    utter.voice = voice;
    utter.lang = voice.lang || "vi-VN";
    utter.rate = 0.88;
    utter.pitch = 1.05;
    window.speechSynthesis.speak(utter);
    return true;
  }

  function speakQuestion(question) {
    if (!question) return;
    stop();
    const token = speakToken;
    const audio = new Audio(`assets/voice/${question.id}.mp3`);
    currentAudio = audio;
    audio.play().catch(() => {
      if (token !== speakToken) return;
      speakWithVoice(question.speak || question.prompt);
    });
  }

  window.HocVuiSpeech = {
    stop,
    speakQuestion,
  };
})();
