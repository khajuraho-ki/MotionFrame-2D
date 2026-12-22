import type {
  AtmosphereEffect,
  BgmMood,
  BrainResearchResult,
  GroundStyle,
  IdleActionType,
  LayerKind,
  ResearchedConcept,
  ResearchedScenePlan,
  TrailEffectType,
  VisualStyle,
} from '../src/types/animation';
import {
  detectArchetype,
  detectVisualTraits,
  extractColorPalette,
  synthesizeVectorIllustration,
} from './vectorSynthesizer.ts';

const RESEARCH_STOPWORDS = new Set([
  'ek', 'ak', 'a', 'an', 'the', 'is', 'are', 'am', 'was', 'were', 'be', 'been', 'being',
  'hai', 'hain', 'ho', 'tha', 'thi', 'thee', 'gaya', 'gayi', 'gaye', 'hu', 'hoon', 'hun',
  'me', 'mein', 'par', 'pe', 'per', 'se', 'ko', 'ka', 'ki', 'ke', 'aur', 'and', 'or', 'but',
  'with', 'for', 'from', 'to', 'in', 'on', 'at', 'by', 'of', 'into', 'inside', 'out', 'near',
  'kar', 'raha', 'rahe', 'rahi', 'karna', 'karke', 'lekar', 'dekar', 'hota', 'hoti', 'paas',
  'hua', 'hue', 'hui', 'chalta', 'chalti', 'chalte', 'jata', 'jati', 'ja', 'jaa', 'sath', 'saath',
  'bhaag', 'bhag', 'udta', 'udti', 'ud', 'baitha', 'baithi', 'baithe', 'khada', 'khadi', 'wale',
  'bahar', 'andar', 'nikalta', 'nikalti', 'nikla', 'nikal', 'aao', 'aata', 'aati', 'vala', 'wali',
  'fir', 'phir', 'uske', 'iske', 'baad', 'then', 'next', 'after', 'that', 'finally', 'very',
  'subah', 'shaam', 'sham', 'raat', 'morning', 'evening', 'night', 'day', 'today', 'nice', 'clean',
  'left', 'right', 'up', 'down', 'fast', 'slow', 'slowly', 'walk', 'walks', 'walking', 'deep',
  'run', 'runs', 'running', 'jump', 'jumping', 'fly', 'flying', 'spin', 'dance', 'dancing', 'swim',
  'khel', 'khelta', 'khelti', 'khelna', 'khelne', 'dekh', 'dekhne', 'dekha', 'dekhta', 'dekhti', 'dekhte',
  'nach', 'naach', 'nachna', 'naachna', 'nachta', 'nachti', 'nachte', 'naachta', 'naachti',
  'ro', 'rona', 'rota', 'roti', 'rote', 'has', 'hasna', 'hasta', 'hasti', 'haste',
  'so', 'sona', 'sota', 'soti', 'sote', 'kha', 'khana', 'khata', 'khati', 'khate',
  'pi', 'peena', 'peeta', 'peeti', 'ga', 'gana', 'gaana', 'gata', 'gati', 'make', 'create',
  'laga', 'lagi', 'lage', 'lagta', 'lagti', 'bhar', 'bhari', 'bharna', 'karo', 'kare', 'karta', 'karti', 'karte',
  'jao', 'jaao', 'aaye', 'aayi', 'woh', 'wo', 'ye', 'yeh', 'ab', 'tab', 'jab', 'bhi', 'toh', 'bahut', 'sab',
  'video', 'animation', 'scene', 'story', 'banao', 'banana', 'mere', 'liye', 'kuch', 'naya', 'kuchh',
  'ladka', 'ladki', 'aadmi', 'admi', 'boy', 'girl', 'man', 'woman', 'kid', 'bacha', 'person', 'people',
  'ghar', 'house', 'home', 'school', 'park', 'road', 'city', 'shehar', 'chala', 'dikhta',
  'modern', 'visual', 'show', 'showing', 'doing', 'making', 'playing', 'going', 'coming',
  'ocean', 'sea', 'desert', 'forest', 'jungle', 'mountain', 'hill', 'sky', 'water', 'land',
  'tair', 'tairna', 'tairta', 'tairti', 'tairte', 'pani', 'paani', 'neeche', 'upar',
  'lab', 'laboratory', 'clinic', 'race', 'racing', 'battle', 'fight', 'experiment', 'using',
  // Common everyday adjectives, adverbs, verbs & medical/home descriptors (never Wikipedia search topics!)
  'uniform', 'uniforms', 'kit', 'kits', 'sample', 'samples', 'collecting', 'collect', 'collected', 'collects',
  'safe', 'safely', 'safety', 'comfortable', 'comfortably', 'comfort', 'manner', 'way', 'ways',
  'hygienic', 'fresh', 'tidy', 'neat', 'pure', 'clear', 'easy', 'easily', 'smooth', 'smoothly',
  'gentle', 'gently', 'calm', 'calmly', 'happy', 'happily', 'smile', 'smiling', 'friendly', 'kind',
  'professional', 'expert', 'trained', 'trusted', 'reliable', 'proper', 'properly', 'good', 'best',
  'great', 'better', 'well', 'fine', 'warm', 'cozy', 'bright', 'soft', 'quiet', 'quick', 'quickly',
  'come', 'comes', 'came', 'arrive', 'arrives', 'arrived', 'arriving', 'reach', 'reaches', 'reaching',
  'visit', 'visits', 'visited', 'visiting', 'take', 'takes', 'taking', 'taken', 'took', 'get', 'gets', 'getting',
  'bring', 'brings', 'bringing', 'brought', 'carry', 'carries', 'carrying', 'wear', 'wears', 'wearing', 'worn',
  'hold', 'holds', 'holding', 'held', 'give', 'gives', 'giving', 'given', 'help', 'helps', 'helping',
  'sit', 'sits', 'sitting', 'seated', 'relax', 'relaxed', 'relaxing', 'stand', 'stands', 'standing',
  'use', 'uses', 'used', 'work', 'works', 'working', 'look', 'looks', 'looking', 'feel', 'feels', 'feeling',
  'keep', 'keeps', 'keeping', 'put', 'puts', 'putting', 'have', 'had', 'do', 'does', 'did', 'done',
  'can', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'like', 'also', 'only', 'just',
  'more', 'most', 'some', 'any', 'all', 'every', 'each', 'both', 'own', 'same', 'other', 'such',
  'this', 'these', 'those', 'their', 'your', 'our', 'his', 'her', 'its', 'there', 'here', 'where',
  'when', 'while', 'which', 'what', 'who', 'whom', 'how', 'why', 'about', 'around', 'over', 'under',
  'through', 'across', 'along', 'toward', 'towards', 'beside', 'behind', 'front', 'back', 'without',
  'during', 'before', 'until', 'because', 'though', 'within', 'outside', 'door', 'room', 'wall',
  'blood', 'test', 'testing', 'tests', 'tube', 'tubes', 'vial', 'check', 'checkup', 'service', 'services',
  'care', 'health', 'healthy', 'medical', 'report', 'reports', 'digital', 'result', 'results',
  'patient', 'patients', 'nurse', 'nurses', 'doctor', 'doctors', 'technician', 'technicians',
  'phlebotomist', 'staff', 'worker', 'workers', 'collector', 'customer', 'family', 'member', 'members',
  'bag', 'bags', 'box', 'case', 'pack', 'tool', 'tools', 'gear', 'item', 'items', 'gloves', 'mask',
  'shirt', 'coat', 'dress', 'clothes', 'suit', 'chair', 'sofa', 'couch', 'bed', 'table', 'desk',
  'screen', 'monitor', 'bench', 'counter', 'floor', 'window', 'step', 'steps', 'process', 'quality',
  'fast', 'quick', 'time', 'minutes', 'hour', 'hours', 'free', 'new', 'old', 'big', 'small', 'little',
  'large', 'high', 'low', 'full', 'open', 'close', 'closer', 'closed', 'ready', 'done', 'started', 'finished',
  'cry', 'crying', 'cries', 'cried', 'tear', 'tears', 'laugh', 'laughing', 'laughs', 'laughed',
  'fill', 'fills', 'filled', 'filling', 'overflow', 'overflowing', 'spill', 'spilling', 'spilled',
  'visuals', 'art', 'arts', 'style', 'styles', 'view', 'views', 'look', 'clear', 'clearly',
  'experimenting', 'experiments', 'experimented', 'study', 'studying', 'research', 'researching',
  'microscopes', 'microscope', 'reports', 'tubes', 'bottles', 'boxes', 'buckets', 'chairs', 'tables',
  'salary', 'salaries', 'monthly', 'yearly', 'weekly', 'daily', 'month', 'months', 'year', 'years',
  'week', 'weeks', 'rupee', 'rupees', 'dollar', 'dollars', 'money', 'cash', 'income', 'tax', 'taxes',
  'wage', 'wages', 'pay', 'paid', 'paying', 'earn', 'earns', 'earned', 'earning', 'earnings',
  'job', 'jobs', 'duty', 'shift', 'career', 'office', 'company', 'business', 'shop', 'store',
  'security', 'guard', 'guards', 'watchman', 'chowkidar', 'police', 'officer', 'driver', 'teacher',
  'student', 'manager', 'boss', 'owner', 'helper', 'cleaner', 'chef', 'cook', 'farmer', 'builder',
  'price', 'cost', 'rate', 'bill', 'rent', 'fee', 'fees', 'budget', 'bank', 'account', 'loan', 'debt',
  'aakar', 'aake', 'surakshit', 'aramdayak', 'aaramdayak', 'tarika', 'tarike', 'tareeke', 'tareeka',
  'lete', 'leti', 'leta', 'saf', 'saaf', 'swachh', 'vardi', 'dastane', 'jaanch', 'janch', 'seva', 'sewa',
  'rupaye', 'rupaya', 'rupiya', 'rupiye', 'paisa', 'paise', 'naukri', 'kaam', 'kam', 'mahina', 'mahine',
  'masik', 'vetan', 'tankhwah', 'kama', 'kamata', 'kamati', 'milta', 'milti', 'milte', 'deta', 'deti',
  'एक', 'दो', 'यह', 'वह', 'मैं', 'तुम', 'हम', 'लड़का', 'लड़की', 'आदमी', 'बच्चा', 'लोग',
  'में', 'पर', 'से', 'को', 'का', 'की', 'के', 'और', 'है', 'हैं', 'था', 'थी', 'थे', 'हो',
  'रहा', 'रही', 'रहे', 'जा', 'जाता', 'जाती', 'कर', 'करता', 'करती', 'करते', 'रख', 'लेकर', 'देकर',
  'निकलता', 'बाहर', 'अंदर', 'फिर', 'बाद', 'सुबह', 'शाम', 'रात', 'घर', 'स्कूल', 'पार्क',
  'नाच', 'नाचता', 'नाचती', 'खेलता', 'खेलती', 'खेलने', 'लगा', 'लगी', 'लगे', 'पास', 'साथ',
  'वीडियो', 'बनाओ', 'देखने', 'गया', 'गयी', 'खेल', 'दौड़', 'चल', 'रो', 'हंस', 'दिखता', 'साफ़', 'साफ',
  'साफ़-सुथरी', 'साफ़-सुथरा', 'साफ-सुथरी', 'साफ-सुथरा', 'स्वच्छ', 'आधुनिक', 'लैब', 'प्रयोग', 'रेस',
  'तैर', 'उड़', 'समुद्र', 'रेगिस्तान', 'जंगल', 'आसमान',
  'यूनिफ़ॉर्म', 'यूनिफॉर्म', 'वर्दी', 'किट', 'आकर', 'आके', 'पहुंचकर', 'पहुँचकर', 'सुरक्षित',
  'आरामदायक', 'तरीके', 'तरीका', 'लेते', 'लेती', 'लेता', 'हुए', 'सैंपल', 'नमूना', 'नमूने',
  'बैग', 'जांच', 'जाँच', 'चेकअप', 'खून', 'रक्त', 'डॉक्टर', 'नर्स', 'मरीज', 'मरीज़',
  'टेक्नीशियन', 'कर्मचारी', 'स्टाफ', 'दस्ताने', 'ग्लव्स', 'मास्क', 'सेवा', 'रिपोर्ट', 'आराम',
  'खुश', 'बैठ', 'बैठे', 'कमरा', 'कमरे', 'सोफा', 'सोफे', 'कुर्सी', 'टेबल', 'अच्छा', 'अच्छी', 'अच्छे',
  'मासिक', 'सैलरी', 'तनख्वाह', 'वेतन', 'रुपये', 'रुपए', 'रुपया', 'पैसे', 'पैसा', 'नौकरी', 'काम',
  'सिक्योरिटी', 'गार्ड', 'चौकीदार', 'सुरक्षा', 'महीने', 'महीना', 'साल', 'ड्यूटी', 'ऑफिस', 'दफ्तर',
  'कमाता', 'कमाती', 'कमाने', 'मिलता', 'मिलती', 'मिलते', 'देता', 'देती', 'देते', 'रहता', 'रहती', 'रहते',
  'होता', 'होती', 'होते', 'उसका', 'उसकी', 'उसके', 'अपना', 'अपनी', 'अपने', 'लेकिन', 'मगर', 'क्योंकि',
  // Everyday story words & professions already handled by built-in character rigs
  'hard', 'effort', 'mehnat', 'afternoon', 'dopahar', 'tomorrow', 'yesterday', 'always', 'never',
  'still', 'life', 'world', 'dream', 'dreams', 'love', 'friend', 'friends', 'family', 'help', 'helps',
  'win', 'wins', 'won', 'lose', 'lost', 'tired', 'hungry', 'thirsty', 'good', 'bad', 'real', 'true',
  'teach', 'teaching', 'teacher', 'study', 'studying', 'student', 'cook', 'cooking', 'chef', 'drive',
  'driving', 'driver', 'engineer', 'mechanic', 'lawyer', 'reporter', 'painter', 'shopkeeper', 'postman',
  'waiter', 'banker', 'delivery', 'factory', 'classroom', 'blackboard', 'whiteboard', 'kitchen', 'market',
  'farm', 'village', 'gaon', 'khet', 'kisan', 'farmer', 'bank', 'gate', 'sell', 'selling', 'buy', 'buying',
  'मेहनत', 'पढ़ा', 'पढ़ाता', 'पढ़ाती', 'पढ़', 'पढ़ता', 'पढ़ती', 'खाना', 'पका', 'दुकान', 'दुकानदार',
  'शिक्षक', 'अध्यापक', 'टीचर', 'छात्र', 'विद्यार्थी', 'स्टूडेंट', 'किसान', 'ड्राइवर', 'मजदूर', 'इंजीनियर',
  'मैकेनिक', 'वकील', 'मैनेजर', 'बॉस', 'डिलीवरी', 'शेफ', 'पायलट', 'पत्रकार', 'रिपोर्टर', 'सैनिक',
  'गायक', 'खिलाड़ी', 'डाकिया', 'वेटर', 'बैंकर', 'खेत', 'फैक्ट्री', 'बैंक', 'स्टेशन', 'एयरपोर्ट',
  'क्लासरूम', 'कक्षा', 'ब्लैकबोर्ड', 'रसोई', 'किचन', 'बाजार', 'बाज़ार', 'दोपहर', 'दोस्त', 'परिवार',
  'सपना', 'प्यार', 'मदद', 'जीत', 'हार', 'थका', 'थकी', 'उदास', 'दुखी', 'गुस्सा', 'डरा', 'डरी', 'हैरान',
  // Common Indian & global first names (never search Wikipedia as story characters!)
  'rohit', 'rahul', 'amit', 'rohan', 'mohit', 'sumit', 'ajay', 'vijay', 'ramesh', 'suresh', 'mahesh',
  'dinesh', 'rakesh', 'manoj', 'vikas', 'ankit', 'deepak', 'aakash', 'akash', 'arjun', 'kabir', 'aryan',
  'aarav', 'vikram', 'raj', 'sonu', 'monu', 'golu', 'chintu', 'ravi', 'sandeep', 'john', 'alex', 'sam',
  'mike', 'david', 'priya', 'neha', 'pooja', 'sita', 'gita', 'rita', 'anjali', 'kavita', 'sangeeta',
  'meena', 'reena', 'radha', 'kajal', 'sneha', 'divya', 'khushi', 'radhika', 'pinki', 'sarah', 'maya',
  'emma', 'lisa', 'रोहित', 'राहुल', 'अमित', 'रोहन', 'मोहित', 'सुमित', 'अजय', 'विजय', 'रमेश', 'सुरेश',
  'महेश', 'दिनेश', 'राकेश', 'मनोज', 'विकास', 'अंकित', 'दीपक', 'आकाश', 'अर्जुन', 'कबीर', 'आर्यन', 'आरव',
  'विक्रम', 'राज', 'सोनू', 'मोनू', 'गोलू', 'चिंटू', 'रवि', 'संदीप', 'प्रिया', 'नेहा', 'पूजा', 'सीता',
  'गीता', 'रीता', 'अंजलि', 'कविता', 'संगीता', 'मीना', 'रीना', 'राधा', 'काजल', 'स्नेहा', 'दिव्या', 'खुशी',
  'राधिका', 'पिंकी',
  // Built-in tech & pathology lab words in English + Devanagari
  'laptop', 'computer', 'phone', 'mobile', 'smartphone', 'tablet', 'desktop', 'television', 'tv',
  'माइक्रोस्कोप', 'लैपटॉप', 'कंप्यूटर', 'फोन', 'मोबाइल', 'टेस्ट', 'ट्यूब', 'डिजिटल', 'पैथोलॉजी', 'क्लीनिक', 'परखनली',
  'जहाँ', 'जहां', 'यहाँ', 'यहां', 'वहाँ', 'वहां', 'कहाँ', 'कहां', 'जिसमें', 'जिससे', 'कैसे', 'जैसे', 'वैसे',
  'वाला', 'वाली', 'वाले', 'खुशी', 'सब', 'कुछ', 'बहुत', 'ज्यादा', 'ज़्यादा', 'थोड़ा', 'थोड़ी', 'बिल्कुल',
  'दिखती', 'दिखता', 'दिखते', 'मिलती', 'मिलता', 'मिलते', 'क्यों', 'कब', 'कौन', 'क्या', 'किसे', 'जिस', 'उस',
]);

