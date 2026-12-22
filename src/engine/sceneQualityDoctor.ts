import type {
  AnimationScene,
  CustomShapePrimitive,
  LayerKind,
  SceneLayer,
  StoryShot,
} from '../types/animation';

export interface ExtraVectorAsset {
  id: string;
  name: string;
  keywords: string[];
  excludeIndoor?: boolean;
  indoorOnly?: boolean;
  size: number;
  defaultX: number;
  defaultY: number;
  zIndex: number;
  idleAction: SceneLayer['motionBehavior']['idleAction'];
  trailEffect?: SceneLayer['motionBehavior']['trailEffect'];
  primaryColor: string;
  customShapes: CustomShapePrimitive[];
}

export const EXTRA_TRAINED_VECTORS: ExtraVectorAsset[] = [
  {
    id: 'kitchen_stove',
    name: 'Kitchen Stove',
    keywords: ['kitchen', 'stove', 'gas', 'chulha', 'cook', 'cooking', 'किचन', 'रसोई', 'चूल्हा', 'खाना बना'],
    indoorOnly: true,
    size: 24,
    defaultX: 62,
    defaultY: 66,
    zIndex: 6,
    idleAction: 'none',
    primaryColor: '#475569',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 14, w: 72, h: 34, cornerRadius: 3, fill: '#CBD5E1', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: -2, w: 76, h: 8, cornerRadius: 2, fill: '#334155', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: -18, cy: 18, w: 22, h: 18, cornerRadius: 2, fill: '#1E293B', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'rect', cx: 18, cy: 18, w: 22, h: 18, cornerRadius: 2, fill: '#1E293B', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'rect', cx: -18, cy: -14, w: 20, h: 14, cornerRadius: 3, fill: '#94A3B8', stroke: '#0F172A', strokeWidth: 1.8 },
      { shape: 'rect', cx: 18, cy: -12, w: 18, h: 10, cornerRadius: 3, fill: '#DC2626', stroke: '#0F172A', strokeWidth: 1.8 },
      { shape: 'ellipse', cx: -18, cy: -6, rx: 6, ry: 3, fill: '#38BDF8', stroke: '#0284C7', strokeWidth: 1 },
      { shape: 'ellipse', cx: 18, cy: -6, rx: 6, ry: 3, fill: '#FB923C', stroke: '#EA580C', strokeWidth: 1 },
      { shape: 'circle', cx: -18, cy: 4, r: 2.5, fill: '#0F172A' },
      { shape: 'circle', cx: 0, cy: 4, r: 2.5, fill: '#0F172A' },
      { shape: 'circle', cx: 18, cy: 4, r: 2.5, fill: '#0F172A' },
    ],
  },
  {
    id: 'tea_kettle',
    name: 'Tea Kettle',
    keywords: ['tea', 'kettle', 'chai', 'चाय', 'केतली'],
    indoorOnly: true,
    size: 13,
    defaultX: 52,
    defaultY: 56,
    zIndex: 13,
    idleAction: 'sway',
    trailEffect: 'smoke',
    primaryColor: '#E2E8F0',
    customShapes: [
      { shape: 'ellipse', cx: 0, cy: 6, rx: 22, ry: 18, fill: '#CBD5E1', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'arc', cx: -4, cy: -6, rx: 14, ry: 14, startAngle: 180, endAngle: 360, stroke: '#1E293B', strokeWidth: 4 },
      { shape: 'polygon', points: [[18, 4], [34, -8], [32, 0], [18, 12]], fill: '#94A3B8', stroke: '#0F172A', strokeWidth: 1.8 },
      { shape: 'rect', cx: 0, cy: -11, w: 16, h: 5, cornerRadius: 2, fill: '#475569', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'circle', cx: 0, cy: -16, r: 3.5, fill: '#DC2626', stroke: '#0F172A', strokeWidth: 1.2 },
    ],
  },
  {
    id: 'moon_crater',
    name: 'Moon Craters',
    keywords: ['moon', 'lunar', 'chaand', 'chand', 'चाँद', 'चांद'],
    excludeIndoor: true,
    size: 38,
    defaultX: 50,
    defaultY: 82,
    zIndex: 2,
    idleAction: 'none',
    primaryColor: '#94A3B8',
    customShapes: [
      { shape: 'ellipse', cx: 0, cy: 20, rx: 60, ry: 22, fill: '#64748B', stroke: '#334155', strokeWidth: 2 },
      { shape: 'ellipse', cx: -24, cy: 18, rx: 11, ry: 5, fill: '#475569', stroke: '#1E293B', strokeWidth: 1.5 },
      { shape: 'ellipse', cx: 18, cy: 22, rx: 14, ry: 6, fill: '#475569', stroke: '#1E293B', strokeWidth: 1.5 },
      { shape: 'ellipse', cx: 4, cy: 12, rx: 7, ry: 3, fill: '#334155' },
    ],
  },
  {
    id: 'village_hut',
    name: 'Village Hut',
    keywords: ['village', 'gaon', 'hut', 'jhopdi', 'khet', 'farm', 'गाँव', 'झोपड़ी', 'खेत'],
    excludeIndoor: true,
    size: 30,
    defaultX: 76,
    defaultY: 60,
    zIndex: 3,
    idleAction: 'none',
    primaryColor: '#D97706',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 14, w: 54, h: 36, cornerRadius: 2, fill: '#FEF3C7', stroke: '#78350F', strokeWidth: 2 },
      { shape: 'polygon', points: [[-36, 0], [0, -30], [36, 0]], fill: '#B45309', stroke: '#451A03', strokeWidth: 2.2 },
      { shape: 'line', x1: -20, y1: -12, x2: 20, y2: -12, stroke: '#92400E', strokeWidth: 1.5 },
      { shape: 'rect', cx: 0, cy: 20, w: 14, h: 24, cornerRadius: 2, fill: '#78350F', stroke: '#451A03', strokeWidth: 1.8 },
      { shape: 'rect', cx: -16, cy: 12, w: 10, h: 10, cornerRadius: 1, fill: '#7DD3FC', stroke: '#78350F', strokeWidth: 1.5 },
      { shape: 'rect', cx: 16, cy: 12, w: 10, h: 10, cornerRadius: 1, fill: '#7DD3FC', stroke: '#78350F', strokeWidth: 1.5 },
    ],
  },
  {
    id: 'school_bus',
    name: 'School Bus',
    keywords: ['school bus', 'स्कूल बस'],
    excludeIndoor: true,
    size: 28,
    defaultX: 62,
    defaultY: 75,
    zIndex: 10,
    idleAction: 'drive',
    trailEffect: 'dust',
    primaryColor: '#FACC15',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 0, w: 78, h: 34, cornerRadius: 6, fill: '#FACC15', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: -22, cy: -5, w: 14, h: 12, cornerRadius: 2, fill: '#BAE6FD', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'rect', cx: -4, cy: -5, w: 14, h: 12, cornerRadius: 2, fill: '#BAE6FD', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'rect', cx: 14, cy: -5, w: 14, h: 12, cornerRadius: 2, fill: '#BAE6FD', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'rect', cx: 30, cy: -4, w: 12, h: 14, cornerRadius: 2, fill: '#7DD3FC', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'rect', cx: 0, cy: 9, w: 76, h: 4, fill: '#0F172A' },
      { shape: 'circle', cx: -22, cy: 19, r: 9, fill: '#0F172A', stroke: '#334155', strokeWidth: 2 },
      { shape: 'circle', cx: -22, cy: 19, r: 4, fill: '#CBD5E1' },
      { shape: 'circle', cx: 22, cy: 19, r: 9, fill: '#0F172A', stroke: '#334155', strokeWidth: 2 },
      { shape: 'circle', cx: 22, cy: 19, r: 4, fill: '#CBD5E1' },
    ],
  },
  {
    id: 'street_lamp',
    name: 'Street Lamp',
    keywords: ['street', 'road', 'sadak', 'night', 'police', 'raat', 'सड़क', 'रात', 'पुलिस'],
    excludeIndoor: true,
    size: 26,
    defaultX: 86,
    defaultY: 60,
    zIndex: 5,
    idleAction: 'none',
    primaryColor: '#334155',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 10, w: 5, h: 66, fill: '#334155', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'rect', cx: 0, cy: 42, w: 16, h: 6, cornerRadius: 2, fill: '#475569', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'line', x1: 0, y1: -22, x2: -16, y2: -22, stroke: '#334155', strokeWidth: 4 },
      { shape: 'rect', cx: -16, cy: -18, w: 14, h: 6, cornerRadius: 2, fill: '#FDE047', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'polygon', points: [[-22, -15], [-10, -15], [2, 38], [-34, 38]], fill: '#FEF08A', opacity: 0.22 },
    ],
  },
  {
    id: 'atm_machine',
    name: 'ATM Machine',
    keywords: ['atm', 'bank', 'withdraw', 'एटीएम', 'बैंक'],
    size: 22,
    defaultX: 74,
    defaultY: 66,
    zIndex: 6,
    idleAction: 'none',
    primaryColor: '#1D4ED8',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 2, w: 38, h: 68, cornerRadius: 4, fill: '#1D4ED8', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: -22, w: 30, h: 10, cornerRadius: 2, fill: '#FACC15', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'rect', cx: 0, cy: -4, w: 24, h: 18, cornerRadius: 2, fill: '#7DD3FC', stroke: '#0F172A', strokeWidth: 1.8 },
      { shape: 'rect', cx: 0, cy: 14, w: 22, h: 6, cornerRadius: 1, fill: '#0F172A' },
      { shape: 'rect', cx: -4, cy: 26, w: 12, h: 5, cornerRadius: 1, fill: '#22C55E', stroke: '#0F172A', strokeWidth: 1.2 },
    ],
  },
  {
    id: 'mosque',
    name: 'Mosque',
    keywords: ['mosque', 'masjid', 'eid', 'मस्जिद', 'ईद'],
    excludeIndoor: true,
    size: 38,
    defaultX: 72,
    defaultY: 56,
    zIndex: 3,
    idleAction: 'none',
    primaryColor: '#F8FAFC',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 18, w: 62, h: 36, fill: '#F8FAFC', stroke: '#1E293B', strokeWidth: 2 },
      { shape: 'ellipse', cx: 0, cy: -2, rx: 18, ry: 20, fill: '#10B981', stroke: '#064E3B', strokeWidth: 2 },
      { shape: 'line', x1: 0, y1: -22, x2: 0, y2: -32, stroke: '#FACC15', strokeWidth: 2.5 },
      { shape: 'arc', cx: 0, cy: 26, rx: 10, ry: 14, startAngle: 180, endAngle: 360, fill: '#065F46', stroke: '#0F172A', strokeWidth: 1.8 },
      { shape: 'rect', cx: -36, cy: 6, w: 8, h: 48, fill: '#F8FAFC', stroke: '#1E293B', strokeWidth: 1.8 },
      { shape: 'rect', cx: 36, cy: 6, w: 8, h: 48, fill: '#F8FAFC', stroke: '#1E293B', strokeWidth: 1.8 },
      { shape: 'ellipse', cx: -36, cy: -20, rx: 6, ry: 7, fill: '#10B981', stroke: '#064E3B', strokeWidth: 1.5 },
      { shape: 'ellipse', cx: 36, cy: -20, rx: 6, ry: 7, fill: '#10B981', stroke: '#064E3B', strokeWidth: 1.5 },
    ],
  },
  {
    id: 'diya',
    name: 'Glowing Diya',
    keywords: ['diya', 'diwali', 'deepak', 'festival', 'दीया', 'दिवाली', 'दीपक'],
    size: 16,
    defaultX: 60,
    defaultY: 72,
    zIndex: 12,
    idleAction: 'pulse',
    trailEffect: 'sparkles',
    primaryColor: '#EA580C',
    customShapes: [
      { shape: 'ellipse', cx: 0, cy: 14, rx: 28, ry: 12, fill: '#B45309', stroke: '#451A03', strokeWidth: 2 },
      { shape: 'ellipse', cx: 0, cy: 10, rx: 22, ry: 6, fill: '#F59E0B', stroke: '#451A03', strokeWidth: 1.5 },
      { shape: 'polygon', points: [[0, -24], [10, 4], [0, 10], [-10, 4]], fill: '#F97316', stroke: '#7C2D12', strokeWidth: 1.2 },
      { shape: 'polygon', points: [[0, -14], [5, 4], [0, 8], [-5, 4]], fill: '#FEF08A' },
    ],
  },
  {
    id: 'football_goal',
    name: 'Goalpost',
    keywords: ['football', 'soccer', 'goal', 'goalpost', 'फुटबॉल', 'गोल'],
    excludeIndoor: true,
    size: 26,
    defaultX: 78,
    defaultY: 64,
    zIndex: 6,
    idleAction: 'none',
    primaryColor: '#FFFFFF',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 0, w: 56, h: 40, fill: '#E2E8F0', opacity: 0.35, stroke: '#FFFFFF', strokeWidth: 4 },
      { shape: 'line', x1: -14, y1: -20, x2: -14, y2: 20, stroke: '#CBD5E1', strokeWidth: 1.2 },
      { shape: 'line', x1: 0, y1: -20, x2: 0, y2: 20, stroke: '#CBD5E1', strokeWidth: 1.2 },
      { shape: 'line', x1: 14, y1: -20, x2: 14, y2: 20, stroke: '#CBD5E1', strokeWidth: 1.2 },
      { shape: 'line', x1: -28, y1: -6, x2: 28, y2: -6, stroke: '#CBD5E1', strokeWidth: 1.2 },
      { shape: 'line', x1: -28, y1: 8, x2: 28, y2: 8, stroke: '#CBD5E1', strokeWidth: 1.2 },
    ],
  },
];

