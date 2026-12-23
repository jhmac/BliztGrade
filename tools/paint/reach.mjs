// copies how high each player's painted dunk reaches into roster.js, so the ball meets the rim
import fs from 'node:fs'; const C = new URL('../../public/court/', import.meta.url), f = new URL('roster.js', C), ids = fs.readdirSync(new URL('people/', C)).filter(n => n.endsWith('.json')).map(n => n.slice(0, -5));
const reach = ids.map(id => { const m = JSON.parse(fs.readFileSync(new URL(`people/${id}.json`, C))).m, a = m.dunkA.at(-1), b = m.dunkB.at(-1); return `${id}: [${[a[7], a[8], b[7], b[8]]}]`; }).join(', ');
fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/export const REACH = \{.*\};/, `export const REACH = { ${reach} };`));
