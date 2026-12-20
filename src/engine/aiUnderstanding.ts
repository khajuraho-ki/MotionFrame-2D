export interface PromptUnderstanding {
  originalPrompt: string;
  expandedPrompt: string;
  language: 'hindi' | 'hinglish' | 'english' | 'mixed';
  actors: string[];
  actions: string[];
  objects: string[];
  sequence: string[];
  memoryMatches: number;
}

interface StoredUnderstanding {
  prompt: string;
  expandedPrompt: string;
  actors: string[];
  actions: string[];
  objects: string[];
  savedAt: number;
}

import { matchEntities } from './lexicon/resolver';
import { VERBS } from './lexicon/entities';
import { findWord, normalizeText } from './lexicon/text';

const MEMORY_KEY = 'motionframe_ai_knowledge_v1';
const MAX_MEMORY = 120;

const PHRASE_MAP: Array<[RegExp, string]> = [
  [/(ghar\s+par|ghar\s+mein|ghar|घर\s+पर|घर\s+में|घर)/gi, ' at home '],
  [/(aaram\s+karte\s+hue|aaraam\s+karte\s+hue|aaram\s+kar|relaxing|resting|आराम\s+करते\s+हुए|आराम\s+कर रहा|आराम\s+कर रही|आराम)/gi, ' relaxing '],
  [/(sofe|sofa|couch|सोफे|सोफा)/gi, ' sofa '],
  [/\b(ek|aik)\s+(ladka|ladke|larka)\b/gi, ' boy '],
  [/\b(ladki|ladkee|larki)\b/gi, ' girl '],
  [/\b(bandar|bandarji|langur)\b/gi, ' monkey '],
  [/\b(billi|billa)\b/gi, ' cat '],
  [/\b(kutta|kutiya)\b/gi, ' dog '],
  [/\b(ped|paed|पेड़|पेड़|वृक्ष|darख्त)\b/gi, ' tree '],
  [/\b(dali|daali|शाखा|डाली)\b/gi, ' branch '],
  [/\b(aam|आम)\b/gi, ' mango '],
  [/\b(lakdi|lakड़ी|लकड़ी|लकड़ी)\b/gi, ' wooden stick '],
  [/\b(gulel|गुलेल)\b/gi, ' slingshot '],
  [/\b(daudta|daudti|daudkar|bhaagta|bhagta|bhagkar|भागता|भागती|भागकर)\b/gi, ' running '],
  [/\b(chalta|chalti|chalte|चलता|चलती|चलते)\b/gi, ' walking '],
  [/\b(uchhalta|uchhalti|koodta|kudta|कूदता|उछलता)\b/gi, ' jumping '],
  [/\b(udta|udti|udkar|उड़ता|उड़ती|उड़कर)\b/gi, ' flying '],
  [/\b(chadhta|chadhti|chadhkar|चढ़ता|चढ़ती|चढ़कर)\b/gi, ' climbing '],
  [/\b(rota|roti|ro raha|ro rahi|रोता|रोती|रो रहा|रो रही)\b/gi, ' crying '],
  [/\b(hansta|hasti|has raha|has rahi|हँसता|हंसता|हंस रही)\b/gi, ' laughing '],
  [/\b(dar kar|darr kar|dar jata|dar jaata|डरकर|डर जाता|घबराकर)\b/gi, ' scared '],
  [/\b(so jata|so jaati|so raha|so rahi|सो जाता|सो रही)\b/gi, ' sleeping '],
  [/\b(uthata|uthati|utha kar|उठाता|उठाती)\b/gi, ' picking up '],
  [/\b(gir jata|gir jaati|girta|girti|गिर जाता|गिरती)\b/gi, ' falling '],
  [/\b(paas aata|paas aati|nazdeek aata|पास आता|पास आती)\b/gi, ' approaches '],
  [/\b(door bhag|dur bhag|दूर भाग|भाग जाता)\b/gi, ' runs away '],
  [/\b(andar jata|andar jaati|अंदर जाता|अंदर जाती)\b/gi, ' enters '],
  [/\b(bahar nikal|bahar aata|बाहर निकल|बाहर आता)\b/gi, ' exits '],
  [/\b(haath hilata|hath hilata|हाथ हिलाता)\b/gi, ' waving '],
  [/\b(khana khata|khana khati|खाना खाता|खाना खाती)\b/gi, ' eating '],
  [/\b(paani pita|pani pita|पानी पीता|पानी पीती)\b/gi, ' drinking water '],
  [/\b(tez|teji se|jaldi|फटाफट)\b/gi, ' fast '],
  [/\b(dheere|dhire|aahista|धीरे)\b/gi, ' slowly '],
];

