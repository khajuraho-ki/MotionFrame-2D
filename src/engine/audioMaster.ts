import type { AnimationScene, BgmMood, StoryShot } from '../types/animation';
import { getSceneShots, getShotStartSeconds, getTotalSceneDuration } from './storyboard';
import { synthesizeEmotionalVoiceBuffer } from './voiceEngine';
import { getClonedVoiceBuffer } from './voiceCloneStore';

export interface MasterAudioResult {
  buffer: AudioBuffer;
  durationSec: number;
  hasVoice: boolean;
  hasBgm: boolean;
  hasSfx: boolean;
}

type ActiveBgmMood = Exclude<BgmMood, 'none' | 'auto'>;

function resolveEffectiveBgmMood(scene: AnimationScene): ActiveBgmMood | 'none' {
  if (scene.bgmMood === 'none') return 'none';
  if (scene.bgmMood && scene.bgmMood !== 'auto') return scene.bgmMood;

  const lower = scene.prompt.toLowerCase();
  if (/(fight|battle|ladai|chase|bhag|superhero|ninja|explosion|blast|rocket|race)/.test(lower)) {
    return 'action';
  }
  if (/(ghost|bhoot|haunted|scary|dar|darr|horror|zombie)/.test(lower)) {
    return 'scary';
  }
  if (/(ro raha|ro rahi|aansu|cry|sad|udaas|hospital|patient|sorry|miss|barish|rain)/.test(lower)) {
    return 'emotional';
  }
  if (/(king|raja|queen|rani|space|treasure|khajana|magic|portal|trophy|champion|epic)/.test(lower)) {
    return 'epic';
  }
  if (/(night|raat|moon|chand|sofa|lamp|coffee|chai|sleep|lofi|chill|study|padh)/.test(lower)) {
    return 'lofi';
  }
  return 'happy';
}

function shotHasSfxCue(shot: StoryShot): boolean {
  if (shot.environment.atmosphere === 'rain' || shot.environment.atmosphere === 'confetti' || shot.environment.atmosphere === 'sparkles') {
    return true;
  }
  return shot.layers.some((l) =>
    ['weather_bolt', 'campfire', 'explosion', 'trophy', 'treasure_chest', 'portal', 'rocket'].includes(
      l.kind
    )
  );
}

interface ChordSpec {
  bass: number;
  notes: number[];
}

interface MoodMusicSpec {
  bpm: number;
  wave: OscillatorType;
  padWave: OscillatorType;
  chords: ChordSpec[];
  percussion: boolean;
  arpeggio: boolean;
  cutoffHz: number;
}

