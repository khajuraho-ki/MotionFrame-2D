import type {
  AnimationScene,
  AspectRatio,
  AtmosphereEffect,
  BgmMood,
  CameraTrack,
  CustomShapePrimitive,
  EasingType,
  GroundStyle,
  IdleActionType,
  Keyframe,
  LayerKind,
  LayerProps,
  SceneEnvironment,
  SceneLayer,
  ShotTransition,
  StoryShot,
  TrailEffectType,
  VisualStyle,
  VoiceCharacter,
  VoiceEmotion,
  VoiceTrackConfig,
} from '../types/animation';
import { polishSceneQuality, polishShotQuality, EXTRA_TRAINED_VECTORS } from './sceneQualityDoctor';
import { BUILTIN_TRAINED_VECTORS } from './trainedBrain';

export class AiClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'AiClientError';
    this.status = status;
    this.code = code;
  }
}

export interface DirectStoryRequestOptions {
  aspectRatio: AspectRatio;
  duration?: number;
  visualStyle?: VisualStyle;
  bgmMood?: BgmMood;
  autoVoice?: boolean;
  sfxEnabled?: boolean;
  showTitleHook?: boolean;
}

const VALID_KINDS = new Set<LayerKind>([
  'character_human',
  'animal',
  'robot',
  'ghost',
  'rocket',
  'car',
  'bus',
  'train',
  'bicycle',
  'helicopter',
  'airplane',
  'boat',
  'ufo',
  'cloud',
  'tree',
  'mountain',
  'building',
  'planet',
  'flower',
  'ball',
  'rainbow',
  'campfire',
  'kite',
  'balloon',
  'heart',
  'star_burst',
  'speech_bubble',
  'title_text',
  'chair',
  'table',
  'bed',
  'sofa',
  'bench',
  'tv_screen',
  'lamp',
  'bucket',
  'container',
  'clock',
  'fan',
  'food_item',
  'music_note',
  'weather_bolt',
  'trophy',
  'treasure_chest',
  'portal',
  'explosion',
  'traffic_light',
  'tent',
  'bridge',
  'microscope',
  'test_tube_rack',
  'digital_report',
  'prop_badge',
  'custom_shape',
]);

