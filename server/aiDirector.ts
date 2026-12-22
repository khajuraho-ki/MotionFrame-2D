import { GoogleGenAI } from '@google/genai';

export class AiDirectorError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'AiDirectorError';
    this.status = status;
    this.code = code;
  }
}

export interface DirectStoryOptions {
  aspectRatio?: '16:9' | '9:16' | '1:1';
  duration?: number;
  visualStyle?: string;
  bgmMood?: string;
  autoVoice?: boolean;
  sfxEnabled?: boolean;
  showTitleHook?: boolean;
}

const VALID_LAYER_KINDS = [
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
];

const GROUND_STYLES = ['none', 'hills', 'city', 'ocean', 'grass', 'space', 'floor', 'desert', 'clouds'];
const ATMOSPHERES = [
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
];
const VISUAL_STYLES = ['cartoon', 'cinematic', 'anime', 'neon', 'vintage', 'storybook'];
const BGM_MOODS = ['none', 'happy', 'emotional', 'action', 'scary', 'epic', 'lofi'];
const SHOT_TRANSITIONS = ['cut', 'fade', 'slide', 'zoom', 'wipe'];
const IDLE_ACTIONS = [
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
];
const TRAIL_EFFECTS = ['none', 'smoke', 'sparkles', 'fire', 'dust', 'bubbles', 'speedlines'];
const EASINGS = ['linear', 'easeInOut', 'easeOut', 'easeIn', 'spring'];
const EXPRESSIONS = [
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
];
const VOICE_EMOTIONS = [
  'crying',
  'happy',
  'angry',
  'sad',
  'laughing',
  'scared',
  'romantic',
  'dramatic',
  'whisper',
];
const VOICE_CHARACTERS = ['male', 'female', 'kid', 'narrator'];

const CUSTOM_SHAPE_SCHEMA = {
  type: 'object',
  properties: {
    shape: {
      type: 'string',
      enum: ['circle', 'rect', 'ellipse', 'triangle', 'polygon', 'line', 'arc'],
    },
    fill: { type: 'string' },
    stroke: { type: 'string' },
    strokeWidth: { type: 'number' },
    cx: { type: 'number' },
    cy: { type: 'number' },
    r: { type: 'number' },
    w: { type: 'number' },
    h: { type: 'number' },
    rx: { type: 'number' },
    ry: { type: 'number' },
    x1: { type: 'number' },
    y1: { type: 'number' },
    x2: { type: 'number' },
    y2: { type: 'number' },
    startAngle: { type: 'number' },
    endAngle: { type: 'number' },
    cornerRadius: { type: 'number' },
    rotation: { type: 'number' },
    opacity: { type: 'number' },
    lineCap: { type: 'string', enum: ['round', 'butt'] },
    points: {
      type: 'array',
      items: {
        type: 'array',
        items: { type: 'number' },
      },
    },
  },
  required: ['shape'],
};

const LAYER_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    kind: { type: 'string', enum: VALID_LAYER_KINDS },
    zIndex: { type: 'number' },
    size: { type: 'number', description: 'Percent of min canvas dimension, usually 10 to 36' },
    flipX: { type: 'boolean' },
    props: {
      type: 'object',
      properties: {
        style: { type: 'string' },
        species: { type: 'string' },
        buildingType: { type: 'string' },
        signText: { type: 'string' },
        primaryColor: { type: 'string' },
        secondaryColor: { type: 'string' },
        accentColor: { type: 'string' },
        skinColor: { type: 'string' },
        hairColor: { type: 'string' },
        accessory: { type: 'string' },
        heldItem: { type: 'string' },
        heldItemLabel: { type: 'string' },
        headAccessory: { type: 'string' },
        pose: { type: 'string', enum: ['standing', 'sitting', 'sleeping'] },
        expression: { type: 'string', enum: EXPRESSIONS },
        fillLevel: { type: 'number' },
        liquidColor: { type: 'string' },
        animatedFill: { type: 'boolean' },
        text: { type: 'string' },
        hasFlame: { type: 'boolean' },
        hasBeam: { type: 'boolean' },
        hasRing: { type: 'boolean' },
        snowCap: { type: 'boolean' },
        floors: { type: 'number' },
        customShapes: {
          type: 'array',
          items: CUSTOM_SHAPE_SCHEMA,
        },
      },
      required: ['primaryColor'],
    },
    keyframes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          time: { type: 'number' },
          x: { type: 'number' },
          y: { type: 'number' },
          scale: { type: 'number' },
          rotation: { type: 'number' },
          opacity: { type: 'number' },
          easing: { type: 'string', enum: EASINGS },
        },
        required: ['time', 'x', 'y', 'scale', 'rotation', 'opacity', 'easing'],
      },
    },
    motionBehavior: {
      type: 'object',
      properties: {
        idleAction: { type: 'string', enum: IDLE_ACTIONS },
        actionSpeed: { type: 'number' },
        actionAmplitude: { type: 'number' },
        trailEffect: { type: 'string', enum: TRAIL_EFFECTS },
        squashStretch: { type: 'boolean' },
      },
      required: ['idleAction', 'actionSpeed', 'actionAmplitude', 'trailEffect', 'squashStretch'],
    },
  },
  required: ['id', 'name', 'kind', 'zIndex', 'size', 'flipX', 'props', 'keyframes', 'motionBehavior'],
};

