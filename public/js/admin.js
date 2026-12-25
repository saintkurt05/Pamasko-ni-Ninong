import { prettyMobile } from './validate.js';

const $ = (id) => document.getElementById(id);
const peso = (c) => '₱' + (c / 100).toLocaleString('en-PH', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const manila = (ms) => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(ms);
const manilaInput = (ms) => new Date(ms + 8 * 3600_000).toISOString().slice(0, 16); // Philippines is always UTC+8
const linkFor = (r) => `${location.origin}/p/${r.token}`;
const statusOf = (r) => (r.sentAt ? 'sent' : r.submittedAt ? 'ready' : 'waiting');

let state;
let filter = 'all';
let editing = null;

async function call(method, path, body) {
  let res;
  try {
    res = await fetch(`/api/admin/${path}`, { method, headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
  } catch { throw new Error('No connection. Check your internet, then try again.'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== 'login') {
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    showLogin();
  }
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), { status: res.status, fields: data.fields });
  return data;
}

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 3500);
}

/** Runs an action that returns the new dashboard state. */
async function run(method, path, body, done) {
  try { state = await call(method, path, body); render(); if (done) toast(done); } catch (err) {
    toast(err.message);
    if (err.status === 409 || err.status === 404) refresh();
  }
}
async function refresh() { try { state = await call('GET', 'state'); render(); } catch {} }

function ask(title, text, yes) {
  $('ask-title').textContent = title;
  $('ask-text').textContent = text;
  $('ask-yes').textContent = yes;
  const d = $('ask-dialog');
  d.returnValue = '';
  d.showModal();
  return new Promise((resolve) => d.addEventListener('close', () => resolve(d.returnValue === 'yes'), { once: true }));
}
$('ask-yes').addEventListener('click', () => $('ask-dialog').close('yes'));
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => b.closest('dialog').close(''));

async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = Object.assign(document.createElement('textarea'), { value: text });
    document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
  }
  toast(done);
}

// ---------- Login ----------

function showLogin() { $('app').hidden = true; $('login').hidden = false; state = null; $('list').replaceChildren(); $('password').focus(); }
function showApp() { $('login').hidden = true; $('app').hidden = false; render(); }

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('login-err').textContent = '';
  try {
    await call('POST', 'login', { password: $('password').value });
    $('password').value = '';
    state = await call('GET', 'state');
    showApp();
  } catch (err) { $('login-err').textContent = err.message; $('password').select(); }
});
$('logout').addEventListener('click', async () => { try { await call('POST', 'logout'); showLogin(); } catch (err) { toast(err.message); } });

// ---------- List ----------

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const button = (label, className, onclick) => el('button', { type: 'button', className, textContent: label, onclick });

function render() {
  const { recipients, settings } = state;
  const sum = (list) => list.reduce((n, r) => n + r.amountCentavos, 0);
  const sent = recipients.filter((r) => r.sentAt);
  const pending = recipients.filter((r) => !r.sentAt);
  const people = (n) => `${n} inaanak`;
  $('release').textContent = state.serverNow >= settings.releaseAt ? `Gifts have been open since ${manila(settings.releaseAt)}, Philippine time.` : `Gifts open on ${manila(settings.releaseAt)}, Philippine time.`;
  $('sum-pending').replaceChildren(peso(sum(pending)), el('small', { textContent: people(pending.length) }));
  $('sum-sent').replaceChildren(peso(sum(sent)), el('small', { textContent: people(sent.length) }));

  const counts = { all: recipients.length, waiting: 0, ready: 0, sent: 0 };
  for (const r of recipients) counts[statusOf(r)]++;
  $('filters').hidden = !recipients.length;
  $('filters').replaceChildren(...[['all', 'All'], ['waiting', 'No details yet'], ['ready', 'Ready to send'], ['sent', 'Sent']].map(([key, label]) => {
    const b = button(`${label} (${counts[key]})`, '', () => { filter = key; render(); $('filters').querySelector('[aria-pressed=true]').focus(); });
    b.setAttribute('aria-pressed', String(filter === key));
    return b;
  }));

  const visible = recipients.filter((r) => filter === 'all' || statusOf(r) === filter);
  $('list').replaceChildren(...visible.map(row));
  $('empty').hidden = visible.length > 0;
  $('empty').textContent = recipients.length ? 'No one has this status right now.' : 'Add your first inaanak to get a personal link you can send in Messenger.';
  $('cleanup').hidden = !recipients.some((r) => r.sentAt && r.submittedAt);
}

