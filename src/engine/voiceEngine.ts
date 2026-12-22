import type {
  AnimationScene,
  VoiceCharacter,
  VoiceEmotion,
  VoiceTrackConfig,
} from '../types/animation';
import {
  VOICE_CLONE_BAND_FREQS,
  averageFingerprintsFromBuffers,
  computeCloneTransferEqDb,
  getClonedVoiceById,
} from './voiceCloner';

export type ResolvedVoiceEmotion = Exclude<VoiceEmotion, 'auto'>;

export interface SubtitleSegment {
  text: string;
  startSec: number;
  endSec: number;
}

export interface SynthesizedVoiceResult {
  buffer: AudioBuffer;
  durationSec: number;
  resolvedEmotion: ResolvedVoiceEmotion;
  resolvedLanguage: 'hi' | 'en';
  subtitleSegments: SubtitleSegment[];
  usedOfflineFallback: boolean;
  appliedCloneName?: string;
}

export const DEFAULT_VOICE_CONFIG: VoiceTrackConfig = {
  enabled: true,
  text: '',
  emotion: 'auto',
  character: 'male',
  language: 'auto',
  pitchShift: 0,
  speed: 1,
  emotionIntensity: 0.85,
  volume: 1,
  showSubtitles: true,
};

const ttsByteCache = new Map<string, ArrayBuffer>();

export function detectVoiceLanguage(
  text: string,
  preference: VoiceTrackConfig['language'] = 'auto'
): 'hi' | 'en' {
  if (preference === 'hi' || preference === 'en') return preference;
  if (/[\u0900-\u097F]/.test(text)) return 'hi';

  const hinglishPattern =
    /\b(main|mai|hum|tum|aap|mera|meri|mere|tera|teri|kya|kyu|kyon|kaise|kahan|hai|hain|ho|tha|thi|raha|rahi|rahe|kar|karo|mat|nahi|nahin|haan|bahut|bohot|aansu|khush|gussa|darr|pyaar|dil|dost|bhai|yaar|ladka|ladki|aadmi|balti|chalo|dekho|bachao|arrey|arey|bhag|rona|hasna|udaas|kahani|zindagi|samay|aur|se|me|mein|par|ko|ka|ki|ke|ne)\b/i;

  return hinglishPattern.test(text) ? 'hi' : 'en';
}

export function detectVoiceEmotion(
  text: string,
  scene?: AnimationScene
): ResolvedVoiceEmotion {
  const lower = `${text} ${scene?.prompt || ''}`.toLowerCase();

  if (
    /(ro raha|ro rahi|rona|aansu|ansu|cry|crying|sob|sobbing|please mat jao|mat chhodo|dil toot|dard|tadap|bilakh|😢|😭)/.test(
      lower
    )
  ) {
    return 'crying';
  }
  if (/(haha|hehe|hahaha|hasna|has raha|hasi|funny|joke|lol|maza aa|😂|🤣)/.test(lower)) {
    return 'laughing';
  }
  if (
    /(gussa|angry|chup|bhag|marunga|nikal|khabardar|bakwas|pagal|nafrat|hate|kyu kiya|chhodunga nahi|😡|🤬)/.test(
      lower
    )
  ) {
    return 'angry';
  }
  if (/(darr|dar lag|bachao|bhoot|monster|scared|help me|khatra|fear|ghost|😱|😨)/.test(lower)) {
    return 'scared';
  }
  if (/(udaas|sad|akela|dukh|miss you|sorry|haar gaya|toot gaya|khamosh|😔|😞)/.test(lower)) {
    return 'sad';
  }
  if (/(dheere|chupke|secret|raaz|shh|whisper|kisi ko mat|🤫)/.test(lower)) {
    return 'whisper';
  }
  if (/(pyaar|ishq|mohabbat|jaan|dil se|love you|tum mere|zindagi ho|❤️|💕)/.test(lower)) {
    return 'romantic';
  }
  if (/(khush|happy|wah|yay|shabash|badhai|awesome|wonderful|jeete|celebrate|🎉|😄)/.test(lower)) {
    return 'happy';
  }
  if (/(kahani|ek samay|hero|superhero|jung|shakti|power|duniya|epic|legend)/.test(lower)) {
    return 'dramatic';
  }

  // Fallback to scene character expression if available
  const charLayer = scene?.layers.find(
    (l) => l.kind === 'character_human' || l.kind === 'animal' || l.kind === 'robot'
  );
  const expr = charLayer?.props.expression;
  if (expr === 'crying') return 'crying';
  if (expr === 'sad') return 'sad';
  if (expr === 'angry') return 'angry';
  if (expr === 'laughing') return 'laughing';
  if (expr === 'scared') return 'scared';
  if (expr === 'happy' || expr === 'excited') return 'happy';

  return 'dramatic';
}

