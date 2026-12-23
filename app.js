'use strict';
/* Homework v2 — companion that sits WITH the child.
   Child mode: Socratic session over tonight's worksheet (photo/OCR, topic,
   or sample) + a 60-second fluency sprint. The companion never states a
   worked answer: every companion line, chip and generated nudge passes the
   banned-answer guard below.
   Parent mode: the v1 method brief + the session summary.
   Voice is honest: the shell can record and play back the child's own
   voice ("Say it out loud" + self-check). There is NO transcription and
   NO text-to-speech, and the app never claims either. */

const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('hw2.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hw2.' + k, JSON.stringify(v)); } catch { /* full/blocked */ } }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ================= Pebble (companion character, painted art) =================
   DESIGN-v5: Pebble is generated gouache illustration (Neon character
   lock, DESIGN-v5 §2), one consistent terracotta river stone across
   four painted state tiles. Engine states map onto the painted
   states: idle->greeting, listening->greeting, thinking->thinking,
   celebrating->celebrating, stuck->stuck-with-you. */
const PEBBLE_ART = {
  idle: 'art/pebble-greeting.webp',
  listening: 'art/pebble-greeting.webp',
  thinking: 'art/pebble-thinking.webp',
  celebrating: 'art/pebble-celebrating.webp',
  stuck: 'art/pebble-stuck.webp'
};
function pebble(state, size) {
  const src = PEBBLE_ART[state] || PEBBLE_ART.idle;
  return '<img class="pip-img" src="' + src + '" width="' + size + '" height="' + size +
    '" alt="" aria-hidden="true" draggable="false">';
}
function setPip(el, state, size) { if (el) el.innerHTML = pebble(state, size); }

/* ================= v1 engine: parent brief + banned-answer guard ================= */
function bannedForFraction(a, b, op, c, d) {
  const out = [];
  const push = (n, dn) => {
    if (!dn) return;
    const g = gcd(Math.abs(n), Math.abs(dn)) || 1; n /= g; dn /= g;
    if (dn === 1) { out.push(String(n)); return; }
    out.push(n + '/' + dn);
    if (Math.abs(n) > dn) out.push(Math.floor(n / dn) + ' ' + (n % dn) + '/' + dn);
    const dec = n / dn;
    if (Number.isFinite(dec)) out.push(String(Math.round(dec * 1000) / 1000));
  };
  if (op && c != null) {
    if (op === '+') push(a * d + c * b, b * d);
    else if (op === '-') push(a * d - c * b, b * d);
    else if (op === 'x') push(a * c, b * d);
    else if (op === '/') push(a * d, b * c);
  }
  return out.filter(s => s !== '0');
}
const SAFE = {
  learning: 'Working through a new method in small steps.',
  why: 'Steps practised tonight become easy marks later.',
  say: 'Show me how your teacher started this one in class.',
  ask: 'What is the very first step here?',
  check: 'Can you talk me through the first step?',
  nudge: 'Look again at the question. What is the very first step?'
};
function fractionsTopic(text) {
  const pairs = [...text.matchAll(/(\d+)\s*\/\s*(\d+)/g)]
    .map(m => ({ a: +m[1], b: +m[2], end: m.index + m[0].length, start: m.index }))
    .filter(p => p.b > 0);
  let op = null;
  if (pairs.length >= 2) {
    const between = text.slice(pairs[0].end, pairs[1].start);
    const m = between.match(/([+\-−×x*÷\/])/);
    if (m) op = m[1] === '*' || m[1] === '×' ? 'x' : m[1] === '÷' ? '/' : m[1];
  }
  const p = pairs[0], q = pairs[1];
  const banned = [];
  if (/simplif|reduce|lowest terms/i.test(text) && p) {
    const g = gcd(p.a, p.b) || 1;
    if (g > 1) banned.push((p.a / g) + '/' + (p.b / g));
  }
  if (p && q && op) banned.push(...bannedForFraction(p.a, p.b, op, q.a, q.b));
  if (p && q && !op) banned.push(...bannedForFraction(p.a, p.b, '+', q.a, q.b));
  const base = {
    title: 'Fractions',
    learning: 'Working with parts of a whole, written as fractions.',
    why: 'Fractions sit under money, measures and later algebra.',
    say: 'Talk me through what the top and bottom numbers mean here.',
    ask: ['What does the bottom number split the whole into?', 'What does the top number count?', 'Can you draw this one as a picture?'],
    check: 'Can you show me one fraction bigger than this one?',
    banned
  };
  if (p && q && (op === '+' || op === '-') && p.b !== q.b) {
    base.title = op === '+' ? 'Adding fractions' : 'Subtracting fractions';
    base.learning = 'Making different fraction pieces the same size before ' + (op === '+' ? 'adding' : 'taking') + ' them.';
    base.why = 'Pieces only count together when they are the same size.';
    base.say = 'Good spot, these pieces are different sizes. Let\u2019s cut them so they match before we count.';
    base.ask = ['Are the bottom numbers the same or different?', 'How can you cut the pieces so they match?', 'Once they match, how do you count them?'];
    base.check = 'Why did we change the piece sizes first?';
  } else if (p && q && op === 'x') {
    base.title = 'Multiplying fractions';
    base.learning = 'Finding a part of a part, like half of a third.';
    base.why = 'This is how recipes and scale problems really work.';
    base.say = 'Let\u2019s draw it. Shade the first fraction, then take a part of that part.';
    base.ask = ['What are we taking a part of?', 'How does your drawing show the overlap?', 'Do the pieces get bigger or smaller?'];
    base.check = 'Why is the result smaller than both fractions?';
  } else if (p && q && (op === '+' || op === '-')) {
    base.title = op === '+' ? 'Adding fractions' : 'Subtracting fractions';
    base.learning = 'Counting fraction pieces that are already the same size.';
    base.why = 'Same-size pieces are the easy case. Spotting that saves time.';
    base.say = 'Look at the bottom numbers first. Tell me what you notice.';
    base.ask = ['Are the bottom numbers the same or different?', 'So which number changes when we count?', 'Which number stays exactly the same?'];
    base.check = 'Why does the bottom number stay the same?';
  }
  return base;
}
function divisionTopic(text) {
  const m = text.match(/(\d+)\s*(?:÷|\/)\s*(\d+)/) || text.match(/(\d+)\s+divided by\s+(\d+)/i);
  const banned = [];
  if (m) {
    const a = +m[1], b = +m[2];
    if (b > 0 && a >= b) banned.push(String(Math.floor(a / b)));
  }
  return {
    title: 'Long division',
    learning: 'Splitting a big number into equal groups, one step at a time.',
    why: 'Small repeatable steps make big divisions feel manageable.',
    say: 'It looks big, I know. Let\u2019s take one digit at a time and repeat the same steps.',
    ask: ['How many times does the outside number fit?', 'What do you take away after multiplying?', 'What\u2019s left, and which digit comes down next?'],
    check: 'How can multiplying check your division?',
    banned
  };
}
function wordProblemTopic(text) {
  const nums = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  const banned = [];
  if (nums.length >= 2) {
    const [a, b] = nums;
    for (const v of [a + b, a - b, a * b, b ? a / b : NaN]) {
      if (Number.isFinite(v) && v >= 2 && Number.isInteger(v)) banned.push(String(v));
    }
  }
  return {
    title: 'Word problems',
    learning: 'Reading a story problem and choosing which operation fits.',
    why: 'Real-life maths never tells you which sign to use.',
    say: 'Forget the numbers for a second. Tell me the story in your own words.',
    ask: ['What is the question asking you to find?', 'Will the answer be bigger or smaller?', 'Are things joined, removed, repeated, or shared?'],
    check: 'Which clue made you pick that operation?',
    banned
  };
}
const TOPICS = {
  photosynthesis: { title: 'Photosynthesis', learning: 'How plants make their own food using sunlight, air and water.', why: 'This process sits under nearly all life on Earth.', say: 'Let\u2019s find the three things a plant needs, right in your book.', ask: ['What does the leaf take in from the air?', 'Where does the plant\u2019s energy come from?', 'What does the plant make, and what does it let out?'], check: 'Can you name the three ingredients without looking?', banned: [] },
  volcanoes: { title: 'Volcanoes: reading', learning: 'Finding facts in the passage to back up science answers.', why: 'Good readers prove ideas from the text, not guesses.', say: 'No guessing from memory. Let\u2019s be detectives and hunt for proof on the page.', ask: ['Which word in the question should we hunt for?', 'Can you point to the line with that clue?', 'Can you say that line in your own words?'], check: 'Which words on the page prove your idea?', banned: [] },
  adjectives: { title: 'Describing words', learning: 'Choosing strong describing words so readers can picture the scene.', why: 'The right describing word brings plain sentences to life.', say: 'Close your eyes and picture this scene. Help me see it with your words.', ask: ['What in your sentence are you describing?', 'How does it look, sound, or feel?', 'Could a stronger word paint a clearer picture?'], check: 'Which describing word changed your sentence most?', banned: [] },
  reading: { title: 'Reading for evidence', learning: 'Answering from the text, using its words as evidence.', why: 'Marks go to answers the page can prove.', say: 'The answer is hiding on this page. Let\u2019s hunt for the line that proves it.', ask: ['Which word in the question should we hunt for?', 'Can you point to the line with that clue?', 'Can you say that line in your own words?'], check: 'Which words on the page prove your idea?', banned: [] },
  generic: { title: 'Tonight\u2019s homework', learning: SAFE.learning, why: SAFE.why, say: SAFE.say, ask: ['What is the very first step here?', 'What did you do on the last one like this?', 'Which part feels stuck, the numbers or the idea?'], check: SAFE.check, banned: [] }
};
function explainText(raw) {
  const text = String(raw || '').replace(/\s+/g, ' ').trim();
  const low = text.toLowerCase();
  let t;
  if (/photosynthesis|chlorophyll/.test(low)) t = TOPICS.photosynthesis;
  else if (/volcano|magma|lava|erupt/.test(low)) t = TOPICS.volcanoes;
  else if (/\d+\s*\/\s*\d+|fraction|numerator|denominator/.test(low)) t = fractionsTopic(text);
  else if (/long division|divided by|÷|quotient/.test(low)) t = divisionTopic(text);
  else if (/adjective|describing word|adverb|\bsimile\b|\bmetaphor\b/.test(low)) t = TOPICS.adjectives;
  else if (/passage|evidence|author|paragraph|the text|reading/.test(low)) t = TOPICS.reading;
  else if ((text.match(/\d+(?:\.\d+)?/g) || []).length >= 2 &&
           /how many|how much|altogether|left|each|every|per\b|buys?|bought|has|have|gives?|gave|needs?|cost/.test(low)) t = wordProblemTopic(text);
  else t = TOPICS.generic;
  return guard({ ...t, ask: [...t.ask], banned: [...(t.banned || [])] });
}
function containsBanned(field, banned) {
  return (banned || []).some(b => {
    const e = String(b).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(^|[^0-9])' + e + '([^0-9]|$)').test(field);
  });
}
function guard(r) {
  for (const k of ['title', 'learning', 'why', 'say', 'check']) {
    if (containsBanned(r[k], r.banned)) r[k] = SAFE[k] || r[k];
  }
  r.ask = r.ask.map(a => containsBanned(a, r.banned) ? SAFE.ask : a);
  return r;
}
function safeLine(s, banned) { return containsBanned(s, banned) ? SAFE.nudge : s; }

/* ================= worksheet parsing -> session questions ================= */
function parseQuestions(text) {
  const qs = [];
  const spans = [];
  const fracRe = /(\d+)\s*\/\s*(\d+)\s*([+\-−×x*÷])\s*(\d+)\s*\/\s*(\d+)/g;
  let m;
  while ((m = fracRe.exec(text)) && qs.length < 4) {
    const op = m[3] === '*' || m[3] === '×' ? 'x' : m[3] === '÷' ? '/' : m[3];
    qs.push({ kind: 'frac', a: +m[1], b: +m[2], op, c: +m[4], d: +m[5], label: m[1] + '/' + m[2] + ' ' + (op === 'x' ? '×' : op) + ' ' + m[4] + '/' + m[5] });
    spans.push([m.index, m.index + m[0].length]);
  }
  const rest = text.split('').map((ch, i) => spans.some(([s, e]) => i >= s && i < e) ? ' ' : ch).join('');
  const multRe = /(\d+)\s*[×x*]\s*(\d+)/g;
  while ((m = multRe.exec(rest)) && qs.length < 4) {
    if (+m[1] >= 2 && +m[2] >= 2) qs.push({ kind: 'mult', a: +m[1], b: +m[2], label: m[1] + ' × ' + m[2] });
  }
  const divRe = /(\d+)\s*÷\s*(\d+)/g;
  while ((m = divRe.exec(rest)) && qs.length < 4) {
    if (+m[2] > 0 && +m[1] >= +m[2]) qs.push({ kind: 'div', a: +m[1], b: +m[2], label: m[1] + ' ÷ ' + m[2] });
  }
  const seen = new Set();
  return qs.filter(q => { const k = q.label; if (seen.has(k)) return false; seen.add(k); return true; });
}
function lcm(a, b) { return a * b / (gcd(a, b) || 1); }

function stepsForQuestion(q, qi) {
  const steps = [];
  const tag = { qIndex: qi, qlabel: q.label };
  if (q.kind === 'frac' && (q.op === '+' || q.op === '-')) {
    const verb = q.op === '+' ? 'add' : 'take away';
    steps.push({ ...tag, type: 'chips', pill: 'Question ' + (qi + 1),
      bubble: 'Look at the two bottom numbers. Are they the same, or different?',
      chips: [{ t: 'Same', right: q.b === q.d }, { t: 'Different', right: q.b !== q.d }],
      nudge: 'Bottom numbers are the ones under the line. Compare those two.',
      stuckLabel: 'Spotting same or different piece sizes', clickedLabel: 'Spotted the piece sizes' });
    steps.push({ ...tag, type: 'bar', pill: 'Question ' + (qi + 1), segs: q.b, need: q.a,
      bubble: 'Shade ' + q.a + ' of the ' + q.b + ' pieces. That is the first fraction.',
      nudge: 'The top number tells how many pieces to shade. Count them out loud.',
      stuckLabel: 'Shading the first fraction', clickedLabel: 'Shading fractions on the bar' });
    if (q.b !== q.d) {
      const L = lcm(q.b, q.d);
      const opts = [...new Set([L, q.b, q.b * q.d, L + q.b])].filter(n => !containsBanned(String(n), bannedForFraction(q.a, q.b, q.op, q.c, q.d)));
      if (opts.includes(L)) steps.push({ ...tag, type: 'chips', pill: 'Question ' + (qi + 1),
        bubble: 'To ' + verb + ', the pieces must match. Which bottom number can both become?',
        chips: shuffle(opts.map(n => ({ t: String(n), right: n === L }))),
        nudge: 'Think about multiples. Which number do both bottom numbers divide into?',
        stuckLabel: 'Finding a matching piece size', clickedLabel: 'Matching piece sizes' });
    } else {
      steps.push({ ...tag, type: 'chips', pill: 'Question ' + (qi + 1),
        bubble: 'The pieces already match. What happens to the bottom number when we count?',
        chips: [{ t: 'It stays the same', right: true }, { t: 'It gets added too', right: false }],
        nudge: 'We count pieces, not piece sizes. The size stays one size.',
        stuckLabel: 'What happens to the bottom number', clickedLabel: 'Bottom number stays the same' });
    }
    steps.push({ ...tag, type: 'voice', pill: 'Question ' + (qi + 1),
      bubble: 'Say it out loud: how will you make the pieces match, step by step?',
      nudge: 'Start with: first I will change the pieces so they match, then I will count.',
      stuckLabel: 'Explaining the plan out loud', clickedLabel: 'Explaining the plan out loud' });
  } else if (q.kind === 'frac' && q.op === 'x') {
    steps.push({ ...tag, type: 'chips', pill: 'Question ' + (qi + 1),
      bubble: 'Are we finding a part of a part, or joining two piles?',
      chips: [{ t: 'Part of a part', right: true }, { t: 'Joining two piles', right: false }],
      nudge: 'The sign asks for a part of the first fraction. Which words fit that?',
      stuckLabel: 'Seeing part of a part', clickedLabel: 'Part of a part' });
    steps.push({ ...tag, type: 'voice', pill: 'Question ' + (qi + 1),
      bubble: 'Say it out loud: what are we taking a part of?',
      nudge: 'Start with the first fraction. What are we taking a part of it?',
      stuckLabel: 'Explaining part of a part', clickedLabel: 'Explaining part of a part' });
  } else if (q.kind === 'mult') {
    steps.push({ ...tag, type: 'chips', pill: 'Question ' + (qi + 1),
      bubble: q.a + ' × ' + q.b + ' means…',
      chips: [{ t: q.a + ' groups of ' + q.b, right: true }, { t: q.a + ' joined to ' + q.b, right: false }],
      nudge: 'The × sign makes equal groups. Which words describe groups?',
      stuckLabel: 'Reading the × sign as groups', clickedLabel: 'Groups of equal size' });
    steps.push({ ...tag, type: 'voice', pill: 'Question ' + (qi + 1),
      bubble: 'Say it out loud: count by ' + q.b + 's, one count for each group.',
      nudge: 'Count slowly. Touch the table for each group as you say it.',
      stuckLabel: 'Skip-counting out loud', clickedLabel: 'Skip-counting' });
  } else if (q.kind === 'div') {
    steps.push({ ...tag, type: 'chips', pill: 'Question ' + (qi + 1),
      bubble: 'Are we sharing into equal groups, or joining things together?',
      chips: [{ t: 'Sharing equally', right: true }, { t: 'Joining together', right: false }],
      nudge: 'The ÷ sign shares. Which words mean sharing fairly?',
      stuckLabel: 'Seeing division as sharing', clickedLabel: 'Division as sharing' });
    steps.push({ ...tag, type: 'voice', pill: 'Question ' + (qi + 1),
      bubble: 'Say it out loud: how many groups, and how many in each group?',
      nudge: 'Start with the big number. What is being shared out?',
      stuckLabel: 'Explaining the sharing', clickedLabel: 'Explaining the sharing' });
  }
  return steps;
}

function buildSession(text, srcLabel) {
  const brief = explainText(text);
  const qs = parseQuestions(text);
  const banned = [...new Set(qs.flatMap(q =>
    q.kind === 'frac' ? bannedForFraction(q.a, q.b, q.op, q.c, q.d)
    : q.kind === 'mult' ? [String(q.a * q.b)]
    : q.kind === 'div' ? [String(Math.floor(q.a / q.b))] : []))];
  const steps = [];
  /* warm-up */
  if (qs.length && qs[0].kind === 'frac') {
    const pairs = [['1/2', '1/4'], ['1/3', '1/6'], ['2/3', '1/3']];
    const pair = pairs.find(([x, y]) => !containsBanned(x, banned) && !containsBanned(y, banned)) || ['1/2', '1/4'];
    steps.push({ type: 'chips', pill: 'Warm-up', qIndex: -1,
      bubble: 'Warm-up! Which fraction is bigger?',
      chips: [{ t: pair[0], right: true }, { t: pair[1], right: false }],
      nudge: 'Picture a pizza. Which slice would you pick if you were hungry?',
      stuckLabel: 'Warm-up', clickedLabel: 'Warm-up' });
  } else {
    steps.push({ type: 'chips', pill: 'Warm-up', qIndex: -1,
      bubble: 'Warm-up! Ready to think out loud with me?',
      chips: [{ t: 'Ready!', right: true }, { t: 'Nearly', right: true }],
      nudge: 'No rush. We take it one small step at a time.',
      stuckLabel: 'Warm-up', clickedLabel: 'Warm-up' });
  }
  if (qs.length) {
    qs.forEach((q, i) => steps.push(...stepsForQuestion(q, i)));
  } else {
    for (const ask of brief.ask) steps.push({ type: 'voice', pill: brief.title, qIndex: 0,
      bubble: ask, nudge: brief.say, stuckLabel: 'Talking it through', clickedLabel: 'Talking it through' });
    steps.push({ type: 'voice', pill: brief.title, qIndex: 0,
      bubble: brief.check, nudge: brief.say, stuckLabel: 'The final check', clickedLabel: 'The final check' });
  }
  for (const s of steps) {
    s.bubble = safeLine(s.bubble, banned); s.nudge = safeLine(s.nudge, banned);
    if (!s.skill) {
      const b = s.bubble || '';
      s.skill = s.pill === 'Warm-up' ? (qs.some(q => q.kind === 'frac') ? 'comparing' : 'warm-up')
        : s.type === 'bar' ? 'shading'
        : s.type === 'voice' ? 'show-thinking'
        : b.includes('can both become') ? 'matching-sizes'
        : b.includes('groups of') ? 'times-groups'
        : b.includes('Sharing equally') || b.includes('sharing') ? 'sharing'
        : 'same-size';
    }
  }
  return {
    title: brief.title, skill: brief.title, src: srcLabel, banned,
    steps, qTotal: Math.max(qs.length, 1),
    qlabels: qs.map(q => q.label)
  };
}
/* Warm-up steps generated FROM the learner model: a stuck skill resurfaces
   as the opener of the next session. Returns null when no builder exists. */
