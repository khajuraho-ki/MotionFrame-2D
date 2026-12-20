import type { IdleActionType, LayerKind, LayerProps, TrailEffectType } from '../../types/animation';

export type EntityRole = 'prop' | 'sky' | 'person';

export interface Entity {
  id: string;
  name: string;
  /** English, Hinglish and Devanagari spellings. */
  words: string[];
  role: EntityRole;
  /** Use an existing renderer kind… */
  kind?: LayerKind;
  props?: Partial<LayerProps>;
  /** …or a recipe from SHAPE_RECIPES (rendered as custom_shape). */
  shape?: string;
  size: number;
  y?: number;
  action?: IdleActionType;
  facesLeft?: boolean;
  /** Optional environment the entity implies (snowman → snow, cactus → desert, …). */
  env?: 'snow' | 'desert' | 'ocean';
}

const human = (id: string, name: string, words: string[], props: Partial<LayerProps>): Entity => ({
  id, name, words, role: 'person', kind: 'character_human', size: 22, y: 69,
  props: { skinColor: '#FDBA74', hairColor: '#1E1B4B', expression: 'happy', primaryColor: '#3B82F6', ...props },
});
const shape = (id: string, name: string, words: string[], size: number, extra: Partial<Entity> = {}): Entity =>
  ({ id, name, words, role: 'prop', shape: id, size, ...extra });