export function resolveVoiceEmotion(
  config: VoiceTrackConfig,
  scene?: AnimationScene
): ResolvedVoiceEmotion {
  if (config.emotion && config.emotion !== 'auto') {
    return config.emotion;
  }
  return detectVoiceEmotion(config.text, scene);
}

interface PhraseSpec {
  text: string;
  pauseAfterSec: number;
  emphasis: number;
}

export function splitEmotionalPhrases(
  rawText: string,
  emotion: ResolvedVoiceEmotion
): PhraseSpec[] {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  // Split on sentence boundaries / ellipsis runs, ignoring punctuation-only fragments
  const rawParts = normalized
    .split(/(?<=[.!?।,…\n])\s+(?=[A-Za-z0-9\u0900-\u097F"'(\[])/)
    .map((p) => p.trim())
    .filter((p) => /[A-Za-z0-9\u0900-\u097F]/.test(p));

  const chunks: string[] = [];
  for (const part of rawParts) {
    if (part.length <= 150) {
      chunks.push(part);
      continue;
    }
    const words = part.split(' ');
    let current = '';
    for (const w of words) {
      if ((current + ' ' + w).trim().length > 150) {
        if (current) chunks.push(current.trim());
        current = w;
      } else {
        current = (current + ' ' + w).trim();
      }
    }
    if (current) chunks.push(current.trim());
  }

  const basePause: Record<ResolvedVoiceEmotion, number> = {
    crying: 0.42,
    sad: 0.48,
    angry: 0.14,
    happy: 0.18,
    laughing: 0.22,
    scared: 0.34,
    romantic: 0.32,
    dramatic: 0.36,
    whisper: 0.34,
  };

  return chunks.map((text, idx) => {
    const hasEllipsis = text.includes('...') || text.includes('…');
    const hasExclaim = text.includes('!');
    const isLast = idx === chunks.length - 1;
    let pauseAfterSec = isLast ? 0.15 : basePause[emotion];
    if (hasEllipsis && !isLast) pauseAfterSec += 0.22;
    return {
      text,
      pauseAfterSec,
      emphasis: hasExclaim ? 1.15 : 1.0,
    };
  });
}

function getCharacterSemitones(character: VoiceCharacter): number {
  switch (character) {
    case 'male':
      return -2.2;
    case 'female':
      return 1.6;
    case 'kid':
      return 4.2;
    case 'narrator':
      return -1.4;
    default:
      return 0;
  }
}

interface EmotionAudioProfile {
  rateFactor: number;
  pitchSemitones: number;
  vibratoHz: number;
  vibratoCents: number;
  ampTremoloHz: number;
  ampTremoloDepth: number;
  droopCents: number;
  liftCents: number;
  gainBoost: number;
  addSobBreath: boolean;
  addLaughBurst: boolean;
  addGaspBreath: boolean;
  addWhisperNoise: boolean;
  echoDelaySec: number;
  echoWet: number;
  driveAmount: number;
  lowpassHz: number;
  highpassHz: number;
  eqFreq: number;
  eqGainDb: number;
}

function getEmotionAudioProfile(
  emotion: ResolvedVoiceEmotion,
  intensity: number
): EmotionAudioProfile {
  const k = Math.min(1, Math.max(0.25, intensity));
  switch (emotion) {
    case 'crying':
      return {
        rateFactor: 0.91,
        pitchSemitones: 1.1 * k,
        vibratoHz: 5.3,
        vibratoCents: 68 * k,
        ampTremoloHz: 5.6,
        ampTremoloDepth: 0.28 * k,
        droopCents: -115 * k,
        liftCents: 0,
        gainBoost: 1.0,
        addSobBreath: true,
        addLaughBurst: false,
        addGaspBreath: false,
        addWhisperNoise: false,
        echoDelaySec: 0.09,
        echoWet: 0.12 * k,
        driveAmount: 0,
        lowpassHz: 4200,
        highpassHz: 110,
        eqFreq: 1400,
        eqGainDb: 3.5 * k,
      };
    case 'sad':
      return {
        rateFactor: 0.85,
        pitchSemitones: -1.4 * k,
        vibratoHz: 3.8,
        vibratoCents: 24 * k,
        ampTremoloHz: 0,
        ampTremoloDepth: 0,
        droopCents: -135 * k,
        liftCents: 0,
        gainBoost: 0.92,
        addSobBreath: true,
        addLaughBurst: false,
        addGaspBreath: false,
        addWhisperNoise: false,
        echoDelaySec: 0.12,
        echoWet: 0.14 * k,
        driveAmount: 0,
        lowpassHz: 3100,
        highpassHz: 90,
        eqFreq: 350,
        eqGainDb: 2.5 * k,
      };
    case 'angry':
      return {
        rateFactor: 1.12,
        pitchSemitones: -0.6 * k,
        vibratoHz: 7.5,
        vibratoCents: 18 * k,
        ampTremoloHz: 0,
        ampTremoloDepth: 0,
        droopCents: 0,
        liftCents: 75 * k,
        gainBoost: 1.25,
        addSobBreath: false,
        addLaughBurst: false,
        addGaspBreath: false,
        addWhisperNoise: false,
        echoDelaySec: 0,
        echoWet: 0,
        driveAmount: 18 * k,
        lowpassHz: 8500,
        highpassHz: 120,
        eqFreq: 2500,
        eqGainDb: 5.5 * k,
      };
    case 'happy':
      return {
        rateFactor: 1.08,
        pitchSemitones: 1.9 * k,
        vibratoHz: 4.5,
        vibratoCents: 25 * k,
        ampTremoloHz: 0,
        ampTremoloDepth: 0,
        droopCents: 0,
        liftCents: 115 * k,
        gainBoost: 1.08,
        addSobBreath: false,
        addLaughBurst: false,
        addGaspBreath: false,
        addWhisperNoise: false,
        echoDelaySec: 0.08,
        echoWet: 0.08,
        driveAmount: 0,
        lowpassHz: 10000,
        highpassHz: 110,
        eqFreq: 3600,
        eqGainDb: 4.5 * k,
      };
    case 'laughing':
      return {
        rateFactor: 1.1,
        pitchSemitones: 2.3 * k,
        vibratoHz: 6.2,
        vibratoCents: 52 * k,
        ampTremoloHz: 6.5,
        ampTremoloDepth: 0.24 * k,
        droopCents: 0,
        liftCents: 130 * k,
        gainBoost: 1.08,
        addSobBreath: false,
        addLaughBurst: true,
        addGaspBreath: false,
        addWhisperNoise: false,
        echoDelaySec: 0.08,
        echoWet: 0.1,
        driveAmount: 0,
        lowpassHz: 9500,
        highpassHz: 120,
        eqFreq: 3200,
        eqGainDb: 4 * k,
      };
    case 'scared':
      return {
        rateFactor: 1.09,
        pitchSemitones: 2.1 * k,
        vibratoHz: 8.6,
        vibratoCents: 75 * k,
        ampTremoloHz: 8.4,
        ampTremoloDepth: 0.32 * k,
        droopCents: 0,
        liftCents: 85 * k,
        gainBoost: 1.02,
        addSobBreath: false,
        addLaughBurst: false,
        addGaspBreath: true,
        addWhisperNoise: false,
        echoDelaySec: 0.14,
        echoWet: 0.22 * k,
        driveAmount: 0,
        lowpassHz: 6500,
        highpassHz: 220,
        eqFreq: 2100,
        eqGainDb: 4 * k,
      };
    case 'romantic':
      return {
        rateFactor: 0.9,
        pitchSemitones: -0.4 * k,
        vibratoHz: 3.4,
        vibratoCents: 18 * k,
        ampTremoloHz: 0,
        ampTremoloDepth: 0,
        droopCents: -30 * k,
        liftCents: 35 * k,
        gainBoost: 0.96,
        addSobBreath: false,
        addLaughBurst: false,
        addGaspBreath: false,
        addWhisperNoise: false,
        echoDelaySec: 0.14,
        echoWet: 0.16 * k,
        driveAmount: 0,
        lowpassHz: 4800,
        highpassHz: 90,
        eqFreq: 320,
        eqGainDb: 3.5 * k,
      };
    case 'whisper':
      return {
        rateFactor: 0.89,
        pitchSemitones: 0.4 * k,
        vibratoHz: 4.0,
        vibratoCents: 15 * k,
        ampTremoloHz: 0,
        ampTremoloDepth: 0,
        droopCents: -25 * k,
        liftCents: 0,
        gainBoost: 0.78,
        addSobBreath: false,
        addLaughBurst: false,
        addGaspBreath: false,
        addWhisperNoise: true,
        echoDelaySec: 0.07,
        echoWet: 0.1,
        driveAmount: 0,
        lowpassHz: 6200,
        highpassHz: 540,
        eqFreq: 3800,
        eqGainDb: 5 * k,
      };
    case 'dramatic':
    default:
      return {
        rateFactor: 0.94,
        pitchSemitones: -1.2 * k,
        vibratoHz: 3.2,
        vibratoCents: 14 * k,
        ampTremoloHz: 0,
        ampTremoloDepth: 0,
        droopCents: -40 * k,
        liftCents: 40 * k,
        gainBoost: 1.15,
        addSobBreath: false,
        addLaughBurst: false,
        addGaspBreath: false,
        addWhisperNoise: false,
        echoDelaySec: 0.18,
        echoWet: 0.18 * k,
        driveAmount: 6 * k,
        lowpassHz: 7500,
        highpassHz: 80,
        eqFreq: 190,
        eqGainDb: 4.5 * k,
      };
  }
}

async function fetchPhraseTtsBytes(text: string, lang: 'hi' | 'en'): Promise<ArrayBuffer | null> {
  const key = `${lang}:${text}`;
  const cached = ttsByteCache.get(key);
  if (cached) return cached.slice(0);

  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang }),
    });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0) return null;
    ttsByteCache.set(key, buf.slice(0));
    return buf;
  } catch {
    return null;
  }
}

function createDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const nSamples = 1024;
  const buffer = new ArrayBuffer(nSamples * 4);
  const curve = new Float32Array(buffer);
  const deg = Math.PI / 180;
  for (let i = 0; i < nSamples; ++i) {
    const x = (i * 2) / nSamples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function createSobBreathBuffer(ctx: BaseAudioContext, pitchFactor: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const dur = 0.28;
  const buf = ctx.createBuffer(1, Math.floor(sr * dur), sr);
  const ch = buf.getChannelData(0);
  // Two-pulse breathy sob/sniff envelope + soft vocal glottal undertone
  let lastNoise = 0;
  for (let i = 0; i < ch.length; i++) {
    const t = i / sr;
    const white = Math.random() * 2 - 1;
    lastNoise = (lastNoise + 0.12 * white) / 1.12; // pink-ish breath
    const env =
      Math.sin(Math.min(1, t / dur) * Math.PI) *
      (0.55 + 0.45 * Math.sin((t / dur) * Math.PI * 2));
    const vocalTone = Math.sin(2 * Math.PI * (240 * pitchFactor) * t) * 0.14;
    ch[i] = (lastNoise * 0.42 + vocalTone) * env * 0.22;
  }
  return buf;
}

function createGaspBreathBuffer(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const dur = 0.22;
  const buf = ctx.createBuffer(1, Math.floor(sr * dur), sr);
  const ch = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < ch.length; i++) {
    const t = i / sr;
    const white = Math.random() * 2 - 1;
    last = (last + 0.25 * white) / 1.25;
    const env = Math.pow(Math.sin((t / dur) * Math.PI), 0.7);
    ch[i] = last * env * 0.26;
  }
  return buf;
}