const SHOT_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    prompt: { type: 'string' },
    duration: { type: 'number' },
    transition: { type: 'string', enum: SHOT_TRANSITIONS },
    environment: {
      type: 'object',
      properties: {
        skyTop: { type: 'string' },
        skyBottom: { type: 'string' },
        groundStyle: { type: 'string', enum: GROUND_STYLES },
        groundColor: { type: 'string' },
        groundAccent: { type: 'string' },
        celestialType: { type: 'string', enum: ['sun', 'moon', 'none'] },
        celestialX: { type: 'number' },
        celestialY: { type: 'number' },
        celestialColor: { type: 'string' },
        atmosphere: { type: 'string', enum: ATMOSPHERES },
        atmosphereIntensity: { type: 'number' },
      },
      required: [
        'skyTop',
        'skyBottom',
        'groundStyle',
        'groundColor',
        'groundAccent',
        'celestialType',
        'celestialX',
        'celestialY',
        'celestialColor',
        'atmosphere',
        'atmosphereIntensity',
      ],
    },
    camera: {
      type: 'object',
      properties: {
        zoomStart: { type: 'number' },
        zoomEnd: { type: 'number' },
        panXStart: { type: 'number' },
        panXEnd: { type: 'number' },
        panYStart: { type: 'number' },
        panYEnd: { type: 'number' },
        shake: { type: 'number' },
      },
      required: ['zoomStart', 'zoomEnd', 'panXStart', 'panXEnd', 'panYStart', 'panYEnd', 'shake'],
    },
    voiceover: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        emotion: { type: 'string', enum: VOICE_EMOTIONS },
        character: { type: 'string', enum: VOICE_CHARACTERS },
        language: { type: 'string', enum: ['hi', 'en'] },
      },
      required: ['text', 'emotion', 'character', 'language'],
    },
    layers: {
      type: 'array',
      items: LAYER_SCHEMA,
    },
  },
  required: ['id', 'title', 'prompt', 'duration', 'transition', 'environment', 'camera', 'voiceover', 'layers'],
};

const STORY_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    visualStyle: { type: 'string', enum: VISUAL_STYLES },
    bgmMood: { type: 'string', enum: BGM_MOODS },
    summary: { type: 'string', description: 'Short 1-line summary of the directed video in user language' },
    shots: {
      type: 'array',
      items: SHOT_SCHEMA,
    },
  },
  required: ['title', 'visualStyle', 'bgmMood', 'summary', 'shots'],
};