// Concepts already deeply built-in with specialized 2D rigs — skip searching Wikipedia as standalone single words
// (except when paired into richer phrases like "flying car", "robot dog", "blue whale")
const BUILTIN_SINGLE_ACTORS = new Set([
  'car', 'cars', 'bus', 'buses', 'bicycle', 'bike', 'cat', 'cats', 'billi', 'dog', 'dogs', 'kutta',
  'bird', 'birds', 'chidiya', 'lion', 'lions', 'sher', 'elephant', 'elephants', 'hathi',
  'rabbit', 'rabbits', 'khargosh', 'monkey', 'monkeys', 'bandar', 'hospital', 'doctor', 'doctors',
  'police', 'guard', 'guards', 'security', 'security guard', 'watchman', 'soldier', 'officer',
  'king', 'raja', 'queen', 'rani', 'ninja', 'robot', 'robots', 'ghost', 'bhoot',
  'tree', 'trees', 'flower', 'flowers', 'sun', 'moon', 'star', 'stars',
  'rain', 'baarish', 'snow', 'barf', 'fire', 'chair', 'table', 'bed', 'sofa', 'couch',
  'bucket', 'balti', 'cake', 'football', 'ball', 'trophy', 'cloud', 'clouds', 'superhero',
  'microscope', 'microscopes', 'test tube', 'digital report', 'pathology', 'clinic', 'lab',
  'laptop', 'computer', 'phone', 'mobile', 'tv', 'screen', 'monitor',
  'uniform', 'kit', 'sample', 'samples', 'blood', 'test', 'report', 'patient', 'nurse',
  'technician', 'phlebotomist', 'staff', 'worker', 'mask', 'gloves', 'bag', 'syringe', 'medicine',
  'vial', 'tube', 'service', 'health', 'care', 'medical', 'checkup', 'home', 'house', 'room',
  'money', 'cash', 'salary', 'income', 'tax', 'rupee', 'rupees', 'job', 'office', 'month', 'monthly',
]);

