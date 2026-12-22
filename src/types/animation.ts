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
  | 'trophy'
  | 'treasure_chest'
  | 'portal'
  | 'explosion'
  | 'traffic_light'
  | 'tent'
  | 'bridge'
  | 'microscope'
  | 'test_tube_rack'
  | 'digital_report'
  | 'prop_badge'
  | 'custom_shape';

export interface CustomShapePrimitive {
  shape: 'circle' | 'rect' | 'ellipse' | 'triangle' | 'polygon' | 'line' | 'arc';
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  cx?: number;
  cy?: number;
  r?: number;
  w?: number;
  h?: number;
  rx?: number;
  ry?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  startAngle?: number;
  endAngle?: number;
  cornerRadius?: number;
  rotation?: number; // degrees
  opacity?: number;
  lineCap?: 'round' | 'butt';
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

export type VisualStyle =
  | 'cartoon'
  | 'cinematic'
  | 'anime'
  | 'neon'
  | 'vintage'
  | 'storybook';

export type BgmMood =
  | 'none'
  | 'auto'
  | 'happy'
  | 'emotional'
  | 'action'
  | 'scary'
  | 'epic'
  | 'lofi';

export type ShotTransition = 'cut' | 'fade' | 'slide' | 'zoom' | 'wipe';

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
  clonedVoiceId?: string;
  cloneStrength?: number; // 0.2 to 1.0
}

export interface StoryShot {
  id: string;
  title: string;
  prompt: string;
  duration: number; // seconds, 2 to 15
  transition: ShotTransition;
  environment: SceneEnvironment;
  camera: CameraTrack;
  layers: SceneLayer[];
  voiceover?: VoiceTrackConfig;
}

export interface ResearchedConcept {
  query: string;
  aliases?: string[];
  title: string;
  summary: string;
  category:
    | 'monument'
    | 'building'
    | 'dinosaur'
    | 'bird'
    | 'sea_creature'
    | 'animal'
    | 'vehicle'
    | 'space'
    | 'nature'
    | 'human'
    | 'festival'
    | 'food'
    | 'tech'
    | 'music'
    | 'fantasy'
    | 'object';
  role?: 'landmark' | 'actor' | 'vehicle' | 'creature' | 'prop' | 'phenomenon';
  archetype?: string;
  traits?: string[];
  mappedKind: LayerKind;
  mappedStyle?: string;
  mappedSpecies?: string;
  mappedBuildingType?: string;
  primaryColor: string;
  secondaryColor?: string;
  accentColor?: string;
  environmentHint?: GroundStyle | 'night' | 'snow' | null;
  actionHint?: IdleActionType;
  trailHint?: TrailEffectType;
  sizeHint?: number;
  defaultYHint?: number;
  customShapes?: CustomShapePrimitive[];
  source: string;
}

export interface ResearchedScenePlan {
  translatedPrompt?: string;
  environmentHint?: GroundStyle | 'night' | 'snow' | null;
  visualStyleHint?: VisualStyle;
  bgmHint?: BgmMood;
  atmosphereHint?: AtmosphereEffect | null;
  narrationSummary?: string;
  suggestedAction?: IdleActionType;
  researchedAt?: number;
}

export interface BrainResearchResult {
  concepts: ResearchedConcept[];
  scenePlan?: ResearchedScenePlan;
  researchedAt?: number;
}

export interface AnimationScene {
  id: string;
  title: string;
  prompt: string;
  duration: number; // seconds, 3 to 15 (mirrors active shot or single shot)
  fps: 30 | 60;
  aspectRatio: AspectRatio;
  visualStyle?: VisualStyle;
  bgmMood?: BgmMood;
  bgmVolume?: number; // 0 to 0.6
  sfxEnabled?: boolean;
  showTitleHook?: boolean;
  learnedTopics?: { title: string; summary: string }[];
  environment: SceneEnvironment;
  camera: CameraTrack;
  layers: SceneLayer[];
  voiceover?: VoiceTrackConfig;
  shots?: StoryShot[];
  activeShotIndex?: number;
  updatedAt: number;
}

export interface SavedProject {
  id: string;
  scene: AnimationScene;
  updatedAt: number;
}
