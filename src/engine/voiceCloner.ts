export interface ClonedVoiceProfile {
  id: string;
  name: string;
  pitchHz: number;
  /** 10-band Long-Term Average Spectrum relative to overall mean energy (dB) */
  bandsDb: number[];
  /** Relative vocal brightness (0 = dark/deep, 1 = crisp/bright) */
  brightness: number;
  /** Relative warmth / chest resonance (0..1) */
  warmth: number;
  /** Relative breathiness / airiness (0..1) */
  breathiness: number;
  /** Suggested speaking speed multiplier (0.85..1.18) derived from syllable rate */
  paceFactor: number;
  /** Original sample duration in seconds (trimmed voiced region) */
  sampleDurationSec: number;
  /** Short descriptive label for the UI, e.g. "Warm Deep" or "Bright Crisp" */
  toneLabel: string;
  createdAt: number;
}

/** Speech-critical log-spaced center frequencies for LTAS formant/timbre transfer */
export const VOICE_CLONE_BAND_FREQS = [
  125, 220, 350, 560, 880, 1400, 2200, 3300, 4800, 6800,
] as const;

const STORAGE_KEY = 'motionframe_cloned_voices_v1';

export function loadClonedVoices(): ClonedVoiceProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (v): v is ClonedVoiceProfile =>
        v &&
        typeof v.id === 'string' &&
        typeof v.name === 'string' &&
        typeof v.pitchHz === 'number' &&
        Number.isFinite(v.pitchHz) &&
        Array.isArray(v.bandsDb) &&
        v.bandsDb.length === VOICE_CLONE_BAND_FREQS.length
    );
  } catch {
    return [];
  }
}

export function saveClonedVoices(voices: ClonedVoiceProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(voices.slice(0, 24)));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertClonedVoice(profile: ClonedVoiceProfile): ClonedVoiceProfile[] {
  const existing = loadClonedVoices().filter((v) => v.id !== profile.id);
  const next = [profile, ...existing].slice(0, 24);
  saveClonedVoices(next);
  return next;
}

export function deleteClonedVoice(id: string): ClonedVoiceProfile[] {
  const next = loadClonedVoices().filter((v) => v.id !== id);
  saveClonedVoices(next);
  return next;
}

export function getClonedVoiceById(id: string | undefined): ClonedVoiceProfile | null {
  if (!id) return null;
  return loadClonedVoices().find((v) => v.id === id) || null;
}

/** Downmix AudioBuffer to mono Float32Array (capped to maxSeconds for fast analysis) */
function extractMonoSamples(buffer: AudioBuffer, maxSeconds = 20): {
  samples: Float32Array;
  sampleRate: number;
} {
  const sr = buffer.sampleRate;
  const maxLen = Math.min(buffer.length, Math.floor(sr * maxSeconds));
  const out = new Float32Array(maxLen);
  const chCount = Math.max(1, buffer.numberOfChannels);
  // Normalize quiet phone recordings before VAD; otherwise the fixed RMS floor
  // can classify an entire perfectly valid recording as silence.
  for (let c = 0; c < chCount; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < maxLen; i++) {
      out[i] += ch[i] / chCount;
    }
  }
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 1e-5) {
    const gain = Math.min(20, 0.85 / peak);
    for (let i = 0; i < out.length; i++) out[i] *= gain;
  }
  return { samples: out, sampleRate: sr };
}