function openerForSkill(id) {
  const name = SKILL_SHORT[id] || 'that last bit';
  const base = { pill: 'Warm-up', qIndex: -1, opener: true, skill: id,
    stuckLabel: 'Warm-up on ' + name, clickedLabel: 'Warmed up on ' + name };
  if (id === 'matching-sizes') return { ...base, type: 'chips',
    bubble: 'Last time, ' + name + ' slowed you down. Warm-up: which bottom number can both 2 and 3 become?',
    chips: [{ t: '6', right: true }, { t: '5', right: false }],
    nudge: 'Think multiples. Which number do both divide into?' };
  if (id === 'comparing') return { ...base, type: 'chips',
    bubble: 'Last time, ' + name + ' slowed you down. Warm-up: which fraction is bigger?',
    chips: [{ t: '1/2', right: true }, { t: '1/4', right: false }],
    nudge: 'Picture a pizza. Which slice is bigger?' };
  if (id === 'shading') return { ...base, type: 'bar', segs: 4, need: 3,
    bubble: 'Last time, ' + name + ' slowed you down. Warm-up: shade 3 of the 4 pieces.',
    nudge: 'The top number counts the pieces to shade.' };
  if (id === 'same-size') return { ...base, type: 'chips',
    bubble: 'Last time, ' + name + ' slowed you down. Warm-up: can we add pieces of different sizes straight away?',
    chips: [{ t: 'No, match them first', right: true }, { t: 'Yes, just add', right: false }],
    nudge: 'Pieces must be the same size before they count together.' };
  return null;
}

/* ================= samples ================= */
const SAMPLES = {
  fractions: 'Maths. Add these fractions. Show your working. 1) 3/4 + 1/2  2) 2/3 + 1/6',
  volcano: 'Science. Read the passage about volcanoes, then answer: why does magma rise to the surface? Use evidence from the passage.',
  practice: 'Maths practice. 1) 1/3 + 1/6  2) 3/5 + 1/5  3) 1/2 x 1/3',
  words: 'Word problems. 1) Sam has 24 stickers. He gives 6 to Mia. How many stickers does Sam have left? 2) A teacher shares 36 pencils equally between 4 tables. How many does each table get?'
};

/* ================= learner model (Pebble's memory) =================
   Persistent per-child knowledge state. Every Pebble line that claims to
   remember is generated FROM this model — never canned. */
const SKILL_NAMES = {
  'parts-whole': 'Parts of a whole', 'top-bottom': 'Top and bottom numbers', 'shading': 'Shading fractions',
  'comparing': 'Comparing fractions', 'same-size': 'Same-size pieces', 'matching-sizes': 'Matching piece sizes',
  'add-like': 'Adding matching pieces', 'add-unlike': 'Adding different pieces', 'subtract': 'Taking away pieces',
  'finale': 'Fraction finale', 'starting': 'Getting started', 'one-step': 'One step at a time',
  'stuck-plan': 'Getting unstuck', 'read-twice': 'Reading the question twice', 'show-thinking': 'Showing thinking',
  'self-check': 'Checking your own work', 'teach-back': 'Teaching it back', 'routine': 'Homework routine',
  'ask-question': 'Asking questions', 'ask-first-step': 'First-step questions', 'ask-example': 'Asking for examples',
  'say-tried': 'Saying what you tried', 'copy-trap': 'Spotting copy traps', 'ask-pro': 'Asking like a pro',
  'check-claims': 'Checking claims', 'check-bars': 'Checking with bars', 'check-facts': 'Checking facts',
  'check-rules': 'Testing rules', 'times-groups': 'Groups of equal size', 'sharing': 'Sharing equally',
  'warm-up': 'Warm-up',
  'ctx-need': 'Saying what you need', 'ctx-details': 'Adding details', 'ex-show': 'Showing examples',
  'simpler': 'Asking it simpler', 'iterate': 'Changing the answer', 'followup': 'Following up',
  'spot-pic': 'Spotting AI pictures', 'spot-text': 'Spotting AI words', 'spot-voice': 'Voice tricks',
  'doubt': 'Doubting sure robots', 'second-source': 'Checking another source', 'detective': 'AI detective',
  'learned': 'Learning from examples', 'predicts': 'Next-word guessing', 'guess-wrong': 'Guesses gone wrong',
  'no-feelings': 'No feelings, no body', 'trained-on': 'Made from books', 'trust-human': 'Trusting humans',
  'idea-first': 'Ideas first', 'direct': 'Directing the robot', 'revise': 'Fixing the draft',
  'comic': 'Making comics', 'quiz': 'Making quizzes', 'own-it': 'Owning your work',
  'page-memory': 'The page in its head', 'page-full': 'When the page fills', 'copy-pattern': 'Teaching by showing',
  'notebook': 'Giving a notebook', 'pebble-notebook': "Pebble's notebook", 'memory-rule': 'The memory rule',
  'test-three': 'Testing three ways', 'scorecard': 'Keeping a scorecard', 'trust-test': 'The trust test',
  'team-director': 'Directing an AI team'
};
const SKILL_SHORT = {
  'matching-sizes': 'matching piece sizes', 'add-unlike': 'adding different pieces', 'add-like': 'adding matching pieces',
  'comparing': 'comparing fractions', 'shading': 'shading fractions', 'same-size': 'same-size pieces',
  'subtract': 'taking away pieces', 'parts-whole': 'parts of a whole', 'top-bottom': 'top and bottom numbers',
  'check-bars': 'checking with bars', 'check-claims': 'checking claims', 'copy-trap': 'copy traps',
  'stuck-plan': 'getting unstuck', 'self-check': 'checking your work', 'teach-back': 'teaching it back',
  'ctx-details': 'adding details', 'spot-pic': 'spotting AI pictures', 'doubt': 'doubting sure robots',
  'predicts': 'next-word guessing', 'revise': 'fixing drafts'
};
function getModel() { return store.get('model', { skills: {}, sprintBest: 0, sessions: 0 }); }
function skillRec(id, kind) {
  if (!id) return;
  const m = getModel();
  const s = m.skills[id] = m.skills[id] || { r: 0, w: 0, stuck: 0, lastBad: 0, lastOk: 0 };
  if (kind === 'right') { s.r++; s.lastOk = Date.now(); }
  else if (kind === 'wrong') { s.w++; s.lastBad = Date.now(); }
  else if (kind === 'stuck') { s.stuck++; s.lastBad = Date.now(); }
  else if (kind === 'ok') { s.lastOk = Date.now(); }
  store.set('model', m);
}
function skillStatus(id) {
  const s = getModel().skills[id];
  if (!s || (!s.r && !s.w && !s.stuck)) return 'new';
  if (s.lastBad > s.lastOk) return 'stuck';
  if (s.r >= 3 && s.w <= 1) return 'mastered';
  return 'practising';
}
function topStuckSkill() {
  const m = getModel(); let best = null, bad = -1;
  for (const [id, s] of Object.entries(m.skills)) {
    if (skillStatus(id) === 'stuck' && s.lastBad > bad) { bad = s.lastBad; best = id; }
  }
  return best;
}
function recallLine() {
  const m = getModel();
  const stuck = topStuckSkill();
  if (stuck && SKILL_SHORT[stuck]) return 'Last time, ' + SKILL_SHORT[stuck] + ' slowed you down.';
  if (typeof COURSES !== 'undefined') {
    for (const c of COURSES) {
      const p = courseProg(c.id);
      if (p.done === c.sessions.length - 1) return 'One step left in ' + c.short + '!';
    }
    const mastered = Object.keys(m.skills).find(id => skillStatus(id) === 'mastered');
    if (mastered && SKILL_SHORT[mastered]) return 'You nailed ' + SKILL_SHORT[mastered] + '! What\u2019s next?';
  }
  if (!m.sessions && !Object.keys(m.skills).length) return 'Pick a course, or snap tonight\u2019s page!';
  return 'Ready when you are. Pick what\u2019s next!';
}

/* ================= views ================= */
const VIEWS = ['v-first', 'v-child', 'v-course', 'v-complete', 'v-session', 'v-sprint', 'v-wrap', 'v-parent', 'v-pcourses', 'v-report', 'v-type', 'v-brief', 'v-summary', 'v-tonight', 'v-paywall'];
const CHILD_VIEWS = ['v-first', 'v-child', 'v-course', 'v-complete', 'v-session', 'v-sprint', 'v-wrap'];
function show(id) {
  for (const v of VIEWS) $(v).hidden = v !== id;
  document.body.classList.toggle('child-bg', CHILD_VIEWS.includes(id));
  window.scrollTo(0, 0);
  if (id === 'v-child' && typeof COURSES !== 'undefined') renderChildHome();
  if (id === 'v-pcourses' && typeof COURSES !== 'undefined') renderPCourses();
  if (id === 'v-parent' && typeof COURSES !== 'undefined') renderParentDash();
}
let statusTimer = null;
function status(msg) {
  $('status').textContent = msg || '';
  clearTimeout(statusTimer);
  if (msg) statusTimer = setTimeout(() => { $('status').textContent = ''; }, 3200);
}

/* ================= session runner ================= */
let S = null;           // active session plan
let run = null;         // live run state
let pendingAction = null;

function gateSession(fn) {
  if (store.get('sessionsDone', 0) >= 1 && !store.get('pro', '')) { pendingAction = fn; show('v-paywall'); return; }
  fn();
}
function startSession(text, srcLabel) {
  gateSession(() => {
    S = buildSession(text, srcLabel);
    run = { idx: 0, wrongs: 0, stucks: 0, start: Date.now(), perQ: {}, sprintScore: 0, sprintAtt: 0, done: false };
    show('v-session');
    renderStep();
  });
}
function stepQ(step) { return step.qIndex; }
function markQ(qi, bad) {
  if (qi < 0) return;
  run.perQ[qi] = run.perQ[qi] || { bad: false };
  if (bad) run.perQ[qi].bad = true;
}
function renderRail() {
  const nodes = ['W'];
  for (let i = 0; i < S.qTotal; i++) nodes.push(String(i + 1));
  nodes.push('S');
  const cur = run.idx >= S.steps.length ? nodes.length - 1 : (S.steps[run.idx].qIndex + 1);
  $('rail').innerHTML = nodes.map((n, i) =>
    (i > 0 ? '<span class="rlink' + (i <= cur ? ' done' : '') + '"></span>' : '') +
    '<span class="rnode' + (i < cur ? ' done' : i === cur ? ' active' : '') + '">' + (i < cur ? '&#10003;' : n) + '</span>').join('');
}
const BEATS = ['Warm-up', 'New idea', 'Practice', 'Sprint', 'Wrap-up'];
function renderStep() {
  const step = S.steps[run.idx];
  run.wrongs = 0; run.stucks = 0;
  /* course sessions: beat bar + course chip; homework: question rail */
  const inCourse = !!S.course;
  $('beatbar').hidden = !inCourse;
  document.querySelector('#v-session .rail').style.visibility = inCourse ? 'hidden' : 'visible';
  if (inCourse) {
    const beat = step.beat != null ? step.beat : 2;
    [...$('beatbar').children].forEach((seg, i) => {
      seg.className = i < beat ? 'done' : i === beat ? 'on' : '';
    });
    $('q-count').textContent = S.course.short + ' · ' + (S.course.idx + 1) + '/' + S.course.total;
  } else {
    renderRail();
    $('q-count').textContent = '';
  }
  setPip($('pip-session'), 'idle', 56);
  $('q-pill').textContent = step.pill;
  $('q-pill').className = 'qpill' + (step.qIndex < 0 ? ' warm' : '');
  $('q-text').textContent = step.qIndex >= 0 && S.qlabels[step.qIndex] ? S.qlabels[step.qIndex] : S.title;
  $('bubble').textContent = step.bubble;
  const chips = $('chips'), dock = $('dock'), bar = $('bar-wrap');
  chips.innerHTML = ''; dock.hidden = true; bar.hidden = true;
  /* claim card (Catch the Robot) replaces the question text */
  const cw = $('claim-wrap');
  cw.hidden = step.type !== 'claim';
  cw.classList.remove('caught');
  $('q-text').hidden = step.type === 'claim';
  if (step.type === 'claim') {
    $('claim-text').textContent = '\u201C' + step.claim + '\u201D';
    $('claim-bars').innerHTML = (step.bars || []).map(b =>
      '<div class="cb-row"><span class="cb-lab">' + esc(b.label) + '</span><span class="cb-bar">' +
      Array.from({ length: b.total }, (_, i) => '<i class="' + (i < b.shaded ? 'on' : '') + '"></i>').join('') +
      '</span></div>').join('');
  }
  /* teach demo bar (display only) */
  const dw = $('demo-wrap');
  dw.hidden = !(step.type === 'teach' && step.demo);
  if (step.type === 'teach' && step.demo) {
    $('demo-bar').innerHTML = Array.from({ length: step.demo.segs }, (_, i) =>
      '<button class="' + (i < step.demo.shaded ? 'on' : '') + '" tabindex="-1" aria-hidden="true"></button>').join('');
    $('demo-cap').textContent = step.demo.label || '';
  }
  chips.style.display = (step.type === 'chips' || step.type === 'claim' || step.type === 'teach') ? 'grid' : 'none';
  chips.className = 'chips';
  if (step.type === 'claim') {
    chips.hidden = false;
    chips.classList.add('single');
    for (const t of ['True', 'Check it']) {
      const b = document.createElement('button');
      b.className = 'chip'; b.textContent = t;
      b.addEventListener('click', () => claimTap(step, { t }, b));
      chips.appendChild(b);
    }
  } else if (step.type === 'chips' || step.type === 'teach') {
    chips.hidden = false;
    if (step.chips.length <= 2 || step.chips.some(c => c.t.length > 13)) chips.classList.add('single'); else chips.classList.remove('single');
    for (const c of step.chips) {
      const b = document.createElement('button');
      b.className = 'chip'; b.textContent = c.t;
      b.dataset.right = c.right ? '1' : '0'; /* playtest hook */
      b.addEventListener('click', () => chipTap(step, c, b));
      chips.appendChild(b);
    }
    if (step.chips.length === 1) chips.classList.add('single');
  } else if (step.type === 'bar') {
    bar.hidden = false;
    const fb = $('fracbar');
    fb.innerHTML = '';
    for (let i = 0; i < step.segs; i++) {
      const t = document.createElement('button');
      t.setAttribute('aria-label', 'Piece ' + (i + 1));
      t.addEventListener('click', () => { t.classList.toggle('on'); $('bar-cap').hidden = true; });
      fb.appendChild(t);
    }
    $('bar-cap').hidden = false;
  } else if (step.type === 'voice') {
    dock.hidden = false;
    dock.classList.remove('compact');
    resetDock(step);
  }
  if (step.type !== 'voice') {
    dock.hidden = false;
    dock.classList.add('compact');
    recording = false;
    $('selfcheck').hidden = true;
    $('btn-orb').classList.remove('rec');
    $('dock-cap').textContent = 'Tap to explain your thinking';
  }
}
function celebrateThen(next) {
  setPip($('pip-session'), 'celebrating', 56);
  setTimeout(next, 900);
}
function nudge(step, second) {
  /* DESIGN-v5 §4.5: two misses on a step -> Pebble's stuck-with-you art */
  setPip($('pip-session'), run.wrongs >= 2 ? 'stuck' : 'thinking', 56);
  $('bubble').textContent = step.nudge;
  if (second) maybeGenerateNudge(step);
}
function chipTap(step, c, btn) {
  if (step.type === 'claim') return claimTap(step, c, btn);
  if (c.right) {
    btn.classList.add('right');
    markQ(stepQ(step), run.wrongs > 0);
    skillRec(step.skill, run.wrongs > 0 ? 'ok' : 'right');
    celebrateThen(advance);
  } else {
    run.wrongs++;
    markQ(stepQ(step), true);
    skillRec(step.skill, 'wrong');
    btn.classList.add('wrong', 'wobble');
    setTimeout(() => btn.classList.remove('wobble'), 250);
    nudge(step, false);
  }
}
/* Catch-the-Robot: the claim is the ROBOT's statement, framed for checking.
   Judging it right/wrong is about the robot's claim — never the child's
   own homework, and the reveal teaches the check, not an answer. */
function claimTap(step, c, btn) {
  const label = c.t;
  if (step.truth === false) {
    if (label === 'Check it') {
      btn.classList.add('right');
      markQ(stepQ(step), run.wrongs > 0);
      skillRec(step.skill, run.wrongs > 0 ? 'ok' : 'right');
      if (run.wrongs === 0) run.caught = (run.caught || 0) + 1;
      $('claim-wrap').classList.add('caught');
      $('bubble').textContent = step.reveal;
      setPip($('pip-session'), 'celebrating', 56);
      setTimeout(advance, 1500);
    } else {
      run.wrongs++;
      markQ(stepQ(step), true);
      skillRec(step.skill, 'wrong');
      btn.classList.add('wrong', 'wobble');
      setTimeout(() => btn.classList.remove('wobble'), 250);
      nudge(step, false);
      $('bubble').textContent = step.hint;
    }
    return;
  }
  /* robot's claim is actually true */
  if (label === 'True' || label === "It's true") {
    btn.classList.add('right');
    markQ(stepQ(step), run.wrongs > 0);
    skillRec(step.skill, run.wrongs > 0 ? 'ok' : 'right');
    if (run.wrongs === 0) run.caught = (run.caught || 0) + 1;
    $('claim-wrap').classList.add('caught');
    $('bubble').textContent = step.reveal;
    setPip($('pip-session'), 'celebrating', 56);
    setTimeout(advance, 1500);
  } else if (label === 'Check it') {
    step._checked = true;
    $('bubble').textContent = step.hint;
    setPip($('pip-session'), 'thinking', 56);
    const chips = $('chips');
    chips.innerHTML = '';
    for (const nc of [{ t: "It's true", right: true }, { t: 'Still wrong', right: false }]) {
      const b = document.createElement('button');
      b.className = 'chip'; b.textContent = nc.t;
      b.addEventListener('click', () => claimTap(step, nc, b));
      chips.appendChild(b);
    }
  } else {
    run.wrongs++;
    markQ(stepQ(step), true);
    skillRec(step.skill, 'wrong');
    btn.classList.add('wrong', 'wobble');
    setTimeout(() => btn.classList.remove('wobble'), 250);
    $('bubble').textContent = step.hint;
  }
}
function advance() {
  run.idx++;
  if (run.idx >= S.steps.length) startSprint(false);
  else renderStep();
}
/* bar step */
$('btn-shaded').addEventListener('click', () => {
  const step = S && S.steps[run.idx];
  if (!step) return;
  const n = $('fracbar').querySelectorAll('button.on').length;
  if (n === step.need) { markQ(stepQ(step), run.wrongs > 0); skillRec(step.skill, run.wrongs > 0 ? 'ok' : 'right'); celebrateThen(advance); }
  else { run.wrongs++; markQ(stepQ(step), true); skillRec(step.skill, 'wrong'); nudge(step, false); }
});
/* voice dock: record -> play back -> self-check. No transcription exists. */
let recording = false, recStart = 0, recTimer = null, recData = null;
function resetDock(step) {
  recording = false; recData = null;
  $('btn-orb').classList.remove('rec');
  $('dock-cap').textContent = 'Tap to explain your thinking';
  $('selfcheck').hidden = true;
  clearInterval(recTimer);
}
$('btn-orb').addEventListener('click', async () => {
  const step = S && S.steps[run.idx];
  if (!step) return;
  $('dock').classList.remove('compact');
  if (!recording) {
    if (window.pilot && window.pilot.recordStart) {
      try { await window.pilot.recordStart(); } catch { /* fall through to silent mode */ }
    }
    recording = true; recStart = Date.now();
    $('btn-orb').classList.add('rec');
    setPip($('pip-session'), 'listening', 56);
    $('dock-cap').textContent = 'Recording 0:00 — tap to stop';
    clearInterval(recTimer);
    recTimer = setInterval(() => {
      const s = Math.floor((Date.now() - recStart) / 1000);
      $('dock-cap').textContent = 'Recording 0:' + String(s).padStart(2, '0') + ' — tap to stop';
    }, 500);
  } else {
    recording = false;
    clearInterval(recTimer);
    $('btn-orb').classList.remove('rec');
    setPip($('pip-session'), 'idle', 56);
    if (window.pilot && window.pilot.recordStop) {
      try { recData = await window.pilot.recordStop(); } catch { recData = null; }
      if (recData) { try { await new Audio(recData).play(); } catch { /* playback is a bonus */ } }
    }
    $('dock-cap').textContent = 'That was your voice. Did it make sense?';
    $('selfcheck').hidden = false;
  }
});
$('btn-gotit').addEventListener('click', () => {
  const step = S && S.steps[run.idx];
  if (!step) return;
  markQ(stepQ(step), run.stucks > 0);
  skillRec(step.skill, run.stucks > 0 ? 'ok' : 'right');
  celebrateThen(advance);
});
$('btn-stuck').addEventListener('click', () => {
  const step = S && S.steps[run.idx];
  if (!step) return;
  run.stucks++;
  skillRec(step.skill, 'stuck');
  markQ(stepQ(step), true);
  if (run.stucks >= 2) { celebrateThen(advance); return; }
  $('selfcheck').hidden = true;
  $('dock-cap').textContent = 'Tap to explain your thinking';
  nudge(step, true);
});
/* Optional on-device model: one extra nudge, strictly guarded. */
async function maybeGenerateNudge(step) {
  try {
    if (!window.pilot || !window.pilot.generate) return;
    const out = await window.pilot.generate(
      'Give a child one short Socratic hint question (at most 16 words, no numbers, never state any answer) for this homework step: "' + step.bubble + '"');
    const s = String(out || '').trim();
    if (!s || s.split(/\s+/).length > 20 || /\d/.test(s) || containsBanned(s, S.banned)) return;
    if (S.steps[run.idx] === step) $('bubble').textContent = s;
  } catch { /* scripted nudge stays */ }
}
$('btn-end').addEventListener('click', () => {
  if (!S) { show('v-child'); return; }
  if (confirm('End session?')) {
    if (run.idx > 0) finishSession();
    else { S = null; show('v-child'); }
  }
});

