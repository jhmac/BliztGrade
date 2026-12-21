/* League battles: the league page opens /lane/?league=CODE&subject=ID. The server checks the player's key,
   picks the questions and the rival, and counts the result. Practice (no ?league=) is unchanged. */
const qs = new URLSearchParams(location.search);
const code = (qs.get('league') || '').toUpperCase(), subject = qs.get('subject') || '';
let info = null;

function key() {
  try { return (JSON.parse(localStorage.getItem('mb-leagues')) || []).find(m => m.code === code)?.token || ''; } catch (e) { return ''; }
}
export const ticketBody = () => (code ? { league: { code, token: key(), subject } } : {});

// In a league the subject and rival are set, so the lobby shows them instead of the choices
export async function lobby() {
  if (!code) return;
  const link = document.createElement('a');
  link.className = 'hint'; link.href = '/?join=' + encodeURIComponent(code); link.textContent = '← Back to my league';
  const fixed = text => { const b = document.createElement('button'); b.setAttribute('aria-pressed', 'true'); b.disabled = true; b.textContent = text; return b; };
  $('#bots').replaceChildren(fixed('Same rival for everyone'));
  $('#subj').replaceChildren(link);
  if (!info) info = await fetch('/api/league/' + encodeURIComponent(code), { headers: { 'X-Player-Token': key() } }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const s = info && (info.training || []).find(t => t.subject === subject);
  if (s) $('#subj').replaceChildren(fixed(s.name), ' ', link);
}

export function endNote(r) {
  if (r.league) return `week ${r.league.week}: your best ${r.league.best} battles add up to ${r.league.total}`;
  return code ? 'the season is over, so this one didn\'t count' : 'practice rounds aren\'t saved yet';
}
