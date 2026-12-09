const KEY = 'pocketpet.v1';
// Points lost per second while awake: a full bar lasts ~40 / 50 / 60 minutes.
const RATE = { hunger: 100 / 2400, happiness: 100 / 3000, energy: 100 / 3600 };
/* Each pet has an "image" field. Pasting an image URL there replaces the generated art;
   if the link fails to load, the built-in drawn pet (sym) is shown instead. */
const PETS = {
  cat: { sym: '#sym-cat', image: 'https://png.pngtree.com/png-vector/20240620/ourmid/pngtree-3d-cartoon-cute-cat-illustration-png-image_12812402.png' },
  dog: { sym: '#sym-dog', image: 'https://png.pngtree.com/png-vector/20240831/ourmid/pngtree-cute-dog-3d-images-png-image_13688476.png' },
};
const MOODS = { happy: ['😄', 'Happy'], okay: ['🙂', 'Okay'], sad: ['😢', 'Lonely'], hungry: ['🍖', 'Hungry'], tired: ['😴', 'Tired'], sleep: ['💤', 'Asleep'], eat: ['😋', 'Munching'], play: ['🤩', 'Playful'] };
const $ = (id) => document.getElementById(id);
const clamp = (v) => Math.max(0, Math.min(100, v));

let pet = load();
let tempMood = null, tempTimer, msg = '', msgTimer, shownMood = null;

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(pet)); } catch {}
}

/* ---------- faces ---------- */
const ink = '#2a1745';
const line = (d) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/>`;
const dot = (x, y, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}"/><circle cx="${x + 2}" cy="${y - 2}" r="2.2" fill="#fff"/>`;
const nose = '<path d="M95 112 L105 112 L100 118 Z" fill="#c2415f"/>';
const smile = `<path d="M78 124 Q100 152 122 124 Z" fill="${ink}"/><path d="M90 136 Q100 144 110 136 Q100 130 90 136Z" fill="#ff7a9c"/>`;

const FACES = {
  happy: line('M58 98 Q70 82 82 98') + line('M118 98 Q130 82 142 98') + nose + smile,
  okay: dot(70, 98) + dot(130, 98) + nose + line('M88 128 Q100 134 112 128'),
  sad: dot(70, 102) + dot(130, 102) + line('M56 84 L82 92') + line('M144 84 L118 92') + nose +
    line('M86 138 Q100 122 114 138') + '<path d="M72 114 q-6 11 0 15 q6-4 0-15" fill="#6ad4ff"/>',
  hungry: dot(70, 98, 10) + dot(130, 98, 10) + nose +
    `<ellipse cx="100" cy="134" rx="10" ry="13" fill="${ink}"/><path d="M110 142 q5 11 0 15 q-5-4 0-15" fill="#6ad4ff"/>`,
  tired: line('M58 100 L82 100') + line('M118 100 L142 100') + nose + `<ellipse cx="100" cy="132" rx="8" ry="5" fill="${ink}"/>`,
  sleep: line('M58 96 Q70 108 82 96') + line('M118 96 Q130 108 142 96') + nose + line('M90 130 Q100 136 110 130') +
    '<text class="zzz" x="140" y="62" font-size="26">z</text><text class="zzz" x="156" y="42" font-size="20">z</text>',
  eat: line('M58 98 Q70 84 82 98') + line('M118 98 Q130 84 142 98') + nose +
    `<ellipse class="chew" cx="100" cy="132" rx="13" ry="10" fill="${ink}"/>`,
  play: '<text x="70" y="110" font-size="30" text-anchor="middle" fill="#ffd84d">★</text>' +
    '<text x="130" y="110" font-size="30" text-anchor="middle" fill="#ffd84d">★</text>' + nose + smile,
};

const STATUS = {
  happy: (n) => `${n} is thrilled! 😄`,
  okay: (n) => `${n} is doing fine.`,
  sad: (n) => `${n} feels lonely. Play together?`,
  hungry: (n) => `${n}'s tummy is rumbling! 🍖`,
  tired: (n) => `${n} is worn out. Time for a nap?`,
  sleep: (n) => `${n} is asleep… 💤`,
  eat: (n) => `Nom nom nom!`,
  play: (n) => `${n} loves this!`,
};

function mood() {
  if (tempMood) return tempMood;
  if (pet.sleeping) return 'sleep';
  const { hunger: h, happiness: p, energy: e } = pet;
  const m = Math.min(h, p, e);
  if (m < 25) return m === h ? 'hungry' : m === e ? 'tired' : 'sad';
  return (h + p + e) / 3 > 70 ? 'happy' : 'okay';
}

/* ---------- time ---------- */
function step(dt) {
  if (pet.sleeping) {
    pet.energy = clamp(pet.energy + dt * (100 / 600));
    pet.hunger = clamp(pet.hunger - dt * RATE.hunger * 0.5);
    pet.happiness = clamp(pet.happiness - dt * RATE.happiness * 0.3);
    if (pet.energy >= 100) { pet.sleeping = false; say(`${pet.name} woke up refreshed!`); }
  } else {
    pet.hunger = clamp(pet.hunger - dt * RATE.hunger);
    pet.happiness = clamp(pet.happiness - dt * RATE.happiness * (pet.hunger < 20 ? 2 : 1));
    pet.energy = clamp(pet.energy - dt * RATE.energy);
    if (pet.energy <= 0) { pet.sleeping = true; say(`${pet.name} was so tired, it dozed off.`); }
  }
}