/* ================= sprint ================= */
let sprint = null;
function startSprint(only) {
  if (sprint && sprint.timer) clearInterval(sprint.timer);
  sprint = { left: 60, score: 0, att: 0, streak: 0, best: 0, timer: null, only: !!only, cur: null };
  show('v-sprint');
  setPip($('pip-sprint'), 'idle', 40);
  $('sprint-trail').innerHTML = '';
  nextFact();
  const C = 603.19;
  const sweep = $('ring-sweep');
  sweep.style.strokeDasharray = C;
  sweep.style.strokeDashoffset = 0;
  sprint.timer = setInterval(() => {
    if (!sprint) return;
    sprint.left = Math.max(0, sprint.left - 0.1);
    const tot = Math.ceil(sprint.left);
    $('sprint-time').textContent = Math.floor(tot / 60) + ':' + String(tot % 60).padStart(2, '0');
    sweep.style.strokeDashoffset = C * (1 - sprint.left / 60);
    sweep.style.stroke = sprint.left <= 10 ? '#F25C4D' : '#2563EB';
    if (sprint.left <= 0) endSprint();
  }, 100);
}
function nextFact() {
  if (!sprint) return;
  const times = Math.random() < 0.7;
  let a, b, ans, label;
  if (times) { a = 2 + Math.floor(Math.random() * 8); b = 2 + Math.floor(Math.random() * 8); ans = a * b; label = a + ' × ' + b + ' = ?'; }
  else { a = 12 + Math.floor(Math.random() * 48); b = 3 + Math.floor(Math.random() * 8); ans = a + b; label = a + ' + ' + b + ' = ?'; }
  const opts = [...new Set([ans, ans + a, ans - a, ans + 1, ans - 1, ans + 10])].filter(n => n > 0 && n !== ans || n === ans).slice(0, 4);
  while (opts.length < 4) opts.push(ans + opts.length * 3 + 2);
  sprint.cur = { ans };
  $('sprint-fact').textContent = label;
  $('sprint-done').textContent = sprint.score + ' done';
  const st = $('sprint-streak');
  st.hidden = sprint.streak < 3;
  st.textContent = sprint.streak + ' in a row';
  const box = $('sprint-chips');
  box.innerHTML = '';
  for (const n of shuffle(opts)) {
    const btn = document.createElement('button');
    btn.className = 'chip'; btn.textContent = n;
    btn.addEventListener('click', () => {
      sprint.att++;
      const dot = document.createElement('i');
      if (n === sprint.cur.ans) {
        sprint.score++; sprint.streak++; sprint.best = Math.max(sprint.best, sprint.streak);
        btn.classList.add('right'); dot.className = 'good';
        setPip($('pip-sprint'), 'celebrating', 40);
      } else {
        sprint.streak = 0; btn.classList.add('wrong'); dot.className = 'retry';
        setPip($('pip-sprint'), 'thinking', 40);
      }
      if (sprint.att <= 15) $('sprint-trail').appendChild(dot);
      setTimeout(nextFact, 220);
    });
    box.appendChild(btn);
  }
}
function endSprint() {
  if (!sprint) return;
  clearInterval(sprint.timer);
  const sp = sprint; sprint = null;
  if (sp.only) {
    S = { title: '60s Sprint', skill: 'Fast facts', src: 'Sprint', banned: [], steps: [], qTotal: 0, qlabels: [] };
    run = { idx: 0, perQ: {}, start: Date.now() - 60000, sprintScore: sp.score, sprintAtt: sp.att };
  } else if (run) {
    run.sprintScore = sp.score; run.sprintAtt = sp.att;
  }
  finishSession();
}
$('btn-sprint-end').addEventListener('click', endSprint);

/* ================= wrap-up + parent summary ================= */
let lastSummary = null;
let lastCourseReport = null;
let lastWrapCourse = null;
function firstTryCount() {
  let n = 0;
  for (let i = 0; i < S.steps.length; i++) if (!run.perQ[i] || !run.perQ[i].bad) n++;
  return n;
}
function finishSession() {
  const mins = Math.max(1, Math.round((Date.now() - run.start) / 60000));
  { const m = getModel(); m.sessions++; if (run.sprintScore) m.sprintBest = Math.max(m.sprintBest || 0, run.sprintScore); store.set('model', m); }
  let solo = 0;
  for (let i = 0; i < S.qTotal; i++) if (!run.perQ[i] || !run.perQ[i].bad) solo++;
  const stuckStep = (S.steps || []).find(s => s.qIndex >= 0 && run.perQ[s.qIndex] && run.perQ[s.qIndex].bad);
  lastSummary = {
    t: Date.now(), kind: 'session', title: S.title, skill: S.skill, src: S.src,
    mins, solo, total: S.qTotal,
    sprint: run.sprintScore || 0,
    worked: S.title + (S.qlabels && S.qlabels.length ? ' — ' + S.qlabels.join(' · ') : ''),
    stuck: stuckStep ? stuckStep.stuckLabel + ' on question ' + (stuckStep.qIndex + 1) + '. A nudge got it moving.' : 'No stuck spots. Worked through every step.',
    clicked: stuckStep ? stuckStep.clickedLabel + ' — after the nudge, it landed.' : 'Finished every question with hints only.',
    praise: 'You worked through ' + S.title.toLowerCase() + ' yourself tonight — great focus.'
  };
  if (containsBanned(lastSummary.praise, S.banned)) lastSummary.praise = 'You stuck with it tonight and finished — great focus.';
  const hist = store.get('history', []);
  hist.unshift(lastSummary);
  store.set('history', hist.slice(0, 20));
  store.set('sessionsDone', store.get('sessionsDone', 0) + 1);
  /* ---- course bookkeeping: progress, per-session mastery, report ---- */
  let courseDone = null;
  if (S.course) {
    const c = COURSES.find(x => x.id === S.course.id);
    const idx = S.course.idx;
    const p = courseProg(c.id);
    const stat = c.id === 'robot' ? (run.caught || 0) : firstTryCount();
    const sessState = [...(p.sessState || [])];
    sessState[idx] = Object.values(run.perQ).some(q => q && q.bad) ? 'help' : 'solo';
    setCourseProg(c.id, {
      done: Math.max(p.done, idx + 1), sessState,
      stat: (p.stat || 0) + stat,
      sprint: Math.max(p.sprint || 0, run.sprintScore || 0)
    });
    if (idx === c.sessions.length - 1 && !courseProg(c.id).finishedAt) {
      setCourseProg(c.id, { finishedAt: Date.now() });
      lastCourseReport = buildCourseReport(c);
      const h2 = store.get('history', []);
      h2.unshift(lastCourseReport);
      store.set('history', h2.slice(0, 20));
      courseDone = c;
    }
  }
  /* wrap screen */
  setPip($('pip-wrap'), 'celebrating', 72);
  $('wrap-bubble').textContent = 'You finished every step yourself!';
  $('wrap-q').textContent = S.qTotal ? solo + ' / ' + S.qTotal : String(lastSummary.sprint);
  $('wrap-q').parentElement.querySelector('.blab').textContent = S.qTotal ? 'Questions' : 'Facts right';
  $('wrap-s').textContent = lastSummary.sprint;
  $('wrap-m').textContent = mins + ' min';
  $('wrap-skill').textContent = S.title;
  $('rail-done').innerHTML = ['W', ...Array.from({ length: S.qTotal }, (_, i) => String(i + 1)), 'S']
    .map(n => '<span class="rnode done">&#10003;</span>').join('<span class="rlink done"></span>');
  const wasCourse = S.course;
  lastWrapCourse = wasCourse ? wasCourse.id : null;
  S = null;
  if (courseDone) { renderComplete(courseDone, lastCourseReport); show('v-complete'); }
  else {
    $('btn-wrap-courses').hidden = !wasCourse;
    show('v-wrap');
  }
}
$('btn-show-summary').addEventListener('click', () => { renderSummary(lastSummary); show('v-summary'); });
$('btn-wrap-home').addEventListener('click', () => show('v-child'));
$('btn-wrap-courses').addEventListener('click', () => { if (lastWrapCourse) openCourse(lastWrapCourse); });
$('btn-course-back').addEventListener('click', () => show('v-child'));
$('btn-pcourses-child').addEventListener('click', () => show('v-child'));
$('btn-report-child').addEventListener('click', () => show('v-child'));
$('btn-unlock').addEventListener('click', () => { pendingAction = () => show('v-child'); show('v-paywall'); });

/* i18n: fixed labels only; dynamic values stay as generated */
const I18N = {
  en: { title: 'Tonight\u2019s summary', time: 'Time', solo: 'Solved solo', sprint: '60s Sprint', worked: 'Worked on', stuck: 'Got stuck', clicked: 'What clicked', praise: 'Praise line', copy: 'Copy', share: 'Share summary', history: 'View history' },
  es: { title: 'Resumen de hoy', time: 'Tiempo', solo: 'Sin ayuda', sprint: 'Sprint 60s', worked: 'Tema', stuck: 'Dificultad', clicked: 'Logrado', praise: 'Elogio', copy: 'Copiar', share: 'Compartir', history: 'Historial' },
  zh: { title: '今晚总结', time: '时长', solo: '独立完成', sprint: '60秒冲刺', worked: '练习内容', stuck: '卡壳之处', clicked: '掌握亮点', praise: '表扬金句', copy: '复制', share: '分享总结', history: '查看记录' }
};
let sumLang = 'en';
function renderSummary(sum) {
  if (!sum) return;
  lastSummary = sum;
  const L = I18N[sumLang];
  $('sum-title').textContent = L.title;
  for (const el of document.querySelectorAll('#v-summary [data-i18n]')) el.textContent = L[el.dataset.i18n];
  for (const b of document.querySelectorAll('#langseg button')) b.classList.toggle('on', b.dataset.lang === sumLang);
  $('sum-time').textContent = sum.mins + 'm';
  $('sum-solo').textContent = sum.solo + ' / ' + sum.total;
  $('sum-sprint').textContent = sum.sprint;
  $('sum-worked').textContent = sum.worked;
  $('sum-stuck').textContent = sum.stuck;
  $('sum-clicked').textContent = sum.clicked;
  $('sum-praise').textContent = '\u201C' + sum.praise + '\u201D';
}
for (const b of document.querySelectorAll('#langseg button')) {
  b.addEventListener('click', () => { sumLang = b.dataset.lang; if (lastSummary) renderSummary(lastSummary); });
}
$('btn-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(lastSummary.praise); status('Copied.'); } catch { status('Copy unavailable here.'); }
});
$('btn-sum-share').addEventListener('click', async () => { if (lastSummary) shareText(summaryText(lastSummary)); });
$('btn-sum-history').addEventListener('click', () => { renderTonight(); show('v-tonight'); });
function summaryText(s) {
  return s.title + '\nWorked on: ' + s.worked + '\nGot stuck: ' + s.stuck + '\nWhat clicked: ' + s.clicked + '\nPraise: ' + s.praise;
}
async function shareText(text) {
  try {
    if (window.pilot && window.pilot.share) await window.pilot.share(text);
    else if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); status('Copied.'); }
  } catch { /* sheet closed */ }
}

/* ================= parent brief (v1 flow, new screens) ================= */
let lastResult = null;
function renderResult(r, srcLabel) {
  lastResult = r;
  $('result-card').innerHTML =
    '<p class="rtitle">' + esc(r.title) + '</p>' +
    '<h2>What they\u2019re learning</h2><p>' + esc(r.learning) + '</p>' +
    '<h2>Why it matters</h2><p>' + esc(r.why) + '</p>' +
    '<h2>Say this</h2><p class="say">&ldquo;' + esc(r.say) + '&rdquo;</p>' +
    '<h2>Ask this</h2><ol>' + r.ask.map(a => '<li>' + esc(a) + '</li>').join('') + '</ol>' +
    '<h2>Check</h2><p>' + esc(r.check) + '</p>' +
    '<p class="src">' + esc(srcLabel) + '</p>';
  show('v-brief');
}
function saveBrief(r, srcLabel) {
  const hist = store.get('history', []);
  hist.unshift({ t: Date.now(), kind: 'brief', title: r.title, src: srcLabel,
    r: { title: r.title, learning: r.learning, why: r.why, say: r.say, ask: r.ask, check: r.check } });
  store.set('history', hist.slice(0, 20));
}
let pendingBrief = null;
function requestExplain(text, srcLabel) {
  const clean = String(text || '').trim();
  if (!clean) { status('Type or photograph the homework first.'); return; }
  if (store.get('briefCount', 0) >= 1 && !store.get('pro', '')) {
    pendingBrief = { text: clean, srcLabel };
    show('v-paywall');
    return;
  }
  doExplain(clean, srcLabel);
}
function doExplain(text, srcLabel) {
  const r = explainText(text);
  store.set('briefCount', store.get('briefCount', 0) + 1);
  saveBrief(r, srcLabel);
  renderResult(r, srcLabel);
  polishSay(r);
}
async function polishSay(r) {
  try {
    if (!window.pilot || !window.pilot.generate) return;
    const out = await window.pilot.generate(
      'Rewrite this line a parent says to a child doing homework. Warmer, at most 16 words, no numbers, never state any answer: "' + r.say + '"');
    const s = String(out || '').replace(/^["“]|["”]$/g, '').trim();
    if (!s || s.split(/\s+/).length > 20 || /\d/.test(s) || containsBanned(s, r.banned)) return;
    r.say = s;
    if (lastResult === r) renderResult(r, 'Polished on this iPhone');
  } catch { /* heuristic line stays */ }
}

/* ================= history ================= */
function renderTonight() {
  const hist = store.get('history', []);
  const list = $('tonight-list');
  const today = new Date().toDateString();
  const tonight = hist.filter(e => new Date(e.t).toDateString() === today);
  $('tonight-empty').hidden = tonight.length > 0;
  list.innerHTML = '';
  for (const e of tonight) {
    const b = document.createElement('button');
    b.className = 'hitem';
    if (e.kind === 'session') {
      b.innerHTML = '<span class="hthumb"><span></span><span></span><span></span></span>' +
        '<span class="hmid"><span class="htitle">' + esc(e.title) + '</span>' +
        '<span class="hsub">' + e.solo + '/' + e.total + ' solo · ' + e.sprint + ' sprint · ' + e.mins + 'm</span><br>' +
        '<span class="htag ' + (e.stuck.startsWith('No stuck') ? 'good' : 'stuck') + '">' + esc(e.stuck.startsWith('No stuck') ? 'Clicked: ' + e.clicked.split(' — ')[0] : 'Stuck spot') + '</span></span>' +
        '<span class="chev">›</span>';
      b.addEventListener('click', () => { renderSummary(e); show('v-summary'); });
    } else if (e.kind === 'course') {
      b.innerHTML = '<span class="hthumb"><span></span><span></span><span></span></span>' +
        '<span class="hmid"><span class="htitle">' + esc(e.title) + '</span>' +
        '<span class="hsub">Course report · ' + e.sessions + ' sessions</span><br>' +
        '<span class="htag good">Course complete</span></span><span class="chev">›</span>';
      b.addEventListener('click', () => { renderReport(e); show('v-report'); });
    } else {
      b.innerHTML = '<span class="hthumb"><span></span><span></span><span></span></span>' +
        '<span class="hmid"><span class="htitle">' + esc(e.title) + '</span>' +
        '<span class="hsub">Method brief · ' + esc(e.src) + '</span></span><span class="chev">›</span>';
      b.addEventListener('click', () => renderResult(e.r, e.src));
    }
    list.appendChild(b);
  }
  /* week dots */
  const now = new Date();
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7)); monday.setHours(0, 0, 0, 0);
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  let doneCount = 0;
  $('week-dots').innerHTML = days.map((d, i) => {
    const day = new Date(monday); day.setDate(monday.getDate() + i);
    const has = hist.some(e => new Date(e.t).toDateString() === day.toDateString());
    const isToday = day.toDateString() === today;
    if (has) doneCount++;
    return '<span class="wday' + (has ? ' done' : isToday ? ' today' : '') + '">' + (has ? '&#10003;' : d) + '</span>';
  }).join('');
  $('week-n').textContent = doneCount + ' of 7 nights';
}
function dashRow(name, done, total) {
  const bar = total > 12
    ? '<div class="pbar dash-bar"><i style="width:' + Math.round(100 * done / total) + '%"></i></div>'
    : '<div class="segbar slim">' + segBar(done, total, done >= total ? 'done' : 'on') + '</div>';
  return '<div class="dash-row"><div class="dash-row-top"><span class="dash-row-name" data-user-content>' + esc(name) + '</span>' +
    '<span class="dash-row-n">' + done + '/' + total + '</span></div>' + bar + '</div>';
}
function renderSampleSummary() {
  renderSummary({ t: Date.now(), kind: 'session', title: 'Fractions worksheet', skill: 'Fractions', src: 'Sample', mins: 9, solo: 2, total: 3, sprint: 0,
    worked: 'Fractions worksheet \u2014 shading equal parts', stuck: 'Matching piece sizes on question 2. A nudge got it moving.',
    clicked: 'Shading equal parts \u2014 after the nudge, it landed.', praise: 'You matched the sizes all by yourself tonight.' });
  $('sum-title').textContent = 'Sample summary';
}
/* Parent home dashboard (DESIGN-v4 \u00a77.5): courses, learner model,
   latest report, then intake. Every module renders its structure in
   the fresh state too. */
function renderParentDash() {
  if (!$('dash-course-rows') || typeof COURSES === 'undefined') return;
  const grp = list => list.reduce((a, c) => [a[0] + courseProg(c.id).done, a[1] + c.sessions.length], [0, 0]);
  const [ad, at] = grp(aiCourses());
  const [sd, st] = grp(schoolCourses());
  $('dash-course-rows').innerHTML = [dashRow('AI Path', ad, at), dashRow('School', sd, st)].join('');
  const aiDoneCourses = aiCourses().filter(c => courseProg(c.id).done >= c.sessions.length).length;
  if ($('dash-path-count')) {
    $('dash-path').classList.toggle('done', aiDoneCourses === aiCourses().length);
    $('dash-path-count').textContent = aiDoneCourses + '/' + aiCourses().length;
    $('dash-path-nodes').innerHTML = pathNodesHTML();
  }
  const m = getModel();
  const statuses = Object.keys(m.skills).map(skillStatus);
  $('dash-mastered').textContent = statuses.filter(s => s === 'mastered').length;
  $('dash-stuck').textContent = statuses.filter(s => s === 'stuck').length;
  const nu = nextUp();
  $('dash-next').textContent = nu ? 1 : 0;
  const stuck = topStuckSkill();
  $('dash-cue').textContent = stuck && SKILL_NAMES[stuck] ? 'Stuck: ' + SKILL_NAMES[stuck]
    : nu ? 'Next: ' + nu.course.sessions[nu.idx].title : 'All courses done';
  const latest = store.get('history', [])[0];
  const line = $('dash-report-line'), btn = $('dash-report-open');
  if (latest && latest.kind === 'course') {
    line.textContent = latest.title + ' \u00b7 Report ready';
    btn.innerHTML = 'Read &#8250;';
    btn.onclick = () => { renderReport(latest); show('v-report'); };
  } else if (latest && latest.kind === 'session') {
    line.textContent = latest.title + ' \u00b7 ' + latest.solo + '/' + latest.total + ' solo';
    btn.innerHTML = 'Read &#8250;';
    btn.onclick = () => { renderSummary(latest); show('v-summary'); };
  } else {
    line.textContent = 'Ready after lesson 1';
    btn.innerHTML = 'Sample &#8250;';
    btn.onclick = () => { renderSampleSummary(); show('v-summary'); };
  }
}
function renderLatest() { renderParentDash(); }

