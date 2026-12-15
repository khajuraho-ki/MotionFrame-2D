export type AspectRatio = '16:9' | '9:16' | '1:1';

export type EasingType = 'linear' | 'easeInOut' | 'easeOut' | 'easeIn' | 'spring';

export type IdleActionType =
  | 'none'
  | 'walk'
  | 'run'
  | 'jump'
  | 'wave'
  | 'fly'
  | 'float'
  | 'bounce'
  | 'spin'
  | 'pulse'
  | 'sway'
  | 'drive'
  | 'swim'
  | 'orbit'
  | 'shake';

export type TrailEffectType =
  | 'none'
  | 'smoke'
  | 'sparkles'
  | 'fire'
  | 'dust'
  | 'bubbles'
  | 'speedlines';

export type GroundStyle =
  | 'none'
  | 'hills'
  | 'city'
  | 'ocean'
  | 'grass'
  | 'space'
  | 'floor'
  | 'desert'
  | 'clouds';

export type AtmosphereEffect =
  | 'none'
  | 'stars'
  | 'rain'
  | 'snow'
  | 'sakura'
  | 'sparkles'
  | 'fireflies'
  | 'bubbles'
  | 'speedlines'
  | 'leaves'
  | 'confetti';

export type LayerKind =
  | 'character_human'
  | 'animal'
  | 'robot'
  | 'ghost'
  | 'rocket'
  | 'car'
  | 'bus'
  | 'train'
  | 'bicycle'
  | 'helicopter'
  | 'airplane'
  | 'boat'
  | 'ufo'
  | 'cloud'
  | 'tree'
  | 'mountain'
  | 'building'
  | 'planet'
  | 'flower'
  | 'ball'
  | 'rainbow'
  | 'campfire'
  | 'kite'
  | 'balloon'
  | 'heart'
  | 'star_burst'
  | 'speech_bubble'
  | 'title_text'
  | 'chair'
  | 'table'
  | 'bed'
  | 'sofa'
  | 'bench'
  | 'tv_screen'
  | 'lamp'
  | 'bucket'
  | 'container'
  | 'clock'
  | 'fan'
  | 'food_item'
  | 'music_note'
  | 'weather_bolt'
  | 'prop_badge'
  | 'custom_shape';

export interface CustomShapePrimitive {
  shape: 'circle' | 'rect' | 'ellipse' | 'triangle' | 'polygon';
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  cx?: number;
  cy?: number;
  r?: number;
  w?: number;
  h?: number;
  rx?: number;
  ry?: number;
  points?: number[][];
}

export interface Keyframe {
  time: number; // 0 to 1
  x: number; // 0 to 100 (% of canvas width)
  y: number; // 0 to 100 (% of canvas height)
  scale: number; // 0.1 to 4
  rotation: number; // degrees
  opacity: number; // 0 to 1
  easing: EasingType;
}

export interface MotionBehavior {
  idleAction: IdleActionType;
  actionSpeed: number; // 0.2 to 4
  actionAmplitude: number; // 0 to 2
  trailEffect: TrailEffectType;
  squashStretch: boolean;
}

export interface LayerProps {
  style?: string;
  species?: string;
  buildingType?: string;
  signText?: string;
  primaryColor: string;
  secondaryColor?: string;
  accentColor?: string;
  skinColor?: string;
  hairColor?: string;
  accessory?: string;
  heldItem?: string;
  heldItemLabel?: string;
  headAccessory?: string;
  pose?: 'standing' | 'sitting' | 'sleeping';
  expression?:
    | 'happy'
    | 'excited'
    | 'focused'
    | 'surprised'
    | 'cool'
    | 'crying'
    | 'sad'
    | 'angry'
    | 'laughing'
    | 'scared'
    | 'sleepy';
  fillLevel?: number;
  liquidColor?: string;
  animatedFill?: boolean;
  text?: string;
  hasFlame?: boolean;
  hasBeam?: boolean;
  hasRing?: boolean;
  snowCap?: boolean;
  floors?: number;
  customShapes?: CustomShapePrimitive[];
}

export interface SceneLayer {
  id: string;
  name: string;
  kind: LayerKind;
  visible: boolean;
  zIndex: number;
  size: number; // 4 to 55 (% of min canvas dimension)
  flipX: boolean;
  props: LayerProps;
  keyframes: Keyframe[];
  motionBehavior: MotionBehavior;
}

export interface SceneEnvironment {
  skyTop: string;
  skyBottom: string;
  groundStyle: GroundStyle;
  groundColor: string;
  groundAccent: string;
  celestialType: 'sun' | 'moon' | 'none';
  celestialX: number;
  celestialY: number;
  celestialColor: string;
  atmosphere: AtmosphereEffect;
  atmosphereIntensity: number;
}

export interface CameraTrack {
  zoomStart: number;
  zoomEnd: number;
  panXStart: number;
  panXEnd: number;
  panYStart: number;
  panYEnd: number;
  shake: number;
}

export type VoiceEmotion =
  | 'auto'
  | 'crying'
  | 'happy'
  | 'angry'
  | 'sad'
  | 'laughing'
  | 'scared'
  | 'romantic'
  | 'dramatic'
  | 'whisper';

export type VoiceCharacter = 'male' | 'female' | 'kid' | 'narrator';

export interface VoiceTrackConfig {
  enabled: boolean;
  text: string;
  emotion: VoiceEmotion;
  character: VoiceCharacter;
  language: 'auto' | 'hi' | 'en';
  pitchShift: number; // -6 to +6 semitones
  speed: number; // 0.7 to 1.35
  emotionIntensity: number; // 0.3 to 1.0
  volume: number; // 0.2 to 1.2
  showSubtitles: boolean;
}

export interface AnimationScene {
  id: string;
  title: string;
  prompt: string;
  duration: number; // seconds, 3 to 15
  fps: 30 | 60;
  aspectRatio: AspectRatio;
  environment: SceneEnvironment;
  camera: CameraTrack;
  layers: SceneLayer[];
  voiceover?: VoiceTrackConfig;
  updatedAt: number;
}

export interface SavedProject {
  id: string;
  scene: AnimationScene;
  updatedAt: number;
}