function tick() {
  if (!pet) return;
  const now = Date.now();
  let dt = Math.max(0, (now - pet.last) / 1000);
  pet.last = now;
  dt = Math.min(dt, 8 * 3600);
  if (dt > 120) dt *= 0.5; // be gentle on time spent away
  step(dt);
  save();
  render();
}

/* ---------- actions ---------- */
function say(text, ms = 2600) {
  msg = text;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { msg = ''; render(); }, ms);
}
function react(m, emoji) {
  tempMood = m;
  clearTimeout(tempTimer);
  tempTimer = setTimeout(() => { tempMood = null; render(); }, 1700);
  burst(emoji);
}
function burst(emoji) {
  const el = document.createElement('span');
  el.className = 'float';
  el.textContent = emoji;
  el.style.left = 30 + Math.random() * 40 + '%';
  el.addEventListener('animationend', () => el.remove());
  $('stage').appendChild(el);
}

function feed() {
  if (pet.sleeping) return say(`Shh, ${pet.name} is sleeping.`);
  if (pet.hunger >= 95) return say(`${pet.name} is too full!`);
  pet.hunger = clamp(pet.hunger + 25);
  pet.happiness = clamp(pet.happiness + 3);
  react('eat', '🍖'); say('Yum!');
  tick();
}
function play() {
  if (pet.sleeping) return say(`Shh, ${pet.name} is sleeping.`);
  if (pet.energy < 15) return say(`${pet.name} is too tired to play.`);
  pet.happiness = clamp(pet.happiness + 22);
  pet.energy = clamp(pet.energy - 10);
  pet.hunger = clamp(pet.hunger - 6);
  react('play', '⭐'); say('Wheee!');
  tick();
}
function toggleSleep() {
  pet.sleeping = !pet.sleeping;
  tempMood = null;
  say(pet.sleeping ? 'Sweet dreams…' : `${pet.name} is awake!`);
  tick();
}

/* ---------- rendering ---------- */
function setStat(id, v) {
  const el = $(id);
  el.querySelector('i').style.width = v + '%';
  el.querySelector('b').textContent = Math.round(v);
  el.classList.toggle('low', v < 25);
}
let shownKind = null;
function setArt() {
  const kind = PETS[pet.kind] ? pet.kind : 'cat';
  if (kind === shownKind) return;
  shownKind = kind;
  $('art').setAttribute('href', PETS[kind].sym);
  const img = $('petImg'), stage = $('stage');
  stage.classList.remove('has-img'); img.hidden = true;
  img.onload = () => { if (shownKind === kind) { img.hidden = false; stage.classList.add('has-img'); } };
  img.onerror = () => { img.hidden = true; stage.classList.remove('has-img'); };
  if (PETS[kind].image) img.src = PETS[kind].image;
}
function render() {
  if (!pet) return;
  const m = mood();
  if (m !== shownMood) { $('face').innerHTML = FACES[m]; shownMood = m; }
  $('pet').classList.toggle('sleeping', pet.sleeping);
  $('petImg').classList.toggle('sleeping', pet.sleeping);
  setArt();
  $('moodBadge').textContent = MOODS[m][0];
  $('moodChip').textContent = MOODS[m][1];
  $('together').textContent = 'Day ' + (Math.floor((Date.now() - pet.born) / 864e5) + 1);
  $('petName').textContent = pet.name;
  $('status').textContent = msg || STATUS[m](pet.name);
  setStat('s-hunger', pet.hunger);
  setStat('s-happiness', pet.happiness);
  setStat('s-energy', pet.energy);
  $('feed').disabled = $('play').disabled = pet.sleeping;
  $('sleep').querySelector('em').textContent = pet.sleeping ? 'Wake up' : 'Sleep';
  $('sleep').querySelector('span').textContent = pet.sleeping ? '☀️' : '🌙';
}

function show() {
  if (pet) { if (!pet.kind) pet.kind = 'cat'; if (!pet.born) pet.born = pet.last || Date.now(); }
  shownKind = null;
  $('setup').hidden = !!pet;
  $('game').hidden = !pet;
  shownMood = null;
  render();
}

/* ---------- events ---------- */
$('setupForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('nameInput').value.trim().slice(0, 14);
  const err = $('formError');
  if (!name) { err.textContent = 'Please give your pet a name first.'; err.hidden = false; $('nameInput').focus(); return; }
  err.hidden = true;
  const kind = (document.querySelector('input[name=kind]:checked') || {}).value || 'cat';
  pet = { kind, born: Date.now(), name, hunger: 80, happiness: 80, energy: 80, sleeping: false, last: Date.now() };
  save();
  show();
  say(`Hi, I'm ${name}!`);
});
$('feed').addEventListener('click', feed);
$('play').addEventListener('click', play);
$('sleep').addEventListener('click', toggleSleep);
$('petName').addEventListener('click', () => {
  const n = (prompt('Rename your pet:', pet.name) || '').trim().slice(0, 14);
  if (n) { pet.name = n; save(); render(); }
});
$('reset').addEventListener('click', () => {
  if (!pet || confirm(`Say goodbye to ${pet.name} and hatch a new pet?`)) {
    try { localStorage.removeItem(KEY); } catch {}
    pet = null;
    $('nameInput').value = '';
    show();
  }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
window.addEventListener('pagehide', save);

show();
tick();
setInterval(tick, 1000);

document.querySelectorAll('.thumb img').forEach((im) => { im.addEventListener('error', () => im.remove()); });
