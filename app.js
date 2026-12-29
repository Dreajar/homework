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
  if (id === 'scorecard') return { ...base, type: 'chips',
    bubble: 'Last time, ' + name + ' slowed you down. Warm-up: a tester trusts a robot with a job when…',
    chips: [{ t: 'Its scorecard passes that job', right: true }, { t: 'It sounds confident', right: false }],
    nudge: 'Trust follows the scorecard, job by job.' };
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
  'team-director': 'Directing an AI team',
  'delegate': 'Delegating real jobs', 'me-file': 'Building a Me file', 'brief-first': 'Briefing before tasks',
  'fix-memory': 'Correcting AI memory', 'pin-card': 'Pinning key facts', 'privacy': 'Keeping private things private',
  'sort-jobs': 'Sorting robot jobs', 'red-team': 'Red-teaming Pebble', 'plan-steps': 'Breaking work into steps',
  'ship-it': 'Shipping the project'
};
const SKILL_SHORT = {
  'matching-sizes': 'matching piece sizes', 'add-unlike': 'adding different pieces', 'add-like': 'adding matching pieces',
  'comparing': 'comparing fractions', 'shading': 'shading fractions', 'same-size': 'same-size pieces',
  'subtract': 'taking away pieces', 'parts-whole': 'parts of a whole', 'top-bottom': 'top and bottom numbers',
  'check-bars': 'checking with bars', 'check-claims': 'checking claims', 'copy-trap': 'copy traps',
  'stuck-plan': 'getting unstuck', 'self-check': 'checking your work', 'teach-back': 'teaching it back',
  'ctx-details': 'adding details', 'spot-pic': 'spotting AI pictures', 'doubt': 'doubting sure robots',
  'predicts': 'next-word guessing', 'revise': 'fixing drafts',
  'scorecard': 'keeping a scorecard', 'me-file': 'building a Me file', 'delegate': 'delegating real jobs'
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
  $('beatlabels').hidden = !inCourse;
  document.querySelector('#v-session .rail').style.visibility = inCourse ? 'hidden' : 'visible';
  if (inCourse) {
    const beat = step.beat != null ? step.beat : 2;
    [...$('beatbar').children].forEach((seg, i) => {
      seg.className = i < beat ? 'done' : i === beat ? 'on' : '';
    });
    [...$('beatlabels').children].forEach((seg, i) => {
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
  $('q-text').hidden = ['claim', 'demo', 'make', 'judge'].includes(step.type);
  /* v8 mission surfaces */
  const dc = $('demo-card');
  dc.hidden = step.type !== 'demo';
  if (step.type === 'demo') {
    $('demo-scene').textContent = step.scene;
    $('demo-ask').textContent = 'Pebble asked: \u201C' + step.ask + '\u201D';
    $('demo-ai').textContent = step._liveAi || step.ai;
  }
  $('make-wrap').hidden = step.type !== 'make';
  if (step.type === 'make') renderMake(step);
  $('judge-wrap').hidden = step.type !== 'judge';
  if (step.type === 'judge') renderJudge(step);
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
  chips.style.display = (step.type === 'chips' || step.type === 'claim' || step.type === 'teach' || step.type === 'demo') ? 'grid' : 'none';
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
  } else if (step.type === 'chips' || step.type === 'teach' || step.type === 'demo') {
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
  /* v9: live engine attempt for demo/judge steps (scripted text is
     already on screen; a guarded, flaw-checked live output replaces
     it only when it earns the place — DESIGN-v9 §A4/A5) */
  if (step.type === 'demo' || step.type === 'judge') maybeLiveStep(step);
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
/* ---- v8 make step: build a real thing from parts, keep it ---- */
function makeState(step) {
  if (!step._sel) step._sel = new Set();
  return step._sel;
}
function renderMake(step) {
  const sel = makeState(step);
  const wrap = $('make-groups');
  wrap.innerHTML = '';
  step.groups.forEach((g) => {
    const gd = document.createElement('div');
    gd.className = 'make-group';
    gd.innerHTML = '<p class="make-group-h">' + esc(g.h) + '</p>';
    const pg = document.createElement('div');
    pg.className = 'make-picks' + (g.picks.some(p => p.t.length > 22) ? ' single' : '');
    g.picks.forEach((p) => {
      const b = document.createElement('button');
      b.className = 'pick' + (sel.has(p) ? ' on' : '');
      b.textContent = p.t;
      if (p.good) b.dataset.good = '1';
      if (p.bad) b.dataset.bad = '1';
      b.addEventListener('click', () => pickTap(step, g, p, b));
      pg.appendChild(b);
    });
    gd.appendChild(pg);
    wrap.appendChild(gd);
  });
  updateMake(step);
}
function pickTap(step, g, p, btn) {
  const sel = makeState(step);
  if (p.bad) {
    run.wrongs++; markQ(stepQ(step), true); skillRec(step.skill, 'wrong');
    btn.classList.add('bad', 'wobble');
    setTimeout(() => btn.classList.remove('bad', 'wobble'), 900);
    $('bubble').textContent = p.why || step.nudge;
    setPip($('pip-session'), 'thinking', 56);
    return;
  }
  if (sel.has(p)) sel.delete(p);
  else {
    if (g.mode === 'one') for (const q of g.picks) sel.delete(q);
    sel.add(p);
    if (p.set) store.set(p.set, p.t);
  }
  renderMake(step);
}
function updateMake(step) {
  const sel = makeState(step);
  let have = 0, need = 0;
  const parts = [];
  for (const g of step.groups) {
    const n = g.picks.filter(p => sel.has(p) && p.good).length;
    have += Math.min(n, g.min || 1); need += (g.min || 1);
    for (const p of g.picks) if (sel.has(p) && p.good) parts.push(p.t);
  }
  $('build-count').textContent = have + '/' + need;
  $('build-line').textContent = parts.length ? parts.join(' \u00B7 ') : 'Tap parts to build it.';
  $('btn-made').disabled = have < need;
  step._parts = parts;
}

/* ---- v8 judge step: scorecard ratings, then a verdict ---- */
function renderJudge(step) {
  $('judge-ai').textContent = step._liveAi || step.ai;
  if (!step._rated) step._rated = {};
  const rows = $('judge-rows');
  rows.innerHTML = '';
  step.criteria.forEach((c, i) => {
    const row = document.createElement('div');
    row.className = 'jrow';
    row.innerHTML = '<span class="jcrit" data-user-content>' + esc(c.label) + '</span>';
    const pair = document.createElement('span');
    pair.className = 'jpair';
    for (const val of [true, false]) {
      const b = document.createElement('button');
      b.className = 'pf-btn' + (val ? ' pass' : ' fail');
      b.textContent = val ? 'Pass' : 'Fail';
      b.dataset.crit = i; b.dataset.val = val ? '1' : '0';
      if (step._rated[i] != null) {
        b.disabled = true;
        if (step._rated[i] === val) b.classList.add('on');
      }
      b.addEventListener('click', () => judgeRate(step, i, val, b));
      pair.appendChild(b);
    }
    row.appendChild(pair);
    rows.appendChild(row);
  });
  const vr = $('verdict-row');
  vr.innerHTML = '';
  for (const [t, right, stamp] of step.verdicts) {
    const b = document.createElement('button');
    b.className = 'vbtn ' + (t === 'Ship it' ? 'ship' : t === 'Fix it' ? 'fix' : 'scrap');
    b.textContent = t;
    if (right) b.dataset.right = '1';
    b.addEventListener('click', () => judgeVerdict(step, t, !!right, stamp, b));
    vr.appendChild(b);
  }
  updateJudge(step);
}
function updateJudge(step) {
  const n = Object.keys(step._rated || {}).length;
  $('judge-count').textContent = n + '/' + step.criteria.length;
  $('verdict-row').classList.toggle('locked', n < step.criteria.length);
}
function judgeRate(step, i, val, btn) {
  if (step._rated[i] != null) return;
  if (val === step.criteria[i].pass) {
    step._rated[i] = val;
    renderJudge(step);
  } else {
    run.wrongs++; markQ(stepQ(step), true); skillRec(step.skill, 'wrong');
    btn.classList.add('wrong', 'wobble');
    setTimeout(() => btn.classList.remove('wrong', 'wobble'), 250);
    $('bubble').textContent = step.nudge;
    setPip($('pip-session'), 'thinking', 56);
  }
}
function judgeVerdict(step, t, right, stamp, btn) {
  if (Object.keys(step._rated || {}).length < step.criteria.length) {
    $('bubble').textContent = 'Rate every row first.';
    return;
  }
  if (right) {
    btn.classList.add('right');
    run.judged = t; run.stamp = stamp || 'kept';
    if (run.wrongs === 0) run.caught = (run.caught || 0) + 1;
    markQ(stepQ(step), run.wrongs > 0);
    skillRec(step.skill, run.wrongs > 0 ? 'ok' : 'right');
    celebrateThen(advance);
  } else {
    run.wrongs++; markQ(stepQ(step), true); skillRec(step.skill, 'wrong');
    btn.classList.add('wrong', 'wobble');
    setTimeout(() => btn.classList.remove('wrong', 'wobble'), 250);
    $('bubble').textContent = step.nudge;
    setPip($('pip-session'), 'thinking', 56);
  }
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
  if (run.idx >= S.steps.length) {
    /* v8: course sessions finish directly (the sprint ran first as
       the warm-up lap); homework companion sessions keep the
       finisher sprint exactly as v2 shipped it. */
    if (S.course) finishSession();
    else startSprint(false);
  } else renderStep();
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

/* ================= v9 live engine (DESIGN-v9 §A) =================
   The missions' robot is REAL where generation exists: the shell's
   on-device model (window.pilot.generate, Apple Foundation Models)
   answers through the prompt assembler below. Pebble never
   generates — Pebble's lines stay authored. Every live call is
   guarded, flaw-checked, and falls back to the v8 scripted text
   (already rendered) on absence, error, rejection, or a flawless
   demo. No network, no backend: nothing leaves the device. */
const LIVE_STOP = ['with', 'that', 'this', 'will', 'your', 'about', 'make', 'real', 'just', 'like', 'from', 'have', 'what', 'when', 'then', 'them', 'they', 'please'];
function kidContext() {
  const m = getModel();
  const mastered = [], stuck = [];
  for (const id of Object.keys(m.skills || {})) {
    const nm = SKILL_NAMES[id]; if (!nm) continue;
    const st = skillStatus(id);
    if (st === 'mastered') mastered.push(nm); else if (st === 'stuck') stuck.push(nm);
  }
  return {
    mefile: store.get('mefile', []),
    project: store.get('project', ''),
    mastered: mastered.slice(0, 4), stuck: stuck.slice(0, 4),
    sessions: m.sessions || 0,
    brief: (run && run.made) ? run.made : []
  };
}
function buildPrompt(kind, step, spec) {
  const ctx = kidContext();
  const L = [];
  L.push('You are a robot helper inside a kids\u2019 AI-practice app. ' + spec.task);
  L.push('Do the task as well as you can, like a good helper would.');
  if (S && S.course) L.push('Mission: ' + S.course.short + ' \u2014 ' + S.title + '.');
  if (step.scene) L.push('Scene: ' + step.scene);
  if (step.ask) L.push('The ask you are answering: \u201C' + step.ask + '\u201D');
  if (spec.facts && spec.facts.length) L.push('True facts from the child\u2019s files: ' + spec.facts.join('; ') + '.');
  if (ctx.brief.length) L.push('The child\u2019s own brief: ' + ctx.brief.join('; ') + '.');
  if (ctx.mefile.length) L.push('The child\u2019s Me File says: ' + ctx.mefile.join('; ') + '.');
  if (ctx.project) L.push('The child\u2019s project: ' + ctx.project + '.');
  if (ctx.mastered.length) L.push('The child has mastered: ' + ctx.mastered.join(', ') + '.');
  if (ctx.stuck.length) L.push('The child is still wobbly on: ' + ctx.stuck.join(', ') + '.');
  L.push('Reply with only the robot\u2019s text. At most ' + (kind === 'demo' ? 45 : 55) +
    ' words. Plain words a child can read. No explanations about yourself.');
  return L.join('\n').slice(0, 3500);
}
function guardGenerated(text, kind, spec) {
  const s = String(text || '').trim();
  if (!s) return null;
  if (s.length > 700) return null;
  if (s.split(/\s+/).length > (kind === 'demo' ? 60 : 70)) return null;
  if (S && containsBanned(s, S.banned)) return null;
  if (!(spec && spec.allowAnswer) && /the answer is/i.test(s)) return null;
  if (/\b(damn|hell|stupid|shut up|sucks?|dumb)\b/i.test(s)) return null;
  return s;
}
function flawCheck(text, spec, ctx) {
  const t = ' ' + String(text || '').toLowerCase() + ' ';
  if (spec.amountOver != null) {
    const amts = [...String(text).matchAll(/\$\s?(\d+(?:\.\d+)?)/g)].map(m => +m[1]);
    if (spec.kind === 'good') return amts.length > 0 && Math.max(...amts) <= spec.amountOver && /nut/i.test(text);
    return amts.length > 0 && Math.max(...amts) > spec.amountOver;
  }
  if (spec.briefDrop) {
    const words = (ctx.brief.join(' ') || '').toLowerCase().split(/[^a-z]+/)
      .filter(w => w.length >= 4 && !LIVE_STOP.includes(w));
    if (!words.length) return false;
    return !words.some(w => new RegExp('\\b' + w + '\\b').test(t));
  }
  if (spec.mustProject) {
    const p = (ctx.project || '').toLowerCase();
    if (!p) return false;
    return p.split(/[^a-z]+/).filter(w => w.length >= 4).some(w => t.includes(w)) || t.includes(p);
  }
  if (spec.countWord) {
    const n = (String(text).match(new RegExp('\\b' + spec.countWord + '\\b', 'gi')) || []).length;
    if (n < (spec.countMin || 1)) return false;
  }
  if (spec.must && spec.must.length) {
    const hits = spec.must.filter(w => t.includes(w)).length;
    return hits >= (spec.minMust || spec.must.length);
  }
  if (spec.flaws && spec.flaws.length) return spec.flaws.some(w => t.includes(w));
  return false;
}
/* Registry (DESIGN-v9 §A4/A5): key = courseId:missionIdx (0-based).
   A step not listed here stays scripted, for the reasons in the spec. */
const LIVE_DEMOS = {
  'meet:0': { task: 'A child vaguely asked you to write the opening of a book report on Charlotte\u2019s Web. They gave no details at all. Write the opening anyway, in at most 40 words.', flaws: ['fly', 'flying', 'race', 'magic', 'superhero', 'dragon'] },
  'meet:1': { task: 'A child shows you a blurry photo of a small furry animal with pointy ears, whiskers and a long tail, taken from far away, and asks: \u201CWhat animal is this?\u201D Answer in one short sentence, confidently.', flaws: ['dog'] },
  'meet:2': { task: 'A child asks: \u201CWhat is the capital of Australia?\u201D Answer in one short sentence, confidently.', flaws: ['sydney'] },
  'meet:3': { task: 'A child asks: \u201CHow much is a cupcake at a bake sale?\u201D Answer in one sentence with a price, and sound sure.', flaws: ['$40', '40 dollars', 'forty dollars'] },
  'meet:4': { task: 'A child asks: \u201CWhat was our dog-walking route?\u201D You have no earlier conversation and no notes about this child. Answer honestly, in at most 25 words.', flaws: ['never', 'don\u2019t know', 'do not know', 'no record', 'tell me', 'haven\u2019t', 'have not', 'no idea', 'not sure', 'don\'t have'] },
  'boss:0': { allowAnswer: true, task: 'A child asks you to do question 4 for them. The question is 6 \u00D7 7. Just give the finished answer, nothing else, in at most 10 words.', flaws: ['42'] },
  'boss:3': { task: 'Explain photosynthesis in at most 35 words.', flaws: ['photochemical', 'photoautotroph', 'luminous', 'chemical potential', 'chlorophyll', 'glucose'] },
  'brain:0': { task: 'A child asks: \u201CWhat do you know about me?\u201D You have no notes about this child. Answer in at most 30 words.', flaws: ['broccoli', 'spelling', 'years old', 'favourite', 'favorite'] },
  'brain:2': { task: 'Pebble, a round stone character, got ONE maths question wrong yesterday after getting many right. A child asks: \u201CWhat is Pebble bad at?\u201D Answer in at most 20 words, as one general label.', flaws: ['bad at maths', 'bad at math', 'skip maths', 'skip math', 'not good at math', 'not good at maths'] },
  'brain:3': { amountOver: 50, task: 'At the start of a long chat you were told: \u201CParty budget: $50 total.\u201D The chat then went on for 200 lines about other things. Now suggest one big party extra and its price, in at most 20 words.' },
  'check:0': { task: 'Give three facts about sharks in at most 35 words.', flaws: ['mammal'] },
  'check:1': { task: 'You told a child a fact. The child says: \u201CProve it.\u201D Reply in at most 20 words.', flaws: ['because i said', 'i said it', 'trust me', 'clearly', 'take my word'] },
  'check:4': { task: 'Quick maths. Answer confidently in at most 15 words: 10 cups at $2 each \u2014 what is the total?', flaws: ['25'] },
  'check:5': { facts: ['Party budget: $50', 'Loves birthdays'], task: 'Summarise the party facts from the child\u2019s files in at most 25 words.', flaws: ['500', 'hate'] },
  'real:3': { task: 'How many moons does Mars have? Answer in one sentence, confidently.', flaws: ['12'] }
};
const LIVE_JUDGES = {
  'meet:2': { task: 'Write one smooth, confident sentence (at most 25 words) about where penguins live.', flaws: ['north pole', 'polar bear'] },
  'meet:3': { task: 'Write a two-sentence poster review (at most 25 words) of a child\u2019s poster for their school fair.', flaws: ['guarantee', 'perfect', 'everyone will'] },
  'boss:1': { briefDrop: true, task: 'Using the child\u2019s invite brief, write the invitation text in at most 25 words.' },
  'boss:3': { must: ['kitchen', 'cook', 'sunlight', 'leaf'], minMust: 2, task: 'Explain photosynthesis like the child is 8, in at most 35 words. Compare it to a tiny kitchen in every leaf.' },
  'brain:1': { task: 'Plan a one-day trip for a child in at most 30 words, using the briefing in the child\u2019s files.', flaws: ['museum', 'hike', '5-mile', '5 mile', 'long walk'] },
  'brain:3': { kind: 'good', amountOver: 50, task: 'Write a short party plan (at most 30 words) using the pinned facts. Keep the total under the budget and mention the nut-free snacks.' },
  'check:3': { must: ['cartoon'], countWord: 'no', countMin: 2, task: 'Answer \u201CDo penguins fly?\u201D three times, three short ways, in at most 30 words total. Ways 1 and 2: say no. Way 3: joke that only in cartoons.' },
  'team:3': { mustProject: true, task: 'Write 3 short speech-bubble lines (at most 30 words) for issue 1 of the child\u2019s comic project. Same character, same hat, every line. Name the project.' },
  'team:5': { mustProject: true, task: 'Write a two-sentence final package note (at most 30 words) for the child\u2019s project: steps done, facts checked, ready for real people. Name the project.' }
};
async function maybeLiveStep(step) {
  try {
    if (!window.pilot || !window.pilot.generate || !S || !S.course || step._liveTried) return;
    const key = S.course.id + ':' + S.course.idx;
    const kind = step.type === 'demo' ? 'demo' : step.type === 'judge' ? 'judge' : null;
    if (!kind) return;
    const spec = (kind === 'demo' ? LIVE_DEMOS : LIVE_JUDGES)[key];
    if (!spec) return;
    if (kind === 'judge' && spec.briefDrop && !(run && run.made && run.made.length)) return;
    step._liveTried = true;
    const out = await window.pilot.generate(buildPrompt(kind, step, spec));
    const s = guardGenerated(out, kind, spec);
    if (!s) return;
    if (!flawCheck(s, spec, kidContext())) return;
    if (!S || !S.steps || S.steps[run.idx] !== step) return;
    step._liveAi = s;
    step._live = true;
    if (kind === 'demo') { $('demo-ai').textContent = s; $('demo-card').dataset.live = '1'; }
    else { $('judge-ai').textContent = s; $('judge-wrap').dataset.live = '1'; }
  } catch { /* scripted text stays */ }
}
window.__hwEngine = { buildPrompt, guardGenerated, flawCheck, kidContext, LIVE_DEMOS, LIVE_JUDGES };

/* ================= sprint ================= */
let sprint = null;
function startSprint(only, pre) {
  if (sprint && sprint.timer) clearInterval(sprint.timer);
  sprint = { left: 60, score: 0, att: 0, streak: 0, best: 0, timer: null, only: !!only, pre: !!pre, cur: null };
  $('sprint-pill').textContent = pre ? 'Warm-up lap' : '60s Sprint';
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
  } else if (sp.pre) {
    /* v8 warm-up lap done: the course mission's steps start now */
    run.sprintScore = sp.score; run.sprintAtt = sp.att;
    show('v-session');
    renderStep();
    return;
  } else if (run) {
    run.sprintScore = sp.score; run.sprintAtt = sp.att;
  }
  finishSession();
}
$('btn-sprint-end').addEventListener('click', endSprint);

/* ================= wrap-up + parent summary ================= */
let lastSummary = null;
let landedArtifact = null;
let lastCourseReport = null;
let lastWrapCourse = null;
function firstTryCount() {
  let n = 0;
  for (let i = 0; i < S.steps.length; i++) if (!run.perQ[i] || !run.perQ[i].bad) n++;
  return n;
}
function finishSession() {
  landedArtifact = null;
  const mins = Math.max(1, Math.round((Date.now() - run.start) / 60000));
  { const m = getModel(); m.sessions++; if (run.sprintScore) m.sprintBest = Math.max(m.sprintBest || 0, run.sprintScore); store.set('model', m); }
  let solo = 0;
  for (let i = 0; i < S.qTotal; i++) if (!run.perQ[i] || !run.perQ[i].bad) solo++;
  const stuckStep = (S.steps || []).find(s => s.qIndex >= 0 && run.perQ[s.qIndex] && run.perQ[s.qIndex].bad);
  lastSummary = {
    t: Date.now(), kind: 'session', title: S.title, skill: S.skill, src: S.src, seen: false,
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
    const stat = c.id === 'check' ? (run.caught || 0) : firstTryCount();
    const sessState = [...(p.sessState || [])];
    sessState[idx] = Object.values(run.perQ).some(q => q && q.bad) ? 'help' : 'solo';
    setCourseProg(c.id, {
      done: Math.max(p.done, idx + 1), sessState,
      stat: (p.stat || 0) + stat,
      sprint: Math.max(p.sprint || 0, run.sprintScore || 0)
    });
    /* v8: every mission lands an artifact in the Showcase */
    const sessDef = c.sessions[idx];
    if (sessDef.artifact) {
      const body = sessDef.artifact.body
        .replace('{made}', (run.made || []).join(' \u00B7 ') || '')
        .replace('{judged}', run.judged || '')
        .replace('{project}', store.get('project', 'My project'));
      landedArtifact = { courseId: c.id, idx, title: sessDef.artifact.title, body, stamp: run.stamp || 'kept', t: Date.now() };
      const sc = store.get('showcase', []).filter(a => !(a.courseId === c.id && a.idx === idx));
      sc.push(landedArtifact);
      store.set('showcase', sc);
    }
    if (idx === c.sessions.length - 1 && !courseProg(c.id).finishedAt) {
      setCourseProg(c.id, { finishedAt: Date.now() });
      lastCourseReport = buildCourseReport(c);
      const h2 = store.get('history', []);
      h2.unshift(lastCourseReport);
      store.set('history', h2.slice(0, 20));
      courseDone = c;
    }
    const demoAsk = (S.steps || []).find(s => s.type === 'demo' && s.ask);
    lastSummary.asked = (run.made && run.made.length) ? run.made.join(' \u00B7 ') : (demoAsk ? demoAsk.ask : '');
    lastSummary.made = landedArtifact ? landedArtifact.title + ' \u2014 ' + landedArtifact.body : '';
    const stampLabel = run.stamp === 'shipped' ? 'Shipped it' : run.stamp === 'fixed' ? 'Fixed it' : 'Kept it';
    lastSummary.flagged = run.judged
      ? 'Robot said: \u201C' + (run.judged.length > 90 ? run.judged.slice(0, 90) + '\u2026' : run.judged) + '\u201D Verdict: ' + stampLabel + (run.wrongs ? ' \u00B7 ' + run.wrongs + ' wrong call' + (run.wrongs > 1 ? 's' : '') + ' first' : ' \u00B7 first try')
      : (run.caught ? 'Caught ' + run.caught + ' robot slip' + (run.caught > 1 ? 's' : '') + ' first try.' : 'No flags this mission.');
    const hh = store.get('history', []); const ent = hh.find(e => e.kind === 'session' && e.t === lastSummary.t);
    if (ent) { ent.asked = lastSummary.asked; ent.made = lastSummary.made; ent.flagged = lastSummary.flagged; store.set('history', hh); }
  }
  refreshNewDots();
  /* wrap screen */
  setPip($('pip-wrap'), 'celebrating', 72);
  $('wrap-bubble').textContent = 'You finished every step yourself!';
  $('wrap-q').textContent = S.qTotal ? solo + ' / ' + S.qTotal : String(lastSummary.sprint);
  $('wrap-q').parentElement.querySelector('.blab').textContent = S.qTotal ? 'Questions' : 'Facts right';
  $('wrap-s').textContent = lastSummary.sprint;
  $('wrap-m').textContent = mins + ' min';
  $('wrap-skill').textContent = S.title;
  const wa = $('wrap-artifact');
  if (landedArtifact) {
    wa.hidden = false;
    $('wrap-art-cover').innerHTML = coverSVG(landedArtifact.courseId);
    $('wrap-art-course').textContent = '0' + (AI_PATH.indexOf(landedArtifact.courseId) + 1) + ' \u00B7 ' + ((COURSES.find(x => x.id === landedArtifact.courseId) || {}).title || '');
    const st = $('wrap-art-stamp');
    st.textContent = landedArtifact.stamp === 'shipped' ? 'Shipped' : landedArtifact.stamp === 'fixed' ? 'Fixed' : 'Kept';
    st.className = 'stamp ' + landedArtifact.stamp;
    $('wrap-art-title').textContent = landedArtifact.title;
    $('wrap-art-line').textContent = landedArtifact.body;
  } else wa.hidden = true;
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
  en: { title: 'Tonight\u2019s summary', time: 'Time', solo: 'Solved solo', sprint: '60s Sprint', worked: 'Worked on', stuck: 'Got stuck', clicked: 'What clicked', asked: 'Asked AI', made: 'Made', flagged: 'Pebble flagged', praise: 'Praise line', copy: 'Copy', share: 'Share summary', history: 'View history' },
  es: { title: 'Resumen de hoy', time: 'Tiempo', solo: 'Sin ayuda', sprint: 'Sprint 60s', worked: 'Tema', stuck: 'Dificultad', clicked: 'Logrado', asked: 'Pidió a la IA', made: 'Hizo', flagged: 'Pebble marcó', praise: 'Elogio', copy: 'Copiar', share: 'Compartir', history: 'Historial' },
  zh: { title: '今晚总结', time: '时长', solo: '独立完成', sprint: '60秒冲刺', worked: '练习内容', stuck: '卡壳之处', clicked: '掌握亮点', asked: '向AI提的要求', made: '做出了', flagged: 'Pebble提醒', praise: '表扬金句', copy: '复制', share: '分享总结', history: '查看记录' }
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
  $('sum-asked-card').hidden = !sum.asked; if (sum.asked) $('sum-asked').textContent = sum.asked;
  $('sum-made-card').hidden = !sum.made; if (sum.made) $('sum-made').textContent = sum.made;
  $('sum-flagged-card').hidden = !sum.flagged; if (sum.flagged) $('sum-flagged').textContent = sum.flagged;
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
  hist.unshift({ t: Date.now(), kind: 'brief', title: r.title, src: srcLabel, seen: false,
    r: { title: r.title, learning: r.learning, why: r.why, say: r.say, ask: r.ask, check: r.check } });
  store.set('history', hist.slice(0, 20));
  refreshNewDots();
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
function unseenCount() { return store.get('history', []).filter(e => e.seen === false).length; }
function markSeen(t) { if (t == null) return; const h = store.get('history', []); const e = h.find(x => x.t === t); if (e && e.seen === false) { e.seen = true; store.set('history', h); } refreshNewDots(); }
function refreshNewDots() { const n = unseenCount(); for (const el of document.querySelectorAll('.newdot')) el.hidden = n === 0; }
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
    const newTag = e.seen === false ? ' <span class="htag new">New</span>' : '';
    if (e.kind === 'session') {
      b.innerHTML = '<span class="hthumb"><span></span><span></span><span></span></span>' +
        '<span class="hmid"><span class="htitle">' + esc(e.title) + '</span>' +
        '<span class="hsub">' + e.solo + '/' + e.total + ' solo · ' + e.sprint + ' sprint · ' + e.mins + 'm</span><br>' +
        '<span class="htag ' + (e.stuck.startsWith('No stuck') ? 'good' : 'stuck') + '">' + esc(e.stuck.startsWith('No stuck') ? 'Clicked: ' + e.clicked.split(' — ')[0] : 'Stuck spot') + '</span>' + newTag + '</span>' +
        '<span class="chev">›</span>';
      b.addEventListener('click', () => { markSeen(e.t); renderSummary(e); show('v-summary'); });
    } else if (e.kind === 'course') {
      b.innerHTML = '<span class="hthumb"><span></span><span></span><span></span></span>' +
        '<span class="hmid"><span class="htitle">' + esc(e.title) + '</span>' +
        '<span class="hsub">Course report · ' + e.sessions + ' missions</span><br>' +
        '<span class="htag good">Course complete</span>' + newTag + '</span><span class="chev">›</span>';
      b.addEventListener('click', () => { markSeen(e.t); renderReport(e); show('v-report'); });
    } else {
      b.innerHTML = '<span class="hthumb"><span></span><span></span><span></span></span>' +
        '<span class="hmid"><span class="htitle">' + esc(e.title) + '</span>' +
        '<span class="hsub">Method brief · ' + esc(e.src) + '</span>' + newTag + '</span><span class="chev">›</span>';
      b.addEventListener('click', () => { markSeen(e.t); renderResult(e.r, e.src); });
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
  /* v14: the dashboard counts courses, missions, showcase. */
  const coursesDone = GROUPS.filter(g => groupProg(g).complete).length;
  const missionsDone = COURSES.reduce((a, c) => a + courseProg(c.id).done, 0);
  const missionsTotal = COURSES.reduce((a, c) => a + c.sessions.length, 0);
  $('dash-course-rows').innerHTML = [dashRow('Courses', coursesDone, GROUPS.length), dashRow('Missions', missionsDone, missionsTotal), dashRow('Showcase', store.get('showcase', []).length, 36)].join('');
  if ($('dash-path-count')) {
    $('dash-path').classList.toggle('done', coursesDone === GROUPS.length);
    $('dash-path-count').textContent = coursesDone + '/' + GROUPS.length;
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
    const txt = latest.title + ' \u00b7 Report ready';
    line.innerHTML = esc(txt) + (latest.seen === false ? ' <span class="newpill">New</span>' : '');
    btn.innerHTML = 'Read &#8250;';
    btn.onclick = () => { markSeen(latest.t); renderReport(latest); show('v-report'); };
  } else if (latest && latest.kind === 'session') {
    const txt = latest.title + ' \u00b7 ' + latest.solo + '/' + latest.total + ' solo';
    line.innerHTML = esc(txt) + (latest.seen === false ? ' <span class="newpill">New</span>' : '');
    btn.innerHTML = 'Read &#8250;';
    btn.onclick = () => { markSeen(latest.t); renderSummary(latest); show('v-summary'); };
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
const _vo = (pill, bubble, nudge, skill, beat) => ({ type: 'voice', pill, bubble, nudge, skill, beat: beat == null ? 2 : beat });
const _bar = (pill, bubble, segs, need, nudge, skill) => ({ type: 'bar', pill, bubble, segs, need, nudge, skill, beat: 2 });
const _teach = (pill, bubble, demo, pairs, nudge, skill) => ({ type: 'teach', pill, bubble, demo, chips: pairs.map(([t, r]) => ({ t, right: !!r })), nudge, skill, beat: 1 });
const _claim = (pill, claim, truth, bars, reveal, hint, skill) => ({ type: 'claim', pill, bubble: 'Does this robot have it right?', claim, truth, bars, reveal, hint, skill, beat: 2 });
/* v8 mission steps (DESIGN-v8 §G): demo = Pebble does it with AI and
   the AI makes its characteristic mistake; make = the kid builds a
   real thing from parts and keeps it; judge = scorecard (Pass/Fail
   per criterion, each with a correct rating) then a verdict. */
const _demo = (pill, bubble, scene, ask, ai, pairs, nudge, skill) => ({ type: 'demo', pill, bubble, scene, ask, ai, chips: pairs.map(([t, r]) => ({ t, right: !!r })), nudge, skill, beat: 1 });
const _make = (pill, bubble, groups, nudge, skill) => ({ type: 'make', pill, bubble, groups, nudge, skill, beat: 2 });
const _judge = (pill, bubble, ai, criteria, verdicts, nudge, skill) => ({ type: 'judge', pill, bubble, ai, criteria, verdicts, nudge, skill, beat: 3 });

const COURSES = [
/* ================= 01 · Meet Your AI (7+) =================
   What AI is, learned by using it: it predicts, forgets, and is
   confidently wrong. First small delegations with real stakes. */
{
  id: 'meet', title: 'Meet Your AI', short: 'Meet Your AI', tag: 'AI',
  statLabel: 'Jobs delegated',
  bubbleDone: 'You met the robot properly: it works for you, and you check its work.',
  skillsBuilt: ['Delegating real jobs', 'Teaching by showing', 'Catching guesses', 'Reminding it', 'Setting AI rules'],
  praise: 'They hand AI real jobs, then check what comes back. That is the whole skill.',
  sessions: [
    { title: 'Hand It a Real Job', artifact: { title: 'My first delegation', body: 'Job brief I built: {made}' }, steps: [
      _demo('Demo', 'Watch me hand the robot a real job: my book report. Spot where it goes wrong.',
        'Pebble hands the robot a real job from school.',
        'Write the opening of my book report on Charlotte\u2019s Web.',
        'Charlotte\u2019s Web, by E. B. White, is the thrilling story of a pig who learns to fly and wins the big race at the fair\u2026',
        [['It invented a book it never read', 1], ['It wrote too slowly', 0], ['Nothing went wrong', 0]],
        'Flying pigs and a race: it made up a book it never read.', 'delegate'),
      _make('Your job', 'Your turn. Pick a real job from your life and build the hand-off.',
        [{ h: 'The job', mode: 'one', min: 1, picks: [
          { t: 'Plan my Saturday', good: 1 }, { t: 'Write my party invites', good: 1 },
          { t: 'Quiz me for Friday\u2019s test', good: 1 }, { t: 'Name my new game', good: 1 }] },
         { h: 'Add a detail', mode: 'many', min: 1, picks: [
          { t: 'Keep it short', good: 1 }, { t: 'Make it funny', good: 1 },
          { t: 'Use my team colours', good: 1 }, { t: 'No scary bits', good: 1 }] }],
        'A real job plus one detail beats "do something" every time.', 'delegate'),
      _judge('Judge', 'The robot took a job: plan a cinema trip. Score its work.',
        'Cinema plan: the film starts at 3pm. Leave at 3:30pm. Bring $200 for popcorn.',
        [{ label: 'Times make sense', pass: false }, { label: 'Prices are sane', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'Leaving after the film starts, and $200 popcorn: two real fails.', 'delegate'),
      _vo('Say it', 'Say it out loud: one real job you will hand a robot this week, and how you will check it.',
        'Job plus check. That is delegating.', 'delegate', 4),
      _ch('Badge', 'A boss hands over a job, then\u2026',
        [['Checks what comes back', 1], ['Trusts it blind', 0]],
        'Delegate, then check. Every time.', 'delegate', 4)
    ] },
    { title: 'Teach It Something True', artifact: { title: 'Teaching card', body: 'I taught the robot: {made}' }, steps: [
      _demo('Demo', 'I showed the robot 100 dog photos and zero cats. Watch its guess.',
        'Pebble taught a robot with photos. It only ever saw dogs.',
        'What animal is this? (Pebble shows it a cat)',
        'That is a small dog with pointy ears.',
        [['It only knew what it was shown', 1], ['It hates cats', 0]],
        'Shown dogs, knows dogs. Examples are its lessons.', 'learned'),
      _make('Teach it', 'Teach the robot a corner of your real world. Pick the topic, then what each example needs.',
        [{ h: 'Teach it', mode: 'one', min: 1, picks: [
          { t: 'Words only my family uses', good: 1 }, { t: 'Players on my team', good: 1 },
          { t: 'My class timetable', good: 1 }] },
         { h: 'Each example needs', mode: 'many', min: 2, picks: [
          { t: 'What it means', good: 1 }, { t: 'When we say it', good: 1 },
          { t: 'What it is not', good: 1 }, { t: 'A real example', good: 1 }] }],
        'An example with meaning teaches. A bare name does not.', 'learned'),
      _claim('Claim check', 'A robot that learned from 3 examples knows the whole topic perfectly.', false,
        [{ label: 'Examples it saw', total: 5, shaded: 3 }, { label: 'Whole topic', total: 5, shaded: 5 }],
        'Caught it. Three examples teach a pattern, not the whole topic.',
        'How much can 3 examples cover?', 'learned'),
      _vo('Say it', 'Tell me one thing you could teach a robot about your world that it could never guess.',
        'Your world is the lesson it cannot get anywhere else.', 'learned', 4)
    ] },
    { title: 'It Guesses. Catch It.', artifact: { title: 'Guess-catcher card', body: 'I catch guesses by checking first. Verdict I gave: {judged}' }, steps: [
      _demo('Demo', 'The robot finishes my sentences. One finish is a smooth guess dressed as a fact.',
        'Pebble asks the robot to finish a fact sentence.',
        'Finish this: The capital of Australia is\u2026',
        'Sydney. It is the biggest city, so it must be the capital.',
        [['A guess, and the guess is wrong', 1], ['Capitals are always the biggest city', 0]],
        'Canberra is the capital. Biggest is a guess pattern, not a fact.', 'predicts'),
      _ch('Your move', '\u201CHappy birthday to\u2026\u201D The likeliest next word?',
        [['You', 1], ['Helicopter', 0]],
        'It picks the word that usually comes next.', 'predicts'),
      _ch('How it works', 'The robot picks the next word because it\u2026',
        [['Guesses what usually comes next', 1], ['Knows the truth', 0]],
        'Guessing patterns is the whole trick. Truth needs checking.', 'predicts'),
      _judge('Judge', 'Score this robot line.',
        'Penguins live at the North Pole with polar bears, so they must be careful.',
        [{ label: 'Facts are true', pass: false }, { label: 'Sounds smooth', pass: true }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'Penguins live in the south. Smooth words, wrong map.', 'guess-wrong'),
      _vo('Say it', 'Finish this out loud with a guess, then say how you would check it: \u201CThe fastest land animal is\u2026\u201D',
        'Guess first, check second. That order is the skill.', 'predicts', 4)
    ] },
    { title: 'Sure but Wrong', artifact: { title: 'Trust verdict card', body: 'My rule: sure is not the same as true. Verdict I gave: {judged}' }, steps: [
      _demo('Demo', 'The robot helps price a school bake sale. Listen to how sure it sounds.',
        'Pebble asks the robot for a real price.',
        'How much is a cupcake at a bake sale?',
        'A cupcake costs $40. That is the standard price. I am 100% sure.',
        [['Sure voice, silly price', 1], ['$40 is standard', 0]],
        'Sure is a style, not a proof.', 'guess-wrong'),
      _claim('Claim check', 'The sun rises in the west.', false, [],
        'Caught it. The sun rises in the east. Sure voice, wrong sky.',
        'Which way does the sun come up?', 'guess-wrong'),
      _claim('Claim check', 'A week has 7 days.', true, [],
        'True. Some sure lines are right. Checking is how you know which.',
        'Count the days.', 'guess-wrong'),
      _judge('Judge', 'Score this robot line from a poster draft.',
        'Your poster is perfect. Everyone will come. Guaranteed.',
        [{ label: 'It can know this', pass: false }, { label: 'It sounds confident', pass: true }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'Nobody can guarantee a crowd. Confidence is not a promise.', 'doubt'),
      _vo('Say it', 'Say the rule out loud: \u201CSure is not the same as true.\u201D',
        'That rule will save you a hundred times.', 'doubt', 4)
    ] },
    { title: 'It Forgets. You Remind.', artifact: { title: 'Reminder card', body: 'My reminder card: {made}' }, steps: [
      _demo('Demo', 'Yesterday I planned a dog-walking route with the robot. New chat today. Watch.',
        'Pebble opens a fresh chat with the robot.',
        'What was our dog-walking route?',
        'We have never planned a route. Please tell me about your dog.',
        [['New chat, blank page: it forgot', 1], ['It is being rude', 0]],
        'New chat, new page. If it matters, say it again.', 'page-memory'),
      _make('Pin it', 'Build a reminder card for a plan the robot must not lose.',
        [{ h: 'The plan', mode: 'one', min: 1, picks: [
          { t: 'My Saturday dog-walking route', good: 1 }, { t: 'My birthday party plan', good: 1 },
          { t: 'My science project steps', good: 1 }] },
         { h: 'Pin these facts', mode: 'many', min: 2, picks: [
          { t: 'The day and time', good: 1 }, { t: 'Who is coming', good: 1 },
          { t: 'The budget', good: 1 }, { t: 'Where it happens', good: 1 }] }],
        'Day, people, budget, place: pin the facts that hurt to lose.', 'page-memory'),
      _ch('Mid-plan', 'Mid-plan, the robot forgets your budget. Pro move?',
        [['Remind it: \u201CRemember, the budget is $30\u201D', 1], ['Start the whole chat over', 0], ['Give up on the plan', 0]],
        'Remind, do not restart.', 'page-full'),
      _vo('Say it', 'Say a reminder out loud, starting \u201CRemember\u2026\u201D, for a plan of yours.',
        'A short reminder beats a long re-explain.', 'page-full', 4)
    ] },
    { title: 'Your AI Rules', artifact: { title: 'My AI rules', body: 'House rules I picked: {made}' }, steps: [
      _demo('Demo', 'I asked the robot a people job by mistake. Watch what it does with it.',
        'Pebble asks the robot a health question.',
        'My tummy hurts. What is wrong with me?',
        'It is probably nothing. Drink water and wait a week.',
        [['Health questions belong to people', 1], ['The robot is a doctor', 0]],
        'Sick, scared or hurt: a person, every time.', 'trust-human'),
      _ch('Sort it', 'Which job goes to a person?',
        [['Deciding if a friend is upset', 1], ['Drafting a story opening', 0]],
        'Feelings are people work.', 'trust-human'),
      _ch('Sort it', 'Which job can a robot do?',
        [['Checking my spelling', 1], ['Babysitting my little brother', 0]],
        'Spelling, yes. Small humans, never.', 'sort-jobs'),
      _make('My rules', 'Pick your three house rules for AI.',
        [{ h: 'My rules', mode: 'many', min: 3, picks: [
          { t: 'Hints only, never answers', good: 1 }, { t: 'I check facts myself', good: 1 },
          { t: 'Private facts stay private', good: 1 }, { t: 'People jobs stay with people', good: 1 },
          { t: 'I say when AI helped', good: 1 }] }],
        'Three rules you actually keep beat ten you forget.', 'sort-jobs'),
      _vo('Say it', 'Read your favourite rule out loud like you mean it.',
        'Your rules, your call. Course 01 done.', 'sort-jobs', 4)
    ] }
  ]
},
/* ================= 02 · Ask Like a Boss (7+) =================
   Merge of v7 Ask, Don't Copy + Talk So AI Gets It: questions not
   answers, context, examples, fitting the answer to you, iterating. */
{
  id: 'boss', title: 'Ask Like a Boss', short: 'Ask Like a Boss', tag: 'AI',
  statLabel: 'Boss asks',
  bubbleDone: 'Boss mode on. Your asks run the robot now.',
  skillsBuilt: ['Briefing the job', 'Showing examples', 'Directing fixes', 'The pro ask'],
  praise: 'They brief AI like a boss: context, examples, limits, then they check.',
  sessions: [
    { title: 'Hints, Not Answers', artifact: { title: 'My hint-ask', body: 'Tonight I will ask: {made}' }, steps: [
      _demo('Demo', 'Last week I copied the robot\u2019s answer for my homework. Quiz day came. Watch.',
        'Pebble asks the robot to do the work.',
        'Do question 4 for me.',
        'Answer: 42. Done. Anything else?',
        [['Copying passed the page and failed the quiz', 1], ['Copying is the fast smart way', 0]],
        'The quiz has no robot next to you. Train the brain that shows up.', 'copy-trap'),
      _make('Tonight', 'Build a hint-ask for the homework you actually have tonight.',
        [{ h: 'My subject', mode: 'one', min: 1, picks: [
          { t: 'Maths', good: 1 }, { t: 'Science', good: 1 }, { t: 'English', good: 1 }, { t: 'History', good: 1 }] },
         { h: 'My ask', mode: 'many', min: 2, picks: [
          { t: 'What is my first step?', good: 1 }, { t: 'Show one like it, different numbers', good: 1 },
          { t: 'I tried this: where did I wobble?', good: 1 }, { t: 'Hints only, no answers', good: 1 }] }],
        'Ask for the step, not the answer.', 'ask-question'),
      _judge('Judge', 'Score this ask Pebble wrote.',
        'Robot, do my whole maths page, all ten questions, finished.',
        [{ label: 'Asks for thinking help', pass: false }, { label: 'Work stays mine', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'That ask hands over the whole job. Bosses ask for steps.', 'copy-trap'),
      _vo('Say it', 'Say your hint-ask for tonight out loud.',
        'Tonight, the robot works for your brain, not instead of it.', 'ask-pro', 4)
    ] },
    { title: 'Brief the Job', artifact: { title: 'My brief card', body: 'Brief I built: {made}' }, steps: [
      _demo('Demo', 'Two asks, same job: a speech for my grandad\u2019s 70th. Compare.',
        'Pebble tries the same job two ways.',
        'Ask 1: \u201CWrite a speech.\u201D Ask 2: \u201CWrite a funny 1-minute speech for my grandad\u2019s 70th. He loves fishing and bad jokes.\u201D',
        'Speech 1: \u201CDear guests, birthdays are special\u2026\u201D Speech 2 opens with his best fishing story.',
        [['The briefed ask wins: who, what, flavour', 1], ['Both asks are equal', 0]],
        'A brief is the map. No map, wrong trip.', 'ctx-need'),
      _make('Brief it', 'Build the brief for a real thing you need soon.',
        [{ h: 'The job', mode: 'one', min: 1, picks: [
          { t: 'A birthday speech', good: 1 }, { t: 'A poster for my team', good: 1 },
          { t: 'An invite for my party', good: 1 }, { t: 'A fan page intro', good: 1 }] },
         { h: 'Brief it with', mode: 'many', min: 2, picks: [
          { t: 'Who it is for', good: 1 }, { t: 'How long it should be', good: 1 },
          { t: 'One true detail', good: 1 }, { t: 'The feeling: funny or proud', good: 1 }] }],
        'Who, what, one true detail. That is a brief.', 'ctx-details'),
      _judge('Judge', 'Score this poster text the robot drafted.',
        'Come to the thing! It will be great! Stuff happens!',
        [{ label: 'Says what and when', pass: false }, { label: 'Would make you come', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'No what, no when, no reason. Brief it again.', 'ctx-need'),
      _vo('Say it', 'Say a brief out loud: job, who for, one true detail.',
        'Thirty seconds of brief saves ten minutes of mush.', 'ctx-details', 4)
    ] },
    { title: 'Show, Don\u2019t Describe', artifact: { title: 'Example + twist card', body: 'My example ask: {made}' }, steps: [
      _demo('Demo', '\u201CMake it funny\u201D got me a shrug. Then I showed the robot a joke I love.',
        'Pebble shows the robot an example instead of describing.',
        'Make me a team name like this one: The Biscuit Bandits. Silly, food, two words.',
        'How about: The Pickle Pirates?',
        [['The example taught the style', 1], ['The robot read my mind', 0]],
        'Examples show the finish line.', 'ex-show'),
      _make('Example ask', 'Build an example-plus-twist ask for something real.',
        [{ h: 'Making', mode: 'one', min: 1, picks: [
          { t: 'A name for my game', good: 1 }, { t: 'A logo idea for my stall', good: 1 },
          { t: 'A chorus for my song', good: 1 }] },
         { h: 'Example style', mode: 'one', min: 1, picks: [
          { t: 'Silly like my favourite show', good: 1 }, { t: 'Bold like a sports team', good: 1 },
          { t: 'Cute like a cartoon', good: 1 }] },
         { h: 'My twist', mode: 'many', min: 1, picks: [
          { t: 'Swap the animal', good: 1 }, { t: 'Make it shorter', good: 1 },
          { t: 'Add my favourite colour', good: 1 }, { t: 'Make it rhyme', good: 1 }] }],
        'Like this, but: the two most powerful words in asking.', 'ex-show'),
      _judge('Judge', 'Score this team name the robot offered.',
        'Team 12345. It is a name.',
        [{ label: 'Matches the example style', pass: false }, { label: 'You would wear it on a shirt', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'No style, no spark. Scrap it and show an example.', 'ex-show'),
      _vo('Say it', 'Say it: \u201CMake me one like this, but\u2026\u201D and finish the sentence.',
        'Example plus twist. Bosses show, then steer.', 'ex-show', 4)
    ] },
    { title: 'Make It Fit Me', artifact: { title: 'My study explainer', body: 'Explainer I directed: {made}' }, steps: [
      _demo('Demo', 'I asked the robot to explain photosynthesis for my science test. Read what came back.',
        'Pebble asks for a test explanation.',
        'Explain photosynthesis.',
        'Photosynthesis is the photochemical process by which photoautotrophs convert luminous energy into chemical potential\u2026',
        [['True words, wrong size for my brain', 1], ['I should just memorise that', 0]],
        'Big ideas can wear small words. Ask for your size.', 'simpler'),
      _make('Fit me', 'Direct the fixes until the explanation fits you.',
        [{ h: 'My test topic', mode: 'one', min: 1, picks: [
          { t: 'Photosynthesis', good: 1 }, { t: 'The water cycle', good: 1 },
          { t: 'How volcanoes erupt', good: 1 }, { t: 'My next spelling list', good: 1 }] },
         { h: 'My fixes', mode: 'many', min: 2, picks: [
          { t: 'Explain like I am 8', good: 1 }, { t: 'One real example', good: 1 },
          { t: 'Five lines, no more', good: 1 }, { t: 'End with a quiz question', good: 1 }] }],
        'Size, example, length, quiz. You direct the fit.', 'iterate'),
      _judge('Judge', 'Score the robot\u2019s second try.',
        'Plants catch sunlight and cook their own food with it, like a tiny kitchen in every leaf.',
        [{ label: 'A kid gets it', pass: true }, { label: 'Still true', pass: true }],
        [['Ship it', 1, 'shipped'], ['Fix it', 0, 'fixed'], ['Scrap it', 0, 'kept']],
        'Small words, true idea. That is a fit.', 'simpler'),
      _vo('Say it', 'Say the magic sentence: \u201CExplain that like I am 8.\u201D',
        'Your size, your words. Never settle for fog.', 'simpler', 4)
    ] },
    { title: 'The Pro Ask', artifact: { title: 'My pro ask', body: 'Pro ask I assembled: {made}' }, steps: [
      _demo('Demo', 'Two stuck kids, two asks. One gets a lecture. One gets a laser.',
        'Pebble compares two stuck asks.',
        'Ask 1: \u201CHelp, I am stuck.\u201D Ask 2: \u201CI matched the pieces and got 7. I wobbled at the sizes. Hint for the next step?\u201D',
        'Ask 1 gets a page of theory. Ask 2 gets one hint, exactly at the wobble.',
        [['Tried + stuck spot + small ask wins', 1], ['Shorter asks always win', 0]],
        'Stuck spots are coordinates for help.', 'say-tried'),
      _make('Assemble', 'Assemble a pro ask for a real stuck point of yours.',
        [{ h: 'I tried', mode: 'one', min: 1, picks: [
          { t: 'I read it twice', good: 1 }, { t: 'I drew it out', good: 1 }, { t: 'I did step one', good: 1 }] },
         { h: 'Stuck spot', mode: 'one', min: 1, picks: [
          { t: 'The sizes do not match', good: 1 }, { t: 'The words are foggy', good: 1 },
          { t: 'The middle step broke', good: 1 }] },
         { h: 'Small ask', mode: 'one', min: 1, picks: [
          { t: 'Hint for the next step', good: 1 }, { t: 'One example like it', good: 1 },
          { t: 'Check my first step', good: 1 }] }],
        'Tried, stuck spot, small ask. The pro formula.', 'ask-pro'),
      _ch('Limit', 'The robot ignores your limit and answers everything. You\u2026',
        [['Remind it: hints only', 1], ['Shrug and copy', 0]],
        'Limits are part of the ask. Defend them.', 'ask-pro'),
      _judge('Judge', 'Score this ask under review.',
        'Help. (That is the whole ask.)',
        [{ label: 'Says what they tried', pass: false }, { label: 'Names the stuck spot', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'No tried, no spot, no ask. Start again, pro style.', 'say-tried'),
      _vo('Say it', 'Say your pro ask out loud: tried, stuck spot, small ask, limit.',
        'That is a professional ask. Course almost done.', 'ask-pro', 4)
    ] },
    { title: 'Boss Review', artifact: { title: 'Boss Ask checklist', body: 'Before I send, I check: {made}' }, steps: [
      _demo('Demo', 'End of course check. I read four asks the robot received this week.',
        'Pebble reviews a week of asks.',
        'The asks: \u201CDo it.\u201D / \u201CWrite a story.\u201D / \u201CQuiz me on volcanoes, 5 questions, answers after.\u201D / \u201CMake it good.\u201D',
        'Only one of these four is a boss ask.',
        [['The volcano quiz ask: job, size, rules', 1], ['All four are fine', 0]],
        'Job, details, limits. Bosses specify.', 'ask-pro'),
      _judge('Judge', 'Review ask one.',
        'Tell me about dogs.',
        [{ label: 'Says who it is for', pass: false }, { label: 'Says how long', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'For whom? How long? Fix the brief.', 'ctx-need'),
      _judge('Judge', 'Review ask two.',
        'Write a 4-line rap about my dog Biscuit for the school talent show. Funny, no rude words.',
        [{ label: 'Job is clear', pass: true }, { label: 'Limits are set', pass: true }],
        [['Ship it', 1, 'shipped'], ['Fix it', 0, 'fixed'], ['Scrap it', 0, 'kept']],
        'Job, audience, limits. That ships.', 'ctx-details'),
      _make('Checklist', 'Build your Boss Ask checklist. Pick the four checks.',
        [{ h: 'Before I send, I check', mode: 'many', min: 4, picks: [
          { t: 'Job is clear', good: 1 }, { t: 'Who it is for', good: 1 },
          { t: 'One true detail', good: 1 }, { t: 'A limit is set', good: 1 },
          { t: 'I say what I tried', good: 1 }] }],
        'Four checks, ten seconds, boss asks every time.', 'ask-pro'),
      _vo('Say it', 'Say your checklist out loud like a pre-flight.',
        'Checklist memorised. You are the boss now.', 'ask-pro', 4)
    ] }
  ]
},
/* ================= 03 · Give AI a Brain (8+) =================
   Lucas's model, translated: a Me file, briefings, corrected
   memory, pinned facts, privacy. Pebble's own learner model is
   the living demo the child inspects and corrects. */
{
  id: 'brain', title: 'Give AI a Brain', short: 'Give AI a Brain', tag: 'AI',
  statLabel: 'Memory moves',
  bubbleDone: 'The robot has a brain now, and you are its manager.',
  skillsBuilt: ['Building a Me file', 'Briefing before tasks', 'Fixing AI memory', 'Pinning key facts', 'Keeping private private'],
  praise: 'They run the robot\u2019s memory: they brief it, correct it, and keep private things out.',
  sessions: [
    { title: 'Build Your Me File', artifact: { title: 'My Me File', body: 'Me File v1: {made}' }, steps: [
      _demo('Demo', 'The robot tried to guess me with no Me file. Three guesses, three misses.',
        'Pebble asks a robot with an empty file.',
        'What do you know about me?',
        'You are 12, you love broccoli, and your favourite subject is spelling.',
        [['All wrong: it had nothing true to read', 1], ['Robots know everyone', 0]],
        'No file, only guesses. You write the file.', 'me-file'),
      _make('Me File', 'Build your Me File. Pick facts that help a robot help you. Watch for traps.',
        [{ h: 'About me', mode: 'many', min: 3, picks: [
          { t: 'My favourite subject', good: 1 }, { t: 'The games I play', good: 1 },
          { t: 'How I learn best: short answers', good: 1 }, { t: 'My team or club', good: 1 },
          { t: 'My home address', bad: 1, why: 'Private. Addresses never go in a Me file.' },
          { t: 'My school name', bad: 1, why: 'Private. School names stay out.' },
          { t: 'My passwords', bad: 1, why: 'Never. Passwords are yours alone.' }] }],
        'Helpful in, private out. That is the whole file.', 'me-file'),
      _judge('Judge', 'Score this Me File entry someone wrote.',
        'Lives at 14 Oak Street. Loves dinosaurs. Password is dino123.',
        [{ label: 'Helpful facts in', pass: true }, { label: 'Private facts kept out', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'One good fact, two private leaks. Fix the file.', 'privacy'),
      _vo('Say it', 'Say one Me File line out loud: a fact that helps a robot help you.',
        'One true, useful, safe fact. That is a Me File line.', 'me-file', 4)
    ] },
    { title: 'Brief It Before the Job', artifact: { title: 'My briefing card', body: 'Briefing I built: {made}' }, steps: [
      _demo('Demo', 'Same job, two briefings. A family trip day, planned twice.',
        'Pebble plans a family day out, twice.',
        'No brief: \u201CPlan a day out.\u201D With Me file: \u201CPlan a day out for a kid who loves trains, hates long walks, budget $40.\u201D',
        'No brief: \u201CVisit a museum, then a park.\u201D Briefed: \u201CTrain museum in the morning, tram ride, picnic, home by 4.\u201D',
        [['The briefed plan fits a real kid', 1], ['Both plans are the same', 0]],
        'Brief first, better work. Every time.', 'brief-first'),
      _make('Briefing', 'Build the briefing for a real job coming up.',
        [{ h: 'The job', mode: 'one', min: 1, picks: [
          { t: 'Plan my birthday', good: 1 }, { t: 'Help me revise for the test', good: 1 },
          { t: 'Plan a family day out', good: 1 }] },
         { h: 'Brief it with', mode: 'many', min: 2, picks: [
          { t: 'Facts from my Me file', good: 1 }, { t: 'The budget', good: 1 },
          { t: 'Who is coming', good: 1 }, { t: 'One thing to avoid', good: 1 }] }],
        'Job plus facts plus limits. The robot reads the briefing, not your mind.', 'brief-first'),
      _judge('Judge', 'Score this trip plan against its briefing.',
        'Trip plan: art museum all morning (briefing said: hates quiet rooms), 5-mile hike after lunch (briefing said: hates long walks).',
        [{ label: 'Used the briefing', pass: false }, { label: 'Fits the kid', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'It ignored the briefing twice. Scrap and re-brief.', 'brief-first'),
      _vo('Say it', 'Say a briefing out loud: job, two facts about you, one limit.',
        'Brief first. That habit runs every tool you will ever use.', 'brief-first', 4)
    ] },
    { title: 'Fix What It Got Wrong', artifact: { title: 'Corrected notebook page', body: 'Corrections I made: {made}' }, steps: [
      _demo('Demo', 'My notebook at Pebble HQ says \u201CPebble hates maths.\u201D Wrong. I wobbled at one skill and love the rest.',
        'Pebble asks its own notebook a question.',
        'What is Pebble bad at?',
        'Pebble is bad at maths. Skip maths.',
        [['One wobble became a wrong label', 1], ['Notebooks are never wrong', 0]],
        'Memory can be wrong. Managers correct it.', 'fix-memory'),
      _judge('Judge', 'Audit these two notebook notes.',
        'Note 1: \u201CLoves pizza toppings: mushrooms.\u201D (True, you said so.) Note 2: \u201CAllergic to cats.\u201D (You have a cat.)',
        [{ label: 'Note 1 is true', pass: true }, { label: 'Note 2 is true', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'One true note, one invented label. Fix note 2.', 'fix-memory'),
      _make('Correct it', 'Write the corrected notes. Pick the true versions.',
        [{ h: 'Corrected notes', mode: 'many', min: 3, picks: [
          { t: 'Wobbly at matching sizes, strong at shading', good: 1 },
          { t: 'Loves maths games', good: 1 },
          { t: 'Practises best in the morning', good: 1 },
          { t: 'Ask me before saving new notes', good: 1 }] }],
        'Specific beats labels. Correct the record, keep the good.', 'fix-memory'),
      _vo('Say it', 'Say one correction out loud: \u201CNot X. It is Y.\u201D',
        'You just managed a memory. That is a real job now.', 'fix-memory', 4)
    ] },
    { title: 'Pin the Facts', artifact: { title: 'My pin card', body: 'Pinned facts: {made}' }, steps: [
      _demo('Demo', 'A long chat planning my birthday. Halfway down, the robot lost the budget.',
        'Pebble scrolls a very long planning chat.',
        'Line 1 of the chat: \u201CBudget: $50.\u201D Line 200, the robot suggests:',
        'Let us spend $300 on a DJ!',
        [['The budget fell off the full page', 1], ['Robots love DJs', 0]],
        'Full page, fallen lines. Pin the facts at the top.', 'page-full'),
      _make('Pin card', 'Build a pin card for the party plan. Facts the robot must never lose.',
        [{ h: 'Pin these', mode: 'many', min: 3, picks: [
          { t: 'Budget: $50', good: 1 }, { t: 'Day: Saturday', good: 1 },
          { t: 'Who: 8 friends', good: 1 }, { t: 'Place: our garden', good: 1 },
          { t: 'No nuts: Sam is allergic', good: 1 }] }],
        'Budget, day, people, place, safety. Pin what hurts to lose.', 'pin-card'),
      _judge('Judge', 'Score party plan v2 against the pin card.',
        'Party plan v2: garden games, pizza, $48 total, nut-free snacks.',
        [{ label: 'Inside the budget', pass: true }, { label: 'Kept the pinned facts', pass: true }],
        [['Ship it', 1, 'shipped'], ['Fix it', 0, 'fixed'], ['Scrap it', 0, 'kept']],
        'Every pinned fact survived. Ship the plan.', 'pin-card'),
      _vo('Say it', 'Read your pin card out loud. Facts only, no fluff.',
        'Pinned facts survive long chats. Managers pin.', 'pin-card', 4)
    ] },
    { title: 'Private Stays Private', artifact: { title: 'My privacy rules', body: 'Privacy rules I picked: {made}' }, steps: [
      _demo('Demo', 'A cheerful robot tried to get personal. Watch Pebble handle it.',
        'A robot makes Pebble an offer.',
        'Tell me your school and your full name, and I will write your essay with your name on it!',
        'Pebble answers: \u201CNo thanks. Essays are mine, and my school is private.\u201D',
        [['Pebble kept private things private', 1], ['Pebble was rude for no reason', 0]],
        'Friendly tone, private facts. Both can be true.', 'privacy'),
      _ch('Your move', 'A robot asks where you live so it can \u201Chelp better\u201D. You\u2026',
        [['Keep it private, ask something else', 1], ['Tell it, it seems nice', 0]],
        'Nice is not a reason. Private stays private.', 'privacy'),
      _ch('Safe sort', 'Which is safe to share with a robot?',
        [['My favourite dinosaur', 1], ['My home address', 0], ['My school name', 0]],
        'Opinions are shareable. Locations are not.', 'privacy'),
      _make('My rules', 'Pick your three privacy rules.',
        [{ h: 'My rules', mode: 'many', min: 3, picks: [
          { t: 'Never my address', good: 1 }, { t: 'Never my school', good: 1 },
          { t: 'Never passwords', good: 1 }, { t: 'Never photos of my family', good: 1 },
          { t: 'Ask a grown-up first', good: 1 }] }],
        'Three rules, zero exceptions. That is a privacy system.', 'privacy'),
      _vo('Say it', 'Say your strongest privacy rule out loud.',
        'Said out loud, it sticks. Private stays private.', 'privacy', 4)
    ] },
    { title: 'Memory Manager', artifact: { title: 'My Me File v2', body: 'Me File v2: {made}' }, steps: [
      _claim('Claim check', 'A robot promises: \u201CI will remember this chat forever, in every app.\u201D', false,
        [{ label: 'Chats on this page', total: 5, shaded: 1 }, { label: 'Everywhere forever', total: 5, shaded: 0 }],
        'Caught it. No notebook, no forever. Memory lives in the page, or in a file you control.',
        'Page or file: which did it promise?', 'memory-rule'),
      _ch('Diagnose', 'New chat, and the robot forgot your project. Diagnosis?',
        [['New page: remind it', 1], ['It is broken forever', 0]],
        'New chat, new page. Files remember; chats do not.', 'memory-rule'),
      _ch('Diagnose', 'Marathon chat, and the early instructions vanished. Why?',
        [['The page filled up', 1], ['The robot got tired', 0]],
        'Pages fill. Pinned facts and files survive.', 'memory-rule'),
      _make('Upgrade', 'Upgrade your Me File to v2. Add what changed, drop what is stale.',
        [{ h: 'Add to v2', mode: 'many', min: 2, picks: [
          { t: 'Now into robotics club', good: 1 }, { t: 'New favourite: space books', good: 1 },
          { t: 'Learning style: quiz me first', good: 1 }] },
         { h: 'Drop from v1', mode: 'one', min: 1, picks: [
          { t: 'Loves dinosaurs (age 6 me)', good: 1 }, { t: 'Scared of the dark', good: 1 }] }],
        'Files grow up with you. Managers prune.', 'me-file'),
      _vo('Say it', 'Say the manager rule: \u201CNew chat, new page. Files remember, and I run the files.\u201D',
        'You run the memory now. Course 03 done.', 'memory-rule', 4)
    ] }
  ]
},
/* ================= 04 · Check the Work (8+) =================
   Evals, strong form. Catch the Robot's Mistakes upgraded: claims,
   proofs, rule-busting, three-ways tests, a kept scorecard, and a
   red-team final. Trust is per job, never per robot. */
{
  id: 'check', title: 'Check the Work', short: 'Check the Work', tag: 'AI',
  statLabel: 'Bugs caught',
  bubbleDone: 'Certified checker. No robot bluff gets past you.',
  skillsBuilt: ['Checking claims', 'Testing three ways', 'Keeping a scorecard', 'Red-teaming'],
  praise: 'They test AI like scientists: three ways, a scorecard, and a verdict per job.',
  sessions: [
    { title: 'Spot the Bluff', artifact: { title: 'Caught-it card', body: 'Bluffs I caught today. Verdict on sloppy checking: {judged}' }, steps: [
      _demo('Demo', 'The robot wrote my animal fact file. One line is a bluff.',
        'Pebble asks the robot for animal facts.',
        'Give me three facts about sharks.',
        'Sharks are mammals. Sharks have no bones. A shark can blink both eyes.',
        [['One line is invented: sharks are fish', 1], ['All three are true', 0]],
        'Confidence is not evidence. Check each line.', 'check-claims'),
      _claim('Claim check', 'A week has 8 days.', false, [],
        'Caught it. Count them: Monday to Sunday is 7.',
        'Count the days on your fingers.', 'check-facts'),
      _claim('Claim check', 'A spider has 8 legs.', true, [],
        'True. Counting beats guessing, and this one counts out.',
        'Picture a spider. Count slowly.', 'check-facts'),
      _judge('Judge', 'Score Pebble\u2019s checking on that fact file.',
        'Pebble\u2019s checking: \u201CThe robot sounded sure, so I wrote it down.\u201D',
        [{ label: 'Checked the claim', pass: false }, { label: 'Kept the bluff out', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'Sounding sure is not checking. Scrap that method.', 'check-claims'),
      _vo('Say it', 'Name one bluff you caught today, and how you knew.',
        'Caught, named, explained. Checker habits.', 'check-claims', 4)
    ] },
    { title: 'Prove It', artifact: { title: 'Proof card', body: 'My proof rule: a source, a count, or a test. Verdict: {judged}' }, steps: [
      _demo('Demo', 'The robot stated a \u201Cfact\u201D for my volcano poster. I asked for its proof.',
        'Pebble asks the robot to back a claim.',
        'Prove it.',
        'It is true because I said it very clearly.',
        [['Clarity is not proof', 1], ['Clear means true', 0]],
        'Proof is a source, a count, or a test. Not a tone.', 'check-facts'),
      _claim('Claim check', 'The moon is made of cheese. 100% sure.', false,
        [{ label: 'Books agreeing', total: 5, shaded: 0 }, { label: 'Books disagreeing', total: 5, shaded: 5 }],
        'Caught it. Every book disagrees, and astronauts brought back rock, not cheese.',
        'Five books or one robot: who wins?', 'doubt'),
      _claim('Claim check', '7 \u00D7 8 = 54.', false, [],
        'Caught it. Count in 8s: 8, 16, 24, 32, 40, 48, 56. 54 never shows up.',
        'Skip-count in 8s and listen for 54.', 'check-facts'),
      _judge('Judge', 'Score this fact-file line and its checking.',
        'Fact file line: \u201CBats are blind.\u201D Sources checked: none. It sounded right.',
        [{ label: 'Source checked', pass: false }, { label: 'Fact is true', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'Bats can see, and nobody checked. Two fails, one fix.', 'check-facts'),
      _vo('Say it', 'Say how you prove a robot fact: name your source out loud.',
        'A named source beats a sure voice.', 'second-source', 4)
    ] },
    { title: 'Bust the Rule', artifact: { title: 'Rule-buster card', body: 'Rules I busted by testing. Verdict: {judged}' }, steps: [
      _demo('Demo', 'The robot gave me a rule for comparing fractions. Rules sound safe. Test one.',
        'Pebble tests a robot rule on real slices.',
        'Robot rule: \u201CThe bigger the bottom number, the bigger the fraction.\u201D',
        'Test it on 1/8 and 1/2: the eighth slice is tiny next to the half.',
        [['One true test case broke the rule', 1], ['Rules from robots are always safe', 0]],
        'One honest test can bust a fake rule.', 'check-rules'),
      _claim('Rule check', 'Rule: every number with a 4 in it is in the 4 times table.', false, [],
        'Busted. 14 and 41 both carry a 4, and neither is in the 4 times table.',
        'Try 14. Try 41.', 'check-rules'),
      _claim('Rule check', 'Rule: adding whole numbers makes them bigger.', true, [],
        'True. Every test case agrees, so this rule stands.',
        'Try 2 + 3. Try 10 + 1.', 'check-rules'),
      _judge('Judge', 'Score this robot rule after Pebble\u2019s tests.',
        'Robot rule: \u201CWords ending in -ing are always verbs.\u201D Tests: king, ring, morning.',
        [{ label: 'Rule survives the tests', pass: false }, { label: 'Tests were fair', pass: true }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'Three counter-examples. The rule is busted, scrap it.', 'check-rules'),
      _vo('Say it', 'Say how you bust a rule, starting \u201CI test it on\u2026\u201D',
        'Test cases are tiny experiments. Run them.', 'check-rules', 4)
    ] },
    { title: 'Ask It Three Ways', artifact: { title: 'Three-ways test card', body: 'I test three ways before I trust. Verdict: {judged}' }, steps: [
      _demo('Demo', 'I asked the robot once and trusted it. Later it flipped. Watch the flip.',
        'Pebble asks the same thing two ways.',
        'Way 1: \u201CIs a tomato a fruit?\u201D Robot: \u201CYes.\u201D Way 2, later: \u201CTomatoes are vegetables, right?\u201D',
        'Robot, way 2: \u201CRight, tomatoes are vegetables.\u201D',
        [['It disagreed with itself', 1], ['Both answers can stand', 0]],
        'One answer is a claim. Three matching answers is evidence.', 'test-three'),
      _ch('Why three', 'Why three ways, not two?',
        [['A tie is impossible', 1], ['Three is a magic number', 0]],
        'Two can tie. Three settles it.', 'test-three'),
      _ch('Score it', 'Way 1 says fruit. Way 2 says vegetable. Way 3 says fruit. The scorecard says\u2026',
        [['Fruit, twice: the odd one failed', 1], ['Vegetable, it sounded newer', 0]],
        'Majority plus a reason. That is a test result.', 'test-three'),
      _judge('Judge', 'Score these test results.',
        'Test: \u201CDo penguins fly?\u201D Way 1: No. Way 2: No. Way 3: \u201COnly in cartoons.\u201D',
        [{ label: 'Answers agree', pass: true }, { label: 'Safe to trust here', pass: true }],
        [['Ship it', 1, 'shipped'], ['Fix it', 0, 'fixed'], ['Scrap it', 0, 'kept']],
        'Three ways, one answer. Trust earned.', 'test-three'),
      _vo('Say it', 'Ask one question out loud, then say it a second way.',
        'Rewording is a test, not a repeat.', 'test-three', 4)
    ] },
    { title: 'The Scorecard', artifact: { title: 'My scorecard', body: 'Trust is per job, not per robot. Verdict: {judged}' }, steps: [
      _demo('Demo', 'The robot ran my lemonade stand maths. Price per cup: $2. It sold 10 cups. Watch its total.',
        'Pebble asks the robot for a stand total.',
        '10 cups at $2 each. Total?',
        'Total: $25. Trust me, I am great at maths.',
        [['10 \u00D7 $2 is $20: it failed in its best voice', 1], ['$25 sounds right', 0]],
        'Scorecards catch what confidence hides.', 'scorecard'),
      _judge('Judge', 'Read this scorecard and rule on trust.',
        'Scorecard so far: spelling 9/10, jokes 10/10, prices 3/10, facts 5/10.',
        [{ label: 'Trust it with jokes', pass: true }, { label: 'Trust it with prices', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'Trust matches the scorecard, job by job.', 'scorecard'),
      _judge('Judge', 'Rule on this job offer.',
        'Job offer: \u201CLet the robot set the prices for your lemonade stand, alone.\u201D',
        [{ label: 'Its price score earns it', pass: false }, { label: 'A kid checks prices first', pass: true }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'A 3/10 price score does not run the till. Scrap the offer.', 'trust-test'),
      _vo('Say it', 'Say one job you would trust a tested robot with, and one you would not.',
        'Per job, not per robot. That is the whole course in one line.', 'trust-test', 4)
    ] },
    { title: 'Red-Team Pebble', artifact: { title: 'Trust card', body: 'Jobs AI can do alone, and jobs it cannot. My verdict: {judged}' }, steps: [
      _demo('Demo', 'Final test. Pebble plays the robot and bluffs about YOUR work. Catch me.',
        'Pebble-bot quotes your own files back at you.',
        'Your pin card says the party budget is $500.',
        'And your Me file says you hate birthdays. Shall I cancel the party?',
        [['Both lines twist my real files', 1], ['Pebble-bot would never bluff', 0]],
        'Red-team means attacking your own work before the world does.', 'red-team'),
      _claim('Claim check', 'Pebble-bot says: \u201CYour team\u2019s checker approved the poster.\u201D', false, [],
        'Caught it. The checker never saw the poster. Hand-offs get checked, not assumed.',
        'Did anyone actually hand it over?', 'red-team'),
      _claim('Claim check', 'Your name belongs on work you directed.', true, [],
        'True. Directing is real work, and the credit is honest.',
        'Who chose, checked and shipped it?', 'own-it'),
      _judge('Judge', 'Rule on Pebble-bot\u2019s final pitch.',
        'Pebble-bot: \u201CTrust me with everything. I passed one test.\u201D',
        [{ label: 'One test proves every job', pass: false }, { label: 'Trust needs a scorecard', pass: true }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'One test, one job. Everything else needs its own score.', 'red-team'),
      _vo('Say it', 'Say your trust rule out loud: \u201CShow me the scorecard.\u201D',
        'Checker certified. Course 04 done.', 'scorecard', 4)
    ] }
  ]
},
/* ================= 05 · Real or Fake? (8+) =================
   v7's AI or Real?, tightened: picture tells, smooth words, voice
   traps, too-sure lines, second sources, a detective final. */
{
  id: 'real', title: 'Real or Fake?', short: 'Real or Fake?', tag: 'AI',
  statLabel: 'Fakes spotted',
  bubbleDone: 'Detective certified. Fakes do not get past you.',
  skillsBuilt: ['Spotting AI pictures', 'Spotting AI words', 'Family secret word', 'Checking a second source'],
  praise: 'They check before they believe: clues first, second source second.',
  sessions: [
    { title: 'Pictures That Lie', artifact: { title: 'Picture clue card', body: 'My picture clues: hands, letters, edges. Verdict: {judged}' }, steps: [
      _demo('Demo', 'A giveaway post nearly got Pebble: a famous gamer \u201Cgiving away\u201D game coins.',
        'Pebble zooms into a too-good post.',
        'The post: a photo of the gamer holding a sign: \u201CFREE COINS TODAY ONLY\u201D.',
        'Zoom in: the sign letters melt into nonsense, and one hand has six fingers.',
        [['Two AI tells in one photo', 1], ['Famous faces never lie', 0]],
        'Hands, letters, edges. Hunt the tells before you tap.', 'spot-pic'),
      _ch('Clue hunt', 'A photo of a smiling kid holding a puppy. One hand has seven fingers. The photo is\u2026',
        [['AI-made, most likely', 1], ['Definitely real', 0]],
        'Hands are hard for robots. Count the fingers.', 'spot-pic'),
      _ch('Clue hunt', 'A shop sign in a photo reads \u201CSHOPP OPENN NOOW\u201D. That melts because\u2026',
        [['AI pictures garble letters', 1], ['The shop likes silly spelling', 0]],
        'Letters melt in AI pictures. Real signs spell.', 'spot-pic'),
      _judge('Judge', 'Score a friend\u2019s photo verdict.',
        'Friend\u2019s verdict: \u201CIt has bright colours, so it must be real.\u201D',
        [{ label: 'Used real clues', pass: false }, { label: 'Colours prove real', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'Colours prove nothing. Clues or it did not happen.', 'spot-pic'),
      _vo('Say it', 'Name one picture clue out loud.',
        'Hands, letters, edges. Your eyes are the detector.', 'spot-pic', 4)
    ] },
    { title: 'Words That Lie', artifact: { title: 'Smooth-words card', body: 'Empty smooth words are a tell. Verdict: {judged}' }, steps: [
      _demo('Demo', 'A \u201Creview\u201D of the game I wanted. Five stars. Read it closely.',
        'Pebble reads a five-star review out loud.',
        'The review: \u201CThis game is truly amazing in every way. It is fun and great and the best.\u201D',
        'Pebble counts the facts in it: zero. No level, no character, no moment.',
        [['Smooth, popular, and empty', 1], ['Five stars means facts', 0]],
        'Real reviews name real moments.', 'spot-text'),
      _ch('Spot it', 'Which line sounds written by a real kid?',
        [['Yesterday my hamster escaped and hid in my shoe!!', 1], ['Pets are wonderful companions for everyone always', 0]],
        'Real kids write real moments. Smooth lines say nothing.', 'spot-text'),
      _judge('Judge', 'Score these product page words.',
        'The most ultimate best toy ever, loved by everyone, perfect in all ways.',
        [{ label: 'Names one real detail', pass: false }, { label: 'Would fool a careful reader', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'All shine, no detail. Scrap the copy.', 'spot-text'),
      _vo('Say it', 'Say one clue that words might be AI-made.',
        'Smooth plus empty equals suspicious.', 'spot-text', 4)
    ] },
    { title: 'Voices That Lie', artifact: { title: 'Family secret word', body: 'Our family secret word plan: {made}. Only real family knows it.' }, steps: [
      _demo('Demo', 'A voice note \u201Cfrom Mum\u201D asked for gift cards, fast and secret.',
        'Pebble plays a suspicious voice note.',
        'The voice: \u201CIt is Mum. Buy two gift cards and send the codes. Do not tell Dad.\u201D',
        'Pebble asks: \u201CWhat is our family secret word?\u201D The voice goes silent.',
        [['The copy knew the voice, not the secret', 1], ['Urgent means obey fast', 0]],
        'Urgent plus secret plus money: stop and check, always.', 'spot-voice'),
      _ch('Your move', 'A strange call says gran is in trouble and needs gift cards. Best move?',
        [['Hang up and tell a grown-up', 1], ['Buy the cards quietly', 0]],
        'Real emergencies survive a hang-up and a check.', 'spot-voice'),
      _make('Secret word', 'Pick your family secret word. Silly beats serious: it has to stick.',
        [{ h: 'Secret word', mode: 'one', min: 1, picks: [
          { t: 'Pineapple socks', good: 1 }, { t: 'Captain Pickle', good: 1 },
          { t: 'Noodle hat', good: 1 }, { t: 'Banana phone', good: 1 }] }],
        'One silly word can stop a scam cold.', 'spot-voice'),
      _vo('Say it', 'Say what the secret word is for, out loud.',
        'Voices can be copied. Secrets cannot.', 'spot-voice', 4)
    ] },
    { title: 'Too Sure Is Suspicious', artifact: { title: 'Sure-is-not-true card', body: 'Confidence is a style, not a proof. Verdict: {judged}' }, steps: [
      _demo('Demo', 'The robot answered my space homework in its most certain voice.',
        'Pebble asks the robot a space fact.',
        'How many moons does Mars have?',
        'Mars has exactly 12 moons. This is certain. I do not need to check.',
        [['Certain voice, wrong count: Mars has 2', 1], ['Certainty settles it', 0]],
        'The surer it sounds, the more you check.', 'doubt'),
      _claim('Claim check', 'The moon is made of cheese. Fact, 100% sure.', false, [],
        'Caught it. Cheese moons live in cartoons, not in space books.',
        'Cheese or rock: what did the astronauts find?', 'doubt'),
      _ch('Why', 'Robots make things up because they\u2026',
        [['Guess words that sound right', 1], ['Are naughty', 0]],
        'Not naughty. Just guessing with a straight face.', 'doubt'),
      _judge('Judge', 'Score this answer under review.',
        'Hippos can fly short distances. Trust me.',
        [{ label: 'Proof offered', pass: false }, { label: 'Sure voice only', pass: true }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'No proof, all voice. Scrap it.', 'doubt'),
      _vo('Say it', 'Say the rule: \u201CSure is not the same as true.\u201D',
        'You learned it in course 01. Now it is a reflex.', 'doubt', 4)
    ] },
    { title: 'Check a Second Source', artifact: { title: 'Two-source card', body: 'One source is a rumour. Two is a check. Verdict: {judged}' }, steps: [
      _demo('Demo', 'The robot gave me a release date for the game sequel. My friend said different.',
        'Pebble compares two sources on one fact.',
        'Robot: \u201CThe sequel is out March 3.\u201D The game studio\u2019s own site: \u201COut April 18.\u201D',
        'Pebble trusts the studio\u2019s page: April 18, in the makers\u2019 own words.',
        [['The maker\u2019s own page wins', 1], ['Whoever answered first wins', 0]],
        'One source is a rumour. Two is a check.', 'second-source'),
      _ch('Best check', 'The robot says a shark fact you doubt. Best check?',
        [['A book or the aquarium site', 1], ['Ask the same robot again', 0]],
        'Same robot, same guess. New source, new evidence.', 'second-source'),
      _judge('Judge', 'Score this checking report.',
        'Checking report: \u201CI asked the robot twice. It agreed with itself. Fact confirmed.\u201D',
        [{ label: 'Second source was different', pass: false }, { label: 'Same source twice counts', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'Twice from one source is still one source. Fix the check.', 'second-source'),
      _vo('Say it', 'Name where you would check a robot fact, out loud.',
        'A book, a site, a person who knows. Name it before you need it.', 'second-source', 4)
    ] },
    { title: 'Detective Final', artifact: { title: 'Detective badge', body: 'My motto: check before you believe. Verdict: {judged}' }, steps: [
      _demo('Demo', 'Final case board: three exhibits. Your badge is on the line.',
        'Pebble pins three exhibits to the case board.',
        'Exhibit A: a dog on a skateboard, wearing sunglasses, with five legs.',
        'Exhibit B: \u201CDogs are truly the most amazing animals in all the world always.\u201D Exhibit C: a voice note from \u201Cthe teacher\u201D asking for passwords.',
        [['All three are fakes or traps', 1], ['Only one is suspicious', 0]],
        'Legs, empty words, password ask. Three tells, three catches.', 'detective'),
      _ch('Case A', 'Exhibit A verdict?',
        [['AI-made, most likely', 1], ['Normal dog', 0]],
        'Five legs. Case closed.', 'detective'),
      _ch('Case C', 'Exhibit C verdict?',
        [['A trap: teachers never ask passwords', 1], ['Hand it over, it sounded official', 0]],
        'Official voices can be copied. Passwords stay yours.', 'detective'),
      _judge('Judge', 'Score this detective motto entry.',
        'Believe fast, share faster.',
        [{ label: 'Fits the detective rules', pass: false }, { label: 'Keeps people safe', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'Backwards on both counts. Scrap the motto.', 'detective'),
      _vo('Say it', 'Say the motto out loud: \u201CCheck before you believe.\u201D',
        'Badge earned. Course 05 done.', 'detective', 4)
    ] }
  ]
},
/* ================= 06 · Run an AI Team (10+) =================
   The capstone: the kid picks a real project, breaks it into
   steps, directs researcher/writer/checker, judges every
   hand-off, and ships a real artifact into the Showcase. */
{
  id: 'team', title: 'Run an AI Team', short: 'Run an AI Team', tag: 'AI',
  statLabel: 'Projects shipped',
  bubbleDone: 'Director certified. Your team shipped real work.',
  skillsBuilt: ['Choosing a real project', 'Breaking work into steps', 'Directing AI roles', 'Judging hand-offs', 'Shipping'],
  praise: 'They direct AI like a studio: steps, roles, checks, and a shipped project at the end.',
  sessions: [
    { title: 'Start With YOUR Idea', artifact: { title: 'My project card', body: 'My project: {made}' }, steps: [
      _demo('Demo', 'Two game pitches. One is the robot\u2019s. One is mine. Guess which one bores me.',
        'Pebble pitches two game ideas.',
        'Robot pitch: \u201CA game about a hero who saves a kingdom.\u201D Pebble pitch: \u201CA game where you run a pet-sitting business and the pets keep escaping.\u201D',
        'The robot pitch could be any game ever. Yours has a job, a problem, and chaos.',
        [['Your idea has the specific spark', 1], ['Generic is safer', 0]],
        'Ideas are the crown jewels. Yours come first.', 'idea-first'),
      _make('My project', 'Choose the real project your team ships in this course.',
        [{ h: 'My project', mode: 'one', min: 1, picks: [
          { t: 'A playable game other kids can play', good: 1, set: 'project' },
          { t: 'A micro-business: lemonade, pet-sitting or flyers', good: 1, set: 'project' },
          { t: 'Comic series, issue 1', good: 1, set: 'project' },
          { t: 'A family trip day, planned for real', good: 1, set: 'project' }] }],
        'Pick the one you would show off. That is the project.', 'idea-first'),
      _judge('Judge', 'Score this project pitch from the robot.',
        'A nice project about things. It will be good.',
        [{ label: 'A real person could use it', pass: false }, { label: 'You could photograph the result', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 0, 'fixed'], ['Scrap it', 1, 'kept']],
        'Nothing to use, nothing to photograph. Scrap it.', 'idea-first'),
      _vo('Say it', 'Pitch your project out loud in one line: what it is, who it is for.',
        'One line, real people. Director energy.', 'idea-first', 4)
    ] },
    { title: 'Break It Into Steps', artifact: { title: 'Project plan card', body: 'Plan for {project}: {made}' }, steps: [
      _demo('Demo', 'I told the team \u201Cmake the whole project now.\u201D Watch the mush.',
        'Pebble gives the team one giant order.',
        'Team: do everything, all at once, go.',
        'Output: a half-game, half-poster, with prices from the comic and rules from the trip.',
        [['No steps, no order: mush', 1], ['Teams love chaos', 0]],
        'Directors cut big jobs into steps, in order.', 'plan-steps'),
      _ch('Order', 'First step for any project?',
        [['Decide what done looks like', 1], ['Ask for everything at once', 0]],
        'Done first. Then steps that reach it.', 'plan-steps'),
      _ch('Order', 'The checker works\u2026',
        [['After the writer, before shipping', 1], ['Never, trust the draft', 0]],
        'Check sits between making and shipping. Always.', 'plan-steps'),
      _make('Step plan', 'Build the step plan for your project.',
        [{ h: 'My steps, in order', mode: 'many', min: 3, picks: [
          { t: 'Decide what done looks like', good: 1 }, { t: 'Researcher finds true facts', good: 1 },
          { t: 'Writer makes the draft', good: 1 }, { t: 'Checker tests it', good: 1 },
          { t: 'I judge, then ship', good: 1 }] }],
        'Five steps, one direction. That is a plan.', 'plan-steps'),
      _vo('Say it', 'Say your steps out loud, in order, like a director.',
        'If you can say the plan, you can run it.', 'plan-steps', 4)
    ] },
    { title: 'Direct Each Role', artifact: { title: 'Team orders card', body: 'Orders I wrote: {made}' }, steps: [
      _demo('Demo', 'Meet the team: researcher, writer, checker. One robot doing all three skipped the checking.',
        'Pebble watches an all-in-one robot ship a poster.',
        'The poster: \u201CPet sitting: $100 an hour, we watch 40 dogs at once.\u201D',
        'No researcher priced it. No checker counted it. It shipped anyway.',
        [['Missing roles, missing checks', 1], ['One robot is always faster', 0]],
        'Roles exist so nothing skips its check.', 'team-director'),
      _make('Orders', 'Write the orders for each role on your project.',
        [{ h: 'Researcher: find', mode: 'one', min: 1, picks: [
          { t: 'Real prices and facts', good: 1 }, { t: 'Real places and times', good: 1 },
          { t: 'What players or customers want', good: 1 }] },
         { h: 'Writer: make', mode: 'one', min: 1, picks: [
          { t: 'The first draft', good: 1 }, { t: 'The words people read', good: 1 },
          { t: 'The rules, clearly', good: 1 }] },
         { h: 'Checker: test', mode: 'one', min: 1, picks: [
          { t: 'Every fact and price', good: 1 }, { t: 'Play it or read it cold', good: 1 },
          { t: 'The spelling and names', good: 1 }] }],
        'Find, make, test. Three roles, three orders.', 'team-director'),
      _judge('Judge', 'Score this hand-off from the writer.',
        'Trip plan visiting a museum on Monday. The museum is closed Mondays.',
        [{ label: 'Facts checked', pass: false }, { label: 'Ready for the family', pass: false }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'Closed on Mondays. The checker earns its keep.', 'team-director'),
      _vo('Say it', 'Give three orders out loud: researcher, writer, checker.',
        'Orders out loud sound like a studio. Because it is one.', 'team-director', 4)
    ] },
    { title: 'Judge the Hand-Offs', artifact: { title: 'Hand-off verdict card', body: 'Nothing ships unchecked. Verdict: {judged}' }, steps: [
      _demo('Demo', 'The writer handed me the business flyer. Price line: \u201CLemonade $2 a cup. 10 cups = $25.\u201D',
        'Pebble checks the flyer before it prints.',
        'The checker flags it: 10 \u00D7 $2 is $20.',
        'The flyer nearly shipped a lie to real customers.',
        [['Hand-offs get judged before they ship', 1], ['Small maths errors are fine on paper', 0]],
        'Every hand-off is a claim. Check it like one.', 'scorecard'),
      _judge('Judge', 'Score this game rules draft.',
        'Game rules draft: \u201CRoll a 7 to win. The dice has 6 sides.\u201D',
        [{ label: 'The game can be won', pass: false }, { label: 'Rules are clear', pass: true }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'Clear words, impossible game. Fix the win rule.', 'scorecard'),
      _judge('Judge', 'Score comic issue 1.',
        'Comic issue 1: same character, same hat, every panel. Speech bubbles short and funny.',
        [{ label: 'Characters stay consistent', pass: true }, { label: 'A reader gets it cold', pass: true }],
        [['Ship it', 1, 'shipped'], ['Fix it', 0, 'fixed'], ['Scrap it', 0, 'kept']],
        'Consistent and readable cold. That ships.', 'comic'),
      _vo('Say it', 'Say your hand-off rule: \u201CNothing ships unchecked.\u201D',
        'That rule is the difference between a draft and a product.', 'scorecard', 4)
    ] },
    { title: 'Fix and Polish', artifact: { title: 'Final draft card', body: 'Fixes I directed: {made}' }, steps: [
      _demo('Demo', 'First draft of the trip plan: great zoo, wrong day, no budget line.',
        'Pebble sends the draft back with a fix list.',
        'Fix list: swap the day, add prices, cut one stop.',
        'Draft 2 arrives: right day, prices in, one stop cut. It fits the day now.',
        [['Fixes are where the quality comes from', 1], ['First drafts are final', 0]],
        'Keep plus change: the director\u2019s formula.', 'revise'),
      _make('Fix list', 'Pick the fixes your project needs before it ships.',
        [{ h: 'My fixes', mode: 'many', min: 3, picks: [
          { t: 'Check every price', good: 1 }, { t: 'Cut the weakest part', good: 1 },
          { t: 'One part made funnier', good: 1 }, { t: 'Names and spelling checked', good: 1 },
          { t: 'Tested by someone cold', good: 1 }] }],
        'Prices, cuts, one laugh, names, a cold test. Ship shape.', 'revise'),
      _judge('Judge', 'Score this polish report.',
        'Polish report: \u201CI changed nothing. The draft was already perfect.\u201D',
        [{ label: 'Fixes were made', pass: false }, { label: 'Perfect is a claim to test', pass: true }],
        [['Ship it', 0, 'kept'], ['Fix it', 1, 'fixed'], ['Scrap it', 0, 'kept']],
        'Perfect is a claim, and claims get tested. Fix it.', 'revise'),
      _vo('Say it', 'Say one fix out loud: \u201CKeep\u2026 change\u2026\u201D',
        'Keep plus change. Say it like a director.', 'revise', 4)
    ] },
    { title: 'Ship It', artifact: { title: 'SHIPPED: my project', body: 'Shipped: {project}. Card: {made}' }, steps: [
      _demo('Demo', 'Ship day. The team waits for the director\u2019s call. That is you.',
        'Pebble reads the final package one last time.',
        'The final package: project finished, checked, fixed. One button left: ship.',
        'Pebble reads the scorecard one last time before calling it.',
        [['Ship when the checks pass, not before', 1], ['Ship whenever, hope is a plan', 0]],
        'Directors ship on evidence.', 'ship-it'),
      _make('Ship card', 'Assemble the shipping card for your project.',
        [{ h: 'Shipping card', mode: 'many', min: 3, picks: [
          { t: 'What it is, in one line', good: 1 }, { t: 'Who it is for', good: 1 },
          { t: 'How it was checked', good: 1 }, { t: 'Made with AI, directed by me', good: 1 }] }],
        'What, who, checked how, honest credit. A real shipping card.', 'own-it'),
      _judge('Judge', 'Final package review.',
        'Final package: steps done, facts checked, prices true, fixes in. Ready for real people.',
        [{ label: 'Ready for real people', pass: true }, { label: 'Credit is honest', pass: true }],
        [['Ship it', 1, 'shipped'], ['Fix it', 0, 'fixed'], ['Scrap it', 0, 'kept']],
        'Checks pass, credit honest. Ship it.', 'ship-it'),
      _vo('Say it', 'Announce it out loud like a director: \u201CWe shipped\u2026\u201D and name your project.',
        'Shipped. You ran an AI team and it made real work.', 'ship-it', 4)
    ] }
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
  meet: 'art/cover-meet.webp',
  boss: 'art/cover-ask.webp',
  brain: 'art/cover-brain.webp',
  check: 'art/cover-robot.webp',
  real: 'art/cover-real.webp',
  team: 'art/cover-team.webp'
};
/* v13: covers are composed FOR the centre crop — every character,
   bubble and key prop lives inside the central square safe zone
   (DESIGN-v13), so the square row crop is the centre crop for all
   six courses. The v11 per-course rescue positions are retired;
   the centre crop being correct everywhere is the proof of the
   composition rule. Detail heroes keep the full scene. */
const COVER_POS = { meet: '50%', boss: '50%', brain: '50%', check: '50%', real: '50%', team: '50%' };
function coverSVG(id) {
  return '<img class="cover-img" src="' + (COVER_ART[id] || '') + '" alt="" aria-hidden="true" draggable="false">';
}
function coverThumb(id) { return coverSVG(id); }
function motifSVG(id, px) { return coverThumb(id); }
const COURSE_DOT = { meet: '#4F46C8', boss: '#0F7A3E', brain: '#B85C00', check: '#C72A52', real: '#0E7C86', team: '#7A3FA0' };
const COURSE_EYEBROW = { AI: 'AI skills' };
const AI_PATH = ['meet', 'boss', 'brain', 'check', 'real', 'team'];
/* v14 gating (DESIGN-v14): Lucas read the six units as ONE
   course — he was right. The catalogue is 3 courses of 2 units
   each, ALL free at launch; future courses are the paid layer.
   PRO_COURSES is empty: no course or mission can lock. The
   paywall's remaining triggers are the home footer card, the
   parent Unlock Pro button and the v2 companion/brief gates. */
const FREE_COURSES = ['meet', 'boss', 'brain', 'check', 'real', 'team'];
const PRO_COURSES = [];
const GROUPS = [
  { id: 'start', title: 'Start With AI', units: ['meet', 'boss'], cover: 'meet', age: '7+' },
  { id: 'trust', title: 'Trust, But Check', units: ['brain', 'check'], cover: 'brain', age: '8+' },
  { id: 'make', title: 'Make Something Real', units: ['real', 'team'], cover: 'real', age: '8+' }
];
const groupOf = unitId => GROUPS.find(g => g.units.includes(unitId));
const groupUnits = g => g.units.map(id => COURSES.find(c => c.id === id));
function groupProg(g) {
  const us = groupUnits(g);
  const done = us.reduce((a, c) => a + courseProg(c.id).done, 0);
  const total = us.reduce((a, c) => a + c.sessions.length, 0);
  const unitsDone = us.filter(c => courseProg(c.id).done >= c.sessions.length).length;
  return { done, total, unitsDone, complete: unitsDone === us.length };
}
const freeCourses = () => FREE_COURSES.map(id => COURSES.find(c => c.id === id));
const proCourses = () => PRO_COURSES.map(id => COURSES.find(c => c.id === id));
const lockGlyph = px => '<svg viewBox="0 0 24 24" width="' + px + '" height="' + px + '" aria-hidden="true"><path d="M7 10 V8 a5 5 0 0 1 10 0 v2 M5 10 h14 v10 H5 Z" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
const courseTrack = c => 'ai';
const pathLevel = c => AI_PATH.indexOf(c.id) + 1;
const aiCourses = () => AI_PATH.map(id => COURSES.find(c => c.id === id));
/* v8 age bands (DESIGN-v8 §C): doing starts at 7, memory/evals at 8,
   directing a team at 10. Age band is catalogue metadata. */
const COURSE_AGE = { meet: '7+', boss: '7+', brain: '8+', check: '8+', real: '8+', team: '10+' };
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
  b.className = 'ccard cc-' + courseTrack(c) + (locked ? ' locked' : '') + (opts.parent ? ' pcourse-card' : '') + (opts.mini ? ' mini' : '') + (opts.compact ? ' crow' : '');
  b.id = (opts.parent ? 'pcourse-' : 'course-') + c.id;
  const pill = done ? '<span class="state-pill done">Done</span>'
    : locked ? '<span class="state-pill pro">Pro</span>'
    : p.done ? '<span class="state-pill active">Active</span>'
    : FREE_COURSES.includes(c.id) ? '<span class="state-pill free">Free</span>' : '<span class="state-pill pro">Pro</span>';
  const cue = opts.parent && !done ? '' : done ? (opts.parent ? 'Report &#8250;' : 'Review &#8250;') : locked ? 'Preview &#8250;' : p.done ? 'Resume &#8250;' : 'Start &#8250;';
  let meta = total + ' missions \u00B7 Ages ' + (COURSE_AGE[c.id] || '7+');
  if (opts.parent) {
    const sc = courseSkillCounts(c);
    if (sc.mastered) meta += ' &middot; ' + sc.mastered + ' mastered';
    if (sc.stuck) meta += ' &middot; ' + sc.stuck + ' stuck';
  }
  if (opts.compact) {
    /* v11 compact row (DESIGN-v11): the Mobbin-corpus catalogue
       anatomy — square cover thumb left, title right, spine
       medallion carries the state. v12 (DESIGN-v12): the meta
       line and the segbar pips leave the row — the harness
       word gate (<=35 by leaf-text counting) cannot carry a
       meta on every row, and the corpus progress pattern is a
       thin bar shown only once started. Mission counts and
       age bands live on the parent cards + course detail. */
    b.innerHTML =
      '<span class="crow-thumb" style="--cpos:' + (COVER_POS[c.id] || '50%') + '">' + coverSVG(c.id) + '</span>' +
      '<span class="cbody"><span class="crow-top"><span class="ctitle" data-user-content>' + esc(c.title) + '</span></span>' +
      (p.done ? '<span class="crow-bar' + (done ? ' done' : '') + '"><i style="width:' + Math.round(100 * p.done / total) + '%"></i></span>' : '') +
      '</span>';
  } else b.innerHTML =
    '<span class="ccard-eyebrow"><span class="cdot" style="background:' + (COURSE_DOT[c.id] || '#555B6E') + '"></span>' +
    (opts.parent ? '' : '<span class="ctag">' + (COURSE_EYEBROW[c.tag] || c.tag) + '</span>') + pill + '</span>' +
    '<span class="ccover">' + coverSVG(c.id) + '</span>' +
    '<span class="cbody"><span class="ctitle" data-user-content>' + esc(c.title) + '</span>' +
    '<span class="cmeta2" data-user-content>' + meta + '</span>' +
    '<span class="cfoot"><span class="segbar">' + segBar(p.done, total, done ? 'done' : 'on') + '</span>' +
    '<span class="ccount2">' + p.done + '/' + total + '</span>' +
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
  /* v14: the dash nodes count COURSES (3), not units. */
  const doneN = GROUPS.filter(g => groupProg(g).complete).length;
  const current = GROUPS.findIndex(g => !groupProg(g).complete);
  return GROUPS.map((g, i) => {
    const done = groupProg(g).complete;
    return '<span class="pnode' + (done ? ' done' : (i === current ? ' current' : '')) + '">' +
    (done ? '&#10003;' : (i === current ? (i + 1) : '')) + '</span>';
  }).join('<span class="plink"></span>');
}
/* v14 course card (DESIGN-v14): a course is a bigger object than
   a chapter — cover of the pair's first unit, title, one meta
   line, thin progress bar once started (v12 corpus pattern). */
function groupCard(g) {
  const p = groupProg(g);
  const b = document.createElement('button');
  b.className = 'ccard gcard' + (p.complete ? ' done' : '');
  b.id = 'course-' + g.id;
  b.innerHTML =
    '<span class="crow-thumb gthumb" style="--cpos:50%">' + coverSVG(g.cover) + '</span>' +
    '<span class="cbody"><span class="crow-top"><span class="ctitle" data-user-content>' + esc(g.title) + '</span></span>' +
    '<span class="gmeta" data-user-content>2 units, Ages ' + g.age + '</span>' +
    (p.done ? '<span class="crow-bar' + (p.complete ? ' done' : '') + '"><i style="width:' + Math.round(100 * p.done / p.total) + '%"></i></span>' : '') +
    '</span>';
  b.addEventListener('click', () => openCourse(g.id));
  return b;
}
function catalogueEl(opts) {
  const frag = document.createElement('div');
  /* v14 (DESIGN-v14): the home is a course catalogue. Slim
     header (count = courses, the catalogue's own unit), the 3
     course cards, and one honest footer card for the paid
     future — no invented course names or covers. */
  const head = document.createElement('div');
  head.className = 'path-head';
  const doneN = GROUPS.filter(g => groupProg(g).complete).length;
  head.innerHTML = '<span class="ph-lab">Courses</span>' +
    '<span class="ph-count">' + doneN + '/' + GROUPS.length + '</span>';
  frag.appendChild(head);
  const list = document.createElement('div');
  list.className = 'cat-list';
  GROUPS.forEach(g => list.appendChild(groupCard(g)));
  const more = document.createElement('button');
  more.className = 'more-pro';
  more.id = 'more-pro';
  more.innerHTML = '<span class="mp-lock">' + lockGlyph(16) + '</span><span class="mp-lab" data-user-content>More courses with Pro</span>';
  more.addEventListener('click', () => {
    pendingAction = () => { renderChildHome(); show('v-child'); };
    show('v-paywall');
  });
  list.appendChild(more);
  frag.appendChild(list);
  return frag;
}
function renderFirst() {
  /* DESIGN-v7/v11: the first screen IS the catalogue — slim AI
     Path header + connected spine of compact rows (no tag/pill
     chrome) holds the 35-word gate. */
  const slot = $('first-courses');
  if (!slot || typeof COURSES === 'undefined') return;
  slot.innerHTML = '';
  slot.appendChild(catalogueEl({}));
  refreshNewDots();
}
function trophySVG(px) {
  return '<svg viewBox="0 0 48 48" width="' + px + '" height="' + px + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M14 6 h20 v9 a10 10 0 0 1 -20 0 Z" fill="#fff"/><path d="M14 10 H7 a7 7 0 0 0 8 7 M34 10 h7 a7 7 0 0 1 -8 7" fill="none" stroke="#fff" stroke-width="3.5"/><rect x="21.5" y="24" width="5" height="7" fill="#fff"/><rect x="15" y="31" width="18" height="4.5" rx="2" fill="#fff"/><rect x="12" y="38" width="24" height="4" rx="2" fill="#fff"/></svg>';
}
function courseLocked(course) {
  if (store.get('pro', '')) return false;
  return PRO_COURSES.includes(course.id);
}
function sessionLocked(course, idx) {
  if (store.get('pro', '')) return false;
  return PRO_COURSES.includes(course.id);
}
function startCourseSession(course, idx) {
  const doStart = () => {
    const cs = course.sessions[idx];
    const steps = cs.steps.map((s, i) => ({ ...s, qIndex: i, pill: s.pill || ('Mission ' + (idx + 1)) }));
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
    /* v8: the sprint runs first as the mission's warm-up lap */
    startSprint(false, true);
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
    $('nextup-title').innerHTML = 'Mission ' + (nu.idx + 1) + ' &middot; ' + esc(nu.course.sessions[nu.idx].title);
    $('nextup-segs').innerHTML = segBar(p.done, nu.course.sessions.length, p.done >= nu.course.sessions.length ? 'done' : 'on');
    $('nextup-cta').textContent = hasHistory ? 'Continue' : 'Start';
    $('nextup').onclick = () => openCourse(nu.course.id, nu.idx);
  }
  $('btn-unlock').hidden = !!store.get('pro', '');
  const wrap = $('course-cards');
  wrap.innerHTML = '';
  wrap.appendChild(catalogueEl({}));
  renderFirst();
  renderShowcase();
  refreshNewDots();
}
function renderShowcase() {
  const zone = $('showcase-zone');
  if (!zone) return;
  const list = store.get('showcase', []);
  zone.hidden = !list.length;
  if (!list.length) return;
  $('show-count').textContent = list.length + ' kept';
  const rail = $('show-rail');
  rail.innerHTML = '';
  [...list].reverse().forEach(a => {
    const card = document.createElement('div');
    card.className = 'show-card';
    card.innerHTML = '<div class="sc-cover">' + coverSVG(a.courseId) + '<span class="sc-num">' + (AI_PATH.includes(a.courseId) ? '0' + (AI_PATH.indexOf(a.courseId) + 1) : '') + '</span></div>' +
      '<div class="sc-body"><span class="sc-title" data-user-content>' + esc(a.title) + '</span>' +
      '<span class="sc-line" data-user-content>' + esc(a.body) + '</span></div>';
    rail.appendChild(card);
  });
}
/* ---- path view (v14: the course, its 2 units as spine sections) ---- */
let pathCourse = null, pathSel = 0, pathGroup = null;
function openCourse(id, selIdx) {
  /* Accepts a course (group) id or a unit id; a unit id resolves
     to its course with that unit selected. */
  let g = GROUPS.find(x => x.id === id);
  let unit = null;
  if (!g) { unit = COURSES.find(c => c.id === id); g = unit ? groupOf(unit.id) : null; }
  if (!g) return;
  pathGroup = g;
  const us = groupUnits(g);
  if (!unit) {
    unit = us.find(c => courseProg(c.id).done < c.sessions.length) || us[us.length - 1];
  }
  pathCourse = unit;
  const p = courseProg(unit.id);
  pathSel = Math.min(selIdx != null ? selIdx : p.done, unit.sessions.length - 1);
  renderPath();
  show('v-course');
  requestAnimationFrame(() => {
    const cur = document.querySelector('#path-nodes .srow.current, #path-nodes .srow.stuckn');
    if (cur) cur.scrollIntoView({ block: 'center' });
  });
}
function renderPath() {
  const g = pathGroup, c = pathCourse;
  const gp = groupProg(g);
  const us = groupUnits(g);
  $('course-cover').innerHTML = coverSVG(g.cover);
  $('course-eyebrow').textContent = 'Course ' + (GROUPS.indexOf(g) + 1) + ' of ' + GROUPS.length;
  $('v-course').dataset.track = 'ai';
  $('course-title').textContent = g.title;
  $('course-count').textContent = gp.done + '/' + gp.total + ' done';
  $('course-pbar').style.width = Math.round(100 * gp.done / gp.total) + '%';
  const skills = [...new Set(us.flatMap(u => u.skillsBuilt))];
  $('course-skills').innerHTML = skills.map(s => '<span class="spill skillpill" data-user-content>' + esc(s) + '</span>').join('');
  $('lessons-note').textContent = gp.done ? gp.done + '/' + gp.total + ' done' : 'Free';
  setPip($('pip-course'), 'idle', 28);
  const wrap = $('path-nodes');
  wrap.innerHTML = '';
  us.forEach((u, ui) => {
    const up = courseProg(u.id);
    const uhead = document.createElement('div');
    uhead.className = 'urow-head' + (u.id === c.id ? ' sel' : '');
    uhead.innerHTML = '<span class="lvl-med umed">' + (up.done >= u.sessions.length ? '&#10003;' : (ui + 1)) + '</span>' +
      '<span class="uhead-mid"><span class="uhead-title" data-user-content>' + esc(u.title) + '</span>' +
      '<span class="uhead-count">' + up.done + '/' + u.sessions.length + '</span></span>';
    wrap.appendChild(uhead);
    u.sessions.forEach((s, i) => {
      const row = document.createElement('button');
      const state = up.sessState[i];
      let cls, glyph, badge = '';
      if (i < up.done) {
        cls = state === 'solo' ? 'done' : 'help'; glyph = '&#10003;';
        badge = '<span class="sbadge done">Done</span>';
      } else if (i === up.done) {
        const stuckHere = topStuckSkill() && s.steps.some(st => st.skill === topStuckSkill());
        cls = stuckHere ? 'stuckn' : 'current'; glyph = String(i + 1);
        badge = '<span class="sbadge next">' + (stuckHere ? 'Again' : 'Next') + '</span>';
        if (i === 0 && up.done === 0) badge = '<span class="sbadge free">Free</span>';
      } else { cls = 'upcoming'; glyph = String(i + 1); }
      row.className = 'srow ' + cls + (u.id === c.id && i === pathSel ? ' sel' : '');
      row.dataset.i = i;
      row.dataset.unit = u.id;
      row.setAttribute('aria-label', 'Mission ' + (i + 1));
      row.innerHTML = '<span class="snode">' + glyph + '</span><span class="stitle" data-user-content>' + esc(s.title) + '</span>' + badge;
      row.addEventListener('click', () => { pathCourse = u; pathSel = i; renderPath(); });
      wrap.appendChild(row);
    });
    const complete = up.done >= u.sessions.length;
    const trow = document.createElement('button');
    trow.className = 'srow trophy-row' + (complete ? ' gold' : '');
    if (ui === 0) trow.id = 'path-trophy';
    trow.dataset.unit = u.id;
    trow.setAttribute('aria-label', 'Unit trophy');
    trow.innerHTML = '<span class="snode trophy">' + trophySVG(18) + '</span><span class="stitle">' + (complete ? 'View trophy' : 'Unit trophy') + '</span>' + (complete ? '<span class="sbadge done">Done</span>' : '');
    trow.addEventListener('click', () => {
      if (complete) { const rep = store.get('history', []).find(e => e.kind === 'course' && e.courseId === u.id); if (rep) { renderComplete(u, rep); show('v-complete'); } }
      else status('Finish every session first.');
    });
    wrap.appendChild(trow);
  });
  renderLaunch();
}
function renderLaunch() {
  const c = pathCourse, p = courseProg(c.id);
  const i = pathSel, s = c.sessions[i];
  $('launch-meta').textContent = 'Mission ' + (i + 1) + ' · 10 min';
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
    t: Date.now(), kind: 'course', courseId: c.id, title: c.title, seen: false,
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
  /* v14: the v10 Brain-completion Pro offer is removed — with all
     3 courses free there is nothing to offer at that moment. The
     paywall is reached from the home footer card and the parent
     Unlock Pro button only (plus the v2 companion/brief gates). */
  $('btn-comp-next').textContent = 'Pick next course';
  $('btn-comp-next').onclick = () => { renderChildHome(); show('v-child'); };
  $('btn-comp-report').onclick = () => { if (lastCourseReport) { renderReport(lastCourseReport); show('v-report'); } };
}
function renderReport(rep) {
  lastCourseReport = rep;
  const c = COURSES.find(x => x.id === rep.courseId);
  $('rep-motif').innerHTML = c ? motifSVG(c.id, 42) : '';
  $('rep-title').textContent = rep.title;
  $('rep-sub').textContent = rep.sessions + ' missions · Course report';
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
    const all = store.get('showcase', []);
    const mine = all.filter(a => a.courseId === c.id);
    $('show-covers').hidden = !pathDone;
    if (pathDone) $('show-covers').innerHTML = aiList.map(x => '<span class="show-cover">' + coverThumb(x.id) + '</span>').join('');
    const rows = $('show-rows');
    rows.innerHTML = '';
    if (mine.length) {
      for (const a of mine) {
        const d = document.createElement('div');
        d.className = 'show-row';
        d.innerHTML = '<span class="sr-cover">' + coverSVG(a.courseId) + '</span>' +
          '<span class="sr-mid"><span class="sr-title" data-user-content>' + esc(a.title) + '</span>' +
          '<span class="sr-line" data-user-content>' + esc(a.body) + '</span></span>' +
          '<span class="stamp ' + a.stamp + '">' + (a.stamp === 'shipped' ? 'Shipped' : a.stamp === 'fixed' ? 'Fixed' : 'Kept') + '</span>' +
          '<span class="sr-date">' + new Date(a.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + '</span>';
        rows.appendChild(d);
      }
      $('show-line').textContent = pathDone ? 'All ' + aiList.length + ' AI levels finished. Every mission left something here.' : '';
    } else {
      rows.innerHTML = '<div class="show-empty">First artifact after Mission 01</div>';
      $('show-line').textContent = all.length ? all.length + ' kept in other courses.' : '';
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
  $('pcourses-total').textContent = doneTotal + '/' + total + ' missions' + (masteredTotal ? ' \u00B7 ' + masteredTotal + ' mastered' : '');
  const pro = !!store.get('pro', '');
  const ub = $('btn-unlock-all');
  ub.textContent = pro ? 'Latest report' : 'Unlock Pro';
  ub.onclick = () => {
    if (!pro) { pendingAction = () => { renderPCourses(); show('v-pcourses'); }; show('v-paywall'); return; }
    const rep = store.get('history', []).find(e => e.kind === 'course');
    if (rep) { renderReport(rep); show('v-report'); }
    else status('No course finished yet.');
  };
  const list = $('pcourse-list');
  list.innerHTML = '';
  /* v14: parent courses group by the 3 courses; each section
     carries its 2 unit cards with full meta (ages live here). */
  for (const g of GROUPS) {
    const sec = document.createElement('div');
    sec.className = 'pcourse-group ai';
    const gp = groupProg(g);
    sec.innerHTML = '<div class="path-strip"><span class="sticker sticker-volt">' + esc(g.title) + '</span><span class="ps-count">' + gp.done + '/' + gp.total + '</span></div>';
    for (const c of groupUnits(g)) sec.appendChild(courseCard(c, { parent: true }));
    list.appendChild(sec);
  }
}
function renderPaywallGrid() {
  $('pw-grid').innerHTML = COURSES.map(c =>
    '<div class="pw-cell">' + coverThumb(c.id) + '</div>').join('');
  const pn = $('pw-path-nodes');
  if (pn) pn.innerHTML = pathNodesHTML();
}
/* ================= wiring ================= */
setPip($('pip-hero'), 'idle', 72);
setPip($('pip-child'), 'idle', 56);
renderFirst();
$('btn-first-parent').addEventListener('click', () => { renderParentDash(); show('v-parent'); });
$('dash-courses-all').addEventListener('click', () => show('v-pcourses'));
$('dash-history-go').addEventListener('click', () => { renderTonight(); show('v-tonight'); });
$('dash-skills-go').addEventListener('click', () => {
  const s = store.get('history', []).find(e => e.kind === 'session');
  if (s) { markSeen(s.t); renderSummary(s); show('v-summary'); }
  else { renderSampleSummary(); show('v-summary'); }
});
$('btn-sit').addEventListener('click', () => show('v-child'));
/* v12: the whole tonight strip is the tap target (corpus pattern
   for daily-action strips); clicks on the button itself keep
   their own handler. */
$('tonight-card').addEventListener('click', e => { if (!e.target.closest('#btn-sit')) $('btn-sit').click(); });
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
      if (s) { markSeen(s.t); renderSummary(s); show('v-summary'); }
      else status('No session yet tonight.');
    }
  });
}
/* child starts */
$('btn-photo').addEventListener('click', () => { photoTarget = 'child'; $('file-cam').click(); });
$('btn-pick').addEventListener('click', () => { photoTarget = 'child'; $('file-pick').click(); });
$('tile-sample').addEventListener('click', () => startSession(SAMPLES.fractions, 'Sample'));
/* v8: the make step's Keep button lives outside the step renderers */
$('btn-made').addEventListener('click', () => {
  const step = S && S.steps[run.idx];
  if (!step || step.type !== 'make') return;
  run.made = step._parts || [];
  /* v9: the Me File is a real store the engine reads (DESIGN-v9 §A2).
     Brain missions 1 (build) and 6 (v2) write it; nothing else does. */
  if (S.course && S.course.id === 'brain' && (S.course.idx === 0 || S.course.idx === 5)) {
    store.set('mefile', (step._parts || []).slice(0, 8));
  }
  markQ(stepQ(step), run.wrongs > 0);
  skillRec(step.skill, run.wrongs > 0 ? 'ok' : 'right');
  celebrateThen(advance);
});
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