/** Estimate single frame pitch (Hz) using normalized autocorrelation */
function estimateFramePitchHz(
  frame: Float32Array,
  sampleRate: number,
  minHz = 70,
  maxHz = 380
): { hz: number; confidence: number } | null {
  const n = frame.length;
  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(Math.floor(n * 0.65), Math.floor(sampleRate / minHz));
  if (maxLag <= minLag) return null;

  let energy0 = 0;
  for (let i = 0; i < n; i++) energy0 += frame[i] * frame[i];
  if (energy0 < 1e-5) return null;

  const corrLen = maxLag - minLag + 1;
  const corrs = new Float32Array(corrLen);
  let bestCorr = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let cross = 0;
    let e1 = 0;
    let e2 = 0;
    const limit = n - lag;
    for (let i = 0; i < limit; i++) {
      const a = frame[i];
      const b = frame[i + lag];
      cross += a * b;
      e1 += a * a;
      e2 += b * b;
    }
    const denom = Math.sqrt(e1 * e2);
    const corr = denom < 1e-7 ? 0 : cross / denom;
    corrs[lag - minLag] = corr;
    if (corr > bestCorr) bestCorr = corr;
  }

  if (bestCorr < 0.36) return null;

  // Prefer the shortest lag (highest frequency) local peak near global max
  // to avoid octave-halving or sub-harmonic errors (e.g. 240 Hz -> 80 Hz)
  const threshold = bestCorr * 0.9;
  for (let i = 1; i < corrLen - 1; i++) {
    const c = corrs[i];
    if (c >= threshold && c >= corrs[i - 1] && c >= corrs[i + 1]) {
      return { hz: sampleRate / (minLag + i), confidence: c };
    }
  }

  let bestIdx = 0;
  for (let i = 1; i < corrLen; i++) {
    if (corrs[i] > corrs[bestIdx]) bestIdx = i;
  }
  return { hz: sampleRate / (minLag + bestIdx), confidence: bestCorr };
}

/** Compute Goertzel power at a target frequency across a Hann-windowed frame */
function goertzelPower(
  frame: Float32Array,
  sampleRate: number,
  targetHz: number,
  hann: Float32Array
): number {
  const n = frame.length;
  if (targetHz >= sampleRate * 0.48) return 1e-12;
  const omega = (2 * Math.PI * targetHz) / sampleRate;
  const coeff = 2 * Math.cos(omega);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < n; i++) {
    const s0 = frame[i] * hann[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
  return Math.max(1e-12, power / (n * n));
}

function buildHannWindow(length: number): Float32Array {
  const win = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / Math.max(1, length - 1)));
  }
  return win;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export interface AcousticFingerprint {
  pitchHz: number;
  bandsDb: number[];
  brightness: number;
  warmth: number;
  breathiness: number;
  paceFactor: number;
  voicedDurationSec: number;
}

/**
 * Computes fundamental pitch, 10-band formant/timbre LTAS spectrum, warmth,
 * brightness, breathiness, and syllable pace directly from an AudioBuffer.
 */
