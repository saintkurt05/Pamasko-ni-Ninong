import { giftBox, giftColors, parol, streetLights, village } from './art.js';
import { createAudio } from './audio.js';
import { createFx } from './fx.js';
import { prettyMobile, validateSubmission } from './validate.js';

const $ = (id) => document.getElementById(id);
const gsap = window.gsap;
gsap.ticker.lagSmoothing(0); // on slow phones, skip frames instead of stretching the animation
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const token = location.pathname.split('/')[2] ?? '';
const fx = createFx($('fx'), calm);
const audio = createAudio();
const peso = (centavos) => '₱' + (centavos / 100).toLocaleString('en-PH', { minimumFractionDigits: centavos % 100 ? 2 : 0, maximumFractionDigits: 2 });

/** Lets confetti fly over the page, then moves the snow behind the text so it stays readable. */
let readingTimer;
function celebrate(x, y, count) {
  document.body.classList.remove('reading');
  clearTimeout(readingTimer);
  readingTimer = setTimeout(() => document.body.classList.toggle('reading', !$('scene-result').hidden), 4500);
  if (count) fx.confetti(x, y, count);
}

let gift;
let clockOffset = 0;
let timer;
let revealed = false; // the amount animation has played
let pending;          // validated form values waiting for confirmation

// ---------- Loading ----------