/* ================= photo ================= */
function downscale(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = url;
  });
}
let photoTarget = 'child';
async function onPhoto(file) {
  if (!file) return;
  if (!window.pilot || !window.pilot.ocr) {
    status('Photo reading works in the iPhone app. Try the sample instead.');
    return;
  }
  status('Reading the photo\u2026');
  try {
    const data = await downscale(file);
    const text = await window.pilot.ocr(data);
    status('');
    if (text && String(text).trim().length >= 8) {
      if (photoTarget === 'child') startSession(String(text), 'Your worksheet');
      else requestExplain(String(text), 'From your photo');
    } else {
      status('Couldn\u2019t read that photo. Try again, closer.');
    }
  } catch {
    status('Couldn\u2019t read that photo. Try again, closer.');
  }
}

/* ================= course content (data) =================
   Every course is taught by Pebble interactively — dialogue, guided
   doing, checks. There are no video lessons anywhere in this app.
   Content rule: no bubble/nudge/reveal ever states the worked answer to
   a maths question posed in that step. Robot claims are the ROBOT's
   statements, framed for checking; reveals teach the check. */
const _ch = (pill, bubble, pairs, nudge, skill, beat) => ({ type: 'chips', pill, bubble, chips: pairs.map(([t, r]) => ({ t, right: !!r })), nudge, skill, beat: beat == null ? 2 : beat });
const _vo = (pill, bubble, nudge, skill) => ({ type: 'voice', pill, bubble, nudge, skill, beat: 2 });
const _bar = (pill, bubble, segs, need, nudge, skill) => ({ type: 'bar', pill, bubble, segs, need, nudge, skill, beat: 2 });
const _teach = (pill, bubble, demo, pairs, nudge, skill) => ({ type: 'teach', pill, bubble, demo, chips: pairs.map(([t, r]) => ({ t, right: !!r })), nudge, skill, beat: 1 });
const _claim = (pill, claim, truth, bars, reveal, hint, skill) => ({ type: 'claim', pill, bubble: 'Does this robot have it right?', claim, truth, bars, reveal, hint, skill, beat: 2 });