const MOOD_SPECS: Record<ActiveBgmMood, MoodMusicSpec> = {
  happy: {
    bpm: 116,
    wave: 'triangle',
    padWave: 'sine',
    chords: [
      { bass: 130.81, notes: [261.63, 329.63, 392.0, 493.88] }, // Cmaj7
      { bass: 98.0, notes: [246.94, 293.66, 392.0, 493.88] }, // G6
      { bass: 110.0, notes: [220.0, 261.63, 329.63, 392.0] }, // Am7
      { bass: 87.31, notes: [220.0, 261.63, 349.23, 440.0] }, // Fmaj7
    ],
    percussion: true,
    arpeggio: true,
    cutoffHz: 2800,
  },
  emotional: {
    bpm: 74,
    wave: 'sine',
    padWave: 'triangle',
    chords: [
      { bass: 110.0, notes: [220.0, 261.63, 329.63, 440.0] }, // Am
      { bass: 87.31, notes: [220.0, 261.63, 349.23, 440.0] }, // F
      { bass: 130.81, notes: [261.63, 329.63, 392.0, 523.25] }, // C
      { bass: 98.0, notes: [246.94, 293.66, 392.0, 493.88] }, // G
    ],
    percussion: false,
    arpeggio: true,
    cutoffHz: 1800,
  },
  action: {
    bpm: 132,
    wave: 'sawtooth',
    padWave: 'triangle',
    chords: [
      { bass: 82.41, notes: [164.81, 246.94, 329.63, 392.0] }, // Em
      { bass: 65.41, notes: [196.0, 261.63, 329.63, 392.0] }, // C
      { bass: 73.42, notes: [220.0, 293.66, 369.99, 440.0] }, // D
      { bass: 82.41, notes: [196.0, 246.94, 329.63, 493.88] }, // Em
    ],
    percussion: true,
    arpeggio: true,
    cutoffHz: 2200,
  },
  scary: {
    bpm: 66,
    wave: 'sine',
    padWave: 'sawtooth',
    chords: [
      { bass: 73.42, notes: [146.83, 220.0, 261.63, 349.23] }, // Dm7
      { bass: 77.78, notes: [155.56, 233.08, 311.13, 392.0] }, // Eb
      { bass: 69.3, notes: [138.59, 207.65, 293.66, 369.99] }, // Dim tension
      { bass: 73.42, notes: [146.83, 220.0, 277.18, 329.63] }, // Dm(maj7)
    ],
    percussion: false,
    arpeggio: false,
    cutoffHz: 1100,
  },
  epic: {
    bpm: 94,
    wave: 'sawtooth',
    padWave: 'sawtooth',
    chords: [
      { bass: 73.42, notes: [220.0, 293.66, 349.23, 440.0] }, // Dm
      { bass: 58.27, notes: [174.61, 233.08, 293.66, 349.23] }, // Bb
      { bass: 65.41, notes: [196.0, 261.63, 329.63, 392.0] }, // C
      { bass: 73.42, notes: [220.0, 293.66, 349.23, 523.25] }, // Dm9
    ],
    percussion: true,
    arpeggio: true,
    cutoffHz: 1950,
  },
  lofi: {
    bpm: 80,
    wave: 'sine',
    padWave: 'triangle',
    chords: [
      { bass: 87.31, notes: [220.0, 261.63, 329.63, 392.0] }, // Fmaj7
      { bass: 82.41, notes: [196.0, 246.94, 293.66, 392.0] }, // Em7
      { bass: 73.42, notes: [220.0, 261.63, 329.63, 440.0] }, // Dm7
      { bass: 65.41, notes: [196.0, 246.94, 293.66, 329.63] }, // Cmaj9
    ],
    percussion: true,
    arpeggio: false,
    cutoffHz: 1350,
  },
};

function scheduleProceduralBgm(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  mood: ActiveBgmMood,
  durationSec: number
) {
  const spec = MOOD_SPECS[mood];
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = spec.cutoffHz;
  filter.Q.value = 0.8;
  filter.connect(dest);

  const beatSec = 60 / spec.bpm;
  const barSec = beatSec * 2; // 2 beats per chord for lively progression across short videos
  const totalBars = Math.ceil(durationSec / barSec);

  for (let bar = 0; bar < totalBars; bar++) {
    const t0 = bar * barSec;
    if (t0 >= durationSec) break;
    const barEnd = Math.min(durationSec, t0 + barSec);
    const chord = spec.chords[bar % spec.chords.length];

    // Warm Pad Chord
    chord.notes.slice(0, 3).forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.padWave;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.08, Math.min(barEnd, t0 + 0.14));
      gain.gain.setValueAtTime(0.065, Math.max(t0 + 0.15, barEnd - 0.12));
      gain.gain.exponentialRampToValueAtTime(0.0001, barEnd);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(t0);
      osc.stop(barEnd + 0.02);
    });

    // Bass Anchor
    const bassPulses = mood === 'action' || mood === 'epic' ? 4 : 2;
    const pulseStep = barSec / bassPulses;
    for (let p = 0; p < bassPulses; p++) {
      const pt = t0 + p * pulseStep;
      if (pt >= durationSec) break;
      const pEnd = Math.min(durationSec, pt + pulseStep * 0.9);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = mood === 'action' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(chord.bass, pt);
      g.gain.setValueAtTime(0.0001, pt);
      g.gain.linearRampToValueAtTime(mood === 'scary' ? 0.18 : 0.22, pt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, pEnd);
      osc.connect(g);
      g.connect(filter);
      osc.start(pt);
      osc.stop(pEnd + 0.02);
    }

    // Gentle Arpeggio Plucks
    if (spec.arpeggio) {
      const steps = 4;
      const stepDur = barSec / steps;
      for (let s = 0; s < steps; s++) {
        const st = t0 + s * stepDur;
        if (st >= durationSec) break;
        const sEnd = Math.min(durationSec, st + stepDur * 0.85);
        const noteFreq = chord.notes[(bar + s) % chord.notes.length] * (s === 3 ? 1.5 : 1);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = spec.wave;
        osc.frequency.setValueAtTime(noteFreq, st);
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.11, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, sEnd);
        osc.connect(g);
        g.connect(filter);
        osc.start(st);
        osc.stop(sEnd + 0.02);
      }
    }

    // Subtle Beat Pulse
    if (spec.percussion) {
      const kickTimes = [t0, t0 + beatSec];
      kickTimes.forEach((kt) => {
        if (kt >= durationSec - 0.08) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(115, kt);
        osc.frequency.exponentialRampToValueAtTime(42, kt + 0.14);
        g.gain.setValueAtTime(mood === 'lofi' ? 0.16 : 0.24, kt);
        g.gain.exponentialRampToValueAtTime(0.0001, kt + 0.18);
        osc.connect(g);
        g.connect(dest);
        osc.start(kt);
        osc.stop(kt + 0.2);
      });
    }
  }
}

