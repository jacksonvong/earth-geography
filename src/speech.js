/**
 * 介绍卡片三语朗读。用浏览器 SpeechSynthesis。
 * 普通话 zh-CN，粤语优先 zh-HK / yue，英语 en。
 */

export const SPEECH_LANGS = [
  { id: "zh", label: "普通话", langTags: ["zh-CN", "zh"] },
  { id: "yue", label: "粤语", langTags: ["zh-HK", "yue", "zh-TW", "zh"] },
  { id: "en", label: "English", langTags: ["en-US", "en-GB", "en"] },
];

/** 在可用语音里挑最接近目标语言的一个。 */
export function pickVoice(voices, langTags) {
  if (!voices || voices.length === 0) return null;
  for (const tag of langTags) {
    const exact = voices.find((v) => v.lang.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
  }
  for (const tag of langTags) {
    const prefix = tag.toLowerCase().split("-")[0];
    const loose = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (loose) return loose;
  }
  return null;
}

/** 粤语是否有专用语音（zh-HK 或 yue），没有时仍可读文字，但会落到其他中文语音。 */
export function hasCantoneseVoice(voices) {
  return Boolean(
    voices?.some((v) => {
      const lang = v.lang.toLowerCase();
      return lang === "zh-hk" || lang.startsWith("yue") || lang.includes("hong kong");
    }),
  );
}

/**
 * 创建朗读控制器。
 * getText(langId) 返回当前卡片要读的文字。
 */
export function createSpeechController({ getVoices, speak, cancel, getText, onChange }) {
  let activeLang = null;
  let speaking = false;
  // 每次开始或停止都换一代，避免上一次朗读结束时把新的朗读状态清掉。
  let generation = 0;

  function notify() {
    onChange?.();
  }

  function stop() {
    generation += 1;
    cancel();
    speaking = false;
    activeLang = null;
  }

  function finish(gen) {
    if (gen !== generation) return;
    speaking = false;
    activeLang = null;
    notify();
  }

  function toggle(langId) {
    if (activeLang === langId && speaking) {
      stop();
      return { speaking: false, activeLang: null };
    }
    const text = getText(langId);
    if (!text) {
      stop();
      return { speaking: false, activeLang: null };
    }
    cancel();
    generation += 1;
    const gen = generation;
    const voices = getVoices();
    const preset = SPEECH_LANGS.find((l) => l.id === langId) || SPEECH_LANGS[0];
    const voice = pickVoice(voices, preset.langTags);
    speak({ text, lang: preset.langTags[0], voice, onEnd: () => finish(gen) });
    speaking = true;
    activeLang = langId;
    return { speaking: true, activeLang: langId };
  }

  function onEnd() {
    finish(generation);
  }

  return {
    toggle,
    stop,
    onEnd,
    getState: () => ({ speaking, activeLang }),
  };
}

/** 浏览器环境下的默认适配。 */
export function browserSpeechAdapter() {
  const synth = typeof speechSynthesis !== "undefined" ? speechSynthesis : null;
  return {
    getVoices: () => (synth ? synth.getVoices() : []),
    cancel: () => {
      if (synth) synth.cancel();
    },
    speak: ({ text, lang, voice, onEnd }) => {
      if (!synth || typeof SpeechSynthesisUtterance === "undefined") return;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      if (voice && (typeof SpeechSynthesisVoice === "undefined" || voice instanceof SpeechSynthesisVoice)) {
        utter.voice = voice;
      }
      // 读完或出错后回到未朗读，下一次点击才能重新开始。
      utter.onend = () => onEnd?.();
      utter.onerror = () => onEnd?.();
      synth.speak(utter);
    },
  };
}
