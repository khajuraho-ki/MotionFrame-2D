import type {
  AnimationScene,
  AspectRatio,
  AtmosphereEffect,
  BgmMood,
  GroundStyle,
  StoryShot,
  VisualStyle,
  VoiceEmotion,
} from '../types/animation';
import { generateSceneFromPrompt, splitPromptIntoStoryBeats } from './promptParser';
import { polishSceneQuality } from './sceneQualityDoctor';
import {
  applyUnlimitedLocalEdit,
  enrichSceneWithTrainedVectors,
  learnFromAiScene,
} from './trainedBrain';

export interface LocalLlmProgress {
  phase: 'idle' | 'loading' | 'generating' | 'ready';
  progress: number;
  device?: 'webgpu' | 'wasm';
}

interface PendingTask {
  resolve: (val: { text?: string; ready?: boolean; device?: 'webgpu' | 'wasm' }) => void;
  reject: (err: Error) => void;
  onProgress?: (info: LocalLlmProgress) => void;
}

interface LocalPlanShot {
  title?: string;
  sceneEn?: string;
  groundStyle?: string;
  timeOfDay?: string;
  atmosphere?: string;
  callout?: string;
  voiceover?: string;
  voiceEmotion?: string;
  duration?: number;
}

interface LocalPlan {
  title?: string;
  visualStyle?: string;
  bgmMood?: string;
  shots?: LocalPlanShot[];
}

interface LocalEditPlan {
  commandEn?: string;
  timeOfDay?: string;
  atmosphere?: string;
  callout?: string;
}

let worker: Worker | null = null;
let modelLoaded = false;
const pending = new Map<string, PendingTask>();

const VALID_GROUNDS = new Set<GroundStyle>([
  'none',
  'hills',
  'city',
  'ocean',
  'grass',
  'space',
  'floor',
  'desert',
  'clouds',
]);
const VALID_ATMO = new Set<AtmosphereEffect>([
  'none',
  'stars',
  'rain',
  'snow',
  'sakura',
  'sparkles',
  'fireflies',
  'bubbles',
  'speedlines',
  'leaves',
  'confetti',
]);
const VALID_STYLES = new Set<VisualStyle>([
  'cartoon',
  'cinematic',
  'anime',
  'neon',
  'vintage',
  'storybook',
]);
const VALID_BGM = new Set<BgmMood>(['none', 'auto', 'happy', 'emotional', 'action', 'scary', 'epic', 'lofi']);
const VALID_EMOTIONS = new Set<VoiceEmotion>([
  'auto',
  'crying',
  'happy',
  'angry',
  'sad',
  'laughing',
  'scared',
  'romantic',
  'dramatic',
  'whisper',
]);

function ensureWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../workers/localLlmWorker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent) => {
      const { id, type, data, error, progress, status, device } = event.data || {};
      const task = pending.get(id);
      if (!task) return;

      if (type === 'progress' || type === 'status') {
        task.onProgress?.({
          phase: status === 'generating' ? 'generating' : 'loading',
          progress: typeof progress === 'number' ? progress : 0,
          device,
        });
        return;
      }

      pending.delete(id);
      if (type === 'error') {
        task.reject(new Error(typeof error === 'string' ? error : 'Browser AI error.'));
        return;
      }
      modelLoaded = true;
      task.onProgress?.({ phase: 'ready', progress: 100, device: data?.device });
      task.resolve(data || {});
    };
    worker.onerror = () => {
      for (const [, task] of pending.entries()) {
        task.reject(new Error('Browser AI worker failed to initialize.'));
      }
      pending.clear();
    };
  }
  return worker;
}