export const ENTITIES: Entity[] = [
  // ---------- People & professions (reuse existing human styles with new outfits) ----------
  human('security_guard', 'Security Guard', ['security guard', 'security officer', 'guard', 'chowkidar', 'chaukidar', 'सिक्योरिटी गार्ड', 'सुरक्षा गार्ड', 'चौकीदार', 'दरबान'], { style: 'police', primaryColor: '#1E3A8A', secondaryColor: '#0F172A', accentColor: '#FACC15', headAccessory: 'cap', expression: 'focused' }),
  human('firefighter', 'Firefighter', ['firefighter', 'fireman', 'fire fighter', 'damkalwala', 'दमकलकर्मी', 'फायरमैन', 'अग्निशमन'], { style: 'police', primaryColor: '#DC2626', secondaryColor: '#1E293B', accentColor: '#FACC15', headAccessory: 'cap' }),
  human('pilot', 'Pilot', ['pilot', 'paaylat', 'पायलट', 'विमान चालक'], { style: 'police', primaryColor: '#1E3A8A', secondaryColor: '#0F172A', accentColor: '#FACC15', headAccessory: 'cap' }),
  human('soldier', 'Soldier', ['soldier', 'jawan', 'sainik', 'जवान', 'सैनिक', 'फौजी'], { style: 'police', primaryColor: '#4D7C0F', secondaryColor: '#365314', accentColor: '#FACC15', headAccessory: 'cap', expression: 'focused' }),
  human('scientist', 'Scientist', ['scientist', 'vaigyanik', 'researcher', 'वैज्ञानिक'], { style: 'doctor', primaryColor: '#F8FAFC', accentColor: '#22C55E', headAccessory: 'glasses', heldItem: 'bottle' }),
  human('judge', 'Judge', ['judge', 'nyayadhish', 'jaj', 'जज', 'न्यायाधीश'], { style: 'gentleman', primaryColor: '#0F172A', secondaryColor: '#020617', accentColor: '#F8FAFC', expression: 'focused' }),
  human('painter', 'Painter', ['painter', 'artist', 'chitrakar', 'कलाकार', 'चित्रकार', 'पेंटर'], { style: 'boy', primaryColor: '#F97316', headAccessory: 'cap', heldItem: 'stick' }),
  human('shopkeeper', 'Shopkeeper', ['shopkeeper', 'dukandar', 'vendor', 'दुकानदार', 'दुकान वाला'], { style: 'gentleman', primaryColor: '#0F766E', secondaryColor: '#134E4A', accentColor: '#FACC15' }),
  human('mechanic', 'Mechanic', ['mechanic', 'mistri', 'plumber', 'electrician', 'carpenter', 'badhai', 'मिस्त्री', 'मैकेनिक', 'बढ़ई'], { style: 'farmer', primaryColor: '#2563EB', secondaryColor: '#1E3A8A', heldItem: 'hammer' }),
  human('postman', 'Postman', ['postman', 'dakiya', 'courier', 'delivery boy', 'डाकिया', 'पोस्टमैन'], { style: 'police', primaryColor: '#16A34A', secondaryColor: '#14532D', accentColor: '#FACC15', headAccessory: 'cap', heldItem: 'paper' }),
  human('student', 'Student', ['student', 'chhatra', 'vidyarthi', 'schoolboy', 'छात्र', 'विद्यार्थी'], { style: 'boy', primaryColor: '#38BDF8', secondaryColor: '#1E3A8A', heldItem: 'book' }),
  human('monk', 'Monk', ['monk', 'sadhu', 'saint', 'baba', 'पंडित', 'साधु', 'बाबा', 'संत'], { style: 'old_man', primaryColor: '#EA580C', secondaryColor: '#9A3412', hairColor: '#F8FAFC' }),
  human('bride', 'Bride', ['bride', 'dulhan', 'दुल्हन'], { style: 'queen', primaryColor: '#DC2626', secondaryColor: '#7F1D1D', accentColor: '#FACC15' }),
  human('groom', 'Groom', ['groom', 'dulha', 'दूल्हा'], { style: 'king', primaryColor: '#F59E0B', secondaryColor: '#7C2D12', accentColor: '#DC2626', headAccessory: 'turban' }),
  human('cowboy', 'Cowboy', ['cowboy', 'काउबॉय'], { style: 'farmer', primaryColor: '#B45309', secondaryColor: '#78350F', headAccessory: 'cap' }),

  // ---------- Sky objects ----------
  shape('hotairballoon', 'Hot Air Balloon', ['hot air balloon', 'hot-air balloon', 'garam hawa ka gubbara', 'गर्म हवा का गुब्बारा'], 22, { role: 'sky', y: 30, action: 'float' }),

  // ---------- Fantasy characters & landmarks ----------
  shape('eiffel_tower', 'Eiffel Tower', ['eiffel tower', 'tour eiffel', 'एफिल टावर', 'एफ़िल टावर', 'एफिल टॉवर', 'एफ़िल टॉवर'], 48, { role: 'sky', y: 70 }),
  shape('superhero', 'Superhero', ['superhero', 'super hero', 'super-hero', 'superman', 'superwoman', 'सुपरहीरो', 'सुपर हीरो'], 24, { role: 'person', kind: 'custom_shape', y: 28, action: 'fly' }),
  shape('dragon', 'Dragon', ['dragon', 'ड्रैगन', 'अजगर'], 30, { role: 'sky', y: 25, action: 'fly' }),

  // ---------- Food ----------
  shape('apple', 'Apple', ['apple', 'seb', 'सेब'], 11),
  shape('banana', 'Banana', ['banana', 'kela', 'केला'], 12),
  shape('orange', 'Orange', ['orange fruit', 'an orange', 'eat orange', 'santra', 'narangi fal', 'संतरा'], 11),
  shape('watermelon', 'Watermelon', ['watermelon', 'tarbooz', 'tarbuj', 'तरबूज', 'तरबूज़'], 14),
  shape('pizza', 'Pizza', ['pizza', 'पिज़्ज़ा', 'पिज्जा'], 13),
  shape('burger', 'Burger', ['burger', 'बर्गर'], 13),
  shape('icecream', 'Ice Cream', ['ice cream', 'icecream', 'kulfi', 'आइसक्रीम', 'कुल्फी'], 12),
  shape('cakeslice', 'Cake Slice', ['cake slice', 'pastry', 'पेस्ट्री'], 11),

  // ---------- Animals (built from the quadruped builder) ----------
  shape('giraffe', 'Giraffe', ['giraffe', 'jirafa', 'जिराफ', 'जिराफ़'], 26, { y: 64, action: 'walk' }),
  shape('zebra', 'Zebra', ['zebra', 'ज़ेबरा', 'ज़ीबरा', 'ज़ेब्रा'], 20, { y: 70, action: 'run' }),
  shape('pig', 'Pig', ['pig', 'suar', 'sooar', 'piglet', 'सूअर', 'सुअर'], 17, { y: 72, action: 'walk' }),
  shape('rhino', 'Rhino', ['rhino', 'rhinoceros', 'gainda', 'गैंडा'], 21, { y: 71, action: 'walk' }),
  shape('hippo', 'Hippo', ['hippo', 'hippopotamus', 'dariyai ghoda', 'दरियाई घोड़ा'], 22, { y: 71, action: 'walk' }),
  shape('crocodile', 'Crocodile', ['crocodile', 'alligator', 'magarmach', 'mugger', 'मगरमच्छ'], 22, { y: 74, action: 'swim' }),

  // ---------- Places & structures ----------
  shape('door', 'Door', ['door', 'darwaza', 'darwaja', 'दरवाज़ा', 'दरवाजा'], 22, { y: 62 }),
  shape('window', 'Window', ['window', 'khidki', 'खिड़की'], 16, { y: 36 }),
  shape('fence', 'Fence', ['fence', 'बाड़', 'बाड़ा'], 28, { y: 70 }),
  shape('well', 'Well', ['water well', 'kuan', 'kuaan', 'कुआँ', 'कुआं'], 20, { y: 70 }),
  shape('windmill', 'Windmill', ['windmill', 'pawan chakki', 'पवनचक्की'], 28, { y: 58, action: 'none' }),
  shape('tent', 'Tent', ['tent', 'tambu', 'तंबू', 'तम्बू', 'कैंप'], 24, { y: 68 }),
  shape('lighthouse', 'Lighthouse', ['lighthouse', 'light house', 'deepstambh', 'दीपस्तंभ', 'प्रकाश स्तंभ'], 30, { y: 58, env: 'ocean' }),
  shape('bridge', 'Bridge', ['bridge', 'pul', 'पुल'], 34, { y: 68 }),
  shape('igloo', 'Igloo', ['igloo', 'इग्लू'], 22, { y: 70, env: 'snow' }),
  shape('fountain', 'Fountain', ['fountain', 'fauwara', 'fawwara', 'फव्वारा', 'फ़व्वारा'], 20, { y: 70 }),
  shape('tractor', 'Tractor', ['tractor', 'ट्रैक्टर'], 24, { y: 70, action: 'drive' }),
  shape('cricketstumps', 'Cricket Stumps', ['stumps', 'wicket', 'विकेट', 'स्टंप'], 17, { y: 68 }),
  shape('goalpost', 'Goal Post', ['goal post', 'goalpost', 'गोल पोस्ट'], 28, { y: 66 }),

  // ---------- Nature ----------
  shape('palmtree', 'Palm Tree', ['palm tree', 'nariyal ka ped', 'coconut tree', 'नारियल का पेड़', 'ताड़'], 28, { y: 62, action: 'sway' }),
  shape('cactus', 'Cactus', ['cactus', 'nagfani', 'नागफनी', 'कैक्टस'], 18, { y: 70, env: 'desert' }),
  shape('pumpkin', 'Pumpkin', ['pumpkin', 'kaddu', 'कद्दू'], 14, { y: 73 }),
  shape('snowman', 'Snowman', ['snowman', 'स्नोमैन'], 20, { y: 68, env: 'snow' }),
  shape('xmastree', 'Christmas Tree', ['christmas tree', 'xmas tree', 'क्रिसमस ट्री'], 24, { y: 64, env: 'snow' }),
  shape('bush', 'Bush', ['bush', 'jhaadi', 'jhadi', 'shrub', 'झाड़ी'], 16, { y: 73, action: 'sway' }),
  shape('rock', 'Rock', ['boulder', 'patthar', 'chattan', 'पत्थर', 'चट्टान'], 15, { y: 74 }),

  // ---------- Everyday objects ----------
  shape('shoe', 'Shoe', ['shoe', 'joota', 'sneaker', 'जूता', 'जूते'], 11, { y: 76 }),
  shape('crown', 'Crown', ['crown', 'mukut', 'ताज', 'मुकुट'], 11, { y: 70 }),
  shape('trophy', 'Trophy', ['trophy', 'ट्रॉफी'], 14, { y: 72 }),
  shape('drum', 'Drum', ['drum', 'dhol', 'tabla', 'dholak', 'ढोल', 'तबला', 'ढोलक'], 15, { y: 72 }),
  shape('piano', 'Piano', ['piano', 'harmonium', 'पियानो', 'हारमोनियम'], 20, { y: 70 }),
  shape('diya', 'Diya', ['deepak', 'deepawali', 'diwali', 'दीपक', 'दीया', 'दिवाली', 'दीवाली'], 10, { y: 75, action: 'pulse' }),
  shape('candle', 'Candle', ['candle', 'mombatti', 'मोमबत्ती'], 9, { y: 74, action: 'pulse' }),
  shape('bell', 'Bell', ['bell', 'ghanti', 'घंटी', 'घण्टी'], 11, { y: 66, action: 'shake' }),
  shape('lantern', 'Lantern', ['lantern', 'lalten', 'लालटेन'], 11, { y: 70, action: 'pulse' }),
  shape('telescope', 'Telescope', ['telescope', 'दूरबीन'], 18, { y: 68 }),
  shape('trafficlight', 'Traffic Light', ['traffic light', 'signal light', 'ट्रैफिक लाइट', 'सिग्नल'], 20, { y: 66 }),
  shape('streetlight', 'Street Light', ['street light', 'streetlight', 'lamp post', 'स्ट्रीट लाइट'], 24, { y: 62, action: 'pulse' }),
  shape('signboard', 'Sign Board', ['signboard', 'sign board', 'notice board', 'साइन बोर्ड'], 18, { y: 68 }),
  shape('pencil', 'Pencil', ['pencil', 'pen', 'kalam', 'कलम', 'पेंसिल'], 12, { y: 70 }),
  shape('schoolbag', 'School Bag', ['school bag', 'schoolbag', 'basta', 'बस्ता', 'स्कूल बैग'], 13, { y: 73 }),
  shape('lightbulb', 'Light Bulb', ['light bulb', 'bulb', 'बल्ब'], 12, { y: 40, action: 'pulse' }),
  shape('swing', 'Swing', ['swing', 'jhoola', 'jhula', 'झूला'], 24, { y: 64, action: 'sway' }),
  shape('slide', 'Slide', ['playground slide', 'phisalpatti', 'फिसलपट्टी'], 20, { y: 68 }),
  { id: 'umbrella_obj', name: 'Umbrella', words: ['open umbrella'], role: 'prop', shape: 'umbrella_obj', size: 16, y: 70 },
];