async function call(path = '', options) {
  const res = await fetch(`/api/gift/${encodeURIComponent(token)}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Nagka-problema.'), { status: res.status, fields: data.fields });
  return data;
}

function setGift(data) {
  gift = data;
  clockOffset = data.serverNow - Date.now();
}

function show(id) {
  document.body.classList.toggle('at-result', id === 'scene-result');
  celebrate();
  for (const s of document.querySelectorAll('.scene')) s.hidden = s.id !== id;
  $('loading').hidden = true;
  scrollTo(0, 0);
}

async function boot() {
  try {
    setGift(await call());
  } catch (err) {
    const gone = err.status === 404;
    $('error-title').textContent = gone ? 'Hindi na gumagana ang link na ito' : 'Hindi mabuksan ang pamasko';
    $('error-text').textContent = gone ? 'Humingi ng bagong link sa nagpadala nito sa’yo.' : 'Tingnan ang internet connection, tapos subukan ulit.';
    $('retry').hidden = gone;
    show('scene-error');
    return;
  }
  document.title = `Pamasko ni ${gift.giver}`;
  $('title').textContent = `Pamasko ni ${gift.giver}`;
  $('childName').value ||= gift.name;
  entrance();
}

// ---------- Scene 1: entrance ----------

function entrance() {
  show('scene-entrance');
  $('parol').innerHTML = parol();
  $('pile').innerHTML = giftColors.map(giftBox).join('');
  if (calm) return;
  gsap.timeline()
    .from('#parol', { yPercent: -120, duration: 1.1, ease: 'bounce.out' })
    .from('#title', { scale: 0.4, autoAlpha: 0, duration: 0.6, ease: 'back.out(1.9)' }, 0.55)
    .from('#pile .gift', { y: -innerHeight, rotation: (i) => [-30, 24, 34][i], duration: 1, ease: 'bounce.out', stagger: 0.16 }, 0.5)
    .from('#enter', { scale: 0.7, duration: 0.5, ease: 'back.out(3)', clearProps: 'all' }, 1.2);
  gsap.fromTo('.parol', { rotation: -3 }, { rotation: 3, transformOrigin: '50% 0%', duration: 2.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  gsap.fromTo('.tail', { rotation: 7 }, { rotation: -7, duration: 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 0.2 });
  gsap.to('#pile .gift', { keyframes: [{ scaleY: 0.92, duration: 0.14 }, { scaleY: 1.04, y: -16, duration: 0.2 }, { scaleY: 1, y: 0, duration: 0.24 }], transformOrigin: '50% 100%', repeat: -1, repeatDelay: 2.2, delay: 2.6, stagger: 0.22 });
}

$('enter').addEventListener('click', () => {
  audio.start();
  $('sound').hidden = false; // shown only once there is music to turn off
  paintSound();
  audio.done();
  boxScene(gift.released ? `Pasko na, ${gift.name}!` : `Hi, ${gift.name}!`);
});

// ---------- Scene 2: tap the box three times ----------

let taps = 0;
const HINTS = ['I-tap ang regalo nang tatlong beses.', 'Gising na siya! Dalawa pa.', 'Isa na lang!', ''];

function boxScene(heading) {
  taps = 0;
  gsap.killTweensOf('.parol, .tail, #pile .gift');
  $('gift-art').innerHTML = giftBox();
  $('gift-art').dataset.awake = 0;
  $('hello').textContent = heading;
  $('gift').disabled = false;
  $('gift').setAttribute('aria-label', 'Regalo. I-tap nang tatlong beses para buksan.');
  gsap.set('.rays', { autoAlpha: 0 });
  gsap.set('#gift-art, #hello, #tap-hint, #taps', { clearProps: 'all' });
  paintTaps();
  show('scene-box');
  $('hello').focus({ preventScroll: true });
  if (calm) return;
  gsap.from('#hello', { y: -50, autoAlpha: 0, duration: 0.5, ease: 'back.out(1.7)' });
  gsap.from('#gift-art', { y: -innerHeight * 0.8, duration: 0.95, ease: 'bounce.out', delay: 0.15 });
  gsap.to('#gift-art .gift-body', { scaleY: 1.025, duration: 1.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
}

function paintTaps() {
  $('tap-hint').textContent = HINTS[taps];
  [...$('taps').children].forEach((dot, i) => dot.classList.toggle('lit', i < taps));
}

const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

$('gift').addEventListener('click', () => {
  if (taps >= 3) return;
  taps += 1;
  audio.start();
  audio.tap(taps);
  $('gift-art').dataset.awake = taps;
  paintTaps();
  navigator.vibrate?.(taps === 3 ? [30, 40, 90] : 25);
  const [x, y] = center($('gift'));
  fx.sparkle(x, y, 10 + taps * 8);
  if (taps === 3) return openBox(x, y);
  if (calm) return;
  gsap.killTweensOf('#gift-art');
  gsap.set('#gift-art', { y: 0 });
  gsap.timeline({ defaults: { transformOrigin: '50% 95%' } })
    .to('#gift-art', { scaleX: 1.1, scaleY: 0.86, duration: 0.09 })
    .to('#gift-art', { scaleX: 0.95, scaleY: 1.08, y: -24 * taps, duration: 0.16, ease: 'power2.out' })
    .to('#gift-art', { scaleX: 1, scaleY: 1, y: 0, duration: 0.5, ease: 'bounce.out' })
    .fromTo('#gift-art', { rotation: -3 * taps }, { rotation: 0, duration: 0.7, ease: 'elastic.out(1.4, .22)' }, 0.1);
  gsap.fromTo('.gift-lid', { y: 0 }, { y: -10 * taps, duration: 0.13, yoyo: true, repeat: 3 });
});

function openBox(x, y) {
  $('gift').disabled = true;
  if (calm) { audio.open(); return result(); }
  gsap.killTweensOf('#gift-art, .gift-lid, .gift-body');
  gsap.set('#gift-art', { y: 0, rotation: 0 });
  gsap.timeline({ onComplete: result })
    .to('#gift-art', { scaleX: 1.13, scaleY: 0.78, transformOrigin: '50% 95%', duration: 0.3, ease: 'power2.in' })
    .call(() => { audio.open(); fx.confetti(x, y - 30, 170); })
    .to('#gift-art', { scaleX: 1, scaleY: 1, duration: 0.6, ease: 'elastic.out(1.1, .4)' })
    .to('.gift-lid', { y: -innerHeight * 0.75, x: 90, rotation: 150, duration: 0.9, ease: 'power2.out' }, '<')
    .to('.rays', { autoAlpha: 1, duration: 0.25 }, '<')
    .fromTo('.rays', { rotation: 0, scale: 0.4 }, { rotation: 50, scale: 1, duration: 1.3, ease: 'power2.out' }, '<')
    .call(() => fx.confetti(x, y - 30, 80), null, '-=0.75')
    .to('#gift-art, .rays, #hello, #taps', { autoAlpha: 0, scale: 0.85, duration: 0.3 }, '-=0.15');
}

// ---------- Scene 3: message, countdown or reveal, GCash form ----------

function result() {
  revealed = gift.released;
  show('scene-result');
  renderResult();
  $('message').focus({ preventScroll: true });
  if (gift.released) countUp();
  if (calm) return;
  gsap.from('#message', { scale: 0.5, autoAlpha: 0, duration: 0.6, ease: 'back.out(1.8)' });
  gsap.from(gift.released ? '#details' : '#countdown, #details', { y: 60, autoAlpha: 0, duration: 0.5, stagger: 0.12, delay: 0.45, ease: 'power3.out' });
}

function renderResult() {
  $('message').textContent = gift.message;

  const waiting = !gift.released;
  $('countdown').hidden = !waiting;
  $('unlocked').hidden = waiting || revealed;
  clearInterval(timer);
  if (waiting) {
    const when = new Intl.DateTimeFormat('fil-PH', { timeZone: 'Asia/Manila', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(gift.releaseAt);
    $('count-label').textContent = `Makikita ang pamasko sa ${when}, oras sa Pilipinas.`;
    tick();
    timer = setInterval(tick, 500);
  }

  const showAmount = gift.released && revealed;
  $('sobre').hidden = !showAmount;
  if (showAmount) {
    $('para').textContent = `Para kay ${gift.name}`;
    $('amount').textContent = peso(gift.amountCentavos);
    $('amount').parentElement.classList.toggle('long', gift.amountCentavos >= 1_000_000 || gift.amountCentavos % 100 !== 0);
    $('amount-sr').textContent = peso(gift.amountCentavos);
    $('reveal-message').textContent = gift.revealMessage;
    $('note').textContent = gift.note;
    $('note').hidden = !gift.note;
    $('status').textContent = gift.sent
      ? `Naipadala na ito ni ${gift.giver} sa GCash. Tingnan ang GCash app para makita.`
      : gift.submitted
        ? `Hindi pa ito naipapadala. Ipapadala ito ni ${gift.giver} sa GCash number na ${gift.maskedMobile}.`
        : `Hindi pa ito naipapadala. Ilagay ang GCash details sa ibaba para maipadala ito ni ${gift.giver}.`;
  }

  $('details').hidden = gift.released && gift.sent;
  if (gift.submitted) {
    $('form').hidden = $('review').hidden = true;
    $('saved').hidden = false;
    $('details-title').textContent = 'Natanggap na ang GCash details';
    $('saved-text').textContent = `GCash number: ${gift.maskedMobile}`;
    $('saved-help').textContent = `May mali ba? Sabihan si ${gift.giver} para mabuksan ulit ang form.`;
  } else {
    if ($('review').hidden) $('form').hidden = false;
    $('saved').hidden = true;
    if ($('review').hidden) $('details-title').textContent = 'Saan ipapadala ang pamasko?';
    $('form-intro').textContent = `Ilagay ang GCash na padadalhan ni ${gift.giver}. Kung bata pa ang inaanak, magulang o guardian ang sumagot.`;
    $('privacy').textContent = `Naka-encrypt ang details at gagamitin lang para maipadala ang pamasko. Puwedeng burahin ni ${gift.giver} pagkatapos.`;
  }
}

let checking = false;
async function tick() {
  const left = Math.max(0, gift.releaseAt - (Date.now() + clockOffset));
  const s = Math.ceil(left / 1000);
  const put = (id, n, pad = 2) => { const v = String(n).padStart(pad, '0'); if ($(id).textContent !== v) $(id).textContent = v; };
  put('cd-d', Math.floor(s / 86400), 1);
  put('cd-h', Math.floor(s / 3600) % 24);
  put('cd-m', Math.floor(s / 60) % 60);
  put('cd-s', s % 60);
  if (left === 0 && !checking) {
    // The server decides when it is Christmas. The amount is not in this page before then.
    checking = true;
    await refresh();
    setTimeout(() => { checking = false; }, 2000);
  }
}

async function refresh() {
  const wasReleased = gift.released;
  try { setGift(await call()); } catch { return; }
  if (wasReleased && !gift.released) revealed = false; // the release date was moved later
  renderResult();
  if (!wasReleased && gift.released) { celebrate(innerWidth / 2, innerHeight * 0.6, 140); audio.open(); }
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && gift && !$('scene-result').hidden && !(gift.released && gift.sent)) refresh();
});

$('unlock').addEventListener('click', () => boxScene(`Pasko na, ${gift.name}!`));

function countUp() {
  if (calm) return;
  const n = { v: 0 };
  let lastSound = 0;
  gsap.timeline({ delay: 0.5 })
    .from('#sobre', { y: innerHeight * 0.7, rotation: -7, duration: 0.8, ease: 'back.out(1.3)' }, 0)
    .from('#letter', { y: 130, duration: 0.7, ease: 'back.out(1.5)' }, 0.55)
    .to(n, {
      v: gift.amountCentavos, duration: 1.6, ease: 'power2.out',
      onStart: () => { $('amount').textContent = '₱0'; },
      onUpdate: () => {
        $('amount').textContent = peso(Math.floor(n.v / 100) * 100);
        if (performance.now() - lastSound > 70) { audio.count(); lastSound = performance.now(); }
      },
      onComplete: () => {
        $('amount').textContent = peso(gift.amountCentavos);
        const [x, y] = center($('amount'));
        audio.open(); celebrate(x, y, 150); fx.sparkle(x, y, 30);
      },
    }, 0.85)
    .fromTo('#amount', { scale: 1 }, { scale: 1.14, duration: 0.16, yoyo: true, repeat: 1, display: 'inline-block' });
}

// ---------- GCash form ----------

const FIELDS = ['childName', 'guardianName', 'accountName', 'mobile'];

function paintErrors(errors, only) {
  for (const f of only ?? FIELDS) {
    $(`${f}-err`).textContent = errors[f] ?? '';
    if (errors[f]) $(f).setAttribute('aria-invalid', 'true'); else $(f).removeAttribute('aria-invalid');
  }
}
const readForm = () => Object.fromEntries(FIELDS.map((f) => [f, $(f).value]));

for (const f of FIELDS) {
  $(f).addEventListener('blur', () => { if ($(f).value.trim()) paintErrors(validateSubmission(readForm()).errors, [f]); });
  $(f).addEventListener('input', () => { if ($(f).getAttribute('aria-invalid')) paintErrors(validateSubmission(readForm()).errors, [f]); });
}

function step(name) {
  $('form').hidden = name !== 'form';
  $('review').hidden = name !== 'review';
  $('details-title').textContent = name === 'review' ? 'Suriin ang details' : 'Saan ipapadala ang pamasko?';
  $('details').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
}

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const { values, errors } = validateSubmission(readForm());
  paintErrors(errors);
  const first = FIELDS.find((f) => errors[f]);
  if (first) return $(first).focus();
  pending = values;
  $('submit-err').textContent = '';
  $('review-list').replaceChildren(...[
    ['Inaanak', values.childName],
    ['Magulang o guardian', values.guardianName || 'Walang inilagay'],
    ['Pangalan sa GCash', values.accountName],
    ['GCash number', prettyMobile(values.mobile)],
  ].map(([k, v]) => {
    const row = document.createElement('div');
    row.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }));
    return row;
  }));
  step('review');
  $('details-title').focus({ preventScroll: true });
});

$('edit').addEventListener('click', () => { step('form'); $('childName').focus({ preventScroll: true }); });

$('confirm').addEventListener('click', async () => {
  const btn = $('confirm');
  btn.disabled = true;
  btn.textContent = 'Ipinapadala…';
  $('submit-err').textContent = '';
  try {
    setGift(await call('/details', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pending) }));
    $('form').reset();
    pending = undefined;
    if (gift.released && !revealed) $('unlocked').hidden = false;
    renderResult();
    audio.done();
    const [x, y] = center($('details'));
    fx.sparkle(x, y, 36);
    $('details-title').focus({ preventScroll: true });
  } catch (err) {
    if (err.fields) { paintErrors(err.fields); step('form'); }
    else if (err.status === 409) { await refresh(); $('details-title').focus(); }
    else $('submit-err').textContent = err.status ? err.message : 'Hindi naipadala. Tingnan ang internet connection, tapos subukan ulit.';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Tama, ipadala ang details';
  }
});

// ---------- Sound button ----------

function paintSound() {
  $('sound').setAttribute('aria-pressed', String(audio.on));
  $('sound-label').textContent = audio.on ? 'Tugtog: on' : 'Tugtog: off';
}
$('sound').addEventListener('click', () => { audio.toggle(); paintSound(); });
$('retry').addEventListener('click', () => location.reload());

$('backdrop').innerHTML = `<div class="lightrow">${streetLights().repeat(Math.ceil(Math.max(innerWidth, screen.width) / 440) + 1)}</div>` + village();
boot();