function runWorkerTask(
  type: 'warmup' | 'plan' | 'edit',
  prompt: string,
  onProgress?: (info: LocalLlmProgress) => void
): Promise<{ text?: string; ready?: boolean; device?: 'webgpu' | 'wasm' }> {
  const id = `llm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const w = ensureWorker();
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    w.postMessage({ id, type, prompt });
  });
}

function extractJson<T>(raw: string): T | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function isLocalLlmLoaded(): boolean {
  return modelLoaded;
}

export function applyTimeOfDayToEnv(
  env: AnimationScene['environment'],
  timeOfDay?: string
): AnimationScene['environment'] {
  if (timeOfDay === 'night') {
    return {
      ...env,
      skyTop: '#090D1A',
      skyBottom: '#1E293B',
      celestialType: 'moon',
      celestialColor: '#F8FAFC',
      atmosphere: env.atmosphere === 'none' ? 'stars' : env.atmosphere,
    };
  }
  if (timeOfDay === 'evening') {
    return {
      ...env,
      skyTop: '#7C2D12',
      skyBottom: '#FDBA74',
      celestialType: 'sun',
      celestialY: 36,
      celestialColor: '#FB923C',
    };
  }
  if (timeOfDay === 'morning') {
    return {
      ...env,
      skyTop: '#38BDF8',
      skyBottom: '#FEF3C7',
      celestialType: 'sun',
      celestialY: 26,
      celestialColor: '#FDE047',
    };
  }
  if (timeOfDay === 'day') {
    return {
      ...env,
      skyTop: '#38BDF8',
      skyBottom: '#E0F2FE',
      celestialType: 'sun',
      celestialY: 18,
      celestialColor: '#FDE047',
    };
  }
  return env;
}

interface CompactPlan {
  sceneEn?: string;
  ground?: string;
  groundStyle?: string;
  time?: string;
  timeOfDay?: string;
  atmo?: string;
  atmosphere?: string;
  callout?: string;
  emotion?: string;
  style?: string;
  visualStyle?: string;
  title?: string;
}

interface CompactEditPlan {
  cmd?: string;
  commandEn?: string;
  time?: string;
  timeOfDay?: string;
  atmo?: string;
  atmosphere?: string;
  callout?: string;
}

export async function generateSceneWithBrowserLlm(
  prompt: string,
  options: {
    aspectRatio: AspectRatio;
    duration?: number;
    autoVoice?: boolean;
    sfxEnabled?: boolean;
    showTitleHook?: boolean;
  },
  onProgress?: (info: LocalLlmProgress) => void
): Promise<AnimationScene> {
  const res = await runWorkerTask('plan', prompt, onProgress);
  const plan = extractJson<CompactPlan>(res.text || '');

  const rawBeats = splitPromptIntoStoryBeats(prompt);
  const beats = rawBeats.length > 0 ? rawBeats.slice(0, 6) : [prompt];
  const groundPref = plan?.ground || plan?.groundStyle;
  const timePref = plan?.time || plan?.timeOfDay;
  const atmoPref = plan?.atmo || plan?.atmosphere;
  const stylePref = (plan?.style || plan?.visualStyle) as VisualStyle | undefined;
  const emotionPref = (plan?.emotion as VoiceEmotion) || 'auto';
  const calloutPref = typeof plan?.callout === 'string' ? plan.callout.trim().slice(0, 60) : '';

  const builtShots: StoryShot[] = beats.map((beat, idx) => {
    const useLlmEn = beats.length === 1 && plan?.sceneEn;
    const mergedPrompt = useLlmEn ? `${beat}. ${plan!.sceneEn}`.trim() : beat;
    const dur = Math.max(3, Math.min(10, Math.round(options.duration || 5)));

    const baseScene = generateSceneFromPrompt(mergedPrompt, options.aspectRatio, dur);
    const enriched = enrichSceneWithTrainedVectors(baseScene, mergedPrompt);

    let nextEnv = applyTimeOfDayToEnv(enriched.environment, idx === beats.length - 1 ? timePref : undefined);
    if (beats.length === 1 && groundPref && VALID_GROUNDS.has(groundPref as GroundStyle)) {
      nextEnv = { ...nextEnv, groundStyle: groundPref as GroundStyle };
    }
    if (atmoPref && VALID_ATMO.has(atmoPref as AtmosphereEffect) && atmoPref !== 'none') {
      nextEnv = { ...nextEnv, atmosphere: atmoPref as AtmosphereEffect, atmosphereIntensity: 0.72 };
    }

    const nextLayers = [...enriched.layers];
    if (
      idx === 0 &&
      calloutPref &&
      !nextLayers.some((l) => l.kind === 'speech_bubble' && l.props.text?.includes(calloutPref))
    ) {
      nextLayers.push({
        id: `llm_callout_${idx}_${Date.now()}`,
        name: calloutPref.slice(0, 24),
        kind: 'speech_bubble',
        visible: true,
        zIndex: 20,
        size: 18,
        flipX: false,
        props: { primaryColor: '#FFFFFF', secondaryColor: '#0F172A', text: calloutPref },
        keyframes: [
          { time: 0, x: 50, y: 26, scale: 0.9, rotation: 0, opacity: 1, easing: 'spring' },
          { time: 1, x: 50, y: 24, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        ],
        motionBehavior: {
          idleAction: 'float',
          actionSpeed: 0.8,
          actionAmplitude: 0.4,
          trailEffect: 'none',
          squashStretch: false,
        },
      });
    }

    return {
      id: `shot_llm_${idx + 1}_${Date.now()}`,
      title: `Shot ${idx + 1}`,
      prompt: beat,
      duration: dur,
      transition: idx === 0 ? 'fade' : idx % 2 === 1 ? 'slide' : 'fade',
      environment: nextEnv,
      camera: enriched.camera,
      layers: nextLayers,
      voiceover: {
        enabled: options.autoVoice !== false && Boolean(beat),
        text: beat.slice(0, 220),
        emotion: VALID_EMOTIONS.has(emotionPref) ? emotionPref : 'auto',
        character: 'narrator',
        language: 'auto',
        pitchShift: 0,
        speed: 1,
        emotionIntensity: 0.8,
        volume: 1,
        showSubtitles: true,
      },
    };
  });

  const first = builtShots[0];
  const rawScene: AnimationScene = {
    id: `scene_browser_ai_${Date.now()}`,
    title: (plan?.title || prompt.slice(0, 40)).trim().slice(0, 60),
    prompt,
    duration: first.duration,
    fps: 60,
    aspectRatio: options.aspectRatio,
    visualStyle: stylePref && VALID_STYLES.has(stylePref) ? stylePref : 'cartoon',
    bgmMood:
      emotionPref === 'sad' || emotionPref === 'crying'
        ? 'emotional'
        : emotionPref === 'angry' || emotionPref === 'scared'
          ? 'action'
          : 'auto',
    bgmVolume: 0.25,
    sfxEnabled: options.sfxEnabled !== false,
    showTitleHook: Boolean(options.showTitleHook),
    learnedTopics: [
      {
        title: 'Browser AI',
        summary: `Offline Qwen2.5 (${res.device === 'webgpu' ? 'WebGPU' : 'WASM'})`,
      },
    ],
    environment: first.environment,
    camera: first.camera,
    layers: first.layers,
    voiceover: first.voiceover,
    shots: builtShots,
    activeShotIndex: 0,
    updatedAt: Date.now(),
  };

  const finalScene = polishSceneQuality(rawScene, prompt);
  learnFromAiScene(finalScene);
  return finalScene;
}

export async function editSceneWithBrowserLlm(
  shotScene: AnimationScene,
  instruction: string,
  selectedLayerId: string | null,
  onProgress?: (info: LocalLlmProgress) => void
): Promise<AnimationScene> {
  const res = await runWorkerTask('edit', instruction, onProgress);
  const edit = extractJson<CompactEditPlan>(res.text || '');
  const cmdText = edit?.cmd || edit?.commandEn || '';
  const timePref = edit?.time || edit?.timeOfDay;
  const atmoPref = edit?.atmo || edit?.atmosphere;
  const mergedCmd = [instruction, cmdText, edit?.callout ? `"${edit.callout}"` : '']
    .filter(Boolean)
    .join(' ');

  let updated = applyUnlimitedLocalEdit(shotScene, mergedCmd, selectedLayerId);
  if (timePref && timePref !== 'keep') {
    updated = {
      ...updated,
      environment: applyTimeOfDayToEnv(updated.environment, timePref),
    };
  }
  if (atmoPref && atmoPref !== 'keep' && VALID_ATMO.has(atmoPref as AtmosphereEffect)) {
    updated = {
      ...updated,
      environment: {
        ...updated.environment,
        atmosphere: atmoPref as AtmosphereEffect,
        atmosphereIntensity: atmoPref === 'none' ? 0 : 0.72,
      },
    };
  }
  return polishSceneQuality(updated, instruction);
}