const HINGLISH_CONCEPT_MAP: Array<[RegExp, string]> = [
  [/\bjwalamukhi\b|ज्वालामुखी/gi, 'volcano'],
  [/\bpandubbi\b|पनडुब्बी/gi, 'submarine'],
  [/\bantariksh\s*yan\b|अंतरिक्ष\s*यान/gi, 'spacecraft'],
  [/\bantariksh\b|अंतरिक्ष/gi, 'outer space'],
  [/\bchandrayaan\b|चंद्रयान/gi, 'Chandrayaan spacecraft'],
  [/\bblack\s*hole\b|ब्लैक\s*होल/gi, 'black hole'],
  [/\beinstein\b|आइंस्टीन|आईंस्टीन/gi, 'Albert Einstein'],
  [/\bnewton\b|न्यूटन/gi, 'Isaac Newton'],
  [/\bkalam\b|कलाम/gi, 'APJ Abdul Kalam'],
  [/\bprithvi\b|पृथ्वी|धरती/gi, 'planet Earth'],
  [/\bsooraj\b|\bsuraj\b|सूरज|सूर्य/gi, 'sun'],
  [/\bchand\b|\bchaand\b|चांद|चाँद|चंद्रमा/gi, 'moon'],
  [/\boont\b|\bunt\b|ऊंट|ऊँट/gi, 'camel'],
  [/\bullu\b|उल्लू/gi, 'owl'],
  [/\bkekda\b|केकड़ा/gi, 'crab'],
  [/\bkachua\b|\bkachhua\b|कछुआ/gi, 'turtle'],
  [/\bjharna\b|झरना|जलप्रपात/gi, 'waterfall'],
  [/\btitli\b|तितली/gi, 'butterfly'],
  [/\bmadhumakhi\b|मधुमक्खी/gi, 'honeybee'],
  [/\bcheel\b|\bgaurd\b|\bgarud\b|चील|गरुड़|बाज़/gi, 'eagle'],
  [/\bmagarmach\b|मगरमच्छ/gi, 'crocodile'],
  [/\bmor\b|मोर/gi, 'peacock'],
  [/\bmukut\b|मुकुट|ताज/gi, 'royal crown'],
  [/\btalwar\b|तलवार/gi, 'sword'],
  [/\bdiya\b|\bdeepak\b|दीया|दीपक|लालटेन/gi, 'lantern'],
  [/\bgubbara\b|गुब्बारा/gi, 'hot air balloon'],
  [/\bnariyal\b|नारियल/gi, 'palm tree'],
  [/\bregistan\b|रेगिस्तान/gi, 'desert'],
  [/\bbarf ka pahad\b|हिमशैल|ग्लेशियर/gi, 'glacier'],
  [/\btajmahal\b|(?<!\btaj\s)taj\b(?!\s+mahal)|ताजमहल|ताज महल/gi, 'Taj Mahal'],
  [/\beiffel\b(?!\s+tower)|एफिल\s*टॉवर|एफ़िल\s*टावर/gi, 'Eiffel Tower'],
  [/\bpyramid\b(?!\s+of\s+giza)|पिरामिड/gi, 'Pyramid of Giza'],
  [/\bdragon\b|ड्रैगन/gi, 'dragon'],
  [/\bunicorn\b|यूनिकॉर्न/gi, 'unicorn'],
  [/\bdinosaur\b|डायनासोर/gi, 'dinosaur'],
  [/(?<!blue\s)\bwhale\b|व्हेल/gi, 'blue whale'],
  [/\bshark\b|शार्क/gi, 'shark'],
  [/\boctopus\b|ऑक्टोपस/gi, 'octopus'],
  [/\bpenguin\b|पेंगुइन/gi, 'penguin'],
  [/\bgiraffe\b|जिराफ|जिराफ़/gi, 'giraffe'],
  [/\bflamingo\b|फ्लेमिंगो/gi, 'flamingo'],
  [/\bsatellite\b|सैटेलाइट|उपग्रह/gi, 'satellite'],
  [/\btelescope\b|टेलीस्कोप|दूरबीन/gi, 'telescope'],
  [/\bbullet train\b|बुलेट\s*ट्रेन/gi, 'bullet train'],
  [/\blighthouse\b|लाइटहाउस|प्रकाशस्तंभ/gi, 'lighthouse'],
  [/\bwindmill\b|पवनचक्की/gi, 'windmill'],
  [/\bstatue of liberty\b|स्टैच्यू ऑफ लिबर्टी/gi, 'Statue of Liberty'],
  [/\bguitar\b|गिटार/gi, 'guitar'],
  [/\bcamera\b|कैमरा/gi, 'camera'],
  [/\bdna\b|डीएनए/gi, 'DNA'],
  [/\batom\b|परमाणु/gi, 'atom'],
  [/\bdrone\b|ड्रोन/gi, 'drone'],
  [/\brover\b(?!\s+of)|रोवर/gi, 'Mars rover'],
  [/\bvaigyanik\b|वैज्ञानिक/gi, 'scientist'],
  [/\bpari\b|परी/gi, 'fairy'],
  [/\bwaterfall\b/gi, 'waterfall'],
  [/\bcactus\b|कैक्टस/gi, 'cactus'],
  [/\bcastle\b|\bqila\b|\bkilaa\b|किला|महल/gi, 'castle'],
  [/\bmandir\b|मंदिर/gi, 'temple'],
  [/\bbridge\b(?!\s+arch)|\bpul\b|पुल/gi, 'suspension bridge'],
];