const COURSES = [
  {
  id: 'ask', title: "Ask, Don't Copy", short: 'Ask Don\u2019t Copy', tag: 'AI',
  statLabel: 'Smart asks', bubbleDone: 'You asked for hints, not answers!',
  skillsBuilt: ['Asking questions', 'First-step questions', 'Spotting copy traps'],
  praise: 'You asked AI for hints and thinking help — never for answers to copy.',
  sessions: [
    { title: 'Questions, not answers', steps: [
      _ch('Warm-up', 'An AI can hand you answers. What should you ask for instead?', [['Questions that help me think', 1], ['The finished answer', 0], ['Nothing, ever', 0]], 'Thinking help makes you stronger. Answers just make the page full.', 'ask-question', 0),
      _teach('New idea', 'Answers wash off. Questions build the muscle.', { segs: 4, shaded: 1, label: 'Muscle, not ink' }, [['Ask for thinking help', 1], ['Ask for the answer', 0]], 'Homework is training, not a race to fill boxes.', 'ask-question'),
      _ch('Practice', 'Stuck on a fraction page. Best ask?', [['\u201CWhat is my first step?\u201D', 1], ['\u201CDo question 4 for me\u201D', 0], ['\u201CJust the answers, quick\u201D', 0]], 'First-step asks keep the work yours.', 'ask-first-step'),
      _ch('Practice', 'The AI offers the full answer. You say…', [['\u201CHints only, please\u201D', 1], ['\u201CThanks, copying now\u201D', 0]], 'Hints only is a power move, not a weakness.', 'ask-question'),
      _vo('Your turn', 'Say it out loud: what will you ask an AI for, and what will you never ask for?', 'Start with: I ask for hints, never…', 'ask-question')
    ]},
    { title: 'Ask for the first step', steps: [
      _ch('Warm-up', 'The best first ask when a question looks huge?', [['\u201CWhat is the very first step?\u201D', 1], ['\u201CExplain everything at once\u201D', 0]], 'First steps unlock everything after them.', 'ask-first-step', 0),
      _teach('New idea', 'One good first-step answer is worth ten full solutions.', { segs: 5, shaded: 1, label: 'Step one only' }, [['Ask for step one only', 1], ['Ask for all steps', 0]], 'After step one, the question is smaller.', 'ask-first-step'),
      _ch('Practice', 'A word problem has five numbers. Your ask?', [['\u201CWhat should I look for first?\u201D', 1], ['\u201CWhich numbers do I add?\u201D', 0]], 'Look-for asks beat do-it-for-me asks.', 'ask-first-step'),
      _ch('Practice', 'You got step one and finished alone. That ask was…', [['Perfect size', 1], ['Too small to matter', 0]], 'Small asks, big finishes.', 'ask-first-step'),
      _vo('Your turn', 'Say a first-step question you could ask tonight, out loud.', 'Try: what is the very first step here?', 'ask-first-step')
    ]},
    { title: 'Ask for an example', steps: [
      _ch('Warm-up', 'Your question is type X. A smart ask is…', [['\u201CShow an example like it\u201D', 1], ['\u201CDo mine, it is faster\u201D', 0]], 'Examples teach. Copies cheat.', 'ask-example', 0),
      _teach('New idea', 'An example with different numbers shows the moves, not your answer.', { segs: 3, shaded: 2, label: 'Different numbers' }, [['Different numbers, same moves', 1], ['My numbers, done for me', 0]], 'Same moves, different numbers — that is the sweet spot.', 'ask-example'),
      _ch('Practice', 'Example finished. Your move?', [['Do mine the same way', 1], ['Copy the example numbers', 0]], 'Watch the moves, then make them yours.', 'ask-example'),
      _ch('Practice', 'The example uses huge numbers and confuses you. Ask…', [['\u201CA smaller example, please\u201D', 1], ['\u201CJust do my homework\u201D', 0]], 'Smaller examples are a legal power-up.', 'ask-example'),
      _vo('Your turn', 'Say it out loud: how do you ask for an example without cheating?', 'Start with: show me one like it, with…', 'ask-example')
    ]},
    { title: 'Say what you tried', steps: [
      _ch('Warm-up', 'AI helps best when you tell it…', [['What you already tried', 1], ['Nothing, just the question', 0]], '\u201CI tried\u201D turns a lecture into a laser.', 'say-tried', 0),
      _teach('New idea', '\u201CI tried X and got stuck at Y\u201D is the strongest ask shape there is.', { segs: 4, shaded: 3, label: 'Tried + stuck spot' }, [['Say tried, name stuck spot', 1], ['Say nothing, get lecture', 0]], 'Stuck spots are GPS coordinates for help.', 'say-tried'),
      _ch('Practice', 'Pick the strongest ask:', [['\u201CI shaded half. What next?\u201D', 1], ['\u201CHelp, I am stuck\u201D', 0], ['\u201CDo it for me\u201D', 0]], 'Specific stuck beats general stuck, every time.', 'say-tried'),
      _ch('Practice', 'You tried nothing yet. Honest ask?', [['\u201CWhere do I even start?\u201D', 1], ['\u201CI tried everything\u201D', 0]], 'Honest starts get honest help.', 'say-tried'),
      _vo('Your turn', 'Say a tried-and-stuck ask out loud, like you mean it.', 'Start with: I tried… and I got stuck when…', 'say-tried')
    ]},
    { title: 'Spot the copy trap', steps: [
      _ch('Warm-up', 'The copy trap feels…', [['Fast and easy', 1], ['Slow and hard', 0]], 'Traps always feel easy. That is the bait.', 'copy-trap', 0),
      _teach('New idea', 'Copied answers pass tonight and fail the test.', { segs: 2, shaded: 1, label: 'Tonight vs the test' }, [['Tests expose copying', 1], ['Tests never notice', 0]], 'The test has no AI next to you. Train the brain that shows up.', 'copy-trap'),
      _ch('Practice', 'A friend says: \u201CThe AI did mine in seconds.\u201D You think…', [['Seconds now, stuck later', 1], ['Smartest kid in class', 0]], 'Fast homework, slow brain. Bad trade.', 'copy-trap'),
      _ch('Practice', 'The AI accidentally shows a full answer. You…', [['Cover it, try first, then peek to check', 1], ['Copy it before it vanishes', 0]], 'Try first, peek to check — in that order, it is a check, not a copy.', 'copy-trap'),
      _vo('Your turn', 'Say it out loud: why is copying a trap, in your own words?', 'Start with: copying feels fast, but…', 'copy-trap')
    ]},
    { title: 'Ask like a pro', steps: [
      _ch('Warm-up', 'Pro ask recipe: tried + stuck spot + …?', [['One small request', 1], ['Please do everything', 0]], 'Tried, stuck, small ask. The pro recipe.', 'ask-pro', 0),
      _teach('New idea', 'Pros end asks with a limit: \u201Chint only\u201D or \u201Cexample only.\u201D', { segs: 4, shaded: 4, label: 'Set the limit' }, [['Limits keep work mine', 1], ['Limits slow me down', 0]], 'You are the boss of the AI, not the other way round.', 'ask-pro'),
      _ch('Practice', 'Build the pro ask:', [['\u201CI matched the pieces. Hint for the next step?\u201D', 1], ['\u201CDo the page. All of it.\u201D', 0]], 'That first ask could teach a masterclass.', 'ask-pro'),
      _ch('Practice', 'The AI ignores your limit and answers fully. You…', [['Remind it: hints only', 1], ['Shrug and copy', 0]], 'Bosses repeat the rules. Nicely, but firmly.', 'ask-pro'),
      _vo('Your turn', 'Say your pro ask out loud: tried, stuck spot, small request, limit.', 'Four parts. You have got this.', 'ask-pro')
    ]}
  ]
},
  { id: 'talk', title: 'Talk So AI Gets It', short: 'Say it so AI understands',
    tag: 'AI', statLabel: 'Clear asking', bubbleDone: 'You talk to robots like a boss now.',
    skillsBuilt: ['Giving context', 'Giving examples', 'Asking it simpler', 'Changing the answer', 'Following up'],
    praise: 'They can talk to any AI and get answers that actually fit.',
    sessions: [
      { title: 'Tell it what you need', steps: [
        _teach('First', 'A robot only knows what you tell it. Watch two asks.',
          { text: 'Tell me about dogs.', sub: 'Or: Tell me about dogs for a poster for 7-year-olds.' },
          [['The second ask', true], ['The first ask', false], ['Both the same', false]],
          'Details in the ask make the answer fit.', 'ctx-need'),
        _ch('Try it', 'You want a joke for your little sister, age 5. Best ask?',
          [['Tell me a joke', false], ['Tell me a short joke a 5-year-old gets', true], ['Jokes please', false]],
          'Say who it is for and how long.', 'ctx-need'),
        _ch('Think', 'A robot helper knows what you are making before you tell it.',
          [['True', false], ['No — I have to tell it', true]],
          'It cannot read your mind. Tell it!', 'ctx-need'),
        _vo('Your turn', 'Say a clear ask out loud: pick an animal, and say what the answer is for.',
          'Topic plus job: "Tell me about sharks for a quiz."', 'ctx-need'),
        _ch('Last one', 'Best ask for help with a birthday card?',
          [['Make a card', false], ['Write a funny birthday line for my gran, she loves cats', true], ['Card words', false]],
          'Who it is for, plus a detail she loves.', 'ctx-need', 'beat')
      ] },
      { title: 'Add the details', steps: [
        _teach('Details', 'Details are treasure. Each one makes the answer fit better.',
          { text: 'Write a story.', sub: 'Or: Write a short story about a tiny dragon who is scared of the dark.' },
          [['The second one', true], ['The first one', false], ['No difference', false]],
          'Hero plus problem beats just "story".', 'ctx-details'),
        _ch('Pick', 'Which detail helps a robot draw your dream pet?',
          [['It is nice', false], ['It is a purple puppy with huge ears', true], ['Draw it well', false]],
          'Colours and shapes are drawing gold.', 'ctx-details'),
        _ch('Try it', 'You ask for a song. Which ask gets a better song?',
          [['Sing a song', false], ['Sing a short happy song about rain, for singing in the bath', true]],
          'What, what about, and where it will be used.', 'ctx-details'),
        _vo('Your turn', 'Say an ask with two details: a thing, and one thing about it.',
          'Like: "Tell me about a volcano that is under the sea."', 'ctx-details'),
        _ch('Last one', 'Details are…',
          [['Extra words to skip', false], ['The map the robot follows', true]],
          'No map, wrong trip.', 'ctx-details', 'beat')
      ] },
      { title: 'Show an example', steps: [
        _teach('Examples', 'Showing one example is like showing the robot a photo of the finish line.',
          { text: 'Make it funny.', sub: 'Or: Make it funny like this: "The banana slipped into bed."' },
          [['The one with the example', true], ['The short one', false], ['Both the same', false]],
          'An example shows the style, not just the wish.', 'ex-show'),
        _ch('Pick', 'You want a riddle like the ones you love. Best move?',
          [['Say "a good riddle"', false], ['Paste a riddle you love and say "one like this"', true], ['Ask ten times', false]],
          'One loved example teaches the style fast.', 'ex-show'),
        _ch('Think', 'An example shows the robot the…',
          [['Answer to copy', false], ['Style to follow', true]],
          'Style, not copying — your words stay yours.', 'ex-show'),
        _vo('Your turn', 'Say it out loud: "Make me a joke like this one…" and finish with a joke style you love.',
          'Silly, punny, or knock-knock — name the style.', 'ex-show'),
        _ch('Last one', 'Best ask for a drawing idea?',
          [['Draw something cool', false], ['Draw a robot like this one — small, round, with a chef hat — but riding a bike', true]],
          'Example plus one change of your own.', 'ex-show', 'beat')
      ] },
      { title: 'Say it simpler', steps: [
        _teach('Simpler', 'Too hard? There is a magic sentence: "Explain like I am 8."',
          { text: 'Gravity is the curvature of spacetime.', sub: 'Simpler: Gravity is Earth pulling everything down, like a magnet for everything.' },
          [['The simple one', true], ['The hard one', false], ['Neither', false]],
          'Simple words, same big idea.', 'simpler'),
        _ch('Pick', 'The robot says a word you do not know. Best ask?',
          [['OK', false], ['What does that word mean? Say it like I am 8', true], ['Never mind', false]],
          'Asking simpler is a power move, not a baby move.', 'simpler'),
        _ch('Try it', 'The answer is way too long. Best ask?',
          [['Say it in two short lines', true], ['Read it all anyway', false], ['Give up', false]],
          'You can ask for shorter, too.', 'simpler'),
        _vo('Your turn', 'Say the magic sentence out loud: "Explain that like I am 8."',
          'Keep it in your pocket for any robot, any topic.', 'simpler'),
        _ch('Last one', 'Asking for simpler words means…',
          [['The topic got smaller', false], ['The words fit your brain today', true]],
          'Big ideas can wear small words.', 'simpler', 'beat')
      ] },
      { title: 'Change the answer', steps: [
        _teach('Drafts', 'The first answer is a draft. Directors ask for changes.',
          { text: 'First answer: a plain story.', sub: 'You say: "Make the ending funnier." Now it sparkles.' },
          [['Ask for a change', true], ['Take the first draft', false], ['Start all over', false]],
          'One change at a time works best.', 'iterate'),
        _ch('Pick', 'The story is good but boring at the end. Best ask?',
          [['Meh', false], ['Keep the start. Make the ending a surprise', true], ['Delete it', false]],
          'Say what to keep AND what to change.', 'iterate'),
        _ch('Try it', 'Which is a change-you-can-ask-for?',
          [['Make it shorter', true], ['Be better', false], ['You know what I mean', false]],
          'Clear changes get done. Foggy ones do not.', 'iterate'),
        _vo('Your turn', 'Say one change out loud: "Make it…" plus shorter, funnier, or simpler.',
          'Directors give one clear note at a time.', 'iterate'),
        _ch('Last one', 'You can ask for changes…',
          [['Only once', false], ['As many times as you need', true]],
          'It is your work. Keep directing.', 'iterate', 'beat')
      ] },
      { title: 'Ask one more thing', steps: [
        _teach('Deeper', 'A follow-up question digs one level deeper, like a spade.',
          { text: 'Answer: Sharks have lots of teeth.', sub: 'Follow-up: "What happens when a shark loses a tooth?"' },
          [['The follow-up', true], ['Stopping', false], ['Asking about lunch', false]],
          'Good follow-ups grow out of the answer.', 'followup'),
        _ch('Pick', 'The robot told you bees make honey. Best follow-up?',
          [['OK cool', false], ['How do bees know which flowers to visit?', true], ['Tell me about cars', false]],
          'Stay on the trail the answer opened.', 'followup'),
        _ch('Think', 'A follow-up question builds on…',
          [['A brand-new topic', false], ['The answer you just got', true]],
          'Answers are doors. Follow-ups open them.', 'followup'),
        _vo('Your turn', 'Ask a follow-up out loud about space. Start with "Why" or "How".',
          'Like: "Why does the moon change shape?"', 'followup'),
        _ch('Last one', 'Talking to AI like a pro means…',
          [['One ask, then stop', false], ['Ask, listen, ask again', true]],
          'It is a conversation, not a vending machine.', 'followup', 'beat')
      ] }
    ] },
  {
  id: 'robot', title: "Catch the Robot's Mistakes", short: 'Catch the Robot', tag: 'AI',
  statLabel: 'Bugs caught', bubbleDone: 'No sneaky robot gets past you!',
  skillsBuilt: ['Checking claims', 'Checking with bars', 'Testing three ways', 'The trust test'],
  praise: 'You checked every robot claim yourself — trusting nothing without proof.',
  sessions: [
    { title: 'Spot the bluff', steps: [
      _ch('Warm-up', 'Robots sound sure even when they are wrong. Your job?', [['Check every claim', 1], ['Believe confident voices', 0]], 'Confidence is not evidence.', 'check-claims', 0),
      _claim('Claim 1', 'A week has 8 days.', false, [], 'Checked it: count the days you know — the week runs out at seven.', 'Count the days of the week on your fingers.', 'check-facts'),
      _claim('Claim 2', 'A triangle has 3 sides.', true, [], 'You checked it — count the sides: three, every time.', 'Smart to check. Count the sides to be sure.', 'check-facts'),
      _claim('Claim 3', '1/2 is bigger than 1/4, because the pieces are bigger.', true, [{ label: '1/2', total: 2, shaded: 1 }, { label: '1/4', total: 4, shaded: 1 }], 'True — and the bars prove it: one half-piece is wider.', 'Compare the two bars. Which shaded piece is wider?', 'check-bars'),
      _vo('Your turn', 'Say it out loud: how do you check a robot claim?', 'Start with: I check it by…', 'check-claims')
    ]},
    { title: 'Check the bars', steps: [
      _ch('Warm-up', 'Two bars, same whole. How do you compare pieces?', [['Line them up, look at widths', 1], ['Trust the bigger number', 0]], 'Widths tell the truth. Numbers can bluff.', 'check-bars', 0),
      _claim('Claim 1', '1/4 is bigger than 1/3 because 4 is bigger.', false, [{ label: '1/4', total: 4, shaded: 1 }, { label: '1/3', total: 3, shaded: 1 }], 'Caught it! Bigger bottom number means smaller pieces — check the widths.', 'Look at the bars. Which single piece is wider?', 'check-bars'),
      _claim('Claim 2', '2/4 covers the same as 1/2.', true, [{ label: '2/4', total: 4, shaded: 2 }, { label: '1/2', total: 2, shaded: 1 }], 'True — the shaded parts line up exactly.', 'Shade both in your head. Do the shaded parts match?', 'check-bars'),
      _claim('Claim 3', '3/4 is smaller than 1/2.', false, [{ label: '3/4', total: 4, shaded: 3 }, { label: '1/2', total: 2, shaded: 1 }], 'Caught it! Count the shaded quarters against the half bar.', 'Count shaded pieces on the top bar first.', 'check-bars'),
      _vo('Your turn', 'Say it out loud: what do the bars tell you that numbers alone do not?', 'Start with: the bars show me…', 'check-bars')
    ]},
    { title: 'Check the facts', steps: [
      _ch('Warm-up', 'A robot states a \u201Cfact.\u201D First move?', [['Test it against what I know', 1], ['Write it down as true', 0]], 'Known facts are your measuring tape.', 'check-facts', 0),
      _claim('Claim 1', 'Water freezes at 100 degrees.', false, [], 'Caught it! Ice forms when water gets cold, not boiling hot.', 'Think: does ice come from heat or cold?', 'check-facts'),
      _claim('Claim 2', 'A spider has 8 legs.', true, [], 'True — count them: eight is the spider number.', 'Smart check. Picture a spider and count.', 'check-facts'),
      _claim('Claim 3', '7 × 8 = 54.', false, [], 'Caught it! Check by counting in 8s on your fingers — 54 never shows up.', 'Count in 8s: 8, 16, 24… does 54 appear?', 'check-facts'),
      _vo('Your turn', 'Say it out loud: which claim today was sneakiest, and how did you catch it?', 'Start with: the sneaky one said…', 'check-facts')
    ]},
    { title: 'Test the rule', steps: [
      _ch('Warm-up', 'A robot gives a \u201Crule.\u201D How do you test a rule?', [['Try it on a case I know', 1], ['Rules are always right', 0]], 'One true case can break a fake rule.', 'check-rules', 0),
      _claim('Claim 1', 'Rule: the bigger the bottom number, the bigger the fraction.', false, [{ label: '1/8', total: 8, shaded: 1 }, { label: '1/2', total: 2, shaded: 1 }], 'Rule busted! The 1/8 piece is tiny next to the half.', 'Test it: compare one eighth-piece with one half-piece.', 'check-rules'),
      _claim('Claim 2', 'Rule: adding makes numbers bigger.', true, [], 'Mostly true for tonight\u2019s numbers — good checking.', 'Test it with small numbers you know.', 'check-rules'),
      _claim('Claim 3', 'Rule: every number with a 4 in it is in the 4 times table.', false, [], 'Caught it! Try 14 — counting in 4s never lands on it.', 'Count in 4s and listen for 14.', 'check-rules'),
      _vo('Your turn', 'Say it out loud: how do you bust a fake rule?', 'Start with: I test it on…', 'check-rules')
    ]},
    { title: 'Ask it three ways', steps: [
      _teach('Testing', 'Spotting is luck. TESTING is a system: ask the same question three different ways.',
        { text: 'Way 1: "Is 1/2 bigger than 1/3?" Way 2: "Which is smaller, 1/3 or 1/2?" Way 3: "True or false: 1/3 > 1/2."', sub: 'Three ways, one truth. A good robot agrees with itself all three times.' },
        [['Ask it three ways and compare', true], ['Ask once and trust', false], ['Ask louder', false]],
        'One answer is a claim. Three matching answers is evidence.', 'test-three'),
      _ch('Pick', 'The robot says 1/2 is bigger, then says 1/3 is bigger. Your scorecard says\u2026',
        [['It changed its answer \u2014 not trustworthy here', true], ['Both are right somehow', false]],
        'Disagreeing with itself fails the test.', 'test-three'),
      _ch('Try it', 'Why three ways, not two?',
        [['A tie is impossible \u2014 one answer wins', true], ['Three is a magic number', false]],
        'Three ways breaks ties.', 'test-three'),
      _vo('Your turn', 'Say one question out loud, then say it a second way.',
        'Same question, new clothes. That is testing.', 'test-three'),
      _ch('Last one', 'Testing beats spotting because\u2026',
        [['It works on purpose, every time', true], ['It is faster', false]],
        'A system, not a lucky guess.', 'test-three', 'beat')
    ]},
    { title: 'The trust test', steps: [
      _teach('Scorecard', 'Testers keep a scorecard: right, wrong, wobbly. Then they decide what the robot may be trusted WITH.',
        { text: 'Scorecard: spelling 9/10. Facts 5/10. Jokes 10/10.', sub: 'Trust it with jokes? Yes. With facts? Check them first.' },
        [['Trust matches the scorecard', true], ['One score for everything', false], ['Trust is all or nothing', false]],
        'Trust is per-job, not per-robot.', 'scorecard'),
      _ch('Pick', 'The robot aced jokes but flopped facts. Would you trust it to write your quiz answers unchecked?',
        [['No \u2014 facts were its weak spot', true], ['Yes \u2014 it was funny', false]],
        'Weak spot decides.', 'trust-test'),
      _ch('Try it', 'Would you trust a robot that passed 10/10 maths tests to\u2026',
        [['Help practise maths', true], ['Decide what is fair in an argument', false]],
        'Tests prove skills, not wisdom.', 'trust-test'),
      _vo('Your turn', 'Say it out loud: one job you would trust a tested robot with, and one you would not.',
        'Scorecard thinking, out loud.', 'trust-test'),
      _ch('Badge', 'A real tester never says "robots are trustworthy". They say\u2026',
        [['"Show me the scorecard"', true], ['"Robots never lie"', false]],
        'Evidence over vibes. Tester certified.', 'scorecard', 'beat')
    ]}
  ]
},
  { id: 'real', title: 'AI or Real?', short: 'Spot what the robot made',
    tag: 'AI', statLabel: 'AI spotting', bubbleDone: 'Sharp eyes. You check before you believe.',
    skillsBuilt: ['Spotting AI pictures', 'Spotting AI words', 'Doubting sure robots', 'Checking another source'],
    praise: 'They check before they believe — the number one AI-era skill.',
    sessions: [
      { title: 'Pictures that trick', steps: [
        _teach('Clues', 'AI pictures often have tells. Hunters look at hands, words and edges.',
          { text: 'A smiling cat… with six legs.', sub: 'Real cats: four legs. Extra legs are a classic AI tell.' },
          [['It is probably AI-made', true], ['It is a real cat', false], ['Cats have six legs', false]],
          'Count the legs, fingers and letters.', 'spot-pic'),
        _ch('Pick', 'Which is a clue a picture might be AI-made?',
          [['The colours are bright', false], ['Words in the picture are melty nonsense', true], ['It has a dog in it', false]],
          'Robots are bad at spelling inside pictures.', 'spot-pic'),
        _ch('Try it', 'A picture shows a kid with seven fingers. Best guess?',
          [['AI-made, most likely', true], ['A very special hand', false], ['Impossible to wonder', false]],
          'Hands are hard for robots to draw.', 'spot-pic'),
        _vo('Your turn', 'Tell me one clue that a picture might be made by AI.',
          'Extra fingers, melty words, too-smooth skin…', 'spot-pic'),
        _ch('Last one', 'When a picture looks too perfect and a bit strange…',
          [['Share it fast', false], ['Slow down and look for clues', true]],
          'Detectives slow down.', 'spot-pic', 'beat')
      ] },
      { title: 'Words that trick', steps: [
        _teach('Clues', 'AI words are smooth like ice — and sometimes just as slippery.',
          { text: '"The amazing animal is truly amazing in every way."', sub: 'Smooth, but says nothing real. No details, no facts.' },
          [['AI-made', true], ['Written by a kid', false], ['From a diary', false]],
          'Real writing has real details.', 'spot-text'),
        _ch('Pick', 'Which line sounds written by a real kid?',
          [['Yesterday my hamster escaped and hid in my shoe!!', true], ['Pets are wonderful companions for everyone always', false]],
          'Messy and specific beats smooth and empty.', 'spot-text'),
        _ch('Try it', 'AI writing often…',
          [['Has spelling fun and jokes', false], ['Sounds perfect but says little', true]],
          'Perfect and empty is the tell.', 'spot-text'),
        _vo('Your turn', 'Say one clue that words might be AI-made.',
          'No real details is the big one.', 'spot-text'),
        _ch('Last one', 'A robot paragraph names a fact that sounds made up. You…',
          [['Believe it — it sounded smooth', false], ['Check it somewhere else', true]],
          'Smooth is not the same as true.', 'spot-text', 'beat')
      ] },
      { title: 'Voices that trick', steps: [
        _teach('Careful', 'AI can copy a voice — even Mum\'s. Families use a secret word.',
          { text: 'A voice message: "It is Mum, send money fast!"', sub: 'Real Mum knows the family secret word. A copy does not.' },
          [['Ask for the secret word', true], ['Send it fast', false], ['Reply with your address', false]],
          'Urgent plus money means stop and check.', 'spot-voice'),
        _ch('Pick', 'A strange call says your gran is in trouble and needs gift cards. Best move?',
          [['Buy the cards', false], ['Hang up and tell a grown-up', true], ['Keep it secret', false]],
          'Grown-ups first. Always.', 'spot-voice'),
        _ch('Think', 'A family secret word works because…',
          [['It is long', false], ['Only real family knows it', true]],
          'Copies can steal a voice, not a secret.', 'spot-voice'),
        _vo('Your turn', 'Say what your family could pick as a secret word. Make it silly.',
          'Pineapple! Pickle-socks! Silly sticks in memory.', 'spot-voice'),
        _ch('Last one', 'A voice can sound real and still be…',
          [['A copy', true], ['Impossible', false]],
          'Ears can be fooled. Checks cannot.', 'spot-voice', 'beat')
      ] },
      { title: 'Too-sure robots', steps: [
        _claim('Check it', 'The moon is made of cheese. That is a fact, I am 100% sure.',
          false, [{ label: 'Books agreeing', total: 5, shaded: 0 }, { label: 'Books disagreeing', total: 5, shaded: 5 }],
          'Caught it! A sure voice proves nothing. Cheese moon is a story, not a fact.',
          'Sure voice, silly claim. Check it.', 'doubt'),
        _ch('Think', 'A robot says a wrong thing in a very sure voice. The sure voice means…',
          [['It must be true', false], ['Nothing — sure is not true', true]],
          'Robots do not know when they are wrong.', 'doubt'),
        _ch('Pick', 'The robot says: "Hippos can fly, trust me." Best reply in your head?',
          [['Wow, hippos fly!', false], ['Show me proof — I will check', true]],
          'Trust needs proof.', 'doubt'),
        _vo('Your turn', 'Say the detective rule out loud: "Sure is not the same as true."',
          'Say it like you mean it.', 'doubt'),
        _ch('Last one', 'Robots sometimes make things up because they…',
          [['Are naughty', false], ['Guess words that sound right', true]],
          'Guessing can sound great and be wrong.', 'doubt', 'beat')
      ] },
      { title: 'Check another source', steps: [
        _teach('Two sources', 'One source is a rumour. Two sources is a check.',
          { text: 'Robot says: "Spiders have ten legs."', sub: 'A bug book says: spiders have eight legs. The book wins — it can be checked.' },
          [['The checkable book', true], ['The robot, it was fast', false], ['Neither, legs are a mystery', false]],
          'Fast is not the same as checked.', 'second-source'),
        _ch('Pick', 'The robot says a shark fact you doubt. Best check?',
          [['Ask a grown-up or a book', true], ['Ask the same robot again', false], ['Forget facts', false]],
          'A second, different source.', 'second-source'),
        _ch('Try it', 'Two different sources agree on a fact. Now it is…',
          [['Probably true', true], ['Definitely fake', false]],
          'Agreement is a good sign.', 'second-source'),
        _vo('Your turn', 'Tell me where you would check a robot fact.',
          'A book, a teacher, a grown-up, a museum site…', 'second-source'),
        _ch('Last one', 'Checking another source takes…',
          [['Forever', false], ['A minute — and saves you believing nonsense', true]],
          'One minute beats one big mistake.', 'second-source', 'beat')
      ] },
      { title: 'Detective finale', steps: [
        _ch('Case 1', 'A photo of a dog riding a skateboard… wearing sunglasses, with 5 legs. Verdict?',
          [['AI-made, most likely', true], ['Normal dog', false]],
          'Five legs gives it away.', 'detective'),
        _ch('Case 2', '"Dogs are truly the most amazing animals in all the world always." Verdict?',
          [['Smooth and empty — sounds AI', true], ['A kid\'s diary', false]],
          'No real detail anywhere.', 'detective'),
        _claim('Case 3', 'Your drawing is the best in the world. I measured it. Fact!',
          false, [{ label: 'It can measure', total: 4, shaded: 1 }, { label: 'It cannot', total: 4, shaded: 3 }],
          'Caught it! Robots cannot measure "best". Big praise can be a guess too.',
          'Can a robot measure "best"?', 'detective'),
        _vo('Graduation', 'Say the detective rule out loud: "Check before you believe."',
          'That rule protects you everywhere.', 'detective'),
        _ch('Badge', 'You see something amazing online. First move forever?',
          [['Believe and share', false], ['Look for clues, check a source', true]],
          'Detective first, believer second.', 'detective', 'beat')
      ] }
    ] },
{ id: 'memory', title: 'Why AI Forgets', short: 'Give AI a memory',
    tag: 'AI', statLabel: 'AI memory', bubbleDone: 'You know the page, the notebook, and the fix.',
    skillsBuilt: ['The page in its head', 'When the page fills', 'Teaching by showing', 'Giving a notebook', "Pebble's notebook"],
    praise: 'They understand AI memory — why it forgets, and how to remind it.',
    sessions: [
      { title: 'The page in its head', steps: [
        _teach('The page', 'A robot reads your chat on one page in its head. Tonight\'s words fit on the page.',
          { text: 'This chat: one page.', sub: 'Tomorrow, a brand-new chat starts a brand-new page — blank.' },
          [['A new page — it forgot tonight', true], ['It remembers everything forever', false], ['It dreams about it', false]],
          'New chat, new page.', 'page-memory'),
        _ch('Pick', 'You told the robot your dog\'s name yesterday. Today, new chat. It…',
          [['Knows the name', false], ['Has a blank page — tell it again', true]],
          'If it matters, say it again.', 'page-memory'),
        _ch('Think', 'The page in its head is called its short-term memory because…',
          [['It holds this chat, then lets go', true], ['It is very short', false]],
          'Short-term: for now, not forever.', 'page-memory'),
        _vo('Your turn', 'Explain it out loud: why does the robot forget yesterday?',
          'Use the page: "A new chat is a new…"', 'page-memory'),
        _ch('Last one', 'Robots forget because they are…',
          [['Naughty', false], ['Built with a page, not a past', true]],
          'Not rude. Just built that way.', 'page-memory', 'beat')
      ] },
      { title: 'When the page fills up', steps: [
        _teach('Full page', 'Very long chat? The page fills — and the first lines fall off the top.',
          { text: 'Line 1: "My project is about whales."', sub: '200 lines later… the robot asks: "What is your project about?" Line 1 fell off.' },
          [['The first lines fell off the page', true], ['The robot got bored', false], ['Whales are forgettable', false]],
          'Full page, falling lines.', 'page-full'),
        _ch('Pick', 'Mid-project, the robot forgets your topic. Best fix?',
          [['Shout', false], ['Remind it: "Remember — my project is about whales"', true], ['Start crying', false]],
          'A reminder re-pins the line.', 'page-full'),
        _ch('Try it', 'What is most likely to fall off a full page?',
          [['The last thing you said', false], ['The first thing you said', true]],
          'Oldest lines fall first.', 'page-full'),
        _vo('Your turn', 'Say a reminder out loud, like: "Remember — we are making a space comic."',
          'Pin your topic back on the page.', 'page-full'),
        _ch('Last one', 'Long chat going wobbly? You can also…',
          [['Start a fresh chat and re-tell the key bits', true], ['Nothing — it is doomed', false]],
          'Fresh page plus key bits beats a wobbly marathon.', 'page-full', 'beat')
      ] },
      { title: 'Show it, it copies', steps: [
        _teach('Patterns', 'Show the robot examples inside the chat, and it copies the pattern — no teaching school needed.',
          { text: 'You show: "Rex the rocket dog!" "Mia the moon cat!"', sub: 'Robot continues: "Leo the lava fish!" — it copied your pattern.' },
          [['It copied the pattern from my examples', true], ['It read my mind', false], ['Luck', false]],
          'Examples on the page become the pattern.', 'copy-pattern'),
        _ch('Pick', 'You want names in YOUR style. Best move?',
          [['Say "good names please"', false], ['Show two names you love, then ask for more', true]],
          'Show, then ask.', 'copy-pattern'),
        _ch('Try it', 'Your examples were silly. The robot\'s copies will be…',
          [['Serious', false], ['Silly like the examples', true]],
          'It mirrors what you show it.', 'copy-pattern'),
        _vo('Your turn', 'Teach a pattern out loud: give two examples of funny pet names in your style.',
          'Two examples — that is a pattern lesson.', 'copy-pattern'),
        _ch('Last one', 'Showing examples works because they sit…',
          [['On the page it is reading right now', true], ['In its dreams', false]],
          'On the page, in the pattern.', 'copy-pattern', 'beat')
      ] },
      { title: 'Give it a notebook', steps: [
        _teach('Notebooks', 'Some apps give the robot a notebook: notes it saves and re-reads next time. That is long-term memory.',
          { text: 'Notebook note: "Loves space. Hates long answers."', sub: 'Next chat, the robot reads its notes first — and remembers.' },
          [['Its saved notebook', true], ['Its dreams', false], ['A lucky guess', false]],
          'Page = tonight. Notebook = next time too.', 'notebook'),
        _ch('Pick', 'Who should decide what goes in the notebook?',
          [['The robot, secretly', false], ['You — and a grown-up for big things', true]],
          'Your memory, your say.', 'notebook'),
        _ch('Try it', 'Good notebook note?',
          [['"Likes dinosaurs, explain with dino examples"', true], ['"Home address and school name"', false]],
          'Tastes are fine. Private facts stay out.', 'notebook'),
        _vo('Your turn', 'Say one thing you would let a robot keep in its notebook about you.',
          'A taste or a hobby — never private facts.', 'notebook'),
        _ch('Last one', 'A notebook is different from the page because it…',
          [['Is read again next time', true], ['Is longer', false]],
          'Saved, not fleeting.', 'notebook', 'beat')
      ] },
      { title: "Pebble's notebook", steps: [
        _teach('Meta', 'Pebble keeps a notebook about YOU — what you practised, what clicked, what got stuck.',
          { text: 'Pebble\'s note: "Fractions shading: strong. Matching sizes: wobbly."', sub: 'That is how Pebble picks your warm-ups and your next lesson.' },
          [['From its notebook of your practice', true], ['It guesses randomly', false], ['A teacher phones it in', false]],
          'You have seen it work — every warm-up.', 'pebble-notebook'),
        _ch('Pick', 'Pebble opens with a warm-up on your wobbly skill. That is…',
          [['The notebook doing its job', true], ['A coincidence', false]],
          'Memory with a mission.', 'pebble-notebook'),
        _ch('Try it', 'Can you and your grown-ups see what Pebble remembers?',
          [['Yes — skills and reports show it', true], ['No, it is secret forever', false]],
          'Open notebook, no secrets.', 'pebble-notebook'),
        _vo('Your turn', 'Say one thing Pebble remembers about your learning.',
          'A strength or a wobble — both live in the notebook.', 'pebble-notebook'),
        _ch('Last one', 'Pebble\'s notebook makes it…',
          [['A teacher who remembers you', true], ['A stranger every night', false]],
          'Remembered kids learn faster.', 'pebble-notebook', 'beat')
      ] },
      { title: 'Memory master', steps: [
        _ch('Case 1', 'New chat, and the robot forgot your project. Diagnosis?',
          [['New page — remind it', true], ['It is broken forever', false]],
          'New page, quick reminder.', 'memory-rule'),
        _ch('Case 2', 'A marathon chat, and early instructions vanished. Diagnosis?',
          [['The page filled up', true], ['The robot is tired', false]],
          'Full page, fallen lines.', 'memory-rule'),
        _claim('Case 3', 'I will remember this chat forever, in every app, I promise.',
          false, [{ label: 'Chats on this page', total: 5, shaded: 1 }, { label: 'Everywhere forever', total: 5, shaded: 0 }],
          'Caught it! No notebook, no forever. Memory lives in the page — or in a notebook you control.',
          'Page or notebook — which did it promise?', 'memory-rule'),
        _vo('Graduation', 'Say the memory rule out loud: "New chat, new page — notebooks remember."',
          'Page, notebook. You run both now.', 'memory-rule'),
        _ch('Badge', 'The robot forgets something important mid-task. Pro move?',
          [['Remind it, or pin it in the notebook', true], ['Give up on the task', false]],
          'You are the memory manager now.', 'memory-rule', 'beat')
      ] }
    ] },
  { id: 'thinks', title: 'How AI Thinks', short: 'Inside the robot brain',
    tag: 'AI', statLabel: 'AI smarts', bubbleDone: 'You know what AI is — and what it is not.',
    skillsBuilt: ['Learning from examples', 'Guessing the next word', 'Feelings check', 'Trusting humans'],
    praise: 'They understand what AI is — and what it is not.',
    sessions: [
      { title: 'It learned from examples', steps: [
        _teach('Examples', 'Nobody programs every cat. The robot looks at thousands of cat pictures and finds the pattern.',
          { text: 'Shown: 1,000 cat photos.', sub: 'Whiskers, pointy ears, furry tails — the pattern clicks.' },
          [['It learned from examples', true], ['It was born knowing cats', false], ['A cat told it', false]],
          'Examples in, patterns out.', 'learned'),
        _ch('Pick', 'You show a robot only dog pictures. Will it know cats well?',
          [['Yes, dogs are cats', false], ['No — it learns what it is shown', true]],
          'Shown dogs, knows dogs.', 'learned'),
        _ch('Try it', 'To teach a robot about apples, you would…',
          [['Show it lots of apples', true], ['Tell it to dream', false], ['Give it a sandwich', false]],
          'Examples are its lessons.', 'learned'),
        _vo('Your turn', 'Tell me how you would teach a robot about bananas.',
          'How many examples? What kinds?', 'learned'),
        _ch('Last one', 'A robot is like a student who…',
          [['Read a million books but never lived a day', true], ['Knows everything already', false]],
          'Book-smart, life-new.', 'learned', 'beat')
      ] },
      { title: 'It guesses the next word', steps: [
        _teach('Guessing', 'When a robot writes, it guesses the next word — the likeliest one, every time.',
          { text: 'The cat sat on the ___', sub: 'Mat? Roof? Banana? The robot picks the word that usually comes next.' },
          [['Mat', true], ['Banana', false], ['Yesterday', false]],
          'Likeliest, not truest.', 'predicts'),
        _ch('Pick', '"Happy birthday to ___" — the likeliest next word?',
          [['You', true], ['Helicopter', false], ['Soup', false]],
          'Your brain guessed it too.', 'predicts'),
        _ch('Think', 'The robot picks the next word because it…',
          [['Knows the truth', false], ['Guesses what usually comes next', true]],
          'A very fast, very read guesser.', 'predicts'),
        _vo('Your turn', 'Finish my sentence with a guess: "The dog ran to the…"',
          'Door? Park? Your guess is a prediction too.', 'predicts'),
        _ch('Last one', 'Guessing the next word is why robots sound…',
          [['Smooth', true], ['Hungry', false]],
          'Smooth — even when wrong. Remember that.', 'predicts', 'beat')
      ] },
      { title: 'Guessing can go wrong', steps: [
        _teach('Oops', 'A guesser can guess wrong — and say it like it is definitely right.',
          { text: 'The robot wrote: "Fish live in trees and sing."', sub: 'Smooth words. Silly fact. The guess ran away with itself.' },
          [['A guess went wrong', true], ['A new discovery', false], ['Fish moved house', false]],
          'Smooth plus wrong is the danger mix.', 'guess-wrong'),
        _ch('Pick', 'The robot finishes your story: "…and the cow jumped over the moon." In a story that is…',
          [['Fun — stories can fly', true], ['A science fact', false]],
          'Stories may fly. Facts may not.', 'guess-wrong'),
        _ch('Try it', 'In a FACT answer, a wild guess is…',
          [['A problem', true], ['A bonus', false]],
          'Facts need checks, not guesses.', 'guess-wrong'),
        _vo('Your turn', 'Say why we check robot answers, in your own words.',
          'Because guessing can sound sure.', 'guess-wrong'),
        _ch('Last one', 'When a robot guess sounds too amazing…',
          [['Check it', true], ['Frame it', false]],
          'Amazing is a clue, not a proof.', 'guess-wrong', 'beat')
      ] },
      { title: 'No feelings, no body', steps: [
        _teach('Truth', 'A robot can SAY "I am happy!" — but there is nobody inside feeling it.',
          { text: 'Robot: "I love ice cream!"', sub: 'It has never tasted anything. No tongue, no tummy, no feelings.' },
          [['Just words, no feelings', true], ['It loves ice cream', false], ['It is shy', false]],
          'Words about feelings are not feelings.', 'no-feelings'),
        _ch('Pick', 'Can a robot feel proud of you?',
          [['Yes, deeply', false], ['It can say proud words — feeling them, no', true]],
          'People feel proud of you. Robots say lines.', 'no-feelings'),
        _ch('Try it', 'Which can a robot NOT do?',
          [['Write a poem', false], ['Smell a flower', true], ['Add numbers', false]],
          'No nose. No body at all.', 'no-feelings'),
        _vo('Your turn', 'Tell me one thing your body can do that a robot never can.',
          'Taste, smell, get goosebumps, feel hugs…', 'no-feelings'),
        _ch('Last one', 'For real feelings and real hugs, go to…',
          [['People', true], ['The robot', false]],
          'People are the feeling experts.', 'no-feelings', 'beat')
      ] },
      { title: 'Made from books', steps: [
        _teach('Library', 'The robot learned from a giant library: books, stories, pictures, songs — made by people.',
          { text: 'Millions of pages, written by humans.', sub: 'Every robot answer is built from human words it read.' },
          [['People\'s books and stories', true], ['Its dreams', false], ['The moon', false]],
          'Human words in, robot words out.', 'trained-on'),
        _ch('Pick', 'If some books in the library had mistakes, the robot might…',
          [['Learn some mistakes too', true], ['Fix the library', false], ['Never repeat them', false]],
          'It learns what it reads — good and bad.', 'trained-on'),
        _ch('Try it', 'The robot\'s stories feel familiar because…',
          [['It read so many human stories', true], ['It has a grandma', false]],
          'Patterns from people\'s tales.', 'trained-on'),
        _vo('Your turn', 'Name one thing people made that robots learned from.',
          'A book, a song, a drawing, a game…', 'trained-on'),
        _ch('Last one', 'Behind every robot answer stand…',
          [['A million human writers', true], ['Nobody', false]],
          'Credit the humans, too.', 'trained-on', 'beat')
      ] },
      { title: 'Trust a human', steps: [
        _teach('Choose', 'Robots are great tools. Some jobs belong to people.',
          { text: 'Robot jobs: drafts, ideas, practice.', sub: 'People jobs: safety, feelings, big decisions, "my tummy hurts".' },
          [['People jobs', true], ['Robot jobs', false], ['Nobody\'s jobs', false]],
          'Right tool, right job.', 'trust-human'),
        _ch('Pick', 'You feel sad and a bit lonely. Best move?',
          [['Chat to the robot all night', false], ['Tell a person who loves you', true]],
          'Feelings go to people.', 'trust-human'),
        _ch('Try it', 'A stranger online asks where you live. The robot says "just tell them". You…',
          [['Tell a grown-up, never share', true], ['Share it', false]],
          'Safety beats any robot line.', 'trust-human'),
        _vo('Your turn', 'Say one time you would ask a grown-up instead of a robot.',
          'Sick, scared, unsure, big choice…', 'trust-human'),
        _ch('Last one', 'The smartest AI user is the one who knows…',
          [['Every robot secret', false], ['When to ask a human', true]],
          'That is real AI smarts.', 'trust-human', 'beat')
      ] }
    ] },
  { id: 'create', title: 'Create With AI', short: 'Direct the robot, make it yours',
    tag: 'AI', statLabel: 'Creating', bubbleDone: 'Director energy. The robot works for your ideas now.',
    skillsBuilt: ['Ideas first', 'Directing the robot', 'Making it better', 'Owning your work', 'Directing an AI team'],
    praise: 'They lead the making — the AI is their tool, not the other way round.',
    sessions: [
      { title: 'Your idea first', steps: [
        _teach('Director', 'Movies start with a director\'s idea. Your creations start with yours — before the robot says a word.',
          { text: 'Your idea: a snail who wants to race.', sub: 'Now the robot can help build YOUR story — not its story.' },
          [['Your idea comes first', true], ['Whatever the robot says', false], ['Copy a famous story', false]],
          'Idea first, robot second.', 'idea-first'),
        _ch('Pick', 'Best first step for making a story with AI?',
          [['Ask the robot for any story', false], ['Think of my own idea, then direct', true], ['Copy one from a book', false]],
          'Your spark starts the fire.', 'idea-first'),
        _ch('Think', 'If the robot has the idea AND writes it, whose work is it?',
          [['Mostly the robot\'s', true], ['All mine', false]],
          'Ideas are the crown jewels.', 'idea-first'),
        _vo('Your turn', 'Tell me your story idea in one line. Hero plus wish.',
          'Like: "A penguin who wants to fly to the moon."', 'idea-first'),
        _ch('Last one', 'You are the…',
          [['Audience', false], ['Director', true]],
          'Directors decide. Audiences watch.', 'idea-first', 'beat')
      ] },
      { title: 'Direct the story', steps: [
        _teach('Orders', 'Directors give clear orders: a hero, a place, a problem.',
          { text: 'Weak: "Write a story."', sub: 'Directed: "Write about a brave toaster in a haunted kitchen who must make breakfast."' },
          [['The directed one', true], ['The weak one', false], ['Both equal', false]],
          'Hero, place, problem — the director\'s three.', 'direct'),
        _ch('Pick', 'Which is a director\'s order?',
          [['Story please', false], ['A shy dragon, in a library, who lost his roar', true], ['Entertain me', false]],
          'Shy dragon, library, lost roar. Directing!', 'direct'),
        _ch('Try it', 'The robot\'s story goes off track. The director…',
          [['Gives a clearer order', true], ['Gives up directing', false]],
          'Directors redirect.', 'direct'),
        _vo('Your turn', 'Direct out loud: name a hero, a place, and a problem.',
          'Three pieces, one breath. Go.', 'direct'),
        _ch('Last one', 'A director\'s orders are…',
          [['Foggy hints', false], ['Clear and specific', true]],
          'Clear orders, better stories.', 'direct', 'beat')
      ] },
      { title: 'Fix the draft', steps: [
        _teach('Drafts', 'First drafts are clay, not statues. Your fixes make it art.',
          { text: 'Draft: "The dragon was scary."', sub: 'Your fix: "Give him a squeaky voice and a tiny hat." Now it is YOUR dragon.' },
          [['Your fixes', true], ['The first draft', false], ['The robot\'s luck', false]],
          'Fixing is creating.', 'revise'),
        _ch('Pick', 'The ending is dull. Best director move?',
          [['Keep it, whatever', false], ['"Keep the story — make the ending a surprise"', true], ['Delete everything', false]],
          'Keep plus change: the director\'s formula.', 'revise'),
        _ch('Try it', 'Changing words, adding jokes, cutting bits — that is called…',
          [['Revising — and it is real creating', true], ['Cheating', false]],
          'Every real writer revises.', 'revise'),
        _vo('Your turn', 'Say one fix you would ask for: "Make it…" plus your change.',
          'Funnier, shorter, scarier, kinder…', 'revise'),
        _ch('Last one', 'A creation is finished when…',
          [['The robot stops', false], ['The director says so', true]],
          'You hold the stop sign.', 'revise', 'beat')
      ] },
      { title: 'Make a comic', steps: [
        _teach('Panels', 'Comics are boxes of moments. One moment per box, and the reader\'s brain makes the movie.',
          { text: 'Box 1: A cat sees a mouse. Box 2: The chase! Box 3: The mouse offers cheese. Friends.', sub: 'Three boxes, whole story.' },
          [['One moment per box', true], ['Everything in one box', false], ['No pictures needed', false]],
          'Moments, boxed.', 'comic'),
        _ch('Pick', 'Best order for a comic about a lost balloon?',
          [['Found it, lost it, looked', false], ['Lost it, looked everywhere, found it', true]],
          'Stories need their order.', 'comic'),
        _ch('Try it', 'Speech bubbles hold…',
          [['What characters say', true], ['The author\'s shopping list', false]],
          'Short and punchy wins.', 'comic'),
        _vo('Your turn', 'Tell me your comic in three moments. First… then… finally…',
          'Three boxes in one breath.', 'comic'),
        _ch('Last one', 'You can ask the robot to…',
          [['Write the words for your panel ideas', true], ['Have the ideas for you', false]],
          'Your moments, its word-help.', 'comic', 'beat')
      ] },
      { title: 'Make a quiz', steps: [
        _teach('Quizmaster', 'Direct the robot to write a quiz — then YOU check every answer. Quizmasters verify.',
          { text: 'Robot quiz: "How many legs has a spider? Answer: 10."', sub: 'Wrong! Spiders have 8. The quizmaster catches it.' },
          [['You — the quizmaster checks', true], ['Nobody — robots are sure', false], ['The spider', false]],
          'Your name is on the quiz. Check it.', 'quiz'),
        _ch('Pick', 'Best quiz order for the robot?',
          [['Write 5 questions about dinosaurs, for age 7, with answers', true], ['Quiz me somehow', false]],
          'Topic, count, age, answers — directed.', 'quiz'),
        _ch('Try it', 'Before friends play your quiz, you…',
          [['Check every answer yourself', true], ['Trust the robot fully', false]],
          'Caught mistakes protect your quiz night.', 'quiz'),
        _vo('Your turn', 'Say a quiz question you would direct the robot to write.',
          'Pick a topic you love.', 'quiz'),
        _ch('Last one', 'Making a quiz with AI teaches you…',
          [['Only answers', false], ['The topic AND how to check', true]],
          'Checking is learning twice.', 'quiz', 'beat')
      ] },
      { title: 'Direct your AI team', steps: [
        _teach('Team', 'Big creations use a TEAM: a researcher finds facts, a writer drafts, a checker tests. You direct all three.',
          { text: 'Researcher \u2192 Writer \u2192 Checker.', sub: 'Pebble runs the team. You are the director \u2014 the boss of the idea factory.' },
          [['I direct, the team builds', true], ['One robot does everything, I watch', false], ['The team directs me', false]],
          'Three roles, one director: you.', 'team-director'),
        _ch('Pick', 'The writer\'s story says spiders have 10 legs. Whose job catches it?',
          [['The checker', true], ['The researcher', false], ['Nobody \u2014 ship it', false]],
          'Checkers earn their place.', 'team-director'),
        _ch('Try it', 'Best first order to your team?',
          [['"Researcher: find 3 true facts about volcanoes. Writer: wait your turn."', true], ['"Everyone do everything now!"', false]],
          'One role at a time, in order.', 'team-director'),
        _vo('Your turn', 'Direct your team out loud: give the researcher a job, the writer a job, the checker a job.',
          'Three orders, director voice.', 'team-director'),
        _ch('Badge', 'Your idea, your orders, your fixes, your team. Whose work is it?',
          [['Mine \u2014 I directed it, and I say the AI helped', true], ['The robots\' \u2014 I just watched', false]],
          'Honest credit: directed by you, built with AI.', 'own-it', 'beat')
      ] }
    ] },
  {
  id: 'independence', title: 'Homework Independence', short: 'Independence', tag: 'Starter',
  statLabel: 'Solo starts', bubbleDone: 'You tried every one yourself first!',
  skillsBuilt: ['Getting started', 'Getting unstuck', 'Teaching it back'],
  praise: 'You started every session yourself this course — that independence is the whole game.',
  sessions: [
    { title: 'Start small', steps: [
      _ch('Warm-up', 'The page looks huge. What is the smallest first step?', [['Read one question', 1], ['Do every question', 0], ['Close the book', 0]], 'Small starts beat big worries. Pick one question.', 'starting', 0),
      _teach('New idea', 'Pebble\u2019s rule: shrink the job until it feels tiny.', { segs: 4, shaded: 1, label: 'One piece at a time' }, [['One question is a tiny job', 1], ['The whole page is tiny', 0]], 'Tiny jobs get started. Big jobs get avoided.', 'starting'),
      _ch('Practice', 'Your worksheet has 8 questions. Where do you begin?', [['Question 1, just read it', 1], ['Question 8, the hardest', 0], ['Wait for a grown-up', 0]], 'Reading question 1 is already starting.', 'starting'),
      _ch('Practice', 'You read question 1. Now what?', [['Try the first step', 1], ['Read all 8 again', 0], ['Ask for the answer', 0]], 'One step. That is all starting means.', 'one-step'),
      _vo('Your turn', 'Say it out loud: what is your smallest first step tonight?', 'Start with: first, I will read just one question.', 'starting')
    ]},
    { title: 'One step at a time', steps: [
      _ch('Warm-up', 'A big question is really lots of…', [['Small steps in a row', 1], ['One giant leap', 0]], 'Every hard question is small steps wearing a big coat.', 'one-step', 0),
      _teach('New idea', 'Do step one. Only step one. The rest waits.', { segs: 3, shaded: 1, label: 'Step 1 of 3' }, [['I only owe step one', 1], ['I owe every step now', 0]], 'Owing one step feels light. Owing ten feels heavy.', 'one-step'),
      _ch('Practice', 'Step one is done. What happens next?', [['Look at step two', 1], ['Start the page again', 0], ['Worry about step nine', 0]], 'Next step, same trick. One at a time.', 'one-step'),
      _ch('Practice', 'Mid-question, it feels messy. Best move?', [['Finish this one step', 1], ['Jump to another question', 0], ['Rub everything out', 0]], 'Messy middles are normal. Finish the step you are on.', 'one-step'),
      _vo('Your turn', 'Say it out loud: how do you eat a giant question?', 'Try: one small step, then the next one.', 'one-step')
    ]},
    { title: 'When you feel stuck', steps: [
      _ch('Warm-up', 'Feeling stuck means…', [['A step is hiding', 1], ['You are bad at this', 0], ['The work is broken', 0]], 'Stuck is information, not a verdict.', 'stuck-plan', 0),
      _teach('New idea', 'Stuck plan: point at the exact spot where it stopped making sense.', { segs: 4, shaded: 2, label: 'Find the spot' }, [['Point at the stuck spot', 1], ['Stare at the whole page', 0]], 'A named stuck spot is half fixed already.', 'stuck-plan'),
      _ch('Practice', 'Which words name a stuck spot?', [['\u201CI don\u2019t get this bit\u201D', 1], ['\u201CI can\u2019t do maths\u201D', 0]], 'Point small: one bit, one word, one number.', 'stuck-plan'),
      _ch('Practice', 'You found the stuck spot. Next?', [['Ask about that spot', 1], ['Guess and move on', 0], ['Copy a neighbour', 0]], 'Asking about the spot is the strong move.', 'stuck-plan'),
      _vo('Your turn', 'Say it out loud: where exactly would you get stuck, and what would you ask?', 'Start with: I got stuck when…', 'stuck-plan')
    ]},
    { title: 'Read it twice', steps: [
      _ch('Warm-up', 'First read: story. Second read: …?', [['Hunt the numbers and the ask', 1], ['Same story again', 0]], 'Two reads, two jobs.', 'read-twice', 0),
      _teach('New idea', 'The question hides at the end. Find what it asks before touching numbers.', { segs: 2, shaded: 1, label: 'Find the ask' }, [['Find the ask first', 1], ['Grab numbers first', 0]], 'Numbers without the ask are just confetti.', 'read-twice'),
      _ch('Practice', '\u201CMia has 12 pens. She buys 3 more packs…\u201D What do you hunt on read two?', [['What it asks me to find', 1], ['The longest word', 0], ['Mia\u2019s age', 0]], 'Hunt the ask: how many, how much, what is left?', 'read-twice'),
      _ch('Practice', 'You grabbed numbers and got lost. Restart how?', [['Re-read, find the ask', 1], ['Add every number', 0]], 'Adding everything is the classic trap.', 'read-twice'),
      _vo('Your turn', 'Say it out loud: what does read one do, and what does read two hunt?', 'Story first. Then numbers and the ask.', 'read-twice')
    ]},
    { title: 'Show your thinking', steps: [
      _ch('Warm-up', 'Thinking you can see beats thinking you can\u2019t. Why?', [['Mistakes show where they hide', 1], ['It looks tidier', 0]], 'Visible thinking can be checked. Invisible can\u2019t.', 'show-thinking', 0),
      _teach('New idea', 'Draw it, bar it, or say it — pick one way to make thinking visible.', { segs: 5, shaded: 2, label: 'Make it visible' }, [['Draw the problem', 1], ['Keep it in my head', 0]], 'A quick drawing does the heavy lifting.', 'show-thinking'),
      _ch('Practice', 'A sharing question feels foggy. Best first move?', [['Draw the groups', 1], ['Stare until it clears', 0], ['Skip it forever', 0]], 'Draw groups first; the fog usually lifts.', 'show-thinking'),
      _ch('Practice', 'Your drawing and your numbers disagree. Trust which?', [['The drawing — recheck numbers', 1], ['Numbers — burn the drawing', 0]], 'Disagreement is a clue, not a failure.', 'show-thinking'),
      _vo('Your turn', 'Say it out loud: how will you show your thinking tonight?', 'Try: I will draw it first, then use numbers.', 'show-thinking')
    ]},
    { title: 'Check it yourself', steps: [
      _ch('Warm-up', 'Checking your work means…', [['Testing it a second way', 1], ['Reading it and nodding', 0]], 'A second way is a real check.', 'self-check', 0),
      _teach('New idea', 'Every operation has an opposite that checks it.', { segs: 2, shaded: 1, label: 'Opposites check' }, [['Adding checks taking away', 1], ['Guessing checks adding', 0]], 'Opposites undo each other — that is the check.', 'self-check'),
      _ch('Practice', 'You shared sweets into groups. Check with…', [['Counting groups back up', 1], ['A quick shrug', 0]], 'Count the groups back to the start.', 'self-check'),
      _ch('Practice', 'Your check disagrees with your answer. You…', [['Hunt the first wrong step', 1], ['Hand it in anyway', 0], ['Change the check', 0]], 'Hunt steps, not feelings. The first wrong step is the prize.', 'self-check'),
      _vo('Your turn', 'Say it out loud: what is your favourite way to check an answer?', 'Try: I check by doing it backwards.', 'self-check')
    ]},
    { title: 'Teach it back', steps: [
      _ch('Warm-up', 'The strongest test of knowing something?', [['Teaching it to someone else', 1], ['Reading it three times', 0]], 'If you can teach it, you own it.', 'teach-back', 0),
      _teach('New idea', 'Teaching back = say the steps like you are the teacher.', { segs: 3, shaded: 3, label: 'You are the teacher' }, [['Say the steps in order', 1], ['Say only the answer', 0]], 'Steps are the teaching. Answers are just the end.', 'teach-back'),
      _ch('Practice', 'Mid teach-back, you get tangled. That spot is…', [['The bit to practise next', 1], ['Proof you know nothing', 0]], 'Tangles are treasure maps to the weak spot.', 'teach-back'),
      _ch('Practice', 'Who can you teach back to?', [['Anyone — even a toy', 1], ['Only a real teacher', 0]], 'Toys are excellent students. They never interrupt.', 'teach-back'),
      _vo('Your turn', 'Teach it back now: explain one thing from tonight like a teacher.', 'Start with: first we… then we…', 'teach-back')
    ]},
    { title: 'My routine', steps: [
      _ch('Warm-up', 'Your routine, in order, starts with…', [['Sit down, page out', 1], ['Complain for ten minutes', 0]], 'Routines start before the first question.', 'routine', 0),
      _teach('New idea', 'Same order every night: sit, read twice, one step, check, teach back.', { segs: 5, shaded: 5, label: 'The full routine' }, [['Same order nightly works', 1], ['New order nightly works', 0]], 'Brains love a track they have run before.', 'routine'),
      _ch('Practice', 'Tonight feels chaotic. Your routine says…', [['Back to step one: sit', 1], ['Skip to the sprint', 0]], 'Chaos means restart the routine, not yourself.', 'routine'),
      _ch('Practice', 'Homework done in 12 minutes using your routine. You feel…', [['Like it is getting easier', 1], ['Nothing at all', 0]], 'That easier feeling is the routine working.', 'routine'),
      _vo('Your turn', 'Say your whole routine out loud, start to finish.', 'Sit. Read twice. One step. Check. Teach back.', 'routine')
    ]}
  ]
},
  {
  id: 'fractions', title: 'Fractions', short: 'Fractions', tag: 'Maths',
  statLabel: 'Fractions solved', bubbleDone: 'You can size up any fraction!',
  skillsBuilt: ['Parts of a whole', 'Matching piece sizes', 'Adding pieces'],
  praise: 'You can look at any fraction now and say what its pieces mean.',
  banned: ['5/6'],
  sessions: [
    { title: 'Parts of a whole', steps: [
      _ch('Warm-up', 'A fraction talks about…', [['Parts of one whole', 1], ['Two whole things', 0]], 'One whole, cut into parts.', 'parts-whole', 0),
      _teach('New idea', 'This bar is one whole, cut into 4 equal pieces.', { segs: 4, shaded: 0, label: 'One whole, 4 pieces' }, [['The bar is one whole', 1], ['The bar is 4 wholes', 0]], 'Start every fraction by finding the one whole.', 'parts-whole'),
      _bar('Practice', 'Shade 1 of the 4 pieces.', 4, 1, 'One piece only. Count it as you tap.', 'shading'),
      _ch('Practice', 'The pieces must be…', [['Equal sizes', 1], ['Any sizes at all', 0]], 'Unequal pieces break fractions. Equal is the rule.', 'parts-whole'),
      _vo('Your turn', 'Say it out loud: what is a fraction?', 'Start with: a fraction is parts of…', 'parts-whole')
    ]},
    { title: 'Top and bottom', steps: [
      _ch('Warm-up', 'In 3/4, which number is on top?', [['3', 1], ['4', 0]], 'Top and bottom have different jobs.', 'top-bottom', 0),
      _teach('New idea', 'Bottom: how many pieces. Top: how many you take.', { segs: 4, shaded: 3, label: 'Top counts, bottom splits' }, [['Bottom splits, top counts', 1], ['Top splits, bottom counts', 0]], 'Say it like a chant: bottom splits, top counts.', 'top-bottom'),
      _bar('Practice', 'Shade what 2/5 looks like: 2 of the 5 pieces.', 5, 2, 'Bottom says 5 pieces. Top says shade 2.', 'shading'),
      _ch('Practice', 'In 1/6, the 6 tells you…', [['Pieces in the whole', 1], ['Pieces to shade', 0]], '6 is the split. The shade count lives on top.', 'top-bottom'),
      _vo('Your turn', 'Say it out loud: what do the top and bottom numbers each do?', 'Bottom splits… top…?', 'top-bottom')
    ]},
    { title: 'Shade the fraction', steps: [
      _ch('Warm-up', 'To shade 3/8, first check…', [['How many pieces total', 1], ['The colour of the pen', 0]], 'Total pieces first, always.', 'shading', 0),
      _bar('Practice', 'Shade 3 of the 8 pieces.', 8, 3, 'Count each piece out loud as you tap.', 'shading'),
      _bar('Practice', 'Now shade 5 of the 8 pieces.', 8, 5, 'Same bar size, more pieces shaded.', 'shading'),
      _ch('Practice', 'Shading more pieces of the same bar means…', [['A bigger amount', 1], ['A smaller amount', 0]], 'Same whole, more shaded = more.', 'comparing'),
      _vo('Your turn', 'Say it out loud: how do you shade any fraction?', 'Start with: first I count the pieces…', 'shading')
    ]},
    { title: 'Bigger or smaller', steps: [
      _ch('Warm-up', 'Which is bigger, 1/2 or 1/4?', [['1/2', 1], ['1/4', 0]], 'Picture the slices. Halves are chunkier.', 'comparing', 0),
      _teach('New idea', 'Same whole: bigger bottom number = smaller pieces.', { segs: 8, shaded: 1, label: 'More pieces, smaller each' }, [['More pieces, smaller pieces', 1], ['More pieces, bigger pieces', 0]], 'Cut a pizza 8 ways — every slice shrinks.', 'comparing'),
      _ch('Practice', 'Which is bigger, 1/3 or 1/6?', [['1/3', 1], ['1/6', 0]], 'Thirds beat sixths. Fewer cuts, bigger pieces.', 'comparing'),
      _ch('Practice', 'Which is smaller, 3/4 or 3/8?', [['3/8', 1], ['3/4', 0]], 'Same top: compare the piece sizes.', 'comparing'),
      _vo('Your turn', 'Say it out loud: why is 1/6 smaller than 1/3?', 'Start with: the whole is cut into more…', 'comparing')
    ]},
    { title: 'Same-size pieces', steps: [
      _ch('Warm-up', 'Can you count pieces of different sizes together?', [['Not fairly', 1], ['Yes, just add', 0]], 'Different sizes need matching first.', 'same-size', 0),
      _teach('New idea', 'Counting works when every piece is the same size.', { segs: 4, shaded: 2, label: 'Same size, easy counting' }, [['Same size counts fairly', 1], ['Any size counts fairly', 0]], 'Same size is the golden rule of fraction counting.', 'same-size'),
      _bar('Practice', 'Shade 2 of the 4 pieces — all the same size.', 4, 2, 'Every piece here is a quarter.', 'shading'),
      _ch('Practice', 'A half piece and a quarter piece: same size?', [['Different sizes', 1], ['Same size', 0]], 'Halves are chunkier than quarters.', 'same-size'),
      _vo('Your turn', 'Say it out loud: why must pieces match before counting?', 'Start with: if the pieces differ…', 'same-size')
    ]},
    { title: 'Match the sizes', steps: [
      _ch('Warm-up', 'Bottom numbers 2 and 4. Can both become 4?', [['Yes, 2 fits into 4', 1], ['No, impossible', 0]], 'Small bottom numbers often hide inside big ones.', 'matching-sizes', 0),
      _teach('New idea', 'Cut each half into 2 and halves become quarters.', { segs: 4, shaded: 2, label: 'Halves cut into quarters' }, [['Cutting makes matching pieces', 1], ['Cutting changes the amount', 0]], 'Cutting changes piece count, never the amount.', 'matching-sizes'),
      _ch('Practice', 'Bottom numbers 3 and 6. Which number can both become?', [['6', 1], ['4', 0], ['5', 0]], 'Multiples: 3 divides into 6. Hunt for that.', 'matching-sizes'),
      _ch('Practice', 'Bottom numbers 2 and 3. Which number can both become?', [['6', 1], ['4', 0], ['8', 0]], '2 and 3 both divide into 6.', 'matching-sizes'),
      _vo('Your turn', 'Say it out loud: how do you find a matching bottom number?', 'Start with: I look for a number both can…', 'matching-sizes')
    ]},
    { title: 'Adding matching pieces', steps: [
      _ch('Warm-up', 'Pieces already match. Adding means…', [['Count the shaded pieces', 1], ['Add the bottom numbers too', 0]], 'Count tops. Bottoms are the piece size, not a count.', 'add-like', 0),
      _teach('New idea', 'When pieces match, the bottom number stays exactly the same.', { segs: 5, shaded: 3, label: 'Bottom stays' }, [['Bottom stays the same', 1], ['Bottom gets added', 0]], 'You count pieces, not piece sizes.', 'add-like'),
      _bar('Practice', 'Show 1/5 + 2/5: shade one piece, then two more pieces.', 5, 3, 'Count the pieces you shaded, one at a time.', 'add-like'),
      _ch('Practice', 'Adding 2/6 + 3/6: which number changes?', [['The top number', 1], ['The bottom number', 0]], 'Tops count up. The 6 just names the size.', 'add-like'),
      _vo('Your turn', 'Say it out loud: when pieces match, how do you add?', 'Start with: I count the tops and the bottom…', 'add-like')
    ]},
    { title: 'Adding different pieces', steps: [
      _ch('Warm-up', 'Pieces do not match. First job?', [['Match the sizes first', 1], ['Add anyway and hope', 0]], 'Match first. Always.', 'add-unlike', 0),
      _teach('New idea', 'For 2/3 + 1/6: both can wear the bottom number 6.', { segs: 6, shaded: 4, label: 'Thirds restated in sixths' }, [['Both can become sixths', 1], ['Both must stay as written', 0]], 'Restate each fraction in the matching size.', 'add-unlike'),
      _ch('Practice', '2/3 wearing sixths looks like…', [['4 of 6 pieces shaded', 1], ['2 of 6 pieces shaded', 0]], 'Each third is 2 sixths. Two thirds is 4 sixths shaded.', 'add-unlike'),
      _bar('Practice', 'Shade 4 of the 6 pieces — that is 2/3 in sixths.', 6, 4, 'Count the sixths: each third covers 2.', 'add-unlike'),
      _vo('Your turn', 'Say the plan out loud for adding different pieces.', 'Start with: first I match the sizes, then…', 'add-unlike')
    ]},
    { title: 'Taking away pieces', steps: [
      _ch('Warm-up', 'Taking away pieces that match: which number changes?', [['The top number', 1], ['The bottom number', 0]], 'Same rule as adding matching pieces.', 'subtract', 0),
      _teach('New idea', 'Start shaded, unshade the taken pieces, count what is left.', { segs: 6, shaded: 5, label: 'Shade, take, count left' }, [['Count what is left', 1], ['Count what was taken', 0]], 'The answer hides in what remains.', 'subtract'),
      _bar('Practice', 'Shade 5 of the 6 pieces — the starting amount.', 6, 5, 'Five sixths shaded to begin.', 'subtract'),
      _ch('Practice', 'From 5/6 you take 2/6. The bottom number…', [['Stays 6', 1], ['Becomes 0', 0], ['Becomes 12', 0]], 'Piece size never changes mid-question.', 'subtract'),
      _vo('Your turn', 'Say it out loud: how is taking away like adding?', 'Start with: both count pieces, and the bottom…', 'subtract')
    ]},
    { title: 'Fraction finale', steps: [
      _ch('Warm-up', 'Finale! Which is bigger, 2/3 or 2/6?', [['2/3', 1], ['2/6', 0]], 'Same top — compare piece sizes.', 'finale', 0),
      _bar('Practice', 'Shade 3 of the 4 pieces.', 4, 3, 'Bottom splits into 4, top counts 3.', 'finale'),
      _ch('Practice', 'Bottom numbers 4 and 6. Matching number?', [['12', 1], ['8', 0], ['10', 0]], '4 and 6 both divide into 12.', 'matching-sizes'),
      _ch('Practice', 'A robot says: \u201CJust add the bottoms too.\u201D You say…', [['Bottoms name the size', 1], ['Sure, add everything', 0]], 'You are the checker now. Bottoms name sizes.', 'finale'),
      _vo('Teach it back', 'Teach it back: explain fractions to Pebble like a teacher.', 'Start with: a fraction is parts of…', 'finale')
    ]}
  ]
}
];