// ---------- Verb lexicon: many verbs mapped onto the renderer's 15 motion types ----------
export interface VerbRule { words: string[]; action: IdleActionType; speed?: number; amplitude?: number; trail?: TrailEffectType; }

export const VERBS: VerbRule[] = [
  { words: ['climb', 'climbing', 'chadh', 'chadhta', 'chadhna', 'चढ़', 'चढ़ता', 'चढ़ना'], action: 'jump', speed: 0.8, amplitude: 0.5 },
  { words: ['crawl', 'crawling', 'rengna', 'ghutno', 'रेंग', 'घिसट'], action: 'walk', speed: 0.5 },
  { words: ['sneak', 'tiptoe', 'chupke', 'छुपकर', 'चुपके'], action: 'walk', speed: 0.6, amplitude: 0.5 },
  { words: ['march', 'parade', 'कदमताल', 'परेड'], action: 'walk', speed: 1.3 },
  { words: ['skip', 'hop', 'gallop', 'कूद', 'उछल'], action: 'jump', speed: 1.2 },
    { words: ['kick', 'kicking', 'laat', 'लात', 'किक'], action: 'bounce', speed: 1.4 },
  { words: ['throw', 'throwing', 'toss', 'phenk', 'फेंक'], action: 'wave', speed: 1.3, amplitude: 1.2 },
  { words: ['catch', 'catching', 'pakad', 'पकड़'], action: 'bounce', speed: 1.2 },
  { words: ['clap', 'clapping', 'taali', 'ताली'], action: 'wave', speed: 1.6 },
  { words: ['salute', 'greet', 'namaste', 'salaam', 'नमस्ते', 'सलाम'], action: 'wave', speed: 0.9 },
  { words: ['cheer', 'celebrate', 'celebrating', 'jashn', 'खुशी मना', 'जश्न'], action: 'bounce', speed: 1.5, trail: 'sparkles' },
  { words: ['swing', 'swinging', 'jhool', 'झूल'], action: 'sway', speed: 1.0, amplitude: 1.3 },
  { words: ['roll', 'rolling', 'लुढ़क'], action: 'spin', speed: 1.2 },
  { words: ['twirl', 'whirl', 'chakkar', 'चक्कर'], action: 'spin', speed: 1.5 },
  { words: ['sneeze', 'shiver', 'tremble', 'kaanp', 'काँप', 'कांप', 'ठिठुर'], action: 'shake', speed: 1.8, amplitude: 0.5 },
  { words: ['fight', 'fighting', 'punch', 'ladai', 'लड़ाई', 'मुक्का'], action: 'shake', speed: 1.7, amplitude: 0.9 },
  { words: ['cook', 'cooking', 'bake', 'baking', 'pakana', 'पका', 'खाना बना'], action: 'wave', speed: 1.0 },
  { words: ['paint', 'painting', 'draw', 'drawing', 'चित्र बना', 'पेंट'], action: 'wave', speed: 1.1 },
  { words: ['sweep', 'cleaning', 'jhadu', 'झाड़ू', 'सफाई'], action: 'sway', speed: 1.3 },
  { words: ['ride', 'riding', 'sawari', 'सवारी'], action: 'drive', speed: 1.1, trail: 'dust' },
  { words: ['skate', 'skating', 'slide down', 'phisal', 'फिसल'], action: 'drive', speed: 1.4, trail: 'speedlines' },
  { words: ['dive', 'diving', 'plunge', 'dubki', 'डुबकी', 'गोता'], action: 'swim', speed: 1.1, trail: 'bubbles' },
  { words: ['glide', 'soar', 'hover', 'mandra', 'मंडरा'], action: 'float', speed: 0.7 },
  { words: ['land', 'landing', 'utar', 'उतर'], action: 'float', speed: 0.6 },
  { words: ['explode', 'blast', 'vishfot', 'धमाका', 'विस्फोट'], action: 'shake', speed: 2.5, amplitude: 1.5, trail: 'fire' },
  { words: ['shine', 'glow', 'twinkle', 'chamak', 'चमक', 'टिमटिमा'], action: 'pulse', speed: 1.0, trail: 'sparkles' },
  { words: ['blink', 'breathe', 'heartbeat', 'dhadak', 'धड़क'], action: 'pulse', speed: 1.4 },
];
