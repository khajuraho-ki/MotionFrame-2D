import type {
  AnimationScene,
  AspectRatio,
  CustomShapePrimitive,
  LayerKind,
  SceneLayer,
} from '../types/animation';
import { applyMotionPromptToScene } from './promptParser';
import { polishSceneQuality } from './sceneQualityDoctor';

const TRAINED_SCENES_KEY = 'motionframe_trained_scenes_v2';
const TRAINED_VECTORS_KEY = 'motionframe_trained_vectors_v2';
const MAX_TRAINED_SCENES = 80;
const MAX_TRAINED_VECTORS = 140;

export interface TrainedVectorAsset {
  id: string;
  name: string;
  keywords: string[];
  size: number;
  defaultY: number;
  zIndex: number;
  idleAction: SceneLayer['motionBehavior']['idleAction'];
  trailEffect?: SceneLayer['motionBehavior']['trailEffect'];
  primaryColor: string;
  customShapes: CustomShapePrimitive[];
  learnedFromAI?: boolean;
}

interface StoredTrainedScene {
  id: string;
  prompt: string;
  tokens: string[];
  scene: AnimationScene;
  savedAt: number;
}

const STOPWORDS = new Set([
  'ka', 'ki', 'ke', 'ko', 'me', 'mein', 'par', 'pe', 'se', 'ne', 'hai', 'hain', 'tha', 'thi', 'the',
  'ho', 'hota', 'hoti', 'hote', 'kar', 'raha', 'rahi', 'rahe', 'karna', 'karta', 'karti', 'karte',
  'aur', 'ya', 'bhi', 'ek', 'ye', 'yeh', 'wo', 'woh', 'is', 'us', 'ab', 'fir', 'phir', 'to', 'hi',
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'and',
  'or', 'by', 'from', 'as', 'into', 'very', 'please', 'make', 'create', 'video', 'scene', 'animation',
  'का', 'की', 'के', 'को', 'में', 'पर', 'से', 'ने', 'है', 'हैं', 'था', 'थी', 'थे', 'हो', 'रहा', 'रही',
  'रहे', 'और', 'या', 'भी', 'एक', 'यह', 'वह', 'अब', 'फिर', 'तो', 'ही', 'कर', 'करता', 'करती', 'करते',
  'करो', 'बनाओ', 'दिखाओ', 'दे', 'दो', 'साथ', 'वाला', 'वाली', 'वाले', 'बहुत', 'अच्छा', 'साफ', 'हुए',
]);

function tokenize(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[।,.!?;:"'()[\]{}\-–—/\\|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of cleaned.split(' ')) {
    if (w.length < 2) continue;
    if (STOPWORDS.has(w)) continue;
    if (!seen.has(w)) {
      seen.add(w);
      out.push(w);
    }
  }
  return out;
}