function scheduleShotAmbientSfx(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  shot: StoryShot,
  shotStart: number,
  shotDur: number
) {
  const sr = ctx.sampleRate;
  const end = shotStart + shotDur;

  // Soft rain texture
  if (shot.environment.atmosphere === 'rain') {
    const len = Math.max(1, Math.floor(shotDur * sr));
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.2 * white) / 1.2;
      const env = Math.min(1, i / (sr * 0.2)) * Math.min(1, (len - i) / (sr * 0.25));
      ch[i] = last * env * 0.075;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1350;
    bp.Q.value = 0.7;
    src.connect(bp);
    bp.connect(dest);
    src.start(shotStart);
  }

  // Thunder rumble
  if (shot.layers.some((l) => l.kind === 'weather_bolt')) {
    const thunderLen = Math.floor(Math.min(1.8, shotDur) * sr);
    const buf = ctx.createBuffer(1, thunderLen, sr);
    const ch = buf.getChannelData(0);
    let low = 0;
    for (let i = 0; i < thunderLen; i++) {
      const t = i / sr;
      low = low * 0.96 + (Math.random() * 2 - 1) * 0.04;
      const env = Math.exp(-t * 1.9) * Math.min(1, t * 25);
      ch[i] = low * env * 0.75;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(dest);
    src.start(shotStart + 0.15);
  }

  // Action explosion / clash boom
  if (shot.layers.some((l) => l.kind === 'explosion')) {
    const boomTime = Math.min(end - 0.3, shotStart + shotDur * 0.46);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, boomTime);
    osc.frequency.exponentialRampToValueAtTime(36, boomTime + 0.45);
    g.gain.setValueAtTime(0.28, boomTime);
    g.gain.exponentialRampToValueAtTime(0.0001, boomTime + 0.5);
    osc.connect(g);
    g.connect(dest);
    osc.start(boomTime);
    osc.stop(boomTime + 0.52);
  }

  // Celebration / Sparkle / Magic chime
  if (
    shot.environment.atmosphere === 'confetti' ||
    shot.environment.atmosphere === 'sparkles' ||
    shot.layers.some((l) => ['trophy', 'treasure_chest', 'portal'].includes(l.kind))
  ) {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const ct = shotStart + 0.12 + idx * 0.09;
      if (ct >= end - 0.1) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ct);
      g.gain.setValueAtTime(0.0001, ct);
      g.gain.linearRampToValueAtTime(0.075, ct + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, ct + 0.45);
      osc.connect(g);
      g.connect(dest);
      osc.start(ct);
      osc.stop(ct + 0.48);
    });
  }

  // Rocket / jet whoosh
  if (shot.layers.some((l) => l.kind === 'rocket')) {
    const len = Math.max(1, Math.floor(Math.min(1.6, shotDur) * sr));
    const buf = ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      last = last * 0.88 + (Math.random() * 2 - 1) * 0.12;
      ch[i] = last * Math.sin(t * Math.PI) * 0.12;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(dest);
    src.start(shotStart + 0.08);
  }
}