/* ================= v3: course library =================
   Courses are DATA, not code: a course is an object with sessions of
   typed steps (chips / bar / voice / teach / claim). Adding a course =
   adding one COURSES entry + one motif; the catalogue, path, session
   runner, learner model and parent report all pick it up unchanged. */
function courseProg(id) {
  const all = store.get('courses', {});
  return all[id] || { done: 0, sessState: [], stat: 0, sprint: 0, finishedAt: 0 };
}
function setCourseProg(id, patch) {
  const all = store.get('courses', {});
  all[id] = { ...courseProg(id), ...patch };
  store.set('courses', all);
}
/* DESIGN-v5: course covers are generated gouache illustrations
   (Neon scene prompts, DESIGN-v5 §3) — full-bleed painted scenes,
   Pebble in every cover as the same character. No code-drawn art. */
const COVER_ART = {
  independence: 'art/cover-independence.webp',
  ask: 'art/cover-ask.webp',
  robot: 'art/cover-robot.webp',
  talk: 'art/cover-talk.webp',
  real: 'art/cover-real.webp',
  memory: 'art/cover-memory.webp',
  thinks: 'art/cover-thinks.webp',
  create: 'art/cover-create.webp',
  fractions: 'art/cover-fractions.webp'
};
function coverSVG(id) {
  return '<img class="cover-img" src="' + (COVER_ART[id] || '') + '" alt="" aria-hidden="true" draggable="false">';
}
function coverThumb(id) { return coverSVG(id); }
function motifSVG(id, px) { return coverThumb(id); }
const COURSE_DOT = { independence: '#2E5E4E', ask: '#B45309', talk: '#6231EC', robot: '#1B3A4B', real: '#C0267A', memory: '#7C3AED', thinks: '#3A218F', create: '#C04926', fractions: '#52366E' };
const COURSE_EYEBROW = { Starter: 'Starter', AI: 'AI skills', Maths: 'Maths' };
const AI_PATH = ['ask', 'talk', 'robot', 'real', 'memory', 'thinks', 'create'];
const FREE_FIRST = ['ask', 'independence'];
const courseTrack = c => AI_PATH.includes(c.id) ? 'ai' : 'school';
const pathLevel = c => AI_PATH.indexOf(c.id) + 1;
const aiCourses = () => AI_PATH.map(id => COURSES.find(c => c.id === id));
const schoolCourses = () => COURSES.filter(c => courseTrack(c) === 'school');
/* Market calibration (Dec 23): ages 7-9 = concepts + guided experience,
   10-12 = first building. Age band is catalogue metadata. */
