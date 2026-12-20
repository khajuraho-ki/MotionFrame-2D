import { validateAndRepairScene } from './sceneValidator';
import type {
  AnimationScene,
  AspectRatio,
  AtmosphereEffect,
  GroundStyle,
  IdleActionType,
  Keyframe,
  LayerKind,
  SceneEnvironment,
  SceneLayer,
  TrailEffectType,
} from '../types/animation';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasAny(text: string, words: string[]): boolean {
  return words.some((w) => {
    const escaped = escapeRegExp(w.trim());
    if (!escaped) return false;
    // Word-boundary match prevents false positives like "train" matching "rain" or "walking" matching "king"
    const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    return re.test(text);
  });
}

function extractColor(text: string): string | null {
  const map: Array<[string[], string]> = [
    [['red', 'lal', 'laal', 'crimson'], '#EF4444'],
    [['blue', 'neela', 'nila', 'navy'], '#3B82F6'],
    [['sky', 'cyan', 'aasmani', 'asmani'], '#38BDF8'],
    [['green', 'hara', 'hare'], '#22C55E'],
    [['yellow', 'peela', 'pila', 'golden', 'gold', 'sona'], '#FACC15'],
    [['orange', 'narangi', 'santri'], '#FB923C'],
    [['pink', 'gulabi', 'rose'], '#F472B6'],
    [['purple', 'violet', 'baingani'], '#A855F7'],
    [['black', 'kala', 'kaala', 'dark'], '#1E293B'],
    [['white', 'safed'], '#F8FAFC'],
    [['brown', 'bhura'], '#92400E'],
  ];
  for (const [keywords, hex] of map) {
    if (hasAny(text, keywords)) return hex;
  }
  return null;
}

function extractQuotedText(raw: string): string | null {
  const m = raw.match(/["']([^"']{1,40})["']/);
  if (m?.[1]) return m[1].trim();
  const likho = raw.match(/(?:likho|say|says|text|write|bol)\s+([a-zA-Z0-9\s!?.,]{2,32})/i);
  if (likho?.[1]) return likho[1].trim();
  return null;
}

function detectAtmosphere(text: string): AtmosphereEffect | null {
  if (hasAny(text, ['rain', 'rainy', 'raining', 'baarish', 'barish', 'monsoon', 'barsat', 'barsaat'])) return 'rain';
  if (hasAny(text, ['snow', 'snowing', 'snowfall', 'barf', 'winter', 'sardi'])) return 'snow';
  if (hasAny(text, ['sakura', 'cherry blossom', 'blossom', 'petals'])) return 'sakura';
  if (hasAny(text, ['leaves', 'leaf', 'autumn', 'patte', 'patjhad'])) return 'leaves';
  if (hasAny(text, ['confetti', 'party', 'celebration', 'birthday', 'janamdin', 'wedding', 'shadi'])) return 'confetti';
  if (hasAny(text, ['firefly', 'fireflies', 'jugnu'])) return 'fireflies';
  if (hasAny(text, ['bubble', 'bubbles', 'bulbule'])) return 'bubbles';
  if (hasAny(text, ['sparkle', 'sparkles', 'chamak', 'magic', 'jadu', 'glitter'])) return 'sparkles';
  if (hasAny(text, ['speedline', 'speedlines', 'anime speed'])) return 'speedlines';
  if (hasAny(text, ['star', 'stars', 'taare', 'tare', 'night', 'raat', 'space', 'galaxy'])) return 'stars';
  return null;
}

const CITY_PLACE_KEYWORDS = [
  'city',
  'shehar',
  'shahar',
  'town',
  'road',
  'sadak',
  'street',
  'highway',
  'building',
  'hospital',
  'aspatal',
  'haspatal',
  'clinic',
  'lab',
  'laboratory',
  'blood test',
  'test tube',
  'school',
  'college',
  'university',
  'office',
  'daftar',
  'shop',
  'dukaan',
  'dukan',
  'mall',
  'market',
  'bazaar',
  'bazar',
  'hotel',
  'restaurant',
  'cafe',
  'bank',
  'police station',
  'thana',
  'station',
  'airport',
  'cinema',
  'bakery',
  'factory',
  'gym',
  'library',
  'museum',
  'car',
  'cars',
  'gaadi',
  'gadi',
  'bus',
  'ambulance',
  'firetruck',
  'fire truck',
  'taxi',
  'truck',
  'traffic',
  'neon',
  'security guard', 'security', 'guard', 'सिक्योरिटी गार्ड', 'सुरक्षा गार्ड', 'चौकीदार', 'दरबान', 'main gate', 'मुख्य गेट', 'गेट', 'entrance', 'प्रवेश द्वार', 'guard booth', 'security cabin', 'security office', 'चौकी', 'सुरक्षा चौकी', 'गार्ड रूम',
];

const INDOOR_ROOM_KEYWORDS = [
  'chair',
  'kursi',
  'home',
  'ghar',
  'घर',
  'घर पर',
  'घर में',
  'table',
  'mez',
  'desk',
  'bed',
  'bistar',
  'palang',
  'stretcher',
  'sofa',
  'couch',
  'tv',
  'television',
  'blackboard',
  'whiteboard',
  'room',
  'kamra',
  'kitchen',
  'rasoi',
  'bathroom',
  'bedroom',
  'living room',
  'drawing room',
  'classroom',
  'ward',
  'checkup',
  'blood sample',
  'sample collect',
  'bucket',
  'balti',
  'baalti',
  'clock',
  'ghadi',
  'fan',
  'pankha',
  'cake',
  'matka',
  'ghada',
  'indoor',
  'inside room',
  'ghar me',
  'ghar par',
  'घर',
  'घर पर',
  'घर में',
  'pathology',
  'लैब',
  'pathology lab',
  'pathology laboratory',
  'microscope',
  'माइक्रोस्कोप',
  'पैथोलॉजी',
  'प्रयोगशाला',
  'जांच केंद्र',
  'जाँच केंद्र',
];

function detectEnvironment(
  text: string,
  options?: { isEntering?: boolean; isSteppingOut?: boolean }
): SceneEnvironment {
  const atmo = detectAtmosphere(text);
  const isNight = hasAny(text, ['night', 'raat', 'midnight', 'dark', 'moon', 'chand', 'jugnu', 'firefly', 'fireflies', 'ghost', 'bhoot']);
  const isRain = atmo === 'rain';

  if (hasAny(text, ['space', 'galaxy', 'planet', 'astronaut', 'rocket', 'ufo', 'antariksh', 'grah', 'moon', 'chand', 'अंतरिक्ष', 'चाँद', 'चांद', 'चंद्रमा'])) {
    return {
      skyTop: '#050816',
      skyBottom: '#1E1B4B',
      groundStyle: 'space',
      groundColor: '#0F172A',
      groundAccent: '#312E81',
      celestialType: 'moon',
      celestialX: 20,
      celestialY: 22,
      celestialColor: '#E2E8F0',
      atmosphere: atmo || 'stars',
      atmosphereIntensity: 0.85,
    };
  }

  const hasOutdoorVehicleOrRoad = hasAny(text, [
    'road', 'sadak', 'street', 'highway', 'traffic', 'car', 'cars', 'gaadi', 'gadi',
    'bus', 'ambulance', 'firetruck', 'fire truck', 'taxi', 'truck', 'park', 'garden', 'jungle', 'forest',
  ]);
  const isIndoorScene =
    !options?.isEntering &&
    !options?.isSteppingOut &&
    !hasOutdoorVehicleOrRoad &&
    !isRain &&
    hasAny(text, INDOOR_ROOM_KEYWORDS);

  if (isIndoorScene) {
    const isMedicalRoom = hasAny(text, [
      'hospital', 'aspatal', 'haspatal', 'clinic', 'lab', 'laboratory',
      'pathology', 'pathology lab', 'pathology laboratory', 'microscope', 'माइक्रोस्कोप',
      'पैथोलॉजी', 'लैब', 'प्रयोगशाला', 'जांच केंद्र', 'जाँच केंद्र',
      'blood', 'sample', 'syringe', 'injection', 'doctor', 'nurse', 'patient', 'ward', 'checkup', 'medicine',
    ]);
    const isClassroom = hasAny(text, ['school', 'college', 'classroom', 'blackboard', 'whiteboard', 'teacher', 'student']);
    if (isMedicalRoom) {
      return {
        skyTop: isNight ? '#1E293B' : '#E0F2FE',
        skyBottom: isNight ? '#334155' : '#F8FAFC',
        groundStyle: 'floor',
        groundColor: '#CBD5E1',
        groundAccent: '#94A3B8',
        celestialType: 'none',
        celestialX: 80,
        celestialY: 18,
        celestialColor: '#FDE047',
        atmosphere: atmo || 'none',
        atmosphereIntensity: 0.45,
      };
    }
    return {
      skyTop: isNight ? '#1E293B' : isClassroom ? '#ECFDF5' : '#FEF3C7',
      skyBottom: isNight ? '#334155' : isClassroom ? '#D1FAE5' : '#FDE68A',
      groundStyle: 'floor',
      groundColor: '#78350F',
      groundAccent: '#92400E',
      celestialType: 'none',
      celestialX: 80,
      celestialY: 18,
      celestialColor: '#FDE047',
      atmosphere: atmo || 'none',
      atmosphereIntensity: 0.45,
    };
  }

  if (hasAny(text, CITY_PLACE_KEYWORDS)) {
    return {
      skyTop: isNight ? '#020617' : isRain ? '#1E293B' : '#0EA5E9',
      skyBottom: isNight ? '#1E293B' : isRain ? '#475569' : '#BAE6FD',
      groundStyle: 'city',
      groundColor: '#1E293B',
      groundAccent: isNight ? '#0F172A' : '#334155',
      celestialType: isNight ? 'moon' : isRain ? 'none' : 'sun',
      celestialX: 80,
      celestialY: 18,
      celestialColor: isNight ? '#FEF9C3' : '#FDE047',
      atmosphere: atmo || (isNight ? 'stars' : 'none'),
      atmosphereIntensity: 0.65,
    };
  }

  if (hasAny(text, ['ocean', 'sea', 'samundar', 'samudra', 'river', 'nadi', 'lake', 'jheel', 'paani', 'pani', 'water', 'beach', 'boat', 'naav', 'ship', 'fish', 'machli', 'machhli', 'swim', 'underwater'])) {
    return {
      skyTop: isNight ? '#0F172A' : '#0284C7',
      skyBottom: isNight ? '#1E3A8A' : '#7DD3FC',
      groundStyle: 'ocean',
      groundColor: '#0369A1',
      groundAccent: '#0284C7',
      celestialType: isNight ? 'moon' : 'sun',
      celestialX: 78,
      celestialY: 20,
      celestialColor: isNight ? '#E2E8F0' : '#FDE047',
      atmosphere: atmo || (hasAny(text, ['fish', 'machli', 'machhli', 'underwater']) ? 'bubbles' : 'sparkles'),
      atmosphereIntensity: 0.5,
    };
  }

  if (hasAny(text, ['sakura', 'sunset', 'shaam', 'sham', 'evening', 'ninja', 'samurai', 'anime'])) {
    return {
      skyTop: '#4C1D95',
      skyBottom: '#FB7185',
      groundStyle: 'hills',
      groundColor: '#1E1B4B',
      groundAccent: '#312E81',
      celestialType: 'sun',
      celestialX: 50,
      celestialY: 42,
      celestialColor: '#FDBA74',
      atmosphere: atmo || 'sakura',
      atmosphereIntensity: 0.8,
    };
  }

  if (hasAny(text, ['desert', 'registan', 'sand', 'ret', 'camel', 'oont'])) {
    return {
      skyTop: '#EA580C',
      skyBottom: '#FDE047',
      groundStyle: 'desert',
      groundColor: '#D97706',
      groundAccent: '#F59E0B',
      celestialType: 'sun',
      celestialX: 75,
      celestialY: 22,
      celestialColor: '#FEF08A',
      atmosphere: atmo || 'none',
      atmosphereIntensity: 0.4,
    };
  }

  if (hasAny(text, ['snow', 'snowfall', 'barf', 'winter', 'sardi', 'mountain', 'mountains', 'pahad', 'pahaad', 'himalaya'])) {
    return {
      skyTop: '#1E293B',
      skyBottom: '#93C5FD',
      groundStyle: 'hills',
      groundColor: '#E2E8F0',
      groundAccent: '#CBD5E1',
      celestialType: isNight ? 'moon' : 'sun',
      celestialX: 82,
      celestialY: 18,
      celestialColor: '#FEF9C3',
      atmosphere: atmo || 'snow',
      atmosphereIntensity: 0.75,
    };
  }

  if (hasAny(text, ['sky', 'clouds', 'aakash', 'asman', 'aasman', 'airplane', 'plane', 'aeroplane', 'jahaj', 'helicopter'])) {
    return {
      skyTop: '#0369A1',
      skyBottom: '#BAE6FD',
      groundStyle: 'clouds',
      groundColor: '#F0F9FF',
      groundAccent: '#E0F2FE',
      celestialType: 'sun',
      celestialX: 82,
      celestialY: 16,
      celestialColor: '#FDE047',
      atmosphere: atmo || 'none',
      atmosphereIntensity: 0.4,
    };
  }

  const groundStyle: GroundStyle = hasAny(text, ['park', 'garden', 'bagicha', 'grass', 'ghas', 'jungle', 'forest', 'jangal', 'van', 'meadow', 'farm', 'khet', 'farmer', 'kisan', 'kisaan', 'किसान', 'खेत', 'खेतों'])
    ? 'grass'
    : 'hills';

  return {
    skyTop: isNight ? '#0F172A' : isRain ? '#334155' : '#0284C7',
    skyBottom: isNight ? '#1E293B' : isRain ? '#64748B' : '#BAE6FD',
    groundStyle,
    groundColor: isNight ? '#064E3B' : '#15803D',
    groundAccent: isNight ? '#065F46' : '#22C55E',
    celestialType: isNight ? 'moon' : isRain ? 'none' : 'sun',
    celestialX: 82,
    celestialY: 18,
    celestialColor: isNight ? '#E2E8F0' : '#FDE047',
    atmosphere: atmo || (isNight ? 'stars' : 'none'),
    atmosphereIntensity: isRain ? 0.8 : 0.45,
  };
}

interface MotionIntent {
  idleAction: IdleActionType | null;
  trailEffect: TrailEffectType | null;
  actionSpeed: number | null;
  flipX: boolean | null;
  direction: 'l2r' | 'r2l' | 'up' | 'down' | 'diagonal' | 'left' | 'right' | 'center' | null;
  isJumpArc: boolean;
  isSpin: boolean;
  scaleDelta: number | null;
}

function parseMotionIntent(text: string): MotionIntent {
  let idleAction: IdleActionType | null = null;
  let trailEffect: TrailEffectType | null = null;
  let actionSpeed: number | null = null;
  let flipX: boolean | null = null;
  let direction: MotionIntent['direction'] = null;
  let isJumpArc = false;
  let isSpin = false;
  let scaleDelta: number | null = null;

  if (hasAny(text, ['stop', 'ruk', 'ruko', 'ruka', 'freeze', 'still', 'static', 'khada', 'khadi', 'baitha', 'baithi', 'sitting', 'standing', 'aaram', 'aaraam', 'relax', 'relaxing', 'rest', 'resting', 'आराम', 'आराम से'])) {
    idleAction = 'none';
  } else if (hasAny(text, ['jump', 'jumping', 'uchhal', 'uchal', 'kud', 'kood', 'hop', 'leap'])) {
    idleAction = 'jump';
    isJumpArc = true;
  } else if (hasAny(text, ['run', 'running', 'bhag', 'bhaag', 'daud', 'sprint', 'chase', 'chasing'])) {
    idleAction = 'run';
    trailEffect = 'dust';
  } else if (
    hasAny(text, ['walk', 'walks', 'walking', 'chalta', 'chalti', 'chalte', 'chalne', 'stroll', 'jata', 'jati', 'jaata', 'jaati', 'goes']) ||
    (hasAny(text, ['chal']) && !/(?:music|gaana|gana|tv|fan|pankha|baarish|rain|film|video|movie)\s+chal/i.test(text))
  ) {
    idleAction = 'walk';
  } else if (hasAny(text, ['fly', 'flies', 'flying', 'ud', 'uda', 'udao', 'udna', 'udta', 'udti', 'soar'])) {
    idleAction = 'fly';
    trailEffect = 'sparkles';
  } else if (hasAny(text, ['float', 'floating', 'tair', 'tairo', 'tairta', 'drift', 'hover'])) {
    idleAction = 'float';
  } else if (hasAny(text, ['bounce', 'bouncing', 'dance', 'dancing', 'nach', 'naach', 'masti', 'play', 'playing', 'khel'])) {
    idleAction = 'bounce';
  } else if (hasAny(text, ['wave', 'waving', 'hath hila', 'haath hila', 'hello', 'bye'])) {
    idleAction = 'wave';
  } else if (hasAny(text, ['drive', 'driving', 'chalao', 'chalata', 'chalate', 'cruise', 'ride', 'riding'])) {
    idleAction = 'drive';
    trailEffect = 'smoke';
  } else if (hasAny(text, ['swim', 'swimming'])) {
    idleAction = 'swim';
    trailEffect = 'bubbles';
  } else if (hasAny(text, ['orbit', 'chakkar'])) {
    idleAction = 'orbit';
  } else if (hasAny(text, ['shake', 'shaking', 'kap', 'kaanp', 'vibrate'])) {
    idleAction = 'shake';
  } else if (hasAny(text, ['pulse', 'glow', 'dhadak'])) {
    idleAction = 'pulse';
  }

  if (hasAny(text, ['spin', 'spinning', 'ghum', 'ghoom', 'gol', 'flip', 'rotate', '360'])) {
    isSpin = true;
    if (!idleAction) idleAction = 'spin';
  }

  if (hasAny(text, ['sparkle', 'sparkles', 'chamak', 'magic', 'jadu'])) trailEffect = 'sparkles';
  if (hasAny(text, ['fire', 'aag', 'flame'])) trailEffect = 'fire';
  if (hasAny(text, ['smoke', 'dhua', 'dhuan'])) trailEffect = 'smoke';
  if (hasAny(text, ['dust', 'dhool'])) trailEffect = 'dust';
  if (hasAny(text, ['bubble', 'bubbles', 'bulbule'])) trailEffect = 'bubbles';
  if (hasAny(text, ['speedline', 'speedlines', 'speed'])) trailEffect = 'speedlines';

  if (hasAny(text, ['fast', 'tej', 'tez', 'quick', 'rapid'])) {
    actionSpeed = 1.9;
    if (!trailEffect) trailEffect = 'speedlines';
  } else if (hasAny(text, ['slow', 'slowly', 'dheere', 'dhire', 'aram'])) {
    actionSpeed = 0.6;
  }

  if (hasAny(text, ['left to right', 'left se right', 'aage'])) {
    direction = 'l2r';
    flipX = false;
  } else if (hasAny(text, ['right to left', 'right se left', 'piche', 'peeche', 'ultha', 'wapas'])) {
    direction = 'r2l';
    flipX = true;
  } else if (hasAny(text, ['diagonal', 'tircha'])) {
    direction = 'diagonal';
    flipX = false;
  } else if (hasAny(text, ['up', 'upar', 'oopar', 'sky', 'aakash', 'asman', 'launch', 'rise', 'hawa'])) {
    direction = 'up';
  } else if (hasAny(text, ['down', 'neeche', 'niche', 'land', 'ground', 'zameen', 'fall'])) {
    direction = 'down';
  } else if (hasAny(text, ['center', 'beech', 'middle'])) {
    direction = 'center';
  } else if (hasAny(text, ['left', 'baye', 'baaye'])) {
    direction = 'left';
    flipX = true;
  } else if (hasAny(text, ['right', 'daye', 'daaye'])) {
    direction = 'right';
    flipX = false;
  }

  if (hasAny(text, ['big', 'bada', 'badi', 'bigger', 'giant', 'huge'])) {
    scaleDelta = 1.35;
  } else if (hasAny(text, ['small', 'chota', 'chhota', 'smaller', 'tiny', 'mini'])) {
    scaleDelta = 0.72;
  }

  return {
    idleAction,
    trailEffect,
    actionSpeed,
    flipX,
    direction,
    isJumpArc,
    isSpin,
    scaleDelta,
  };
}