function createLaughBurstBuffer(ctx: BaseAudioContext, pitchFactor: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const dur = 0.56;
  const buf = ctx.createBuffer(1, Math.floor(sr * dur), sr);
  const ch = buf.getChannelData(0);
  const syllables = 3;
  for (let i = 0; i < ch.length; i++) {
    const t = i / sr;
    const sylPhase = (t / dur) * syllables;
    const local = sylPhase - Math.floor(sylPhase);
    const sylEnv = Math.sin(local * Math.PI) * (1 - (t / dur) * 0.35);
    const f0 = 210 * pitchFactor * (1.12 - local * 0.18 - (t / dur) * 0.15);
    const harmonic =
      Math.sin(2 * Math.PI * f0 * t) * 0.55 +
      Math.sin(2 * Math.PI * f0 * 2 * t) * 0.28 +
      Math.sin(2 * Math.PI * f0 * 3 * t) * 0.12;
    const breath = (Math.random() * 2 - 1) * 0.18;
    ch[i] = (harmonic * 0.35 + breath) * sylEnv * 0.26;
  }
  return buf;
}

function createOfflineSpeechFallbackBuffer(
  ctx: BaseAudioContext,
  text: string,
  emotion: ResolvedVoiceEmotion,
  pitchFactor: number
): AudioBuffer {
  const sr = ctx.sampleRate;
  const words = Math.max(1, text.split(/\s+/).length);
  const dur = Math.min(3.5, Math.max(0.7, words * 0.32));
  const buf = ctx.createBuffer(1, Math.floor(sr * dur), sr);
  const ch = buf.getChannelData(0);
  const baseF0 = 155 * pitchFactor;
  const syllables = Math.max(2, Math.round(words * 1.6));

  for (let i = 0; i < ch.length; i++) {
    const t = i / sr;
    const pos = (t / dur) * syllables;
    const local = pos - Math.floor(pos);
    const env = Math.sin(local * Math.PI);
    const emotionBend =
      emotion === 'crying' || emotion === 'sad'
        ? -25 * (t / dur)
        : emotion === 'happy' || emotion === 'laughing'
          ? 28 * Math.sin(pos * Math.PI)
          : 0;
    const f0 = baseF0 + emotionBend + Math.sin(2 * Math.PI * 3.5 * t) * 8;
    const sig =
      Math.sin(2 * Math.PI * f0 * t) * 0.5 +
      Math.sin(2 * Math.PI * f0 * 2 * t) * 0.3 +
      Math.sin(2 * Math.PI * f0 * 3 * t) * 0.15;
    ch[i] = sig * env * 0.22;
  }
  return buf;
}