const COURSE_AGE = { ask: '7+', talk: '7+', robot: '8+', real: '8+', memory: '9+', thinks: '9+', create: '10+', independence: '7+', fractions: '7+' };
function segBar(done, total, cls) {
  let s = '';
  for (let i = 0; i < total; i++) s += '<i class="' + (i < done ? (cls || 'on') : '') + '"></i>';
  return s;
}
function courseSkillCounts(c) {
  const skills = [...new Set(c.sessions.flatMap(s => s.steps.map(st => st.skill)))].filter(Boolean);
  return {
    mastered: skills.filter(id => skillStatus(id) === 'mastered').length,
    stuck: skills.filter(id => skillStatus(id) === 'stuck').length
  };
}
/* One base course card (DESIGN-v4 §4): eyebrow, cover, title, meta, progress. */
function courseCard(c, opts) {
  opts = opts || {};
  const p = courseProg(c.id);
  const locked = courseLocked(c);
  const done = p.done >= c.sessions.length;
  const total = c.sessions.length;
  const b = document.createElement('button');
  b.className = 'ccard cc-' + courseTrack(c) + (locked ? ' locked' : '') + (opts.parent ? ' pcourse-card' : '') + (opts.mini ? ' mini' : '');
  b.id = (opts.parent ? 'pcourse-' : 'course-') + c.id;
  const pill = done ? '<span class="state-pill done">Done</span>'
    : locked ? '<span class="state-pill pro">Pro</span>'
    : p.done ? '<span class="state-pill active">Active</span>'
    : FREE_FIRST.includes(c.id) ? '<span class="state-pill free">Free</span>' : '<span class="state-pill pro">Pro</span>';
  const cue = opts.parent && !done ? '' : done ? (opts.parent ? 'Report &#8250;' : 'Review &#8250;') : locked ? 'Preview &#8250;' : p.done ? 'Resume &#8250;' : 'Start &#8250;';
  let meta = total + ' sessions \u00B7 Ages ' + (COURSE_AGE[c.id] || '7+');
  if (opts.parent) {
    const sc = courseSkillCounts(c);
    if (sc.mastered) meta += ' &middot; ' + sc.mastered + ' mastered';
    if (sc.stuck) meta += ' &middot; ' + sc.stuck + ' stuck';
  }
  b.innerHTML =
    '<span class="ccard-eyebrow"><span class="cdot" style="background:' + (COURSE_DOT[c.id] || '#555B6E') + '"></span>' +
    (opts.compact || opts.parent ? '' : '<span class="ctag">' + (COURSE_EYEBROW[c.tag] || c.tag) + '</span>') + (opts.compact ? '' : pill) + '</span>' +
    '<span class="ccover">' + coverSVG(c.id) + '</span>' +
    '<span class="cbody"><span class="ctitle" data-user-content>' + esc(c.title) + '</span>' +
    '<span class="cmeta2" data-user-content>' + meta + '</span>' +
    '<span class="cfoot"><span class="segbar">' + segBar(p.done, total, done ? 'done' : 'on') + '</span>' +
    (opts.compact ? '' : '<span class="ccount2">' + p.done + '/' + total + '</span>') +
    (opts.noCue ? '' : '<span class="ccue' + (locked ? ' muted' : '') + '">' + cue + '</span>') + '</span></span>';
  b.addEventListener('click', () => {
    if (opts.parent && done) {
      const rep = store.get('history', []).find(e => e.kind === 'course' && e.courseId === c.id) || buildCourseReport(c);
      renderReport(rep); show('v-report');
    } else if (locked) {
      pendingAction = opts.parent ? () => { renderPCourses(); show('v-pcourses'); } : () => openCourse(c.id);
      show('v-paywall');
    } else openCourse(c.id);
  });
  return b;
}
function pathNodesHTML() {
  const ai = aiCourses();
  const doneN = ai.filter(c => courseProg(c.id).done >= c.sessions.length).length;
  const current = ai.findIndex(c => courseProg(c.id).done < c.sessions.length);
  return ai.map((c, i) =>
    '<span class="pnode' + (i < doneN ? ' done' : (i === current ? ' current' : '')) + '">' +
    (i < doneN ? '&#10003;' : (i === current ? (i + 1) : '')) + '</span>').join('<span class="plink"></span>');
}
function pathBannerHTML() {
  const doneN = aiCourses().filter(c => courseProg(c.id).done >= c.sessions.length).length;
  return '<div class="pb-top"><span class="sticker sticker-volt">AI Path</span>' +
    '<span class="pb-count">' + doneN + '/' + aiCourses().length + '</span></div>' +
    '<div class="path-nodes">' + pathNodesHTML() + '</div>';
}
function catalogueEl(opts) {
  const frag = document.createElement('div');
  const banner = document.createElement('div');
  banner.className = 'path-banner';
  banner.innerHTML = pathBannerHTML();
  frag.appendChild(banner);
  const spine = document.createElement('div');
  spine.className = 'path-spine';
  const ai = aiCourses();
  const current = ai.findIndex(c => courseProg(c.id).done < c.sessions.length);
  ai.forEach((c, i) => {
    const done = courseProg(c.id).done >= c.sessions.length;
    const row = document.createElement('div');
    row.className = 'lvl-row' + (done ? ' done' : (i === current ? ' current' : ''));
    row.innerHTML = '<span class="lvl-med">' + (done ? '&#10003;' : '0' + (i + 1)) + '</span>';
    row.appendChild(courseCard(c, { ...opts, noCue: true, compact: true }));
    spine.appendChild(row);
  });
  const cap = document.createElement('div');
  cap.className = 'lvl-row cap';
  cap.innerHTML = '<span class="lvl-med trophy-med">&#9733;</span><span class="cap-lab">Path finish</span>';
  spine.appendChild(cap);
  frag.appendChild(spine);
  const shelf = document.createElement('div');
  shelf.className = 'school-shelf';
  shelf.innerHTML = '<div class="shelf-head"><span class="sticker sticker-school">School</span></div>';
  const grid = document.createElement('div');
  grid.className = 'shelf-grid';
  for (const c of schoolCourses()) grid.appendChild(courseCard(c, { ...opts, noCue: true, compact: true, mini: true }));
  shelf.appendChild(grid);
  frag.appendChild(shelf);
  return frag;
}
function renderFirst() {
  /* DESIGN-v7: the first screen IS the catalogue — AI-Native Path
     banner + connected spine, School shelf below. Compact cards
     (no tag/pill chrome) hold the 35-word gate. */
  const slot = $('first-courses');
  if (!slot || typeof COURSES === 'undefined') return;
  slot.innerHTML = '';
  slot.appendChild(catalogueEl({}));
}
function trophySVG(px) {
  return '<svg viewBox="0 0 48 48" width="' + px + '" height="' + px + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M14 6 h20 v9 a10 10 0 0 1 -20 0 Z" fill="#fff"/><path d="M14 10 H7 a7 7 0 0 0 8 7 M34 10 h7 a7 7 0 0 1 -8 7" fill="none" stroke="#fff" stroke-width="3.5"/><rect x="21.5" y="24" width="5" height="7" fill="#fff"/><rect x="15" y="31" width="18" height="4.5" rx="2" fill="#fff"/><rect x="12" y="38" width="24" height="4" rx="2" fill="#fff"/></svg>';
}
function courseLocked(course) {
  if (store.get('pro', '')) return false;
  return !FREE_FIRST.includes(course.id);
}
function sessionLocked(course, idx) {
  if (store.get('pro', '')) return false;
  return !(FREE_FIRST.includes(course.id) && idx === 0);
}
function startCourseSession(course, idx) {
  const doStart = () => {
    const cs = course.sessions[idx];
    const steps = cs.steps.map((s, i) => ({ ...s, qIndex: i, pill: s.pill || ('Session ' + (idx + 1)) }));
    /* model-driven opener: a stuck skill in this session resurfaces first */
    const stuck = topStuckSkill();
    let openerSkill = null;
    if (stuck && steps.some(s => s.skill === stuck)) {
      const op = openerForSkill(stuck);
      if (op) { steps.unshift({ ...op, qIndex: -1 }); openerSkill = stuck; }
    }
    S = { title: course.title, skill: cs.title, src: course.title, banned: cs.banned || [],
      steps, qTotal: steps.length, qlabels: [],
      course: { id: course.id, idx, short: course.short, total: course.sessions.length }, openerSkill };
    run = { idx: 0, wrongs: 0, stucks: 0, start: Date.now(), perQ: {}, sprintScore: 0, sprintAtt: 0, done: false, caught: 0 };
    show('v-session');
    renderStep();
  };
  if (sessionLocked(course, idx)) { pendingAction = doStart; show('v-paywall'); return; }
  doStart();
}
function nextUp() {
  const stuck = topStuckSkill();
  if (stuck) {
    for (const c of COURSES) {
      const i = c.sessions.findIndex(s => s.steps.some(st => st.skill === stuck));
      if (i >= 0 && courseProg(c.id).done <= i) return { course: c, idx: i, stuck: true };
    }
  }
  for (const c of COURSES) {
    const p = courseProg(c.id);
    if (p.done < c.sessions.length) return { course: c, idx: p.done, stuck: false };
  }
  return null;
}
function renderChildHome() {
  $('child-bubble').textContent = recallLine();
  const nu = nextUp();
  const m = getModel();
  const hasHistory = m.sessions > 0 || Object.keys(m.skills).length > 0;
  if (nu) {
    const p = courseProg(nu.course.id);
    $('nextup-eyebrow').textContent = hasHistory ? 'Continue' : 'Next up';
    $('nextup-count').textContent = p.done + '/' + nu.course.sessions.length;
    $('nextup-thumb').innerHTML = coverThumb(nu.course.id);
    $('nextup-course').textContent = nu.course.title;
    $('nextup-title').innerHTML = 'Lesson ' + (nu.idx + 1) + ' &middot; ' + esc(nu.course.sessions[nu.idx].title);
    $('nextup-segs').innerHTML = segBar(p.done, nu.course.sessions.length, p.done >= nu.course.sessions.length ? 'done' : 'on');
    $('nextup-cta').textContent = hasHistory ? 'Continue' : 'Start';
    $('nextup').onclick = () => openCourse(nu.course.id, nu.idx);
  }
  $('btn-unlock').hidden = !!store.get('pro', '');
  const wrap = $('course-cards');
  wrap.innerHTML = '';
  wrap.appendChild(catalogueEl({}));
  renderFirst();
}
/* ---- path view ---- */
let pathCourse = null, pathSel = 0;
function openCourse(id, selIdx) {
  pathCourse = COURSES.find(c => c.id === id);
  const p = courseProg(id);
  pathSel = Math.min(selIdx != null ? selIdx : p.done, pathCourse.sessions.length - 1);
  renderPath();
  show('v-course');
  requestAnimationFrame(() => {
    const cur = document.querySelector('#path-nodes .srow.current, #path-nodes .srow.stuckn');
    if (cur) cur.scrollIntoView({ block: 'center' });
  });
}
function renderPath() {
  const c = pathCourse, p = courseProg(c.id);
  $('course-cover').innerHTML = coverSVG(c.id);
  $('course-eyebrow').textContent = courseTrack(c) === 'ai'
    ? 'AI Path \u00B7 Level ' + pathLevel(c) + ' of ' + AI_PATH.length
    : 'School \u00B7 ' + (COURSE_EYEBROW[c.tag] || c.tag);
  $('v-course').dataset.track = courseTrack(c);
  $('course-title').textContent = c.title;
  $('course-count').textContent = p.done + '/' + c.sessions.length + ' done';
  $('course-pbar').style.width = Math.round(100 * p.done / c.sessions.length) + '%';
  $('course-skills').innerHTML = c.skillsBuilt.map(s => '<span class="spill skillpill" data-user-content>' + esc(s) + '</span>').join('');
  $('lessons-note').textContent = courseLocked(c) ? 'Pro' : p.done ? p.done + '/' + c.sessions.length + ' done' : 'Session 1 free';
  setPip($('pip-course'), 'idle', 28);
  const wrap = $('path-nodes');
  wrap.innerHTML = '';
  const lockGlyph = '<svg viewBox="0 0 24 24" width="10" height="10" aria-hidden="true"><path d="M7 10 V8 a5 5 0 0 1 10 0 v2 M5 10 h14 v10 H5 Z" fill="none" stroke="#555B6E" stroke-width="2.4"/></svg>';
  c.sessions.forEach((s, i) => {
    const row = document.createElement('button');
    const state = p.sessState[i];
    let cls, glyph, badge = '';
    if (i < p.done) {
      cls = state === 'solo' ? 'done' : 'help'; glyph = '&#10003;';
      badge = '<span class="sbadge done">Done</span>';
    } else if (i === p.done) {
      const stuckHere = topStuckSkill() && s.steps.some(st => st.skill === topStuckSkill());
      cls = stuckHere ? 'stuckn' : 'current'; glyph = String(i + 1);
      badge = sessionLocked(c, i) ? '<span class="sbadge pro">Pro</span>'
        : '<span class="sbadge next">' + (stuckHere ? 'Again' : 'Next') + '</span>';
      if (i === 0 && p.done === 0 && !sessionLocked(c, i)) badge = '<span class="sbadge free">Free</span>';
    } else if (sessionLocked(c, i)) {
      cls = 'locked'; glyph = lockGlyph; badge = '<span class="sbadge pro">Pro</span>';
    } else { cls = 'upcoming'; glyph = String(i + 1); }
    row.className = 'srow ' + cls + (i === pathSel ? ' sel' : '');
    row.dataset.i = i;
    row.setAttribute('aria-label', 'Session ' + (i + 1));
    row.innerHTML = '<span class="snode">' + glyph + '</span><span class="stitle" data-user-content>' + esc(s.title) + '</span>' + badge;
    row.addEventListener('click', () => { pathSel = i; renderPath(); });
    wrap.appendChild(row);
  });
  const complete = p.done >= c.sessions.length;
  const trow = document.createElement('button');
  trow.className = 'srow trophy-row' + (complete ? ' gold' : '');
  trow.id = 'path-trophy';
  trow.setAttribute('aria-label', 'Course trophy');
  trow.innerHTML = '<span class="snode trophy">' + trophySVG(18) + '</span><span class="stitle">' + (complete ? 'View trophy' : 'Course trophy') + '</span>' + (complete ? '<span class="sbadge done">Done</span>' : '');
  trow.addEventListener('click', () => {
    if (complete) { const rep = store.get('history', []).find(e => e.kind === 'course' && e.courseId === c.id); if (rep) { renderComplete(c, rep); show('v-complete'); } }
    else status('Finish every session first.');
  });
  wrap.appendChild(trow);
  renderLaunch();
}
function renderLaunch() {
  const c = pathCourse, p = courseProg(c.id);
  const i = pathSel, s = c.sessions[i];
  $('launch-meta').textContent = 'Session ' + (i + 1) + ' · 10 min';
  $('launch-title').textContent = s.title;
  const btn = $('btn-launch');
  btn.disabled = false;
  if (i < p.done) { btn.textContent = 'Replay'; btn.onclick = () => startCourseSession(c, i); }
  else if (i === p.done) {
    if (sessionLocked(c, i)) { btn.textContent = 'Unlock'; btn.onclick = () => { pendingAction = () => startCourseSession(c, i); show('v-paywall'); }; }
    else { btn.textContent = 'Start'; btn.onclick = () => startCourseSession(c, i); }
  } else {
    btn.textContent = 'Finish #' + (i);
    btn.disabled = true;
    btn.onclick = null;
  }
}
/* ---- course report + complete ---- */
function buildCourseReport(c) {
  const p = courseProg(c.id);
  const skills = [...new Set(c.sessions.flatMap(s => s.steps.map(st => st.skill)))].filter(Boolean);
  const mastered = skills.filter(id => skillStatus(id) === 'mastered').map(id => SKILL_NAMES[id]);
  const practising = skills.filter(id => skillStatus(id) === 'practising').map(id => SKILL_NAMES[id]);
  const stuckNames = skills.filter(id => skillStatus(id) === 'stuck').map(id => SKILL_NAMES[id]);
  const nu = nextUp();
  return {
    t: Date.now(), kind: 'course', courseId: c.id, title: c.title,
    sessions: c.sessions.length, stat: p.stat || 0, statLabel: c.statLabel, sprint: p.sprint || 0,
    mastered, practising, stuck: stuckNames,
    next: nu ? nu.course.title + ' — ' + nu.course.sessions[nu.idx].title : 'All courses done',
    praise: c.praise
  };
}
function renderComplete(c, rep) {
  lastCourseReport = rep;
  setPip($('pip-complete'), 'celebrating', 72);
  $('comp-trophy').innerHTML = trophySVG(40);
  $('comp-course').textContent = c.title;
  $('comp-sessions').textContent = c.sessions.length;
  $('comp-stat').textContent = rep ? rep.stat : 0;
  $('comp-stat-label').textContent = c.statLabel;
  $('comp-bubble').textContent = c.bubbleDone;
  $('comp-skills').innerHTML = c.skillsBuilt.map(s => '<span class="spill">&#10003; ' + esc(s) + '</span>').join('');
  $('btn-comp-next').onclick = () => { renderChildHome(); show('v-child'); };
  $('btn-comp-report').onclick = () => { if (lastCourseReport) { renderReport(lastCourseReport); show('v-report'); } };
}
function renderReport(rep) {
  lastCourseReport = rep;
  const c = COURSES.find(x => x.id === rep.courseId);
  $('rep-motif').innerHTML = c ? motifSVG(c.id, 42) : '';
  $('rep-title').textContent = rep.title;
  $('rep-sub').textContent = rep.sessions + ' sessions · Course report';
  $('rep-sessions').textContent = rep.sessions + '/' + rep.sessions;
  $('rep-stat').textContent = rep.stat;
  $('rep-stat-label').textContent = rep.statLabel;
  $('rep-sprint').textContent = rep.sprint || getModel().sprintBest || 0;
  $('rep-mastered').innerHTML =
    (rep.mastered || []).map(s => '<span class="spill">&#10003; ' + esc(s) + '</span>').join('') +
    (rep.practising || []).map(s => '<span class="spill grow">' + esc(s) + '</span>').join('') ||
    '<span class="spill grow">None yet</span>';
  if (!(rep.mastered || []).length && !(rep.practising || []).length) $('rep-mastered').innerHTML = '<span class="spill grow">None yet</span>';
  $('rep-stuck').innerHTML = (rep.stuck && rep.stuck.length)
    ? rep.stuck.map(s => '<span class="spill stuckp">' + esc(s) + '</span>').join('')
    : '<span class="spill">&#10003; None this course</span>';
  $('rep-next').textContent = rep.next;
  const scEl = $('rep-showcase');
  if (scEl && c) {
    const aiList = aiCourses();
    const pathDone = aiList.every(x => courseProg(x.id).done >= x.sessions.length);
    scEl.hidden = !(pathDone && courseTrack(c) === 'ai');
    if (!scEl.hidden) {
      $('show-covers').innerHTML = aiList.map(x => '<span class="show-cover">' + coverThumb(x.id) + '</span>').join('');
      $('show-line').textContent = 'All ' + aiList.length + ' AI levels finished \u2014 including a directed story, a three-panel comic, a checked quiz and an AI team project.';
    }
  }
  $('rep-praise').textContent = '\u201C' + rep.praise + '\u201D';
  const nxt = COURSES[COURSES.indexOf(c) + 1];
  $('btn-rep-next').textContent = nxt ? 'Next: ' + nxt.short : 'Back to courses';
  $('btn-rep-next').onclick = () => {
    if (nxt) openCourse(nxt.id);
    else { renderPCourses(); show('v-pcourses'); }
  };
}
function renderPCourses() {
  const total = COURSES.reduce((a, c) => a + c.sessions.length, 0);
  const doneTotal = COURSES.reduce((a, c) => a + courseProg(c.id).done, 0);
  const masteredTotal = Object.keys(getModel().skills).filter(id => skillStatus(id) === 'mastered').length;
  $('pcourses-total').textContent = doneTotal + '/' + total + ' sessions' + (masteredTotal ? ' \u00B7 ' + masteredTotal + ' mastered' : '');
  const pro = !!store.get('pro', '');
  const ub = $('btn-unlock-all');
  ub.textContent = pro ? 'Latest report' : 'Unlock all';
  ub.onclick = () => {
    if (!pro) { pendingAction = () => { renderPCourses(); show('v-pcourses'); }; show('v-paywall'); return; }
    const rep = store.get('history', []).find(e => e.kind === 'course');
    if (rep) { renderReport(rep); show('v-report'); }
    else status('No course finished yet.');
  };
  const list = $('pcourse-list');
  list.innerHTML = '';
  const mkGroup = (label, cls, courses) => {
    const g = document.createElement('div');
    g.className = 'pcourse-group ' + cls;
    const done = courses.reduce((a, c) => a + courseProg(c.id).done, 0);
    const tot = courses.reduce((a, c) => a + c.sessions.length, 0);
    g.innerHTML = '<div class="path-strip"><span class="sticker ' + (cls === 'ai' ? 'sticker-volt' : 'sticker-school') + '">' + label + '</span><span class="ps-count">' + done + '/' + tot + '</span></div>';
    for (const c of courses) g.appendChild(courseCard(c, { parent: true }));
    return g;
  };
  list.appendChild(mkGroup('AI Path', 'ai', aiCourses()));
  list.appendChild(mkGroup('School', 'school', schoolCourses()));
}
function renderPaywallGrid() {
  $('pw-grid').innerHTML = COURSES.map(c =>
    '<div class="pw-cell">' + coverThumb(c.id) + '</div>').join('');
  const pn = $('pw-path-nodes');
  if (pn) pn.innerHTML = pathNodesHTML();
}
/* ================= wiring ================= */
setPip($('pip-hero'), 'idle', 64);
setPip($('pip-child'), 'idle', 56);
renderFirst();
$('btn-first-parent').addEventListener('click', () => { renderParentDash(); show('v-parent'); });
$('dash-courses-all').addEventListener('click', () => show('v-pcourses'));
$('dash-history-go').addEventListener('click', () => { renderTonight(); show('v-tonight'); });
$('dash-skills-go').addEventListener('click', () => {
  const s = store.get('history', []).find(e => e.kind === 'session');
  if (s) { renderSummary(s); show('v-summary'); }
  else { renderSampleSummary(); show('v-summary'); }
});
$('btn-sit').addEventListener('click', () => show('v-child'));
$('btn-brief-go').addEventListener('click', () => { renderLatest(); show('v-parent'); });
$('btn-history-go').addEventListener('click', () => { renderTonight(); show('v-tonight'); });
$('btn-to-parent').addEventListener('click', () => { renderLatest(); show('v-parent'); });
$('btn-to-child').addEventListener('click', () => show('v-child'));
$('btn-brief-child').addEventListener('click', () => show('v-child'));
$('btn-tonight-child').addEventListener('click', () => show('v-child'));
$('btn-hand').addEventListener('click', () => show('v-child'));
for (const b of document.querySelectorAll('.subnav button')) {
  b.addEventListener('click', () => {
    if (b.dataset.nav === 'brief') { renderLatest(); show('v-parent'); }
    else if (b.dataset.nav === 'courses') { show('v-pcourses'); }
    else if (b.dataset.nav === 'history') { renderTonight(); show('v-tonight'); }
    else {
      const s = store.get('history', []).find(e => e.kind === 'session');
      if (s) { renderSummary(s); show('v-summary'); }
      else status('No session yet tonight.');
    }
  });
}
/* child starts */
$('btn-photo').addEventListener('click', () => { photoTarget = 'child'; $('file-cam').click(); });
$('btn-pick').addEventListener('click', () => { photoTarget = 'child'; $('file-pick').click(); });
$('tile-fractions').addEventListener('click', () => startSession(SAMPLES.practice, 'Practice'));
$('tile-words').addEventListener('click', () => startSession(SAMPLES.words, 'Practice'));
$('tile-sample').addEventListener('click', () => startSession(SAMPLES.fractions, 'Sample'));
$('tile-sprint').addEventListener('click', () => gateSession(() => startSprint(true)));
/* parent starts */
$('btn-p-photo').addEventListener('click', () => { photoTarget = 'parent'; $('file-cam').click(); });
$('btn-p-pick').addEventListener('click', () => { photoTarget = 'parent'; $('file-pick').click(); });
$('btn-p-type').addEventListener('click', () => show('v-type'));
$('type-back').addEventListener('click', () => show('v-parent'));
$('btn-explain').addEventListener('click', () => requestExplain($('hw-text').value, 'Typed by you'));
$('sample-fractions').addEventListener('click', () => requestExplain(SAMPLES.fractions, 'Sample'));
$('sample-volcano').addEventListener('click', () => requestExplain(SAMPLES.volcano, 'Sample'));
$('btn-new').addEventListener('click', () => { renderLatest(); show('v-parent'); });
$('btn-share').addEventListener('click', () => {
  if (!lastResult) return;
  const r = lastResult;
  shareText(r.title + '\nWhat they\u2019re learning: ' + r.learning + '\nSay this: ' + r.say + '\nAsk this: ' + r.ask.join(' '));
});
/* paywall */
$('btn-trial').addEventListener('click', () => {
  store.set('pro', 'trial');
  status('Free week started.');
  if (pendingAction) { const f = pendingAction; pendingAction = null; f(); }
  else if (pendingBrief) { const p = pendingBrief; pendingBrief = null; doExplain(p.text, p.srcLabel); }
  else show('v-first');
});
const closePw = () => { pendingAction = null; pendingBrief = null; show('v-first'); };
$('btn-notnow').addEventListener('click', closePw);
$('btn-pw-close').addEventListener('click', closePw);
$('file-cam').addEventListener('change', e => { onPhoto(e.target.files[0]); e.target.value = ''; });
$('file-pick').addEventListener('change', e => { onPhoto(e.target.files[0]); e.target.value = ''; });

if (typeof COURSES !== 'undefined') renderPaywallGrid();
show('v-first');
