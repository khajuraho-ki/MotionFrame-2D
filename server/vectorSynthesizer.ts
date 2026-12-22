import type { CustomShapePrimitive } from '../src/types/animation';

export interface ColorPalette {
  primary: string;
  secondary: string;
  accent: string;
  detail: string;
}

export interface VisualTraits {
  hasWings: boolean;
  hasWheels: boolean;
  hasLegs: boolean;
  hasFins: boolean;
  hasTentacles: boolean;
  hasDome: boolean;
  hasTower: boolean;
  hasPyramid: boolean;
  hasCrownOrHorns: boolean;
  hasLongNeck: boolean;
  hasTail: boolean;
  hasScreen: boolean;
  hasLens: boolean;
  hasFlame: boolean;
  hasLeaves: boolean;
  hasRing: boolean;
  isLiving: boolean;
}

const OUTLINE = '#0F172A';

export function extractColorPalette(text: string): ColorPalette {
  const lower = text.toLowerCase();
  if (/(white marble|marble|ivory|snow|polar|milk|glacier|ice|unicorn)/.test(lower)) {
    return { primary: '#F8FAFC', secondary: '#CBD5E1', accent: '#FACC15', detail: '#38BDF8' };
  }
  if (/(gold|golden|amber|brass|pyramid|sandstone|sun|trophy|crown|honey)/.test(lower)) {
    return { primary: '#F59E0B', secondary: '#B45309', accent: '#FDE047', detail: '#FEF3C7' };
  }
  if (/(pink|magenta|flamingo|sakura|blossom|rose|lotus|coral)/.test(lower)) {
    return { primary: '#F472B6', secondary: '#DB2777', accent: '#FDE047', detail: '#FCE7F3' };
  }
  if (/(emerald|peacock|rainforest|jungle|jade|cactus|forest|turtle|green|dinosaur|dragon)/.test(lower)) {
    return { primary: '#10B981', secondary: '#047857', accent: '#FACC15', detail: '#A7F3D0' };
  }
  if (/(ocean|marine|sea|azure|sapphire|blue|whale|dolphin|water|waterfall|iceberg)/.test(lower)) {
    return { primary: '#0284C7', secondary: '#0369A1', accent: '#7DD3FC', detail: '#E0F2FE' };
  }
  if (/(volcano|lava|crimson|red|mars|ruby|fire|crab|tomato|apple|lantern|dragon)/.test(lower)) {
    return { primary: '#EF4444', secondary: '#991B1B', accent: '#FACC15', detail: '#FED7AA' };
  }
  if (/(purple|violet|galaxy|nebula|magic|amethyst|crystal|neon|cyber)/.test(lower)) {
    return { primary: '#8B5CF6', secondary: '#4C1D95', accent: '#38BDF8', detail: '#DDD6FE' };
  }
  if (/(orange|terracotta|tiger|sand|desert|camel|fox|autumn)/.test(lower)) {
    return { primary: '#F97316', secondary: '#9A3412', accent: '#FACC15', detail: '#FFEDD5' };
  }
  if (/(teal|turquoise|statue of liberty|copper|patina|peacock|mint)/.test(lower)) {
    return { primary: '#14B8A6', secondary: '#0F766E', accent: '#FACC15', detail: '#CCFBF1' };
  }
  if (/(brown|wood|guitar|owl|eagle|tree|horse|bear|coffee|violin|soil)/.test(lower)) {
    return { primary: '#A16207', secondary: '#713F12', accent: '#FACC15', detail: '#FEF08A' };
  }
  if (/(silver|steel|iron|eiffel|metallic|titanium|shark|train|bullet|sword|telescope|satellite)/.test(lower)) {
    return { primary: '#94A3B8', secondary: '#475569', accent: '#38BDF8', detail: '#F1F5F9' };
  }
  if (/(black|obsidian|dark|panda|penguin|night|orca|spider)/.test(lower)) {
    return { primary: '#1E293B', secondary: '#F8FAFC', accent: '#F97316', detail: '#94A3B8' };
  }
  return { primary: '#38BDF8', secondary: '#1E293B', accent: '#FACC15', detail: '#E0F2FE' };
}

export function detectVisualTraits(text: string): VisualTraits {
  const l = text.toLowerCase();
  return {
    hasWings: /\b(wing|wings|feather|feathers|fly|flight|avian|bird|eagle|owl|butterfly|dragon|angel|pegasus|bee|bat|aircraft|plane|jet)\b/.test(l),
    hasWheels: /\b(wheel|wheels|tire|tyre|tires|car|cars|train|rover|truck|bike|bicycle|carriage|wagon|cart)\b/.test(l),
    hasLegs: /\b(leg|legs|walk|run|gallop|mammal|animal|creature|insect|spider|crab|giraffe|camel|horse|deer|dog|cat)\b/.test(l),
    hasFins: /\b(fin|fins|swim|marine|fish|shark|whale|dolphin|submarine|torpedo)\b/.test(l),
    hasTentacles: /\b(tentacle|tentacles|octopus|squid|jellyfish|kraken)\b/.test(l),
    hasDome: /\b(dome|mausoleum|mosque|taj|observatory|igloo|mushroom|jellyfish|helmet)\b/.test(l),
    hasTower: /\b(tower|spire|minaret|eiffel|lighthouse|skyscraper|pagoda|obelisk|rocket|monument)\b/.test(l),
    hasPyramid: /\b(pyramid|giza|tetrahedron|tent|cone|volcano|mountain|peak)\b/.test(l),
    hasCrownOrHorns: /\b(crown|horn|horns|antler|antlers|unicorn|deer|dragon|king|queen|crest|trident)\b/.test(l),
    hasLongNeck: /\b(giraffe|swan|flamingo|sauropod|brachiosaurus|diplodocus|ostrich|camel)\b/.test(l),
    hasTail: /\b(tail|comet|meteor|dragon|dinosaur|whale|shark|fox|squirrel|peacock)\b/.test(l),
    hasScreen: /\b(screen|monitor|computer|laptop|tablet|dashboard|television|hud|server)\b/.test(l),
    hasLens: /\b(lens|camera|telescope|microscope|binocular|periscope|magnifying|projector)\b/.test(l),
    hasFlame: /\b(fire|flame|lava|magma|volcano|lantern|diya|torch|candle|phoenix|rocket|comet)\b/.test(l),
    hasLeaves: /\b(leaf|leaves|tree|palm|plant|flower|petal|cactus|vine|lotus|rose|bush)\b/.test(l),
    hasRing: /\b(ring|saturn|orbit|atom|halo|portal|compass|clock)\b/.test(l),
    isLiving: /\b(animal|creature|bird|fish|mammal|reptile|amphibian|insect|species|wildlife|monster|pet)\b/.test(l),
  };
}

export function detectArchetype(combined: string): string | null {
  const l = combined.toLowerCase();

  // Monuments & Landmarks
  if (/(taj mahal|tajmahal|mausoleum|humayun|jama masjid|mosque|masjid)/.test(l)) return 'taj_mahal';
  if (/(eiffel tower|eiffel|radio tower|tokyo tower|cn tower)/.test(l)) return 'eiffel_tower';
  if (/(pyramid|giza|sphinx|ziggurat|maya temple|mayan)/.test(l)) return 'pyramid';
  if (/(statue of liberty|liberty statue|colossus|statue|sculpture)/.test(l)) return 'statue_liberty';
  if (/(lighthouse|beacon tower)/.test(l)) return 'lighthouse';
  if (/(windmill|wind turbine|mill house)/.test(l)) return 'windmill';
  if (/(pagoda|temple|mandir|shrine|buddha temple|golden temple)/.test(l)) return 'pagoda_temple';
  if (/(castle|fortress|fort|citadel|qila|red fort|mahal|palace)/.test(l)) return 'castle_fort';
  if (/(golden gate|suspension bridge|arch bridge|howrah bridge|london bridge|bridge)/.test(l)) return 'bridge_arch';

  // Prehistoric & Fantasy
  if (/(brachiosaurus|brontosaurus|diplodocus|sauropod|long-necked dinosaur)/.test(l)) return 'dinosaur_longneck';
  if (/(dinosaur|tyrannosaurus|t-rex|trex|triceratops|velociraptor|jurassic|prehistoric reptile)/.test(l)) return 'dinosaur_trex';
  if (/(dragon|wyvern|wyrm|fire-breathing)/.test(l)) return 'dragon';
  if (/(unicorn|pegasus|alicorn)/.test(l)) return 'unicorn';

  // Animals & Birds
  if (/(giraffe|giraffes)/.test(l)) return 'giraffe';
  if (/(camel|dromedary|bactrian|oont)/.test(l)) return 'camel';
  if (/(penguin|emperor penguin|rockhopper)/.test(l)) return 'penguin';
  if (/(owl|ullu|barn owl|snowy owl)/.test(l)) return 'owl';
  if (/(eagle|hawk|falcon|falconry|garuda|vulture|phoenix)/.test(l)) return 'eagle';
  if (/(flamingo)/.test(l)) return 'flamingo';
  if (/(butterfly|monarch|moth|titli)/.test(l)) return 'butterfly';
  if (/(quadcopter|unmanned aerial|\buav\b)/.test(l) || (/\bdrone\b/.test(l) && !/(honeybee|bumblebee|madhumakhi|hive|nectar)/.test(l))) {
    return 'drone';
  }
  if (/(honeybee|bumblebee|\bbee\b|wasp|madhumakhi)/.test(l)) return 'bee';

  // Marine
  if (/(blue whale|humpback|sperm whale|orca|killer whale|\bwhale\b)/.test(l)) return 'whale';
  if (/(great white|hammerhead|\bshark\b)/.test(l)) return 'shark';
  if (/(octopus|squid|kraken|calamari)/.test(l)) return 'octopus';
  if (/(crab|lobster|kekda)/.test(l)) return 'crab';
  if (/(sea turtle|tortoise|\bturtle\b|kachua)/.test(l)) return 'turtle';

  // Vehicles & Tech
  if (/(submarine|u-boat|submersible|pandubbi)/.test(l)) return 'submarine';
  if (/(bullet train|shinkansen|maglev|high-speed rail|hyperloop|vande bharat)/.test(l)) return 'bullet_train';
  if (/(hot air balloon|air balloon|dirigible|blimp)/.test(l)) return 'hot_air_balloon';
  if (/(mars rover|lunar rover|\brover\b|curiosity|perseverance|pragyan|chandrayaan)/.test(l)) return 'rover';
  if (/(quadcopter|\bdrone\b|uav)/.test(l)) return 'drone';
  if (/(satellite|\binternational space station\b|space station|sputnik|voyager|hubble|james webb)/.test(l)) return 'satellite';
  if (/(telescope|observatory|refractor)/.test(l)) return 'telescope';
  if (/(guitar|sitar|violin|ukulele|cello|banjo|electric guitar)/.test(l)) return 'guitar';
  if (/(camera|dslr|camcorder|photography)/.test(l)) return 'camera';
  if (/(dna|double helix|genome|genetics|chromosome)/.test(l)) return 'dna_helix';
  if (/(atom|quantum|electron|proton|nuclear|physics)/.test(l)) return 'atom';
  if (/(computer|laptop|artificial intelligence|neural network|mainframe|server|supercomputer)/.test(l)) return 'computer_ai';

  // Space & Nature
  if (/(saturn|jupiter|uranus|neptune|ringed planet|exoplanet)/.test(l)) return 'planet_ringed';
  if (/(comet|meteor|asteroid|shooting star|black hole|supernova|galaxy)/.test(l)) return 'comet';
  if (/(volcano|eruption|lava|magma|caldera|jwalamukhi)/.test(l)) return 'volcano';
  if (/(waterfall|cascade|niagara|victoria falls|jharna)/.test(l)) return 'waterfall';
  if (/(cactus|saguaro|succulent)/.test(l)) return 'cactus';
  if (/(palm tree|coconut tree|coconut|tropical tree)/.test(l)) return 'palm_tree';
  if (/(crystal|diamond|gemstone|quartz|emerald gem|ruby gem|mineral)/.test(l)) return 'crystal';

  // Festive / Objects / Food
  if (/(crown|tiara|mukut|coronet)/.test(l)) return 'crown';
  if (/(sword|katana|lightsaber|excalibur|shield|talwar)/.test(l)) return 'sword_shield';
  if (/(diya|lantern|lamp|oil lamp|torch|candle|chiraag)/.test(l)) return 'diya_lantern';
  if (/(pizza|pepperoni)/.test(l)) return 'pizza';
  if (/(ice cream|gelato|sundae|cone)/.test(l)) return 'ice_cream';
  if (/(spellbook|magic book|grimoire|ancient book|encyclopedia|scroll)/.test(l)) return 'book_magic';

  return null;
}