const ACTOR_TERMS = ['boy','girl','man','woman','child','doctor','patient','teacher','farmer','police','thief','monkey','cat','dog','lion','tiger','elephant','bird','snake','rabbit','bear','robot','ghost'];
const ACTION_TERMS = ['walking','running','jumping','flying','climbing','crying','laughing','sleeping','eating','drinking','swimming','dancing','waving','approaches','enters','exits','runs away','falls','picking up','throws','catches','sitting','standing','relaxing'];
const OBJECT_TERMS = ['tree','branch','mango','wooden stick','slingshot','ball','bucket','car','bus','bicycle','house','hospital','school','chair','table','bed','sofa','home','umbrella','book','phone','flower','river','mountain'];

function inferScenarioContext(prompt: string): string {
  const text = prompt.normalize('NFC').toLocaleLowerCase();
  const mentionsSample = /(sample|sampal|blood|collection|नमूना|सैंपल|सैम्पल|खून|रक्त)/i.test(text);
  const mentionsCare = /(doctor|nurse|health|medical|technician|phlebotom|clinic|रोगी|मरीज़|मरीज|डॉक्टर|नर्स|स्वास्थ्य|जांच|जाँच)/i.test(text);
  if (mentionsSample && (mentionsCare || /(ghar|home|घर|uniform|यूनिफॉर्म|वर्दी)/i.test(text))) {
    const atHome = /(ghar|home|घर)/i.test(text);
    return [
      'Healthcare worker doctor or trained sample collector wearing a clean white medical uniform, disposable gloves and a face mask.',
      atHome ? 'The healthcare worker arrives at a patient home for a home sample collection visit; show a comfortable clean indoor living room.' : 'Show a clean medical sample collection room.',
      'A patient sits comfortably on a chair and remains calm.',
      'The worker places a clean medical collection kit and sterile labeled blood sample tube on a nearby clean table, prepares the equipment hygienically, explains the procedure, gently collects the sample safely, seals and labels the tube, and reassures the patient.',
      'Show a respectful, non-graphic, calm medical procedure with no visible blood or needle close-up.',
      'Scene order: arrival, greeting, hand hygiene and equipment preparation, comfortable patient seating, careful sample collection, sealing the sample tube, reassuring finish.'
    ].join(' ');
  }
  return '';
}

function wordsFrom(text: string, terms: string[]): string[] {
  const lower = text.toLocaleLowerCase();
  return terms.filter((term) => lower.includes(term));
}

function loadMemory(): StoredUnderstanding[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(MEMORY_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item): item is StoredUnderstanding =>
      Boolean(item && typeof item.prompt === 'string' && typeof item.expandedPrompt === 'string' &&
        Array.isArray(item.actors) && Array.isArray(item.actions) && Array.isArray(item.objects) &&
        typeof item.savedAt === 'number')
    ).slice(0, MAX_MEMORY) : [];
  } catch { return []; }
}

function saveMemory(entry: StoredUnderstanding): void {
  try {
    const previous = loadMemory().filter((item) => item.prompt !== entry.prompt);
    localStorage.setItem(MEMORY_KEY, JSON.stringify([entry, ...previous].slice(0, MAX_MEMORY)));
  } catch { /* Knowledge memory is optional and must never block generation. */ }
}