function detectHeldItem(text: string): { item: string; label?: string } | null {
  if (hasAny(text, ['blood test tube', 'blood tube', 'test tube', 'blood sample', 'sample tube', 'vial', 'testtube', 'रक्त नमूना', 'खून का नमूना', 'सैंपल ट्यूब'])) {
    return { item: 'blood_tube' };
  }
  if (hasAny(text, ['syringe', 'injection', 'vaccine', 'sui'])) return { item: 'syringe' };
  if (hasAny(text, ['bottle', 'botal', 'medicine', 'dawai', 'potion'])) return { item: 'bottle' };
  if (hasAny(text, ['report', 'medical report', 'रिपोर्ट', 'जाँच रिपोर्ट', 'रिपोर्ट', 'file', 'paper', 'letter', 'chitthi', 'kagaz'])) return { item: 'paper' };
  if (hasAny(text, ['book', 'kitab', 'notebook', 'diary'])) return { item: 'book' };
  if (hasAny(text, ['phone', 'mobile', 'smartphone', 'iphone'])) return { item: 'phone' };
  if (hasAny(text, ['laptop', 'computer', 'tablet', 'ipad'])) return { item: 'laptop' };
  if (hasAny(text, ['briefcase', 'suitcase', 'bag', 'thaila', 'basta', 'backpack', 'purse'])) return { item: 'briefcase' };
  if (hasAny(text, ['money', 'cash', 'paise', 'paisa', 'rupees', 'note', 'dollar'])) return { item: 'money' };
  if (hasAny(text, ['sword', 'talwar', 'katana', 'knife', 'chaku', 'dagger'])) return { item: 'sword' };
  if (hasAny(text, ['shield', 'dhal'])) return { item: 'shield' };
  if (hasAny(text, ['slingshot', 'gulel', 'गुलेल'])) return { item: 'slingshot' };
  if (hasAny(text, ['long stick', 'wooden stick', 'lakdi', 'लकड़ी', 'लकड़ी', 'stick', 'lathi'])) return { item: 'stick' };
  if (hasAny(text, ['wand', 'magic wand', 'chhadi'])) return { item: 'wand' };
  if (hasAny(text, ['torch', 'flashlight', 'mashaal', 'lantern', 'lalten', 'candle', 'mombatti', 'diya'])) return { item: 'torch' };
  if (hasAny(text, ['cup', 'chai', 'tea', 'coffee', 'mug'])) return { item: 'cup' };
  if (hasAny(text, ['ice cream', 'icecream', 'kulfi', 'lollipop'])) return { item: 'ice_cream' };
  if (hasAny(text, ['pizza', 'burger', 'sandwich', 'apple', 'seb', 'mango', 'aam', 'banana', 'kela', 'cake', 'samosa', 'roti', 'food', 'khana'])) return { item: 'food' };
  if (hasAny(text, ['mic', 'microphone', 'gaana ga', 'gana ga', 'singing', 'ga raha', 'ga rahi'])) return { item: 'mic' };
  if (hasAny(text, ['camera'])) return { item: 'camera' };
  if (hasAny(text, ['flag', 'jhanda', 'tiranga'])) return { item: 'flag' };
  if (hasAny(text, ['gift', 'present', 'tohfa', 'dibba'])) return { item: 'gift' };
  if (hasAny(text, ['key', 'keys', 'chabi'])) return { item: 'key' };
  if (hasAny(text, ['guitar', 'violin', 'flute', 'bansuri'])) return { item: 'guitar' };
  if (hasAny(text, ['hammer', 'hathoda', 'wrench'])) return { item: 'hammer' };
  if (hasAny(text, ['bat', 'cricket bat', 'racket'])) return { item: 'bat' };

  const inHand = hasAny(text, ['haath me', 'hath me', 'in hand', 'holding', 'lekar', 'pakad']);
  if (inHand) {
    if (hasAny(text, ['flower', 'phool', 'rose', 'gulab'])) return { item: 'flower' };
    if (hasAny(text, ['balloon', 'gubbara'])) return { item: 'balloon' };
    const hiHand = text.match(/(?:haath|hath)\s+me\s+([a-z0-9\s]{2,20}?)\s+(?:lekar|pakad|uthakar|liye|rakhkar)/i);
    const enHand = text.match(/holding\s+(?:a|an|the)?\s*([a-z0-9\s]{2,18})/i);
    const customLabel = (hiHand?.[1] || enHand?.[1])?.trim();
    if (customLabel) return { item: 'custom', label: customLabel };
  }
  return null;
}

function detectHeadAccessory(text: string): string | undefined {
  if (hasAny(text, ['glasses', 'sunglasses', 'chashma', 'goggles', 'specs'])) return 'glasses';
  if (hasAny(text, ['mask', 'face mask', 'मास्क'])) return 'mask';
  if (hasAny(text, ['turban', 'pagdi', 'pagri', 'safa'])) return 'turban';
  if (hasAny(text, ['cap', 'topi', 'hat'])) return 'cap';
  return undefined;
}

interface BuildingBlueprint {
  keywords: string[];
  name: string;
  buildingType: string;
  signText?: string;
  primaryColor: string;
  accentColor: string;
}

const BUILDING_BLUEPRINTS: BuildingBlueprint[] = [
  {
    keywords: ['hospital', 'aspatal', 'haspatal', 'clinic', 'dispensary', 'nursing home', 'dawakhaana', 'davakhana', 'medical'],
    name: 'City Hospital',
    buildingType: 'hospital',
    signText: 'HOSPITAL',
    primaryColor: '#F8FAFC',
    accentColor: '#EF4444',
  },
  {
    keywords: ['school', 'college', 'university', 'vidyalaya', 'pathshala', 'classroom', 'academy'],
    name: 'School Building',
    buildingType: 'school',
    signText: 'SCHOOL',
    primaryColor: '#F59E0B',
    accentColor: '#FEF08A',
  },
  {
    keywords: ['police station', 'thana', 'jail', 'prison'],
    name: 'Police Station',
    buildingType: 'tower',
    signText: 'POLICE',
    primaryColor: '#1E3A8A',
    accentColor: '#38BDF8',
  },
  {
    keywords: ['temple', 'mandir', 'church', 'mosque', 'masjid', 'gurudwara', 'shrine'],
    name: 'Sacred Temple',
    buildingType: 'temple',
    primaryColor: '#FED7AA',
    accentColor: '#F97316',
  },
  {
    keywords: ['castle', 'palace', 'mahal', 'fort', 'kila', 'qila', 'kingdom'],
    name: 'Royal Castle',
    buildingType: 'castle',
    primaryColor: '#94A3B8',
    accentColor: '#EF4444',
  },
  {
    keywords: ['house', 'home', 'ghar', 'घर', 'मकान', 'makan', 'makaan', 'villa', 'bungalow', 'hut', 'jhopdi', 'cottage', 'room', 'kamra', 'apartment'],
    name: 'Cozy House',
    buildingType: 'house',
    primaryColor: '#FEF3C7',
    accentColor: '#EF4444',
  },
  {
    keywords: ['office', 'daftar', 'company', 'building', 'tower', 'skyscraper'],
    name: 'Office Building',
    buildingType: 'tower',
    signText: 'OFFICE',
    primaryColor: '#334155',
    accentColor: '#38BDF8',
  },
  {
    keywords: ['shop', 'dukaan', 'dukan', 'store', 'market', 'bazaar', 'bazar', 'mall', 'supermarket'],
    name: 'Market Shop',
    buildingType: 'tower',
    signText: 'SHOP',
    primaryColor: '#0F766E',
    accentColor: '#FDE047',
  },
  {
    keywords: ['hotel', 'restaurant', 'cafe', 'dhaba', 'bakery', 'cinema', 'theater', 'theatre'],
    name: 'Grand Hotel',
    buildingType: 'tower',
    signText: 'HOTEL',
    primaryColor: '#7C2D12',
    accentColor: '#FACC15',
  },
  {
    keywords: ['bank', 'atm'],
    name: 'City Bank',
    buildingType: 'tower',
    signText: 'BANK',
    primaryColor: '#1E293B',
    accentColor: '#22C55E',
  },
  {
    keywords: ['station', 'railway station', 'metro station', 'bus stand', 'airport'],
    name: 'City Station',
    buildingType: 'tower',
    signText: 'STATION',
    primaryColor: '#475569',
    accentColor: '#FACC15',
  },
  {
    keywords: ['pathology lab', 'pathology laboratory', 'pathology', 'पैथोलॉजी लैब', 'पैथोलॉजी', 'प्रयोगशाला', 'जांच केंद्र', 'जाँच केंद्र', 'factory', 'karkhana', 'warehouse', 'lab', 'laboratory', 'माइक्रोस्कोप'],
    name: 'Pathology Lab',
    buildingType: 'tower',
    signText: 'PATHOLOGY LAB',
    primaryColor: '#475569',
    accentColor: '#FB923C',
  },
  {
    keywords: ['gym', 'stadium', 'arena', 'library', 'museum'],
    name: 'Public Hall',
    buildingType: 'tower',
    signText: 'HALL',
    primaryColor: '#312E81',
    accentColor: '#FDE047',
  },
];

const PLACE_STOPWORDS = new Set([
  'uske', 'iske', 'unke', 'apne', 'mere', 'tere', 'khud', 'sab', 'kisi',
  'ghar', 'car', 'bus', 'train', 'boat', 'cycle', 'bicycle', 'bike',
  'water', 'paani', 'pani', 'river', 'nadi', 'lake', 'jheel', 'ocean', 'sea', 'samundar',
  'jungle', 'forest', 'jangal', 'park', 'garden', 'bagicha', 'city', 'shehar',
  'pahad', 'pahaad', 'mountain', 'mountains', 'hill', 'hills', 'tree', 'trees', 'ped',
  'road', 'sadak', 'street', 'bridge', 'pul', 'sky', 'aakash', 'asman', 'aasman',
  'moon', 'chand', 'sun', 'suraj', 'ground', 'zameen', 'field', 'khet',
  'the', 'a', 'an', 'ek', 'hue', 'hui', 'hua', 'chalte', 'bhagte', 'daudte', 'udte',
  'baarish', 'rain', 'snow', 'barf', 'aadmi', 'ladka', 'ladki', 'dost', 'bhai',
]);

function detectBuilding(text: string): BuildingBlueprint | null {
  for (const b of BUILDING_BLUEPRINTS) {
    if (hasAny(text, b.keywords)) {
      let signText = b.signText;
      if (b.name === 'Grand Hotel') {
        if (hasAny(text, ['cafe'])) signText = 'CAFE';
        else if (hasAny(text, ['bakery'])) signText = 'BAKERY';
        else if (hasAny(text, ['cinema', 'theater', 'theatre'])) signText = 'CINEMA';
        else if (hasAny(text, ['restaurant', 'dhaba'])) signText = 'DINER';
      } else if (b.name === 'City Station' && hasAny(text, ['airport'])) {
        signText = 'AIRPORT';
      } else if (b.name === 'Science Lab' && hasAny(text, ['factory', 'karkhana'])) {
        signText = 'FACTORY';
      } else if (b.name === 'Public Hall') {
        if (hasAny(text, ['gym'])) signText = 'GYM';
        else if (hasAny(text, ['library'])) signText = 'LIBRARY';
        else if (hasAny(text, ['museum'])) signText = 'MUSEUM';
        else if (hasAny(text, ['stadium'])) signText = 'STADIUM';
      }
      return { ...b, signText };
    }
  }

  // Dynamic Place Extractor: "<place> ke andar/bahar/paas/samne" or "into/inside the <place>"
  const hiMatch = text.match(/([a-z]{3,16})\s+ke\s+(?:andar|bahar|paas|pas|samne|saamne|darwaje)/i);
  const enMatch = text.match(/(?:into|inside|enters|towards)\s+(?:the|a|an)\s+([a-z]{3,16})/i);
  const rawPlace = hiMatch?.[1] || enMatch?.[1];
  if (rawPlace && !PLACE_STOPWORDS.has(rawPlace.toLowerCase())) {
    const upper = rawPlace.toUpperCase();
    return {
      keywords: [rawPlace.toLowerCase()],
      name: `${rawPlace.charAt(0).toUpperCase() + rawPlace.slice(1)} Building`,
      buildingType: 'tower',
      signText: upper,
      primaryColor: '#334155',
      accentColor: '#38BDF8',
    };
  }

  return null;
}

interface ActorBlueprint {
  keywords: string[];
  kind: LayerKind;
  name: string;
  size: number;
  defaultY: number;
  defaultAction: IdleActionType;
  props: SceneLayer['props'];
}