export async function buildMasterAudioForScene(
  scene: AnimationScene
): Promise<MasterAudioResult | null> {
  const shots = getSceneShots(scene);
  const totalDuration = getTotalSceneDuration(scene);

  // 1. Prefer the saved cloned voice for a single-shot scene; otherwise synthesize TTS.
  const voiceItems: { startSec: number; endSec: number; buffer: AudioBuffer }[] = [];
  const savedClone = shots.length === 1 ? await getClonedVoiceBuffer(scene.id).catch(() => null) : null;
  if (savedClone) voiceItems.push({ startSec: 0, endSec: savedClone.duration, buffer: savedClone });

  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const cfg = shots.length === 1 ? scene.voiceover ?? shot.voiceover : shot.voiceover;
    if (savedClone || !cfg?.enabled || !cfg.text.trim()) continue;

    const shotSceneProxy: AnimationScene = {
      ...scene,
      prompt: shot.prompt,
      layers: shot.layers,
      environment: shot.environment,
      camera: shot.camera,
      duration: shot.duration,
      voiceover: cfg,
    };

    const res = await synthesizeEmotionalVoiceBuffer(cfg, shotSceneProxy);
    // Browser speechSynthesis cannot be rendered into this OfflineAudioContext.
    // Do not mix the synthetic placeholder tone into exported videos as if it were speech.
    if (res && !res.usedOfflineFallback) {
      const startSec = getShotStartSeconds(scene, i);
      voiceItems.push({
        startSec,
        endSec: startSec + res.buffer.duration,
        buffer: res.buffer,
      });
    }
  }

  const resolvedMood = resolveEffectiveBgmMood(scene);
  const hasVoice = voiceItems.length > 0;
  const hasBgm = resolvedMood !== 'none';
  const hasSfx = scene.sfxEnabled !== false && shots.some(shotHasSfxCue);

  if (!hasVoice && !hasBgm && !hasSfx) {
    return null;
  }

  const maxVoiceEnd = voiceItems.reduce((m, v) => Math.max(m, v.endSec), 0);
  const masterDuration = Math.max(totalDuration, maxVoiceEnd > 0 ? Math.min(totalDuration + 4, maxVoiceEnd + 0.25) : 0);
  const sampleRate = voiceItems[0]?.buffer.sampleRate || 44100;

  const offline = new OfflineAudioContext(
    1,
    Math.max(1, Math.ceil(masterDuration * sampleRate)),
    sampleRate
  );

  // Master compressor to keep voice + BGM + SFX clean and distortion-free
  const limiter = offline.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 4;
  limiter.attack.value = 0.005;
  limiter.release.value = 0.15;
  limiter.connect(offline.destination);

  // Mix Voiceover items
  for (const item of voiceItems) {
    const src = offline.createBufferSource();
    src.buffer = item.buffer;
    src.connect(limiter);
    src.start(item.startSec);
  }

  // Mix BGM with Automatic Voice Ducking
  if (resolvedMood !== 'none') {
    const baseBgmGain = Math.min(0.45, Math.max(0.06, scene.bgmVolume ?? 0.22));
    const bgmGain = offline.createGain();
    bgmGain.gain.setValueAtTime(0.001, 0);
    bgmGain.gain.linearRampToValueAtTime(baseBgmGain, Math.min(0.35, masterDuration * 0.2));

    for (const v of voiceItems) {
      const duckIn = Math.max(0, v.startSec - 0.08);
      const duckOut = Math.min(masterDuration - 0.05, v.endSec + 0.22);
      bgmGain.gain.setValueAtTime(baseBgmGain, duckIn);
      bgmGain.gain.linearRampToValueAtTime(baseBgmGain * 0.3, duckIn + 0.12);
      bgmGain.gain.setValueAtTime(baseBgmGain * 0.3, Math.max(duckIn + 0.13, duckOut - 0.18));
      bgmGain.gain.linearRampToValueAtTime(baseBgmGain, duckOut);
    }

    // Gentle fade-out at movie end
    if (masterDuration > 0.6) {
      bgmGain.gain.setValueAtTime(baseBgmGain, masterDuration - 0.45);
      bgmGain.gain.linearRampToValueAtTime(0.001, masterDuration);
    }

    bgmGain.connect(limiter);
    scheduleProceduralBgm(offline, bgmGain, resolvedMood, masterDuration);
  }

  // Mix Scene Ambient SFX
  if (hasSfx) {
    const sfxBus = offline.createGain();
    sfxBus.gain.value = 0.85;
    sfxBus.connect(limiter);

    for (let i = 0; i < shots.length; i++) {
      const shotStart = getShotStartSeconds(scene, i);
      const shotDur = Math.max(2, shots[i].duration || 4);
      scheduleShotAmbientSfx(offline, sfxBus, shots[i], shotStart, shotDur);
    }
  }

  const buffer = await offline.startRendering();
  return {
    buffer,
    durationSec: buffer.duration,
    hasVoice,
    hasBgm,
    hasSfx,
  };
}