const SYSTEM_INSTRUCTION = `You are the Master AI Film Director, Storyboard Artist, Character Designer, and 2D Vector Illustrator for MotionFrame — a 2D animation video studio.
The user will give you ANY prompt in Hindi (Devanagari), Hinglish, or English. Your job is to follow their request LITERALLY, accurately, and cinematically with rich, cohesive, grounded 2D scenes.

COORDINATE SYSTEM (strictly follow):
- Canvas coordinates are percentages: x in 0..100 (left to right), y in 0..100 (top to bottom).
- Ground / floor horizon is around y = 70–74.
- Standing human character_human: y = 66–69, size = 21–26.
- Sitting human character_human (pose: "sitting") on a chair or sofa: place chair/sofa at y = 70–72 and human at y = 67–69 (slightly higher zIndex).
- Vehicles (car, bus, train, bicycle): y = 75–79, size = 20–28.
- Buildings (building): y = 55–59, size = 28–38 (zIndex = 2–4 so they sit behind characters).
- Trees: y = 60–65, size = 20–26 (zIndex = 2–4).
- Clouds: y = 14–28, size = 14–20 (zIndex = 1–2).
- Flying objects (airplane, helicopter, bird, dragon, superhero flying, ufo, rocket): y = 18–40.
- Furniture: table y = 71–74 (size 20–24), chair y = 70–72 (size 15–18), sofa y = 70–73 (size 24–28), bed y = 71–74 (size 24–28), lamp y = 42–56 (size 16–20), tv_screen y = 42–48 (size 24–30, style="board" for classroom blackboard), clock y = 24–30 (size 10–12).
- Lab/medical props on table: microscope y = 58–62 (size 12–15), test_tube_rack y = 60–63 (size 11–14), digital_report y = 45–52 (size 16–20).
- Speech bubble / callout (speech_bubble): y = 22–38 (above speaker or key highlight), size = 16–24, props.text short and readable (e.g. "₹9,000 / महीना" or dialogue), props.primaryColor="#FFFFFF", props.secondaryColor="#0F172A".
- NEVER float grounded people, furniture, trees, buildings, or vehicles in mid-air.
- Sort zIndex clearly: background/sky props (1–2), buildings/trees/board/window (3–5), furniture behind actors (6–8), secondary actors (9–11), foreground props & hero actors (12–16), speech bubbles/callouts (18–22).

EXACT SUPPORTED LAYER PROPS (use ONLY these real values):
- character_human:
  - props.style: "boy" | "girl" | "gentleman" | "wealthy" | "suit" | "doctor" | "astronaut" | "old_man" | "santa" | "king" | "queen" | "wizard" | "police" | "chef" | "farmer" | "pirate" | "angel" | "ninja" | "superhero" | "scientist" | "student"
  - props.headAccessory: "turban" | "cap" | "glasses" | "mask" (omit if none)
  - props.accessory: "cape" | "umbrella" | "tears_arc" (use "tears_arc" when crying into a bucket/heavily!)
  - props.heldItem: "blood_tube" | "test_tube" | "syringe" | "bottle" | "paper" | "report" | "book" | "phone" | "laptop" | "briefcase" | "bag" | "medical_kit" | "money" | "sword" | "shield" | "wand" | "torch" | "flower" | "cup" | "ice_cream" | "food" | "mic" | "camera" | "flag" | "gift" | "key" | "guitar" | "hammer" | "bat" | "balloon"
  - props.heldItemLabel: short label optional
  - props.pose: "standing" | "sitting" | "sleeping"
  - props.expression: "happy" | "excited" | "focused" | "surprised" | "cool" | "crying" | "sad" | "angry" | "laughing" | "scared" | "sleepy"
  - props.primaryColor (shirt/uniform hex), props.secondaryColor (pants hex), props.accentColor (tie/cape/badge hex), props.skinColor (warm natural skin like "#F1C27D" or "#E0AC69" or "#FDBA74"), props.hairColor (like "#1E1B4B" or "#292524")
- animal:
  - props.species: "cat" | "dog" | "bird" | "butterfly" | "dragon" | "peacock" | "fish" | "elephant" | "snake" | "lion" | "bear" | "panda" | "monkey" | "rabbit" | "unicorn"
  - NOTE: If the prompt asks for an animal NOT in that exact list (e.g. whale, shark, camel, dinosaur, tiger, dolphin, owl, horse, cow, penguin, frog), draw it as a RICH, RECOGNIZABLE "custom_shape" instead so it actually looks like that real animal!
- building:
  - props.buildingType: "hospital" | "house" | "home" | "temple" | "castle" | "office" | "school" | "shop"
  - props.signText: short signboard text matching the prompt (e.g. "PATHOLOGY LAB", "SECURITY", "SCHOOL", "BANK", "HOME")
  - props.floors: 1 to 6
- car:
  - props.style: "sport" | "ambulance" | "police" | "firetruck" | "sedan"
- tree:
  - props.style: "pine" | "palm" | "sakura" | "oak"
- chair:
  - props.style: "lab_clean" | "wood"
- table:
  - props.style: "lab" | "wood"
- tv_screen:
  - props.style: "board" (green classroom blackboard) | "tv"
- container:
  - props.style: "glass" | "cup" | "tub" | "tank" | "box" | "basket", fillLevel (0..1), liquidColor, animatedFill
- bucket:
  - fillLevel (0..1), liquidColor (e.g. "#38BDF8" for tears/water), animatedFill: true when tears/liquid fill it
- food_item:
  - props.style: "cake" | "tea" | "generic"

CUSTOM VECTOR ART (custom_shape) — SUPERPOWER:
Whenever the prompt mentions a specific landmark, creature, object, or vehicle that does NOT have an exact built-in LayerKind/style (e.g., Eiffel Tower, Taj Mahal, Pyramid, Submarine, Blue Whale, Auto Rickshaw, Cricket Bat/Stumps, Security Booth/Gate, Tractor, Drone, Microscope slide, etc.), DO NOT substitute an unrelated shape and DO NOT make a single boring circle/oval!
Instead, create a "custom_shape" layer with 8 to 20 well-layered primitives inside props.customShapes using coordinate space -50..50 (center is 0,0, top is -50, bottom is +50, left is -50, right is +50):
- Build recognizable silhouette FIRST (polygon/triangle/rect/ellipse), then secondary parts, windows/stripes/eyes/wheels/fins, then subtle highlights and clean dark stroke outlines ("#0F172A", strokeWidth 1.5–2.5).
- Give it realistic colors and a clear descriptive layer name (never a random word or number!).

STORYBOARD & CINEMATOGRAPHY RULES:
- ALWAYS format every color as a valid CSS hex string starting with "#" (e.g. "#0B0F19", "#38BDF8", "#FDE047"). Never omit "#".
- Match groundStyle accurately: use "floor" ONLY for indoor rooms (office interior, hospital room, lab, kitchen, classroom, living room, bedroom) with NO outdoor trees/buildings/clouds inside. Use "city", "grass", "hills", "desert", "ocean", "space", or "clouds" for outdoor scenes.
- NEVER place "cloud" layers inside "space" scenes! In space, use "planet", "rocket", "ufo", and atmosphere="stars".
- NEVER create a "custom_shape" with fewer than 5 primitives! Every custom_shape MUST have 5 to 16 crisp layered primitives (silhouette + details + windows/eyes/wheels/stripes + dark stroke outlines).
- SPACE CHARACTERS CLEARLY: never overlap two standing characters or a character and a booth/table at the same X coordinate. Maintain at least 20% horizontal gap (e.g. Booth at x=20, Guard at x=46, Building at x=76).
- Scene richness (CRITICAL): EVERY shot MUST feel like a complete, professionally composed 2D animation frame with **6 to 9 layered elements**:
  - Outdoor scenes: celestial/sky clouds (1–2 layers, NOT in space) + background landmark/building/trees/mountains (2 layers) + hero characters + action props/vehicles/animals + speech_bubble callout (if dialogue or money/stat).
  - Indoor scenes: wall decor (clock/tv_screen/board/lamp) + furniture (table, chair/sofa/bed) + hero character(s) with matching pose/expression/heldItem + foreground props (laptop, microscope, test_tube_rack, food_item, bucket, digital_report).
  - Multi-character stories (e.g. Police chasing Thief, Doctor treating Sick Kid): ALWAYS include ALL mentioned characters with distinct outfits, expressions, and poses!
- Multi-event / multi-sentence story prompt (e.g., "Subah X karta hai, fir Y karta hai, shaam ko Z karta hai"): split into 2 to 6 distinct sequential shots with smooth transitions ("fade", "slide", "zoom", "wipe"), changing environment/time-of-day naturally (morning -> day/office -> evening/sunset -> night) while keeping the SAME character colors, style, and name consistent across every shot!
- Numbers, salaries, statistics, or spoken lines in the prompt (e.g. "9,000 रुपये", "₹9,000", "50%", "save water"): ALWAYS display them crisply via a "speech_bubble" (or "digital_report" for medical/data reports) with exact text like "₹9,000 / महीना" or the exact phrase!
- Every layer MUST have at least 2 keyframes sorted by time starting at time: 0 and ending at time: 1.
- Use lively, natural motion: walking characters move across x with idleAction="walk", running with "run", flying with "fly", swimming with "swim", vehicles with "drive", waving with "wave", crying with "shake" or "bounce" (subtle actionAmplitude 0.3–0.6), static furniture/buildings/tables with idleAction="none".
- Use subtle cinematic camera motion (zoomStart/zoomEnd between 1.0 and 1.12, small panX/panY shifts of -3 to +3, shake=0 unless explosion/earthquake/action).
- Voiceover: write a natural, expressive 1-sentence narration/dialogue per shot in the SAME language as the user's prompt (Hindi Devanagari if prompt is Hindi, Hinglish/Hindi if Hinglish, English if English). Choose matching emotion and character.
- Return valid JSON matching the schema ONLY.`;

let cachedAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiDirectorError(
      'AI Director API key is not configured in Settings > Secrets.',
      503,
      'MISSING_API_KEY'
    );
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

function mapGeminiError(err: unknown): AiDirectorError {
  if (err instanceof AiDirectorError) return err;
  const anyErr = err as { status?: number; code?: number; message?: string };
  const status = Number(anyErr?.status || anyErr?.code || 0);
  const msg = String(anyErr?.message || 'Gemini API request failed.');

  if (status === 403 || /PERMISSION_DENIED/i.test(msg)) {
    return new AiDirectorError(
      'Gemini API key permission denied. Please check your key in Settings > Secrets.',
      403,
      'PERMISSION_DENIED'
    );
  }
  if (status === 400 || /API_KEY_INVALID/i.test(msg)) {
    return new AiDirectorError(
      'Gemini API request was rejected. Please verify your API key in Settings > Secrets.',
      400,
      'INVALID_ARGUMENT'
    );
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) {
    return new AiDirectorError(
      'Gemini API rate limit reached. Please try again in a moment or check Settings > Secrets.',
      429,
      'RESOURCE_EXHAUSTED'
    );
  }
  if (status === 404 || /NOT_FOUND/i.test(msg)) {
    return new AiDirectorError('AI Director model is temporarily unavailable.', 404, 'NOT_FOUND');
  }
  return new AiDirectorError(msg.slice(0, 220), 502, 'UPSTREAM_ERROR');
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new AiDirectorError('AI Director returned invalid JSON.', 502, 'INVALID_OUTPUT');
  }
}