export const BUILTIN_TRAINED_VECTORS: TrainedVectorAsset[] = [
  {
    id: 'eiffel_tower',
    name: 'Eiffel Tower',
    keywords: ['eiffel', 'eiffel tower', 'एफिल', 'पेरिस', 'paris'],
    size: 40,
    defaultY: 54,
    zIndex: 3,
    idleAction: 'none',
    primaryColor: '#78716C',
    customShapes: [
      { shape: 'polygon', points: [[-26, 48], [-12, 48], [-6, 18], [6, 18], [12, 48], [26, 48], [10, -4], [4, -46], [0, -50], [-4, -46], [-10, -4]], fill: '#8B7355', stroke: '#1E1B18', strokeWidth: 2 },
      { shape: 'arc', cx: 0, cy: 48, rx: 12, ry: 16, startAngle: 180, endAngle: 360, fill: '#BAE6FD', stroke: '#1E1B18', strokeWidth: 1.8 },
      { shape: 'rect', cx: 0, cy: 18, w: 30, h: 4, fill: '#57534E', stroke: '#1E1B18', strokeWidth: 1.6 },
      { shape: 'rect', cx: 0, cy: -4, w: 18, h: 4, fill: '#57534E', stroke: '#1E1B18', strokeWidth: 1.6 },
      { shape: 'line', x1: -14, y1: 18, x2: -6, y2: -4, stroke: '#44403C', strokeWidth: 1.5 },
      { shape: 'line', x1: 14, y1: 18, x2: 6, y2: -4, stroke: '#44403C', strokeWidth: 1.5 },
      { shape: 'line', x1: 0, y1: -50, x2: 0, y2: -60, stroke: '#1E1B18', strokeWidth: 2 },
      { shape: 'circle', cx: 0, cy: -60, r: 2, fill: '#FDE047', stroke: '#1E1B18', strokeWidth: 1 },
    ],
  },
  {
    id: 'taj_mahal',
    name: 'Taj Mahal',
    keywords: ['taj mahal', 'taj', 'ताजमहल', 'ताज महल', 'agra', 'आगरा'],
    size: 42,
    defaultY: 56,
    zIndex: 3,
    idleAction: 'none',
    primaryColor: '#F8FAFC',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 36, w: 84, h: 12, fill: '#E2E8F0', stroke: '#334155', strokeWidth: 1.8 },
      { shape: 'rect', cx: 0, cy: 16, w: 50, h: 28, fill: '#FFFFFF', stroke: '#334155', strokeWidth: 2 },
      { shape: 'ellipse', cx: 0, cy: -6, rx: 16, ry: 18, fill: '#F8FAFC', stroke: '#334155', strokeWidth: 2 },
      { shape: 'ellipse', cx: -16, cy: -1, rx: 6, ry: 7, fill: '#F8FAFC', stroke: '#334155', strokeWidth: 1.6 },
      { shape: 'ellipse', cx: 16, cy: -1, rx: 6, ry: 7, fill: '#F8FAFC', stroke: '#334155', strokeWidth: 1.6 },
      { shape: 'line', x1: 0, y1: -24, x2: 0, y2: -32, stroke: '#334155', strokeWidth: 2 },
      { shape: 'arc', cx: 0, cy: 30, rx: 9, ry: 16, startAngle: 180, endAngle: 360, fill: '#CBD5E1', stroke: '#334155', strokeWidth: 1.8 },
      { shape: 'rect', cx: -34, cy: 8, w: 6, h: 40, fill: '#FFFFFF', stroke: '#334155', strokeWidth: 1.6 },
      { shape: 'rect', cx: 34, cy: 8, w: 6, h: 40, fill: '#FFFFFF', stroke: '#334155', strokeWidth: 1.6 },
      { shape: 'circle', cx: -34, cy: -14, r: 4, fill: '#F1F5F9', stroke: '#334155', strokeWidth: 1.5 },
      { shape: 'circle', cx: 34, cy: -14, r: 4, fill: '#F1F5F9', stroke: '#334155', strokeWidth: 1.5 },
    ],
  },
  {
    id: 'pyramid',
    name: 'Great Pyramid',
    keywords: ['pyramid', 'egypt', 'पिरामिड', 'मिस्र'],
    size: 38,
    defaultY: 58,
    zIndex: 3,
    idleAction: 'none',
    primaryColor: '#D97706',
    customShapes: [
      { shape: 'polygon', points: [[-48, 36], [0, -34], [14, 36]], fill: '#F59E0B', stroke: '#78350F', strokeWidth: 2 },
      { shape: 'polygon', points: [[0, -34], [48, 36], [14, 36]], fill: '#B45309', stroke: '#78350F', strokeWidth: 2 },
      { shape: 'polygon', points: [[-8, -22], [0, -34], [8, -22]], fill: '#FDE68A', stroke: '#78350F', strokeWidth: 1.5 },
      { shape: 'line', x1: -28, y1: 12, x2: 26, y2: 12, stroke: '#92400E', strokeWidth: 1.2 },
      { shape: 'line', x1: -38, y1: 24, x2: 36, y2: 24, stroke: '#92400E', strokeWidth: 1.2 },
      { shape: 'rect', cx: 12, cy: 31, w: 6, h: 10, fill: '#451A03', stroke: '#78350F', strokeWidth: 1.2 },
    ],
  },
  {
    id: 'blue_whale',
    name: 'Blue Whale',
    keywords: ['whale', 'blue whale', 'व्हेल', 'मछली'],
    size: 28,
    defaultY: 56,
    zIndex: 10,
    idleAction: 'swim',
    trailEffect: 'bubbles',
    primaryColor: '#0284C7',
    customShapes: [
      { shape: 'ellipse', cx: 2, cy: 2, rx: 34, ry: 16, fill: '#0284C7', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'ellipse', cx: 6, cy: 11, rx: 24, ry: 7, fill: '#BAE6FD', stroke: '#0F172A', strokeWidth: 1.2 },
      { shape: 'polygon', points: [[-28, 0], [-48, -14], [-40, 2], [-48, 16]], fill: '#0369A1', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'polygon', points: [[4, -12], [12, -20], [18, -11]], fill: '#0369A1', stroke: '#0F172A', strokeWidth: 1.8 },
      { shape: 'ellipse', cx: 10, cy: 10, rx: 10, ry: 4, rotation: 28, fill: '#0369A1', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'circle', cx: 24, cy: -1, r: 2.5, fill: '#0F172A' },
      { shape: 'circle', cx: 25, cy: -2, r: 0.9, fill: '#FFFFFF' },
      { shape: 'line', x1: 18, y1: -14, x2: 14, y2: -28, stroke: '#E0F2FE', strokeWidth: 2.5 },
      { shape: 'line', x1: 18, y1: -14, x2: 24, y2: -26, stroke: '#E0F2FE', strokeWidth: 2.5 },
    ],
  },
  {
    id: 'submarine',
    name: 'Submarine',
    keywords: ['submarine', 'पनडुब्बी', 'sub'],
    size: 26,
    defaultY: 44,
    zIndex: 11,
    idleAction: 'float',
    trailEffect: 'bubbles',
    primaryColor: '#EAB308',
    customShapes: [
      { shape: 'rect', cx: 0, cy: -16, w: 18, h: 14, cornerRadius: 4, fill: '#CA8A04', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: 4, cy: -28, w: 3, h: 12, fill: '#334155', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'rect', cx: 8, cy: -31, w: 7, h: 4, fill: '#0F172A' },
      { shape: 'ellipse', cx: 0, cy: 2, rx: 38, ry: 15, fill: '#EAB308', stroke: '#0F172A', strokeWidth: 2.2 },
      { shape: 'rect', cx: -40, cy: 2, w: 6, h: 14, cornerRadius: 2, fill: '#475569', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'circle', cx: -14, cy: 2, r: 5, fill: '#38BDF8', stroke: '#1E293B', strokeWidth: 2.2 },
      { shape: 'circle', cx: 2, cy: 2, r: 5, fill: '#38BDF8', stroke: '#1E293B', strokeWidth: 2.2 },
      { shape: 'circle', cx: 18, cy: 2, r: 5, fill: '#38BDF8', stroke: '#1E293B', strokeWidth: 2.2 },
      { shape: 'line', x1: -28, y1: -5, x2: 26, y2: -5, stroke: '#FEF08A', strokeWidth: 2, opacity: 0.7 },
    ],
  },
  {
    id: 'auto_rickshaw',
    name: 'Auto Rickshaw',
    keywords: ['rickshaw', 'auto', 'auto rickshaw', 'ऑटो', 'रिक्शा', 'tuk tuk'],
    size: 23,
    defaultY: 75,
    zIndex: 11,
    idleAction: 'drive',
    trailEffect: 'dust',
    primaryColor: '#16A34A',
    customShapes: [
      { shape: 'polygon', points: [[-34, -2], [-22, -24], [18, -24], [32, -2], [32, 16], [-34, 16]], fill: '#16A34A', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: -2, cy: -22, w: 46, h: 10, cornerRadius: 4, fill: '#FACC15', stroke: '#0F172A', strokeWidth: 1.8 },
      { shape: 'rect', cx: 16, cy: -8, w: 16, h: 14, cornerRadius: 3, fill: '#BAE6FD', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'rect', cx: -10, cy: -4, w: 24, h: 14, cornerRadius: 2, fill: '#1E293B', stroke: '#0F172A', strokeWidth: 1.4 },
      { shape: 'circle', cx: -20, cy: 20, r: 9, fill: '#0F172A', stroke: '#334155', strokeWidth: 2 },
      { shape: 'circle', cx: -20, cy: 20, r: 4, fill: '#CBD5E1' },
      { shape: 'circle', cx: 22, cy: 20, r: 9, fill: '#0F172A', stroke: '#334155', strokeWidth: 2 },
      { shape: 'circle', cx: 22, cy: 20, r: 4, fill: '#CBD5E1' },
      { shape: 'circle', cx: 33, cy: 4, r: 3.5, fill: '#FEF08A', stroke: '#0F172A', strokeWidth: 1.2 },
    ],
  },
  {
    id: 'security_booth',
    name: 'Security Booth',
    keywords: ['security booth', 'guard cabin', 'checkpost', 'बूथ', 'चौकी', 'केबिन', 'सिक्योरिटी गार्ड'],
    size: 26,
    defaultY: 66,
    zIndex: 5,
    idleAction: 'none',
    primaryColor: '#1E3A8A',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 6, w: 44, h: 52, cornerRadius: 2, fill: '#E2E8F0', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: -22, w: 54, h: 8, cornerRadius: 2, fill: '#1E3A8A', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: -6, w: 32, h: 18, cornerRadius: 2, fill: '#7DD3FC', stroke: '#0F172A', strokeWidth: 1.8 },
      { shape: 'rect', cx: 0, cy: 18, w: 44, h: 28, fill: '#1D4ED8', stroke: '#0F172A', strokeWidth: 1.8 },
      { shape: 'rect', cx: 0, cy: 31, w: 48, h: 5, fill: '#475569', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'line', x1: -12, y1: -14, x2: -12, y2: 2, stroke: '#0F172A', strokeWidth: 1.4 },
      { shape: 'circle', cx: -14, cy: -28, r: 4, fill: '#EF4444', stroke: '#0F172A', strokeWidth: 1.5 },
    ],
  },
  {
    id: 'cricket_stumps',
    name: 'Cricket Stumps',
    keywords: ['cricket', 'stumps', 'wicket', 'क्रिकेट', 'विकेट', 'स्टंप्स'],
    size: 16,
    defaultY: 69,
    zIndex: 8,
    idleAction: 'none',
    primaryColor: '#D97706',
    customShapes: [
      { shape: 'rect', cx: -12, cy: 4, w: 6, h: 60, cornerRadius: 2, fill: '#FDE68A', stroke: '#78350F', strokeWidth: 1.8 },
      { shape: 'rect', cx: 0, cy: 4, w: 6, h: 60, cornerRadius: 2, fill: '#FDE68A', stroke: '#78350F', strokeWidth: 1.8 },
      { shape: 'rect', cx: 12, cy: 4, w: 6, h: 60, cornerRadius: 2, fill: '#FDE68A', stroke: '#78350F', strokeWidth: 1.8 },
      { shape: 'rect', cx: -6, cy: -28, w: 12, h: 4, cornerRadius: 2, fill: '#DC2626', stroke: '#78350F', strokeWidth: 1.4 },
      { shape: 'rect', cx: 6, cy: -28, w: 12, h: 4, cornerRadius: 2, fill: '#DC2626', stroke: '#78350F', strokeWidth: 1.4 },
      { shape: 'rect', cx: 0, cy: 36, w: 36, h: 5, cornerRadius: 2, fill: '#78350F' },
    ],
  },
  {
    id: 'tractor',
    name: 'Tractor',
    keywords: ['tractor', 'ट्रैक्टर'],
    size: 26,
    defaultY: 74,
    zIndex: 11,
    idleAction: 'drive',
    trailEffect: 'dust',
    primaryColor: '#DC2626',
    customShapes: [
      { shape: 'rect', cx: -14, cy: -10, w: 24, h: 24, cornerRadius: 3, fill: '#DC2626', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: -14, cy: -12, w: 16, h: 12, cornerRadius: 2, fill: '#BAE6FD', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'rect', cx: 12, cy: 2, w: 34, h: 18, cornerRadius: 3, fill: '#EF4444', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: 22, cy: -14, w: 4, h: 18, fill: '#334155', stroke: '#0F172A', strokeWidth: 1.4 },
      { shape: 'circle', cx: -16, cy: 16, r: 15, fill: '#0F172A', stroke: '#334155', strokeWidth: 2 },
      { shape: 'circle', cx: -16, cy: 16, r: 7, fill: '#FACC15', stroke: '#0F172A', strokeWidth: 1.5 },
      { shape: 'circle', cx: 22, cy: 20, r: 9, fill: '#0F172A', stroke: '#334155', strokeWidth: 2 },
      { shape: 'circle', cx: 22, cy: 20, r: 4, fill: '#FACC15' },
    ],
  },
  {
    id: 'drone',
    name: 'Flying Drone',
    keywords: ['drone', 'quadcopter', 'ड्रोन'],
    size: 16,
    defaultY: 30,
    zIndex: 13,
    idleAction: 'float',
    primaryColor: '#334155',
    customShapes: [
      { shape: 'line', x1: -34, y1: -8, x2: 34, y2: -8, stroke: '#1E293B', strokeWidth: 4 },
      { shape: 'rect', cx: 0, cy: -4, w: 26, h: 12, cornerRadius: 5, fill: '#F8FAFC', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'circle', cx: 0, cy: 4, r: 6, fill: '#0F172A', stroke: '#38BDF8', strokeWidth: 1.8 },
      { shape: 'circle', cx: 0, cy: 4, r: 2.5, fill: '#38BDF8' },
      { shape: 'ellipse', cx: -32, cy: -14, rx: 14, ry: 2.5, fill: '#38BDF8', stroke: '#0F172A', strokeWidth: 1.2 },
      { shape: 'ellipse', cx: 32, cy: -14, rx: 14, ry: 2.5, fill: '#38BDF8', stroke: '#0F172A', strokeWidth: 1.2 },
      { shape: 'circle', cx: -32, cy: -8, r: 3, fill: '#EF4444' },
      { shape: 'circle', cx: 32, cy: -8, r: 3, fill: '#22C55E' },
    ],
  },
  {
    id: 'food_cart',
    name: 'Street Food Cart',
    keywords: ['food cart', 'tea stall', 'chai stall', 'chai ka thela', 'ठेला', 'रेहड़ी', 'चाय की दुकान', 'चाय का ठेला'],
    size: 26,
    defaultY: 68,
    zIndex: 7,
    idleAction: 'none',
    primaryColor: '#EA580C',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 10, w: 54, h: 24, cornerRadius: 2, fill: '#EA580C', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: -2, w: 60, h: 5, fill: '#FDE68A', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'line', x1: -24, y1: -4, x2: -24, y2: -28, stroke: '#451A03', strokeWidth: 3 },
      { shape: 'line', x1: 24, y1: -4, x2: 24, y2: -28, stroke: '#451A03', strokeWidth: 3 },
      { shape: 'polygon', points: [[-34, -26], [34, -26], [26, -38], [-26, -38]], fill: '#DC2626', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: -12, cy: -11, w: 12, h: 12, cornerRadius: 2, fill: '#E2E8F0', stroke: '#0F172A', strokeWidth: 1.4 },
      { shape: 'rect', cx: 10, cy: -8, w: 14, h: 8, cornerRadius: 2, fill: '#FACC15', stroke: '#0F172A', strokeWidth: 1.4 },
      { shape: 'circle', cx: -16, cy: 26, r: 9, fill: '#0F172A', stroke: '#334155', strokeWidth: 2 },
      { shape: 'circle', cx: 16, cy: 26, r: 9, fill: '#0F172A', stroke: '#334155', strokeWidth: 2 },
    ],
  },
  {
    id: 'dinosaur',
    name: 'Dinosaur',
    keywords: ['dinosaur', 'dino', 't-rex', 'trex', 'डायनासोर'],
    size: 28,
    defaultY: 66,
    zIndex: 11,
    idleAction: 'walk',
    primaryColor: '#16A34A',
    customShapes: [
      { shape: 'polygon', points: [[-44, 2], [-18, -6], [-10, 12], [-34, 14]], fill: '#15803D', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'ellipse', cx: -2, cy: 4, rx: 22, ry: 18, fill: '#16A34A', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'polygon', points: [[8, -10], [16, -28], [34, -28], [38, -14], [18, -10]], fill: '#16A34A', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: -12, cy: 18, w: 11, h: 20, cornerRadius: 4, fill: '#15803D', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: 4, cy: 18, w: 11, h: 20, cornerRadius: 4, fill: '#16A34A', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'circle', cx: 28, cy: -22, r: 2.8, fill: '#FACC15', stroke: '#0F172A', strokeWidth: 1.2 },
      { shape: 'circle', cx: 29, cy: -22, r: 1.2, fill: '#0F172A' },
      { shape: 'line', x1: 24, y1: -14, x2: 36, y2: -14, stroke: '#FFFFFF', strokeWidth: 2.5 },
    ],
  },
  {
    id: 'shark',
    name: 'Shark',
    keywords: ['shark', 'शार्क'],
    size: 26,
    defaultY: 48,
    zIndex: 11,
    idleAction: 'swim',
    trailEffect: 'bubbles',
    primaryColor: '#64748B',
    customShapes: [
      { shape: 'polygon', points: [[-6, -12], [2, -30], [14, -10]], fill: '#475569', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'polygon', points: [[-28, 0], [-46, -16], [-38, 2], [-46, 16]], fill: '#475569', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'ellipse', cx: 2, cy: 2, rx: 34, ry: 13, fill: '#64748B', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'ellipse', cx: 8, cy: 9, rx: 22, ry: 6, fill: '#E2E8F0' },
      { shape: 'circle', cx: 24, cy: -2, r: 2.3, fill: '#0F172A' },
      { shape: 'line', x1: 18, y1: 6, x2: 28, y2: 5, stroke: '#FFFFFF', strokeWidth: 2.5 },
      { shape: 'line', x1: 10, y1: -4, x2: 10, y2: 6, stroke: '#334155', strokeWidth: 1.5 },
      { shape: 'line', x1: 6, y1: -4, x2: 6, y2: 6, stroke: '#334155', strokeWidth: 1.5 },
    ],
  },
  {
    id: 'india_gate',
    name: 'India Gate',
    keywords: ['india gate', 'delhi', 'इंडिया गेट', 'दिल्ली'],
    size: 40,
    defaultY: 56,
    zIndex: 3,
    idleAction: 'none',
    primaryColor: '#D97706',
    customShapes: [
      { shape: 'rect', cx: 0, cy: 10, w: 56, h: 64, fill: '#D97706', stroke: '#451A03', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: -24, w: 62, h: 10, fill: '#B45309', stroke: '#451A03', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: -32, w: 46, h: 7, fill: '#F59E0B', stroke: '#451A03', strokeWidth: 1.8 },
      { shape: 'rect', cx: 0, cy: 20, w: 24, h: 44, fill: '#7DD3FC', stroke: '#451A03', strokeWidth: 2 },
      { shape: 'arc', cx: 0, cy: 2, rx: 12, ry: 12, startAngle: 180, endAngle: 360, fill: '#7DD3FC', stroke: '#451A03', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: 40, w: 68, h: 6, fill: '#92400E', stroke: '#451A03', strokeWidth: 1.5 },
    ],
  },
  {
    id: 'hot_air_balloon',
    name: 'Hot Air Balloon',
    keywords: ['hot air balloon', 'air balloon', 'गर्म हवा', 'गुब्बारा'],
    size: 24,
    defaultY: 28,
    zIndex: 9,
    idleAction: 'float',
    primaryColor: '#F43F5E',
    customShapes: [
      { shape: 'line', x1: -8, y1: 12, x2: -6, y2: 28, stroke: '#451A03', strokeWidth: 1.5 },
      { shape: 'line', x1: 8, y1: 12, x2: 6, y2: 28, stroke: '#451A03', strokeWidth: 1.5 },
      { shape: 'rect', cx: 0, cy: 33, w: 16, h: 12, cornerRadius: 2, fill: '#92400E', stroke: '#0F172A', strokeWidth: 1.8 },
      { shape: 'ellipse', cx: 0, cy: -8, rx: 24, ry: 26, fill: '#F43F5E', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'ellipse', cx: 0, cy: -8, rx: 12, ry: 26, fill: '#FACC15', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'ellipse', cx: 0, cy: -8, rx: 4, ry: 26, fill: '#38BDF8', stroke: '#0F172A', strokeWidth: 1.2 },
    ],
  },
  {
    id: 'windmill',
    name: 'Windmill',
    keywords: ['windmill', 'turbine', 'पवन चक्की', 'विंडमिल'],
    size: 32,
    defaultY: 60,
    zIndex: 4,
    idleAction: 'none',
    primaryColor: '#F8FAFC',
    customShapes: [
      { shape: 'polygon', points: [[-6, 40], [-3, -24], [3, -24], [6, 40]], fill: '#F1F5F9', stroke: '#334155', strokeWidth: 2 },
      { shape: 'polygon', points: [[0, -24], [-4, -56], [4, -56]], fill: '#FFFFFF', stroke: '#334155', strokeWidth: 1.8 },
      { shape: 'polygon', points: [[0, -24], [28, -8], [24, -1]], fill: '#FFFFFF', stroke: '#334155', strokeWidth: 1.8 },
      { shape: 'polygon', points: [[0, -24], [-28, -8], [-24, -1]], fill: '#FFFFFF', stroke: '#334155', strokeWidth: 1.8 },
      { shape: 'circle', cx: 0, cy: -24, r: 5, fill: '#38BDF8', stroke: '#0F172A', strokeWidth: 1.8 },
    ],
  },
  {
    id: 'owl',
    name: 'Owl',
    keywords: ['owl', 'उल्लू'],
    size: 16,
    defaultY: 50,
    zIndex: 10,
    idleAction: 'sway',
    primaryColor: '#78350F',
    customShapes: [
      { shape: 'ellipse', cx: 0, cy: 4, rx: 20, ry: 24, fill: '#92400E', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'ellipse', cx: 0, cy: 10, rx: 13, ry: 14, fill: '#FDE68A' },
      { shape: 'polygon', points: [[-16, -16], [-10, -28], [-4, -16]], fill: '#78350F', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'polygon', points: [[16, -16], [10, -28], [4, -16]], fill: '#78350F', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'circle', cx: -8, cy: -4, r: 7, fill: '#FFFFFF', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'circle', cx: 8, cy: -4, r: 7, fill: '#FFFFFF', stroke: '#0F172A', strokeWidth: 1.6 },
      { shape: 'circle', cx: -8, cy: -4, r: 3.5, fill: '#0F172A' },
      { shape: 'circle', cx: 8, cy: -4, r: 3.5, fill: '#0F172A' },
      { shape: 'polygon', points: [[-4, 1], [4, 1], [0, 9]], fill: '#F59E0B', stroke: '#0F172A', strokeWidth: 1.4 },
    ],
  },
];