const researchCache = new Map<string, ResearchedConcept | null>();
const translationCache = new Map<string, string>();

export function normalizeHinglishToConcepts(text: string): string {
  let out = text;
  for (const [pattern, replacement] of HINGLISH_CONCEPT_MAP) {
    out = out.replace(pattern, ` ${replacement} `);
  }
  return out.replace(/\s+/g, ' ').trim();
}

export async function translateToEnglishOnline(prompt: string): Promise<string> {
  const trimmed = prompt.trim();
  if (!trimmed) return '';
  const hasDevanagari = /[\u0900-\u097F]/.test(trimmed);
  const looksHindiRoman = /\b(hai|hain|raha|rahi|rahe|aur|mein|me|par|kar|kya|kaise|kaha|ek|ladka|ladki|aadmi|banao|gaya|gayi)\b/i.test(trimmed);
  if (!hasDevanagari && !looksHindiRoman) {
    return normalizeHinglishToConcepts(trimmed);
  }

  const cached = translationCache.get(trimmed.toLowerCase());
  if (cached) return cached;

  const preNormalized = normalizeHinglishToConcepts(trimmed);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(
      trimmed.slice(0, 500)
    )}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(4200),
    });
    if (res.ok) {
      const json = (await res.json()) as unknown;
      if (Array.isArray(json) && Array.isArray(json[0])) {
        const translated = (json[0] as unknown[])
          .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (translated) {
          const merged = `${translated}`;
          if (translationCache.size > 300) {
            const first = translationCache.keys().next().value;
            if (first) translationCache.delete(first);
          }
          translationCache.set(trimmed.toLowerCase(), merged);
          return merged;
        }
      }
    }
  } catch {
    // Graceful offline fallback
  }

  return preNormalized;
}

const KNOWN_COMPOUND_PHRASES = [
  'taj mahal', 'eiffel tower', 'pyramid of giza', 'great pyramid', 'statue of liberty',
  'india gate', 'red fort', 'burj khalifa', 'golden gate', 'london bridge', 'howrah bridge',
  'mount everest', 'niagara falls', 'blue whale', 'great white shark', 'hammerhead shark',
  'sea turtle', 'bullet train', 'hot air balloon', 'mars rover', 'lunar rover',
  'black hole', 'solar system', 'milky way', 'northern lights', 'aurora borealis',
  'ice cream', 'magic book', 'albert einstein', 'isaac newton', 'apj abdul kalam',
  'virat kohli', 'ms dhoni', 'elon musk', 'spider man', 'spider-man', 'iron man',
  'captain america', 'harry potter', 'palm tree', 'golden temple', 'lotus temple',
  'coral reef', 'space station', 'james webb', 'polar bear', 'emperor penguin',
  'flying dragon', 'fire dragon', 'cyber dragon', 'quantum computer',
];

function isNoiseTopicToken(word: string): boolean {
  const lower = word.toLowerCase();
  if (lower.length < 3) return true;
  // Drop pure numbers, prices, currencies, and numeric fragments (e.g. "9", "000", "9000")
  if (/^[\d,₹$€£.%]+$/.test(lower)) return true;
  if (RESEARCH_STOPWORDS.has(lower)) return true;
  const singular = lower.length > 4 && lower.endsWith('s') ? lower.slice(0, -1) : lower;
  if (RESEARCH_STOPWORDS.has(singular)) return true;
  // Filter common English adverbs & participles that are not concrete visual entities
  if (/ly$/.test(lower) && !/(butterfly|dragonfly|firefly|jelly|lily|holly|belly|rally|alley|valley|italy|sicily)/.test(lower)) {
    return true;
  }
  return false;
}