function extractCurrencyCallout(text: string): string | null {
  const m = text.match(
    /(?:₹|\$|rs\.?\s*|inr\s*)?(\d{1,3}(?:,\d{2,3})+|\d{3,})\s*(रुपये|रुपए|rupaye|rupees|rs\.?|dollar|dollars|\$|%)?/i
  );
  if (!m) return null;
  const num = m[1];
  const hasRupee = /₹|rs|inr|रुपये|रुपए|rupaye|rupees|सैलरी|salary|वेतन/i.test(text);
  const hasDollar = /\$|dollar/i.test(text);
  const hasMonthly = /मासिक|महीना|monthly|per month|month|सैलरी|salary|वेतन/i.test(text);
  if (hasRupee) return hasMonthly ? `₹${num} / महीना` : `₹${num}`;
  if (hasDollar) return hasMonthly ? `$${num} / month` : `$${num}`;
  if (m[2] === '%') return `${num}%`;
  return null;
}

function makeCharLayer(
  id: string,
  name: string,
  x: number,
  y: number,
  opts: Partial<SceneLayer['props']> & {
    style: string;
    primaryColor: string;
    idleAction?: SceneLayer['motionBehavior']['idleAction'];
    moveToX?: number;
    flipX?: boolean;
    size?: number;
    zIndex?: number;
  }
): SceneLayer {
  const endX = opts.moveToX ?? x;
  return {
    id,
    name,
    kind: 'character_human',
    visible: true,
    zIndex: opts.zIndex ?? 12,
    size: opts.size ?? 23,
    flipX: Boolean(opts.flipX),
    props: {
      style: opts.style,
      primaryColor: opts.primaryColor,
      secondaryColor: opts.secondaryColor || '#1E293B',
      accentColor: opts.accentColor,
      skinColor: opts.skinColor || '#F1C27D',
      hairColor: opts.hairColor || '#1E1B4B',
      pose: opts.pose || 'standing',
      expression: opts.expression || 'happy',
      heldItem: opts.heldItem,
      headAccessory: opts.headAccessory,
      accessory: opts.accessory,
    },
    keyframes: [
      { time: 0, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
      { time: 1, x: endX, y, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
    ],
    motionBehavior: {
      idleAction: opts.idleAction || 'none',
      actionSpeed: opts.idleAction === 'run' ? 1.8 : 1.1,
      actionAmplitude: 0.9,
      trailEffect: opts.idleAction === 'run' ? 'speedlines' : 'none',
      squashStretch: opts.idleAction === 'run' || opts.idleAction === 'jump',
    },
  };
}

function spreadCollidingActors(layers: SceneLayer[]): SceneLayer[] {
  const actorKinds = new Set<LayerKind>(['character_human', 'animal', 'robot']);
  const actors = layers.filter((l) => actorKinds.has(l.kind));
  if (actors.length < 2) return layers;

  // Sort by starting X
  const sorted = [...actors].sort((a, b) => (a.keyframes[0]?.x ?? 50) - (b.keyframes[0]?.x ?? 50));
  const minGap = 19;
  const adjustments = new Map<string, number>();

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const px = (prev.keyframes[0]?.x ?? 50) + (adjustments.get(prev.id) ?? 0);
    const cx = curr.keyframes[0]?.x ?? 50;
    const py = prev.keyframes[0]?.y ?? 68;
    const cy = curr.keyframes[0]?.y ?? 68;
    if (Math.abs(py - cy) < 10 && cx - px < minGap) {
      const shift = Math.min(28, px + minGap - cx);
      adjustments.set(curr.id, shift);
    }
  }

  if (adjustments.size === 0) return layers;
  return layers.map((l) => {
    const dx = adjustments.get(l.id);
    if (!dx) return l;
    return {
      ...l,
      keyframes: l.keyframes.map((k) => ({
        ...k,
        x: Math.max(10, Math.min(88, k.x + dx)),
      })),
    };
  });
}

function snapGroundAndCleanLayer(layer: SceneLayer, groundStyle: string): SceneLayer {
  let next = layer;
  if (next.kind === 'character_human') {
    const y0 = next.keyframes[0]?.y ?? 68;
    const isFlying = next.motionBehavior.idleAction === 'fly' || next.props.style === 'superhero';
    if (!isFlying && (y0 < 54 || y0 > 80)) {
      const targetY = next.props.pose === 'sitting' ? 67 : 69;
      next = {
        ...next,
        keyframes: next.keyframes.map((k) => ({ ...k, y: targetY })),
      };
    }
  } else if (next.kind === 'building') {
    const y0 = next.keyframes[0]?.y ?? 57;
    if (y0 < 40 || y0 > 68) {
      next = {
        ...next,
        keyframes: next.keyframes.map((k) => ({ ...k, y: 57 })),
      };
    }
  } else if (['car', 'bus', 'train', 'bicycle'].includes(next.kind)) {
    const y0 = next.keyframes[0]?.y ?? 75;
    if (y0 < 62 || y0 > 88) {
      next = {
        ...next,
        keyframes: next.keyframes.map((k) => ({ ...k, y: 75 })),
      };
    }
  }
  if (groundStyle === 'space' && next.kind === 'cloud') {
    return { ...next, visible: false };
  }
  return next;
}

/**
 * Shared Scene Quality Doctor used across ALL 3 modes (Local, Browser AI, Cloud AI).
 * Fixes missing Hindi actors, indoor/outdoor mismatches, overlapping characters,
 * weak 1-2 shape custom drawings, mood mismatches, and missing currency callouts.
 */
export function polishShotQuality(
  shot: StoryShot,
  originalPrompt: string,
  prevShot?: StoryShot
): StoryShot {
  const combined = `${originalPrompt} ${shot.prompt}`.toLowerCase();
  let env = { ...shot.environment };
  let layers = shot.layers.map((l) => ({ ...l, props: { ...l.props }, keyframes: l.keyframes.map((k) => ({ ...k })) }));

  // 1. Remove clouds in space
  if (env.groundStyle === 'space') {
    layers = layers.filter((l) => l.kind !== 'cloud');
  }

  // 2. Multi-shot indoor office continuity (e.g. Rohit Shot 2 "laptop par kaam")
  if (
    prevShot?.environment.groundStyle === 'floor' &&
    /(laptop|work|kaam|office|desk|computer|typing|लैपटॉप|काम|ऑफिस)/i.test(combined) &&
    !/(park|garden|outside|bahar|street|road|पार्क|बाहर|सड़क)/i.test(combined)
  ) {
    env = {
      ...env,
      groundStyle: 'floor',
      skyTop: prevShot.environment.skyTop,
      skyBottom: prevShot.environment.skyBottom,
      groundColor: prevShot.environment.groundColor,
      groundAccent: prevShot.environment.groundAccent,
      celestialType: 'none',
    };
    layers = layers.filter((l) => l.kind !== 'cloud' && l.kind !== 'tree');
    if (!layers.some((l) => l.kind === 'table')) {
      layers.push({
        id: `doc_table_${Date.now()}`,
        name: 'Office Desk',
        kind: 'table',
        visible: true,
        zIndex: 6,
        size: 22,
        flipX: false,
        props: { primaryColor: '#92400E', secondaryColor: '#78350F', style: 'wood' },
        keyframes: [
          { time: 0, x: 56, y: 72, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x: 56, y: 72, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0, trailEffect: 'none', squashStretch: false },
      });
    }
    if (!layers.some((l) => l.kind === 'chair')) {
      layers.push({
        id: `doc_chair_${Date.now()}`,
        name: 'Office Chair',
        kind: 'chair',
        visible: true,
        zIndex: 5,
        size: 16,
        flipX: false,
        props: { primaryColor: '#334155' },
        keyframes: [
          { time: 0, x: 38, y: 71, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x: 38, y: 71, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0, trailEffect: 'none', squashStretch: false },
      });
    }
    layers = layers.map((l) =>
      l.kind === 'character_human'
        ? {
            ...l,
            props: { ...l.props, pose: 'sitting', expression: 'focused', heldItem: 'laptop' },
            keyframes: [
              { time: 0, x: 38, y: 68, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
              { time: 1, x: 38, y: 68, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
            ],
            motionBehavior: { ...l.motionBehavior, idleAction: 'none' },
          }
        : l
    );
  }

  // 3. Remove indoor TV screens from outdoor parks
  if (env.groundStyle === 'hills' || env.groundStyle === 'grass') {
    layers = layers.filter((l) => !(l.kind === 'tv_screen' && l.props.style !== 'board'));
  }

  // 4. Indoor kitchen fix: remove Street Food Cart if indoors, add Kitchen Stove + Tea Kettle
  const isKitchen = /(kitchen|rasoi|किचन|रसोई|खाना बना)/i.test(combined);
  if (isKitchen || env.groundStyle === 'floor') {
    layers = layers.filter((l) => !/street food cart/i.test(l.name));
  }
  if (isKitchen) {
    env = { ...env, groundStyle: 'floor', celestialType: 'none' };
    layers = layers.filter((l) => l.kind !== 'cloud' && l.kind !== 'tree');
  }

  // 5. Astronaut missing on moon / space cricket fix
  if (/(astronaut|एस्ट्रोनॉट|अंतरिक्ष यात्री)/i.test(combined)) {
    layers = layers.filter((l) => !(l.kind === 'prop_badge' && /astronaut|एस्ट्रोनॉट|अंतरिक्ष/i.test(l.name)));
    const hasAstro = layers.some(
      (l) => l.kind === 'character_human' && l.props.style === 'astronaut'
    );
    if (!hasAstro) {
      const wantsCricket = /(cricket|bat|क्रिकेट|बल्ला)/i.test(combined);
      layers.push(
        makeCharLayer(`doc_astro_${Date.now()}`, 'Astronaut', 46, 68, {
          style: 'astronaut',
          primaryColor: '#F8FAFC',
          accentColor: '#38BDF8',
          expression: 'excited',
          heldItem: wantsCricket ? 'bat' : undefined,
          idleAction: wantsCricket ? 'bounce' : 'float',
          size: 24,
          zIndex: 13,
        })
      );
      if (wantsCricket && !layers.some((l) => l.kind === 'ball')) {
        layers.push({
          id: `doc_cball_${Date.now()}`,
          name: 'Cricket Ball',
          kind: 'ball',
          visible: true,
          zIndex: 14,
          size: 8,
          flipX: false,
          props: { primaryColor: '#DC2626', secondaryColor: '#FFFFFF' },
          keyframes: [
            { time: 0, x: 52, y: 62, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
            { time: 1, x: 84, y: 26, scale: 0.7, rotation: 540, opacity: 1, easing: 'easeInOut' },
          ],
          motionBehavior: { idleAction: 'spin', actionSpeed: 2, actionAmplitude: 0.6, trailEffect: 'speedlines', squashStretch: false },
        });
      }
    }
    // Keep stumps neatly on the right side
    layers = layers.map((l) =>
      /stumps/i.test(l.name)
        ? {
            ...l,
            keyframes: l.keyframes.map((k) => ({ ...k, x: 74, y: 69 })),
          }
        : l
    );
  }

  // 6. Police chasing Thief fix
  if (/(police|पुलिस)/i.test(combined) && /(thief|robber|chor|चोर|लुटेरा)/i.test(combined)) {
    env = { ...env, groundStyle: 'city' };
    layers = layers.filter((l) => l.kind !== 'tree');
    if (!layers.some((l) => /thief|चोर/i.test(l.name))) {
      layers.push(
        makeCharLayer(`doc_thief_${Date.now()}`, 'Thief', 46, 69, {
          style: 'boy',
          primaryColor: '#1E293B',
          secondaryColor: '#0F172A',
          headAccessory: 'mask',
          heldItem: 'bag',
          expression: 'scared',
          idleAction: 'run',
          moveToX: 88,
          size: 22,
          zIndex: 12,
        })
      );
    }
    layers = layers.map((l) =>
      l.kind === 'character_human' && l.props.style === 'police'
        ? {
            ...l,
            props: { ...l.props, expression: 'angry' },
            keyframes: [
              { time: 0, x: 16, y: 69, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
              { time: 1, x: 64, y: 69, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
            ],
            motionBehavior: { ...l.motionBehavior, idleAction: 'run', actionSpeed: 1.7, trailEffect: 'speedlines' },
          }
        : l
    );
  }

  // 7. Doctor checking sick kid in hospital fix
  if (
    /(doctor|डॉक्टर)/i.test(combined) &&
    /(sick|ill|patient|kid|child|bacch|बीमार|मरीज|बच्चे|बच्चा)/i.test(combined)
  ) {
    env = {
      ...env,
      groundStyle: 'floor',
      skyTop: '#ECFEFF',
      skyBottom: '#CFFAFE',
      groundColor: '#E2E8F0',
      groundAccent: '#CBD5E1',
      celestialType: 'none',
    };
    layers = layers.filter((l) => l.kind !== 'cloud' && l.kind !== 'tree' && l.kind !== 'building');
    if (!layers.some((l) => l.kind === 'bed')) {
      layers.push({
        id: `doc_hbed_${Date.now()}`,
        name: 'Hospital Bed',
        kind: 'bed',
        visible: true,
        zIndex: 6,
        size: 28,
        flipX: false,
        props: { primaryColor: '#38BDF8', secondaryColor: '#FFFFFF' },
        keyframes: [
          { time: 0, x: 66, y: 72, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x: 66, y: 72, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0, trailEffect: 'none', squashStretch: false },
      });
    }
    layers = layers.map((l) => {
      if (l.kind === 'character_human' && l.props.style === 'doctor') {
        return {
          ...l,
          props: { ...l.props, heldItem: l.props.heldItem || 'medical_kit', expression: 'focused' },
          keyframes: [
            { time: 0, x: 34, y: 69, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
            { time: 1, x: 40, y: 69, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          ],
          motionBehavior: { ...l.motionBehavior, idleAction: 'none' },
        };
      }
      if (l.kind === 'character_human' && /kid|child|boy|patient|बच्च|मरीज/i.test(l.name)) {
        return {
          ...l,
          name: 'Sick Kid',
          props: { ...l.props, pose: 'sleeping', expression: 'sad' },
          keyframes: [
            { time: 0, x: 66, y: 67, scale: 0.9, rotation: 0, opacity: 1, easing: 'linear' },
            { time: 1, x: 66, y: 67, scale: 0.9, rotation: 0, opacity: 1, easing: 'linear' },
          ],
          motionBehavior: { ...l.motionBehavior, idleAction: 'none' },
        };
      }
      return l;
    });
    if (!layers.some((l) => /heart monitor/i.test(l.name))) {
      layers.push({
        id: `doc_monitor_${Date.now()}`,
        name: 'Heart Monitor',
        kind: 'custom_shape',
        visible: true,
        zIndex: 8,
        size: 16,
        flipX: false,
        props: {
          primaryColor: '#1E293B',
          customShapes: [
            { shape: 'rect', cx: 0, cy: -14, w: 46, h: 32, cornerRadius: 4, fill: '#0F172A', stroke: '#94A3B8', strokeWidth: 2 },
            { shape: 'rect', cx: 0, cy: -14, w: 38, h: 24, cornerRadius: 2, fill: '#064E3B', stroke: '#10B981', strokeWidth: 1 },
            { shape: 'line', x1: -17, y1: -14, x2: -8, y2: -14, stroke: '#34D399', strokeWidth: 2.2 },
            { shape: 'line', x1: -8, y1: -14, x2: -4, y2: -22, stroke: '#34D399', strokeWidth: 2.2 },
            { shape: 'line', x1: -4, y1: -22, x2: 1, y2: -6, stroke: '#34D399', strokeWidth: 2.2 },
            { shape: 'line', x1: 1, y1: -6, x2: 6, y2: -18, stroke: '#34D399', strokeWidth: 2.2 },
            { shape: 'line', x1: 6, y1: -18, x2: 10, y2: -14, stroke: '#34D399', strokeWidth: 2.2 },
            { shape: 'line', x1: 10, y1: -14, x2: 17, y2: -14, stroke: '#34D399', strokeWidth: 2.2 },
            { shape: 'rect', cx: 0, cy: 14, w: 6, h: 28, fill: '#64748B', stroke: '#334155', strokeWidth: 1.5 },
            { shape: 'rect', cx: 0, cy: 29, w: 28, h: 5, cornerRadius: 2, fill: '#475569', stroke: '#1E293B', strokeWidth: 1.5 },
            { shape: 'circle', cx: 14, cy: -22, r: 2.5, fill: '#EF4444' },
          ],
        },
        keyframes: [
          { time: 0, x: 84, y: 65, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x: 84, y: 65, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'pulse', actionSpeed: 1.2, actionAmplitude: 0.25, trailEffect: 'none', squashStretch: false },
      });
    }
  }

  // 7b. Diwali / Diya festive night fix ('जल रहा है' wrongly triggers 'ocean' in Hindi!)
  if (/(diwali|diya|deepak|दिवाली|दीया|दीपक)/i.test(combined)) {
    const wantsIndoor = env.groundStyle === 'floor' && !/(outside|bahar|ghar ke bahar|बाहर)/i.test(combined);
    env = {
      ...env,
      groundStyle: wantsIndoor ? 'floor' : 'city',
      groundColor: wantsIndoor ? env.groundColor : '#334155',
      groundAccent: wantsIndoor ? env.groundAccent : '#1E293B',
      skyTop: '#0F172A',
      skyBottom: '#312E81',
      celestialType: wantsIndoor ? 'none' : 'moon',
      celestialColor: '#FDE68A',
      celestialX: 80,
      celestialY: 18,
      atmosphere: 'sparkles',
      atmosphereIntensity: 0.7,
    };
    layers = layers.filter((l) => l.kind !== 'cloud' && !/whale|shark|fish|submarine/i.test(l.name));
  }

  // 7c. School Bus deduplication (remove generic duplicate 'bus' layer so only crisp yellow School Bus shows)
  if (/(school bus|स्कूल बस)/i.test(combined)) {
    layers = layers.filter((l) => l.kind !== 'bus');
  }

  // 8. Crying man emotional overcast mood + tear arc into bucket
  if (/(cry|crying|ro raha|rona|tears|aansu|रो रहा|आंसू|रोते)/i.test(combined)) {
    if (env.groundStyle === 'city' && env.skyTop.toLowerCase() === '#0ea5e9') {
      env = {
        ...env,
        skyTop: '#334155',
        skyBottom: '#94A3B8',
        celestialType: 'none',
        atmosphere: env.atmosphere === 'none' ? 'rain' : env.atmosphere,
        atmosphereIntensity: 0.45,
      };
    }
    if (/(bucket|balti|बाल्टी)/i.test(combined)) {
      layers = layers.map((l) =>
        l.kind === 'character_human'
          ? { ...l, props: { ...l.props, expression: 'crying', accessory: 'tears_arc' } }
          : l.kind === 'bucket'
            ? { ...l, props: { ...l.props, fillLevel: 0.85, liquidColor: '#38BDF8', animatedFill: true } }
            : l
      );
    }
  }

  // 9. Taj Mahal sunset cleanup (remove sakura petals)
  if (/taj|ताज/i.test(combined) && /(shaam|evening|sunset|शाम)/i.test(combined)) {
    env = {
      ...env,
      skyTop: '#7C2D12',
      skyBottom: '#FDBA74',
      celestialType: 'sun',
      celestialY: 36,
      celestialColor: '#FB923C',
      atmosphere: 'none',
    };
  }

  // 10. Security Guard booth spacing + remove awkward +money prop
  if (/(security guard|guard|सिक्योरिटी गार्ड|चौकीदार)/i.test(combined)) {
    layers = layers.map((l) => {
      if (l.kind === 'character_human') {
        const cleanedHeld = l.props.heldItem === 'money' ? 'torch' : l.props.heldItem;
        return {
          ...l,
          props: { ...l.props, style: 'police', headAccessory: 'cap', heldItem: cleanedHeld },
          keyframes: [
            { time: 0, x: 44, y: 69, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
            { time: 1, x: 48, y: 69, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          ],
          motionBehavior: { ...l.motionBehavior, idleAction: 'none' },
        };
      }
      if (/security booth/i.test(l.name)) {
        return {
          ...l,
          keyframes: l.keyframes.map((k) => ({ ...k, x: 20, y: 66 })),
        };
      }
      return l;
    });
  }

  // 11. Tractor & Farmer spacing (don't overlap at x=16!)
  if (layers.some((l) => /tractor/i.test(l.name)) && layers.some((l) => l.kind === 'character_human')) {
    layers = layers.map((l) =>
      l.kind === 'character_human' && (l.keyframes[0]?.x ?? 0) < 25
        ? {
            ...l,
            keyframes: [
              { time: 0, x: 42, y: 69, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
              { time: 1, x: 64, y: 69, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
            ],
          }
        : l
    );
  }

  // 12. Ensure currency/stat callout bubble exists if prompt contains money/salary/number
  const currencyText = extractCurrencyCallout(originalPrompt);
  if (
    currencyText &&
    !layers.some(
      (l) =>
        (l.kind === 'speech_bubble' || l.kind === 'digital_report') &&
        l.props.text &&
        /\d/.test(l.props.text)
    )
  ) {
    layers.push({
      id: `doc_stat_${Date.now()}`,
      name: currencyText,
      kind: 'speech_bubble',
      visible: true,
      zIndex: 20,
      size: 18,
      flipX: false,
      props: { primaryColor: '#FFFFFF', secondaryColor: '#0F172A', text: currencyText },
      keyframes: [
        { time: 0, x: 50, y: 26, scale: 0.9, rotation: 0, opacity: 1, easing: 'spring' },
        { time: 1, x: 50, y: 24, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
      ],
      motionBehavior: { idleAction: 'float', actionSpeed: 0.8, actionAmplitude: 0.4, trailEffect: 'none', squashStretch: false },
    });
  }

  // 13. Add relevant extra trained vectors (skip indoor assets outdoors & vice-versa!)
  const isIndoor = env.groundStyle === 'floor';
  for (const [idx, asset] of EXTRA_TRAINED_VECTORS.entries()) {
    if (asset.indoorOnly && !isIndoor) continue;
    if (asset.excludeIndoor && isIndoor) continue;
    const hit = asset.keywords.some((kw) => combined.includes(kw));
    if (!hit) continue;
    if (layers.some((l) => l.name.toLowerCase() === asset.name.toLowerCase())) continue;
    // Don't add extra street lamp if already plenty of props
    if (asset.id === 'street_lamp' && layers.length >= 6) continue;
      const isSchoolBusStanding =
        asset.id === 'school_bus' &&
        /(standing|stand|khade|near|paas|pass|खड़े|पास)/i.test(combined);
      const shouldDrive = asset.idleAction === 'drive' && !isSchoolBusStanding;
      layers.push({
      id: `extra_${asset.id}_${idx}_${Date.now()}`,
      name: asset.name,
      kind: 'custom_shape',
      visible: true,
      zIndex: asset.zIndex,
      size: asset.size,
      flipX: false,
      props: { primaryColor: asset.primaryColor, customShapes: asset.customShapes },
      keyframes: shouldDrive
        ? [
            { time: 0, x: 18, y: asset.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
            { time: 1, x: 84, y: asset.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          ]
        : [
            { time: 0, x: isSchoolBusStanding ? 54 : asset.defaultX, y: asset.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
            { time: 1, x: isSchoolBusStanding ? 54 : asset.defaultX, y: asset.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          ],
      motionBehavior: {
        idleAction: isSchoolBusStanding ? 'none' : asset.idleAction,
        actionSpeed: 1,
        actionAmplitude: 0.7,
        trailEffect: isSchoolBusStanding ? 'none' : (asset.trailEffect || 'none'),
        squashStretch: false,
      },
    });
  }

  // 14. Snap grounded positions, filter hidden space clouds, and spread colliding actors
  layers = layers.map((l) => snapGroundAndCleanLayer(l, env.groundStyle)).filter((l) => l.visible);
  layers = spreadCollidingActors(layers);

  // 15. Ensure subtle smooth camera movement (never dead frozen)
  const camera = { ...shot.camera };
  if (Math.abs(camera.zoomEnd - camera.zoomStart) < 0.01 && Math.abs(camera.panXEnd - camera.panXStart) < 0.5) {
    camera.zoomStart = 1;
    camera.zoomEnd = 1.07;
  }

  return {
    ...shot,
    environment: env,
    camera,
    layers,
  };
}

export function polishSceneQuality(scene: AnimationScene, originalPrompt: string): AnimationScene {
  if (scene.shots && scene.shots.length > 0) {
    let prev: StoryShot | undefined;
    const polishedShots = scene.shots.map((s) => {
      const p = polishShotQuality(s, scene.shots!.length === 1 ? originalPrompt : s.prompt, prev);
      prev = p;
      return p;
    });
    const activeIdx = Math.min(scene.activeShotIndex ?? 0, polishedShots.length - 1);
    const active = polishedShots[activeIdx];
    return {
      ...scene,
      shots: polishedShots,
      environment: active.environment,
      camera: active.camera,
      layers: active.layers,
    };
  }

  const singleShot: StoryShot = {
    id: 'single',
    title: scene.title,
    prompt: originalPrompt,
    duration: scene.duration,
    transition: 'fade',
    environment: scene.environment,
    camera: scene.camera,
    layers: scene.layers,
    voiceover: scene.voiceover,
  };
  const polished = polishShotQuality(singleShot, originalPrompt);
  return {
    ...scene,
    environment: polished.environment,
    camera: polished.camera,
    layers: polished.layers,
  };
}