const ACTOR_BLUEPRINTS: ActorBlueprint[] = [
  {
    keywords: ['farmer', 'kisan', 'kisaan', 'किसान', 'कृषक'],
    kind: 'character_human',
    name: 'Farmer',
    size: 23,
    defaultY: 68,
    defaultAction: 'walk',
    props: { style: 'farmer', primaryColor: '#16A34A', secondaryColor: '#78350F', skinColor: '#FDBA74', hairColor: '#451A03', accentColor: '#FACC15', accessory: 'cap', expression: 'focused' },
  },
  {
    keywords: ['scientist', 'vaigyanik', 'वैज्ञानिक', 'researcher'],
    kind: 'character_human',
    name: 'Scientist',
    size: 22,
    defaultY: 68,
    defaultAction: 'walk',
    props: { style: 'doctor', primaryColor: '#F8FAFC', secondaryColor: '#1E293B', skinColor: '#FDBA74', hairColor: '#1E1B4B', accentColor: '#22C55E', accessory: 'glasses', expression: 'focused' },
  },
  {
    keywords: ['astronaut', 'spaceman', 'antariksh yatri', 'अंतरिक्ष यात्री', 'अंतरिक्षयात्री'],
    kind: 'character_human',
    name: 'Astronaut',
    size: 24,
    defaultY: 53,
    defaultAction: 'float',
    props: { style: 'astronaut', primaryColor: '#F8FAFC', secondaryColor: '#94A3B8', skinColor: '#FDBA74', hairColor: '#1E293B', accentColor: '#FF5A36', expression: 'excited' },
  },
  // Specific human roles first so they override generic "man/boy"
  {
    keywords: ['security guard', 'security', 'सिक्योरिटी गार्ड', 'सुरक्षा गार्ड', 'चौकीदार', 'दरबान', 'सिक्योरिटी'],
    kind: 'character_human',
    name: 'Security Guard',
    size: 22,
    defaultY: 69,
    defaultAction: 'wave',
    props: {
      style: 'police',
      primaryColor: '#1E3A8A',
      secondaryColor: '#0F172A',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      accentColor: '#FACC15',
      accessory: 'cap',
      expression: 'focused',
    },
  },
  {
    keywords: ['doctor', 'dr', 'vaidya', 'surgeon', 'nurse', 'physician'],
    kind: 'character_human',
    name: 'Doctor',
    size: 22,
    defaultY: 69,
    defaultAction: 'walk',
    props: {
      style: 'doctor',
      primaryColor: '#F8FAFC',
      secondaryColor: '#1E293B',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      accentColor: '#EF4444',
      expression: 'happy',
    },
  },
  {
    keywords: ['police', 'cop', 'inspector', 'daroga', 'sipahi', 'guard', 'soldier', 'army', 'fauji'],
    kind: 'character_human',
    name: 'Police Officer',
    size: 22,
    defaultY: 69,
    defaultAction: 'walk',
    props: {
      style: 'police',
      primaryColor: '#1E3A8A',
      secondaryColor: '#0F172A',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      accentColor: '#FACC15',
      expression: 'focused',
    },
  },
  {
    keywords: ['king', 'raja', 'maharaja', 'emperor', 'prince', 'rajkumar'],
    kind: 'character_human',
    name: 'Royal King',
    size: 22,
    defaultY: 68,
    defaultAction: 'walk',
    props: {
      style: 'king',
      primaryColor: '#7C3AED',
      secondaryColor: '#1E1B4B',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      accentColor: '#FACC15',
      accessory: 'cape',
      expression: 'happy',
    },
  },
  {
    keywords: ['queen', 'rani', 'maharani', 'princess', 'rajkumari', 'fairy', 'pari'],
    kind: 'character_human',
    name: 'Royal Queen',
    size: 22,
    defaultY: 68,
    defaultAction: 'walk',
    props: {
      style: 'queen',
      primaryColor: '#EC4899',
      secondaryColor: '#312E81',
      skinColor: '#FDBA74',
      hairColor: '#451A03',
      accentColor: '#FACC15',
      accessory: 'cape',
      expression: 'happy',
    },
  },
  {
    keywords: ['wizard', 'jadugar', 'magician', 'witch', 'tantrik', 'sorcerer', 'mage'],
    kind: 'character_human',
    name: 'Wizard',
    size: 22,
    defaultY: 68,
    defaultAction: 'float',
    props: {
      style: 'wizard',
      primaryColor: '#4C1D95',
      secondaryColor: '#1E1B4B',
      skinColor: '#FDBA74',
      hairColor: '#E2E8F0',
      accentColor: '#FDE047',
      accessory: 'cape',
      expression: 'excited',
    },
  },
  {
    keywords: ['wealthy', 'rich', 'ameer', 'amir', 'seth', 'businessman', 'gentleman', 'suit', 'boss', 'sahab'],
    kind: 'character_human',
    name: 'Wealthy Man',
    size: 22,
    defaultY: 69,
    defaultAction: 'walk',
    props: {
      style: 'gentleman',
      primaryColor: '#1E293B',
      secondaryColor: '#0F172A',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      accentColor: '#EF4444',
      accessory: 'none',
      expression: 'cool',
    },
  },
  {
    keywords: ['ninja', 'samurai', 'fighter', 'warrior', 'superhero', 'hero'],
    kind: 'character_human',
    name: 'Ninja Hero',
    size: 22,
    defaultY: 68,
    defaultAction: 'run',
    props: {
      style: 'ninja',
      primaryColor: '#0F172A',
      secondaryColor: '#020617',
      skinColor: '#FDBA74',
      hairColor: '#0F172A',
      accentColor: '#F43F5E',
      accessory: 'cape',
      expression: 'focused',
    },
  },
  {
    keywords: ['astronaut', 'spaceman', 'antariksh'],
    kind: 'character_human',
    name: 'Astronaut',
    size: 22,
    defaultY: 54,
    defaultAction: 'float',
    props: {
      style: 'astronaut',
      primaryColor: '#F8FAFC',
      secondaryColor: '#94A3B8',
      skinColor: '#FDBA74',
      hairColor: '#1E293B',
      accentColor: '#FF5A36',
      expression: 'excited',
    },
  },
  {
    keywords: ['chef', 'cook', 'bawarchi', 'halwai', 'baker'],
    kind: 'character_human',
    name: 'Chef',
    size: 22,
    defaultY: 69,
    defaultAction: 'walk',
    props: {
      style: 'chef',
      primaryColor: '#FFFFFF',
      secondaryColor: '#1E293B',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      accentColor: '#EF4444',
      expression: 'happy',
    },
  },
  {
    keywords: ['farmer', 'kisan', 'kisaan', 'villager'],
    kind: 'character_human',
    name: 'Farmer',
    size: 22,
    defaultY: 69,
    defaultAction: 'walk',
    props: {
      style: 'farmer',
      primaryColor: '#22C55E',
      secondaryColor: '#78350F',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      accentColor: '#FACC15',
      expression: 'happy',
    },
  },
  {
    keywords: ['old man', 'dada', 'dadi', 'budha', 'buddha', 'grandfather', 'grandpa', 'elder'],
    kind: 'character_human',
    name: 'Elder Man',
    size: 22,
    defaultY: 69,
    defaultAction: 'walk',
    props: {
      style: 'old_man',
      primaryColor: '#64748B',
      secondaryColor: '#334155',
      skinColor: '#FDBA74',
      hairColor: '#F8FAFC',
      headAccessory: 'glasses',
      expression: 'happy',
    },
  },
  {
    keywords: ['pirate', 'daku', 'dakoo'],
    kind: 'character_human',
    name: 'Pirate',
    size: 22,
    defaultY: 69,
    defaultAction: 'walk',
    props: {
      style: 'pirate',
      primaryColor: '#B91C1C',
      secondaryColor: '#0F172A',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      expression: 'cool',
    },
  },
  {
    keywords: ['teacher', 'sir', 'madam', 'professor', 'guru', 'masterji'],
    kind: 'character_human',
    name: 'Teacher',
    size: 22,
    defaultY: 69,
    defaultAction: 'wave',
    props: {
      style: 'gentleman',
      primaryColor: '#0F766E',
      secondaryColor: '#1E293B',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      headAccessory: 'glasses',
      heldItem: 'book',
      expression: 'happy',
    },
  },
  {
    keywords: ['baby', 'toddler', 'infant', 'nanha', 'munna', 'munni'],
    kind: 'character_human',
    name: 'Baby',
    size: 16,
    defaultY: 74,
    defaultAction: 'bounce',
    props: {
      style: 'boy',
      primaryColor: '#38BDF8',
      secondaryColor: '#F8FAFC',
      skinColor: '#FDBA74',
      hairColor: '#451A03',
      expression: 'happy',
    },
  },
  {
    keywords: ['cricketer', 'batsman', 'bowler', 'khiladi', 'player'],
    kind: 'character_human',
    name: 'Player',
    size: 22,
    defaultY: 69,
    defaultAction: 'run',
    props: {
      style: 'boy',
      primaryColor: '#0EA5E9',
      secondaryColor: '#1E3A8A',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      heldItem: 'bat',
      expression: 'excited',
    },
  },
  {
    keywords: ['singer', 'gayak', 'rockstar', 'dancer'],
    kind: 'character_human',
    name: 'Performer',
    size: 22,
    defaultY: 69,
    defaultAction: 'bounce',
    props: {
      style: 'gentleman',
      primaryColor: '#EC4899',
      secondaryColor: '#1E1B4B',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      heldItem: 'mic',
      expression: 'excited',
    },
  },
  {
    keywords: ['santa', 'santa claus'],
    kind: 'character_human',
    name: 'Santa',
    size: 22,
    defaultY: 69,
    defaultAction: 'bounce',
    props: {
      style: 'santa',
      primaryColor: '#EF4444',
      secondaryColor: '#0F172A',
      skinColor: '#FDBA74',
      hairColor: '#F8FAFC',
      expression: 'excited',
    },
  },
  {
    keywords: ['angel', 'farishta'],
    kind: 'character_human',
    name: 'Angel',
    size: 22,
    defaultY: 46,
    defaultAction: 'fly',
    props: {
      style: 'angel',
      primaryColor: '#F8FAFC',
      secondaryColor: '#BAE6FD',
      skinColor: '#FDBA74',
      hairColor: '#FACC15',
      accentColor: '#FACC15',
      accessory: 'cape',
      expression: 'happy',
    },
  },
  {
    keywords: ['girl', 'girls', 'ladki', 'woman', 'women', 'aurat', 'lady', 'mahila', 'mom', 'maa', 'sister', 'behen', 'beti', 'doll', 'student'],
    kind: 'character_human',
    name: 'Girl',
    size: 22,
    defaultY: 68,
    defaultAction: 'walk',
    props: {
      style: 'girl',
      primaryColor: '#EC4899',
      secondaryColor: '#1E293B',
      skinColor: '#FDBA74',
      hairColor: '#451A03',
      accentColor: '#FDE047',
      expression: 'happy',
    },
  },
  {
    keywords: [
      'aadmi', 'admi', 'man', 'men', 'boy', 'boys', 'ladka', 'लड़का', 'लड़के', 'लड़कों', 'बच्चा', 'बच्चे', 'kid', 'kids', 'bacha', 'bachcha',
      'child', 'insan', 'insaan', 'person', 'human', 'bhai', 'beta', 'father', 'papa', 'dad',
      'uncle', 'chacha', 'dost', 'friend', 'patient', 'mareez', 'mriz', 'मरीज़', 'मरीज', 'मरीज़', 'chor', 'thief', 'driver',
    ],
    kind: 'character_human',
    name: 'Man',
    size: 22,
    defaultY: 69,
    defaultAction: 'walk',
    props: {
      style: 'boy',
      primaryColor: '#3B82F6',
      secondaryColor: '#1E293B',
      skinColor: '#FDBA74',
      hairColor: '#1E1B4B',
      accentColor: '#FACC15',
      accessory: 'none',
      expression: 'happy',
    },
  },

  // Sci-Fi / Supernatural
  {
    keywords: ['ghost', 'bhoot', 'chudail', 'spirit', 'aatma', 'phantom', 'monster', 'rakshas', 'zombie'],
    kind: 'ghost',
    name: 'Spooky Ghost',
    size: 19,
    defaultY: 50,
    defaultAction: 'float',
    props: { primaryColor: '#F8FAFC', expression: 'surprised' },
  },
  {
    keywords: ['robot', 'bot', 'robo', 'cyborg', 'android', 'machine'],
    kind: 'robot',
    name: 'Cyber Bot',
    size: 21,
    defaultY: 68,
    defaultAction: 'bounce',
    props: { primaryColor: '#64748B', accentColor: '#38BDF8', expression: 'happy' },
  },

  // Vehicles (specific before generic)
  {
    keywords: ['ambulance'],
    kind: 'car',
    name: 'Ambulance',
    size: 23,
    defaultY: 77,
    defaultAction: 'drive',
    props: { primaryColor: '#FFFFFF', secondaryColor: '#1E293B', style: 'ambulance' },
  },
  {
    keywords: ['firetruck', 'fire truck', 'fire engine', 'damkal'],
    kind: 'car',
    name: 'Fire Truck',
    size: 24,
    defaultY: 77,
    defaultAction: 'drive',
    props: { primaryColor: '#DC2626', secondaryColor: '#1E293B', style: 'firetruck' },
  },
  {
    keywords: ['police car', 'police gaadi', 'police van'],
    kind: 'car',
    name: 'Police Car',
    size: 22,
    defaultY: 77,
    defaultAction: 'drive',
    props: { primaryColor: '#1E3A8A', secondaryColor: '#0F172A', style: 'police' },
  },
  {
    keywords: ['bus', 'school bus'],
    kind: 'bus',
    name: 'City Bus',
    size: 25,
    defaultY: 76,
    defaultAction: 'drive',
    props: { primaryColor: '#FACC15', secondaryColor: '#1E293B' },
  },
  {
    keywords: ['train', 'rail', 'railgaadi', 'metro', 'locomotive'],
    kind: 'train',
    name: 'Express Train',
    size: 26,
    defaultY: 76,
    defaultAction: 'drive',
    props: { primaryColor: '#3B82F6', secondaryColor: '#0F172A' },
  },
  {
    keywords: ['bicycle', 'cycle', 'bike', 'motorcycle', 'scooter', 'scooty'],
    kind: 'bicycle',
    name: 'Bicycle',
    size: 17,
    defaultY: 75,
    defaultAction: 'drive',
    props: { primaryColor: '#EF4444' },
  },
  {
    keywords: ['helicopter', 'chopper'],
    kind: 'helicopter',
    name: 'Helicopter',
    size: 21,
    defaultY: 28,
    defaultAction: 'fly',
    props: { primaryColor: '#22C55E', accentColor: '#38BDF8' },
  },
  {
    keywords: ['rocket', 'missile', 'spacecraft'],
    kind: 'rocket',
    name: 'Space Rocket',
    size: 23,
    defaultY: 50,
    defaultAction: 'shake',
    props: { primaryColor: '#F8FAFC', accentColor: '#FF5A36', hasFlame: true },
  },
  {
    keywords: ['car', 'cars', 'gaadi', 'gadi', 'jeep', 'taxi', 'cab', 'auto', 'rickshaw', 'truck', 'van', 'suv'],
    kind: 'car',
    name: 'Car',
    size: 22,
    defaultY: 78,
    defaultAction: 'drive',
    props: { primaryColor: '#EF4444', secondaryColor: '#1E293B', style: 'sport' },
  },
  {
    keywords: ['airplane', 'plane', 'aeroplane', 'jahaj', 'jet', 'flight'],
    kind: 'airplane',
    name: 'Airplane',
    size: 20,
    defaultY: 28,
    defaultAction: 'fly',
    props: { primaryColor: '#F8FAFC', accentColor: '#3B82F6' },
  },
  {
    keywords: ['boat', 'ship', 'naav', 'nav', 'yacht', 'jahaz'],
    kind: 'boat',
    name: 'Sail Boat',
    size: 22,
    defaultY: 72,
    defaultAction: 'sway',
    props: { primaryColor: '#B45309', secondaryColor: '#F8FAFC' },
  },
  {
    keywords: ['ufo', 'alien', 'spaceship', 'flying saucer'],
    kind: 'ufo',
    name: 'Alien UFO',
    size: 17,
    defaultY: 32,
    defaultAction: 'orbit',
    props: { primaryColor: '#94A3B8', accentColor: '#38BDF8', hasBeam: true },
  },

  // Animals
  {
    keywords: ['elephant', 'hathi', 'haathi'],
    kind: 'animal',
    name: 'Elephant',
    size: 23,
    defaultY: 70,
    defaultAction: 'walk',
    props: { species: 'elephant', primaryColor: '#94A3B8', secondaryColor: '#CBD5E1', expression: 'happy' },
  },
  {
    keywords: ['lion', 'sher', 'tiger', 'bagh', 'baagh', 'cheetah', 'leopard'],
    kind: 'animal',
    name: 'Lion',
    size: 19,
    defaultY: 72,
    defaultAction: 'run',
    props: { species: 'lion', primaryColor: '#F59E0B', secondaryColor: '#FEF3C7', accentColor: '#B45309', expression: 'excited' },
  },
  {
    keywords: ['snake', 'saamp', 'saap', 'cobra', 'python'],
    kind: 'animal',
    name: 'Snake',
    size: 16,
    defaultY: 76,
    defaultAction: 'swim',
    props: { species: 'snake', primaryColor: '#22C55E', expression: 'cool' },
  },
  {
    keywords: ['monkey', 'bandar', 'langur', 'ape', 'gorilla'],
    kind: 'animal',
    name: 'Monkey',
    size: 16,
    defaultY: 72,
    defaultAction: 'jump',
    props: { species: 'monkey', primaryColor: '#92400E', secondaryColor: '#FDE68A', expression: 'excited' },
  },
  {
    keywords: ['panda'],
    kind: 'animal',
    name: 'Cute Panda',
    size: 18,
    defaultY: 72,
    defaultAction: 'bounce',
    props: { species: 'panda', primaryColor: '#F8FAFC', secondaryColor: '#0F172A', expression: 'happy' },
  },
  {
    keywords: ['bear', 'bhalu'],
    kind: 'animal',
    name: 'Brown Bear',
    size: 19,
    defaultY: 71,
    defaultAction: 'walk',
    props: { species: 'bear', primaryColor: '#78350F', secondaryColor: '#FDE68A', expression: 'happy' },
  },
  {
    keywords: ['unicorn'],
    kind: 'animal',
    name: 'Unicorn',
    size: 19,
    defaultY: 71,
    defaultAction: 'jump',
    props: { species: 'unicorn', primaryColor: '#F8FAFC', secondaryColor: '#F472B6', expression: 'excited' },
  },
  {
    keywords: ['horse', 'ghoda', 'pony', 'deer', 'hiran', 'donkey', 'gadha', 'camel', 'oont'],
    kind: 'animal',
    name: 'Horse',
    size: 19,
    defaultY: 71,
    defaultAction: 'run',
    props: { species: 'horse', primaryColor: '#B45309', secondaryColor: '#FEF3C7', expression: 'happy' },
  },
  {
    keywords: ['cow', 'gai', 'gaay', 'bull', 'bail', 'buffalo', 'bhains', 'goat', 'bakri', 'sheep', 'bhed'],
    kind: 'animal',
    name: 'Farm Animal',
    size: 18,
    defaultY: 72,
    defaultAction: 'walk',
    props: { species: 'cow', primaryColor: '#F8FAFC', secondaryColor: '#CBD5E1', expression: 'happy' },
  },
  {
    keywords: ['peacock', 'mor'],
    kind: 'animal',
    name: 'Peacock',
    size: 17,
    defaultY: 72,
    defaultAction: 'bounce',
    props: { species: 'peacock', primaryColor: '#0284C7', secondaryColor: '#22C55E', expression: 'happy' },
  },
  {
    keywords: ['frog', 'mendhak', 'turtle', 'kachua'],
    kind: 'animal',
    name: 'Happy Frog',
    size: 14,
    defaultY: 74,
    defaultAction: 'jump',
    props: { species: 'frog', primaryColor: '#22C55E', secondaryColor: '#BBF7D0', expression: 'happy' },
  },
  {
    keywords: ['duck', 'batakh', 'penguin', 'swan', 'hans'],
    kind: 'animal',
    name: 'Duck',
    size: 14,
    defaultY: 72,
    defaultAction: 'swim',
    props: { species: 'bird', primaryColor: '#FACC15', secondaryColor: '#FEF9C3', expression: 'happy' },
  },
  {
    keywords: ['cat', 'cats', 'billi', 'kitty', 'kitten'],
    kind: 'animal',
    name: 'Cute Cat',
    size: 15,
    defaultY: 73,
    defaultAction: 'jump',
    props: { species: 'cat', primaryColor: '#FB923C', secondaryColor: '#FFEDD5', expression: 'happy' },
  },
  {
    keywords: ['dog', 'dogs', 'kutta', 'puppy', 'doggy', 'wolf', 'bhediya', 'fox', 'lomdi'],
    kind: 'animal',
    name: 'Happy Dog',
    size: 16,
    defaultY: 73,
    defaultAction: 'run',
    props: { species: 'dog', primaryColor: '#D97706', secondaryColor: '#FEF3C7', expression: 'excited' },
  },
  {
    keywords: ['bird', 'birds', 'chidiya', 'चिड़िया', 'चिड़िया', 'पक्षी', 'पंछी', 'पंछिया', 'panchi', 'parrot', 'tota', 'eagle', 'baaz', 'crow', 'kauwa', 'owl', 'ullu', 'pigeon', 'kabutar', 'bee', 'makkhi'],
    kind: 'animal',
    name: 'Flying Bird',
    size: 13,
    defaultY: 28,
    defaultAction: 'fly',
    props: { species: 'bird', primaryColor: '#38BDF8', secondaryColor: '#BAE6FD', expression: 'happy' },
  },
  {
    keywords: ['rabbit', 'bunny', 'khargosh', 'खरगोश', 'ससा', 'mouse', 'chuha', 'squirrel', 'gilahari'],
    kind: 'animal',
    name: 'Bunny',
    size: 15,
    defaultY: 73,
    defaultAction: 'jump',
    props: { species: 'rabbit', primaryColor: '#F8FAFC', secondaryColor: '#FCE7F3', expression: 'happy' },
  },
  {
    keywords: ['dragon', 'dragan', 'dinosaur', 'dino'],
    kind: 'animal',
    name: 'Sky Dragon',
    size: 22,
    defaultY: 36,
    defaultAction: 'fly',
    props: { species: 'dragon', primaryColor: '#EF4444', secondaryColor: '#FACC15', accentColor: '#F97316', expression: 'excited' },
  },
  {
    keywords: ['fish', 'machli', 'machhli', 'shark', 'whale', 'dolphin', 'octopus'],
    kind: 'animal',
    name: 'Ocean Fish',
    size: 15,
    defaultY: 76,
    defaultAction: 'swim',
    props: { species: 'fish', primaryColor: '#F97316', secondaryColor: '#FEF08A', expression: 'happy' },
  },
  {
    keywords: ['butterfly', 'titli', 'moth', 'dragonfly'],
    kind: 'animal',
    name: 'Butterfly',
    size: 11,
    defaultY: 44,
    defaultAction: 'fly',
    props: { species: 'butterfly', primaryColor: '#EC4899', secondaryColor: '#FDE047', expression: 'happy' },
  },

  // World Props & Objects
  {
    keywords: ['rainbow', 'indradhanush'],
    kind: 'rainbow',
    name: 'Rainbow',
    size: 32,
    defaultY: 36,
    defaultAction: 'float',
    props: { primaryColor: '#EF4444' },
  },
  {
    keywords: ['campfire', 'bonfire', 'aag', 'chulha'],
    kind: 'campfire',
    name: 'Campfire',
    size: 16,
    defaultY: 74,
    defaultAction: 'pulse',
    props: { primaryColor: '#F97316' },
  },
  {
    keywords: ['kite', 'patang'],
    kind: 'kite',
    name: 'Flying Kite',
    size: 14,
    defaultY: 28,
    defaultAction: 'fly',
    props: { primaryColor: '#F43F5E' },
  },
  {
    keywords: ['balloon', 'balloons', 'gubbara', 'gubbare'],
    kind: 'balloon',
    name: 'Floating Balloon',
    size: 14,
    defaultY: 44,
    defaultAction: 'float',
    props: { primaryColor: '#EF4444' },
  },
  {
    keywords: ['heart', 'hearts', 'dil', 'love', 'pyar'],
    kind: 'heart',
    name: 'Heart',
    size: 13,
    defaultY: 42,
    defaultAction: 'pulse',
    props: { primaryColor: '#F43F5E' },
  },
  {
    keywords: ['flower', 'flowers', 'phool', 'rose', 'gulab', 'lotus', 'kamal', 'sunflower'],
    kind: 'flower',
    name: 'Flower',
    size: 13,
    defaultY: 70,
    defaultAction: 'sway',
    props: { primaryColor: '#F43F5E', accentColor: '#FACC15' },
  },
  {
    keywords: ['ball', 'football', 'gend', 'soccer', 'cricket', 'basketball'],
    kind: 'ball',
    name: 'Bouncing Ball',
    size: 11,
    defaultY: 75,
    defaultAction: 'bounce',
    props: { primaryColor: '#F97316', secondaryColor: '#FFFFFF' },
  },
  {
    keywords: ['planet', 'grah', 'saturn', 'earth', 'prithvi', 'mars'],
    kind: 'planet',
    name: 'Ringed Planet',
    size: 20,
    defaultY: 28,
    defaultAction: 'float',
    props: { primaryColor: '#A855F7', accentColor: '#FDE047', hasRing: true },
  },
];