export function synthesizeVectorIllustration(
  archetype: string | null,
  palette: ColorPalette,
  traits: VisualTraits
): CustomShapePrimitive[] {
  const p = palette.primary;
  const s = palette.secondary;
  const a = palette.accent;
  const d = palette.detail;

  switch (archetype) {
    case 'taj_mahal':
      return [
        { shape: 'rect', fill: '#0EA5E9', stroke: OUTLINE, cx: 0, cy: 46, w: 92, h: 8, cornerRadius: 3, opacity: 0.75 },
        { shape: 'rect', fill: '#E2E8F0', stroke: OUTLINE, cx: 0, cy: 36, w: 112, h: 14, cornerRadius: 3 },
        // Left & right slim minarets
        { shape: 'rect', fill: '#F8FAFC', stroke: OUTLINE, cx: -48, cy: 6, w: 8, h: 48, cornerRadius: 2 },
        { shape: 'circle', fill: '#F8FAFC', stroke: OUTLINE, cx: -48, cy: -20, r: 5 },
        { shape: 'line', stroke: '#FACC15', strokeWidth: 2, x1: -48, y1: -25, x2: -48, y2: -31 },
        { shape: 'rect', fill: '#F8FAFC', stroke: OUTLINE, cx: 48, cy: 6, w: 8, h: 48, cornerRadius: 2 },
        { shape: 'circle', fill: '#F8FAFC', stroke: OUTLINE, cx: 48, cy: -20, r: 5 },
        { shape: 'line', stroke: '#FACC15', strokeWidth: 2, x1: 48, y1: -25, x2: 48, y2: -31 },
        // Inner chhatri domes
        { shape: 'ellipse', fill: '#F1F5F9', stroke: OUTLINE, cx: -24, cy: -8, rx: 9, ry: 9 },
        { shape: 'ellipse', fill: '#F1F5F9', stroke: OUTLINE, cx: 24, cy: -8, rx: 9, ry: 9 },
        // Main marble facade
        { shape: 'rect', fill: '#FFFFFF', stroke: OUTLINE, cx: 0, cy: 12, w: 66, h: 36, cornerRadius: 2 },
        // Main central onion dome + finial
        { shape: 'ellipse', fill: '#FFFFFF', stroke: OUTLINE, cx: 0, cy: -16, rx: 22, ry: 22 },
        { shape: 'triangle', fill: '#FFFFFF', stroke: OUTLINE, points: [[-8, -35], [0, -44], [8, -35]] },
        { shape: 'line', stroke: '#FACC15', strokeWidth: 2.5, x1: 0, y1: -44, x2: 0, y2: -54 },
        { shape: 'circle', fill: '#FACC15', stroke: OUTLINE, cx: 0, cy: -48, r: 2.5 },
        // Grand Iwan arch & niches
        { shape: 'ellipse', fill: '#1E293B', stroke: OUTLINE, cx: 0, cy: 18, rx: 10, ry: 16 },
        { shape: 'rect', fill: '#1E293B', cx: 0, cy: 24, w: 20, h: 12, cornerRadius: 0 },
        { shape: 'ellipse', fill: '#475569', cx: -22, cy: 10, rx: 5, ry: 8 },
        { shape: 'ellipse', fill: '#475569', cx: 22, cy: 10, rx: 5, ry: 8 },
      ];

    case 'eiffel_tower':
      return [
        // Spire
        { shape: 'line', stroke: '#64748B', strokeWidth: 2.5, x1: 0, y1: -56, x2: 0, y2: -40 },
        { shape: 'circle', fill: '#FACC15', stroke: OUTLINE, cx: 0, cy: -56, r: 3 },
        // Upper shaft
        { shape: 'polygon', fill: '#94A3B8', stroke: OUTLINE, points: [[-3, -40], [3, -40], [11, 2], [-11, 2]] },
        // Lower flared legs
        { shape: 'polygon', fill: '#64748B', stroke: OUTLINE, points: [[-11, 2], [11, 2], [36, 46], [-36, 46]] },
        // Arch cutout under base
        { shape: 'ellipse', fill: '#BAE6FD', stroke: OUTLINE, cx: 0, cy: 48, rx: 16, ry: 22, opacity: 0.9 },
        { shape: 'rect', fill: '#BAE6FD', cx: 0, cy: 52, w: 34, h: 10, opacity: 0.9 },
        // Lattice X-bracing lines
        { shape: 'line', stroke: OUTLINE, strokeWidth: 1.8, x1: -18, y1: 16, x2: 18, y2: 16 },
        { shape: 'line', stroke: OUTLINE, strokeWidth: 1.8, x1: -13, y1: 2, x2: 24, y2: 34 },
        { shape: 'line', stroke: OUTLINE, strokeWidth: 1.8, x1: 13, y1: 2, x2: -24, y2: 34 },
        { shape: 'line', stroke: OUTLINE, strokeWidth: 1.6, x1: -7, y1: -20, x2: 7, y2: -20 },
        // Observation decks
        { shape: 'rect', fill: '#475569', stroke: OUTLINE, cx: 0, cy: 16, w: 40, h: 6, cornerRadius: 2 },
        { shape: 'rect', fill: '#475569', stroke: OUTLINE, cx: 0, cy: 0, w: 26, h: 5, cornerRadius: 2 },
        { shape: 'rect', fill: '#475569', stroke: OUTLINE, cx: 0, cy: -22, w: 14, h: 4, cornerRadius: 2 },
        // Ground base
        { shape: 'rect', fill: '#334155', stroke: OUTLINE, cx: 0, cy: 47, w: 84, h: 6, cornerRadius: 3 },
      ];

    case 'pyramid':
      return [
        // Companion background pyramid
        { shape: 'triangle', fill: '#D97706', stroke: OUTLINE, points: [[12, 42], [38, -8], [58, 42]] },
        { shape: 'triangle', fill: '#92400E', stroke: OUTLINE, points: [[38, -8], [58, 42], [44, 42]] },
        // Great pyramid sunlit left face
        { shape: 'triangle', fill: '#FBBF24', stroke: OUTLINE, points: [[-56, 46], [-4, -44], [20, 46]] },
        // Shadowed right face
        { shape: 'triangle', fill: '#B45309', stroke: OUTLINE, points: [[-4, -44], [48, 46], [20, 46]] },
        // Golden capstone
        { shape: 'triangle', fill: '#FEF08A', stroke: OUTLINE, points: [[-11, -30], [-4, -44], [3, -30]] },
        // Masonry course lines
        { shape: 'line', stroke: '#92400E', strokeWidth: 1.5, x1: -26, y1: -4, x2: 14, y2: -4 },
        { shape: 'line', stroke: '#92400E', strokeWidth: 1.5, x1: -40, y1: 20, x2: 26, y2: 20 },
        // Desert sand base
        { shape: 'ellipse', fill: '#F59E0B', stroke: OUTLINE, cx: 0, cy: 47, rx: 58, ry: 6 },
      ];

    case 'statue_liberty':
      return [
        // Stone pedestal
        { shape: 'rect', fill: '#94A3B8', stroke: OUTLINE, cx: 0, cy: 38, w: 40, h: 20, cornerRadius: 3 },
        { shape: 'rect', fill: '#64748B', stroke: OUTLINE, cx: 0, cy: 26, w: 32, h: 6, cornerRadius: 2 },
        // Robed figure
        { shape: 'polygon', fill: '#14B8A6', stroke: OUTLINE, points: [[-14, 24], [-9, -12], [9, -12], [14, 24]] },
        // Sash drape lines
        { shape: 'line', stroke: '#0F766E', strokeWidth: 2, x1: -8, y1: -8, x2: 8, y2: 20 },
        // Tablet in left arm
        { shape: 'rect', fill: '#5EEAD4', stroke: OUTLINE, cx: -12, cy: 2, w: 10, h: 14, rotation: -12, cornerRadius: 2 },
        // Raised right arm & torch
        { shape: 'polygon', fill: '#14B8A6', stroke: OUTLINE, points: [[7, -10], [18, -32], [22, -29], [11, -4]] },
        { shape: 'rect', fill: '#FACC15', stroke: OUTLINE, cx: 21, cy: -34, w: 6, h: 9, cornerRadius: 2 },
        { shape: 'circle', fill: '#FDE047', cx: 21, cy: -44, r: 9, opacity: 0.4 },
        { shape: 'triangle', fill: '#F97316', stroke: OUTLINE, points: [[17, -38], [21, -50], [25, -38]] },
        // Head & 7-ray crown
        { shape: 'line', stroke: '#0F766E', strokeWidth: 2, x1: 0, y1: -28, x2: 0, y2: -38 },
        { shape: 'line', stroke: '#0F766E', strokeWidth: 2, x1: -4, y1: -26, x2: -10, y2: -34 },
        { shape: 'line', stroke: '#0F766E', strokeWidth: 2, x1: 4, y1: -26, x2: 10, y2: -34 },
        { shape: 'circle', fill: '#2DD4BF', stroke: OUTLINE, cx: 0, cy: -20, r: 8 },
        { shape: 'rect', fill: '#0F766E', stroke: OUTLINE, cx: 0, cy: -26, w: 14, h: 4, cornerRadius: 2 },
      ];

    case 'lighthouse':
      return [
        // Glowing beam
        { shape: 'polygon', fill: '#FEF08A', points: [[4, -34], [58, -50], [58, -12]], opacity: 0.45 },
        // Rocky island base
        { shape: 'ellipse', fill: '#475569', stroke: OUTLINE, cx: 0, cy: 44, rx: 46, ry: 12 },
        // Tapered tower (white + red stripes)
        { shape: 'polygon', fill: '#FFFFFF', stroke: OUTLINE, points: [[-18, 40], [-10, -24], [10, -24], [18, 40]] },
        { shape: 'polygon', fill: '#EF4444', stroke: OUTLINE, points: [[-16, 22], [-13, 4], [13, 4], [16, 22]] },
        { shape: 'polygon', fill: '#EF4444', stroke: OUTLINE, points: [[-12, -8], [-10, -22], [10, -22], [12, -8]] },
        // Gallery & lantern glass
        { shape: 'rect', fill: '#1E293B', stroke: OUTLINE, cx: 0, cy: -25, w: 24, h: 5, cornerRadius: 2 },
        { shape: 'rect', fill: '#FDE047', stroke: OUTLINE, cx: 0, cy: -34, w: 16, h: 14, cornerRadius: 2 },
        // Red conical roof
        { shape: 'triangle', fill: '#DC2626', stroke: OUTLINE, points: [[-12, -41], [0, -54], [12, -41]] },
        { shape: 'rect', fill: '#0F172A', cx: 0, cy: 32, w: 8, h: 12, cornerRadius: 3 },
      ];

    case 'windmill':
      return [
        { shape: 'polygon', fill: p, stroke: OUTLINE, points: [[-24, 46], [-15, -16], [15, -16], [24, 46]] },
        { shape: 'triangle', fill: s, stroke: OUTLINE, points: [[-18, -16], [0, -34], [18, -16]] },
        { shape: 'rect', fill: '#78350F', stroke: OUTLINE, cx: 0, cy: 34, w: 12, h: 20, cornerRadius: 4 },
        // 4 angled sails
        { shape: 'rect', fill: '#F8FAFC', stroke: OUTLINE, cx: 0, cy: -14, w: 10, h: 78, rotation: 38, cornerRadius: 2 },
        { shape: 'rect', fill: '#F8FAFC', stroke: OUTLINE, cx: 0, cy: -14, w: 78, h: 10, rotation: 38, cornerRadius: 2 },
        { shape: 'circle', fill: a, stroke: OUTLINE, cx: 0, cy: -14, r: 7 },
      ];

    case 'pagoda_temple':
      return [
        { shape: 'rect', fill: '#CBD5E1', stroke: OUTLINE, cx: 0, cy: 44, w: 88, h: 10, cornerRadius: 2 },
        { shape: 'rect', fill: '#DC2626', stroke: OUTLINE, cx: 0, cy: 26, w: 54, h: 24, cornerRadius: 2 },
        { shape: 'polygon', fill: '#F59E0B', stroke: OUTLINE, points: [[-42, 16], [0, 4], [42, 16], [34, 22], [-34, 22]] },
        { shape: 'rect', fill: '#EF4444', stroke: OUTLINE, cx: 0, cy: 0, w: 38, h: 18, cornerRadius: 2 },
        { shape: 'polygon', fill: '#F59E0B', stroke: OUTLINE, points: [[-30, -8], [0, -22], [30, -8], [24, -2], [-24, -2]] },
        { shape: 'triangle', fill: '#FACC15', stroke: OUTLINE, points: [[-16, -20], [0, -44], [16, -20]] },
        { shape: 'line', stroke: '#FDE047', strokeWidth: 3, x1: 0, y1: -44, x2: 0, y2: -54 },
        { shape: 'rect', fill: '#1E293B', stroke: OUTLINE, cx: 0, cy: 30, w: 14, h: 18, cornerRadius: 5 },
      ];

    case 'castle_fort':
      return [
        { shape: 'rect', fill: '#94A3B8', stroke: OUTLINE, cx: -34, cy: 10, w: 24, h: 66, cornerRadius: 2 },
        { shape: 'rect', fill: '#94A3B8', stroke: OUTLINE, cx: 34, cy: 10, w: 24, h: 66, cornerRadius: 2 },
        { shape: 'triangle', fill: '#EF4444', stroke: OUTLINE, points: [[-48, -23], [-34, -48], [-20, -23]] },
        { shape: 'triangle', fill: '#EF4444', stroke: OUTLINE, points: [[20, -23], [34, -48], [48, -23]] },
        { shape: 'rect', fill: '#CBD5E1', stroke: OUTLINE, cx: 0, cy: 20, w: 50, h: 48, cornerRadius: 2 },
        // Battlements
        { shape: 'rect', fill: '#CBD5E1', stroke: OUTLINE, cx: -16, cy: -6, w: 10, h: 8, cornerRadius: 1 },
        { shape: 'rect', fill: '#CBD5E1', stroke: OUTLINE, cx: 0, cy: -6, w: 10, h: 8, cornerRadius: 1 },
        { shape: 'rect', fill: '#CBD5E1', stroke: OUTLINE, cx: 16, cy: -6, w: 10, h: 8, cornerRadius: 1 },
        // Gate
        { shape: 'ellipse', fill: '#78350F', stroke: OUTLINE, cx: 0, cy: 32, rx: 12, ry: 16 },
        { shape: 'rect', fill: '#78350F', cx: 0, cy: 38, w: 24, h: 14 },
        { shape: 'circle', fill: '#FACC15', cx: -34, cy: 4, r: 4 },
        { shape: 'circle', fill: '#FACC15', cx: 34, cy: 4, r: 4 },
      ];

    case 'bridge_arch':
      return [
        { shape: 'arc', stroke: '#DC2626', strokeWidth: 3.5, cx: 0, cy: -22, rx: 46, ry: 30, startAngle: 10, endAngle: 170 },
        { shape: 'rect', fill: '#DC2626', stroke: OUTLINE, cx: -28, cy: 6, w: 8, h: 58, cornerRadius: 2 },
        { shape: 'rect', fill: '#DC2626', stroke: OUTLINE, cx: 28, cy: 6, w: 8, h: 58, cornerRadius: 2 },
        { shape: 'line', stroke: '#EF4444', strokeWidth: 2, x1: -14, y1: 6, x2: -14, y2: 26 },
        { shape: 'line', stroke: '#EF4444', strokeWidth: 2, x1: 0, y1: 8, x2: 0, y2: 26 },
        { shape: 'line', stroke: '#EF4444', strokeWidth: 2, x1: 14, y1: 6, x2: 14, y2: 26 },
        { shape: 'rect', fill: '#475569', stroke: OUTLINE, cx: 0, cy: 26, w: 112, h: 10, cornerRadius: 3 },
      ];

    case 'dinosaur_trex':
      return [
        // Thick muscular tail
        { shape: 'polygon', fill: p, stroke: OUTLINE, points: [[-20, 6], [-62, 16], [-56, 26], [-16, 24]] },
        // Dorsal spikes
        { shape: 'triangle', fill: a, stroke: OUTLINE, points: [[-18, -8], [-10, -22], [-2, -8]] },
        { shape: 'triangle', fill: a, stroke: OUTLINE, points: [[-4, -10], [4, -24], [12, -10]] },
        // Legs
        { shape: 'rect', fill: s, stroke: OUTLINE, cx: -14, cy: 36, w: 13, h: 24, cornerRadius: 4 },
        { shape: 'rect', fill: s, stroke: OUTLINE, cx: 10, cy: 36, w: 13, h: 24, cornerRadius: 4 },
        // Torso
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: -2, cy: 12, rx: 30, ry: 21, rotation: -12 },
        // Tiny T-Rex arm
        { shape: 'rect', fill: s, stroke: OUTLINE, cx: 24, cy: 12, w: 12, h: 6, rotation: 22, cornerRadius: 3 },
        // Neck & head
        { shape: 'polygon', fill: p, stroke: OUTLINE, points: [[12, -2], [28, -32], [44, -24], [24, 12]] },
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 38, cy: -30, rx: 20, ry: 12 },
        // Jaw mouth & teeth
        { shape: 'polygon', fill: '#FFFFFF', points: [[34, -24], [54, -24], [50, -20], [34, -20]] },
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 38, cy: -34, r: 4.5 },
        { shape: 'circle', fill: OUTLINE, cx: 39.5, cy: -34, r: 2.2 },
      ];

    case 'dinosaur_longneck':
      return [
        { shape: 'polygon', fill: p, stroke: OUTLINE, points: [[-24, 8], [-64, 24], [-58, 30], [-20, 24]] },
        { shape: 'rect', fill: s, stroke: OUTLINE, cx: -20, cy: 36, w: 11, h: 24, cornerRadius: 4 },
        { shape: 'rect', fill: s, stroke: OUTLINE, cx: 12, cy: 36, w: 11, h: 24, cornerRadius: 4 },
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: -4, cy: 16, rx: 30, ry: 18 },
        // Long neck
        { shape: 'polygon', fill: p, stroke: OUTLINE, points: [[14, 12], [28, -42], [38, -40], [26, 20]] },
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 38, cy: -42, rx: 14, ry: 9 },
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 40, cy: -44, r: 3.5 },
        { shape: 'circle', fill: OUTLINE, cx: 41, cy: -44, r: 1.8 },
        { shape: 'circle', fill: a, cx: -10, cy: 14, r: 4 },
        { shape: 'circle', fill: a, cx: 2, cy: 20, r: 3.5 },
      ];

    case 'giraffe':
      return [
        // Slim legs
        { shape: 'rect', fill: '#FACC15', stroke: OUTLINE, cx: -18, cy: 36, w: 7, h: 28, cornerRadius: 3 },
        { shape: 'rect', fill: '#FACC15', stroke: OUTLINE, cx: 8, cy: 36, w: 7, h: 28, cornerRadius: 3 },
        // Body
        { shape: 'ellipse', fill: '#FACC15', stroke: OUTLINE, cx: -6, cy: 16, rx: 22, ry: 14 },
        // Tall neck
        { shape: 'polygon', fill: '#FACC15', stroke: OUTLINE, points: [[6, 12], [18, -38], [28, -36], [18, 18]] },
        // Head & snout
        { shape: 'ellipse', fill: '#FACC15', stroke: OUTLINE, cx: 27, cy: -38, rx: 12, ry: 7.5 },
        // Ossicones
        { shape: 'line', stroke: '#92400E', strokeWidth: 2.5, x1: 20, y1: -44, x2: 18, y2: -52 },
        { shape: 'circle', fill: '#92400E', cx: 18, cy: -52, r: 2.5 },
        { shape: 'line', stroke: '#92400E', strokeWidth: 2.5, x1: 26, y1: -44, x2: 26, y2: -52 },
        { shape: 'circle', fill: '#92400E', cx: 26, cy: -52, r: 2.5 },
        // Spots
        { shape: 'circle', fill: '#B45309', cx: -10, cy: 14, r: 4.5 },
        { shape: 'circle', fill: '#B45309', cx: 2, cy: 18, r: 3.5 },
        { shape: 'circle', fill: '#B45309', cx: 16, cy: -10, r: 3.5 },
        { shape: 'circle', fill: '#B45309', cx: 20, cy: -24, r: 3 },
        { shape: 'circle', fill: OUTLINE, cx: 30, cy: -39, r: 2 },
      ];

    case 'camel':
      return [
        { shape: 'rect', fill: '#D97706', stroke: OUTLINE, cx: -22, cy: 36, w: 8, h: 26, cornerRadius: 3 },
        { shape: 'rect', fill: '#D97706', stroke: OUTLINE, cx: 12, cy: 36, w: 8, h: 26, cornerRadius: 3 },
        // Dual humps & body
        { shape: 'circle', fill: '#F59E0B', stroke: OUTLINE, cx: -14, cy: 0, r: 15 },
        { shape: 'circle', fill: '#F59E0B', stroke: OUTLINE, cx: 6, cy: 2, r: 14 },
        { shape: 'ellipse', fill: '#F59E0B', stroke: OUTLINE, cx: -4, cy: 16, rx: 28, ry: 14 },
        // Saddle rug
        { shape: 'rect', fill: '#EF4444', stroke: OUTLINE, cx: -4, cy: 10, w: 22, h: 12, cornerRadius: 3 },
        // Curved neck & head
        { shape: 'polygon', fill: '#F59E0B', stroke: OUTLINE, points: [[18, 12], [32, -22], [42, -20], [26, 20]] },
        { shape: 'ellipse', fill: '#F59E0B', stroke: OUTLINE, cx: 40, cy: -22, rx: 12, ry: 8 },
        { shape: 'circle', fill: OUTLINE, cx: 43, cy: -24, r: 2 },
      ];

    case 'penguin':
      return [
        { shape: 'ellipse', fill: '#F97316', stroke: OUTLINE, cx: -12, cy: 44, rx: 10, ry: 5 },
        { shape: 'ellipse', fill: '#F97316', stroke: OUTLINE, cx: 12, cy: 44, rx: 10, ry: 5 },
        // Flippers
        { shape: 'ellipse', fill: '#1E293B', stroke: OUTLINE, cx: -28, cy: 12, rx: 8, ry: 20, rotation: 22 },
        { shape: 'ellipse', fill: '#1E293B', stroke: OUTLINE, cx: 28, cy: 12, rx: 8, ry: 20, rotation: -22 },
        // Torso & head
        { shape: 'ellipse', fill: '#1E293B', stroke: OUTLINE, cx: 0, cy: 10, rx: 26, ry: 34 },
        { shape: 'circle', fill: '#1E293B', stroke: OUTLINE, cx: 0, cy: -24, r: 20 },
        // White belly & face bib
        { shape: 'ellipse', fill: '#FFFFFF', cx: 0, cy: 14, rx: 18, ry: 24 },
        { shape: 'circle', fill: '#FFFFFF', cx: -7, cy: -24, r: 7 },
        { shape: 'circle', fill: '#FFFFFF', cx: 7, cy: -24, r: 7 },
        { shape: 'circle', fill: OUTLINE, cx: -7, cy: -25, r: 3 },
        { shape: 'circle', fill: OUTLINE, cx: 7, cy: -25, r: 3 },
        { shape: 'triangle', fill: '#F97316', stroke: OUTLINE, points: [[-6, -18], [6, -18], [0, -10]] },
      ];

    case 'owl':
      return [
        { shape: 'ellipse', fill: '#92400E', stroke: OUTLINE, cx: -24, cy: 8, rx: 10, ry: 20, rotation: 15 },
        { shape: 'ellipse', fill: '#92400E', stroke: OUTLINE, cx: 24, cy: 8, rx: 10, ry: 20, rotation: -15 },
        { shape: 'ellipse', fill: '#B45309', stroke: OUTLINE, cx: 0, cy: 10, rx: 26, ry: 30 },
        { shape: 'ellipse', fill: '#FEF3C7', cx: 0, cy: 18, rx: 16, ry: 18 },
        // Ear tufts
        { shape: 'triangle', fill: '#78350F', stroke: OUTLINE, points: [[-22, -26], [-28, -42], [-10, -30]] },
        { shape: 'triangle', fill: '#78350F', stroke: OUTLINE, points: [[22, -26], [28, -42], [10, -30]] },
        { shape: 'circle', fill: '#B45309', stroke: OUTLINE, cx: 0, cy: -18, r: 22 },
        // Huge owl eyes
        { shape: 'circle', fill: '#FACC15', stroke: OUTLINE, cx: -9, cy: -20, r: 9 },
        { shape: 'circle', fill: '#FACC15', stroke: OUTLINE, cx: 9, cy: -20, r: 9 },
        { shape: 'circle', fill: OUTLINE, cx: -9, cy: -20, r: 4.5 },
        { shape: 'circle', fill: OUTLINE, cx: 9, cy: -20, r: 4.5 },
        { shape: 'circle', fill: '#FFFFFF', cx: -10.5, cy: -21.5, r: 1.5 },
        { shape: 'circle', fill: '#FFFFFF', cx: 7.5, cy: -21.5, r: 1.5 },
        { shape: 'triangle', fill: '#F97316', stroke: OUTLINE, points: [[-4, -14], [4, -14], [0, -6]] },
      ];

    case 'eagle':
      return [
        // Spread wings
        { shape: 'polygon', fill: '#78350F', stroke: OUTLINE, points: [[-6, -4], [-54, -26], [-48, 2], [-10, 8]] },
        { shape: 'polygon', fill: '#78350F', stroke: OUTLINE, points: [[6, -4], [54, -26], [48, 2], [10, 8]] },
        // Fanned white tail
        { shape: 'triangle', fill: '#F8FAFC', stroke: OUTLINE, points: [[-10, 18], [0, 42], [10, 18]] },
        // Body
        { shape: 'ellipse', fill: '#92400E', stroke: OUTLINE, cx: 0, cy: 6, rx: 14, ry: 20 },
        // White bald-eagle head & hooked golden beak
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 0, cy: -16, r: 12 },
        { shape: 'triangle', fill: '#FACC15', stroke: OUTLINE, points: [[8, -19], [20, -14], [8, -11]] },
        { shape: 'circle', fill: OUTLINE, cx: 4, cy: -18, r: 2.2 },
      ];

    case 'flamingo':
      return [
        { shape: 'line', stroke: '#F97316', strokeWidth: 2.5, x1: -2, y1: 18, x2: -2, y2: 48 },
        { shape: 'line', stroke: '#F97316', strokeWidth: 2.5, x1: 6, y1: 18, x2: 14, y2: 34 },
        { shape: 'ellipse', fill: '#F472B6', stroke: OUTLINE, cx: -4, cy: 10, rx: 22, ry: 14 },
        { shape: 'ellipse', fill: '#EC4899', stroke: OUTLINE, cx: -6, cy: 10, rx: 14, ry: 8 },
        { shape: 'polygon', fill: '#F472B6', stroke: OUTLINE, points: [[12, 8], [22, -28], [28, -26], [18, 12]] },
        { shape: 'circle', fill: '#F472B6', stroke: OUTLINE, cx: 24, cy: -28, r: 7.5 },
        { shape: 'triangle', fill: '#1E293B', stroke: OUTLINE, points: [[29, -30], [40, -24], [32, -20]] },
        { shape: 'circle', fill: OUTLINE, cx: 26, cy: -30, r: 1.8 },
      ];

    case 'butterfly':
      return [
        // Upper wings
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: -24, cy: -10, rx: 22, ry: 18, rotation: -22 },
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 24, cy: -10, rx: 22, ry: 18, rotation: 22 },
        // Lower wings
        { shape: 'ellipse', fill: a, stroke: OUTLINE, cx: -18, cy: 16, rx: 15, ry: 13, rotation: 24 },
        { shape: 'ellipse', fill: a, stroke: OUTLINE, cx: 18, cy: 16, rx: 15, ry: 13, rotation: -24 },
        // Wing spots
        { shape: 'circle', fill: '#FFFFFF', cx: -28, cy: -12, r: 5 },
        { shape: 'circle', fill: '#FFFFFF', cx: 28, cy: -12, r: 5 },
        // Body & antennae
        { shape: 'ellipse', fill: '#1E293B', stroke: OUTLINE, cx: 0, cy: 4, rx: 5, ry: 22 },
        { shape: 'line', stroke: OUTLINE, strokeWidth: 2, x1: -2, y1: -18, x2: -10, y2: -34 },
        { shape: 'line', stroke: OUTLINE, strokeWidth: 2, x1: 2, y1: -18, x2: 10, y2: -34 },
        { shape: 'circle', fill: a, cx: -10, cy: -34, r: 2.5 },
        { shape: 'circle', fill: a, cx: 10, cy: -34, r: 2.5 },
      ];

    case 'bee':
      return [
        { shape: 'ellipse', fill: '#E0F2FE', stroke: OUTLINE, cx: -6, cy: -22, rx: 14, ry: 18, rotation: -20, opacity: 0.85 },
        { shape: 'ellipse', fill: '#E0F2FE', stroke: OUTLINE, cx: 8, cy: -22, rx: 14, ry: 18, rotation: 20, opacity: 0.85 },
        { shape: 'ellipse', fill: '#FACC15', stroke: OUTLINE, cx: 0, cy: 4, rx: 28, ry: 18 },
        { shape: 'rect', fill: '#1E293B', cx: -8, cy: 4, w: 7, h: 32, cornerRadius: 2 },
        { shape: 'rect', fill: '#1E293B', cx: 6, cy: 4, w: 7, h: 34, cornerRadius: 2 },
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 18, cy: 0, r: 5 },
        { shape: 'circle', fill: OUTLINE, cx: 19, cy: 0, r: 2.5 },
        { shape: 'triangle', fill: '#1E293B', points: [[-28, 2], [-38, 4], [-28, 8]] },
      ];

    case 'whale':
      return [
        // Water spout
        { shape: 'arc', stroke: '#7DD3FC', strokeWidth: 3.5, cx: 12, cy: -26, r: 14, startAngle: 200, endAngle: 330 },
        { shape: 'arc', stroke: '#BAE6FD', strokeWidth: 3.5, cx: 24, cy: -26, r: 14, startAngle: 210, endAngle: 340 },
        // Tail fluke
        { shape: 'polygon', fill: '#0369A1', stroke: OUTLINE, points: [[-38, 4], [-60, -14], [-52, 4], [-60, 20]] },
        // Huge streamlined whale body
        { shape: 'ellipse', fill: '#0284C7', stroke: OUTLINE, cx: 4, cy: 6, rx: 44, ry: 22 },
        // Grooved pale belly
        { shape: 'ellipse', fill: '#E0F2FE', cx: 8, cy: 18, rx: 34, ry: 9 },
        // Pectoral fin
        { shape: 'ellipse', fill: '#0369A1', stroke: OUTLINE, cx: 4, cy: 20, rx: 14, ry: 6, rotation: 25 },
        // Eye & friendly smile
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 30, cy: 0, r: 4.5 },
        { shape: 'circle', fill: OUTLINE, cx: 31, cy: 0, r: 2.2 },
      ];

    case 'shark':
      return [
        // Dorsal fin
        { shape: 'triangle', fill: '#475569', stroke: OUTLINE, points: [[-6, -16], [8, -42], [18, -14]] },
        // Tail fin
        { shape: 'triangle', fill: '#475569', stroke: OUTLINE, points: [[-38, 0], [-60, -22], [-56, 20]] },
        // Torso
        { shape: 'ellipse', fill: '#64748B', stroke: OUTLINE, cx: 2, cy: 0, rx: 44, ry: 18 },
        { shape: 'ellipse', fill: '#F1F5F9', cx: 8, cy: 9, rx: 32, ry: 8 },
        // Gills
        { shape: 'line', stroke: OUTLINE, strokeWidth: 2, x1: 18, y1: -4, x2: 18, y2: 6 },
        { shape: 'line', stroke: OUTLINE, strokeWidth: 2, x1: 23, y1: -4, x2: 23, y2: 6 },
        // Eye & teeth
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 32, cy: -5, r: 4 },
        { shape: 'circle', fill: OUTLINE, cx: 33, cy: -5, r: 2 },
        { shape: 'polygon', fill: '#FFFFFF', stroke: OUTLINE, points: [[28, 7], [42, 4], [40, 11], [28, 11]] },
      ];

    case 'octopus':
      return [
        // Curling tentacles
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: -34, cy: 28, rx: 16, ry: 7, rotation: -35 },
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: -18, cy: 36, rx: 7, ry: 16, rotation: 15 },
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 0, cy: 38, rx: 7, ry: 17 },
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 18, cy: 36, rx: 7, ry: 16, rotation: -15 },
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 34, cy: 28, rx: 16, ry: 7, rotation: 35 },
        // Bulbous mantle head
        { shape: 'circle', fill: p, stroke: OUTLINE, cx: 0, cy: -4, r: 26 },
        { shape: 'ellipse', fill: d, cx: -8, cy: -16, rx: 7, ry: 5, opacity: 0.45 },
        // Big expressive eyes
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: -9, cy: 0, r: 6.5 },
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 9, cy: 0, r: 6.5 },
        { shape: 'circle', fill: OUTLINE, cx: -8, cy: 0, r: 3 },
        { shape: 'circle', fill: OUTLINE, cx: 10, cy: 0, r: 3 },
      ];

    case 'crab':
      return [
        // Legs
        { shape: 'line', stroke: '#DC2626', strokeWidth: 4, x1: -20, y1: 12, x2: -40, y2: 26 },
        { shape: 'line', stroke: '#DC2626', strokeWidth: 4, x1: -18, y1: 20, x2: -36, y2: 36 },
        { shape: 'line', stroke: '#DC2626', strokeWidth: 4, x1: 20, y1: 12, x2: 40, y2: 26 },
        { shape: 'line', stroke: '#DC2626', strokeWidth: 4, x1: 18, y1: 20, x2: 36, y2: 36 },
        // Pincers
        { shape: 'circle', fill: '#EF4444', stroke: OUTLINE, cx: -32, cy: -16, r: 12 },
        { shape: 'triangle', fill: '#1E293B', points: [[-34, -28], [-28, -16], [-24, -28]] },
        { shape: 'circle', fill: '#EF4444', stroke: OUTLINE, cx: 32, cy: -16, r: 12 },
        { shape: 'triangle', fill: '#1E293B', points: [[34, -28], [28, -16], [24, -28]] },
        // Carapace shell
        { shape: 'ellipse', fill: '#EF4444', stroke: OUTLINE, cx: 0, cy: 12, rx: 28, ry: 20 },
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: -9, cy: -8, r: 5.5 },
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 9, cy: -8, r: 5.5 },
        { shape: 'circle', fill: OUTLINE, cx: -9, cy: -8, r: 2.8 },
        { shape: 'circle', fill: OUTLINE, cx: 9, cy: -8, r: 2.8 },
      ];

    case 'turtle':
      return [
        { shape: 'ellipse', fill: '#10B981', stroke: OUTLINE, cx: -22, cy: 22, rx: 14, ry: 7, rotation: -25 },
        { shape: 'ellipse', fill: '#10B981', stroke: OUTLINE, cx: 20, cy: 22, rx: 14, ry: 7, rotation: 25 },
        { shape: 'ellipse', fill: '#10B981', stroke: OUTLINE, cx: 34, cy: 4, rx: 13, ry: 10 },
        { shape: 'circle', fill: OUTLINE, cx: 38, cy: 2, r: 2.2 },
        // Domed patterned shell
        { shape: 'ellipse', fill: '#047857', stroke: OUTLINE, cx: 0, cy: 6, rx: 32, ry: 22 },
        { shape: 'ellipse', fill: '#34D399', stroke: OUTLINE, cx: -6, cy: 4, rx: 11, ry: 9 },
        { shape: 'ellipse', fill: '#34D399', stroke: OUTLINE, cx: 12, cy: 4, rx: 10, ry: 8 },
      ];

    case 'dragon':
      return [
        // Bat wings
        { shape: 'polygon', fill: a, stroke: OUTLINE, points: [[-6, -4], [-42, -38], [-54, -10], [-14, 10]] },
        { shape: 'polygon', fill: s, stroke: OUTLINE, points: [[0, -6], [-24, -44], [-34, -20], [-8, 8]] },
        // Flame breath
        { shape: 'polygon', fill: '#F97316', points: [[44, -18], [68, -28], [62, -14], [68, -4], [44, -10]], opacity: 0.9 },
        // Tail & body
        { shape: 'polygon', fill: p, stroke: OUTLINE, points: [[-22, 16], [-56, 26], [-48, 34], [-14, 28]] },
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: -4, cy: 16, rx: 28, ry: 18 },
        // Neck, horned dragon head
        { shape: 'polygon', fill: p, stroke: OUTLINE, points: [[12, 8], [26, -24], [38, -20], [24, 16]] },
        { shape: 'triangle', fill: '#FACC15', stroke: OUTLINE, points: [[24, -26], [18, -42], [30, -28]] },
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 34, cy: -18, rx: 16, ry: 10 },
        { shape: 'circle', fill: '#FEF08A', stroke: OUTLINE, cx: 36, cy: -21, r: 3.5 },
      ];

    case 'unicorn':
      return [
        { shape: 'rect', fill: '#F8FAFC', stroke: OUTLINE, cx: -18, cy: 32, w: 9, h: 24, cornerRadius: 3 },
        { shape: 'rect', fill: '#F8FAFC', stroke: OUTLINE, cx: 12, cy: 32, w: 9, h: 24, cornerRadius: 3 },
        // Rainbow tail
        { shape: 'ellipse', fill: '#F472B6', stroke: OUTLINE, cx: -36, cy: 12, rx: 14, ry: 8, rotation: -35 },
        { shape: 'ellipse', fill: '#38BDF8', cx: -34, cy: 17, rx: 12, ry: 6, rotation: -25 },
        { shape: 'ellipse', fill: '#FFFFFF', stroke: OUTLINE, cx: -4, cy: 12, rx: 26, ry: 16 },
        // Rainbow mane
        { shape: 'ellipse', fill: '#A855F7', stroke: OUTLINE, cx: 12, cy: -12, rx: 10, ry: 16, rotation: -22 },
        { shape: 'polygon', fill: '#FFFFFF', stroke: OUTLINE, points: [[12, 8], [20, -26], [30, -22], [22, 14]] },
        { shape: 'ellipse', fill: '#FFFFFF', stroke: OUTLINE, cx: 30, cy: -22, rx: 13, ry: 8.5 },
        // Golden spiral horn
        { shape: 'triangle', fill: '#FACC15', stroke: OUTLINE, points: [[28, -28], [40, -48], [34, -24]] },
        { shape: 'circle', fill: OUTLINE, cx: 32, cy: -24, r: 2 },
      ];

    case 'submarine':
      return [
        // Conning tower & brass periscope
        { shape: 'line', stroke: '#FACC15', strokeWidth: 3.5, x1: 2, y1: -28, x2: 2, y2: -44 },
        { shape: 'line', stroke: '#FACC15', strokeWidth: 3.5, x1: 2, y1: -44, x2: 12, y2: -44 },
        { shape: 'rect', fill: p, stroke: OUTLINE, cx: 0, cy: -22, w: 24, h: 18, cornerRadius: 5 },
        // Propeller
        { shape: 'rect', fill: '#94A3B8', stroke: OUTLINE, cx: -52, cy: 4, w: 8, h: 24, cornerRadius: 3 },
        // Streamlined hull
        { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 0, cy: 4, rx: 48, ry: 20 },
        { shape: 'rect', fill: s, cx: 0, cy: 14, w: 68, h: 5, cornerRadius: 2 },
        // Glowing portholes
        { shape: 'circle', fill: '#BAE6FD', stroke: OUTLINE, cx: -18, cy: 2, r: 7 },
        { shape: 'circle', fill: '#BAE6FD', stroke: OUTLINE, cx: 2, cy: 2, r: 7 },
        { shape: 'circle', fill: '#BAE6FD', stroke: OUTLINE, cx: 22, cy: 2, r: 7 },
      ];

    case 'bullet_train':
      return [
        // Elevated track rail
        { shape: 'rect', fill: '#475569', stroke: OUTLINE, cx: 0, cy: 28, w: 112, h: 7, cornerRadius: 2 },
        // Sleek aerodynamic wedge nose & body
        { shape: 'polygon', fill: '#F8FAFC', stroke: OUTLINE, points: [[-54, 22], [-54, -8], [18, -8], [56, 16], [52, 22]] },
        // Accent stripe
        { shape: 'polygon', fill: p, points: [[-53, 12], [50, 12], [54, 17], [-53, 17]] },
        // Cockpit windshield & passenger windows
        { shape: 'polygon', fill: '#0F172A', points: [[16, -5], [38, 6], [20, 6]] },
        { shape: 'rect', fill: '#38BDF8', stroke: OUTLINE, cx: -38, cy: 2, w: 14, h: 8, cornerRadius: 2 },
        { shape: 'rect', fill: '#38BDF8', stroke: OUTLINE, cx: -18, cy: 2, w: 14, h: 8, cornerRadius: 2 },
        { shape: 'rect', fill: '#38BDF8', stroke: OUTLINE, cx: 2, cy: 2, w: 14, h: 8, cornerRadius: 2 },
      ];

    case 'hot_air_balloon':
      return [
        { shape: 'line', stroke: '#92400E', strokeWidth: 2, x1: -10, y1: 12, x2: -8, y2: 34 },
        { shape: 'line', stroke: '#92400E', strokeWidth: 2, x1: 10, y1: 12, x2: 8, y2: 34 },
        { shape: 'rect', fill: '#B45309', stroke: OUTLINE, cx: 0, cy: 40, w: 20, h: 14, cornerRadius: 3 },
        { shape: 'circle', fill: p, stroke: OUTLINE, cx: 0, cy: -14, r: 34 },
        { shape: 'ellipse', fill: a, stroke: OUTLINE, cx: 0, cy: -14, rx: 16, ry: 34 },
        { shape: 'rect', fill: s, stroke: OUTLINE, cx: 0, cy: 14, w: 22, h: 6, cornerRadius: 2 },
      ];

    case 'rover':
      return [
        { shape: 'line', stroke: '#94A3B8', strokeWidth: 3, x1: 18, y1: -2, x2: 20, y2: -32 },
        { shape: 'rect', fill: '#E2E8F0', stroke: OUTLINE, cx: 22, cy: -34, w: 18, h: 10, cornerRadius: 3 },
        { shape: 'circle', fill: '#38BDF8', stroke: OUTLINE, cx: 26, cy: -34, r: 3.5 },
        // Solar wing & chassis
        { shape: 'rect', fill: '#1D4ED8', stroke: OUTLINE, cx: -10, cy: 0, w: 38, h: 8, cornerRadius: 2 },
        { shape: 'rect', fill: '#F8FAFC', stroke: OUTLINE, cx: 0, cy: 12, w: 54, h: 18, cornerRadius: 4 },
        { shape: 'rect', fill: '#F59E0B', stroke: OUTLINE, cx: -6, cy: 12, w: 24, h: 10, cornerRadius: 2 },
        // 3 rugged wheels
        { shape: 'circle', fill: '#1E293B', stroke: OUTLINE, cx: -24, cy: 30, r: 10 },
        { shape: 'circle', fill: '#94A3B8', cx: -24, cy: 30, r: 4 },
        { shape: 'circle', fill: '#1E293B', stroke: OUTLINE, cx: 0, cy: 30, r: 10 },
        { shape: 'circle', fill: '#94A3B8', cx: 0, cy: 30, r: 4 },
        { shape: 'circle', fill: '#1E293B', stroke: OUTLINE, cx: 24, cy: 30, r: 10 },
        { shape: 'circle', fill: '#94A3B8', cx: 24, cy: 30, r: 4 },
      ];

    case 'drone':
      return [
        { shape: 'line', stroke: '#475569', strokeWidth: 4, x1: -36, y1: -12, x2: 36, y2: 12 },
        { shape: 'line', stroke: '#475569', strokeWidth: 4, x1: 36, y1: -12, x2: -36, y2: 12 },
        { shape: 'ellipse', fill: '#38BDF8', stroke: OUTLINE, cx: -36, cy: -14, rx: 14, ry: 4, opacity: 0.7 },
        { shape: 'ellipse', fill: '#38BDF8', stroke: OUTLINE, cx: 36, cy: -14, rx: 14, ry: 4, opacity: 0.7 },
        { shape: 'ellipse', fill: '#38BDF8', stroke: OUTLINE, cx: -36, cy: 14, rx: 14, ry: 4, opacity: 0.7 },
        { shape: 'ellipse', fill: '#38BDF8', stroke: OUTLINE, cx: 36, cy: 14, rx: 14, ry: 4, opacity: 0.7 },
        { shape: 'ellipse', fill: '#F8FAFC', stroke: OUTLINE, cx: 0, cy: 0, rx: 20, ry: 12 },
        { shape: 'circle', fill: '#0F172A', stroke: OUTLINE, cx: 0, cy: 14, r: 8 },
        { shape: 'circle', fill: '#38BDF8', cx: 0, cy: 14, r: 4 },
      ];

    case 'satellite':
      return [
        // Solar wings
        { shape: 'rect', fill: '#1D4ED8', stroke: OUTLINE, cx: -36, cy: 0, w: 38, h: 24, rotation: -12, cornerRadius: 2 },
        { shape: 'rect', fill: '#1D4ED8', stroke: OUTLINE, cx: 36, cy: 0, w: 38, h: 24, rotation: -12, cornerRadius: 2 },
        { shape: 'line', stroke: '#93C5FD', strokeWidth: 1.5, x1: -50, y1: 0, x2: -20, y2: 0 },
        { shape: 'line', stroke: '#93C5FD', strokeWidth: 1.5, x1: 20, y1: 0, x2: 50, y2: 0 },
        // Foil satellite body + dish
        { shape: 'rect', fill: '#FACC15', stroke: OUTLINE, cx: 0, cy: 0, w: 24, h: 28, cornerRadius: 4 },
        { shape: 'arc', fill: '#E2E8F0', stroke: OUTLINE, cx: 0, cy: 22, r: 14, startAngle: 0, endAngle: 180 },
        { shape: 'line', stroke: OUTLINE, strokeWidth: 2, x1: 0, y1: 22, x2: 0, y2: 34 },
      ];

    case 'telescope':
      return [
        { shape: 'line', stroke: '#78350F', strokeWidth: 4, x1: 0, y1: 4, x2: -26, y2: 46 },
        { shape: 'line', stroke: '#78350F', strokeWidth: 4, x1: 0, y1: 4, x2: 26, y2: 46 },
        { shape: 'line', stroke: '#78350F', strokeWidth: 4, x1: 0, y1: 4, x2: 0, y2: 46 },
        { shape: 'rect', fill: '#E2E8F0', stroke: OUTLINE, cx: 0, cy: -12, w: 66, h: 18, rotation: -28, cornerRadius: 4 },
        { shape: 'rect', fill: '#FACC15', stroke: OUTLINE, cx: 22, cy: -24, w: 10, h: 22, rotation: -28, cornerRadius: 2 },
        { shape: 'circle', fill: '#38BDF8', stroke: OUTLINE, cx: 28, cy: -27, r: 7 },
      ];

    case 'planet_ringed':
      return [
        { shape: 'arc', stroke: a, strokeWidth: 7, cx: 0, cy: 0, rx: 56, ry: 14, startAngle: 180, endAngle: 360, rotation: -18 },
        { shape: 'circle', fill: p, stroke: OUTLINE, cx: 0, cy: 0, r: 30 },
        { shape: 'ellipse', fill: d, cx: 0, cy: -8, rx: 25, ry: 4, opacity: 0.45 },
        { shape: 'ellipse', fill: s, cx: 0, cy: 8, rx: 24, ry: 5, opacity: 0.4 },
        { shape: 'arc', stroke: a, strokeWidth: 7, cx: 0, cy: 0, rx: 56, ry: 14, startAngle: 0, endAngle: 180, rotation: -18 },
      ];

    case 'comet':
      return [
        { shape: 'polygon', fill: '#38BDF8', points: [[-56, -24], [14, -10], [8, 16]], opacity: 0.65 },
        { shape: 'polygon', fill: '#FACC15', points: [[-38, -14], [12, -8], [8, 12]], opacity: 0.8 },
        { shape: 'circle', fill: '#E2E8F0', stroke: OUTLINE, cx: 18, cy: 2, r: 20 },
        { shape: 'circle', fill: '#94A3B8', cx: 12, cy: -4, r: 5 },
        { shape: 'circle', fill: '#94A3B8', cx: 24, cy: 8, r: 4 },
      ];

    case 'dna_helix':
      return [
        { shape: 'line', stroke: '#FACC15', strokeWidth: 3, x1: -14, y1: -34, x2: 14, y2: -34 },
        { shape: 'line', stroke: '#10B981', strokeWidth: 3, x1: -16, y1: -16, x2: 16, y2: -16 },
        { shape: 'line', stroke: '#F472B6', strokeWidth: 3, x1: -16, y1: 16, x2: 16, y2: 16 },
        { shape: 'line', stroke: '#38BDF8', strokeWidth: 3, x1: -14, y1: 34, x2: 14, y2: 34 },
        { shape: 'ellipse', fill: 'none', stroke: '#38BDF8', strokeWidth: 4.5, cx: 0, cy: -22, rx: 18, ry: 22 },
        { shape: 'ellipse', fill: 'none', stroke: '#EC4899', strokeWidth: 4.5, cx: 0, cy: 22, rx: 18, ry: 22 },
      ];

    case 'atom':
      return [
        { shape: 'ellipse', fill: 'none', stroke: '#38BDF8', strokeWidth: 3, cx: 0, cy: 0, rx: 46, ry: 16, rotation: 30 },
        { shape: 'ellipse', fill: 'none', stroke: '#A855F7', strokeWidth: 3, cx: 0, cy: 0, rx: 46, ry: 16, rotation: -30 },
        { shape: 'ellipse', fill: 'none', stroke: '#10B981', strokeWidth: 3, cx: 0, cy: 0, rx: 46, ry: 16, rotation: 90 },
        { shape: 'circle', fill: '#FACC15', stroke: OUTLINE, cx: 0, cy: 0, r: 10 },
        { shape: 'circle', fill: '#38BDF8', cx: 36, cy: 18, r: 4 },
        { shape: 'circle', fill: '#A855F7', cx: -36, cy: 18, r: 4 },
      ];

    case 'computer_ai':
      return [
        { shape: 'rect', fill: '#475569', stroke: OUTLINE, cx: 0, cy: 32, w: 18, h: 16, cornerRadius: 2 },
        { shape: 'rect', fill: '#94A3B8', stroke: OUTLINE, cx: 0, cy: 42, w: 46, h: 7, cornerRadius: 3 },
        { shape: 'rect', fill: '#1E293B', stroke: OUTLINE, cx: 0, cy: 0, w: 86, h: 54, cornerRadius: 6 },
        { shape: 'rect', fill: '#0EA5E9', cx: 0, cy: 0, w: 74, h: 42, cornerRadius: 4, opacity: 0.9 },
        { shape: 'circle', fill: '#FFFFFF', cx: 0, cy: 0, r: 12, opacity: 0.85 },
        { shape: 'circle', fill: '#6366F1', cx: 0, cy: 0, r: 6 },
        { shape: 'line', stroke: '#FDE047', strokeWidth: 2, x1: -26, y1: 0, x2: -12, y2: 0 },
        { shape: 'line', stroke: '#FDE047', strokeWidth: 2, x1: 12, y1: 0, x2: 26, y2: 0 },
      ];

    case 'camera':
      return [
        { shape: 'rect', fill: '#334155', stroke: OUTLINE, cx: -16, cy: -24, w: 22, h: 10, cornerRadius: 3 },
        { shape: 'rect', fill: '#1E293B', stroke: OUTLINE, cx: 0, cy: 2, w: 78, h: 46, cornerRadius: 8 },
        { shape: 'circle', fill: '#94A3B8', stroke: OUTLINE, cx: 2, cy: 4, r: 18 },
        { shape: 'circle', fill: '#0F172A', stroke: OUTLINE, cx: 2, cy: 4, r: 13 },
        { shape: 'circle', fill: '#38BDF8', cx: 2, cy: 4, r: 8 },
        { shape: 'circle', fill: '#FFFFFF', cx: -2, cy: 0, r: 3 },
        { shape: 'circle', fill: '#EF4444', cx: 28, cy: -12, r: 4 },
      ];

    case 'guitar':
      return [
        { shape: 'rect', fill: '#78350F', stroke: OUTLINE, cx: 18, cy: -18, w: 12, h: 46, rotation: 38, cornerRadius: 3 },
        { shape: 'circle', fill: '#D97706', stroke: OUTLINE, cx: -14, cy: 14, rx: 22, ry: 22, r: 24 },
        { shape: 'circle', fill: '#F59E0B', stroke: OUTLINE, cx: 2, cy: 0, r: 17 },
        { shape: 'circle', fill: '#1E293B', stroke: '#FDE047', strokeWidth: 2, cx: -2, cy: 2, r: 8 },
        { shape: 'rect', fill: '#1E293B', cx: -18, cy: 18, w: 14, h: 6, rotation: 38, cornerRadius: 2 },
      ];

    case 'volcano':
      return [
        // Smoke & ash plumes
        { shape: 'circle', fill: '#94A3B8', cx: -8, cy: -38, r: 12, opacity: 0.75 },
        { shape: 'circle', fill: '#CBD5E1', cx: 8, cy: -46, r: 14, opacity: 0.7 },
        // Lava bursts
        { shape: 'circle', fill: '#F97316', cx: -12, cy: -24, r: 5 },
        { shape: 'circle', fill: '#FACC15', cx: 10, cy: -28, r: 4 },
        // Craggy volcano cone
        { shape: 'polygon', fill: '#475569', stroke: OUTLINE, points: [[-56, 46], [-16, -18], [16, -18], [56, 46]] },
        // Magma crater & flowing lava river
        { shape: 'ellipse', fill: '#EF4444', stroke: OUTLINE, cx: 0, cy: -18, rx: 16, ry: 5 },
        { shape: 'polygon', fill: '#F97316', points: [[-6, -16], [6, -16], [14, 34], [-2, 20], [-10, 40]] },
      ];

    case 'waterfall':
      return [
        { shape: 'rect', fill: '#64748B', stroke: OUTLINE, cx: -30, cy: 4, w: 40, h: 76, cornerRadius: 4 },
        { shape: 'rect', fill: '#64748B', stroke: OUTLINE, cx: 30, cy: 4, w: 40, h: 76, cornerRadius: 4 },
        { shape: 'rect', fill: '#38BDF8', stroke: OUTLINE, cx: 0, cy: 4, w: 32, h: 76, cornerRadius: 4 },
        { shape: 'line', stroke: '#FFFFFF', strokeWidth: 3, x1: -8, y1: -28, x2: -8, y2: 34 },
        { shape: 'line', stroke: '#FFFFFF', strokeWidth: 3, x1: 6, y1: -22, x2: 6, y2: 36 },
        { shape: 'ellipse', fill: '#BAE6FD', stroke: OUTLINE, cx: 0, cy: 42, rx: 42, ry: 10 },
      ];

    case 'cactus':
      return [
        { shape: 'rect', fill: '#16A34A', stroke: OUTLINE, cx: -22, cy: -2, w: 14, h: 28, cornerRadius: 7 },
        { shape: 'rect', fill: '#16A34A', stroke: OUTLINE, cx: -12, cy: 8, w: 22, h: 12, cornerRadius: 5 },
        { shape: 'rect', fill: '#16A34A', stroke: OUTLINE, cx: 22, cy: -8, w: 14, h: 28, cornerRadius: 7 },
        { shape: 'rect', fill: '#16A34A', stroke: OUTLINE, cx: 12, cy: 2, w: 22, h: 12, cornerRadius: 5 },
        { shape: 'rect', fill: '#22C55E', stroke: OUTLINE, cx: 0, cy: 6, w: 20, h: 74, cornerRadius: 10 },
        { shape: 'circle', fill: '#F472B6', stroke: OUTLINE, cx: 0, cy: -34, r: 7 },
      ];

    case 'palm_tree':
      return [
        { shape: 'polygon', fill: '#92400E', stroke: OUTLINE, points: [[-8, 46], [-2, -14], [6, -14], [4, 46]] },
        { shape: 'ellipse', fill: '#16A34A', stroke: OUTLINE, cx: -26, cy: -18, rx: 24, ry: 8, rotation: -22 },
        { shape: 'ellipse', fill: '#22C55E', stroke: OUTLINE, cx: 26, cy: -18, rx: 24, ry: 8, rotation: 22 },
        { shape: 'ellipse', fill: '#22C55E', stroke: OUTLINE, cx: -18, cy: -32, rx: 20, ry: 8, rotation: 24 },
        { shape: 'ellipse', fill: '#16A34A', stroke: OUTLINE, cx: 18, cy: -32, rx: 20, ry: 8, rotation: -24 },
        { shape: 'circle', fill: '#78350F', stroke: OUTLINE, cx: -4, cy: -12, r: 5 },
        { shape: 'circle', fill: '#78350F', stroke: OUTLINE, cx: 5, cy: -11, r: 5 },
      ];

    case 'crystal':
      return [
        { shape: 'polygon', fill: s, stroke: OUTLINE, points: [[-36, 36], [-26, -16], [-12, -4], [-10, 36]] },
        { shape: 'polygon', fill: a, stroke: OUTLINE, points: [[12, 36], [20, -20], [36, -4], [32, 36]] },
        { shape: 'polygon', fill: p, stroke: OUTLINE, points: [[-18, 40], [-12, -32], [0, -48], [14, -30], [18, 40]] },
        { shape: 'polygon', fill: '#FFFFFF', points: [[-8, -26], [0, -42], [4, -22]], opacity: 0.55 },
      ];

    case 'crown':
      return [
        { shape: 'polygon', fill: '#FACC15', stroke: OUTLINE, points: [[-36, 18], [-42, -20], [-18, 2], [0, -30], [18, 2], [42, -20], [36, 18]] },
        { shape: 'rect', fill: '#F59E0B', stroke: OUTLINE, cx: 0, cy: 20, w: 72, h: 14, cornerRadius: 3 },
        { shape: 'circle', fill: '#EF4444', stroke: OUTLINE, cx: 0, cy: 20, r: 5 },
        { shape: 'circle', fill: '#38BDF8', stroke: OUTLINE, cx: -20, cy: 20, r: 4 },
        { shape: 'circle', fill: '#10B981', stroke: OUTLINE, cx: 20, cy: 20, r: 4 },
      ];

    case 'sword_shield':
      return [
        { shape: 'rect', fill: '#E2E8F0', stroke: OUTLINE, cx: 0, cy: -8, w: 12, h: 68, rotation: 35, cornerRadius: 3 },
        { shape: 'rect', fill: '#FACC15', stroke: OUTLINE, cx: -18, cy: 18, w: 28, h: 8, rotation: 35, cornerRadius: 2 },
        { shape: 'polygon', fill: p, stroke: OUTLINE, points: [[-26, -18], [26, -18], [24, 14], [0, 34], [-24, 14]] },
        { shape: 'polygon', fill: a, points: [[-14, -10], [14, -10], [12, 8], [0, 22], [-12, 8]] },
      ];

    case 'diya_lantern':
      return [
        { shape: 'circle', fill: '#FDE047', cx: 0, cy: -18, r: 24, opacity: 0.35 },
        { shape: 'ellipse', fill: '#F97316', stroke: OUTLINE, cx: 0, cy: -16, rx: 10, ry: 18 },
        { shape: 'ellipse', fill: '#FEF08A', cx: 0, cy: -12, rx: 5, ry: 10 },
        { shape: 'polygon', fill: '#B45309', stroke: OUTLINE, points: [[-34, 8], [34, 8], [22, 30], [-22, 30]] },
        { shape: 'ellipse', fill: '#F59E0B', stroke: OUTLINE, cx: 0, cy: 8, rx: 34, ry: 7 },
      ];

    case 'pizza':
      return [
        { shape: 'polygon', fill: '#FDE047', stroke: OUTLINE, points: [[-34, -22], [34, -22], [0, 38]] },
        { shape: 'ellipse', fill: '#D97706', stroke: OUTLINE, cx: 0, cy: -24, rx: 36, ry: 9 },
        { shape: 'circle', fill: '#EF4444', cx: -8, cy: -8, r: 5.5 },
        { shape: 'circle', fill: '#EF4444', cx: 10, cy: -6, r: 5.5 },
        { shape: 'circle', fill: '#EF4444', cx: 0, cy: 12, r: 5.5 },
      ];

    case 'ice_cream':
      return [
        { shape: 'triangle', fill: '#D97706', stroke: OUTLINE, points: [[-20, 0], [20, 0], [0, 44]] },
        { shape: 'circle', fill: '#F472B6', stroke: OUTLINE, cx: 0, cy: -10, r: 22 },
        { shape: 'circle', fill: '#FEF08A', stroke: OUTLINE, cx: 0, cy: -28, r: 16 },
        { shape: 'circle', fill: '#EF4444', stroke: OUTLINE, cx: 0, cy: -44, r: 5 },
      ];

    case 'book_magic':
      return [
        { shape: 'rect', fill: '#78350F', stroke: OUTLINE, cx: 0, cy: 4, w: 72, h: 48, cornerRadius: 5 },
        { shape: 'rect', fill: '#FEF3C7', stroke: OUTLINE, cx: -16, cy: 2, w: 30, h: 40, cornerRadius: 2 },
        { shape: 'rect', fill: '#FEF3C7', stroke: OUTLINE, cx: 16, cy: 2, w: 30, h: 40, cornerRadius: 2 },
        { shape: 'circle', fill: '#A855F7', cx: 0, cy: -26, r: 9, opacity: 0.7 },
        { shape: 'line', stroke: '#92400E', strokeWidth: 2, x1: -24, y1: -8, x2: -8, y2: -8 },
        { shape: 'line', stroke: '#92400E', strokeWidth: 2, x1: 8, y1: -8, x2: 24, y2: -8 },
      ];
  }

  // Trait-based procedural composition for genuinely unseen / niche / novel internet entities!
  const shapes: CustomShapePrimitive[] = [];

  if (traits.hasRing) {
    shapes.push({ shape: 'ellipse', fill: 'none', stroke: a, strokeWidth: 4, cx: 0, cy: 0, rx: 48, ry: 16, rotation: -15 });
  }
  if (traits.hasWings) {
    shapes.push(
      { shape: 'ellipse', fill: s, stroke: OUTLINE, cx: -28, cy: -6, rx: 22, ry: 11, rotation: -24 },
      { shape: 'ellipse', fill: s, stroke: OUTLINE, cx: 28, cy: -6, rx: 22, ry: 11, rotation: 24 }
    );
  }
  if (traits.hasLeaves) {
    shapes.push(
      { shape: 'ellipse', fill: '#10B981', stroke: OUTLINE, cx: -16, cy: -26, rx: 14, ry: 8, rotation: -25 },
      { shape: 'ellipse', fill: '#22C55E', stroke: OUTLINE, cx: 16, cy: -26, rx: 14, ry: 8, rotation: 25 }
    );
  }

  if (traits.hasTower) {
    shapes.push(
      { shape: 'rect', fill: s, stroke: OUTLINE, cx: 0, cy: 40, w: 66, h: 12, cornerRadius: 3 },
      { shape: 'polygon', fill: p, stroke: OUTLINE, points: [[-20, 34], [-12, -24], [12, -24], [20, 34]] },
      { shape: 'triangle', fill: a, stroke: OUTLINE, points: [[-14, -24], [0, -46], [14, -24]] },
      { shape: 'rect', fill: '#E0F2FE', stroke: OUTLINE, cx: 0, cy: -2, w: 10, h: 14, cornerRadius: 2 }
    );
  } else if (traits.hasDome) {
    shapes.push(
      { shape: 'rect', fill: s, stroke: OUTLINE, cx: 0, cy: 32, w: 72, h: 14, cornerRadius: 3 },
      { shape: 'rect', fill: p, stroke: OUTLINE, cx: 0, cy: 14, w: 56, h: 24, cornerRadius: 3 },
      { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 0, cy: -6, rx: 24, ry: 20 },
      { shape: 'circle', fill: a, stroke: OUTLINE, cx: 0, cy: -28, r: 4 }
    );
  } else if (traits.hasPyramid) {
    shapes.push(
      { shape: 'triangle', fill: p, stroke: OUTLINE, points: [[-46, 38], [0, -40], [46, 38]] },
      { shape: 'triangle', fill: s, stroke: OUTLINE, points: [[0, -40], [46, 38], [8, 38]] }
    );
  } else if (traits.hasScreen) {
    shapes.push(
      { shape: 'rect', fill: '#334155', stroke: OUTLINE, cx: 0, cy: 2, w: 74, h: 48, cornerRadius: 6 },
      { shape: 'rect', fill: p, cx: 0, cy: 2, w: 62, h: 36, cornerRadius: 4 },
      { shape: 'circle', fill: a, cx: 0, cy: 2, r: 10 },
      { shape: 'rect', fill: s, stroke: OUTLINE, cx: 0, cy: 34, w: 28, h: 10, cornerRadius: 3 }
    );
  } else if (traits.hasLens) {
    shapes.push(
      { shape: 'rect', fill: s, stroke: OUTLINE, cx: 0, cy: 4, w: 64, h: 36, cornerRadius: 8 },
      { shape: 'circle', fill: p, stroke: OUTLINE, cx: 0, cy: 4, r: 17 },
      { shape: 'circle', fill: '#E0F2FE', cx: 0, cy: 4, r: 9 },
      { shape: 'circle', fill: '#FFFFFF', cx: -3, cy: 1, r: 3 }
    );
  } else if (traits.hasTentacles) {
    shapes.push(
      { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: -20, cy: 26, rx: 7, ry: 18, rotation: 20 },
      { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 0, cy: 28, rx: 7, ry: 18 },
      { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 20, cy: 26, rx: 7, ry: 18, rotation: -20 },
      { shape: 'circle', fill: p, stroke: OUTLINE, cx: 0, cy: -4, r: 24 },
      { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: -8, cy: -4, r: 5 },
      { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 8, cy: -4, r: 5 },
      { shape: 'circle', fill: OUTLINE, cx: -8, cy: -4, r: 2.5 },
      { shape: 'circle', fill: OUTLINE, cx: 8, cy: -4, r: 2.5 }
    );
  } else if (traits.hasFins) {
    shapes.push(
      { shape: 'triangle', fill: s, stroke: OUTLINE, points: [[-34, 0], [-54, -18], [-54, 18]] },
      { shape: 'triangle', fill: s, stroke: OUTLINE, points: [[-2, -16], [10, -34], [18, -14]] },
      { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 0, cy: 0, rx: 38, ry: 18 },
      { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 20, cy: -4, r: 5 },
      { shape: 'circle', fill: OUTLINE, cx: 21, cy: -4, r: 2.5 }
    );
  } else {
    // Rich mechanical / creature / artifact core chassis
    if (traits.hasTail) {
      shapes.push({ shape: 'polygon', fill: s, stroke: OUTLINE, points: [[-22, 6], [-52, 16], [-46, 26], [-18, 18]] });
    }
    if (traits.hasLegs) {
      shapes.push(
        { shape: 'rect', fill: s, stroke: OUTLINE, cx: -14, cy: 28, w: 10, h: 20, cornerRadius: 3 },
        { shape: 'rect', fill: s, stroke: OUTLINE, cx: 14, cy: 28, w: 10, h: 20, cornerRadius: 3 }
      );
    }
    shapes.push(
      { shape: 'ellipse', fill: p, stroke: OUTLINE, cx: 0, cy: 2, rx: 30, ry: 22 },
      { shape: 'ellipse', fill: d, cx: -6, cy: -8, rx: 14, ry: 7, opacity: 0.35 }
    );
    if (traits.hasWheels) {
      shapes.push(
        { shape: 'circle', fill: '#1E293B', stroke: OUTLINE, cx: -18, cy: 22, r: 10 },
        { shape: 'circle', fill: '#1E293B', stroke: OUTLINE, cx: 18, cy: 22, r: 10 }
      );
    }
    if (traits.isLiving) {
      shapes.push(
        { shape: 'circle', fill: '#FFFFFF', stroke: OUTLINE, cx: 10, cy: -6, r: 5 },
        { shape: 'circle', fill: OUTLINE, cx: 11, cy: -6, r: 2.5 }
      );
    } else if (traits.hasWheels) {
      shapes.push(
        { shape: 'rect', fill: '#E0F2FE', stroke: OUTLINE, cx: 6, cy: -4, w: 18, h: 10, cornerRadius: 3 },
        { shape: 'circle', fill: a, stroke: OUTLINE, cx: 24, cy: 2, r: 3.5 }
      );
    } else if (traits.hasRing) {
      shapes.push(
        { shape: 'ellipse', fill: 'none', stroke: a, cx: 0, cy: 2, rx: 38, ry: 12, rotation: -14 }
      );
    } else {
      shapes.push(
        { shape: 'circle', fill: a, stroke: OUTLINE, cx: 0, cy: 2, r: 9 },
        { shape: 'circle', fill: d, cx: -2.5, cy: -0.5, r: 3, opacity: 0.7 }
      );
    }
  }

  if (traits.hasCrownOrHorns) {
    shapes.push({
      shape: 'polygon',
      fill: '#FACC15',
      stroke: OUTLINE,
      points: [[-14, -22], [-18, -36], [-4, -26], [0, -38], [4, -26], [18, -36], [14, -22]],
    });
  }
  if (traits.hasFlame) {
    shapes.push(
      { shape: 'ellipse', fill: '#F97316', stroke: OUTLINE, cx: 0, cy: -34, rx: 9, ry: 15 },
      { shape: 'ellipse', fill: '#FEF08A', cx: 0, cy: -31, rx: 4.5, ry: 8 }
    );
  }

  return shapes;
}
