import type { AnimationScene, Keyframe, LayerKind, SceneLayer } from '../types/animation';

export type SceneValidationSeverity = 'warning' | 'repair';

export interface SceneValidationIssue {
  severity: SceneValidationSeverity;
  code: string;
  message: string;
  layerId?: string;
}

const SUPPORTED_LAYER_KINDS = new Set<LayerKind>([
  'character_human', 'animal', 'robot', 'ghost', 'rocket', 'car', 'bus', 'train',
  'bicycle', 'helicopter', 'airplane', 'boat', 'ufo', 'cloud', 'tree', 'mountain',
  'building', 'planet', 'flower', 'ball', 'rainbow', 'campfire', 'kite', 'balloon',
  'heart', 'star_burst', 'speech_bubble', 'title_text', 'chair', 'table', 'bed',
  'sofa', 'bench', 'tv_screen', 'lamp', 'bucket', 'container', 'clock', 'fan',
  'food_item', 'music_note', 'weather_bolt', 'prop_badge', 'custom_shape',
]);

const EASINGS = new Set(['linear', 'easeInOut', 'easeOut', 'easeIn', 'spring']);

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function repairKeyframes(layer: SceneLayer, issues: SceneValidationIssue[]): Keyframe[] {
  const input = Array.isArray(layer.keyframes) ? layer.keyframes : [];
  if (input.length === 0) {
    issues.push({
      severity: 'repair',
      code: 'missing-keyframes',
      message: 'Missing keyframes were replaced with a visible stationary pose.',
      layerId: layer.id,
    });
    return [
      { time: 0, x: 50, y: 68, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      { time: 1, x: 50, y: 68, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
    ];
  }

  const repaired = input.map((frame, index): Keyframe => {
    const raw = frame as Partial<Keyframe>;
    const safeTime = clamp(finite(raw.time, index / Math.max(1, input.length - 1)), 0, 1);
    return {
      time: safeTime,
      // Coordinates intentionally remain unbounded: an actor may exit the frame.
      x: finite(raw.x, 50),
      y: finite(raw.y, 68),
      scale: clamp(finite(raw.scale, 1), 0.05, 8),
      rotation: clamp(finite(raw.rotation, 0), -3600, 3600),
      opacity: clamp(finite(raw.opacity, 1), 0, 1),
      easing: EASINGS.has(String(raw.easing)) ? raw.easing as Keyframe['easing'] : 'easeInOut',
    };
  }).sort((a, b) => a.time - b.time);

  const unique = repaired.filter((frame, index) => index === 0 || frame.time > repaired[index - 1].time);
  if (unique.length !== input.length) {
    issues.push({
      severity: 'repair',
      code: 'invalid-keyframe-times',
      message: 'Keyframe times were normalized and duplicate timestamps removed.',
      layerId: layer.id,
    });
  }
  if (unique.length === 1) {
    unique.push({ ...unique[0], time: unique[0].time === 0 ? 1 : 0 });
    unique.sort((a, b) => a.time - b.time);
  }
  return unique;
}

/**
 * Final safety pass for every prompt-generated scene.
 * It repairs malformed timeline data without clamping off-canvas coordinates,
 * because those coordinates are also used for intentional entrances and exits.
 */
export function validateAndRepairScene(scene: AnimationScene): AnimationScene {
  const issues: SceneValidationIssue[] = [];
  const layers = Array.isArray(scene.layers) ? scene.layers : [];

  const safeLayers = layers.map((layer, index): SceneLayer => {
    const candidate = layer as SceneLayer & { kind: string };
    let kind = candidate.kind as LayerKind;
    let props = candidate.props && typeof candidate.props === 'object' ? { ...candidate.props } : { primaryColor: '#64748B' };

    if (!SUPPORTED_LAYER_KINDS.has(kind)) {
      issues.push({
        severity: 'repair',
        code: 'unsupported-layer-kind',
        message: `Unsupported object type "${String(candidate.kind)}" was preserved as a visible labeled object.`,
        layerId: candidate.id,
      });
      props = { ...props, text: candidate.name || String(candidate.kind), primaryColor: props.primaryColor || '#64748B' };
      kind = 'prop_badge';
    }

    const keyframes = repairKeyframes(candidate, issues);
    const firstVisible = keyframes.some((frame) => frame.opacity > 0);
    if (candidate.visible && !firstVisible) {
      issues.push({
        severity: 'warning',
        code: 'never-visible-layer',
        message: 'This layer is enabled but every keyframe has zero opacity.',
        layerId: candidate.id,
      });
    }

    const mb = candidate.motionBehavior || ({} as SceneLayer['motionBehavior']);
    return {
      ...candidate,
      id: candidate.id || `repaired-layer-${index}`,
      name: candidate.name || `Object ${index + 1}`,
      kind,
      visible: candidate.visible !== false,
      zIndex: finite(candidate.zIndex, index),
      size: clamp(finite(candidate.size, 18), 4, 100),
      flipX: Boolean(candidate.flipX),
      props,
      keyframes,
      motionBehavior: {
        idleAction: mb.idleAction || 'none',
        actionSpeed: clamp(finite(mb.actionSpeed, 1), 0.1, 5),
        actionAmplitude: clamp(finite(mb.actionAmplitude, 1), 0, 3),
        trailEffect: mb.trailEffect || 'none',
        squashStretch: Boolean(mb.squashStretch),
      },
    };
  });

  const duration = clamp(finite(scene.duration, 8), 3, 15);
  const safeScene: AnimationScene = {
    ...scene,
    id: scene.id || `scene-${Date.now()}`,
    title: scene.title || 'Untitled Animation',
    prompt: typeof scene.prompt === 'string' ? scene.prompt : '',
    duration,
    fps: scene.fps === 30 ? 30 : 60,
    aspectRatio: scene.aspectRatio === '9:16' || scene.aspectRatio === '1:1' ? scene.aspectRatio : '16:9',
    layers: safeLayers,
    updatedAt: finite(scene.updatedAt, Date.now()),
  };

  // Keep a compact diagnostic trail for developer tools without changing the
  // public scene schema or the editor's saved-project format.
  if (issues.length > 0 && typeof console !== 'undefined' && import.meta.env?.DEV) {
    console.warn('[MotionFrame scene validation]', issues);
  }
  return safeScene;
}
