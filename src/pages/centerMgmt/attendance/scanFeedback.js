/** صوت واهتزاز المسح. سياق صوت واحد يتفتح مع ضغطة المستخدم (شرط iOS) ويُعاد استخدامه. */
let audio = null;

export function primeScanAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audio || audio.state === "closed") audio = new Ctx();
    if (audio.state !== "running") audio.resume?.().catch(() => {});
  } catch {
    audio = null;
  }
}

function beep(frequency, startIn, duration, volume = 0.16) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const at = audio.currentTime + startIn;
  osc.type = "sine";
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(at);
  osc.stop(at + duration + 0.02);
}

const PATTERNS = {
  ok: { tones: [[1046, 0, 0.12]], vibrate: 45 },
  already: { tones: [[620, 0, 0.09], [620, 0.13, 0.09]], vibrate: [25, 50, 25] },
  error: { tones: [[230, 0, 0.32]], vibrate: [120, 60, 120] },
};

export function scanFeedback(kind) {
  const pattern = PATTERNS[kind];
  if (!pattern) return;
  try {
    if (audio?.state === "suspended" || audio?.state === "interrupted") {
      audio.resume().catch(() => {});
    }
    if (audio) pattern.tones.forEach((tone) => beep(...tone));
  } catch {
    /* الصوت إضافة وليس شرطاً */
  }
  try {
    navigator.vibrate?.(pattern.vibrate);
  } catch {
    /* ignore */
  }
}