export function analyzeAudioBufferFingerprint(buffer: AudioBuffer): AcousticFingerprint {
  const { samples, sampleRate } = extractMonoSamples(buffer, 20);
  const frameSize = Math.min(2048, Math.max(512, Math.round(sampleRate * 0.032)));
  const hopSize = Math.floor(frameSize * 0.5);
  const hann = buildHannWindow(frameSize);

  const frameRmsList: number[] = [];
  for (let pos = 0; pos + frameSize <= samples.length; pos += hopSize) {
    let sum = 0;
    for (let i = 0; i < frameSize; i++) {
      const s = samples[pos + i];
      sum += s * s;
    }
    frameRmsList.push(Math.sqrt(sum / frameSize));
  }

  const maxRms = frameRmsList.reduce((m, r) => Math.max(m, r), 0.0001);
  const voiceThreshold = Math.max(0.003, maxRms * 0.16);

  const pitchSamples: number[] = [];
  const bandAccum = new Float64Array(VOICE_CLONE_BAND_FREQS.length);
  let voicedCount = 0;
  let zcrAccum = 0;
  let centroidNum = 0;
  let centroidDen = 0;
  let prevAbove = false;
  let syllablePeaks = 0;

  // Downsample stride for fast pitch autocorrelation if sampleRate is 44.1/48kHz
  const pitchDecim = sampleRate > 24000 ? 2 : 1;
  const pitchRate = sampleRate / pitchDecim;
  const pitchFrameLen = Math.floor(frameSize / pitchDecim);
  const pitchFrame = new Float32Array(pitchFrameLen);

  let frameIdx = 0;
  for (let pos = 0; pos + frameSize <= samples.length; pos += hopSize) {
    const rms = frameRmsList[frameIdx++];
    const isVoiced = rms >= voiceThreshold;

    // Track syllable modulation peaks for pace estimate
    const highSyllable = rms >= maxRms * 0.34;
    if (highSyllable && !prevAbove) syllablePeaks++;
    prevAbove = highSyllable;

    if (!isVoiced) continue;
    voicedCount++;

    const frame = samples.subarray(pos, pos + frameSize);

    // Zero-crossing rate (rough breathiness / sibilance proxy)
    let zc = 0;
    for (let i = 1; i < frameSize; i++) {
      if ((frame[i] >= 0 && frame[i - 1] < 0) || (frame[i] < 0 && frame[i - 1] >= 0)) {
        zc++;
      }
    }
    zcrAccum += zc / frameSize;

    // Measure LTAS power across speech-critical bands (averaged over +/- 7% sub-tones)
    for (let b = 0; b < VOICE_CLONE_BAND_FREQS.length; b++) {
      const f = VOICE_CLONE_BAND_FREQS[b];
      const p =
        (goertzelPower(frame, sampleRate, f * 0.93, hann) +
          goertzelPower(frame, sampleRate, f, hann) +
          goertzelPower(frame, sampleRate, f * 1.07, hann)) /
        3;
      bandAccum[b] += p;
      centroidNum += f * p;
      centroidDen += p;
    }

    // Run autocorrelation pitch detection on every 2nd voiced frame for speed
    if (voicedCount % 2 === 1 && pitchSamples.length < 180) {
      for (let i = 0; i < pitchFrameLen; i++) {
        pitchFrame[i] = frame[i * pitchDecim];
      }
      const p = estimateFramePitchHz(pitchFrame, pitchRate);
      if (p) pitchSamples.push(p.hz);
    }
  }

  // Fallback if sample was very quiet
  if (voicedCount === 0) {
    return {
      pitchHz: 155,
      bandsDb: new Array(VOICE_CLONE_BAND_FREQS.length).fill(0),
      brightness: 0.5,
      warmth: 0.5,
      breathiness: 0.25,
      paceFactor: 1.0,
      voicedDurationSec: 0,
    };
  }

  const rawDb = Array.from(bandAccum).map((sum) => 10 * Math.log10(sum / voicedCount + 1e-12));
  const meanDb = rawDb.reduce((a, b) => a + b, 0) / rawDb.length;
  const bandsDb = rawDb.map((v) => Math.max(-18, Math.min(18, Number((v - meanDb).toFixed(2)))));

  const pitchHz = pitchSamples.length > 0 ? Math.round(median(pitchSamples)) : 155;
  const centroidHz = centroidDen > 0 ? centroidNum / centroidDen : 1400;
  const brightness = Math.max(0, Math.min(1, (centroidHz - 650) / 2400));

  const lowAvg = (bandsDb[0] + bandsDb[1] + bandsDb[2]) / 3;
  const midAvg = (bandsDb[4] + bandsDb[5] + bandsDb[6]) / 3;
  const warmth = Math.max(0, Math.min(1, 0.5 + (lowAvg - midAvg) / 18));

  const avgZcr = zcrAccum / voicedCount;
  const breathiness = Math.max(0, Math.min(1, (avgZcr - 0.04) / 0.16));

  const voicedDurationSec = Number(((voicedCount * hopSize) / sampleRate).toFixed(2));
  const syllablesPerSec = voicedDurationSec > 0.6 ? syllablePeaks / voicedDurationSec : 3.6;
  // Normal Hindi/English TTS sits around ~3.6 syllables/sec
  const paceFactor = Number(
    Math.max(0.86, Math.min(1.16, 1 + (syllablesPerSec - 3.6) * 0.06)).toFixed(2)
  );

  return {
    pitchHz: Math.max(70, Math.min(360, pitchHz)),
    bandsDb,
    brightness: Number(brightness.toFixed(2)),
    warmth: Number(warmth.toFixed(2)),
    breathiness: Number(breathiness.toFixed(2)),
    paceFactor,
    voicedDurationSec,
  };
}