function trimBufferSilence(ctx: BaseAudioContext, input: AudioBuffer): AudioBuffer {
  const ch = input.getChannelData(0);
  const threshold = 0.008;
  let start = 0;
  let end = ch.length - 1;
  while (start < end && Math.abs(ch[start]) < threshold) start++;
  while (end > start && Math.abs(ch[end]) < threshold) end--;

  const pad = Math.floor(input.sampleRate * 0.025);
  start = Math.max(0, start - pad);
  end = Math.min(ch.length - 1, end + pad);

  const length = Math.max(1, end - start + 1);
  const out = ctx.createBuffer(input.numberOfChannels, length, input.sampleRate);
  for (let c = 0; c < input.numberOfChannels; c++) {
    const src = input.getChannelData(c);
    out.getChannelData(c).set(src.subarray(start, end + 1));
  }
  return out;
}

export async function synthesizeEmotionalVoiceBuffer(
  config: VoiceTrackConfig,
  scene?: AnimationScene
): Promise<SynthesizedVoiceResult | null> {
  const trimmedText = config.text.trim();
  if (!trimmedText) return null;

  const resolvedEmotion = resolveVoiceEmotion(config, scene);
  const resolvedLanguage = detectVoiceLanguage(trimmedText, config.language);
  const phrases = splitEmotionalPhrases(trimmedText, resolvedEmotion);
  if (phrases.length === 0) return null;

  const profile = getEmotionAudioProfile(resolvedEmotion, config.emotionIntensity);
  const clonedVoice = getClonedVoiceById(config.clonedVoiceId);
  const cloneStrength = Math.max(0.2, Math.min(1, config.cloneStrength ?? 0.85));

  const charSemitones = clonedVoice ? 0 : getCharacterSemitones(config.character);
  const preliminarySemitones = charSemitones + config.pitchShift + profile.pitchSemitones;

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = new AudioCtx();
  const sampleRate = decodeCtx.sampleRate;

  let usedOfflineFallback = false;
  const decodedPhrases: { buffer: AudioBuffer; phrase: PhraseSpec }[] = [];

  try {
    for (const phrase of phrases) {
      const mp3Bytes = await fetchPhraseTtsBytes(phrase.text, resolvedLanguage);
      if (mp3Bytes) {
        try {
          const rawDecoded = await decodeCtx.decodeAudioData(mp3Bytes);
          const trimmed = trimBufferSilence(decodeCtx, rawDecoded);
          decodedPhrases.push({ buffer: trimmed, phrase });
          continue;
        } catch {
          // Fall through to fallback buffer
        }
      }
      usedOfflineFallback = true;
      decodedPhrases.push({
        buffer: createOfflineSpeechFallbackBuffer(
          decodeCtx,
          phrase.text,
          resolvedEmotion,
          Math.pow(2, preliminarySemitones / 12)
        ),
        phrase,
      });
    }
  } finally {
    await decodeCtx.close().catch(() => {});
  }

  // Measure real TTS base fingerprint and compute exact pitch + 10-band timbre transfer
  let clonePitchOffset = 0;
  let cloneEqGainsDb: number[] | null = null;
  let cloneBreathBoostDb = 0;
  let cloneWarmthDrive = 0;
  let clonePaceBlend = 1;

  if (clonedVoice && !usedOfflineFallback) {
    const ttsFp = averageFingerprintsFromBuffers(decodedPhrases.map((d) => d.buffer));
    if (ttsFp) {
      const rawSemis = 12 * Math.log2(clonedVoice.pitchHz / Math.max(70, ttsFp.pitchHz));
      clonePitchOffset = Math.max(-8.5, Math.min(8.5, rawSemis * cloneStrength));
      cloneEqGainsDb = computeCloneTransferEqDb(clonedVoice, ttsFp, cloneStrength);
      cloneBreathBoostDb = Math.max(
        -3,
        Math.min(5.5, (clonedVoice.breathiness - ttsFp.breathiness) * 9 * cloneStrength)
      );
      cloneWarmthDrive = Math.max(
        0,
        (clonedVoice.warmth - ttsFp.warmth) * 14 * cloneStrength
      );
      clonePaceBlend = 1 + (clonedVoice.paceFactor - 1) * cloneStrength * 0.7;
    }
  }

  const totalSemitones =
    charSemitones +
    clonePitchOffset +
    config.pitchShift +
    profile.pitchSemitones * (clonedVoice ? 0.75 : 1);

  const targetSpeed = config.speed * clonePaceBlend;
  // Balance playbackRate so pitch matches target speaker + emotion while keeping speed natural
  const pitchRatio = Math.pow(2, totalSemitones / 12);
  const clampedRate = Math.min(
    1.45,
    Math.max(0.7, targetSpeed * profile.rateFactor * Math.pow(pitchRatio, clonedVoice ? 0.28 : 0.35))
  );
  // Remaining pitch adjustment goes into detune (cents) for natural timbre matching!
  const remainingPitchSemitones =
    totalSemitones - 12 * Math.log2(clampedRate / (targetSpeed * profile.rateFactor));
  const baseDetuneCents = Math.max(-850, Math.min(850, remainingPitchSemitones * 100));

  // Schedule exact phrase start/end times
  const subtitleSegments: SubtitleSegment[] = [];
  let cursor = profile.addGaspBreath ? 0.24 : 0.08;
  const schedule: {
    buffer: AudioBuffer;
    phrase: PhraseSpec;
    startSec: number;
    durationSec: number;
  }[] = [];

  for (let i = 0; i < decodedPhrases.length; i++) {
    const item = decodedPhrases[i];
    const effectiveDur = item.buffer.duration / clampedRate;
    const startSec = cursor;
    const endSec = startSec + effectiveDur;
    schedule.push({
      buffer: item.buffer,
      phrase: item.phrase,
      startSec,
      durationSec: effectiveDur,
    });
    subtitleSegments.push({
      text: item.phrase.text,
      startSec,
      endSec,
    });
    cursor = endSec + item.phrase.pauseAfterSec;
    if (profile.addLaughBurst && i === decodedPhrases.length - 1) {
      cursor += 0.45;
    }
  }

  const totalDurationSec = Math.max(0.6, cursor + 0.25);
  const offline = new OfflineAudioContext(
    1,
    Math.ceil(totalDurationSec * sampleRate),
    sampleRate
  );

  // Master EQ + Dynamics + Optional Grit + Optional Echo
  const highpass = offline.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = profile.highpassHz;

  const lowpass = offline.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = profile.lowpassHz;

  const eq = offline.createBiquadFilter();
  eq.type = 'peaking';
  eq.frequency.value = profile.eqFreq;
  eq.Q.value = 1.1;
  eq.gain.value = profile.eqGainDb;

  const compressor = offline.createDynamicsCompressor();
  compressor.threshold.value = resolvedEmotion === 'angry' ? -22 : -16;
  compressor.ratio.value = resolvedEmotion === 'angry' ? 6 : 3.2;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.16;

  const masterGain = offline.createGain();
  masterGain.gain.value = Math.min(1.4, Math.max(0.15, config.volume * profile.gainBoost));

  highpass.connect(lowpass);
  lowpass.connect(eq);

  let tailInput: AudioNode = eq;

  // Apply 10-band formant/timbre spectral EQ transfer when a cloned voice is active
  if (cloneEqGainsDb) {
    for (let b = 0; b < VOICE_CLONE_BAND_FREQS.length; b++) {
      const gainDb = cloneEqGainsDb[b];
      if (Math.abs(gainDb) < 0.25) continue;
      const bandFilter = offline.createBiquadFilter();
      bandFilter.type = 'peaking';
      bandFilter.frequency.value = VOICE_CLONE_BAND_FREQS[b];
      bandFilter.Q.value = 1.65;
      bandFilter.gain.value = gainDb;
      tailInput.connect(bandFilter);
      tailInput = bandFilter;
    }
    if (Math.abs(cloneBreathBoostDb) >= 0.4) {
      const airShelf = offline.createBiquadFilter();
      airShelf.type = 'highshelf';
      airShelf.frequency.value = 5200;
      airShelf.gain.value = cloneBreathBoostDb;
      tailInput.connect(airShelf);
      tailInput = airShelf;
    }
  }

  const totalDrive = profile.driveAmount + cloneWarmthDrive;
  if (totalDrive > 0.5) {
    const shaper = offline.createWaveShaper();
    shaper.curve = createDistortionCurve(totalDrive);
    shaper.oversample = '2x';
    tailInput.connect(shaper);
    tailInput = shaper;
  }

  tailInput.connect(compressor);
  compressor.connect(masterGain);

  if (profile.echoDelaySec > 0 && profile.echoWet > 0) {
    const delay = offline.createDelay(1.0);
    delay.delayTime.value = profile.echoDelaySec;
    const wetGain = offline.createGain();
    wetGain.gain.value = profile.echoWet;
    const delayFilter = offline.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2400;
    compressor.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(wetGain);
    wetGain.connect(masterGain);
  }

  masterGain.connect(offline.destination);

  // Optional nervous gasp before scared speech
  if (profile.addGaspBreath) {
    const gaspSrc = offline.createBufferSource();
    gaspSrc.buffer = createGaspBreathBuffer(offline);
    gaspSrc.connect(highpass);
    gaspSrc.start(0.02);
  }

  // Render each phrase with dynamic pitch contour, vibrato, and emotional breath/laugh cues
  for (let i = 0; i < schedule.length; i++) {
    const entry = schedule[i];
    const src = offline.createBufferSource();
    src.buffer = entry.buffer;
    src.playbackRate.value = clampedRate;

    const phraseGain = offline.createGain();
    phraseGain.gain.setValueAtTime(entry.phrase.emphasis, entry.startSec);

    // Expressive pitch contour over the phrase duration
    src.detune.setValueAtTime(baseDetuneCents, entry.startSec);
    if (profile.droopCents !== 0) {
      src.detune.linearRampToValueAtTime(
        baseDetuneCents + profile.droopCents,
        entry.startSec + entry.durationSec
      );
    } else if (profile.liftCents !== 0) {
      const mid = entry.startSec + entry.durationSec * 0.55;
      src.detune.linearRampToValueAtTime(baseDetuneCents + profile.liftCents, mid);
      src.detune.linearRampToValueAtTime(
        baseDetuneCents + profile.liftCents * 0.45,
        entry.startSec + entry.durationSec
      );
    }

    // Emotional vibrato LFO (crying tremble, scared jitter, laugh bounce)
    if (profile.vibratoCents > 0 && profile.vibratoHz > 0) {
      const vibOsc = offline.createOscillator();
      const vibGain = offline.createGain();
      vibOsc.type = 'sine';
      vibOsc.frequency.value = profile.vibratoHz;
      vibGain.gain.value = profile.vibratoCents;
      vibOsc.connect(vibGain);
      vibGain.connect(src.detune);
      vibOsc.start(entry.startSec);
      vibOsc.stop(entry.startSec + entry.durationSec + 0.05);
    }

    // Amplitude tremolo (crying sobbing catch, scared quiver)
    if (profile.ampTremoloDepth > 0 && profile.ampTremoloHz > 0) {
      const ampOsc = offline.createOscillator();
      const ampDepth = offline.createGain();
      ampOsc.type = 'sine';
      ampOsc.frequency.value = profile.ampTremoloHz;
      ampDepth.gain.value = profile.ampTremoloDepth;
      ampOsc.connect(ampDepth);
      ampDepth.connect(phraseGain.gain);
      ampOsc.start(entry.startSec);
      ampOsc.stop(entry.startSec + entry.durationSec + 0.05);
    }

    // Breathy whisper layer tracking phrase envelope
    if (profile.addWhisperNoise) {
      const noiseBuf = offline.createBuffer(
        1,
        Math.ceil(entry.durationSec * sampleRate),
        sampleRate
      );
      const nCh = noiseBuf.getChannelData(0);
      for (let s = 0; s < nCh.length; s++) {
        const env = Math.sin((s / nCh.length) * Math.PI);
        nCh[s] = (Math.random() * 2 - 1) * 0.07 * env;
      }
      const nSrc = offline.createBufferSource();
      nSrc.buffer = noiseBuf;
      nSrc.connect(highpass);
      nSrc.start(entry.startSec);
    }

    src.connect(phraseGain);
    phraseGain.connect(highpass);
    src.start(entry.startSec);

    // Sob/sigh breath between phrases for crying & sad
    if (profile.addSobBreath && i < schedule.length - 1) {
      const sobStart = entry.startSec + entry.durationSec + 0.05;
      const sobSrc = offline.createBufferSource();
      sobSrc.buffer = createSobBreathBuffer(offline, Math.pow(2, totalSemitones / 12));
      sobSrc.connect(highpass);
      sobSrc.start(sobStart);
    }

    // Playful laugh burst after laughing phrases
    if (profile.addLaughBurst && i === schedule.length - 1) {
      const laughStart = entry.startSec + entry.durationSec + 0.04;
      const laughSrc = offline.createBufferSource();
      laughSrc.buffer = createLaughBurstBuffer(offline, Math.pow(2, totalSemitones / 12));
      laughSrc.connect(highpass);
      laughSrc.start(laughStart);
    }
  }

  const renderedBuffer = await offline.startRendering();
  return {
    buffer: renderedBuffer,
    durationSec: renderedBuffer.duration,
    resolvedEmotion,
    resolvedLanguage,
    subtitleSegments,
    usedOfflineFallback,
    appliedCloneName: clonedVoice?.name,
  };
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataByteSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataByteSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataByteSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, 'data');
  view.setUint32(40, dataByteSize, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export function speakWithBrowserFallback(
  text: string,
  emotion: ResolvedVoiceEmotion,
  character: VoiceCharacter,
  language: 'hi' | 'en',
  clonedVoiceId?: string,
  cloneStrength = 0.85,
  speed = 1,
  onEnd?: () => void
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const preferredVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith(language === 'hi' ? 'hi-in' : 'en-in')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(language));
  if (preferredVoice) utter.voice = preferredVoice;
  utter.lang = language === 'hi' ? 'hi-IN' : 'en-IN';

  const charPitch = character === 'kid' ? 1.45 : character === 'female' ? 1.2 : character === 'male' ? 0.85 : 0.92;
  const emotionPitch =
    emotion === 'crying' || emotion === 'scared'
      ? 1.15
      : emotion === 'sad'
        ? 0.85
        : emotion === 'happy' || emotion === 'laughing'
          ? 1.2
          : 1.0;
  const clone = getClonedVoiceById(clonedVoiceId);
  const strength = Math.max(0, Math.min(1, cloneStrength));
  const clonePitchRatio = clone ? Math.pow(clone.pitchHz / 155, strength) : 1;
  utter.pitch = Math.min(2, Math.max(0.5, charPitch * emotionPitch * clonePitchRatio));
  const emotionRate =
    emotion === 'crying' || emotion === 'sad'
      ? 0.82
      : emotion === 'angry' || emotion === 'scared'
        ? 1.12
        : 1.0;
  const clonePace = clone ? 1 + (clone.paceFactor - 1) * strength : 1;
  utter.rate = Math.min(1.6, Math.max(0.6, speed * emotionRate * clonePace));
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
}

export function getActiveSubtitleText(
  voiceover: VoiceTrackConfig | undefined,
  elapsedSec: number
): string | null {
  if (!voiceover?.enabled || !voiceover.showSubtitles) return null;
  const clean = voiceover.text.trim();
  if (!clean) return null;

  const emotion = detectVoiceEmotion(clean);
  const phrases = splitEmotionalPhrases(clean, emotion);
  if (phrases.length === 0) return null;

  // Estimate proportional timing across total speaking window
  const totalChars = phrases.reduce((sum, p) => sum + Math.max(6, p.text.length), 0);
  const approxSpeechWindow = Math.max(2.4, Math.min(12, totalChars * 0.068 / (voiceover.speed || 1)));
  if (elapsedSec > approxSpeechWindow + 0.6) return null;

  let acc = 0;
  for (const p of phrases) {
    const share = (Math.max(6, p.text.length) / totalChars) * approxSpeechWindow;
    if (elapsedSec >= acc && elapsedSec <= acc + share + 0.15) {
      return p.text;
    }
    acc += share;
  }
  return phrases[phrases.length - 1].text;
}