export function extractCandidateTopics(
  rawPrompt: string,
  translatedPrompt?: string
): Array<{ query: string; aliases: string[] }> {
  const results: Array<{ query: string; aliases: string[] }> = [];
  const seen = new Set<string>();

  const hasEnglishTranslation = Boolean(
    translatedPrompt &&
      /[a-zA-Z]{2,}/.test(translatedPrompt) &&
      !/[\u0900-\u097F]/.test(translatedPrompt)
  );

  // When we have a clean English translation, search ONLY the English translation
  // so raw Hindi filler words (e.g. "यूनिफ़ॉर्म", "किट", "आकर", "आरामदायक") never trigger bogus Hindi Wikipedia hits!
  const normalizedRaw = normalizeHinglishToConcepts(rawPrompt);
  const normalizedTranslated = translatedPrompt ? normalizeHinglishToConcepts(translatedPrompt) : '';
  const combinedSearchSources = hasEnglishTranslation
    ? [normalizedTranslated]
    : [normalizedRaw, ...(normalizedTranslated ? [normalizedTranslated] : [])];

  const consumedTokens = new Set<string>();

  // 1. Check multi-word known compounds first across both original & translated text
  const combinedLower = `${normalizedRaw} ${normalizedTranslated}`.toLowerCase();
  for (const phrase of KNOWN_COMPOUND_PHRASES) {
    if (combinedLower.includes(phrase) && !seen.has(phrase)) {
      seen.add(phrase);
      const parts = phrase.split(/\s+/).filter((w) => w.length >= 3);
      parts.forEach((p) => consumedTokens.add(p));
      results.push({ query: phrase, aliases: [phrase, parts[0] || phrase] });
    }
  }

  // 2. Also scan sourceText for concrete novel concepts (skipping stopwords, adverbs, and built-in everyday actors)
  for (const sourceText of combinedSearchSources) {
    const cleaned = sourceText
      .replace(/["'.,!?;:()\[\]{}।\-/]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) continue;

    const tokens = cleaned.split(' ').filter(Boolean);
    for (let i = 0; i < tokens.length; i++) {
      const raw = tokens[i];
      const lower = raw.toLowerCase();
      if (isNoiseTopicToken(lower) || consumedTokens.has(lower)) continue;

      // Try 2-word phrase when both words are meaningful concrete words
      if (i + 1 < tokens.length) {
        const nextRaw = tokens[i + 1];
        const nextLower = nextRaw.toLowerCase();
        if (!isNoiseTopicToken(nextLower) && !consumedTokens.has(nextLower)) {
          const pair = `${raw} ${nextRaw}`;
          const pairLower = pair.toLowerCase();
          const hasNovelToken = !BUILTIN_SINGLE_ACTORS.has(lower) && !BUILTIN_SINGLE_ACTORS.has(nextLower);
          const alreadyCovered = results.some((r) => r.query.toLowerCase().includes(pairLower));
          if (hasNovelToken && !alreadyCovered && !seen.has(pairLower)) {
            const firstIsArch = detectArchetype(lower) !== null;
            const secondIsArch = detectArchetype(nextLower) !== null;
            if (!(firstIsArch && secondIsArch)) {
              seen.add(pairLower);
              consumedTokens.add(lower);
              consumedTokens.add(nextLower);
              results.push({ query: pair, aliases: [pair, raw, nextRaw] });
              i++;
              continue;
            }
          }
        }
      }

      if (!BUILTIN_SINGLE_ACTORS.has(lower) && !seen.has(lower) && !consumedTokens.has(lower)) {
        const alreadyInPhrase = results.some((r) => r.query.toLowerCase().includes(lower));
        if (!alreadyInPhrase) {
          seen.add(lower);
          consumedTokens.add(lower);
          results.push({ query: raw, aliases: [raw] });
        }
      }
    }
  }

  return results.slice(0, 4);
}

function classifyResearchedTopic(
  query: string,
  aliases: string[],
  title: string,
  summary: string,
  categoriesText: string,
  source: string
): ResearchedConcept | null {
  const combined = `${query} ${title} ${summary} ${categoriesText}`.toLowerCase();
  const palette = extractColorPalette(combined);
  const traits = detectVisualTraits(combined);
  const archetype = detectArchetype(combined);

  // Environment inference
  let environmentHint: GroundStyle | 'night' | 'snow' | null = null;
  if (/\b(ocean|marine|sea|underwater|aquatic|coral|whale|shark|octopus|crab|turtle|submarine|island|reef)\b/.test(combined)) {
    environmentHint = 'ocean';
  } else if (/\b(desert|sahara|pyramid|egypt|camel|sand|dune|cactus|sphinx|giza)\b/.test(combined)) {
    environmentHint = 'desert';
  } else if (/\b(paris|eiffel|london|tokyo|mumbai|new york|bullet train|statue of liberty|bridge|skyscraper|metropolis)\b/.test(combined)) {
    environmentHint = 'city';
  } else if (/\b(arctic|antarctic|glacier|polar|penguin|snow|ice|mountain|himalaya|everest)\b/.test(combined)) {
    environmentHint = 'snow';
  } else if (/\b(outer space|spacecraft|planet|galaxy|nebula|orbit|astronaut|rocket|jupiter|saturn|comet|satellite|black hole|astronomy|telescope|mars rover|planet mars)\b/.test(combined)) {
    environmentHint = 'space';
  } else if (/\b(night|festival|diwali|lantern|firework|volcano|lava|aurora|nocturnal|owl)\b/.test(combined)) {
    environmentHint = 'night';
  } else if (/\b(laboratory|computer|dna|atom|artificial intelligence|science|museum)\b/.test(combined)) {
    environmentHint = 'floor';
  } else {
    environmentHint = 'hills';
  }

  // 1. Named specialized built-ins for exact iconic hits (Peacock)
  if (/(peacock|peafowl)/.test(combined)) {
    return {
      query,
      aliases,
      title,
      summary,
      category: 'bird',
      role: 'creature',
      archetype: 'peacock',
      mappedKind: 'animal',
      mappedSpecies: 'peacock',
      primaryColor: '#0284C7',
      secondaryColor: '#10B981',
      accentColor: '#FACC15',
      environmentHint,
      actionHint: 'bounce',
      sizeHint: 23,
      defaultYHint: 69,
      source,
    };
  }

  // 1b. Biographical / real-world figures (Einstein, Newton, Kalam, Cricketers, Astronauts, Leaders) take precedence over incidental tech words in their bio
  if (/(theoretical physicist|physicist|nobel laureate|scientist|astronomer|inventor|cricketer|athlete|musician|actor|actress|politician|president|prime minister|philosopher|\bborn\b.*\d{4})/.test(combined) && !/(animal|species|monument|tower|pyramid|building|vehicle|planet)/.test(query.toLowerCase())) {
    const style = /(astronaut|cosmonaut)/.test(combined)
      ? 'astronaut'
      : /(superhero|spider|bat|iron|hero|ninja|avenger)/.test(combined)
        ? 'ninja'
        : /(king|prince|emperor)/.test(combined)
          ? 'king'
          : /(queen|princess|actress)/.test(combined)
            ? 'queen'
            : /(doctor|physician|surgeon|scientist|physicist|professor|einstein|newton|kalam)/.test(combined)
              ? 'doctor'
              : 'gentleman';
    return {
      query,
      aliases,
      title,
      summary,
      category: 'human',
      role: 'actor',
      mappedKind: 'character_human',
      mappedStyle: style,
      primaryColor: palette.primary,
      secondaryColor: '#1E293B',
      accentColor: palette.accent,
      environmentHint,
      actionHint: 'wave',
      sizeHint: 25,
      defaultYHint: 70,
      source,
    };
  }

  // 2. If we have a crisp high-detail archetype (Taj, Eiffel, Pyramid, Statue of Liberty, Volcano, Whale, Shark, Octopus, Penguin, Owl, Eagle, Flamingo, Giraffe, Camel, Butterfly, Dinosaur, Dragon, Unicorn, Submarine, Bullet Train, Satellite, Telescope, Rover, Drone, DNA, Atom, Guitar, Camera, Waterfall, Cactus, Palm, Crystal, Crown, Sword, Diya, Castle, Pagoda, Bridge, Windmill, Lighthouse)
  if (archetype) {
    const isLandmark = [
      'taj_mahal', 'eiffel_tower', 'pyramid', 'statue_liberty', 'lighthouse',
      'windmill', 'pagoda_temple', 'castle_fort', 'bridge_arch', 'volcano', 'waterfall',
      'cactus', 'palm_tree',
    ].includes(archetype);

    const isSkyOrSpace = [
      'eagle', 'butterfly', 'bee', 'dragon', 'hot_air_balloon', 'drone',
      'satellite', 'planet_ringed', 'comet', 'dna_helix', 'atom',
    ].includes(archetype);

    const isMarine = ['whale', 'shark', 'octopus', 'crab', 'turtle', 'submarine'].includes(archetype);

    let category: ResearchedConcept['category'] = 'object';
    let role: ResearchedConcept['role'] = 'prop';
    let actionHint: IdleActionType = 'float';
    let trailHint: TrailEffectType = 'none';
    let sizeHint = 24;
    let defaultYHint = 68;

    if (archetype.startsWith('dinosaur')) {
      category = 'dinosaur';
      role = 'creature';
      actionHint = 'walk';
      trailHint = 'dust';
      sizeHint = 27;
    } else if (['dragon', 'unicorn'].includes(archetype)) {
      category = 'fantasy';
      role = 'creature';
      actionHint = archetype === 'dragon' ? 'fly' : 'jump';
      trailHint = archetype === 'dragon' ? 'fire' : 'sparkles';
      sizeHint = 26;
      defaultYHint = archetype === 'dragon' ? 38 : 68;
    } else if (['owl', 'eagle', 'penguin', 'flamingo', 'butterfly', 'bee'].includes(archetype)) {
      category = 'bird';
      role = 'creature';
      actionHint = archetype === 'penguin' ? 'bounce' : archetype === 'flamingo' ? 'sway' : 'fly';
      trailHint = archetype === 'butterfly' ? 'sparkles' : 'none';
      sizeHint = archetype === 'bee' || archetype === 'butterfly' ? 17 : 22;
      defaultYHint = isSkyOrSpace ? 34 : 69;
    } else if (['whale', 'shark', 'octopus', 'crab', 'turtle'].includes(archetype)) {
      category = 'sea_creature';
      role = 'creature';
      actionHint = archetype === 'crab' ? 'walk' : 'swim';
      trailHint = 'bubbles';
      sizeHint = archetype === 'whale' ? 30 : 23;
      defaultYHint = archetype === 'crab' ? 76 : 62;
    } else if (['submarine', 'bullet_train', 'hot_air_balloon', 'rover', 'drone'].includes(archetype)) {
      category = 'vehicle';
      role = 'vehicle';
      actionHint =
        archetype === 'submarine'
          ? 'swim'
          : archetype === 'bullet_train' || archetype === 'rover'
            ? 'drive'
            : 'fly';
      trailHint =
        archetype === 'submarine'
          ? 'bubbles'
          : archetype === 'bullet_train'
            ? 'speedlines'
            : archetype === 'rover'
              ? 'dust'
              : 'none';
      sizeHint = archetype === 'bullet_train' ? 32 : 25;
      defaultYHint = archetype === 'hot_air_balloon' || archetype === 'drone' ? 34 : 68;
    } else if (['planet_ringed', 'satellite', 'comet', 'dna_helix', 'atom'].includes(archetype)) {
      category = 'space';
      role = 'phenomenon';
      actionHint = archetype === 'atom' || archetype === 'planet_ringed' ? 'orbit' : 'float';
      trailHint = archetype === 'comet' ? 'fire' : 'sparkles';
      sizeHint = 24;
      defaultYHint = 36;
    } else if (isLandmark) {
      category = archetype === 'volcano' || archetype === 'waterfall' || archetype === 'cactus' || archetype === 'palm_tree'
        ? 'nature'
        : 'monument';
      role = 'landmark';
      actionHint = archetype === 'volcano' || archetype === 'waterfall' || archetype === 'lighthouse' ? 'pulse' : 'none';
      trailHint = archetype === 'volcano' ? 'smoke' : 'none';
      sizeHint = 34;
      defaultYHint = 56;
    } else if (['computer_ai', 'camera', 'telescope'].includes(archetype)) {
      category = 'tech';
      role = 'prop';
      actionHint = 'pulse';
      sizeHint = 24;
      defaultYHint = 65;
    } else if (archetype === 'guitar') {
      category = 'music';
      role = 'prop';
      actionHint = 'sway';
      trailHint = 'sparkles';
      sizeHint = 23;
      defaultYHint = 66;
    } else if (['pizza', 'ice_cream'].includes(archetype)) {
      category = 'food';
      role = 'prop';
      actionHint = 'bounce';
      sizeHint = 20;
      defaultYHint = 67;
    } else if (['diya_lantern', 'crown', 'crystal', 'sword_shield', 'book_magic'].includes(archetype)) {
      category = archetype === 'diya_lantern' ? 'festival' : 'object';
      role = 'prop';
      actionHint = 'float';
      trailHint = 'sparkles';
      sizeHint = 22;
      defaultYHint = 64;
    } else if (['giraffe', 'camel'].includes(archetype)) {
      category = 'animal';
      role = 'creature';
      actionHint = 'walk';
      trailHint = 'dust';
      sizeHint = 26;
      defaultYHint = 67;
    }

    if (isMarine && !environmentHint) environmentHint = 'ocean';

    return {
      query,
      aliases,
      title,
      summary,
      category,
      role,
      archetype,
      mappedKind: 'custom_shape',
      primaryColor: palette.primary,
      secondaryColor: palette.secondary,
      accentColor: palette.accent,
      environmentHint,
      actionHint,
      trailHint,
      sizeHint,
      defaultYHint,
      customShapes: synthesizeVectorIllustration(archetype, palette, traits),
      source,
    };
  }

  // 3. Recognized Mammals / Birds / Famous People / Buildings via specialized 2D rigs
  if (/\b(panda|polar bear|grizzly|tiger|lion|cheetah|leopard|wolf|fox|monkey|gorilla|dog|cat|rabbit|elephant|mammoth)\b/.test(combined)) {
    let species = 'cat';
    if (/\bpanda\b/.test(combined)) species = 'panda';
    else if (/\b(bear|polar)\b/.test(combined)) species = 'bear';
    else if (/\b(lion|tiger|cheetah|leopard)\b/.test(combined)) species = 'lion';
    else if (/\b(elephant|mammoth)\b/.test(combined)) species = 'elephant';
    else if (/\b(rabbit|hare|bunny)\b/.test(combined)) species = 'rabbit';
    else if (/\b(monkey|ape|gorilla)\b/.test(combined)) species = 'monkey';
    else if (/\b(dog|wolf|fox)\b/.test(combined)) species = 'dog';
    else if (/\b(snake|cobra|python)\b/.test(combined)) species = 'snake';

    return {
      query,
      aliases,
      title,
      summary,
      category: 'animal',
      role: 'creature',
      mappedKind: 'animal',
      mappedSpecies: species,
      primaryColor: species === 'panda' ? '#F8FAFC' : palette.primary,
      secondaryColor: species === 'panda' ? '#0F172A' : palette.secondary,
      accentColor: palette.accent,
      environmentHint,
      actionHint: 'jump',
      sizeHint: 22,
      defaultYHint: 70,
      source,
    };
  }

  if (/\b(superhero|spider-man|spiderman|batman|iron man|avengers|cricketer|player|athlete|singer|actor|musician|scientist|physicist|astronaut|president|philosopher|inventor)\b/.test(combined)) {
    const style = /\b(astronaut|cosmonaut)\b/.test(combined)
      ? 'astronaut'
      : /\b(superhero|spider-man|spiderman|batman|iron man|hero|ninja|avengers|avenger)\b/.test(combined)
        ? 'ninja'
        : /\b(king|prince|emperor)\b/.test(combined)
          ? 'king'
          : /\b(queen|princess|empress)\b/.test(combined)
            ? 'queen'
            : /\b(doctor|physician|surgeon|scientist|physicist|professor|einstein|newton|kalam)\b/.test(combined)
              ? 'doctor'
              : 'gentleman';
    return {
      query,
      aliases,
      title,
      summary,
      category: 'human',
      role: 'actor',
      mappedKind: 'character_human',
      mappedStyle: style,
      primaryColor: palette.primary,
      secondaryColor: '#1E293B',
      accentColor: palette.accent,
      environmentHint,
      actionHint: style === 'ninja' ? 'run' : 'wave',
      sizeHint: 25,
      defaultYHint: 70,
      source,
    };
  }

  if (/(festival|diwali|holi|christmas|carnival|fireworks|celebration)/.test(combined)) {
    return {
      query,
      aliases,
      title,
      summary,
      category: 'festival',
      role: 'phenomenon',
      mappedKind: 'star_burst',
      primaryColor: '#FACC15',
      accentColor: '#EC4899',
      environmentHint: 'night',
      actionHint: 'pulse',
      trailHint: 'sparkles',
      sizeHint: 22,
      defaultYHint: 40,
      source,
    };
  }

  if (/(spacecraft|spaceship|rocket|falcon|saturn v|shuttle|apollo)/.test(combined)) {
    return {
      query,
      aliases,
      title,
      summary,
      category: 'space',
      role: 'vehicle',
      mappedKind: 'rocket',
      primaryColor: '#F8FAFC',
      secondaryColor: '#EF4444',
      accentColor: '#FACC15',
      environmentHint: 'space',
      actionHint: 'fly',
      trailHint: 'fire',
      sizeHint: 24,
      defaultYHint: 48,
      source,
    };
  }

  // 4. Universal Procedural Trait Synthesizer for ANY unseen object/creature/invention!
  const category: ResearchedConcept['category'] = traits.hasFins
    ? 'sea_creature'
    : traits.hasWings
      ? 'bird'
      : traits.hasDome || traits.hasTower || traits.hasPyramid
        ? 'monument'
        : traits.hasScreen || traits.hasLens
          ? 'tech'
          : traits.hasLeaves
            ? 'nature'
            : traits.isLiving
              ? 'animal'
              : 'object';

  const role: ResearchedConcept['role'] =
    category === 'monument' || category === 'nature'
      ? 'landmark'
      : traits.hasWheels
        ? 'vehicle'
        : traits.isLiving
          ? 'creature'
          : 'prop';

  const actionHint: IdleActionType = traits.hasWings
    ? 'fly'
    : traits.hasFins || traits.hasTentacles
      ? 'swim'
      : traits.hasWheels
        ? 'drive'
        : traits.hasLegs
          ? 'walk'
          : traits.hasRing
            ? 'orbit'
            : role === 'landmark'
              ? 'none'
              : 'float';

  const traitLabels = Object.entries(traits)
    .filter(([, v]) => v)
    .map(([k]) => k);

  // Never emit generic featureless oval/minus-sign placeholders for abstract concepts, numbers, or unrelated hits!
  const concreteTraits = traitLabels.filter((t) => t !== 'isLiving');
  if (concreteTraits.length === 0) {
    return null;
  }

  return {
    query,
    aliases,
    title,
    summary,
    category,
    role,
    traits: traitLabels,
    mappedKind: 'custom_shape',
    primaryColor: palette.primary,
    secondaryColor: palette.secondary,
    accentColor: palette.accent,
    environmentHint,
    actionHint,
    trailHint: traits.hasFlame ? 'fire' : traits.hasFins ? 'bubbles' : 'none',
    sizeHint: role === 'landmark' ? 32 : 24,
    defaultYHint: actionHint === 'fly' ? 36 : role === 'landmark' ? 56 : 68,
    customShapes: synthesizeVectorIllustration(null, palette, traits),
    source,
  };
}

async function researchSingleTopicOnline(
  candidate: { query: string; aliases: string[] }
): Promise<ResearchedConcept | null> {
  const topic = candidate.query.trim();
  const cacheKey = topic.toLowerCase();
  if (researchCache.has(cacheKey)) {
    const cached = researchCache.get(cacheKey);
    if (!cached) return null;
    return {
      ...cached,
      aliases: Array.from(new Set([...(cached.aliases || []), ...candidate.aliases])),
    };
  }

  let resolvedTitle = topic;
  let hiExtract = '';

  // 1. If Devanagari script is present, resolve Hindi Wikipedia ONLY when the Hindi article title truly matches!
  if (/[\u0900-\u097F]/.test(topic)) {
    let matchedHindiWiki = false;
    try {
      const hiUrl = `https://hi.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        topic
      )}&gsrlimit=2&prop=langlinks|extracts&lllang=en&exintro=1&explaintext=1&format=json`;
      const hiRes = await fetch(hiUrl, {
        headers: { 'User-Agent': 'MotionFrameStudio/2.0' },
        signal: AbortSignal.timeout(4000),
      });
      if (hiRes.ok) {
        const hiJson = (await hiRes.json()) as {
          query?: {
            pages?: Record<string, { title?: string; extract?: string; langlinks?: { '*'?: string }[] }>;
          };
        };
        const qTokens = topic
          .toLowerCase()
          .split(/[\s\-_/,()]+/)
          .filter((w) => w.length >= 2 && !RESEARCH_STOPWORDS.has(w) && !/^[\d,₹$]+$/.test(w));
        const pages = Object.values(hiJson?.query?.pages || {});
        const matchingPage = pages.find((p) => {
          const pTitle = (p.title || '').toLowerCase();
          if (!pTitle || qTokens.length === 0) return false;
          return qTokens.some((qt) => pTitle.includes(qt) || qt.includes(pTitle));
        });
        if (matchingPage) {
          matchedHindiWiki = true;
          hiExtract = matchingPage.extract || '';
          const enLink = matchingPage.langlinks?.[0]?.['*'];
          if (enLink) resolvedTitle = enLink;
          else if (matchingPage.title) resolvedTitle = matchingPage.title;
        }
      }
    } catch {
      // Ignore timeout
    }
    // If Hindi Wikipedia had NO title-matching article, never fall through to English search with raw Devanagari
    if (!matchedHindiWiki) {
      researchCache.set(cacheKey, null);
      return null;
    }
  }

  // 2. Query English Wikipedia REST summary + Wikipedia Search (with extracts & categories) + DuckDuckGo Instant Answer in parallel
  const formattedDirectTitle = resolvedTitle
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('_');

  const [directSumRes, wikiSearchRes, ddgRes] = await Promise.allSettled([
    fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(formattedDirectTitle)}`,
      { headers: { 'User-Agent': 'MotionFrameStudio/2.0' }, signal: AbortSignal.timeout(4000) }
    ),
    fetch(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        resolvedTitle
      )}&gsrlimit=3&prop=extracts|categories|description&exintro=1&explaintext=1&cllimit=8&format=json`,
      { headers: { 'User-Agent': 'MotionFrameStudio/2.0' }, signal: AbortSignal.timeout(4200) }
    ),
    fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(
        resolvedTitle
      )}&format=json&no_html=1&skip_disambig=1`,
      { headers: { 'User-Agent': 'MotionFrameStudio/2.0' }, signal: AbortSignal.timeout(4000) }
    ),
  ]);

  let finalTitle = resolvedTitle;
  let summaryText = '';
  let categoriesText = '';
  let source = 'Wikipedia + Web';

  const isRelevantWikiTitle = (queryText: string, candidateTitle: string): boolean => {
    const qNorm = queryText.toLowerCase().trim();
    const tNorm = candidateTitle.toLowerCase().trim();
    if (!qNorm || !tNorm) return false;
    if (qNorm === tNorm) return true;
    // Direct substring match when meaningful length (>= 4 chars)
    if (qNorm.length >= 4 && (tNorm.includes(qNorm) || qNorm.includes(tNorm))) return true;
    const qTokens = qNorm
      .split(/[\s\-_/]+/)
      .filter((w) => w.length >= 3 && !RESEARCH_STOPWORDS.has(w));
    if (qTokens.length === 0) return false;
    const tTokens = tNorm.split(/[\s\-_/().,]+/).filter((w) => w.length >= 3);
    // Reject acronym/unrelated redirects like "uniform" -> "URL", "kit" -> "Insect"
    return qTokens.some((qt) =>
      tTokens.some((tt) => tt === qt || (qt.length >= 4 && tt.length >= 4 && (tt.startsWith(qt) || qt.startsWith(tt))))
    );
  };

  if (directSumRes.status === 'fulfilled' && directSumRes.value.ok) {
    try {
      const directJson = (await directSumRes.value.json()) as {
        type?: string;
        title?: string;
        description?: string;
        extract?: string;
      };
      const candidateTitle = directJson.title || finalTitle;
      if (
        directJson.type !== 'disambiguation' &&
        directJson.extract &&
        isRelevantWikiTitle(resolvedTitle, candidateTitle)
      ) {
        finalTitle = candidateTitle;
        summaryText = `${directJson.description ? directJson.description + '. ' : ''}${directJson.extract}`.trim();
      }
    } catch {
      // Ignore parse error
    }
  }

  if (wikiSearchRes.status === 'fulfilled' && wikiSearchRes.value.ok) {
    try {
      const wsJson = (await wikiSearchRes.value.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              index?: number;
              title?: string;
              description?: string;
              extract?: string;
              categories?: { title?: string }[];
            }
          >;
        };
      };
      const pages = Object.values(wsJson?.query?.pages || {}).sort(
        (a, b) => (a.index ?? 99) - (b.index ?? 99)
      );
      const normTopic = resolvedTitle.toLowerCase();
      const bestPage =
        pages.find((p) => (p.title || '').toLowerCase() === normTopic) ||
        pages.find((p) => (p.title || '').toLowerCase().includes(normTopic) && isRelevantWikiTitle(resolvedTitle, p.title || '')) ||
        pages.find((p) => isRelevantWikiTitle(resolvedTitle, p.title || ''));

      if (bestPage) {
        if (!summaryText && bestPage.extract) {
          finalTitle = bestPage.title || finalTitle;
          summaryText = `${bestPage.description ? bestPage.description + '. ' : ''}${bestPage.extract}`.trim();
        }
        categoriesText = (bestPage.categories || [])
          .map((c) => (c.title || '').replace(/^Category:/i, ''))
          .join(', ');
      }
    } catch {
      // Ignore parse error
    }
  }

  if (!summaryText && ddgRes.status === 'fulfilled' && ddgRes.value.ok) {
    try {
      const ddgJson = (await ddgRes.value.json()) as {
        Heading?: string;
        AbstractText?: string;
        RelatedTopics?: Array<{ Text?: string }>;
      };
      const ddgTitle = ddgJson.Heading || '';
      if (ddgJson.AbstractText && ddgTitle && isRelevantWikiTitle(resolvedTitle, ddgTitle)) {
        finalTitle = ddgTitle;
        summaryText = ddgJson.AbstractText;
        source = 'DuckDuckGo Web';
      } else if (ddgJson.RelatedTopics?.[0]?.Text && ddgTitle && isRelevantWikiTitle(resolvedTitle, ddgTitle)) {
        finalTitle = ddgTitle;
        summaryText = ddgJson.RelatedTopics[0].Text;
        source = 'DuckDuckGo Web';
      }
    } catch {
      // Ignore parse error
    }
  }

  if (!summaryText && hiExtract && resolvedTitle !== topic && !/[\u0900-\u097F]/.test(resolvedTitle)) {
    summaryText = hiExtract;
    source = 'Hindi Wikipedia';
  }

  // Fallback: even if public APIs are temporarily unreachable or phrase is creative/invented (e.g. "cyber dragon"),
  // synthesize locally from archetype & visual traits if recognized!
  if (!summaryText) {
    const localArch = detectArchetype(topic);
    const localTraits = detectVisualTraits(topic);
    const hasAnyTrait = Object.values(localTraits).some(Boolean);
    if (!localArch && !hasAnyTrait) {
      researchCache.set(cacheKey, null);
      return null;
    }
    const cleanTitle = topic
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    summaryText = `Synthesized visual concept for ${cleanTitle}.`;
    source = 'Neural Vector Synthesis';
    finalTitle = cleanTitle;
  }

  const conciseSummary =
    summaryText
      .split(/(?<=[.!?।])\s+/)
      .slice(0, 2)
      .join(' ')
      .slice(0, 260) || summaryText.slice(0, 260);

  const classified = classifyResearchedTopic(
    topic,
    candidate.aliases,
    finalTitle,
    conciseSummary,
    categoriesText,
    source
  );

  if (researchCache.size > 300) {
    const firstKey = researchCache.keys().next().value;
    if (firstKey) researchCache.delete(firstKey);
  }
  researchCache.set(cacheKey, classified);
  return classified;
}

function buildBrainScenePlan(
  rawPrompt: string,
  translatedPrompt: string,
  concepts: ResearchedConcept[]
): ResearchedScenePlan {
  const promptAndTranslated = `${rawPrompt} ${translatedPrompt}`.toLowerCase();
  const conceptTitlesAndEnv = concepts
    .map((c) => `${c.title} ${c.archetype || ''} ${c.environmentHint || ''}`)
    .join(' ')
    .toLowerCase();
  const combined = `${promptAndTranslated} ${conceptTitlesAndEnv}`;

  let environmentHint: ResearchedScenePlan['environmentHint'] = null;
  const conceptEnv = concepts.find((c) => c.environmentHint)?.environmentHint ?? null;
  if (/\b(ocean|underwater|deep sea|coral|whale|shark|octopus|submarine|marine)\b/.test(combined)) {
    environmentHint = 'ocean';
  } else if (/\b(outer space|spacecraft|galaxy|planet|orbit|black hole|astronaut|satellite|comet|moon|mars rover|planet mars|solar system)\b/.test(combined)) {
    environmentHint = 'space';
  } else if (/\b(desert|pyramid|sahara|camel|dune|cactus|egypt|giza)\b/.test(combined)) {
    environmentHint = 'desert';
  } else if (/\b(snow|arctic|antarctic|glacier|penguin|everest|winter)\b/.test(combined)) {
    environmentHint = 'snow';
  } else if (/\b(lab|laboratory|pathology|clinic|hospital|microscope|classroom|dna)\b/.test(promptAndTranslated)) {
    environmentHint = 'floor';
  } else if (/\b(city|paris|eiffel|london|tokyo|mumbai|bullet train|bridge|street|skyline|statue of liberty)\b/.test(combined)) {
    environmentHint = 'city';
  } else if (/\b(night|volcano|diwali|lantern|aurora|festival)\b/.test(promptAndTranslated)) {
    environmentHint = 'night';
  } else if (conceptEnv) {
    environmentHint = conceptEnv;
  }

  let visualStyleHint: VisualStyle | undefined;
  if (/(neon|cyberpunk|cyber|futuristic|hologram|laser)/.test(combined)) visualStyleHint = 'neon';
  else if (/(anime|sakura|samurai|manga)/.test(combined)) visualStyleHint = 'anime';
  else if (/(fairy|unicorn|magic|storybook|castle|dragon)/.test(combined)) visualStyleHint = 'storybook';
  else if (/(ancient|pyramid|historical|museum|vintage|einstein)/.test(combined)) visualStyleHint = 'cinematic';

  let atmosphereHint: AtmosphereEffect | null = null;
  if (environmentHint === 'space' || environmentHint === 'night') atmosphereHint = 'stars';
  else if (environmentHint === 'ocean') atmosphereHint = 'bubbles';
  else if (/\b(magic|dragon|unicorn|crystal|festival|diwali|dna|atom)\b/.test(combined)) atmosphereHint = 'sparkles';
  else if (environmentHint === 'snow') atmosphereHint = 'snow';

  let bgmHint: BgmMood | undefined;
  if (/(dragon|space|volcano|pyramid|statue|castle|rocket|mars|black hole|epic)/.test(combined)) bgmHint = 'epic';
  else if (/(cyber|chase|race|bullet train|fight|battle|shark)/.test(combined)) bgmHint = 'action';
  else if (/(crying|sad|emotional)/.test(combined)) bgmHint = 'emotional';
  else if (/(night|rain|moon|waterfall|ocean|whale)/.test(combined)) bgmHint = 'lofi';

  const firstSummary = concepts[0]?.summary;
  const narrationSummary = firstSummary
    ? `${rawPrompt.trim()}. ${firstSummary}`
    : undefined;

  return {
    translatedPrompt: translatedPrompt || undefined,
    environmentHint,
    visualStyleHint,
    bgmHint,
    atmosphereHint,
    narrationSummary,
    researchedAt: Date.now(),
  };
}

export async function runAutonomousBrainResearch(prompt: string): Promise<BrainResearchResult> {
  const translatedPrompt = await translateToEnglishOnline(prompt);
  const candidates = extractCandidateTopics(prompt, translatedPrompt);

  if (candidates.length === 0) {
    return {
      concepts: [],
      scenePlan: buildBrainScenePlan(prompt, translatedPrompt, []),
      researchedAt: Date.now(),
    };
  }

  const settled = await Promise.all(candidates.map((c) => researchSingleTopicOnline(c)));
  const concepts: ResearchedConcept[] = [];
  const seenTitles = new Set<string>();

  for (const item of settled) {
    if (!item) continue;
    const key = item.title.toLowerCase();
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    concepts.push(item);
  }

  return {
    concepts,
    scenePlan: buildBrainScenePlan(prompt, translatedPrompt, concepts),
    researchedAt: Date.now(),
  };
}