function row(r) {
  const status = statusOf(r);
  const text = {
    waiting: 'Waiting for GCash details',
    ready: `Ready to send to ${r.maskedMobile}`,
    sent: `Marked as sent ${r.sentAt ? manila(r.sentAt) : ''}`,
  }[status];
  const main = [];
  if (status === 'ready') main.push(button('View GCash details', 'btn outline', () => viewDetails(r)), button('Mark as sent', 'btn red', () => markSent(r)));
  if (status !== 'sent') main.push(button('Copy invitation', 'btn outline', () => copy(invitation(r), `Invitation for ${r.name} copied. Paste it in Messenger.`)));
  if (status === 'sent' && r.submittedAt) main.push(button('View GCash details', 'btn outline', () => viewDetails(r)));

  const more = [
    button('Edit gift', 'link', () => openEdit(r)),
    button('Copy link only', 'link', () => copy(linkFor(r), `Link for ${r.name} copied.`)),
    el('a', { className: 'link', href: linkFor(r), target: '_blank', rel: 'noopener', textContent: 'Open their page' }),
    button('Replace link', 'link', async () => {
      if (await ask(`Replace the link for ${r.name}?`, 'The old link will stop working. You will need to send the new one.', 'Replace link')) run('POST', `recipients/${r.id}/new-link`, {}, 'Link replaced. Copy the new invitation.');
    }),
  ];
  if (r.sentAt) more.push(button('Undo sent', 'link', async () => {
    if (await ask(`Undo sent for ${r.name}?`, `${r.name}’s page will say the gift has not been sent yet. This does not reverse any GCash transfer.`, 'Undo sent')) run('DELETE', `recipients/${r.id}/sent`, {}, `${r.name} is no longer marked as sent.`);
  }));
  if (r.submittedAt) more.push(button('Delete GCash details', 'link danger', async () => {
    const after = r.sentAt ? 'The gift stays marked as sent.' : 'The form on their page will open again so they can send new details.';
    if (await ask(`Delete GCash details of ${r.name}?`, `This cannot be undone. ${after}`, 'Delete details')) run('DELETE', `recipients/${r.id}/details`, {}, 'GCash details deleted.');
  }));
  more.push(button('Delete inaanak', 'link danger', async () => {
    if (await ask(`Delete ${r.name}?`, 'This removes their gift, link, and GCash details. It cannot be undone.', 'Delete inaanak')) run('DELETE', `recipients/${r.id}`, {}, `${r.name} deleted.`);
  }));

  return el('li', {},
    el('div', { className: 'who' }, el('span', { textContent: r.name }), el('span', { textContent: peso(r.amountCentavos) })),
    el('p', { className: `state ${status}`, textContent: text }),
    el('div', { className: 'row' }, ...main),
    el('details', {}, el('summary', { textContent: 'More options' }), el('div', { className: 'more' }, ...more)));
}

const invitation = (r) => `Hi ${r.name}! 🎄 May pamasko si ${state.settings.giver} para sa’yo. Buksan mo ang regalo dito: ${linkFor(r)}\n\nPara sa’yo lang ang link na ito, kaya huwag i-share sa iba.`;

async function viewDetails(r) {
  try {
    const d = await call('GET', `recipients/${r.id}/details`);
    $('info-title').textContent = `GCash details of ${r.name}`;
    $('info-list').replaceChildren(...[
      ['GCash number', prettyMobile(d.mobile)],
      ['GCash registered name', d.accountName],
      ['Inaanak', d.childName],
      ['Parent or guardian', d.guardianName || 'Not given'],
      ['Pamasko amount', peso(r.amountCentavos)],
    ].map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }))));
    $('copy-number').onclick = () => copy(d.mobile, 'GCash number copied.');
    $('info-dialog').showModal();
  } catch (err) { toast(err.message); refresh(); }
}
$('info-dialog').addEventListener('close', () => $('info-list').replaceChildren());

