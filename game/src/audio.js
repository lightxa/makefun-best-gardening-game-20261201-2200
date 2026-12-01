// Every sound the garden makes, synthesized with WebAudio: no audio files, no network,
// just short tones. The context is built on the first real gesture, so a silent page
// load never complains.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, duration, type, volume, when) {
    const audio = ensure();
    if (!audio || muted) return;
    try {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      const start = audio.currentTime + (when ?? 0);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.05);
    } catch {
      // A browser that refuses audio must never stop the game.
    }
  }

  return {
    unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    plant() {
      tone(320, 0.12, 'sine', 0.12);
      tone(480, 0.1, 'sine', 0.08, 0.06);
    },
    water() {
      tone(520, 0.09, 'triangle', 0.08);
      tone(660, 0.09, 'triangle', 0.08, 0.07);
      tone(780, 0.12, 'triangle', 0.07, 0.14);
    },
    harvest() {
      tone(523, 0.12, 'sine', 0.12);
      tone(659, 0.12, 'sine', 0.12, 0.08);
      tone(784, 0.2, 'sine', 0.12, 0.16);
    },
    clear() {
      tone(220, 0.1, 'square', 0.05);
      tone(330, 0.12, 'square', 0.05, 0.07);
    },
    denied() {
      tone(140, 0.14, 'square', 0.06);
    },
    bought() {
      tone(880, 0.1, 'sine', 0.1);
      tone(1174, 0.16, 'sine', 0.1, 0.08);
    },
    day() {
      tone(392, 0.12, 'sine', 0.09);
      tone(523, 0.18, 'sine', 0.09, 0.1);
    },
    over() {
      tone(392, 0.2, 'sine', 0.1);
      tone(330, 0.2, 'sine', 0.1, 0.18);
      tone(262, 0.34, 'sine', 0.1, 0.36);
    },
  };
}