function buildKeyframesForMotion(
  startX: number,
  startY: number,
  intent: MotionIntent,
  defaultMoving: boolean
): Keyframe[] {
  let x0 = startX;
  let y0 = startY;
  let x1 = defaultMoving ? (startX < 50 ? 82 : 18) : startX;
  let y1 = startY;

  if (intent.direction === 'l2r') {
    x0 = 12;
    x1 = 88;
  } else if (intent.direction === 'r2l') {
    x0 = 88;
    x1 = 12;
  } else if (intent.direction === 'up') {
    y0 = Math.max(60, startY);
    y1 = 22;
  } else if (intent.direction === 'down') {
    y0 = 22;
    y1 = 74;
  } else if (intent.direction === 'diagonal') {
    x0 = 15;
    y0 = 80;
    x1 = 84;
    y1 = 20;
  } else if (intent.direction === 'left') {
    x1 = 18;
  } else if (intent.direction === 'right') {
    x1 = 82;
  } else if (intent.direction === 'center') {
    x1 = 50;
  }

  const rotEnd = intent.isSpin ? 360 : 0;
  const scaleEnd = intent.scaleDelta ?? 1;

  if (intent.isJumpArc) {
    const midX = (x0 + x1) / 2;
    const peakY = Math.max(18, Math.min(y0, y1) - 30);
    return [
      { time: 0, x: x0, y: y0, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
      { time: 0.48, x: midX, y: peakY, scale: scaleEnd * 1.06, rotation: rotEnd / 2, opacity: 1, easing: 'easeInOut' },
      { time: 1, x: x1, y: y1, scale: scaleEnd, rotation: rotEnd, opacity: 1, easing: 'spring' },
    ];
  }

  return [
    { time: 0, x: x0, y: y0, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
    { time: 1, x: x1, y: y1, scale: scaleEnd, rotation: rotEnd, opacity: 1, easing: 'easeInOut' },
  ];
}

function makeSceneryLayers(
  env: SceneEnvironment,
  hasFeaturedBuilding: boolean,
  lowerText = ''
): SceneLayer[] {
  const layers: SceneLayer[] = [];

  if (env.groundStyle === 'floor') {
    return layers;
  }

  if (env.groundStyle === 'space') {
    layers.push({
      id: `scenery_planet_${Date.now()}`,
      name: 'Distant Planet',
      kind: 'planet',
      visible: true,
      zIndex: 1,
      size: 18,
      flipX: false,
      props: { primaryColor: '#A855F7', accentColor: '#FDE047', hasRing: true },
      keyframes: [
        { time: 0, x: 78, y: 24, scale: 1, rotation: -8, opacity: 1, easing: 'linear' },
        { time: 1, x: 75, y: 26, scale: 1.05, rotation: 6, opacity: 1, easing: 'linear' },
      ],
      motionBehavior: { idleAction: 'float', actionSpeed: 0.6, actionAmplitude: 0.6, trailEffect: 'none', squashStretch: false },
    });
    return layers;
  }

  if (env.groundStyle === 'city') {
    if (!hasFeaturedBuilding) {
      layers.push(
        {
          id: `scenery_bldg1_${Date.now()}`,
          name: 'City Tower A',
          kind: 'building',
          visible: true,
          zIndex: 1,
          size: 30,
          flipX: false,
          props: { primaryColor: '#1E293B', accentColor: '#38BDF8' },
          keyframes: [
            { time: 0, x: 20, y: 55, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
            { time: 1, x: 20, y: 55, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          ],
          motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 1, trailEffect: 'none', squashStretch: false },
        },
        {
          id: `scenery_bldg2_${Date.now() + 1}`,
          name: 'City Tower B',
          kind: 'building',
          visible: true,
          zIndex: 1,
          size: 34,
          flipX: false,
          props: { primaryColor: '#0F172A', accentColor: '#FDE047' },
          keyframes: [
            { time: 0, x: 78, y: 52, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
            { time: 1, x: 78, y: 52, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          ],
          motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 1, trailEffect: 'none', squashStretch: false },
        }
      );
    } else {
      layers.push({
        id: `scenery_cloud_city_${Date.now()}`,
        name: 'Drifting Cloud',
        kind: 'cloud',
        visible: true,
        zIndex: 1,
        size: 14,
        flipX: false,
        props: { primaryColor: '#FFFFFF' },
        keyframes: [
          { time: 0, x: 18, y: 18, scale: 1, rotation: 0, opacity: 0.8, easing: 'linear' },
          { time: 1, x: 48, y: 17, scale: 1, rotation: 0, opacity: 0.8, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'float', actionSpeed: 0.5, actionAmplitude: 0.4, trailEffect: 'none', squashStretch: false },
      });
    }
    return layers;
  }

  // Drifting cloud for daytime / hills / ocean
  layers.push({
    id: `scenery_cloud_${Date.now()}`,
    name: 'Drifting Cloud',
    kind: 'cloud',
    visible: true,
    zIndex: 1,
    size: 16,
    flipX: false,
    props: { primaryColor: '#FFFFFF' },
    keyframes: [
      { time: 0, x: 20, y: 20, scale: 1, rotation: 0, opacity: 0.9, easing: 'linear' },
      { time: 1, x: 54, y: 18, scale: 1, rotation: 0, opacity: 0.9, easing: 'linear' },
    ],
    motionBehavior: { idleAction: 'float', actionSpeed: 0.5, actionAmplitude: 0.4, trailEffect: 'none', squashStretch: false },
  });

  if (hasAny(lowerText, ['mountain', 'mountains', 'pahad', 'pahaad', 'himalaya'])) {
    layers.push(
      {
        id: `scenery_mtn1_${Date.now() + 3}`,
        name: 'Snow Mountain',
        kind: 'mountain',
        visible: true,
        zIndex: 1,
        size: 38,
        flipX: false,
        props: { primaryColor: '#475569', snowCap: true },
        keyframes: [
          { time: 0, x: 28, y: 60, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x: 28, y: 60, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0.5, trailEffect: 'none', squashStretch: false },
      },
      {
        id: `scenery_mtn2_${Date.now() + 4}`,
        name: 'Peak Mountain',
        kind: 'mountain',
        visible: true,
        zIndex: 1,
        size: 42,
        flipX: false,
        props: { primaryColor: '#334155', snowCap: true },
        keyframes: [
          { time: 0, x: 74, y: 58, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x: 74, y: 58, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0.5, trailEffect: 'none', squashStretch: false },
      }
    );
  }

  if (!hasFeaturedBuilding && (env.groundStyle === 'hills' || env.groundStyle === 'grass')) {
    layers.push({
      id: `scenery_tree_${Date.now() + 2}`,
      name: env.atmosphere === 'sakura' ? 'Sakura Tree' : 'Park Tree',
      kind: 'tree',
      visible: true,
      zIndex: 2,
      size: 28,
      flipX: false,
      props: {
        primaryColor: env.atmosphere === 'sakura' ? '#F9A8D4' : '#16A34A',
        secondaryColor: '#78350F',
        style: env.atmosphere === 'sakura' ? 'sakura' : 'round',
      },
      keyframes: [
        { time: 0, x: 80, y: 63, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        { time: 1, x: 80, y: 63, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      ],
      motionBehavior: { idleAction: 'sway', actionSpeed: 0.7, actionAmplitude: 0.5, trailEffect: 'none', squashStretch: false },
    });

    if (hasAny(lowerText, ['jungle', 'forest', 'jangal', 'van'])) {
      layers.push({
        id: `scenery_tree_left_${Date.now() + 5}`,
        name: 'Jungle Tree',
        kind: 'tree',
        visible: true,
        zIndex: 2,
        size: 30,
        flipX: false,
        props: {
          primaryColor: '#15803D',
          secondaryColor: '#78350F',
          style: 'pine',
        },
        keyframes: [
          { time: 0, x: 16, y: 61, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x: 16, y: 61, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'sway', actionSpeed: 0.65, actionAmplitude: 0.5, trailEffect: 'none', squashStretch: false },
      });
    }
  }

  return layers;
}

function buildTitleFromPrompt(prompt: string): string {
  const words = prompt
    .replace(/["']/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 5)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return words.join(' ') || 'Custom 2D Animation';
}

const SITTING_KEYWORDS = [
  'baitha', 'baithi', 'baithe', 'baith', 'baithkar', 'baithke',
  'sitting', 'sits', 'sat', 'seated', 'aaram', 'aaraam', 'resting', 'relaxing', 'आराम', 'आराम से',
];
const SLEEPING_KEYWORDS = [
  'so raha', 'so rahi', 'so rahe', 'sota', 'soti',
  'leta', 'leti', 'lete', 'sleeping', 'lying', 'asleep',
];
const INTERACT_KEYWORDS = [
  'collect', 'collecting', 'sample', 'blood sample', 'check', 'checkup',
  'treat', 'treating', 'ilaaj', 'ilaj', 'injection laga', 'give', 'giving',
  'de raha', 'de rahi', 'le raha', 'le rahi', 'help', 'helping', 'madad',
  'teach', 'teaching', 'padha', 'serve', 'serving', 'examine',
];
const STATIONARY_ACTIVITY_KEYWORDS = [
  'kha raha', 'kha rahi', 'khana', 'eating', 'eat',
  'pi raha', 'pi rahi', 'pee raha', 'drinking', 'drink',
  'padh raha', 'padh rahi', 'reading', 'read', 'studying', 'study',
  'likh raha', 'likh rahi', 'writing', 'write',
  'ga raha', 'ga rahi', 'singing', 'sing',
  'dekh raha', 'dekh rahi', 'watching', 'watch',
  'khada', 'khadi', 'standing', 'stand',
  'bhar', 'bharna', 'bhar gayi', 'bhar gaya', 'bhari', 'fill', 'filling', 'filled',
];

type ExpressionType = NonNullable<SceneLayer['props']['expression']>;

function detectExpression(text: string): ExpressionType | null {
  if (
    hasAny(text, [
      'ro raha', 'ro rahi', 'ro rahe', 'rona', 'rote', 'roti', 'rota',
      'cry', 'crying', 'cries', 'cried', 'weep', 'weeping', 'sobbing', 'sob',
      'aansu', 'aansuon', 'ansu', 'tears', 'tear',
    ])
  ) {
    return 'crying';
  }
  if (
    hasAny(text, [
      'has raha', 'has rahi', 'hans raha', 'hans rahi', 'hasna', 'hansna', 'haste',
      'laugh', 'laughing', 'laughs', 'giggle', 'haha', 'lol',
    ])
  ) {
    return 'laughing';
  }
  if (hasAny(text, ['gussa', 'gusse', 'angry', 'mad', 'furious', 'naraz', 'naraaz', 'chilla', 'screaming'])) {
    return 'angry';
  }
  if (hasAny(text, ['chintit', 'चिंतित', 'चिन्तित', 'pareshan', 'परेशान', 'fikr', 'फिक्र', 'udas', 'udaas', 'sad', 'dukhi', 'upset', 'depressed', 'lonely', 'akela'])) {
    return 'sad';
  }
  if (hasAny(text, ['dar', 'darr', 'dara', 'scared', 'afraid', 'fear', 'terrified', 'frightened', 'ghabra'])) {
    return 'scared';
  }
  if (hasAny(text, ['neend', 'nind', 'sleepy', 'yawn', 'jamhai', 'thaka', 'tired'])) {
    return 'sleepy';
  }
  if (hasAny(text, ['hairan', 'shocked', 'surprised', 'chaunk', 'wow'])) {
    return 'surprised';
  }
  if (hasAny(text, ['cool', 'swag', 'stylish'])) {
    return 'cool';
  }
  if (hasAny(text, ['rahat', 'राहत', 'sukoon', 'सुकून', 'khush', 'happy', 'excited', 'masti', 'celebrate', 'birthday', 'party'])) {
    return 'excited';
  }
  return null;
}

function detectLiquidColor(text: string): string {
  if (hasAny(text, ['aansu', 'aansuon', 'ansu', 'tears', 'tear', 'paani', 'pani', 'water', 'baarish', 'rain'])) return '#38BDF8';
  if (hasAny(text, ['doodh', 'milk'])) return '#F8FAFC';
  if (hasAny(text, ['blood', 'khoon'])) return '#EF4444';
  if (hasAny(text, ['juice', 'mango', 'orange'])) return '#FB923C';
  if (hasAny(text, ['chai', 'tea', 'coffee'])) return '#92400E';
  return extractColor(text) || '#38BDF8';
}

interface WorldObjectSpec {
  kind: LayerKind;
  name: string;
  style?: string;
  size: number;
  defaultY: number;
  primaryColor: string;
  accentColor?: string;
  isContainer?: boolean;
}

function detectWorldObjects(text: string): WorldObjectSpec[] {
  const objs: WorldObjectSpec[] = [];
  if (hasAny(text, ['bucket', 'balti', 'baalti', 'pail'])) {
    objs.push({ kind: 'bucket', name: 'Bucket', size: 17, defaultY: 74, primaryColor: '#3B82F6', accentColor: '#1D4ED8', isContainer: true });
  }
  if (hasAny(text, ['tub', 'bathtub', 'drum', 'tank', 'tanki'])) {
    objs.push({ kind: 'container', name: 'Water Tank', style: 'tub', size: 22, defaultY: 73, primaryColor: '#64748B', isContainer: true });
  }
  if (hasAny(text, ['matka', 'ghada', 'pot', 'handi', 'kalash', 'gamla'])) {
    objs.push({ kind: 'container', name: 'Clay Pot', style: 'pot', size: 17, defaultY: 73, primaryColor: '#C2410C', accentColor: '#92400E', isContainer: true });
  }
  if (hasAny(text, ['glass', 'gilas', 'jug', 'pyala'])) {
    objs.push({ kind: 'container', name: 'Glass', style: 'glass', size: 14, defaultY: 73, primaryColor: '#BAE6FD', isContainer: true });
  }
  if (hasAny(text, ['box', 'dibba', 'crate', 'sandook'])) {
    objs.push({ kind: 'container', name: 'Box', style: 'box', size: 18, defaultY: 73, primaryColor: '#B45309', accentColor: '#FACC15', isContainer: true });
  }
  if (hasAny(text, ['basket', 'tokri', 'daliya'])) {
    objs.push({ kind: 'container', name: 'Basket', style: 'basket', size: 18, defaultY: 73, primaryColor: '#D97706', accentColor: '#92400E', isContainer: true });
  }
  if (hasAny(text, ['clock', 'ghadi', 'wall clock', 'alarm'])) {
    objs.push({ kind: 'clock', name: 'Wall Clock', size: 14, defaultY: 26, primaryColor: '#F8FAFC' });
  }
  if (hasAny(text, ['fan', 'pankha', 'ceiling fan'])) {
    objs.push({ kind: 'fan', name: 'Ceiling Fan', size: 17, defaultY: 16, primaryColor: '#38BDF8' });
  }
  if (hasAny(text, ['cake', 'birthday cake', 'pastry'])) {
    objs.push({ kind: 'food_item', name: 'Birthday Cake', style: 'cake', size: 17, defaultY: 73, primaryColor: '#F472B6' });
  }
  if (hasAny(text, ['music', 'song', 'gaana', 'gana', 'singing', 'ga raha', 'ga rahi', 'dj'])) {
    objs.push({ kind: 'music_note', name: 'Music Note', size: 11, defaultY: 36, primaryColor: '#EC4899' });
  }
  if (hasAny(text, ['lightning', 'thunder', 'bijli', 'toofan'])) {
    objs.push({ kind: 'weather_bolt', name: 'Lightning', size: 15, defaultY: 24, primaryColor: '#FACC15' });
  }
  return objs;
}

function findEarliestKeywordMatch(text: string, words: string[]): { index: number; word: string } | null {
  let bestIndex = Infinity;
  let bestWord = '';
  for (const w of words) {
    const escaped = escapeRegExp(w.trim());
    if (!escaped) continue;
    const re = new RegExp(`(?:^|[^a-z0-9])(${escaped})(?:$|[^a-z0-9])`, 'i');
    const m = re.exec(text);
    if (m) {
      const idx = m.index + (m[0].length - m[1].length) / 2;
      if (idx < bestIndex) {
        bestIndex = idx;
        bestWord = w.trim().toLowerCase();
      }
    }
  }
  return bestIndex < Infinity ? { index: bestIndex, word: bestWord } : null;
}

type FurnitureKind = 'chair' | 'bed' | 'sofa' | 'bench' | 'table' | 'tv_screen' | 'lamp';

function detectFurnitureKinds(text: string): FurnitureKind[] {
  const found: FurnitureKind[] = [];
  if (hasAny(text, ['bed', 'bistar', 'palang', 'stretcher', 'cot'])) found.push('bed');
  if (hasAny(text, ['sofa', 'couch', 'सोफा', 'सोफे'])) found.push('sofa');
  else if (hasAny(text, ['ghar', 'home', 'घर', 'घर पर', 'घर में']) && hasAny(text, ['aaram', 'aaraam', 'relax', 'rest', 'आराम'])) found.push('sofa');
  if (hasAny(text, ['chair', 'kursi', 'stool', 'armchair'])) found.push('chair');
  if (hasAny(text, ['bench'])) found.push('bench');
  if (hasAny(text, ['table', 'mez', 'desk', 'counter'])) found.push('table');
  if (hasAny(text, ['tv', 'television', 'screen', 'monitor', 'blackboard', 'whiteboard', 'board'])) found.push('tv_screen');
  if (hasAny(text, ['lamp', 'table lamp', 'floor lamp'])) found.push('lamp');
  // Medical collection prompts can be phrased without the exact English phrase "sample collection".
  // Match Hindi, Hinglish and English variants so inferred guidance still creates the required furniture.
  const isSampleCollection = hasAny(text, [
    'sample', 'sampal', 'blood', 'रक्त', 'खून', 'नमूना', 'सैंपल', 'सैम्पल',
  ]);
  const isMedicalContext = hasAny(text, [
    'doctor', 'nurse', 'patient', 'medical', 'healthcare', 'health care',
    'collector', 'phlebotom', 'uniform', 'किट', 'यूनिफॉर्म', 'वर्दी',
  ]);
  if (isSampleCollection && isMedicalContext) {
    if (!found.includes('chair')) found.push('chair');
    if (!found.includes('table')) found.push('table');
  }
  return found;
}

function makeFurnitureLayer(
  kind: FurnitureKind,
  x: number,
  y: number,
  options?: { flipX?: boolean; zIndex?: number; size?: number; style?: string; text?: string }
): SceneLayer {
  const names: Record<FurnitureKind, string> = {
    chair: 'Chair',
    bed: 'Hospital Bed',
    sofa: 'Cozy Sofa',
    bench: 'Park Bench',
    table: 'Table',
    tv_screen: 'TV Screen',
    lamp: 'Floor Lamp',
  };
  const defaults: Record<FurnitureKind, { size: number; primaryColor: string; accentColor?: string }> = {
    chair: { size: 22, primaryColor: '#92400E', accentColor: '#38BDF8' },
    bed: { size: 26, primaryColor: '#38BDF8', accentColor: '#64748B' },
    sofa: { size: 24, primaryColor: '#EF4444', accentColor: '#DC2626' },
    bench: { size: 24, primaryColor: '#B45309' },
    table: { size: 20, primaryColor: '#B45309' },
    tv_screen: { size: 20, primaryColor: '#1E293B' },
    lamp: { size: 22, primaryColor: '#FDE047' },
  };
  const d = defaults[kind];
  return {
    id: `furniture_${kind}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: options?.style === 'lab' ? 'Lab Table' : names[kind],
    kind,
    visible: true,
    zIndex: options?.zIndex ?? 4,
    size: options?.size ?? d.size,
    flipX: options?.flipX ?? false,
    props: {
      primaryColor: d.primaryColor,
      ...(d.accentColor ? { accentColor: d.accentColor } : {}),
      ...(options?.style ? { style: options.style } : {}),
      ...(options?.text ? { text: options.text } : {}),
    },
    keyframes: [
      { time: 0, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      { time: 1, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
    ],
    motionBehavior: {
      idleAction: 'none',
      actionSpeed: 1,
      actionAmplitude: 0.5,
      trailEffect: 'none',
      squashStretch: false,
    },
  };
}

const UNKNOWN_STOPWORDS = new Set([
  'ek', 'ak', 'a', 'an', 'the', 'is', 'are', 'was', 'were', 'hai', 'hain', 'tha', 'thi', 'thee', 'gayi', 'gaya', 'gaye',
  'me', 'mein', 'par', 'pe', 'per', 'se', 'ko', 'ka', 'ki', 'ke', 'aur', 'and', 'with', 'for', 'from', 'to', 'in', 'on',
  'kar', 'raha', 'rahe', 'rahi', 'karna', 'karke', 'lekar', 'dekar', 'hota', 'hoti', 'hua', 'hue', 'hui',
  'chalta', 'chalti', 'chalte', 'bhaag', 'bhag', 'udta', 'udti', 'baitha', 'baithi', 'baithe', 'khada', 'khadi',
  'left', 'right', 'up', 'down', 'fast', 'slow', 'slowly', 'walk', 'walks', 'walking', 'run', 'runs', 'running',
  'jump', 'fly', 'spin', 'dance', 'make', 'create', 'banao', 'video', 'animation', 'scene', 'mere', 'liye',
]);

function extractCustomTopicBadge(raw: string): string | null {
  const cleaned = raw
    .replace(/["'.,!?]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !UNKNOWN_STOPWORDS.has(w.toLowerCase()));
  if (cleaned.length === 0) return null;
  return cleaned.slice(0, 2).join(' ').toUpperCase();
}

function buildTreeClimbEscapeScene(
  prompt: string,
  aspectRatio: AspectRatio,
  requestedDuration: number
): AnimationScene {
  const duration = Math.max(8, Math.min(15, requestedDuration));
  const environment: SceneEnvironment = {
    skyTop: '#38BDF8',
    skyBottom: '#BAE6FD',
    groundStyle: 'grass',
    groundColor: '#15803D',
    groundAccent: '#4ADE80',
    celestialType: 'sun',
    celestialX: 82,
    celestialY: 17,
    celestialColor: '#FDE047',
    atmosphere: 'none',
    atmosphereIntensity: 0.35,
  };

  const tree: SceneLayer = {
    id: 'story_large_park_tree',
    name: 'Large Park Tree',
    kind: 'tree',
    visible: true,
    zIndex: 2,
    size: 54,
    flipX: false,
    props: { primaryColor: '#15803D', secondaryColor: '#78350F', style: 'round' },
    keyframes: [
      { time: 0, x: 52, y: 62, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      { time: 1, x: 52, y: 62, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
    ],
    motionBehavior: { idleAction: 'sway', actionSpeed: 0.35, actionAmplitude: 0.18, trailEffect: 'none', squashStretch: false },
  };

  const boy: SceneLayer = {
    id: 'story_climbing_boy',
    name: 'Boy Climbing Tree',
    kind: 'character_human',
    visible: true,
    zIndex: 5,
    size: 23,
    flipX: false,
    props: {
      style: 'boy',
      primaryColor: '#2563EB',
      secondaryColor: '#F8FAFC',
      skinColor: '#FDBA74',
      hairColor: '#451A03',
      expression: 'focused',
    },
    keyframes: [
      { time: 0, x: 39, y: 76, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
      { time: 0.18, x: 42, y: 68, scale: 0.98, rotation: -5, opacity: 1, easing: 'easeInOut' },
      { time: 0.38, x: 44, y: 56, scale: 0.94, rotation: 4, opacity: 1, easing: 'easeInOut' },
      { time: 0.58, x: 47, y: 44, scale: 0.9, rotation: -4, opacity: 1, easing: 'easeInOut' },
      { time: 0.72, x: 49, y: 36, scale: 0.88, rotation: 0, opacity: 1, easing: 'spring' },
      { time: 1, x: 49, y: 36, scale: 0.88, rotation: 0, opacity: 1, easing: 'linear' },
    ],
    motionBehavior: { idleAction: 'jump', actionSpeed: 0.75, actionAmplitude: 0.28, trailEffect: 'none', squashStretch: true },
  };

  const monkey: SceneLayer = {
    id: 'story_scared_monkey',
    name: 'Scared Monkey',
    kind: 'animal',
    visible: true,
    zIndex: 6,
    size: 18,
    flipX: false,
    props: { species: 'monkey', primaryColor: '#92400E', secondaryColor: '#FDE68A', expression: 'scared' },
    keyframes: [
      { time: 0, x: 62, y: 34, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      { time: 0.43, x: 62, y: 34, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      { time: 0.55, x: 67, y: 25, scale: 1.08, rotation: 18, opacity: 1, easing: 'easeOut' },
      { time: 0.68, x: 74, y: 36, scale: 0.96, rotation: -12, opacity: 1, easing: 'easeIn' },
      { time: 0.84, x: 88, y: 62, scale: 0.86, rotation: 16, opacity: 1, easing: 'easeIn' },
      { time: 1, x: 112, y: 78, scale: 0.72, rotation: 24, opacity: 0, easing: 'easeIn' },
    ],
    motionBehavior: { idleAction: 'run', actionSpeed: 1.6, actionAmplitude: 0.8, trailEffect: 'dust', squashStretch: true },
  };

  const cloud: SceneLayer = {
    id: 'story_park_cloud',
    name: 'Soft Park Cloud',
    kind: 'cloud',
    visible: true,
    zIndex: 1,
    size: 15,
    flipX: false,
    props: { primaryColor: '#FFFFFF' },
    keyframes: [
      { time: 0, x: 18, y: 18, scale: 1, rotation: 0, opacity: 0.82, easing: 'linear' },
      { time: 1, x: 48, y: 16, scale: 1, rotation: 0, opacity: 0.82, easing: 'linear' },
    ],
    motionBehavior: { idleAction: 'float', actionSpeed: 0.35, actionAmplitude: 0.25, trailEffect: 'none', squashStretch: false },
  };

  return {
    id: `scene_${Date.now()}`,
    title: 'The Boy, the Tree and the Scared Monkey',
    prompt,
    duration,
    fps: 60,
    aspectRatio,
    environment,
    camera: { zoomStart: 1, zoomEnd: 1.08, panXStart: 0, panXEnd: 0, panYStart: 0, panYEnd: 0, shake: 0 },
    layers: [cloud, tree, boy, monkey],
    updatedAt: Date.now(),
  };
}


function buildMangoPickingApproachScene(
  prompt: string,
  aspectRatio: AspectRatio,
  requestedDuration: number,
  heldItem: 'stick' | 'slingshot'
): AnimationScene {
  const duration = Math.max(6, Math.min(15, requestedDuration));
  const still = (x: number, y: number): Keyframe[] => [
    { time: 0, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
    { time: 1, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
  ];
  const layers: SceneLayer[] = [
    {
      id: 'mango_scene_cloud', name: 'Soft Daytime Cloud', kind: 'cloud',
      visible: true, zIndex: 0, size: 16, flipX: false,
      props: { primaryColor: '#FFFFFF' },
      keyframes: [
        { time: 0, x: 18, y: 18, scale: 1, rotation: 0, opacity: 0.82, easing: 'linear' },
        { time: 1, x: 52, y: 16, scale: 1, rotation: 0, opacity: 0.82, easing: 'linear' },
      ],
      motionBehavior: { idleAction: 'float', actionSpeed: 0.35, actionAmplitude: 0.25, trailEffect: 'none', squashStretch: false },
    },
    {
      id: 'mango_scene_tree', name: 'Mango Tree', kind: 'tree',
      visible: true, zIndex: 2, size: 58, flipX: false,
      props: { primaryColor: '#15803D', secondaryColor: '#78350F', style: 'round' },
      keyframes: still(69, 62),
      motionBehavior: { idleAction: 'sway', actionSpeed: 0.32, actionAmplitude: 0.22, trailEffect: 'none', squashStretch: false },
    },
  ];

  const mangoes = [
    { x: 55, y: 38, size: 8, phase: 0.2 },
    { x: 68, y: 31, size: 9, phase: 0.7 },
    { x: 80, y: 39, size: 8, phase: 1.1 },
    { x: 61, y: 49, size: 7, phase: 1.5 },
    { x: 76, y: 50, size: 7, phase: 1.9 },
  ];
  mangoes.forEach((fruit, index) => {
    layers.push({
      id: `mango_fruit_${index}`, name: `Ripe Mango ${index + 1}`,
      kind: 'food_item', visible: true, zIndex: 4, size: fruit.size, flipX: false,
      props: { primaryColor: '#FACC15', accentColor: '#16A34A', style: 'mango' },
      keyframes: [
        { time: 0, x: fruit.x, y: fruit.y, scale: 1, rotation: -8, opacity: 1, easing: 'linear' },
        { time: 0.5, x: fruit.x + 0.5, y: fruit.y + 0.4, scale: 1.02, rotation: 7, opacity: 1, easing: 'easeInOut' },
        { time: 1, x: fruit.x, y: fruit.y, scale: 1, rotation: -8, opacity: 1, easing: 'easeInOut' },
      ],
      motionBehavior: { idleAction: 'sway', actionSpeed: 0.42 + fruit.phase * 0.08, actionAmplitude: 0.18, trailEffect: 'none', squashStretch: false },
    });
  });

  layers.push({
    id: 'mango_scene_boy', name: 'Boy Approaching Mango Tree',
    kind: 'character_human', visible: true, zIndex: 7, size: 25, flipX: false,
    props: {
      style: 'boy', primaryColor: '#2563EB', secondaryColor: '#F8FAFC',
      skinColor: '#FDBA74', hairColor: '#451A03', expression: 'focused',
      heldItem,
    },
    keyframes: [
      { time: 0, x: 12, y: 76, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
      { time: 0.28, x: 22, y: 76, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
      { time: 0.62, x: 40, y: 76, scale: 1, rotation: -3, opacity: 1, easing: 'easeOut' },
      { time: 0.78, x: 43, y: 76, scale: 1, rotation: -7, opacity: 1, easing: 'easeInOut' },
      { time: 1, x: 43, y: 76, scale: 1, rotation: -7, opacity: 1, easing: 'linear' },
    ],
    motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0.4, trailEffect: 'none', squashStretch: false },
  });

  const environment: SceneEnvironment = {
    skyTop: '#38BDF8', skyBottom: '#BAE6FD',
    groundStyle: 'grass', groundColor: '#15803D', groundAccent: '#4ADE80',
    celestialType: 'sun', celestialX: 84, celestialY: 17,
    celestialColor: '#FDE047', atmosphere: 'none', atmosphereIntensity: 0.25,
  };

  return validateAndRepairScene({
    id: `scene_mango_${Date.now()}`,
    title: 'Boy Approaches a Mango Tree',
    prompt, duration, fps: 60, aspectRatio, environment,
    camera: { zoomStart: 1, zoomEnd: 1.04, panXStart: 0, panXEnd: 0, panYStart: 0, panYEnd: 0, shake: 0 },
    layers, updatedAt: Date.now(),
  });
}

export function generateSceneFromPrompt(
  prompt: string,
  aspectRatio: AspectRatio,
  duration: number,
  learningGuidance = ''
): AnimationScene {
  // Guidance is used only for visual parsing; the user's original prompt remains
  // the scene's saved prompt and title source.
  const lower = `${prompt} ${learningGuidance}`.normalize('NFC').toLowerCase();
  const mentionsMango = hasAny(lower, ['mango', 'aam', 'आम']);
  const mentionsTree = hasAny(lower, ['tree', 'ped', 'पेड़', 'पेड़', 'वृक्ष', 'आम का पेड़', 'mango tree']);
  const mentionsHandTool = hasAny(lower, ['stick', 'wooden stick', 'long stick', 'lakdi', 'lakड़ी', 'लकड़ी', 'लकड़ी', 'slingshot', 'gulel', 'गुलेल']);
  const explicitlyRequestsSlingshot = hasAny(lower, ['slingshot', 'gulel', 'गुलेल']);
  const approachesTree = hasAny(lower, ['paas aata', 'paas aata hai', 'ke paas aata', 'paas aane', 'aata hai', 'aata', 'approach', 'approaches', 'comes near', 'walks to', 'walks up', 'पास आता', 'पास आता है', 'के पास आता', 'पास आने', 'आता है', 'आता', 'नजदीक आता', 'निकट आता']);
  if (mentionsMango && mentionsTree && (mentionsHandTool || approachesTree)) {
    return buildMangoPickingApproachScene(prompt, aspectRatio, duration, explicitlyRequestsSlingshot ? 'slingshot' : 'stick');
  }
  // Support both Roman Hindi/English and native Devanagari prompts.
  const describesBoy = hasAny(lower, ['ladka', 'ladke', 'boy', 'kid', 'bacha', 'bachcha', 'लड़का', 'लड़के', 'बच्चा', 'बच्चे']);
  const describesMonkey = hasAny(lower, ['bandar', 'monkey', 'langur', 'बंदर', 'वानर']);
  const describesTree = hasAny(lower, ['ped', 'tree', 'vriksh', 'darख्त', 'branch', 'dali', 'daali', 'पेड़', 'पेड़', 'वृक्ष', 'डाल', 'डाली', 'शाखा']);
  const describesClimb = hasAny(lower, ['chadhta', 'chadhta hai', 'chadhta hua', 'chadhe', 'chadhna', 'chadhkar', 'climb', 'climbs', 'climbing', 'climbs up', 'चढ़ता', 'चढ़ता है', 'चढ़ने', 'चढ़कर', 'चढ़ता हुआ', 'चढ़ता रहता']);
  const describesFearOrEscape = hasAny(lower, ['dar kar', 'darr kar', 'darta', 'dar jata', 'dar jaata', 'ghabra', 'bhag', 'bhaag', 'bhagta', 'bhaagta', 'bhag jata', 'bhaag jata', 'runs away', 'run away', 'scared', 'afraid', 'flees', 'escape', 'डर', 'डरकर', 'डर जाता', 'डर जाता है', 'घबरा', 'घबराकर', 'भाग', 'भागता', 'भाग जाता', 'भाग जाता है', 'भागकर']);
  if (describesBoy && describesMonkey && describesTree && describesClimb && describesFearOrEscape) {
    return validateAndRepairScene(buildTreeClimbEscapeScene(prompt, aspectRatio, duration));
  }

  const hasUmbrella = hasAny(lower, ['umbrella', 'chhata', 'chata', 'chatri', 'chhatri', 'parasol']);
  const heldItemMatch = detectHeldItem(lower);
  const headAccessoryMatch = detectHeadAccessory(lower);
  const isSteppingOut = hasAny(lower, [
    'bahar aao',
    'bahar ao',
    'bahar aata',
    'bahar aati',
    'bahar aaye',
    'bahar nikal',
    'bahar niklo',
    'bahar nikla',
    'se bahar',
    'steps out',
    'step out',
    'gets out',
    'get out',
    'comes out',
    'come out',
    'walks out',
    'walk out',
    'utarta',
    'utarti',
    'utro',
    'exit',
  ]);
  const isEntering = hasAny(lower, [
    'ke andar',
    'andar jao',
    'andar ja',
    'andar jaa',
    'andar jata',
    'andar jati',
    'andar jaata',
    'andar jaati',
    'andar chal',
    'andar aata',
    'andar aati',
    'andar ghus',
    'ghusta',
    'ghusti',
    'enters',
    'enter',
    'walks into',
    'walk into',
    'goes into',
    'go into',
    'goes inside',
    'go inside',
    'into the',
    'inside the',
  ]);
  const isChasing = hasAny(lower, ['piche bhag', 'peeche bhag', 'piche daud', 'peeche daud', 'chase', 'chasing', 'following']);
  const isMeeting = hasAny(lower, ['baat kar', 'talk', 'talking', 'milte', 'milta', 'milti', 'meeting', 'chatting', 'namaste', 'hello']);
  const isInteracting = hasAny(lower, INTERACT_KEYWORDS);
  const isSitting = hasAny(lower, SITTING_KEYWORDS);
  const isSleeping = hasAny(lower, SLEEPING_KEYWORDS);
  const furnitureKinds = detectFurnitureKinds(lower);
  const detectedExpression = detectExpression(lower);
  const worldObjects = detectWorldObjects(lower);
  const isFilling = hasAny(lower, ['bhar', 'bharna', 'bhar gayi', 'bhar gaya', 'bhari', 'fill', 'filling', 'filled', 'full', 'overflow', 'chhalak', 'tapak']);
  const liquidColor = detectLiquidColor(lower);

  const environment = detectEnvironment(lower, { isEntering, isSteppingOut });
  let featuredBuilding = environment.groundStyle === 'floor' ? null : detectBuilding(lower);

  // Match all mentioned actors, tracking earliest match position so sentence order & multiple humans work cleanly
  const matchedEntries: Array<{ bp: ActorBlueprint; matchPos: number; matchedWord: string }> = [];
  const DISTINCT_MAN_KEYWORDS = new Set([
    'ladka', 'लड़का', 'लड़के', 'लड़कों', 'boy', 'boys', 'kid', 'kids', 'bacha', 'bachcha', 'बच्चा', 'बच्चे', 'child',
    'patient', 'mareez', 'mriz', 'chor', 'thief', 'dost', 'friend', 'bhai', 'beta',
  ]);
  const DISTINCT_GIRL_KEYWORDS = new Set([
    'girl', 'girls', 'ladki', 'woman', 'women', 'aurat', 'lady', 'mahila',
    'mom', 'maa', 'sister', 'behen', 'beti', 'doll', 'student',
  ]);

  for (const bp of ACTOR_BLUEPRINTS) {
    const m = findEarliestKeywordMatch(lower, bp.keywords);
    if (!m) continue;

    if (bp.name === 'Man') {
      const hasMaleRole = matchedEntries.some(
        (e) =>
          e.bp.kind === 'character_human' &&
          e.bp.name !== 'Girl' &&
          e.bp.name !== 'Royal Queen'
      );
      if (hasMaleRole && !DISTINCT_MAN_KEYWORDS.has(m.word)) {
        continue;
      }
    }

    if (bp.name === 'Girl') {
      const hasFemaleRole = matchedEntries.some((e) => e.bp.name === 'Royal Queen');
      if (hasFemaleRole && !DISTINCT_GIRL_KEYWORDS.has(m.word)) {
        continue;
      }
    }

    if (
      bp.name === 'Car' &&
      matchedEntries.some((e) => e.bp.name === 'Ambulance' || e.bp.name === 'Police Car' || e.bp.name === 'Fire Truck')
    ) {
      continue;
    }

    const displayBp: ActorBlueprint =
      bp.name === 'Man' && ['ladka', 'लड़का', 'लड़के', 'लड़कों', 'boy', 'boys'].includes(m.word)
        ? { ...bp, name: 'Boy' }
        : bp.name === 'Man' && ['patient', 'mareez', 'mriz'].includes(m.word)
          ? { ...bp, name: 'Patient' }
          : bp.name === 'Man' && ['bacha', 'bachcha', 'kid', 'kids', 'child'].includes(m.word)
            ? { ...bp, name: 'Kid', size: 18, defaultY: 72 }
            : bp;

    matchedEntries.push({ bp: displayBp, matchPos: m.index, matchedWord: m.word });
  }

  // Sort actors in the exact order they appear in the user's prompt
  matchedEntries.sort((a, b) => a.matchPos - b.matchPos);
  let matchedBlueprints = matchedEntries.map((e) => e.bp);

  const hadExplicitActor = matchedBlueprints.length > 0;
  const motion = parseMotionIntent(lower);
  const userColor = extractColor(lower);
  const quoted = extractQuotedText(prompt);

  // Universal Fallback: if no specific actor matched, either add Man (if motion/entry/furniture/item/emotion) or a custom prop badge
  let unknownTopicBadge: string | null = null;
  const hasContainerObject = worldObjects.some((o) => o.isContainer);
  if (!hadExplicitActor) {
    if (
      !quoted &&
      !heldItemMatch &&
      furnitureKinds.length === 0 &&
      worldObjects.length === 0 &&
      !detectedExpression &&
      !isSteppingOut &&
      !isEntering &&
      !featuredBuilding &&
      (!motion.idleAction || ['spin', 'float', 'pulse', 'bounce', 'shake'].includes(motion.idleAction))
    ) {
      unknownTopicBadge = extractCustomTopicBadge(prompt);
    }
    if (!unknownTopicBadge && !quoted && !hasContainerObject) {
      const manBp = ACTOR_BLUEPRINTS.find((b) => b.name === 'Man')!;
      matchedBlueprints = [manBp];
      matchedEntries.push({ bp: manBp, matchPos: 0, matchedWord: 'man' });
    }
  }

  const vehicleKinds: LayerKind[] = ['car', 'bus', 'train', 'bicycle', 'helicopter', 'ufo', 'boat', 'airplane'];
  const hasVehicle = matchedBlueprints.some((b) => vehicleKinds.includes(b.kind));
  const hasPerson = matchedBlueprints.some((b) => b.kind === 'character_human');

  // If stepping out without naming a vehicle or building, infer the logical building (e.g. Hospital for blood test tube, else House)
  if (isSteppingOut && !featuredBuilding && !hasVehicle) {
    if (heldItemMatch?.item === 'blood_tube' || heldItemMatch?.item === 'syringe' || hasAny(lower, ['blood', 'test tube', 'doctor', 'patient', 'report', 'medicine'])) {
      featuredBuilding = BUILDING_BLUEPRINTS[0]; // City Hospital
    } else {
      featuredBuilding = BUILDING_BLUEPRINTS.find((b) => b.buildingType === 'house') || BUILDING_BLUEPRINTS[0];
    }
  }

  const layers: SceneLayer[] = makeSceneryLayers(environment, Boolean(featuredBuilding), lower);
  const isSecurityGuardScene = hasAny(lower, ['security guard', 'security', 'guard', 'सिक्योरिटी गार्ड', 'सुरक्षा गार्ड', 'चौकीदार', 'दरबान']);
  if (isSecurityGuardScene) {
    layers.push({
      id: 'security_gate_' + Date.now(), name: 'Security Gate and Building Entrance', kind: 'custom_shape',
      visible: true, zIndex: 2, size: 58, flipX: false,
      props: { primaryColor: '#CBD5E1', customShapes: [
        { shape: 'rect', cx: 0, cy: 0, w: 100, h: 76, fill: '#E2E8F0', stroke: '#334155', strokeWidth: 3 },
        { shape: 'rect', cx: 0, cy: -27, w: 100, h: 20, fill: '#1E3A8A', stroke: '#0F172A', strokeWidth: 2 },
        { shape: 'rect', cx: -34, cy: 17, w: 7, h: 58, fill: '#475569' },
        { shape: 'rect', cx: 34, cy: 17, w: 7, h: 58, fill: '#475569' },
        { shape: 'rect', cx: 0, cy: 12, w: 58, h: 43, fill: '#BAE6FD', stroke: '#64748B', strokeWidth: 2 },
        { shape: 'rect', cx: -17, cy: 12, w: 3, h: 43, fill: '#64748B' },
        { shape: 'rect', cx: 17, cy: 12, w: 3, h: 43, fill: '#64748B' }
      ] },
      keyframes: [
        { time: 0, x: 72, y: 57, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        { time: 1, x: 72, y: 57, scale: 1, rotation: 0, opacity: 1, easing: 'linear' }
      ],
      motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0, trailEffect: 'none', squashStretch: false }
    });
  }

  // Dedicated pathology-lab set dressing. Indoor environments intentionally
  // skip outdoor scenery, so add visible laboratory furniture/equipment here.
  const isPathologyLabScene =
    hasAny(lower, ['lab', 'लैब', 'laboratory', 'pathology', 'पैथोलॉजी', 'प्रयोगशाला', 'जांच केंद्र', 'जाँच केंद्र']) &&
    hasAny(lower, ['sample', 'sampal', 'blood', 'test', 'process', 'processing', 'प्रोसेस', 'प्रोसेसिंग', 'रिपोर्ट', 'report', 'सैंपल', 'नमूना', 'जांच', 'जाँच']);
  if (isPathologyLabScene) {
    const addLabProp = (
      name: string,
      x: number,
      y: number,
      size: number,
      customShapes: NonNullable<SceneLayer['props']['customShapes']>,
      zIndex = 2,
      idleAction: SceneLayer['motionBehavior']['idleAction'] = 'none'
    ) => {
      layers.push({
        id: `lab_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now()}_${layers.length}`,
        name,
        kind: 'custom_shape',
        visible: true,
        zIndex,
        size,
        flipX: false,
        props: { primaryColor: '#E2E8F0', customShapes },
        keyframes: [
          { time: 0, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction, actionSpeed: 0.7, actionAmplitude: 0.2, trailEffect: 'none', squashStretch: false },
      });
    };

    // Wall cabinets and a clearly identifiable pathology-lab sign.
    addLabProp('Upper Lab Cabinets', 50, 27, 74, [
      { shape: 'rect', cx: 0, cy: 0, w: 96, h: 30, fill: '#DCEAF2', stroke: '#78909C', strokeWidth: 2 },
      { shape: 'rect', cx: -31, cy: 0, w: 30, h: 27, fill: '#F8FAFC', stroke: '#94A3B8', strokeWidth: 1.5 },
      { shape: 'rect', cx: 0, cy: 0, w: 30, h: 27, fill: '#F8FAFC', stroke: '#94A3B8', strokeWidth: 1.5 },
      { shape: 'rect', cx: 31, cy: 0, w: 30, h: 27, fill: '#F8FAFC', stroke: '#94A3B8', strokeWidth: 1.5 },
    ], 2);
    addLabProp('PATHOLOGY LAB Sign', 82, 22, 30, [
      { shape: 'rect', cx: 0, cy: 0, w: 96, h: 38, fill: '#FFFFFF', stroke: '#0F766E', strokeWidth: 3 },
      { shape: 'rect', cx: -34, cy: 0, w: 8, h: 26, fill: '#DC2626' },
      { shape: 'rect', cx: -34, cy: 0, w: 26, h: 8, fill: '#DC2626' },
    ], 3);
    // Long laboratory workbench across the rear of the room.
    addLabProp('Laboratory Workbench', 67, 76, 76, [
      { shape: 'rect', cx: 0, cy: -10, w: 100, h: 12, fill: '#F8FAFC', stroke: '#64748B', strokeWidth: 2 },
      { shape: 'rect', cx: -38, cy: 17, w: 7, h: 42, fill: '#94A3B8' },
      { shape: 'rect', cx: 38, cy: 17, w: 7, h: 42, fill: '#94A3B8' },
      { shape: 'rect', cx: 0, cy: 0, w: 86, h: 4, fill: '#CBD5E1' },
    ], 4);
    // Automated sample analyzer with a visible display and sample tray.
    addLabProp('Sample Analyzer', 67, 57, 27, [
      { shape: 'rect', cx: 0, cy: 5, w: 70, h: 66, fill: '#E2E8F0', stroke: '#475569', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: -12, w: 48, h: 23, fill: '#0F172A', stroke: '#64748B', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: -12, w: 39, h: 14, fill: '#67E8F9' },
      { shape: 'rect', cx: 0, cy: 27, w: 52, h: 12, fill: '#94A3B8' },
      { shape: 'circle', cx: -20, cy: 27, r: 4, fill: '#DC2626' },
      { shape: 'circle', cx: -7, cy: 27, r: 4, fill: '#2563EB' },
      { shape: 'circle', cx: 6, cy: 27, r: 4, fill: '#16A34A' },
    ], 6);
    // Sample rack and multiple labelled tubes.
    addLabProp('Blood Sample Tube Rack', 25, 61, 22, [
      { shape: 'rect', cx: 0, cy: 17, w: 88, h: 13, fill: '#334155', stroke: '#0F172A', strokeWidth: 2 },
      ...[-30, -15, 0, 15, 30].map((cx) => ({ shape: 'rect' as const, cx, cy: -1, w: 9, h: 38, fill: '#F8FAFC', stroke: '#64748B', strokeWidth: 1.5 })),
      ...[-30, -15, 0, 15, 30].map((cx) => ({ shape: 'rect' as const, cx, cy: -15, w: 9, h: 9, fill: '#DC2626' })),
    ], 6);
    // Microscope and computer/report station.
    addLabProp('Microscope', 43, 57, 24, [
      { shape: 'rect', cx: 0, cy: 27, w: 72, h: 10, fill: '#334155' },
      { shape: 'rect', cx: 6, cy: 5, w: 12, h: 43, fill: '#475569' },
      { shape: 'rect', cx: -7, cy: -17, w: 42, h: 10, fill: '#0F766E' },
      { shape: 'circle', cx: 7, cy: 1, r: 12, fill: '#0F766E' },
      { shape: 'rect', cx: -16, cy: 15, w: 42, h: 7, fill: '#94A3B8' },
    ], 7);
    addLabProp('Computer and Digital Report', 89, 57, 25, [
      { shape: 'rect', cx: 0, cy: -4, w: 74, h: 50, fill: '#334155', stroke: '#0F172A', strokeWidth: 2 },
      { shape: 'rect', cx: 0, cy: -5, w: 64, h: 39, fill: '#DBF4FF' },
      { shape: 'rect', cx: -15, cy: -14, w: 25, h: 3, fill: '#0F766E' },
      { shape: 'rect', cx: -15, cy: -5, w: 38, h: 3, fill: '#2563EB' },
      { shape: 'rect', cx: -15, cy: 4, w: 31, h: 3, fill: '#16A34A' },
      { shape: 'rect', cx: 0, cy: 27, w: 12, h: 12, fill: '#64748B' },
      { shape: 'rect', cx: 0, cy: 35, w: 48, h: 5, fill: '#475569' },
    ], 7);
  }

  // Place featured outdoor building if present
  if (featuredBuilding) {
    const buildingX = isSteppingOut && !hasVehicle ? 24 : 76;
    layers.push({
      id: `story_building_${Date.now()}`,
      name: featuredBuilding.name,
      kind: 'building',
      visible: true,
      zIndex: 3,
      size: 34,
      flipX: false,
      props: {
        buildingType: featuredBuilding.buildingType,
        signText: featuredBuilding.signText,
        primaryColor: featuredBuilding.primaryColor,
        accentColor: featuredBuilding.accentColor,
      },
      keyframes: [
        { time: 0, x: buildingX, y: 58, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        { time: 1, x: buildingX, y: 58, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      ],
      motionBehavior: {
        idleAction: 'none',
        actionSpeed: 1,
        actionAmplitude: 0.5,
        trailEffect: 'none',
        squashStretch: false,
      },
    });
  }

  const primaryContainer = worldObjects.find((o) => o.isContainer);
  const ambientWorldObjects = worldObjects.filter((o) => !o.isContainer);
  const wantsTearArc = detectedExpression === 'crying' && Boolean(primaryContainer);

  const extraHumanProps = {
    ...(hasUmbrella ? { accessory: 'umbrella' } : wantsTearArc ? { accessory: 'tears_arc' } : {}),
    ...(heldItemMatch ? { heldItem: heldItemMatch.item, ...(heldItemMatch.label ? { heldItemLabel: heldItemMatch.label } : {}) } : {}),
    ...(headAccessoryMatch ? { headAccessory: headAccessoryMatch } : {}),
    ...(detectedExpression ? { expression: detectedExpression } : {}),
  };

  // Determine which human actor is seated/sleeping vs which is the active helper/collector
  const humanIndices = matchedEntries
    .map((e, i) => (e.bp.kind === 'character_human' ? i : -1))
    .filter((i) => i >= 0);

  let seatedActorIdx = -1;
  if (isSitting || isSleeping) {
    const poseKeywords = isSleeping ? SLEEPING_KEYWORDS : SITTING_KEYWORDS;
    let bestScore = -1;
    humanIndices.forEach((idx) => {
      const pos = matchedEntries[idx].matchPos;
      const beforeWin = lower.slice(Math.max(0, pos - 28), pos);
      const afterWin = lower.slice(pos, Math.min(lower.length, pos + 26));
      let score = 0;
      if (hasAny(beforeWin, poseKeywords)) score += 3;
      if (hasAny(afterWin, poseKeywords)) score += 2;
      if (hasAny(beforeWin, ['chair', 'kursi', 'bed', 'bistar', 'sofa', 'bench'])) score += 2;
      if (idx === humanIndices[humanIndices.length - 1]) score += 0.5;
      if (score > bestScore) {
        bestScore = score;
        seatedActorIdx = idx;
      }
    });
    if (seatedActorIdx === -1 && humanIndices.length > 0) {
      seatedActorIdx = humanIndices[humanIndices.length - 1];
    }
  } else if (furnitureKinds.some((f) => ['chair', 'bed', 'sofa', 'bench'].includes(f)) && humanIndices.length > 0) {
    seatedActorIdx = humanIndices[humanIndices.length - 1];
  }

  const activeActorIdx =
    humanIndices.find((idx) => idx !== seatedActorIdx) ??
    (humanIndices.length > 0 ? humanIndices[0] : 0);

  // Choreography 1: Entering a building (e.g. "ek aadmi chalte hue hospital ke andar jata hai")
  if (isEntering && featuredBuilding) {
    matchedBlueprints.slice(0, 3).forEach((bp, idx) => {
      const startX = 14 + idx * 8;
      const doorX = 76;
      const actorY = bp.defaultY;
      layers.push({
        id: `enter_actor_${bp.kind}_${idx}_${Date.now()}`,
        name: bp.name,
        kind: bp.kind,
        visible: true,
        zIndex: 5 + idx,
        size: bp.size,
        flipX: false,
        props: {
          ...bp.props,
          ...(bp.kind === 'character_human' && idx === activeActorIdx ? extraHumanProps : {}),
          ...(idx === 0 && userColor ? { primaryColor: userColor } : {}),
        },
        keyframes: [
          { time: 0, x: startX, y: actorY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 0.72, x: doorX - 2, y: actorY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          { time: 0.88, x: doorX, y: actorY - 2, scale: 0.62, rotation: 0, opacity: 0.75, easing: 'easeIn' },
          { time: 1, x: doorX, y: actorY - 3, scale: 0.35, rotation: 0, opacity: 0, easing: 'easeIn' },
        ],
        motionBehavior: {
          idleAction: motion.idleAction && motion.idleAction !== 'none' ? motion.idleAction : bp.defaultAction,
          actionSpeed: motion.actionSpeed ?? 1.2,
          actionAmplitude: 1,
          trailEffect: motion.trailEffect ?? 'none',
          squashStretch: bp.kind === 'character_human' || bp.kind === 'animal',
        },
      });
    });
  }
  // Choreography 2: Stepping out of a vehicle (e.g. wealthy man exiting car in rain with umbrella)
  else if (isSteppingOut && hasVehicle && hasPerson) {
    const vehicleBp = matchedBlueprints.find((b) => vehicleKinds.includes(b.kind))!;
    const personBp = matchedBlueprints.find((b) => b.kind === 'character_human')!;

    layers.push({
      id: `story_vehicle_${Date.now()}`,
      name: vehicleBp.name,
      kind: vehicleBp.kind,
      visible: true,
      zIndex: 4,
      size: vehicleBp.size + 2,
      flipX: false,
      props: {
        ...vehicleBp.props,
        primaryColor: vehicleBp.kind === 'car' && vehicleBp.props.style !== 'ambulance' ? '#0F172A' : vehicleBp.props.primaryColor,
        secondaryColor: '#334155',
      },
      keyframes: [
        { time: 0, x: 8, y: vehicleBp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
        { time: 0.28, x: 30, y: vehicleBp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        { time: 1, x: 30, y: vehicleBp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      ],
      motionBehavior: {
        idleAction: 'none',
        actionSpeed: 1,
        actionAmplitude: 0.5,
        trailEffect: 'none',
        squashStretch: false,
      },
    });

    layers.push({
      id: `story_person_${Date.now() + 1}`,
      name: personBp.name,
      kind: 'character_human',
      visible: true,
      zIndex: 6,
      size: personBp.size,
      flipX: false,
      props: {
        ...personBp.props,
        ...extraHumanProps,
        ...(userColor ? { primaryColor: userColor } : {}),
      },
      keyframes: [
        { time: 0, x: 30, y: 74, scale: 0.4, rotation: 0, opacity: 0, easing: 'linear' },
        { time: 0.25, x: 30, y: 74, scale: 0.45, rotation: 0, opacity: 0, easing: 'easeOut' },
        { time: 0.38, x: 36, y: 70, scale: 1, rotation: 0, opacity: 1, easing: 'spring' },
        { time: 1, x: 86, y: 70, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
      ],
      motionBehavior: {
        idleAction: motion.idleAction || 'walk',
        actionSpeed: motion.actionSpeed ?? 1.15,
        actionAmplitude: 1,
        trailEffect: motion.trailEffect ?? 'none',
        squashStretch: true,
      },
    });
  }
  // Choreography 3: Stepping out of a building (e.g. "chalte hue bahar aao haath me blood test tube lekar")
  else if (isSteppingOut && featuredBuilding) {
    const personBp = matchedBlueprints[0];
    layers.push({
      id: `exit_bldg_actor_${Date.now() + 1}`,
      name: personBp.name,
      kind: personBp.kind,
      visible: true,
      zIndex: 6,
      size: personBp.size,
      flipX: false,
      props: {
        ...personBp.props,
        ...(personBp.kind === 'character_human' ? extraHumanProps : {}),
        ...(userColor ? { primaryColor: userColor } : {}),
      },
      keyframes: [
        { time: 0, x: 24, y: personBp.defaultY - 2, scale: 0.35, rotation: 0, opacity: 0, easing: 'linear' },
        { time: 0.16, x: 24, y: personBp.defaultY - 1, scale: 0.55, rotation: 0, opacity: 0.6, easing: 'easeOut' },
        { time: 0.32, x: 30, y: personBp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'spring' },
        { time: 1, x: 86, y: personBp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
      ],
      motionBehavior: {
        idleAction: motion.idleAction || personBp.defaultAction,
        actionSpeed: motion.actionSpeed ?? 1.15,
        actionAmplitude: 1,
        trailEffect: motion.trailEffect ?? 'none',
        squashStretch: true,
      },
    });
  }
  // Choreography 4: Chasing scene
  else if (isChasing && matchedBlueprints.length >= 2) {
    const targetBp = matchedBlueprints[0];
    const chaserBp = matchedBlueprints[1];
    [
      { bp: targetBp, x0: 34, x1: 92, z: 5 },
      { bp: chaserBp, x0: 10, x1: 70, z: 6 },
    ].forEach((entry, idx) => {
      layers.push({
        id: `chase_${idx}_${Date.now()}`,
        name: entry.bp.name,
        kind: entry.bp.kind,
        visible: true,
        zIndex: entry.z,
        size: entry.bp.size,
        flipX: false,
        props: entry.bp.props,
        keyframes: [
          { time: 0, x: entry.x0, y: entry.bp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          { time: 1, x: entry.x1, y: entry.bp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        ],
        motionBehavior: {
          idleAction: entry.bp.kind === 'character_human' || entry.bp.kind === 'animal' ? 'run' : entry.bp.defaultAction,
          actionSpeed: 1.45,
          actionAmplitude: 1,
          trailEffect: 'dust',
          squashStretch: true,
        },
      });
    });
  }
  // Choreography 4.5: Indoor / Furniture / Seated / Lying Interaction
  // e.g. "ek ladka chair par baithi ladki ka blood sample collect kar raha hai"
  else if ((furnitureKinds.length > 0 || isSitting || isSleeping) && matchedBlueprints.length >= 1) {
    const primarySeat: FurnitureKind | null = furnitureKinds.includes('bed')
      ? 'bed'
      : furnitureKinds.includes('sofa')
        ? 'sofa'
        : furnitureKinds.includes('chair')
          ? 'chair'
          : furnitureKinds.includes('bench')
            ? 'bench'
            : isSleeping
              ? 'bed'
              : isSitting
                ? 'chair'
                : null;

    const hasSecondActor = matchedBlueprints.length >= 2;
    const hasTV = furnitureKinds.includes('tv_screen');
    const hasTable = furnitureKinds.includes('table');
    const hasLamp = furnitureKinds.includes('lamp');

    if (primarySeat) {
      const soloWatchTV = !hasSecondActor && hasTV;
      const seatX = soloWatchTV ? 32 : hasSecondActor ? 64 : 50;
      const seatFlip = primarySeat === 'bed' ? false : soloWatchTV ? false : hasSecondActor;
      const seatY = primarySeat === 'bed' ? 70 : 71;
      layers.push(makeFurnitureLayer(primarySeat, seatX, seatY, { flipX: seatFlip, zIndex: 4 }));

      if (hasTV) {
        layers.push(
          makeFurnitureLayer('tv_screen', soloWatchTV ? 76 : 20, soloWatchTV ? 58 : 42, {
            zIndex: 2,
            size: soloWatchTV ? 22 : 18,
            style: hasAny(lower, ['blackboard', 'whiteboard', 'classroom']) ? 'board' : undefined,
          })
        );
      }

      const isMedicalLab =
        heldItemMatch?.item === 'blood_tube' ||
        heldItemMatch?.item === 'syringe' ||
        hasAny(lower, ['blood', 'sample', 'clinic', 'lab', 'doctor']);

      if (hasTable || (isMedicalLab && hasSecondActor)) {
        layers.push(
          makeFurnitureLayer('table', hasSecondActor ? 16 : 74, 72, {
            zIndex: 3,
            size: 18,
            style: isMedicalLab ? 'lab' : undefined,
          })
        );
      }

      if (hasLamp) {
        layers.push(makeFurnitureLayer('lamp', 85, 65, { zIndex: 3, size: 22 }));
      }

      // Seated / sleeping actor placed directly on furniture
      const sIdx = seatedActorIdx >= 0 ? seatedActorIdx : matchedBlueprints.length - 1;
      const seatedBp = matchedBlueprints[sIdx];
      const pose: 'sitting' | 'sleeping' =
        primarySeat === 'bed' || isSleeping ? 'sleeping' : 'sitting';
      const seatedY =
        pose === 'sleeping'
          ? 67
          : primarySeat === 'sofa'
            ? 67
            : primarySeat === 'bench'
              ? 68
              : 69;

      layers.push({
        id: `seated_actor_${seatedBp.kind}_${Date.now()}`,
        name: seatedBp.name,
        kind: seatedBp.kind,
        visible: true,
        zIndex: 5,
        size: seatedBp.size,
        flipX: pose === 'sleeping' ? false : seatFlip,
        props: {
          ...seatedBp.props,
          ...(seatedBp.kind === 'character_human' ? { pose } : {}),
          ...(headAccessoryMatch && !hasSecondActor ? { headAccessory: headAccessoryMatch } : {}),
          ...(heldItemMatch && !hasSecondActor
            ? { heldItem: heldItemMatch.item, ...(heldItemMatch.label ? { heldItemLabel: heldItemMatch.label } : {}) }
            : {}),
        },
        keyframes: [
          { time: 0, x: seatX, y: seatedY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x: seatX, y: seatedY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: {
          idleAction: !hasSecondActor && heldItemMatch ? 'wave' : 'none',
          actionSpeed: 0.9,
          actionAmplitude: 0.7,
          trailEffect: 'none',
          squashStretch: false,
        },
      });

      // Standing / approaching / collecting actor(s)
      matchedBlueprints
        .filter((_, i) => i !== sIdx)
        .slice(0, 2)
        .forEach((bp, idx) => {
          const startX = 24 - idx * 8;
          const targetX = pose === 'sleeping' ? 44 - idx * 10 : 45 - idx * 10;
          layers.push({
            id: `helper_actor_${bp.kind}_${idx}_${Date.now()}`,
            name: bp.name,
            kind: bp.kind,
            visible: true,
            zIndex: 6 + idx,
            size: bp.size,
            flipX: false,
            props: {
              ...bp.props,
              ...(bp.kind === 'character_human' ? extraHumanProps : {}),
              ...(idx === 0 && userColor ? { primaryColor: userColor } : {}),
            },
            keyframes: [
              { time: 0, x: startX, y: bp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
              { time: 0.35, x: targetX, y: bp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
              { time: 1, x: targetX, y: bp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
            ],
            motionBehavior: {
              idleAction: heldItemMatch || isInteracting ? 'wave' : 'walk',
              actionSpeed: motion.actionSpeed ?? 1.05,
              actionAmplitude: 0.9,
              trailEffect: motion.trailEffect ?? 'none',
              squashStretch: false,
            },
          });
        });
    } else {
      // Non-seat furniture (e.g. only table / TV / lamp mentioned)
      furnitureKinds.forEach((fk, idx) => {
        const fx = fk === 'tv_screen' ? 76 : 68 - idx * 24;
        const fy = fk === 'tv_screen' ? 54 : 72;
        layers.push(makeFurnitureLayer(fk, fx, fy, { zIndex: 3 + idx }));
      });
      matchedBlueprints.slice(0, 3).forEach((bp, idx) => {
        const x0 = 20 + idx * 14;
        layers.push({
          id: `room_actor_${bp.kind}_${idx}_${Date.now()}`,
          name: bp.name,
          kind: bp.kind,
          visible: true,
          zIndex: 6 + idx,
          size: bp.size,
          flipX: false,
          props: {
            ...bp.props,
            ...(bp.kind === 'character_human' && idx === 0 ? extraHumanProps : {}),
            ...(idx === 0 && userColor ? { primaryColor: userColor } : {}),
          },
          keyframes: [
            { time: 0, x: x0, y: bp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
            { time: 1, x: Math.min(54, x0 + 18), y: bp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          ],
          motionBehavior: {
            idleAction: motion.idleAction || (heldItemMatch ? 'wave' : bp.defaultAction),
            actionSpeed: motion.actionSpeed ?? 1.0,
            actionAmplitude: 0.9,
            trailEffect: motion.trailEffect ?? 'none',
            squashStretch: false,
          },
        });
      });
    }
  }
  // Choreography 5: Meeting / Talking / Two-Actor Interaction without furniture
  else if ((isMeeting || isInteracting) && matchedBlueprints.length >= 2) {
    const a = matchedBlueprints[0];
    const b = matchedBlueprints[1];
    [
      { bp: a, x0: 18, x1: 42, flip: false, z: 5, isMain: true },
      { bp: b, x0: 82, x1: 58, flip: true, z: 6, isMain: false },
    ].forEach((entry, idx) => {
      layers.push({
        id: `meet_${idx}_${Date.now()}`,
        name: entry.bp.name,
        kind: entry.bp.kind,
        visible: true,
        zIndex: entry.z,
        size: entry.bp.size,
        flipX: entry.flip,
        props: {
          ...entry.bp.props,
          ...(entry.bp.kind === 'character_human' && entry.isMain ? extraHumanProps : {}),
          ...(idx === 0 && userColor ? { primaryColor: userColor } : {}),
        },
        keyframes: [
          { time: 0, x: entry.x0, y: entry.bp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
          { time: 0.45, x: entry.x1, y: entry.bp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
          { time: 1, x: entry.x1, y: entry.bp.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: {
          idleAction: entry.bp.kind === 'character_human' ? 'wave' : entry.bp.defaultAction,
          actionSpeed: 1.0,
          actionAmplitude: 0.9,
          trailEffect: 'none',
          squashStretch: false,
        },
      });
    });
  }
  // Universal custom noun badge fallback when prompt describes an abstract/unlisted object
  else if (unknownTopicBadge) {
    const keyframes = buildKeyframesForMotion(25, 52, motion, Boolean(motion.direction));
    layers.push({
      id: `topic_badge_${Date.now()}`,
      name: unknownTopicBadge,
      kind: 'prop_badge',
      visible: true,
      zIndex: 6,
      size: 24,
      flipX: false,
      props: {
        primaryColor: userColor || '#FF5A36',
        text: unknownTopicBadge,
      },
      keyframes,
      motionBehavior: {
        idleAction: motion.idleAction || 'float',
        actionSpeed: motion.actionSpeed ?? 1.1,
        actionAmplitude: 1,
        trailEffect: motion.trailEffect ?? 'sparkles',
        squashStretch: false,
      },
    });
  }
  // Default multi-actor / stationary-emotion / container-filling composition
  else {
    const isStationaryScene =
      !motion.direction &&
      (!motion.idleAction || ['none', 'bounce', 'wave', 'shake', 'pulse', 'spin', 'float'].includes(motion.idleAction)) &&
      (Boolean(detectedExpression) ||
        Boolean(primaryContainer) ||
        ambientWorldObjects.length > 0 ||
        Boolean(heldItemMatch) ||
        hasAny(lower, STATIONARY_ACTIVITY_KEYWORDS));

    // Place primary container (e.g. Bucket / Balti filling with tears or rain)
    if (primaryContainer) {
      const containerX = matchedBlueprints.length > 0 ? 53 : 50;
      layers.push({
        id: `world_${primaryContainer.kind}_${Date.now()}`,
        name: primaryContainer.name,
        kind: primaryContainer.kind,
        visible: true,
        zIndex: 6,
        size: primaryContainer.size,
        flipX: false,
        props: {
          primaryColor: userColor || primaryContainer.primaryColor,
          ...(primaryContainer.accentColor ? { accentColor: primaryContainer.accentColor } : {}),
          ...(primaryContainer.style ? { style: primaryContainer.style } : {}),
          liquidColor,
          animatedFill: isFilling || detectedExpression === 'crying' || environment.atmosphere === 'rain',
          fillLevel: 0.78,
        },
        keyframes: [
          { time: 0, x: containerX, y: primaryContainer.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x: containerX, y: primaryContainer.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: {
          idleAction: isFilling ? 'pulse' : 'none',
          actionSpeed: 0.8,
          actionAmplitude: 0.25,
          trailEffect: 'none',
          squashStretch: false,
        },
      });
    }

    matchedBlueprints.slice(0, 4).forEach((bp, idx) => {
      const startX = primaryContainer
        ? 38 - idx * 12
        : isStationaryScene
          ? matchedBlueprints.length === 1
            ? 50
            : 36 + idx * 24
          : featuredBuilding
            ? 14 + idx * 10
            : 16 + idx * 14;
      const isRocket = bp.kind === 'rocket';
      const effectiveIntent: MotionIntent =
        isRocket && !motion.direction
          ? {
              ...motion,
              direction: 'diagonal',
              idleAction: motion.idleAction || 'shake',
              trailEffect: motion.trailEffect || 'fire',
            }
          : motion;

      const shouldTravel = !isStationaryScene;
      let keyframes = buildKeyframesForMotion(startX, bp.defaultY, effectiveIntent, shouldTravel);
      if (featuredBuilding && shouldTravel && !effectiveIntent.direction && keyframes.length >= 2) {
        keyframes = [
          { ...keyframes[0], x: startX },
          { ...keyframes[keyframes.length - 1], x: 56 + idx * 4 },
        ];
      }

      let chosenIdle: IdleActionType = effectiveIntent.idleAction || bp.defaultAction;
      let chosenAmplitude = 1;
      let chosenSpeed = effectiveIntent.actionSpeed ?? 1.2;

      if (isStationaryScene && !effectiveIntent.idleAction) {
        if (detectedExpression === 'crying' || detectedExpression === 'scared') {
          chosenIdle = 'shake';
          chosenAmplitude = 0.35;
          chosenSpeed = 1.5;
        } else if (detectedExpression === 'laughing' || detectedExpression === 'excited' || ambientWorldObjects.some((o) => o.kind === 'music_note')) {
          chosenIdle = 'bounce';
          chosenAmplitude = 0.65;
          chosenSpeed = 1.1;
        } else if (heldItemMatch || hasAny(lower, ['kha', 'eat', 'pi ', 'drink', 'padh', 'read'])) {
          chosenIdle = 'wave';
          chosenAmplitude = 0.75;
        } else if (detectedExpression === 'sad' || detectedExpression === 'sleepy') {
          chosenIdle = 'none';
        } else if (detectedExpression === 'angry') {
          chosenIdle = 'shake';
          chosenAmplitude = 0.5;
          chosenSpeed = 1.8;
        } else {
          chosenIdle = 'none';
        }
      }

      layers.push({
        id: `actor_${bp.kind}_${idx}_${Date.now()}`,
        name: bp.name,
        kind: bp.kind,
        visible: true,
        zIndex: 5 + idx,
        size: bp.size,
        flipX: effectiveIntent.flipX ?? false,
        props: {
          ...bp.props,
          ...(bp.kind === 'character_human' && idx === activeActorIdx ? extraHumanProps : {}),
          ...(bp.kind === 'character_human' && detectedExpression ? { expression: detectedExpression } : {}),
          ...(idx === 0 && userColor && !primaryContainer ? { primaryColor: userColor } : {}),
        },
        keyframes,
        motionBehavior: {
          idleAction: chosenIdle,
          actionSpeed: chosenSpeed,
          actionAmplitude: chosenAmplitude,
          trailEffect: effectiveIntent.trailEffect ?? (bp.kind === 'rocket' ? 'fire' : 'none'),
          squashStretch: shouldTravel && (bp.kind === 'character_human' || bp.kind === 'animal' || bp.kind === 'ball'),
        },
      });
    });

    // Place ambient world objects (clock, fan, birthday cake, music notes, lightning)
    ambientWorldObjects.forEach((obj, idx) => {
      const objX =
        obj.kind === 'clock'
          ? 82
          : obj.kind === 'fan'
            ? 50
            : obj.kind === 'music_note'
              ? 64 + idx * 8
              : obj.kind === 'weather_bolt'
                ? 25 + idx * 45
                : matchedBlueprints.length > 0
                  ? 64
                  : 50;
      layers.push({
        id: `ambient_${obj.kind}_${idx}_${Date.now()}`,
        name: obj.name,
        kind: obj.kind,
        visible: true,
        zIndex: obj.kind === 'music_note' || obj.kind === 'weather_bolt' ? 9 : 4,
        size: obj.size,
        flipX: false,
        props: {
          primaryColor: obj.primaryColor,
          ...(obj.accentColor ? { accentColor: obj.accentColor } : {}),
          ...(obj.style ? { style: obj.style } : {}),
        },
        keyframes: [
          { time: 0, x: objX, y: obj.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
          { time: 1, x: objX, y: obj.kind === 'music_note' ? obj.defaultY - 12 : obj.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: {
          idleAction: obj.kind === 'music_note' ? 'float' : obj.kind === 'weather_bolt' ? 'pulse' : 'none',
          actionSpeed: 1.1,
          actionAmplitude: 0.7,
          trailEffect: 'none',
          squashStretch: false,
        },
      });
    });
  }

  if (quoted) {
    layers.push({
      id: `bubble_${Date.now()}`,
      name: 'Speech Bubble',
      kind: 'speech_bubble',
      visible: true,
      zIndex: 10,
      size: 16,
      flipX: false,
      props: { primaryColor: '#FFFFFF', secondaryColor: '#0F172A', text: quoted },
      keyframes: [
        { time: 0, x: 50, y: 26, scale: 0.85, rotation: 0, opacity: 1, easing: 'spring' },
        { time: 1, x: 50, y: 24, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
      ],
      motionBehavior: { idleAction: 'float', actionSpeed: 0.8, actionAmplitude: 0.6, trailEffect: 'none', squashStretch: false },
    });
  }

  // Safety net: medical home-collection scenes must visibly contain the
  // patient's chair and a clean preparation table, even when an earlier
  // choreography branch (arrival/entry/interaction) takes precedence.
  const isMedicalSampleVisit =
    hasAny(lower, ['sample', 'sampal', 'blood', 'नमूना', 'सैंपल', 'सैम्पल', 'खून', 'रक्त']) &&
    hasAny(lower, ['doctor', 'nurse', 'patient', 'medical', 'healthcare', 'collector', 'phlebotom', 'uniform', 'किट', 'यूनिफॉर्म', 'वर्दी']);
  if (isMedicalSampleVisit) {
    if (!layers.some((layer) => layer.kind === 'chair')) {
      layers.push(makeFurnitureLayer('chair', 64, 71, { zIndex: 4, size: 22 }));
    }
    if (!layers.some((layer) => layer.kind === 'table')) {
      layers.push(makeFurnitureLayer('table', 16, 72, { zIndex: 3, size: 18, style: 'lab' }));
    }
  }

  // Salary statements should become a visible on-screen salary card.
  const salaryMatch = prompt.match(/₹?\s*([0-9][0-9,]*)\s*(?:रुपये|रुपए|रु\.?|rs\.?)?/i);
  const mentionsSalary = hasAny(lower, ['salary', 'सैलरी', 'वेतन', 'मासिक', 'monthly pay', 'per month', 'प्रतिमाह', 'महीने की', 'रुपये की']);
  if (mentionsSalary && salaryMatch) {
    const salaryAmount = salaryMatch[1].replace(/,/g, '');
    layers.push({
      id: `security_salary_${Date.now()}`,
      name: 'Monthly Salary ₹' + Number(salaryAmount).toLocaleString('en-IN'),
      kind: 'prop_badge',
      visible: true,
      zIndex: 35,
      size: 13,
      flipX: false,
      props: {
        primaryColor: '#0F766E',
        secondaryColor: '#FFFFFF',
        text: 'MONTHLY SALARY  ₹' + Number(salaryAmount).toLocaleString('en-IN'),
      },
      keyframes: [
        { time: 0, x: 50, y: 18, scale: 0.75, rotation: 0, opacity: 0, easing: 'linear' },
        { time: 0.18, x: 50, y: 18, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
        { time: 1, x: 50, y: 18, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      ],
      motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0, trailEffect: 'none', squashStretch: false },
    });
  }

  const generatedScene = validateAndRepairScene({
    id: `scene_${Date.now()}`,
    title: buildTitleFromPrompt(prompt),
    prompt,
    duration,
    fps: 60,
    aspectRatio,
    environment,
    camera: {
      zoomStart: 1,
      zoomEnd: hasAny(lower, ['zoom in', 'paas']) ? 1.25 : 1.05,
      panXStart: 0,
      panXEnd: 0,
      panYStart: 0,
      panYEnd: 0,
      shake: hasAny(lower, ['shake', 'earthquake']) ? 0.35 : 0,
    },
    layers,
    updatedAt: Date.now(),
  });

  // Two timed expression layers create a visible worried-to-relieved patient transition.
  const patientStory = hasAny(lower, ['मरीज़', 'मरीज', 'मरीज़', 'patient', 'mareez', 'mriz']) &&
    hasAny(lower, ['चिंतित', 'चिन्तित', 'worried', 'anxious', 'चिंता', 'परेशान']) &&
    hasAny(lower, ['रिपोर्ट', 'report', 'समय पर', 'time par', 'on time']) &&
    hasAny(lower, ['राहत', 'relief', 'सुकून', 'relieved']);
  if (patientStory) {
    const patientIndex = generatedScene.layers.findIndex((layer) =>
      layer.kind === 'character_human' &&
      (layer.name.toLowerCase().includes('patient') || hasAny(lower, ['मरीज़', 'मरीज', 'मरीज़', 'mareez', 'mriz']))
    );
    if (patientIndex >= 0) {
      const patient = generatedScene.layers[patientIndex];
      const worried = {
        ...patient,
        id: `${patient.id}_worried`,
        name: 'Patient - Worried',
        props: { ...patient.props, expression: 'sad' as const },
        keyframes: [
          { ...patient.keyframes[0], time: 0, opacity: 1 },
          { ...patient.keyframes[patient.keyframes.length - 1], time: 0.52, opacity: 1 },
          { ...patient.keyframes[patient.keyframes.length - 1], time: 0.62, opacity: 0 },
        ],
      };
      const relieved = {
        ...patient,
        id: `${patient.id}_relieved`,
        name: 'Patient - Relieved',
        zIndex: patient.zIndex + 1,
        props: { ...patient.props, expression: 'happy' as const },
        keyframes: [
          { ...patient.keyframes[0], time: 0, opacity: 0 },
          { ...patient.keyframes[patient.keyframes.length - 1], time: 0.52, opacity: 0 },
          { ...patient.keyframes[patient.keyframes.length - 1], time: 0.64, opacity: 1 },
          { ...patient.keyframes[patient.keyframes.length - 1], time: 1, opacity: 1 },
        ],
      };
      generatedScene.layers.splice(patientIndex, 1, worried, relieved);
    }
    const reportExists = generatedScene.layers.some((layer) => layer.name.toLowerCase().includes('medical report'));
    if (!reportExists) {
      generatedScene.layers.push({
        id: `medical_report_${Date.now()}`,
        name: 'Medical Report',
        kind: 'prop_badge',
        visible: true,
        zIndex: 30,
        size: 12,
        flipX: false,
        props: { primaryColor: '#F8FAFC', secondaryColor: '#2563EB', text: 'REPORT' },
        keyframes: [
          { time: 0, x: 72, y: 65, scale: 0.8, rotation: -5, opacity: 0, easing: 'linear' },
          { time: 0.55, x: 72, y: 65, scale: 0.8, rotation: -5, opacity: 0, easing: 'easeInOut' },
          { time: 0.7, x: 72, y: 65, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
          { time: 1, x: 72, y: 65, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0, trailEffect: 'none', squashStretch: false },
      });
    }
  }
  // Result-delivery ending: the patient receives a phone/report and visibly
  // changes to a relieved smile. Keep the slogan as two title lines so it fits
  // the canvas instead of being clipped as one long text string.
  const receivesMedicalResult =
    hasAny(lower, ['व्यक्ति', 'आदमी', 'इंसान', 'person', 'patient', 'मरीज़', 'मरीज']) &&
    hasAny(lower, ['रिपोर्ट', 'report', 'मोबाइल', 'mobile', 'phone']) &&
    hasAny(lower, ['मिलती', 'मिलता', 'मिले', 'प्राप्त', 'receive', 'received', 'gets', 'delivered']) &&
    hasAny(lower, ['सुकून', 'राहत', 'मुस्कान', 'मुस्कुर', 'smile', 'happy', 'relief', 'relieved']);
  if (receivesMedicalResult) {
    const personIndex = generatedScene.layers.findIndex((layer) => layer.kind === 'character_human');
    if (personIndex >= 0) {
      const person = generatedScene.layers[personIndex];
      const firstFrame = person.keyframes[0];
      const lastFrame = person.keyframes[person.keyframes.length - 1];
      generatedScene.layers[personIndex] = {
        ...person,
        name: 'Person - Waiting',
        keyframes: [
          { ...firstFrame, time: 0, opacity: 1 },
          { ...lastFrame, time: 0.5, opacity: 1 },
          { ...lastFrame, time: 0.62, opacity: 0 },
        ],
      };
      generatedScene.layers.push({
        ...person,
        id: `${person.id}_happy_result`,
        name: 'Person - Happy with Result',
        zIndex: person.zIndex + 2,
        props: { ...person.props, expression: 'happy', heldItem: 'phone' },
        keyframes: [
          { ...firstFrame, time: 0, opacity: 0 },
          { ...lastFrame, time: 0.52, opacity: 0 },
          { ...lastFrame, time: 0.66, opacity: 1 },
          { ...lastFrame, time: 1, opacity: 1 },
        ],
      });
    }
    generatedScene.layers.push({
      id: `delivered_medical_report_${Date.now()}`,
      name: 'Delivered Medical Report',
      kind: 'prop_badge',
      visible: true,
      zIndex: 32,
      size: 12,
      flipX: false,
      props: { primaryColor: '#2563EB', secondaryColor: '#FFFFFF', text: 'REPORT READY' },
      keyframes: [
        { time: 0, x: 76, y: 62, scale: 0.65, rotation: -5, opacity: 0, easing: 'linear' },
        { time: 0.5, x: 76, y: 62, scale: 0.65, rotation: -5, opacity: 0, easing: 'linear' },
        { time: 0.68, x: 76, y: 62, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
        { time: 1, x: 76, y: 62, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      ],
      motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0, trailEffect: 'none', squashStretch: false },
    });
    const sloganLines = ['Home Sample Collection •', 'Fast & Accurate Reports'];
    sloganLines.forEach((text, index) => {
      generatedScene.layers.push({
        id: `home_sample_slogan_${index}_${Date.now()}`,
        name: `Home Sample Slogan ${index + 1}`,
        kind: 'title_text',
        visible: true,
        zIndex: 45 + index,
        size: 3.5,
        flipX: false,
        props: { primaryColor: '#FFFFFF', secondaryColor: '#0F172A', text },
        keyframes: [
          { time: 0, x: 50, y: 12 + index * 7, scale: 0.9, rotation: 0, opacity: 0, easing: 'linear' },
          { time: 0.68, x: 50, y: 12 + index * 7, scale: 0.9, rotation: 0, opacity: 0, easing: 'linear' },
          { time: 0.82, x: 50, y: 12 + index * 7, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
          { time: 1, x: 50, y: 12 + index * 7, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0, trailEffect: 'none', squashStretch: false },
      });
    });
  }

  return validateAndRepairScene(generatedScene);
}
function findBestTargetLayerIds(scene: AnimationScene, lower: string, selectedLayerId: string | null): string[] {
  if (selectedLayerId && scene.layers.some((l) => l.id === selectedLayerId)) {
    return [selectedLayerId];
  }

  const matchedIds: string[] = [];
  for (const layer of scene.layers) {
    const nameWords = layer.name.toLowerCase().split(/\s+/);
    const species = layer.props.species?.toLowerCase();
    const kindWord = layer.kind.replace('_', ' ');
    const hitByName = nameWords.some((w) => w.length > 2 && hasAny(lower, [w]));
    const hitBySpecies = species && hasAny(lower, [species]);
    const hitByKind = hasAny(lower, [kindWord]);

    const hitHinglish =
      (layer.kind === 'animal' && layer.props.species === 'cat' && hasAny(lower, ['billi', 'cat', 'kitty'])) ||
      (layer.kind === 'animal' && layer.props.species === 'dog' && hasAny(lower, ['kutta', 'dog'])) ||
      (layer.kind === 'animal' && layer.props.species === 'bird' && hasAny(lower, ['chidiya', 'panchi', 'bird'])) ||
      (layer.kind === 'animal' && layer.props.species === 'elephant' && hasAny(lower, ['hathi', 'haathi', 'elephant'])) ||
      (layer.kind === 'animal' && layer.props.species === 'lion' && hasAny(lower, ['sher', 'lion', 'tiger', 'bagh'])) ||
      (layer.kind === 'character_human' &&
        (layer.name.toLowerCase().includes('girl')
          ? hasAny(lower, ['girl', 'ladki', 'woman', 'aurat', 'queen', 'rani'])
          : hasAny(lower, ['ladka', 'boy', 'ninja', 'hero', 'character', 'insan', 'aadmi', 'doctor', 'police', 'king', 'raja', 'wizard', 'jadugar', 'wealthy', 'patient', 'kid', 'bacha', 'man']))) ||
      (layer.kind === 'car' && hasAny(lower, ['car', 'gaadi', 'gadi', 'ambulance', 'taxi'])) ||
      (layer.kind === 'bus' && hasAny(lower, ['bus'])) ||
      (layer.kind === 'train' && hasAny(lower, ['train', 'rail', 'metro'])) ||
      (layer.kind === 'bicycle' && hasAny(lower, ['cycle', 'bicycle', 'bike'])) ||
      (layer.kind === 'helicopter' && hasAny(lower, ['helicopter', 'chopper'])) ||
      (layer.kind === 'ghost' && hasAny(lower, ['ghost', 'bhoot'])) ||
      (layer.kind === 'rocket' && hasAny(lower, ['rocket', 'roket'])) ||
      (layer.kind === 'ball' && hasAny(lower, ['ball', 'gend']));

    if (hitByName || hitBySpecies || hitByKind || hitHinglish) {
      matchedIds.push(layer.id);
    }
  }

  if (matchedIds.length > 0) return matchedIds;

  const foreground = scene.layers.filter(
    (l) => !['cloud', 'tree', 'mountain', 'building', 'planet', 'chair', 'table', 'bed', 'sofa', 'bench', 'tv_screen', 'lamp'].includes(l.kind)
  );
  if (foreground.length > 0) return foreground.map((l) => l.id);

  return scene.layers.map((l) => l.id);
}

export function applyMotionPromptToScene(
  currentScene: AnimationScene,
  prompt: string,
  selectedLayerId: string | null
): AnimationScene {
  const lower = prompt.toLowerCase();
  const motion = parseMotionIntent(lower);
  const userColor = extractColor(lower);
  const newAtmo = detectAtmosphere(lower);
  const quoted = extractQuotedText(prompt);

  let nextEnv = { ...currentScene.environment };
  if (newAtmo) {
    nextEnv = { ...nextEnv, atmosphere: newAtmo, atmosphereIntensity: 0.75 };
  }

  const nextCamera = { ...currentScene.camera };
  if (hasAny(lower, ['zoom in', 'camera zoom', 'paas'])) {
    nextCamera.zoomStart = 1;
    nextCamera.zoomEnd = 1.32;
  } else if (hasAny(lower, ['zoom out', 'door'])) {
    nextCamera.zoomStart = 1.25;
    nextCamera.zoomEnd = 1;
  }
  if (hasAny(lower, ['pan left'])) {
    nextCamera.panXStart = 8;
    nextCamera.panXEnd = -8;
  } else if (hasAny(lower, ['pan right'])) {
    nextCamera.panXStart = -8;
    nextCamera.panXEnd = 8;
  }
  if (hasAny(lower, ['camera shake', 'earthquake', 'hila'])) {
    nextCamera.shake = 0.55;
  }

  let nextLayers = [...currentScene.layers];

  const wantsAdd = hasAny(lower, ['add', 'jodo', 'dalo', 'daalo', 'banao', 'create', 'new', 'likho']);
  if (wantsAdd) {
    if (quoted) {
      nextLayers.push({
        id: `bubble_${Date.now()}`,
        name: 'Speech Bubble',
        kind: 'speech_bubble',
        visible: true,
        zIndex: nextLayers.length + 2,
        size: 16,
        flipX: false,
        props: { primaryColor: '#FFFFFF', secondaryColor: '#0F172A', text: quoted },
        keyframes: [
          { time: 0, x: 50, y: 28, scale: 0.85, rotation: 0, opacity: 1, easing: 'spring' },
          { time: 1, x: 50, y: 26, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        ],
        motionBehavior: { idleAction: 'float', actionSpeed: 0.8, actionAmplitude: 0.6, trailEffect: 'none', squashStretch: false },
      });
    } else {
      let added = false;
      for (const bp of ACTOR_BLUEPRINTS) {
        if (hasAny(lower, bp.keywords)) {
          nextLayers.push({
            id: `actor_${bp.kind}_${Date.now()}`,
            name: bp.name,
            kind: bp.kind,
            visible: true,
            zIndex: nextLayers.length + 2,
            size: bp.size,
            flipX: motion.flipX ?? false,
            props: { ...bp.props, ...(userColor ? { primaryColor: userColor } : {}) },
            keyframes: buildKeyframesForMotion(20, bp.defaultY, motion, true),
            motionBehavior: {
              idleAction: motion.idleAction || bp.defaultAction,
              actionSpeed: motion.actionSpeed ?? 1.2,
              actionAmplitude: 1,
              trailEffect: motion.trailEffect ?? 'none',
              squashStretch: true,
            },
          });
          added = true;
          break;
        }
      }
      if (!added) {
        const wObjs = detectWorldObjects(lower);
        if (wObjs.length > 0) {
          wObjs.forEach((o, idx) => {
            nextLayers.push({
              id: `world_${o.kind}_${Date.now()}_${idx}`,
              name: o.name,
              kind: o.kind,
              visible: true,
              zIndex: 6,
              size: o.size,
              flipX: false,
              props: {
                primaryColor: userColor || o.primaryColor,
                ...(o.accentColor ? { accentColor: o.accentColor } : {}),
                ...(o.style ? { style: o.style } : {}),
                ...(o.isContainer ? { liquidColor: detectLiquidColor(lower), animatedFill: true, fillLevel: 0.8 } : {}),
              },
              keyframes: [
                { time: 0, x: 58 - idx * 14, y: o.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
                { time: 1, x: 58 - idx * 14, y: o.defaultY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
              ],
              motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0.4, trailEffect: 'none', squashStretch: false },
            });
          });
          added = true;
        }
      }
      if (!added) {
        const furn = detectFurnitureKinds(lower);
        if (furn.length > 0) {
          furn.forEach((fk, idx) => {
            nextLayers.push(makeFurnitureLayer(fk, 64 - idx * 24, fk === 'tv_screen' ? 54 : 71, { zIndex: 4 }));
          });
          added = true;
        }
      }
      if (!added) {
        const bldg = detectBuilding(lower);
        if (bldg) {
          nextLayers.push({
            id: `bldg_${Date.now()}`,
            name: bldg.name,
            kind: 'building',
            visible: true,
            zIndex: 3,
            size: 34,
            flipX: false,
            props: {
              buildingType: bldg.buildingType,
              signText: bldg.signText,
              primaryColor: bldg.primaryColor,
              accentColor: bldg.accentColor,
            },
            keyframes: [
              { time: 0, x: 76, y: 58, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
              { time: 1, x: 76, y: 58, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
            ],
            motionBehavior: { idleAction: 'none', actionSpeed: 1, actionAmplitude: 0.5, trailEffect: 'none', squashStretch: false },
          });
        }
      }
    }
  }

  const targetIds = findBestTargetLayerIds(currentScene, lower, selectedLayerId);
  const wantsUmbrella = hasAny(lower, ['umbrella', 'chhata', 'chata', 'chatri', 'chhatri', 'parasol']);
  const heldItemMatch = detectHeldItem(lower);
  const headAccessoryMatch = detectHeadAccessory(lower);
  const wantsSit = hasAny(lower, SITTING_KEYWORDS);
  const wantsSleep = hasAny(lower, SLEEPING_KEYWORDS);
  const wantsStand = hasAny(lower, ['khada', 'khadi', 'stand', 'standing']);
  const isSteppingOut = hasAny(lower, [
    'bahar aao',
    'bahar ao',
    'bahar aata',
    'bahar aati',
    'bahar aaye',
    'bahar nikal',
    'bahar niklo',
    'bahar nikla',
    'se bahar',
    'steps out',
    'step out',
    'gets out',
    'get out',
    'comes out',
    'come out',
    'walks out',
    'walk out',
    'utarta',
    'utarti',
    'utro',
    'exit',
  ]);
  const isEntering = hasAny(lower, [
    'ke andar',
    'andar jao',
    'andar ja',
    'andar jaa',
    'andar jata',
    'andar jati',
    'andar jaata',
    'andar jaati',
    'andar chal',
    'andar aao',
    'andar ghus',
    'enters',
    'enter',
    'walks into',
    'walk into',
    'goes into',
    'go into',
    'goes inside',
    'go inside',
  ]);

  const sceneBuilding = nextLayers.find((l) => l.kind === 'building');
  const sceneVehicle = nextLayers.find((l) => ['car', 'bus', 'train', 'ufo', 'boat'].includes(l.kind));

  nextLayers = nextLayers.map((layer) => {
    if (!targetIds.includes(layer.id)) return layer;

    const firstKf = layer.keyframes[0] || { time: 0, x: 30, y: 68, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' as const };
    const lastKf = layer.keyframes[layer.keyframes.length - 1] || firstKf;

    const hasMotionChange =
      motion.direction !== null ||
      motion.isJumpArc ||
      motion.isSpin ||
      motion.scaleDelta !== null ||
      motion.idleAction === 'none' ||
      isSteppingOut ||
      isEntering;

    let nextKeyframes = layer.keyframes;
    let nextFlipX = motion.flipX ?? layer.flipX;

    if (isSteppingOut) {
      const originX = sceneBuilding
        ? (sceneBuilding.keyframes[0]?.x ?? 76)
        : sceneVehicle
          ? (sceneVehicle.keyframes[sceneVehicle.keyframes.length - 1]?.x ?? 30)
          : 22;
      const emergeLeft = originX > 50;
      const stepOutX = emergeLeft ? originX - 8 : originX + 8;
      const endX = emergeLeft ? 16 : 84;
      const baseY = firstKf.y;
      nextFlipX = motion.flipX ?? emergeLeft;
      nextKeyframes = [
        { time: 0, x: originX, y: baseY - 2, scale: 0.35, rotation: 0, opacity: 0, easing: 'linear' },
        { time: 0.22, x: stepOutX, y: baseY, scale: 1, rotation: 0, opacity: 1, easing: 'spring' },
        { time: 1, x: endX, y: baseY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
      ];
    } else if (isEntering && sceneBuilding) {
      const doorX = sceneBuilding.keyframes[0]?.x ?? 76;
      const startX = doorX > 50 ? 16 : 84;
      const baseY = firstKf.y;
      nextFlipX = doorX < 50;
      nextKeyframes = [
        { time: 0, x: startX, y: baseY, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        { time: 0.72, x: doorX > 50 ? doorX - 2 : doorX + 2, y: baseY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        { time: 0.88, x: doorX, y: baseY - 2, scale: 0.62, rotation: 0, opacity: 0.75, easing: 'easeIn' },
        { time: 1, x: doorX, y: baseY - 3, scale: 0.35, rotation: 0, opacity: 0, easing: 'easeIn' },
      ];
    } else if (motion.idleAction === 'none' && !motion.direction) {
      nextKeyframes = [
        { ...firstKf, time: 0, opacity: 1, scale: firstKf.scale || 1 },
        { ...firstKf, time: 1, opacity: 1, scale: firstKf.scale || 1 },
      ];
    } else if (hasMotionChange) {
      nextKeyframes = buildKeyframesForMotion(
        firstKf.x,
        firstKf.y,
        motion,
        lastKf.x !== firstKf.x || lastKf.y !== firstKf.y
      );
    }

    const nextPose = wantsSleep ? 'sleeping' : wantsSit ? 'sitting' : wantsStand ? 'standing' : layer.props.pose;
    const nextExpression = detectExpression(lower) ?? layer.props.expression;

    return {
      ...layer,
      flipX: nextFlipX,
      props: {
        ...layer.props,
        ...(userColor ? { primaryColor: userColor } : {}),
        ...(nextPose && layer.kind === 'character_human' ? { pose: nextPose } : {}),
        ...(nextExpression && (layer.kind === 'character_human' || layer.kind === 'animal') ? { expression: nextExpression } : {}),
        ...(wantsUmbrella && layer.kind === 'character_human' ? { accessory: 'umbrella' } : {}),
        ...(heldItemMatch && (layer.kind === 'character_human' || layer.kind === 'robot')
          ? {
              heldItem: heldItemMatch.item,
              ...(heldItemMatch.label ? { heldItemLabel: heldItemMatch.label } : {}),
            }
          : {}),
        ...(headAccessoryMatch && layer.kind === 'character_human' ? { headAccessory: headAccessoryMatch } : {}),
      },
      keyframes: nextKeyframes,
      motionBehavior: {
        ...layer.motionBehavior,
        idleAction: motion.idleAction ?? (isSteppingOut || isEntering ? 'walk' : wantsSit || wantsSleep ? 'none' : layer.motionBehavior.idleAction),
        actionSpeed: motion.actionSpeed ?? layer.motionBehavior.actionSpeed,
        trailEffect: motion.trailEffect ?? layer.motionBehavior.trailEffect,
        squashStretch:
          motion.isJumpArc || motion.idleAction === 'bounce'
            ? true
            : layer.motionBehavior.squashStretch,
      },
    };
  });

  return {
    ...currentScene,
    prompt,
    environment: nextEnv,
    camera: nextCamera,
    layers: nextLayers,
    updatedAt: Date.now(),
  };
}
