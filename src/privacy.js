// Fills in the privacy policy (src/privacy.html) from three settings on Render:
//   OPERATOR_NAME    who runs Blitz Grade, e.g. "Jane Smith" or "Example LLC"
//   CONTACT_EMAIL    where parents send questions and delete requests
//   PRIVACY_UPDATED  the date the policy was last changed, e.g. "January 1, 2027"
// Any setting left empty shows as a red "fill this in" box, so a missing one is easy to spot.
const fs = require('fs');
const path = require('path');

const TEMPLATE = fs.readFileSync(path.join(__dirname, 'privacy.html'), 'utf8');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The "children" section matches SIGNUP_MODE (see src/consent.js)
const KIDS_PARENT = `<h2>Children under 13</h2>
<p>A player under 13 can't make their own account. A parent or guardian makes it, signing in with the parent's own email, Google or Apple account. Before the account can play, the parent confirms they are the child's parent or guardian and agrees to this policy. We don't collect a child's email address.</p>
<p>Students 13 and older can make their own account and agree to this policy themselves.</p>
<p>If you learn that a child under 13 made an account without a parent, email {{EMAIL}} and we will delete it.</p>`;
const KIDS_13 = `<h2>Players 13 and older only</h2>
<p>For now, Blitz Grade is only for players 13 and older. Everyone who makes an account confirms they are 13 or older and agrees to this policy. We don't knowingly collect information from children under 13. If you learn that a child under 13 made an account, email {{EMAIL}} and we will delete it.</p>`;

function page(env = process.env) {
  const todo = label => `<span class="todo">${label}</span>`;
  const email = (env.CONTACT_EMAIL || '').trim();
  const v = {
    OPERATOR: (env.OPERATOR_NAME || '').trim() ? esc(env.OPERATOR_NAME.trim()) : todo('OPERATOR NAME'),
    EMAIL: email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : todo('CONTACT EMAIL'),
    UPDATED: (env.PRIVACY_UPDATED || '').trim() ? esc(env.PRIVACY_UPDATED.trim()) : todo('DATE'),
  };
  v.KIDS = (env.SIGNUP_MODE === '13plus' ? KIDS_13 : KIDS_PARENT).replace(/\{\{EMAIL\}\}/g, v.EMAIL);
  return TEMPLATE.replace(/\{\{(OPERATOR|EMAIL|UPDATED|KIDS)\}\}/g, (_, k) => v[k]);
}

module.exports = { page };