function describeTone(pitchHz: number, warmth: number, brightness: number): string {
  if (pitchHz < 120) return warmth > 0.55 ? 'Deep Warm' : 'Deep Bass';
  if (pitchHz < 165) return brightness > 0.6 ? 'Clear Male' : 'Warm Male';
  if (pitchHz < 235) return brightness > 0.55 ? 'Crisp Female' : 'Soft Warm';
  return 'High Bright';
}

export async function createClonedVoiceFromBlob(
  blob: Blob,
  rawName: string
): Promise<ClonedVoiceProfile> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      throw new Error('Audio file khaali hai.');
    }
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    if (decoded.duration < 0.8) {
      throw new Error('Kam se kam 1–2 second ka saaf voice sample upload karein.');
    }

    const fp = analyzeAudioBufferFingerprint(decoded);
    if (fp.voicedDurationSec < 0.35) {
      throw new Error('Audio me saaf awaaz nahi mili. Thoda tez aur clear sample dein.');
    }

    const cleanName =
      rawName
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .trim()
        .slice(0, 32) || 'My Voice';

    return {
      id: `vc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      pitchHz: fp.pitchHz,
      bandsDb: fp.bandsDb,
      brightness: fp.brightness,
      warmth: fp.warmth,
      breathiness: fp.breathiness,
      paceFactor: fp.paceFactor,
      sampleDurationSec: fp.voicedDurationSec,
      toneLabel: describeTone(fp.pitchHz, fp.warmth, fp.brightness),
      createdAt: Date.now(),
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/** Combine multiple decoded TTS phrase buffers into one compact buffer for fast LTAS matching */
export function averageFingerprintsFromBuffers(buffers: AudioBuffer[]): AcousticFingerprint | null {
  if (buffers.length === 0) return null;
  const fingerprints = buffers
    .map((buffer) => analyzeAudioBufferFingerprint(buffer))
    .filter((fp) => fp.voicedDurationSec > 0);
  if (fingerprints.length === 0) return null;

  const totalWeight = fingerprints.reduce((sum, fp) => sum + fp.voicedDurationSec, 0);
  const weighted = (pick: (fp: AcousticFingerprint) => number) =>
    fingerprints.reduce((sum, fp) => sum + pick(fp) * fp.voicedDurationSec, 0) / totalWeight;
  const bandsDb = VOICE_CLONE_BAND_FREQS.map((_, index) =>
    Number(weighted((fp) => fp.bandsDb[index]).toFixed(2))
  );

  return {
    pitchHz: Math.round(weighted((fp) => fp.pitchHz)),
    bandsDb,
    brightness: Number(weighted((fp) => fp.brightness).toFixed(2)),
    warmth: Number(weighted((fp) => fp.warmth).toFixed(2)),
    breathiness: Number(weighted((fp) => fp.breathiness).toFixed(2)),
    paceFactor: Number(weighted((fp) => fp.paceFactor).toFixed(2)),
    voicedDurationSec: Number(totalWeight.toFixed(2)),
  };
}

/**
 * Computes the per-band EQ transfer gain (dB) to shift the base TTS timbre
 * toward the cloned speaker's vocal tract spectrum.
 */
export function computeCloneTransferEqDb(
  target: ClonedVoiceProfile,
  source: AcousticFingerprint,
  strength = 0.85
): number[] {
  const k = Math.max(0.2, Math.min(1, strength));
  return VOICE_CLONE_BAND_FREQS.map((_, idx) => {
    const diff = (target.bandsDb[idx] - source.bandsDb[idx]) * k;
    return Number(Math.max(-9.5, Math.min(9.5, diff)).toFixed(2));
  });
}