async function callGeminiJson(
  userInput: string,
  schema: Record<string, unknown>,
  systemInstruction: string
): Promise<Record<string, unknown>> {
  const ai = getAiClient();
  let lastErr: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: userInput,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        throw new AiDirectorError('AI Director returned an empty response.', 502, 'EMPTY_OUTPUT');
      }
      return extractJsonObject(text);
    } catch (err) {
      lastErr = err;
      const mapped = mapGeminiError(err);
      if (mapped.status < 500 || mapped.code === 'MISSING_API_KEY' || attempt === 1) {
        throw mapped;
      }
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
    }
  }

  throw mapGeminiError(lastErr);
}

export async function directStoryWithGemini(
  prompt: string,
  options: DirectStoryOptions = {}
): Promise<Record<string, unknown>> {
  const aspectRatio = options.aspectRatio || '16:9';
  const defaultDuration = Math.max(3, Math.min(12, Math.round(Number(options.duration) || 5)));
  const preferredStyle =
    options.visualStyle && VISUAL_STYLES.includes(options.visualStyle)
      ? options.visualStyle
      : 'auto (choose best style for mood)';
  const preferredBgm =
    options.bgmMood && BGM_MOODS.includes(options.bgmMood)
      ? options.bgmMood
      : 'auto (choose best music mood)';

  const input = [
    `USER PROMPT: ${prompt}`,
    `CANVAS ASPECT RATIO: ${aspectRatio}`,
    `PREFERRED SHOT DURATION: ${defaultDuration} seconds (adjust 3–8s naturally if needed)`,
    `VISUAL STYLE PREFERENCE: ${preferredStyle}`,
    `BGM MOOD PREFERENCE: ${preferredBgm}`,
    `AUTO VOICEOVER: ${options.autoVoice === false ? 'keep brief subtitle text' : 'write expressive voiceover narration in user language for every shot'}`,
    '',
    'Direct the COMPLETE 2D animated video storyboard matching EVERY concrete detail in the user prompt. Keep every grounded object firmly on the ground (y 66–79). Use crisp custom_shape vector drawings for anything not natively built-in.',
  ].join('\n');

  return callGeminiJson(input, STORY_RESPONSE_SCHEMA, SYSTEM_INSTRUCTION);
}

export async function directEditWithGemini(
  currentShot: Record<string, unknown>,
  instruction: string,
  selectedLayerId: string | null
): Promise<Record<string, unknown>> {
  const selectedInfo = selectedLayerId
    ? `SELECTED LAYER ID: "${selectedLayerId}" (focus edits here if instruction refers to "it"/"this"/"ye")`
    : 'SELECTED LAYER ID: none (apply instruction to matching layers or whole shot)';

  const input = [
    `CURRENT SHOT JSON:\n${JSON.stringify(currentShot)}`,
    selectedInfo,
    `USER EDIT INSTRUCTION: ${instruction}`,
    '',
    'Modify the current shot accurately according to the user edit instruction while preserving all unrelated existing layers, names, colors, and positions. You may add new layers (including custom_shape), remove layers if asked, change environment/time-of-day/weather/camera, change character poses/expressions/heldItems/colors/speech_bubble text, and update keyframes/idleAction/trailEffect/voiceover.',
    'Return ONLY the updated single Shot JSON object matching the schema.',
  ].join('\n');

  return callGeminiJson(input, SHOT_SCHEMA, SYSTEM_INSTRUCTION);
}