const VALID_GROUND_STYLES = new Set<GroundStyle>([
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

const VALID_ATMOSPHERES = new Set<AtmosphereEffect>([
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

const VALID_VISUAL_STYLES = new Set<VisualStyle>([
  'cartoon',
  'cinematic',
  'anime',
  'neon',
  'vintage',
  'storybook',
]);

const VALID_BGM_MOODS = new Set<BgmMood>([
  'none',
  'auto',
  'happy',
  'emotional',
  'action',
  'scary',
  'epic',
  'lofi',
]);

const VALID_TRANSITIONS = new Set<ShotTransition>(['cut', 'fade', 'slide', 'zoom', 'wipe']);
const VALID_EASINGS = new Set<EasingType>(['linear', 'easeInOut', 'easeOut', 'easeIn', 'spring']);
const VALID_IDLE_ACTIONS = new Set<IdleActionType>([
  'none',
  'walk',
  'run',
  'jump',
  'wave',
  'fly',
  'float',
  'bounce',
  'spin',
  'pulse',
  'sway',
  'drive',
  'swim',
  'orbit',
  'shake',
]);
const VALID_TRAILS = new Set<TrailEffectType>([
  'none',
  'smoke',
  'sparkles',
  'fire',
  'dust',
  'bubbles',
  'speedlines',
]);
const VALID_EXPRESSIONS = new Set<NonNullable<LayerProps['expression']>>([
  'happy',
  'excited',
  'focused',
  'surprised',
  'cool',
  'crying',
  'sad',
  'angry',
  'laughing',
  'scared',
  'sleepy',
]);
const VALID_VOICE_EMOTIONS = new Set<VoiceEmotion>([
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
const VALID_VOICE_CHARS = new Set<VoiceCharacter>(['male', 'female', 'kid', 'narrator']);
const VALID_SHAPES = new Set<CustomShapePrimitive['shape']>([
  'circle',
  'rect',
  'ellipse',
  'triangle',
  'polygon',
  'line',
  'arc',
]);

function clamp(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) return trimmed;
  if (/^([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) return `#${trimmed}`;
  if (/^rgba?\(\s*\d/.test(trimmed)) return trimmed;
  if (trimmed === 'none' || trimmed === 'transparent') return trimmed;
  return fallback;
}

function safeString(val: unknown, fallback = '', maxLen = 180): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen) || fallback;
}

function sanitizeCustomShapes(raw: unknown): CustomShapePrimitive[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const result: CustomShapePrimitive[] = [];
  for (const item of raw.slice(0, 32)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const shape = String(obj.shape || '') as CustomShapePrimitive['shape'];
    if (!VALID_SHAPES.has(shape)) continue;

    const clean: CustomShapePrimitive = { shape };
    if (obj.fill !== undefined) clean.fill = safeColor(obj.fill, '#3B82F6');
    if (obj.stroke !== undefined) clean.stroke = safeColor(obj.stroke, '#0F172A');
    if (obj.strokeWidth !== undefined) clean.strokeWidth = clamp(obj.strokeWidth, 0.5, 8, 2);
    if (obj.cx !== undefined) clean.cx = clamp(obj.cx, -65, 65, 0);
    if (obj.cy !== undefined) clean.cy = clamp(obj.cy, -65, 65, 0);
    if (obj.r !== undefined) clean.r = clamp(obj.r, 1, 65, 20);
    if (obj.w !== undefined) clean.w = clamp(obj.w, 1, 120, 30);
    if (obj.h !== undefined) clean.h = clamp(obj.h, 1, 120, 30);
    if (obj.rx !== undefined) clean.rx = clamp(obj.rx, 1, 65, 20);
    if (obj.ry !== undefined) clean.ry = clamp(obj.ry, 1, 65, 15);
    if (obj.x1 !== undefined) clean.x1 = clamp(obj.x1, -65, 65, 0);
    if (obj.y1 !== undefined) clean.y1 = clamp(obj.y1, -65, 65, 0);
    if (obj.x2 !== undefined) clean.x2 = clamp(obj.x2, -65, 65, 10);
    if (obj.y2 !== undefined) clean.y2 = clamp(obj.y2, -65, 65, 10);
    if (obj.startAngle !== undefined) clean.startAngle = clamp(obj.startAngle, -360, 360, 0);
    if (obj.endAngle !== undefined) clean.endAngle = clamp(obj.endAngle, -360, 360, 180);
    if (obj.cornerRadius !== undefined) clean.cornerRadius = clamp(obj.cornerRadius, 0, 30, 4);
    if (obj.rotation !== undefined) clean.rotation = clamp(obj.rotation, -360, 360, 0);
    if (obj.opacity !== undefined) clean.opacity = clamp(obj.opacity, 0, 1, 1);
    if (obj.lineCap === 'round' || obj.lineCap === 'butt') clean.lineCap = obj.lineCap;

    if (Array.isArray(obj.points)) {
      const pts = obj.points
        .filter((p) => Array.isArray(p) && p.length >= 2)
        .slice(0, 20)
        .map((p) => [clamp(p[0], -65, 65, 0), clamp(p[1], -65, 65, 0)]);
      if (pts.length >= 2) clean.points = pts;
    }

    if ((shape === 'polygon' || shape === 'triangle') && (!clean.points || clean.points.length < 3)) {
      continue;
    }
    result.push(clean);
  }
  return result.length > 0 ? result : undefined;
}

function sanitizeKeyframes(raw: unknown): Keyframe[] {
  const arr = Array.isArray(raw) ? raw : [];
  const parsed: Keyframe[] = arr
    .filter((k) => k && typeof k === 'object')
    .slice(0, 10)
    .map((k) => {
      const obj = k as Record<string, unknown>;
      const easing = String(obj.easing || 'easeInOut') as EasingType;
      return {
        time: clamp(obj.time, 0, 1, 0),
        x: clamp(obj.x, -10, 110, 50),
        y: clamp(obj.y, -10, 110, 68),
        scale: clamp(obj.scale, 0.15, 3.5, 1),
        rotation: clamp(obj.rotation, -720, 720, 0),
        opacity: clamp(obj.opacity, 0, 1, 1),
        easing: VALID_EASINGS.has(easing) ? easing : 'easeInOut',
      };
    })
    .sort((a, b) => a.time - b.time);

  if (parsed.length === 0) {
    return [
      { time: 0, x: 50, y: 68, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
      { time: 1, x: 50, y: 68, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
    ];
  }
  if (parsed.length === 1) {
    const only = parsed[0];
    return [
      { ...only, time: 0 },
      { ...only, time: 1 },
    ];
  }
  if (parsed[0].time > 0) {
    parsed.unshift({ ...parsed[0], time: 0 });
  }
  if (parsed[parsed.length - 1].time < 1) {
    parsed.push({ ...parsed[parsed.length - 1], time: 1 });
  }
  return parsed;
}

function sanitizeLayer(raw: unknown, idx: number, shotIdx: number): SceneLayer | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawKind = String(obj.kind || '') as LayerKind;
  if (!VALID_KINDS.has(rawKind)) return null;

  const rawProps = (obj.props && typeof obj.props === 'object'
    ? obj.props
    : {}) as Record<string, unknown>;
  let customShapes = sanitizeCustomShapes(rawProps.customShapes);
  const layerName = safeString(obj.name, rawKind.replace(/_/g, ' '), 48);
  if (rawKind === 'custom_shape') {
    if (!customShapes || customShapes.length < 3) {
      const nameLower = layerName.toLowerCase();
      const allAssets = [...BUILTIN_TRAINED_VECTORS, ...EXTRA_TRAINED_VECTORS];
      const match = allAssets.find(
        (a) =>
          nameLower.includes(a.name.toLowerCase()) ||
          a.keywords.some((kw) => kw.length >= 3 && nameLower.includes(kw.toLowerCase()))
      );
      if (match) {
        customShapes = match.customShapes;
      }
    }
    if (!customShapes || customShapes.length === 0) {
      return null;
    }
  }

  const exprRaw = String(rawProps.expression || '') as NonNullable<LayerProps['expression']>;
  const poseRaw = String(rawProps.pose || '');
  const props: LayerProps = {
    primaryColor: safeColor(rawProps.primaryColor, '#3B82F6'),
    ...(rawProps.secondaryColor ? { secondaryColor: safeColor(rawProps.secondaryColor, '#1E293B') } : {}),
    ...(rawProps.accentColor ? { accentColor: safeColor(rawProps.accentColor, '#FF5A36') } : {}),
    ...(rawProps.skinColor ? { skinColor: safeColor(rawProps.skinColor, '#F1C27D') } : {}),
    ...(rawProps.hairColor ? { hairColor: safeColor(rawProps.hairColor, '#1E1B4B') } : {}),
    ...(typeof rawProps.style === 'string' && rawProps.style.trim() ? { style: rawProps.style.trim().slice(0, 40) } : {}),
    ...(typeof rawProps.species === 'string' && rawProps.species.trim() ? { species: rawProps.species.trim().slice(0, 40) } : {}),
    ...(typeof rawProps.buildingType === 'string' && rawProps.buildingType.trim()
      ? { buildingType: rawProps.buildingType.trim().slice(0, 40) }
      : {}),
    ...(typeof rawProps.signText === 'string' && rawProps.signText.trim()
      ? { signText: rawProps.signText.trim().slice(0, 32) }
      : {}),
    ...(typeof rawProps.accessory === 'string' && rawProps.accessory.trim()
      ? { accessory: rawProps.accessory.trim().slice(0, 40) }
      : {}),
    ...(typeof rawProps.heldItem === 'string' && rawProps.heldItem.trim()
      ? { heldItem: rawProps.heldItem.trim().slice(0, 40) }
      : {}),
    ...(typeof rawProps.heldItemLabel === 'string' && rawProps.heldItemLabel.trim()
      ? { heldItemLabel: rawProps.heldItemLabel.trim().slice(0, 24) }
      : {}),
    ...(typeof rawProps.headAccessory === 'string' && rawProps.headAccessory.trim()
      ? { headAccessory: rawProps.headAccessory.trim().slice(0, 40) }
      : {}),
    ...(poseRaw === 'standing' || poseRaw === 'sitting' || poseRaw === 'sleeping'
      ? { pose: poseRaw }
      : {}),
    ...(VALID_EXPRESSIONS.has(exprRaw) ? { expression: exprRaw } : {}),
    ...(rawProps.fillLevel !== undefined ? { fillLevel: clamp(rawProps.fillLevel, 0, 1, 0.5) } : {}),
    ...(rawProps.liquidColor ? { liquidColor: safeColor(rawProps.liquidColor, '#38BDF8') } : {}),
    ...(typeof rawProps.animatedFill === 'boolean' ? { animatedFill: rawProps.animatedFill } : {}),
    ...(typeof rawProps.text === 'string' && rawProps.text.trim()
      ? { text: rawProps.text.trim().slice(0, 80) }
      : {}),
    ...(typeof rawProps.hasFlame === 'boolean' ? { hasFlame: rawProps.hasFlame } : {}),
    ...(typeof rawProps.hasBeam === 'boolean' ? { hasBeam: rawProps.hasBeam } : {}),
    ...(typeof rawProps.hasRing === 'boolean' ? { hasRing: rawProps.hasRing } : {}),
    ...(typeof rawProps.snowCap === 'boolean' ? { snowCap: rawProps.snowCap } : {}),
    ...(rawProps.floors !== undefined ? { floors: Math.round(clamp(rawProps.floors, 1, 8, 2)) } : {}),
    ...(customShapes ? { customShapes } : {}),
  };

  const rawMotion = (obj.motionBehavior && typeof obj.motionBehavior === 'object'
    ? obj.motionBehavior
    : {}) as Record<string, unknown>;
  const idleRaw = String(rawMotion.idleAction || 'none') as IdleActionType;
  const trailRaw = String(rawMotion.trailEffect || 'none') as TrailEffectType;

  return {
    id: safeString(obj.id, `layer_${shotIdx}_${idx}_${Date.now()}`, 80),
    name: safeString(obj.name, rawKind.replace(/_/g, ' '), 48),
    kind: rawKind,
    visible: obj.visible !== false,
    zIndex: Math.round(clamp(obj.zIndex, 0, 50, idx + 1)),
    size: clamp(obj.size, 6, 52, 20),
    flipX: Boolean(obj.flipX),
    props,
    keyframes: sanitizeKeyframes(obj.keyframes),
    motionBehavior: {
      idleAction: VALID_IDLE_ACTIONS.has(idleRaw) ? idleRaw : 'none',
      actionSpeed: clamp(rawMotion.actionSpeed, 0.2, 3.5, 1),
      actionAmplitude: clamp(rawMotion.actionAmplitude, 0, 2, 0.8),
      trailEffect: VALID_TRAILS.has(trailRaw) ? trailRaw : 'none',
      squashStretch: Boolean(rawMotion.squashStretch),
    },
  };
}

function sanitizeEnvironment(raw: unknown): SceneEnvironment {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const gStyle = String(obj.groundStyle || 'hills') as GroundStyle;
  const atmo = String(obj.atmosphere || 'none') as AtmosphereEffect;
  const cel = String(obj.celestialType || 'sun');

  return {
    skyTop: safeColor(obj.skyTop, '#38BDF8'),
    skyBottom: safeColor(obj.skyBottom, '#E0F2FE'),
    groundStyle: VALID_GROUND_STYLES.has(gStyle) ? gStyle : 'hills',
    groundColor: safeColor(obj.groundColor, '#22C55E'),
    groundAccent: safeColor(obj.groundAccent, '#15803D'),
    celestialType: cel === 'moon' || cel === 'none' ? cel : 'sun',
    celestialX: clamp(obj.celestialX, 5, 95, 82),
    celestialY: clamp(obj.celestialY, 5, 50, 18),
    celestialColor: safeColor(obj.celestialColor, cel === 'moon' ? '#F8FAFC' : '#FDE047'),
    atmosphere: VALID_ATMOSPHERES.has(atmo) ? atmo : 'none',
    atmosphereIntensity: clamp(obj.atmosphereIntensity, 0, 1, 0.5),
  };
}

function sanitizeCamera(raw: unknown): CameraTrack {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    zoomStart: clamp(obj.zoomStart, 0.85, 1.8, 1),
    zoomEnd: clamp(obj.zoomEnd, 0.85, 1.8, 1.06),
    panXStart: clamp(obj.panXStart, -12, 12, 0),
    panXEnd: clamp(obj.panXEnd, -12, 12, 0),
    panYStart: clamp(obj.panYStart, -12, 12, 0),
    panYEnd: clamp(obj.panYEnd, -12, 12, 0),
    shake: clamp(obj.shake, 0, 1.5, 0),
  };
}

function sanitizeVoiceover(
  raw: unknown,
  fallbackText: string,
  enabled: boolean
): VoiceTrackConfig {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const text = safeString(obj.text, fallbackText, 240);
  const em = String(obj.emotion || 'auto') as VoiceEmotion;
  const ch = String(obj.character || 'narrator') as VoiceCharacter;
  const lang = obj.language === 'en' ? 'en' : obj.language === 'hi' ? 'hi' : 'auto';
  return {
    enabled: enabled && Boolean(text),
    text,
    emotion: VALID_VOICE_EMOTIONS.has(em) ? em : 'auto',
    character: VALID_VOICE_CHARS.has(ch) ? ch : 'narrator',
    language: lang,
    pitchShift: 0,
    speed: 1,
    emotionIntensity: 0.8,
    volume: 1,
    showSubtitles: true,
  };
}

export function sanitizeDirectedShot(
  raw: unknown,
  shotIdx: number,
  fallbackPrompt: string,
  autoVoice: boolean
): StoryShot {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const transitionRaw = String(obj.transition || 'fade') as ShotTransition;
  const rawLayers = Array.isArray(obj.layers) ? obj.layers : [];
  const layers = rawLayers
    .map((l, idx) => sanitizeLayer(l, idx, shotIdx))
    .filter((l): l is SceneLayer => l !== null);

  // Sort zIndex consistently and guarantee unique layer IDs
  const usedIds = new Set<string>();
  const finalLayers = layers.map((l, idx) => {
    let id = l.id;
    if (usedIds.has(id)) id = `${id}_${idx}`;
    usedIds.add(id);
    return { ...l, id };
  });

  const prompt = safeString(obj.prompt, fallbackPrompt, 300);

  return {
    id: safeString(obj.id, `shot_${shotIdx + 1}_${Date.now()}`, 80),
    title: safeString(obj.title, `Shot ${shotIdx + 1}`, 40),
    prompt,
    duration: Math.round(clamp(obj.duration, 3, 12, 5)),
    transition: VALID_TRANSITIONS.has(transitionRaw) ? transitionRaw : 'fade',
    environment: sanitizeEnvironment(obj.environment),
    camera: sanitizeCamera(obj.camera),
    layers: finalLayers,
    voiceover: sanitizeVoiceover(obj.voiceover, prompt, autoVoice),
  };
}

export function sanitizeDirectedScene(
  raw: Record<string, unknown>,
  originalPrompt: string,
  options: DirectStoryRequestOptions
): AnimationScene {
  const autoVoice = options.autoVoice !== false;
  const rawShots = Array.isArray(raw.shots) ? raw.shots : [];
  const shots = rawShots
    .slice(0, 8)
    .map((s, idx) => sanitizeDirectedShot(s, idx, originalPrompt, autoVoice))
    .filter((s) => s.layers.length > 0);

  if (shots.length === 0) {
    throw new AiClientError('AI Director returned no renderable scenes.', 502, 'EMPTY_SCENES');
  }

  const first = shots[0];
  const rawStyle = String(raw.visualStyle || options.visualStyle || 'cartoon') as VisualStyle;
  const rawBgm = String(raw.bgmMood || options.bgmMood || 'auto') as BgmMood;
  const summary = safeString(raw.summary, '', 180);

  const built: AnimationScene = {
    id: `scene_ai_${Date.now()}`,
    title: safeString(raw.title, originalPrompt.slice(0, 40), 60),
    prompt: originalPrompt,
    duration: first.duration,
    fps: 60,
    aspectRatio: options.aspectRatio,
    visualStyle:
      options.visualStyle && options.visualStyle !== 'cartoon'
        ? options.visualStyle
        : VALID_VISUAL_STYLES.has(rawStyle)
          ? rawStyle
          : 'cartoon',
    bgmMood:
      options.bgmMood && options.bgmMood !== 'auto'
        ? options.bgmMood
        : VALID_BGM_MOODS.has(rawBgm)
          ? rawBgm
          : 'auto',
    bgmVolume: 0.25,
    sfxEnabled: options.sfxEnabled !== false,
    showTitleHook: Boolean(options.showTitleHook),
    learnedTopics: summary ? [{ title: 'AI Directed', summary }] : undefined,
    environment: first.environment,
    camera: first.camera,
    layers: first.layers,
    voiceover: first.voiceover,
    shots,
    activeShotIndex: 0,
    updatedAt: Date.now(),
  };

  return polishSceneQuality(built, originalPrompt);
}

export async function directStoryViaAI(
  prompt: string,
  options: DirectStoryRequestOptions
): Promise<AnimationScene> {
  const res = await fetch('/api/direct', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, options }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AiClientError(
      typeof data?.error === 'string' ? data.error : 'AI Director request failed.',
      res.status,
      typeof data?.code === 'string' ? data.code : 'UPSTREAM_ERROR'
    );
  }

  return sanitizeDirectedScene(data as Record<string, unknown>, prompt, options);
}

export async function directEditViaAI(
  shot: StoryShot,
  instruction: string,
  selectedLayerId: string | null,
  autoVoice: boolean
): Promise<StoryShot> {
  const res = await fetch('/api/direct-edit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shot, instruction, selectedLayerId }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AiClientError(
      typeof data?.error === 'string' ? data.error : 'AI edit request failed.',
      res.status,
      typeof data?.code === 'string' ? data.code : 'UPSTREAM_ERROR'
    );
  }

  const sanitized = sanitizeDirectedShot(data, 0, instruction, autoVoice);
  return polishShotQuality(
    {
      ...sanitized,
      id: shot.id,
      title: sanitized.title || shot.title,
      transition: shot.transition,
      duration: sanitized.duration || shot.duration,
    },
    instruction
  );
}
