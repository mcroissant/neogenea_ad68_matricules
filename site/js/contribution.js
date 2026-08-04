const API = 'https://z7ytu3wp78.execute-api.eu-central-1.amazonaws.com';
const IS_DESKTOP = window.matchMedia('(min-width: 768px)').matches;
const BATCH = IS_DESKTOP ? 20 : 1;
const FLUSH_EVERY = 5;

let SESSION_ID = null;
const SEEN = new Set();          // card_ids handled this session (vote/correct/skip)
let PENDING = [];                // decisions not yet flushed
let QUEUE = [];                  // cards fetched, not yet shown
let bureau = new URLSearchParams(location.search).get('bureau') || null;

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
  refreshStats();
}

function decide(card, action, last, first) {
  SEEN.add(card.card_id);
  if (action !== 'skip') {
    const d = { card_id: card.card_id, action };
    if (action === 'correct') { d.last_name = last; d.first_name = first; }
    PENDING.push(d);
  }
  flush(false);
}

async function refreshStats() {
  const p = bureau ? `?bureau=${bureau}` : '';
  try {
    const s = await (await fetch(`${API}/curate/stats${p}`)).json();
    const el = document.getElementById('stats');
    if (el) el.textContent =
      `${s.resolved} validées · ${s.open} en attente · ${s.conflict} en conflit`;
  } catch (e) {}
}

async function next() {
  if (!QUEUE.length) QUEUE = await fetchCards();
  const card = QUEUE.shift();
  render(card);
}

function render(card) {
  const root = document.getElementById('workspace');
  if (!card) {
    flush(true);
    root.innerHTML = '<p class="text-center" style="padding:60px">Merci ! '
      + 'Aucune fiche à traiter pour le moment.</p>';
    return;
  }
  root.innerHTML = `
    <img class="card-image" src="${card.image_url}" alt="fiche" loading="lazy">
    <div style="margin:12px 0;font-family:var(--font-display);font-size:20px">
      ${card.pred_last || ''}, ${card.pred_first || ''}</div>
    <div id="editArea" hidden style="margin-bottom:12px">
      <input id="editLast" class="edit-input" placeholder="Nom"
             value="${(card.pred_last || '').replace(/"/g, '&quot;')}">
      <input id="editFirst" class="edit-input" placeholder="Prénom" style="margin-top:8px"
             value="${(card.pred_first || '').replace(/"/g, '&quot;')}">
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="action-btn btn-ok"   id="okBtn">✓ Correct</button>
      <button class="action-btn btn-edit" id="editBtn">✎ Corriger</button>
      <button class="action-btn"          id="skipBtn">⤳ Passer</button>
    </div>`;
  document.getElementById('okBtn').onclick = () => { decide(card, 'ok'); next(); };
  document.getElementById('skipBtn').onclick = () => { decide(card, 'skip'); next(); };
  document.getElementById('editBtn').onclick = () => {
    const area = document.getElementById('editArea');
    if (area.hidden) { area.hidden = false; return; }
    decide(card, 'correct',
      document.getElementById('editLast').value.trim(),
      document.getElementById('editFirst').value.trim());
    next();
  };
}

window.addEventListener('beforeunload', () => { flush(true); });
refreshStats();
next();