async function markSent(r) {
  const yes = await ask(`Did you send ${peso(r.amountCentavos)} to ${r.name}?`,
    `Confirm only after GCash shows that your transfer to ${r.maskedMobile} went through. This site does not move money. ${r.name}’s page will then say the gift was sent.`, 'Yes, I sent it');
  if (yes) run('POST', `recipients/${r.id}/sent`, { confirmed: true, amountCentavos: r.amountCentavos }, `${r.name} marked as sent.`);
}

$('purge').addEventListener('click', async () => {
  const n = state.recipients.filter((r) => r.sentAt && r.submittedAt).length;
  if (await ask(`Delete details of ${n} sent ${n === 1 ? 'gift' : 'gifts'}?`, 'Their names and GCash numbers will be erased. This cannot be undone.', 'Delete details')) run('DELETE', 'sent-details', {}, 'GCash details of sent gifts deleted.');
});

// ---------- Add and edit ----------

function openEdit(r) {
  editing = r;
  $('edit-title').textContent = r ? `Edit gift for ${r.name}` : 'Add inaanak';
  $('r-name').value = r?.name ?? '';
  $('r-amount').value = r ? String(r.amountCentavos / 100) : '500';
  $('r-note').value = r?.note ?? '';
  editErrors({});
  $('edit-dialog').showModal();
}
function editErrors(fields, general = '') {
  for (const [key, id] of [['name', 'r-name'], ['amount', 'r-amount']]) {
    $(`${id}-err`).textContent = fields[key] ?? '';
    $(id).setAttribute('aria-invalid', String(Boolean(fields[key])));
  }
  $('edit-err').textContent = general;
}
$('add').addEventListener('click', () => openEdit(null));

$('edit-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const raw = $('r-amount').value.replace(/[₱,\s]/g, '');
  const fields = {};
  if (!$('r-name').value.trim()) fields.name = 'Enter a name.';
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(raw)) fields.amount = 'Enter an amount in pesos, like 500 or 1,000.';
  editErrors(fields);
  if (Object.keys(fields).length) return $(fields.name ? 'r-name' : 'r-amount').focus();
  const body = { name: $('r-name').value, amountCentavos: Math.round(Number(raw) * 100), note: $('r-note').value };
  const save = e.submitter ?? $('edit-form').querySelector('.btn.red');
  save.disabled = true;
  try {
    state = await (editing ? call('PUT', `recipients/${editing.id}`, body) : call('POST', 'recipients', body));
    if (!editing) filter = 'all';
    $('edit-dialog').close();
    render();
    toast(editing ? 'Gift saved.' : 'Added. Copy the invitation to share it.');
  } catch (err) { editErrors(err.fields ?? {}, err.fields ? '' : err.message); } finally { save.disabled = false; }
});

// ---------- Settings ----------

$('open-settings').addEventListener('click', () => {
  const s = state.settings;
  $('s-release').value = manilaInput(s.releaseAt);
  $('s-giver').value = s.giver;
  $('s-message').value = s.message;
  $('s-reveal').value = s.revealMessage;
  $('settings-err').textContent = '';
  $('settings-dialog').showModal();
});
$('settings-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    state = await call('PUT', 'settings', { releaseLocal: $('s-release').value.slice(0, 16), giver: $('s-giver').value, message: $('s-message').value, revealMessage: $('s-reveal').value });
    $('settings-dialog').close();
    render();
    toast('Date and messages saved.');
  } catch (err) { $('settings-err').textContent = err.message; }
});

document.addEventListener('visibilitychange', () => { if (!document.hidden && state && !document.querySelector('dialog[open], details[open]')) refresh(); });

try { state = await call('GET', 'state'); showApp(); } catch (err) { showLogin(); if (err.status !== 401) $('login-err').textContent = err.message; }