function detectLanguage(prompt: string): PromptUnderstanding['language'] {
  const devanagari = /[\u0900-\u097F]/.test(prompt);
  const romanHindi = /\b(ek|hai|hain|ladka|ladki|bandar|ped|aam|kar|raha|rahi|jata|jaata|mein|ke|ki|ko|se|par|aur|phir|dar|bhag)\b/i.test(prompt);
  const english = /\b(the|and|with|then|boy|girl|runs|walks|jumps|tree|monkey|because)\b/i.test(prompt);
  if (devanagari && (romanHindi || english)) return 'mixed';
  if (devanagari || romanHindi) return english ? 'mixed' : (devanagari ? 'hindi' : 'hinglish');
  return 'english';
}

/** Keyless, browser-side semantic normalization. It does not pretend to be a trained LLM. */
export function understandPrompt(prompt: string): PromptUnderstanding {
  const original = prompt.normalize('NFC').trim();
  let expanded = ` ${original} `;
  for (const [pattern, replacement] of PHRASE_MAP) expanded = expanded.replace(pattern, replacement);
  expanded = expanded.replace(/\s+/g, ' ').trim();
  const scenarioGuidance = inferScenarioContext(original);
  if (scenarioGuidance) expanded = `${expanded}. ${scenarioGuidance}`;

  const entityMatches = matchEntities(original);
  const lexiconActors = entityMatches.filter(({ entity }) => entity.role === 'person').map(({ entity }) => entity.name);
  const lexiconObjects = entityMatches.filter(({ entity }) => entity.role !== 'person').map(({ entity }) => entity.name);
  const actors = Array.from(new Set([...wordsFrom(expanded, ACTOR_TERMS), ...lexiconActors]));
  const actions = Array.from(new Set([
    ...wordsFrom(expanded, ACTION_TERMS),
    ...VERBS.filter((rule) => findWord(normalizeText(original), rule.words) >= 0).map((rule) => rule.action),
  ]));
  const objects = Array.from(new Set([...wordsFrom(expanded, OBJECT_TERMS), ...lexiconObjects]));
  const memory = loadMemory();
  const promptTokens = new Set(expanded.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 2));
  const memoryMatches = memory.filter((entry) => {
    const tokens = entry.expandedPrompt.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 2);
    return tokens.filter((token) => promptTokens.has(token)).length >= 2;
  }).slice(0, 3);

  const memoryGuidance = memoryMatches.map((entry) =>
    `Past related scene: actors ${entry.actors.join(', ')}; actions ${entry.actions.join(', ')}; objects ${entry.objects.join(', ')}.`
  ).join(' ');

  const sequence = original.split(/[,;.!?]+|\b(?:then|after that|next|phir|fir|uske baad|तब|फिर|उसके बाद)\b/gi)
    .map((part) => part.trim()).filter(Boolean).slice(0, 8);

  saveMemory({ prompt: original, expandedPrompt: expanded, actors, actions, objects, savedAt: Date.now() });
  return {
    originalPrompt: original,
    expandedPrompt: [expanded, memoryGuidance].filter(Boolean).join(' '),
    language: detectLanguage(original),
    actors,
    actions,
    objects,
    sequence,
    memoryMatches: memoryMatches.length,
  };
}

export function buildUnderstandingGuidance(result: PromptUnderstanding): string {
  const parts = [
    `Semantic interpretation: language=${result.language}.`,
    result.actors.length ? `Actors: ${result.actors.join(', ')}.` : '',
    result.actions.length ? `Actions: ${result.actions.join(', ')}.` : '',
    result.objects.length ? `Objects: ${result.objects.join(', ')}.` : '',
    result.sequence.length > 1 ? `Requested event order: ${result.sequence.join(' → ')}.` : '',
    result.memoryMatches ? `Used ${result.memoryMatches} related local knowledge memories.` : '',
  ];
  return parts.filter(Boolean).join(' ');
}
