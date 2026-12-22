export class WavAudioPlayer {
  private audio: HTMLAudioElement | null = null;

  playBase64Wav(base64Audio: string, onEnd?: () => void): void {
    this.stop();
    const audio = new Audio(`data:audio/wav;base64,${base64Audio}`);
    this.audio = audio;
    audio.onended = () => {
      if (this.audio === audio) {
        this.audio = null;
      }
      onEnd?.();
    };
    audio.onerror = () => {
      if (this.audio === audio) {
        this.audio = null;
      }
      onEnd?.();
    };
    void audio.play().catch(() => {
      onEnd?.();
    });
  }

  stop(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
      this.audio = null;
    }
  }
}

export class PcmStreamPlayer {
  private ctx: AudioContext | null = null;
  private nextStartTime = 0;
  private activeSources: Set<AudioBufferSourceNode> = new Set();
  private pendingByte: number | null = null;
  private streamEnded = false;
  private onDrainCallback: (() => void) | null = null;

  setOnDrain(cb: (() => void) | null): void {
    this.onDrainCallback = cb;
  }

  resetTurn(): void {
    this.interrupt();
    this.streamEnded = false;
    this.pendingByte = null;
  }

  markStreamEnded(): void {
    this.streamEnded = true;
    if (this.activeSources.size === 0) {
      this.onDrainCallback?.();
    }
  }

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      try {
        this.ctx = new AudioContext({ sampleRate: 24000 });
      } catch {
        this.ctx = new AudioContext();
      }
      this.nextStartTime = this.ctx.currentTime;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // ignore autoplay resume restrictions until next user gesture
      });
    }
    return this.ctx;
  }

  enqueueBase64Pcm24k(base64Data: string): void {
    const ctx = this.ensureContext();
    const binary = atob(base64Data);
    const rawLen = binary.length;
    if (rawLen === 0) return;

    const totalBytes = rawLen + (this.pendingByte !== null ? 1 : 0);
    const alignedBytes = totalBytes - (totalBytes % 2);
    if (alignedBytes === 0) {
      if (rawLen === 1) {
        this.pendingByte = binary.charCodeAt(0);
      }
      return;
    }

    const bytes = new Uint8Array(alignedBytes);
    let writeIdx = 0;
    let readIdx = 0;

    if (this.pendingByte !== null) {
      bytes[writeIdx++] = this.pendingByte;
      this.pendingByte = null;
    }

    while (writeIdx < alignedBytes && readIdx < rawLen) {
      bytes[writeIdx++] = binary.charCodeAt(readIdx++);
    }

    if (readIdx < rawLen) {
      this.pendingByte = binary.charCodeAt(readIdx);
    }

    const int16 = new Int16Array(bytes.buffer);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + buffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      if (this.streamEnded && this.activeSources.size === 0) {
        this.onDrainCallback?.();
      }
    };
  }

  interrupt(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // ignore already stopped
      }
    }
    this.activeSources.clear();
    this.pendingByte = null;
    if (this.ctx) {
      this.nextStartTime = this.ctx.currentTime;
    }
  }

  close(): void {
    this.onDrainCallback = null;
    this.interrupt();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
  }
}

export function float32ToBase64Pcm16(float32Array: Float32Array): string {
  const int16 = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] ?? '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function pickBrowserVoiceForTeacher(params: {
  preferredLang: string;
  isNigerian: boolean;
  preferFemaleVoice: boolean;
}): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const lowerLang = params.preferredLang.toLowerCase();
  const baseLang = lowerLang.split('-')[0];
  const femaleHint = /(female|ada|clara|samantha|victoria|kate|libby|sonia|natasha|hazel|susan|moira|karen|tessa|fiona|serena|neerja|zia|kore|zephyr)/i;
  const maleHint = /(male|tunde|musa|daniel|george|ryan|oliver|thomas|arthur|alex|david|mark|james|charon|fenrir)/i;

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    const vLang = (v.lang || '').toLowerCase();
    const vName = (v.name || '').toLowerCase();
    let score = 0;

    if (vLang === lowerLang) score += 100;
    else if (params.isNigerian && vLang === 'en-ng') score += 100;
    else if (params.isNigerian && (vLang === 'en-gh' || vLang === 'en-ke' || vLang === 'en-za' || vLang === 'en-gb')) {
      score += 75;
    } else if (vLang.startsWith(baseLang)) {
      score += 40;
    } else {
      return -10;
    }

    if (params.preferFemaleVoice && femaleHint.test(vName)) score += 20;
    if (!params.preferFemaleVoice && maleHint.test(vName)) score += 20;
    if (vName.includes('google') || vName.includes('natural')) score += 10;
    return score;
  };

  let bestVoice: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const voice of voices) {
    const sc = scoreVoice(voice);
    if (sc > bestScore) {
      bestScore = sc;
      bestVoice = voice;
    }
  }
  return bestVoice;
}

let sharedChimeCtx: AudioContext | null = null;

function playChimeNotes(notesHz: number[], noteDurationSec = 0.14, gapSec = 0.08): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    if (!sharedChimeCtx || sharedChimeCtx.state === 'closed') {
      sharedChimeCtx = new AudioCtx();
    }
    const ctx = sharedChimeCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // ignore browser autoplay restriction
      });
    }

    const startTime = ctx.currentTime + 0.02;
    notesHz.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime + idx * gapSec);

      const t0 = startTime + idx * gapSec;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.11, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + noteDurationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + noteDurationSec + 0.02);
    });
  } catch {
    // non-fatal chime fallback
  }
}

export function playStepCompleteChime(): void {
  playChimeNotes([523.25, 659.25], 0.14, 0.09); // C5 -> E5 warm ding
}

export function playCelebrationChime(): void {
  playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.18, 0.085); // C5 -> E5 -> G5 -> C6
}

export function playBadgeUnlockChime(): void {
  playChimeNotes([587.33, 739.99, 880, 1174.66], 0.22, 0.09); // D5 -> F#5 -> A5 -> D6 fanfare
}