function loadJsonArray<T>(key: string): T[] {
  if (typeof window === 'undefined' || !('localStorage' in window)) return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function loadLearnedVectorAssets(): TrainedVectorAsset[] {
  return loadJsonArray<TrainedVectorAsset>(TRAINED_VECTORS_KEY).filter(
    (v) => v && Array.isArray(v.customShapes) && v.customShapes.length >= 3
  );
}

export function loadTrainedScenes(): StoredTrainedScene[] {
  return loadJsonArray<StoredTrainedScene>(TRAINED_SCENES_KEY).filter(
    (s) => s && s.scene && Array.isArray(s.tokens) && s.tokens.length > 0
  );
}

/**
 * Self-learning trainer: saves every successful AI Director storyboard AND any crisp
 * multi-shape custom vector art into permanent browser memory so future runs are
 * instant, free, and 100% unlimited.
 */
export function learnFromAiScene(scene: AnimationScene): void {
  if (typeof window === 'undefined' || !('localStorage' in window)) return;
  try {
    // 1. Save full scene blueprint (only if high quality >= 4 layers)
    const tokens = tokenize(scene.prompt);
    const layerCount = scene.shots?.length
      ? Math.max(...scene.shots.map((s) => s.layers.length))
      : scene.layers.length;
    if (tokens.length > 0 && layerCount >= 4) {
      const existingScenes = loadTrainedScenes().filter(
        (s) => s.prompt.trim().toLowerCase() !== scene.prompt.trim().toLowerCase()
      );
      const nextScenes: StoredTrainedScene[] = [
        {
          id: scene.id,
          prompt: scene.prompt.trim(),
          tokens,
          scene,
          savedAt: Date.now(),
        },
        ...existingScenes,
      ].slice(0, MAX_TRAINED_SCENES);
      window.localStorage.setItem(TRAINED_SCENES_KEY, JSON.stringify(nextScenes));
    }

    // 2. Save crisp custom vector art (>= 3 primitives)
    const learnedVectors = loadLearnedVectorAssets();
    const byName = new Map<string, TrainedVectorAsset>();
    for (const v of learnedVectors) byName.set(v.name.toLowerCase(), v);

    const allLayers: SceneLayer[] = scene.shots?.length
      ? scene.shots.flatMap((s) => s.layers)
      : scene.layers;

    let addedVector = false;
    for (const layer of allLayers) {
      if (
        layer.kind === 'custom_shape' &&
        Array.isArray(layer.props.customShapes) &&
        layer.props.customShapes.length >= 3
      ) {
        const key = layer.name.trim().toLowerCase();
        if (!key || key.length < 2) continue;
        byName.set(key, {
          id: `learned_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: layer.name.trim(),
          keywords: tokenize(layer.name),
          size: layer.size,
          defaultY: layer.keyframes[0]?.y ?? 64,
          zIndex: layer.zIndex,
          idleAction: layer.motionBehavior.idleAction,
          trailEffect: layer.motionBehavior.trailEffect,
          primaryColor: layer.props.primaryColor,
          customShapes: layer.props.customShapes,
          learnedFromAI: true,
        });
        addedVector = true;
      }
    }

    if (addedVector) {
      const merged = Array.from(byName.values()).slice(-MAX_TRAINED_VECTORS);
      window.localStorage.setItem(TRAINED_VECTORS_KEY, JSON.stringify(merged));
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function findTrainedSceneForPrompt(
  prompt: string,
  aspectRatio: AspectRatio
): AnimationScene | null {
  const queryTokens = tokenize(prompt);
  if (queryTokens.length === 0) return null;
  const querySet = new Set(queryTokens);

  const stored = loadTrainedScenes();
  let best: StoredTrainedScene | null = null;
  let bestScore = 0;

  for (const item of stored) {
    if (item.prompt.trim().toLowerCase() === prompt.trim().toLowerCase()) {
      return {
        ...item.scene,
        id: `scene_mem_${Date.now()}`,
        aspectRatio,
        updatedAt: Date.now(),
      };
    }
    const overlap = item.tokens.filter((t) => querySet.has(t)).length;
    const union = new Set([...item.tokens, ...queryTokens]).size;
    const score = union > 0 ? overlap / union : 0;
    if (overlap >= 2 && score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  if (best && bestScore >= 0.72) {
    return {
      ...best.scene,
      id: `scene_mem_${Date.now()}`,
      prompt,
      aspectRatio,
      updatedAt: Date.now(),
    };
  }
  return null;
}

export function matchTrainedVectorsForPrompt(prompt: string): TrainedVectorAsset[] {
  const lower = prompt.toLowerCase();
  const all = [...loadLearnedVectorAssets(), ...BUILTIN_TRAINED_VECTORS];
  const matched: TrainedVectorAsset[] = [];
  const usedNames = new Set<string>();

  for (const asset of all) {
    const nameKey = asset.name.toLowerCase();
    if (usedNames.has(nameKey)) continue;
    const hit = asset.keywords.some((kw) => kw.length >= 2 && lower.includes(kw.toLowerCase()));
    if (hit) {
      usedNames.add(nameKey);
      matched.push(asset);
    }
  }
  return matched.slice(0, 3);
}

export function enrichSceneWithTrainedVectors(
  scene: AnimationScene,
  prompt: string
): AnimationScene {
  const vectors = matchTrainedVectorsForPrompt(prompt);
  if (vectors.length === 0) return polishSceneQuality(scene, prompt);

  const injectIntoLayers = (layers: SceneLayer[], shotPrompt: string): SceneLayer[] => {
    const shotVectors = matchTrainedVectorsForPrompt(shotPrompt);
    const activeVectors = shotVectors.length > 0 ? shotVectors : [];
    if (activeVectors.length === 0) return layers;

    const existingNames = new Set(layers.map((l) => l.name.toLowerCase()));
    const landmarkIds = new Set(['eiffel_tower', 'taj_mahal', 'pyramid', 'india_gate']);
    const hasLandmark = activeVectors.some((a) => landmarkIds.has(a.id));
    const next = hasLandmark
      ? layers.filter(
          (l) =>
            !(
              l.kind === 'building' &&
              /office|royal castle|castle|city tower|tower/i.test(l.name)
            )
        )
      : [...layers];
    for (const [idx, asset] of activeVectors.entries()) {
      // Avoid duplicating if already present in shot
      if (existingNames.has(asset.name.toLowerCase())) continue;
      if (
        next.some(
          (l) =>
            l.kind === 'custom_shape' &&
            asset.keywords.some((kw) => l.name.toLowerCase().includes(kw))
        )
      ) {
        continue;
      }
      const xPos = asset.zIndex <= 4 ? 72 - idx * 24 : 32 + idx * 34;
      next.push({
        id: `trained_${asset.id}_${idx}_${Date.now()}`,
        name: asset.name,
        kind: 'custom_shape' as LayerKind,
        visible: true,
        zIndex: asset.zIndex,
        size: asset.size,
        flipX: false,
        props: {
          primaryColor: asset.primaryColor,
          customShapes: asset.customShapes,
        },
        keyframes:
          asset.idleAction === 'drive' || asset.idleAction === 'swim' || asset.idleAction === 'walk'
            ? [
                { time: 0, x: 16 + idx * 14, y: asset.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
                { time: 1, x: 82 - idx * 10, y: asset.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
              ]
            : [
                { time: 0, x: xPos, y: asset.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
                { time: 1, x: xPos, y: asset.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
              ],
        motionBehavior: {
          idleAction: asset.idleAction,
          actionSpeed: 1,
          actionAmplitude: 0.9,
          trailEffect: asset.trailEffect || 'none',
          squashStretch: false,
        },
      });
    }
    return next;
  };

  if (scene.shots && scene.shots.length > 0) {
    const nextShots = scene.shots.map((shot) => ({
      ...shot,
      layers: injectIntoLayers(shot.layers, shot.prompt),
    }));
    const activeIdx = scene.activeShotIndex ?? 0;
    return polishSceneQuality(
      {
        ...scene,
        shots: nextShots,
        layers: nextShots[activeIdx]?.layers ?? scene.layers,
      },
      prompt
    );
  }

  return polishSceneQuality(
    {
      ...scene,
      layers: injectIntoLayers(scene.layers, prompt),
    },
    prompt
  );
}

/**
 * Unlimited local natural-language editor supporting Hindi, Hinglish, and English:
 * time-of-day, weather start/stop, salary/number text replacement, remove layers,
 * adding trained vector objects, plus all built-in motion/pose/color edits.
 */
export function applyUnlimitedLocalEdit(
  shotScene: AnimationScene,
  instruction: string,
  selectedLayerId: string | null
): AnimationScene {
  let updated = applyMotionPromptToScene(shotScene, instruction, selectedLayerId);
  const lower = instruction.toLowerCase();

  // Time-of-day switching (Hindi / Hinglish / English)
  if (/(raat|night|andhera|midnight|रात्रि|रात)/i.test(lower)) {
    updated = {
      ...updated,
      environment: {
        ...updated.environment,
        skyTop: '#090D1A',
        skyBottom: '#1E293B',
        celestialType: 'moon',
        celestialColor: '#F8FAFC',
        atmosphere: updated.environment.atmosphere === 'rain' ? 'rain' : 'stars',
        atmosphereIntensity: 0.75,
      },
    };
  } else if (/(shaam|evening|sunset|शाम|सूर्यास्त)/i.test(lower)) {
    updated = {
      ...updated,
      environment: {
        ...updated.environment,
        skyTop: '#7C2D12',
        skyBottom: '#FDBA74',
        celestialType: 'sun',
        celestialY: 36,
        celestialColor: '#FB923C',
      },
    };
  } else if (/(subah|morning|din|day|sunny|dhoop|सुबह|दिन|धूप)/i.test(lower)) {
    updated = {
      ...updated,
      environment: {
        ...updated.environment,
        skyTop: '#38BDF8',
        skyBottom: '#E0F2FE',
        celestialType: 'sun',
        celestialY: 18,
        celestialColor: '#FDE047',
      },
    };
  }

  // Stop rain / clear weather
  if (/(barish band|stop rain|clear sky|no rain|बारिश बंद|मौसम साफ)/i.test(lower)) {
    updated = {
      ...updated,
      environment: {
        ...updated.environment,
        atmosphere: 'none',
        atmosphereIntensity: 0,
      },
    };
  }

  // Remove selected layer
  if (selectedLayerId && /(delete|remove|hatao|hatado|hata do|हटाओ|हटा दो|डिलीट)/i.test(lower)) {
    updated = {
      ...updated,
      layers: updated.layers.filter((l) => l.id !== selectedLayerId),
    };
  }

  // Replace money/number inside existing speech_bubble or digital_report
  const numMatch = instruction.match(/(?:₹|rs\.?|inr|\$)?\s*(\d{1,3}(?:,\d{2,3})+|\d{2,})\s*(?:रुपये|rupaye|rupees|rs|\/.*)?/i);
  if (numMatch && /(salary|paisa|paise|rupaye|rupees|income|cost|price|₹|rs|सैलरी|वेतन|रुपये|बदल|change|kar do|कर दो)/i.test(lower)) {
    const rawNum = numMatch[1];
    const hasCurrency = /₹|rs|rupaye|rupees|रुपये|salary|सैलरी|वेतन/i.test(lower);
    const formatted = hasCurrency ? `₹${rawNum} / महीना` : rawNum;
    const hasBubble = updated.layers.some((l) => l.kind === 'speech_bubble');
    if (hasBubble) {
      updated = {
        ...updated,
        layers: updated.layers.map((l) =>
          l.kind === 'speech_bubble'
            ? { ...l, props: { ...l.props, text: formatted } }
            : l
        ),
      };
    } else {
      updated = {
        ...updated,
        layers: [
          ...updated.layers,
          {
            id: `bubble_stat_${Date.now()}`,
            name: 'Stat Callout',
            kind: 'speech_bubble',
            visible: true,
            zIndex: 20,
            size: 18,
            flipX: false,
            props: { primaryColor: '#FFFFFF', secondaryColor: '#0F172A', text: formatted },
            keyframes: [
              { time: 0, x: 50, y: 28, scale: 0.9, rotation: 0, opacity: 1, easing: 'spring' },
              { time: 1, x: 50, y: 26, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
            ],
            motionBehavior: {
              idleAction: 'float',
              actionSpeed: 0.8,
              actionAmplitude: 0.4,
              trailEffect: 'none',
              squashStretch: false,
            },
          },
        ],
      };
    }
  }

  // Inject any trained vector asset explicitly requested with add/jodo/dalo/banao
  if (/(add|jodo|dalo|daalo|banao|जोड़ो|डालो|बनाओ|लाओ)/i.test(lower)) {
    updated = enrichSceneWithTrainedVectors(updated, instruction);
  }

  return updated;
}
