const API = 'https://z7ytu3wp78.execute-api.eu-central-1.amazonaws.com';
const IS_DESKTOP = window.matchMedia('(min-width: 768px)').matches;
const BATCH = IS_DESKTOP ? 20 : 1;
const FLUSH_EVERY = 1;   // submit each decision immediately (was 5-batched)

let SESSION_ID = null;
const SEEN = new Set();          // card_ids handled this session (vote/correct/skip)
let PENDING = [];                // decisions not yet flushed
let QUEUE = [];                  // cards fetched, not yet shown (phone mode)
let MY_REVIEWED = 0;             // fiches this contributor has reviewed this session
let bureau = new URLSearchParams(location.search).get('bureau') || null;

function esc(s) {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function fetchCards() {
  const p = new URLSearchParams();
  if (bureau) p.set('bureau', bureau);
  p.set('n', BATCH);
  if (SESSION_ID) p.set('session_id', SESSION_ID);
  if (SEEN.size) p.set('exclude', [...SEEN].join(','));
  const r = await fetch(`${API}/curate/assign?${p}`);
  const data = await r.json();
  SESSION_ID = data.session_id;
  return data.cards || [];
}

async function flush(force) {
  if (!PENDING.length) return;
  if (!force && PENDING.length < FLUSH_EVERY) return;
  const batch = PENDING;
  PENDING = [];
  try {
    const r = await fetch(`${API}/curate/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: SESSION_ID, decisions: batch }),
      keepalive: true,
    });
    if (!r.ok) throw new Error('submit failed: ' + r.status);
  } catch (e) {
    PENDING = batch.concat(PENDING);   // retry next flush
  }
}

// Record a decision locally (no network). decide() = record + flush.
function record(card, action, last, first) {
  SEEN.add(card.card_id);
  if (action !== 'skip') {
    const d = { card_id: card.card_id, action };
    if (action === 'correct') { d.last_name = last; d.first_name = first; }
    PENDING.push(d);
    MY_REVIEWED++;
  }
  renderProgress();
}

function decide(card, action, last, first) {
  record(card, action, last, first);
  flush(false);
}

// The on-page counter shows THIS contributor's progress this session,
// not the global consensus tally.
function renderProgress() {
  const el = document.getElementById('stats');
  if (!el) return;
  el.textContent = MY_REVIEWED === 1
    ? '1 fiche vérifiée cette session'
    : `${MY_REVIEWED} fiches vérifiées cette session`;
}

const DONE_MSG = '<p style="text-align:center;padding:48px 0;color:var(--text-secondary)">'
  + 'Merci ! Aucune fiche à traiter pour le moment.</p>';

/* ============================ PHONE: one card at a time ==================== */

async function next() {
  if (!QUEUE.length) QUEUE = await fetchCards();
  render(QUEUE.shift());
}

function render(card) {
  const root = document.getElementById('workspace');
  if (!card) { flush(true); root.innerHTML = DONE_MSG; return; }
  root.innerHTML = `
    <img class="card-image" src="${card.image_url}" alt="fiche" loading="lazy">
    <div style="margin:12px 0;font-family:var(--font-display);font-size:20px">
      ${esc(card.pred_last)}, ${esc(card.pred_first)}</div>
    <div id="editArea" hidden style="margin-bottom:12px">
      <input id="editLast" class="edit-input" placeholder="Nom" value="${esc(card.pred_last)}">
      <input id="editFirst" class="edit-input" placeholder="Prénom" style="margin-top:8px" value="${esc(card.pred_first)}">
      <button class="action-btn btn-ok" id="saveBtn" style="margin-top:10px;width:100%">✓ Enregistrer la correction</button>
    </div>
    <div id="actions" style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="action-btn btn-ok"   id="okBtn">✓ Correct</button>
      <button class="action-btn btn-edit" id="editBtn">✎ Corriger</button>
      <button class="action-btn"          id="skipBtn">⤳ Passer</button>
    </div>`;
  document.getElementById('okBtn').onclick = () => { decide(card, 'ok'); next(); };
  document.getElementById('skipBtn').onclick = () => { decide(card, 'skip'); next(); };
  document.getElementById('editBtn').onclick = () => {
    document.getElementById('editArea').hidden = false;
    document.getElementById('actions').hidden = true;
    document.getElementById('editLast').focus();
  };
  document.getElementById('saveBtn').onclick = () => {
    decide(card, 'correct',
      document.getElementById('editLast').value.trim(),
      document.getElementById('editFirst').value.trim());
    next();
  };
}

/* ============================ DESKTOP: bulk list ========================== */

async function startList() {
  buildList(await fetchCards());
}

async function refill() {
  buildList(await fetchCards());
}

function buildList(cards) {
  const root = document.getElementById('workspace');
  root.innerHTML = '';
  if (!cards.length) { flush(true); root.innerHTML = DONE_MSG; return; }
  cards.forEach(c => root.appendChild(cardNode(c)));
}

function afterRemoval() {
  const root = document.getElementById('workspace');
  if (!root.querySelector('.card-row')) refill();
}

function cardNode(card) {
  const row = document.createElement('div');
  row.className = 'card-row';
  row.__card = card;
  row.style = 'border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:18px';
  row.innerHTML = `
    <img class="card-image" src="${card.image_url}" alt="fiche" loading="lazy">
    <div style="margin:10px 0;font-family:var(--font-display);font-size:19px">
      ${esc(card.pred_last)}, ${esc(card.pred_first)}</div>
    <div class="edit" hidden style="margin-bottom:10px">
      <input class="edit-input eLast" placeholder="Nom" value="${esc(card.pred_last)}">
      <input class="edit-input eFirst" placeholder="Prénom" style="margin-top:8px" value="${esc(card.pred_first)}">
      <button class="action-btn btn-ok save" style="margin-top:10px">✓ Enregistrer la correction</button>
    </div>
    <div class="acts" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
      <button class="action-btn btn-ok ok">✓ Correct</button>
      <button class="action-btn btn-edit ed">✎ Corriger</button>
      <button class="action-btn skip">⤳ Passer</button>
      <button class="valid-until" style="margin-left:auto;background:none;border:1px dashed var(--border);color:var(--text-secondary);padding:8px 14px;border-radius:8px;cursor:pointer;font-family:var(--font-body)">✓ Valider jusqu'ici</button>
    </div>`;
  const remove = () => { row.remove(); afterRemoval(); };
  row.querySelector('.ok').onclick = () => { decide(card, 'ok'); remove(); };
  row.querySelector('.skip').onclick = () => { decide(card, 'skip'); remove(); };
  row.querySelector('.ed').onclick = () => {
    row.querySelector('.edit').hidden = false;
    row.querySelector('.acts').hidden = true;
    row.querySelector('.eLast').focus();
  };
  row.querySelector('.save').onclick = () => {
    decide(card, 'correct',
      row.querySelector('.eLast').value.trim(),
      row.querySelector('.eFirst').value.trim());
    remove();
  };
  row.querySelector('.valid-until').onclick = () => validateUpTo(row);
  return row;
}

// Accept this card and every still-present card above it as correct, in one batch.
function validateUpTo(row) {
  const rows = [...document.getElementById('workspace').querySelectorAll('.card-row')];
  const batch = rows.slice(0, rows.indexOf(row) + 1);
  batch.forEach(r => record(r.__card, 'ok'));
  flush(true);
  batch.forEach(r => r.remove());
  afterRemoval();
}

/* ================================ entry =================================== */

window.addEventListener('beforeunload', () => { flush(true); });
renderProgress();
if (IS_DESKTOP) startList(); else next();
