#!/usr/bin/env node
// Run with Node 22+. See SETUP.md for live refresh and offline rendering.
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchProfile, renderData } from './github.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const OUT = join(ROOT, 'assets');
const SNAPSHOT = join(ROOT, 'data', 'github.json');

/* ───────────────────────── profile content (edit me) ───────────────────────── */
const CONFIG = {
  username: 'mrte6h',
  role: 'Software Support - Web Developer',
  tagline: 'Code. Learn. Build. Repeat.',
  about: [
    ['Building useful products, not just writing code.', 'now'],
    ['MERN stack web developer: React, Node.js, Express, MongoDB', 'stack'],
    ['Sharpening JavaScript fundamentals with React and Next.js', 'focus'],
    ['Growing into backend architecture, system design and AI tools', 'next'],
  ],
  tech: [
    ['Languages', ['javascript', 'typescript']],
    ['Frontend', ['html5', 'css3', 'sass', 'react', 'nextdotjs', 'tailwindcss']],
    ['Backend', ['nodedotjs', 'express']],
    ['Database', ['mongodb', 'postgresql']],
    ['Tools', ['git', 'github', 'visualstudiocode', 'npm', 'figma']],
    ['DevOps', ['linux', 'gnubash', 'docker']],
  ],
  focus: ['Advanced JavaScript', 'React Ecosystem', 'Full Stack Architecture', 'AI Engineering', 'Automation', 'Developer Tools'],
  links: [
    { id: 'github', icon: 'github', label: 'GitHub', sub: '@mrte6h', url: 'https://github.com/mrte6h' },
    { id: 'linkedin', icon: 'linkedin', label: 'LinkedIn', sub: 'saeid-mohammadi', url: 'https://linkedin.com/in/saeid-mohammadi-463818251' },
    { id: 'instagram', icon: 'instagram', label: 'Instagram', sub: '@mrte6h', url: 'https://instagram.com/mrte6h' },
    { id: 'email', icon: 'mail', label: 'Email', sub: 'mrte6h@gmail.com', url: 'mailto:mrte6h@gmail.com' },
  ],
  location: 'Iran, Tehran',
  originalProjects: ['chatgpt-landing', 'neon_cards', 'login_form1'],
};

/* ───────────────────────────────── palette ─────────────────────────────────── */
const C = {
  bg: '#0D1117', bg2: '#161B22', grid: '#010409', border: '#30363D',
  text: '#F0F6FC', mute: '#8B949E', g4: '#B2FF10', g3: '#73B91A', g2: '#417320', g1: '#25451B',
};
const LV = [C.bg2, C.g1, C.g2, C.g3, C.g4];
const FONT = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace";
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* ─────────────────────────────── svg helpers ───────────────────────────────── */
const esc = (s) => String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n1 = (v) => Math.round(v * 10) / 10;
const fmt = (n) => (n >= 10000 ? `${n1(n / 1000)}k` : n.toLocaleString('en-US'));
const fmtDate = (iso, year = true) => { const [y, m, d] = iso.split('-').map(Number); return `${MONTHS[m - 1]} ${d}${year ? `, ${y}` : ''}`; };
const shorten = (value, size) => value.length > size ? `${value.slice(0, size - 1)}…` : value;
const plural = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`;
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; };

/** Rounded squares as one compact path. cells: [x, y][]; s = cell size. Paint with sq(). */
const sqPath = (cells, s) => cells.map(([x, y]) => `M${n1(x + 2)} ${n1(y + 2)}h${s - 4}v${s - 4}h${4 - s}z`).join('');
const sq = (cells, s, color, extra = '') => cells.length
  ? `<path d="${sqPath(cells, s)}" fill="${color}" stroke="${color}" stroke-width="4" stroke-linejoin="round"${extra}/>` : '';
const text = (x, y, str, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 12}" fill="${o.fill || C.text}"${o.weight ? ` font-weight="${o.weight}"` : ''}${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.len ? ` textLength="${o.len}" lengthAdjust="spacingAndGlyphs"` : ''}${o.attr || ''}>${o.raw ? str : esc(str)}</text>`;

const TEXT_CSS = `text{font-family:${FONT}}`;
const BASE_CSS = `${TEXT_CSS}
@keyframes fade{from{opacity:0}}
@keyframes rise{from{opacity:0;transform:translateY(6px)}}
@keyframes pulse{50%{opacity:.25}}
@keyframes blink{50%{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

// Every animation only describes the START state; the markup itself is the finished frame.
// That makes each file its own static fallback wherever animation is switched off.
function svg(w, h, label, css, body, { frame = true } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>${BASE_CSS}${css}</style>
${frame ? `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="10" fill="${C.bg}"/>` : ''}
${body}
${frame ? `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="10" fill="none" stroke="${C.border}"/>` : ''}
</svg>
`;
}
const heading = (title, sub) => {
  const g = [[24, 22, 2], [31, 22, 3], [38, 22, 4], [24, 29, 3], [31, 29, 4], [38, 29, 2]];
  return g.map(([x, y, l]) => `<rect x="${x}" y="${y}" width="5.5" height="5.5" rx="1" fill="${LV[l]}"/>`).join('')
    + `<text x="54" y="34" font-size="16" fill="${C.text}"><tspan font-weight="700">${esc(title)}</tspan><tspan dx="9" font-size="12" fill="${C.mute}">${esc(sub)}</tspan></text>`;
};
const icon = (d, x, y, size, fill, box = 24) => `<path d="${d}" fill="${fill}" transform="translate(${x} ${y}) scale(${n1((size / box) * 1000) / 1000})"/>`;
const legend = (xRight, y) => {
  let o = text(xRight, y + 8, 'More', { size: 10, fill: C.mute, anchor: 'end' });
  let x = xRight - 30;
  for (let l = 4; l >= 0; l--) { x -= 11; o += `<rect x="${x}" y="${y}" width="9" height="9" rx="2" fill="${LV[l]}"/>`; }
  return o + text(x - 6, y + 8, 'Less', { size: 10, fill: C.mute, anchor: 'end' });
};

const ICONS = JSON.parse(readFileSync(join(HERE, 'icons.json'), 'utf8'));
ICONS.mail = { title: 'Email', path: 'M2 4h20v16H2zm2.4 2.4v.5L12 12.3l7.6-5.4v-.5zm0 3.4v7.8h15.2V9.8L12 15.2z' };
const OCT = {
  repo: 'M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z',
  star: 'M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z',
  pin: 'M8 0a5.5 5.5 0 0 0-5.5 5.5c0 3.9 4.6 9.6 5 10.1a.65.65 0 0 0 1 0c.4-.5 5-6.2 5-10.1A5.5 5.5 0 0 0 8 0Zm0 1.5a4 4 0 0 1 4 4c0 2.6-2.7 6.6-4 8.4-1.3-1.8-4-5.8-4-8.4a4 4 0 0 1 4-4Zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
};

/* ───────────────────────────────── 5×7 font ────────────────────────────────── */
const GLYPH = {
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
  t: ['.#...', '.#...', '####.', '.#...', '.#...', '.#..#', '..##.'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  6: ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  h: ['#....', '#....', '#.##.', '##..#', '#...#', '#...#', '#...#'],
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'], b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  c: ['.....', '.....', '.###.', '#...#', '#....', '#...#', '.###.'], d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  f: ['..##.', '.#...', '####.', '.#...', '.#...', '.#...', '.#...'], g: ['.....', '.####', '#...#', '#...#', '.####', '....#', '.###.'],
  i: ['..#..', '.....', '.##..', '..#..', '..#..', '..#..', '.###.'], j: ['...#.', '.....', '..##.', '...#.', '...#.', '#..#.', '.##..'],
  k: ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.'], l: ['.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  n: ['.....', '.....', '#.##.', '##..#', '#...#', '#...#', '#...#'], o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  p: ['.....', '####.', '#...#', '#...#', '####.', '#....', '#....'], q: ['.....', '.####', '#...#', '#...#', '.####', '....#', '....#'],
  s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'], u: ['.....', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'], w: ['.....', '.....', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'], y: ['.....', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
  z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'], '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'], 1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'], 3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'], 5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'], 8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
};

/* ─────────────────────────────────── hero ──────────────────────────────────── */
const HERO_LOAD_CSS = `
@media (prefers-reduced-motion:no-preference){
  @keyframes hero-load{0%{stroke-dashoffset:1;opacity:1}70%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
  .hero-load{animation:hero-load .8s ease-out}
}`;

function hero(d) {
  const W = 840, H = 300, name = CONFIG.username.toLowerCase();
  const av = JSON.parse(readFileSync(join(HERE, 'avatar.json'), 'utf8'));
  const N = av.length, AP = 10, ax = 30, ay = 40;
  // avatar: grouped by diagonal so it resolves like a wave
  const diag = new Map();
  av.forEach((row, y) => [...row].forEach((ch, x) => {
    const k = `${x + y}|${ch}`; if (!diag.has(k)) diag.set(k, []); diag.get(k).push([ax + x * AP, ay + y * AP]);
  }));
  let avatar = `<rect x="${ax - 8}" y="${ay - 8}" width="${N * AP + 14}" height="${N * AP + 14}" rx="6" fill="${C.grid}"/>`;
  for (const [k, cells] of diag) { const [dg, l] = k.split('|').map(Number); avatar += sq(cells, 8, LV[l], ` class="av" style="animation-delay:${n1(dg * 0.035 * 100) / 100}s"`); }

  // pixel name
  const P = 14, S = 12, gx = 280, gy = 60, rows = 9;
  const cols = name.length * 6 + 1;
  const scale = Math.min(1, 532 / (cols * P)); // keeps long usernames inside the card
  const lit = new Map(); const dim = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const gi = Math.floor((c - 1) / 6), cx = (c - 1) % 6, g = GLYPH[name[gi]];
    const on = c >= 1 && cx < 5 && r >= 1 && r <= 7 && g && g[r - 1][cx] === '#';
    dim.push([c * P, r * P]); if (!on) continue;
    const l = 3 + (hash(c, r) % 3 ? 1 : 0), k = `${c}|${l}`;
    if (!lit.has(k)) lit.set(k, []); lit.get(k).push([c * P, r * P]);
  }
  let nameGrid = sq(dim, S, C.bg2);
  for (const [k, cells] of lit) { const [c, l] = k.split('|').map(Number); nameGrid += sq(cells, S, LV[l], ` class="px" style="animation-delay:${n1((0.5 + c * 0.045) * 100) / 100}s,${n1((3.2 + c * 0.06) * 100) / 100}s"`); }
  const gw = cols * P * scale;

  // typed lines
  const typed = (x, y, str, size, fill, delay, cls) => {
    const cw = size * 0.6, w = n1(str.length * cw), dur = n1(str.length * 0.055);
    return { w, svg: `<g>${text(x, y, str, { size, fill, len: w })}`
      + `<rect class="${cls}c" x="${x - 1}" y="${y - size}" width="${w + 12}" height="${size + 6}" fill="${C.bg}" transform="translate(${w + 12} 0)"/>`
      + `<rect class="${cls}k" x="${x + w + 4}" y="${y - size + 2}" width="${n1(size * 0.55)}" height="${size}" fill="${C.g4}"/></g>`,
    css: `@keyframes ${cls}c{from{transform:translateX(0)}to{transform:translateX(${w + 12}px)}}
@keyframes ${cls}k{from{transform:translateX(-${w}px)}}
.${cls}c{animation:${cls}c ${dur}s steps(${str.length}) ${delay}s both}
.${cls}k{animation:${cls}k ${dur}s steps(${str.length}) ${delay}s both,blink 1.1s steps(1) ${n1(delay + dur)}s infinite}` };
  };
  const t1 = typed(gx, 44, `~/${name} $ whoami`, 13, C.mute, 0.2, 't1');
  const t2 = typed(gx, 258, CONFIG.tagline, 14, C.g4, 2.4, 't2');

  const profileName = d.user.name?.trim();
  const subtitle = `${profileName || d.user.login} · ${CONFIG.role}`;
  const subtitleSize = 19;
  const subtitleWidth = W - gx - 24;
  const subtitleLength = [...subtitle].length * subtitleSize * 0.61;
  const loc = d.user.location ? d.user.location.split(',').map((s) => s.trim()).join(', ') : '';
  const css = `
@keyframes lit{from{opacity:0}}
@keyframes shim{0%,14%,100%{opacity:1}7%{opacity:.4}}
.av{animation:fade .5s both}
.px{animation:lit .35s both,shim 5.4s infinite}
.meta{animation:fade .8s 1.4s both}
${t1.css}
${t2.css}${HERO_LOAD_CSS}`;
  const body = `${avatar}
<path class="hero-load" aria-hidden="true" d="M30 282h216" fill="none" stroke="${C.g4}" stroke-width="4" stroke-linecap="round" pathLength="1" stroke-dasharray="1" opacity="0"/>
${t1.svg}
<g transform="translate(${gx} ${gy}) scale(${n1(scale * 1000) / 1000})">${nameGrid}</g>
${legend(n1(gx + gw), n1(gy + rows * P * scale + 8))}
<g class="meta">${text(gx, 232, subtitle, { size: subtitleSize, weight: 700, len: subtitleLength > subtitleWidth ? subtitleWidth : undefined })}</g>
${t2.svg}
<g class="meta">${icon(OCT.pin, gx, 271, 13, C.g3, 16)}${text(gx + 20, 282, `${loc ? `${esc(shorten(loc, 33))}<tspan dx="9" fill="${C.border}">/</tspan>` : ''}<tspan${loc ? ' dx="9"' : ''} fill="${C.g4}">github.com/${esc(d.user.login)}</tspan>`, { size: 12.5, fill: C.mute, raw: true })}</g>`;
  const label = [d.user.login, profileName].filter(Boolean).join(', ');
  return svg(W, H, `${label} — ${CONFIG.role}. ${CONFIG.tagline}`, css, body);
}

/* ─────────────────────────────────── about ─────────────────────────────────── */
function about(d) {
  const lines = [...CONFIG.about];
  const W = 840, top = 100, step = 34, H = top + lines.length * step + 8;
  const x0 = 56;
  let rows = '';
  lines.forEach(([msg, tag], i) => {
    const y = top + i * step;
    rows += `<g class="row" style="animation-delay:${n1(0.5 + i * 0.28)}s">`
      + `<rect x="${x0 - 6}" y="${y - 11}" width="12" height="12" rx="3" fill="${i ? C.g3 : C.g4}"${i ? '' : ' class="head"'}/>`
      + `<text x="${x0 + 22}" y="${y}" font-size="13" fill="${C.text}">${i ? '' : `<tspan fill="${C.g4}" font-weight="700">(HEAD -&gt; main) </tspan>`}${esc(msg)}</text>`
      + text(W - 44, y, tag, { size: 11.5, fill: C.mute, anchor: 'end' }) + '</g>';
  });
  const lineH = (lines.length - 1) * step;
  const css = `
@keyframes draw{from{transform:scaleY(0)}}
.ln{transform-box:fill-box;transform-origin:50% 0;animation:draw ${n1(lines.length * 0.28)}s .5s ease-out both}
.row{animation:rise .5s both}
.head{animation:pulse 2.2s 2s infinite}`;
  const body = `${heading('About', 'git log --graph')}
<rect x="24.5" y="52.5" width="${W - 49}" height="${H - 69}" rx="6" fill="${C.grid}" stroke="${C.bg2}"/>
${text(44, 76, '$ git log --graph --oneline --decorate', { size: 12, fill: C.mute })}
<rect class="ln" x="${x0 - 1}" y="${top - 5}" width="2" height="${lineH}" fill="${C.g2}"/>
${rows}`;
  return svg(W, H, `About ${d.user.login}: ${lines.map((l) => l[0]).join(' ')}`, css, body);
}

/* ─────────────────────────────────── stats ─────────────────────────────────── */
function stats(d) {
  const W = 415, H = 300, base = 232, P = 12, ROWS = 8;
  const items = [['Contribs', d.lastYear], ['Commits', d.commits], ['Repos', d.user.public_repos], ['Stars', d.stars], ['Followers', d.user.followers], ['Following', d.user.following]];
  const max = Math.max(...items.map((i) => i[1]), 1);
  const slot = (W - 48) / items.length;
  let out = '';
  for (let x = 24; x < W - 24; x += 6) out += `<rect x="${x}" y="${base + 4}" width="3" height="3" fill="${C.border}"/>`;
  items.forEach(([label, v], i) => {
    const cx = 24 + slot * (i + 0.5), x0 = cx - (P * 3 - 2) / 2;
    const h = v > 0 ? Math.max(1, Math.round((Math.log(v + 1) / Math.log(max + 1)) * ROWS)) : 0;
    out += sq([0, 1, 2].map((c) => [x0 + c * P, base - P]), 10, C.bg2);
    for (let r = 0; r < h; r++) {
      const l = 1 + Math.min(3, Math.floor((r / Math.max(1, ROWS - 1)) * 4));
      out += sq([0, 1, 2].map((c) => [x0 + c * P, base - (r + 1) * P]), 10, LV[l], ` class="b" style="animation-delay:${n1((0.3 + i * 0.12 + r * 0.07) * 100) / 100}s"`);
    }
    out += `<g class="v" style="animation-delay:${n1(0.5 + i * 0.12 + h * 0.07)}s">${text(n1(cx), base - Math.max(h, 1) * P - 9, v === null ? '—' : fmt(v), { size: 15, weight: 700, anchor: 'middle' })}</g>`;
    out += text(n1(cx), base + 26, label, { size: 10.5, fill: C.mute, anchor: 'middle' });
  });
  const css = `.b{animation:fade .3s both}.v{animation:rise .5s both}`;
  return svg(W, H, `GitHub stats for ${d.user.login}: ${items.map(([l, v]) => `${l} ${v ?? 'unavailable'}`).join(', ')}`, css,
    `${heading('Stats', 'contributions and commits · past year')}${out}${text(W / 2, 282, 'log scale', { size: 9.5, fill: C.mute, anchor: 'middle' })}`);
}

/* ───────────────────────────────── languages ───────────────────────────────── */
function languages(d) {
  const W = 415, H = 300;
  const total = Object.values(d.langTotals).reduce((a, b) => a + b, 0) || 1;
  let list = Object.entries(d.langTotals).sort((a, b) => b[1] - a[1]);
  if (list.length > 5) list = [...list.slice(0, 4), ['Other', list.slice(4).reduce((s, l) => s + l[1], 0)]];
  // largest-remainder rounding so the squares always add up to 100
  const raw = list.map(([k, v]) => [k, (v / total) * 100]);
  const pct = raw.map(([k, v]) => [k, Math.floor(v), v - Math.floor(v)]);
  let left = 100 - pct.reduce((s, p) => s + p[1], 0);
  [...pct].sort((a, b) => b[2] - a[2]).forEach((p) => { if (left > 0) { p[1]++; left--; } });
  const colors = [C.g4, C.g3, C.g2, C.g1, C.mute];
  const gx = 24, gy = 60, P = 17;
  let out = '', idx = 0;
  pct.forEach(([name, n], li) => {
    const byRow = new Map();
    for (let k = 0; k < n; k++, idx++) { const r = Math.floor(idx / 10); if (!byRow.has(r)) byRow.set(r, []); byRow.get(r).push([gx + (idx % 10) * P, gy + r * P]); }
    for (const [r, cells] of byRow) out += sq(cells, 14, colors[li], ` class="w" style="animation-delay:${n1((0.3 + r * 0.09) * 100) / 100}s"`);
    const y = gy + 6 + li * 28;
    out += `<g class="lg" style="animation-delay:${n1(0.6 + li * 0.15)}s"><rect x="214" y="${y}" width="12" height="12" rx="2.5" fill="${colors[li]}"/>`
      + text(236, y + 10.5, name, { size: 13 }) + text(W - 24, y + 10.5, `${n}%`, { size: 13, weight: 700, anchor: 'end' }) + '</g>';
  });
  const rest = []; for (; idx < 100; idx++) rest.push([gx + (idx % 10) * P, gy + Math.floor(idx / 10) * P]);
  out += sq(rest, 14, C.bg2);
  const css = `.w{animation:fade .45s both}.lg{animation:rise .5s both}`;
  return svg(W, H, `Languages used by ${d.user.login}: ${pct.map(([k, n]) => `${k} ${n}%`).join(', ')}`, css,
    `${heading('Languages', 'by code size')}${out}${text(24, 256, pct.length ? '1 square = 1%' : 'No language bytes reported', { size: 9.5, fill: C.mute })}`);
}

/* ─────────────────────────────── contributions ─────────────────────────────── */
function contributions(d) {
  const W = 840, H = 250, P = 11, S = 9, gx = 60, gy = 92, GW = d.weeks.length * P - 2, GH = 7 * P - 2;
  let out = heading('Contributions', 'past year');
  if (!d.weeks.length) {
    return svg(W, 100, 'GitHub contribution calendar unavailable', '',
      out + text(24, 70, 'View the contribution calendar on GitHub.', { size: 14, fill: C.mute }));
  }
  out += `<rect x="${gx - 8}" y="${gy - 8}" width="${GW + 16}" height="${GH + 16}" rx="6" fill="${C.grid}"/>`;
  // month + weekday labels
  let lastM = -1, lastC = -9;
  d.weeks.forEach((col, c) => { const f = col.find(Boolean); if (!f) return; const m = Number(f.date.slice(5, 7)) - 1;
    if (m !== lastM) { if (c - lastC >= 3 && c < d.weeks.length - 2) { out += text(gx + c * P, gy - 14, MONTHS[m], { size: 10, fill: C.mute }); lastC = c; } lastM = m; } });
  [['Mon', 1], ['Wed', 3], ['Fri', 5]].forEach(([l, r]) => { out += text(gx - 14, gy + r * P + 8, l, { size: 10, fill: C.mute, anchor: 'end' }); });
  // cells — drawn inside a nested <svg> so the reveal curtain is clipped to the grid
  let inner = '';
  const active = [[], [], [], [], []];
  d.weeks.forEach((col, c) => {
    const empty = [];
    col.forEach((day, r) => { if (!day) return; (day.level ? active[day.level] : empty).push([c * P, r * P]); });
    inner += sq(empty, S, C.bg2, ` class="e" style="animation-delay:${n1((3 + c * 0.075) * 100) / 100}s"`);
  });
  const glow = active.slice(1).flat();
  inner += `<g class="glow" filter="url(#gl)">${sq(glow, S, C.g4)}</g>`;
  for (let l = 1; l <= 4; l++) inner += sq(active[l], S, LV[l]);
  inner += `<rect class="cur" x="0" y="-2" width="${GW + 4}" height="${GH + 4}" fill="${C.grid}" transform="translate(${GW + 4} 0)"/>`;
  out += `<defs><filter id="gl" x="-1" y="-1" width="3" height="3" filterUnits="objectBoundingBox"><feGaussianBlur stdDeviation="2.6"/></filter></defs>`;
  out += `<svg x="${gx}" y="${gy}" width="${GW}" height="${GH}" viewBox="0 0 ${GW} ${GH}" overflow="visible"><svg x="-6" y="-6" width="${GW + 12}" height="${GH + 12}" viewBox="-6 -6 ${GW + 12} ${GH + 12}">${inner}</svg></svg>`;
  out += legend(gx + GW, gy + GH + 18);
  out += text(gx, gy + GH + 30, `${plural(d.lastYear, 'contribution')} in the last year`, { size: 12.5 });
  out += text(gx, gy + GH + 50, `${fmtDate(d.weeks.flat().find(Boolean).date)} – ${fmtDate(d.today)}`, { size: 11, fill: C.mute });
  // side panel
  const sx = 676; let sy = 70;
  for (let y = 58; y < H - 22; y += 6) out += `<rect x="${sx - 20}" y="${y}" width="3" height="3" fill="${C.border}"/>`;
  const block = (label, big, small, color, i) => {
    const s = `<g class="sp" style="animation-delay:${n1(1.6 + i * 0.25)}s">${text(sx, sy, label, { size: 10.5, fill: C.mute })}${text(sx, sy + 23, big, { size: 21, weight: 700, fill: color })}${text(sx, sy + 38, small, { size: 9.5, fill: C.mute })}</g>`;
    sy += 60; return s;
  };
  out += block('Last 12 months', fmt(d.lastYear), `through ${fmtDate(d.today, false)}`, C.text, 0);
  out += block('Current streak', plural(d.current.len, 'day'), d.current.len ? `${fmtDate(d.current.start, false)} – ${fmtDate(d.current.end)}` : 'no active streak', C.text, 1);
  out += block('Longest streak', plural(d.longest.len, 'day'), d.longest.len ? `${fmtDate(d.longest.start, false)} – ${fmtDate(d.longest.end)}` : '—', C.g4, 2);
  const css = `
@keyframes cur{from{transform:translateX(0)}}
@keyframes wave{0%,7%,100%{fill:${C.bg2};stroke:${C.bg2}}3.5%{fill:${C.g1};stroke:${C.g1}}}
.cur{animation:cur 2.2s steps(${d.weeks.length}) .3s both}
.e{animation:wave 7s infinite}
.glow{animation:pulse 2.6s infinite}
.sp{animation:rise .6s both}`;
  return svg(W, H, `Contribution grid for ${d.user.login}: ${d.lastYear} contributions in the last 12 months, current streak ${d.current.len} days, longest streak ${d.longest.len} days`, css, out);
}

/* ────────────────────────────────── activity ───────────────────────────────── */
function activity(d) {
  const repos = d.repos.filter((repo) => 'commits' in repo).sort((a, b) =>
    (b.pushed_at || '').localeCompare(a.pushed_at || '') || a.full_name.localeCompare(b.full_name, 'en'));
  const W = 840, top = 78, step = 30, H = Math.max(top + repos.length * step + 6, 206);
  const maxC = Math.max(...repos.map((r) => r.commits), 1);
  let out = heading('Activity', 'recent projects');
  if (!repos.length) out += text(24, 82, 'No public project activity to display.', { size: 13, fill: C.mute });
  repos.forEach((r, i) => {
    const y = top + i * step, n = r.commits ? Math.max(1, Math.round((r.commits / maxC) * 12)) : 0;
    const cells = []; for (let k = 0; k < 12; k++) cells.push([290 + k * 10, y - 9]);
    out += `<g class="row" style="animation-delay:${n1(0.3 + i * 0.15)}s">`
      + `<rect x="24" y="${y - 10}" width="10" height="10" rx="2.5" fill="${LV[Math.max(1, 4 - i)]}"/>`
      + text(46, y, shorten(r.name, 17), { size: 13, weight: 700 })
      + text(190, y, shorten(r.language || '—', 12), { size: 11.5, fill: C.mute })
      + sq(cells.slice(n), 8, C.bg2) + sq(cells.slice(0, n), 8, C.g3)
      + text(420, y, r.commits === null ? 'Unavailable' : fmt(r.commits), { size: 11, fill: C.text })
      + text(W - 242, y, r.pushed_at ? fmtDate(r.pushed_at.slice(0, 10)) : '—', { size: 10.5, fill: C.mute, anchor: 'end' }) + '</g>';
  });
  out += text(190, 56, 'language', { size: 9.5, fill: C.mute }) + text(290, 56, 'branch commits', { size: 9.5, fill: C.mute }) + text(W - 242, 56, 'last push', { size: 9.5, fill: C.mute, anchor: 'end' });
  // contributions per year
  const yrs = d.years.slice(-5), maxY = Math.max(...yrs.map((y) => y[1]), 1), px = 640, base = H - 44;
  if (yrs.length) for (let y = 50; y < H - 20; y += 6) out += `<rect x="${px - 24}" y="${y}" width="3" height="3" fill="${C.border}"/>`;
  if (yrs.length) out += text(px, 56, 'contributions / year', { size: 9.5, fill: C.mute });
  const ROWS = Math.floor((base - 92) / 11);
  yrs.forEach(([yr, n], i) => {
    const x = px + i * 36, h = n ? Math.max(1, Math.round((n / maxY) * ROWS)) : 0;
    out += sq([[x, base - 11], [x + 11, base - 11]], 9, C.bg2);
    for (let r = 0; r < h; r++) out += sq([[x, base - (r + 1) * 11], [x + 11, base - (r + 1) * 11]], 9, LV[1 + Math.min(3, Math.floor((r / Math.max(1, ROWS - 1)) * 4))], ` class="b" style="animation-delay:${n1((0.6 + i * 0.12 + r * 0.07) * 100) / 100}s"`);
    out += text(x + 10, base - Math.max(h, 1) * 11 - 7, fmt(n), { size: 12, weight: 700, anchor: 'middle' });
    out += text(x + 10, base + 18, yr, { size: 10, fill: C.mute, anchor: 'middle' });
  });
  return svg(W, H, `Repository activity for ${d.user.login}: ${repos.map((r) => `${r.name} ${r.commits ?? 'unavailable'} branch commits, last push ${r.pushed_at ? fmtDate(r.pushed_at.slice(0, 10)) : 'unavailable'}`).join('; ')}`,
    `.row{animation:rise .5s both}.b{animation:fade .3s both}`, out);
}

/* ─────────────────────────────────── tech ──────────────────────────────────── */
function tech() {
  const W = 840, top = 54, step = 43, TW = 111, GAP = 4, x0 = 128;
  const H = top + CONFIG.tech.length * step + 8;
  let out = heading('Tech stack', 'tools I build with'), i = 0;
  const total = CONFIG.tech.reduce((s, c) => s + c[1].length, 0);
  CONFIG.tech.forEach(([cat, slugs], r) => {
    const y = top + r * step;
    out += `<rect x="24" y="${y + 12}" width="7" height="7" rx="1.5" fill="${LV[4 - (r % 3)]}"/>` + text(40, y + 20, cat, { size: 12, fill: C.mute });
    slugs.forEach((slug, c) => {
      const ic = ICONS[slug]; if (!ic) throw new Error(`Unknown icon: ${slug}`);
      const x = x0 + c * (TW + GAP);
      out += `<g class="t" style="animation-delay:${n1((0.2 + i * 0.06) * 100) / 100}s"><rect x="${x}.5" y="${y}.5" width="${TW - 1}" height="31" rx="6" fill="${C.grid}" stroke="${C.border}"/>`
        + `<rect class="h" style="animation-delay:${n1((2.5 + i * 0.32) * 100) / 100}s" x="${x}.5" y="${y}.5" width="${TW - 1}" height="31" rx="6" fill="${C.g4}" fill-opacity=".07" stroke="${C.g4}" opacity="0"/>`
        + icon(ic.path, x + 9, y + 9, 14, C.g4) + text(x + 28, y + 20.5, ic.title, { size: 11 }) + '</g>';
      i++;
    });
  });
  const css = `@keyframes hov{0%,9%,100%{opacity:0}3%,6%{opacity:1}}
.t{animation:fade .5s both}.h{animation:hov ${n1(total * 0.32 + 1.5)}s infinite}`;
  return svg(W, H, `Tech stack: ${CONFIG.tech.map(([c, s]) => `${c}: ${s.map((x) => ICONS[x].title).join(', ')}`).join('. ')}`, css, out);
}

/* ────────────────────────────────── projects ───────────────────────────────── */
function project(r) {
  const W = 272, H = 158;
  const tot = Object.values(r.langs).reduce((a, b) => a + b, 0) || 1;
  const langs = Object.entries(r.langs).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const labelBudget = 24;
  const labelLimit = langs.reduce((sum, [label]) => sum + label.length, 0) > labelBudget
    ? Math.floor(labelBudget / langs.length) : labelBudget;
  const desc = (r.description || '').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
  const short = shorten(desc, 32);
  const nm = shorten(r.name, 18);
  let out = icon(OCT.repo, 18, 19, 17, C.g3, 16) + text(44, 33, nm, { size: 15, weight: 700 })
    + text(44, 49, shorten(r.full_name, 30), { size: 9.5, fill: C.mute })
    + text(18, 82, short, { size: 12 });
  // 3×3 badge
  const b = []; for (let k = 0; k < 9; k++) b.push(k);
  out += b.map((k) => `<rect class="bd" style="animation-delay:${n1(((k % 3) + Math.floor(k / 3)) * 0.18)}s" x="${W - 46 + (k % 3) * 9}" y="${18 + Math.floor(k / 3) * 9}" width="7" height="7" rx="1.5" fill="${LV[1 + ((hash(k, r.name.length) % 4))]}"/>`).join('');
  // language bar made of cells
  let x = 18, k = 0;
  langs.forEach(([l, v], i) => { const n = Math.max(1, Math.round((v / tot) * 22)); const cells = []; for (let j = 0; j < n && k < 22; j++, k++) cells.push([18 + k * 10.8, 100]); out += sq(cells, 8, [C.g4, C.g3, C.g2][i]); });
  langs.forEach(([l], i) => { out += `<rect x="${x}" y="${H - 27}" width="8" height="8" rx="2" fill="${[C.g4, C.g3, C.g2][i]}"/>` + text(x + 12, H - 19.5, shorten(l, labelLimit), { size: 10, fill: C.mute }); x += 12 + Math.min(l.length, labelLimit) * 6 + 7; });
  out += icon(OCT.star, W - 50, H - 28.5, 10, C.mute, 16) + text(W - 18, H - 19.5, fmt(r.stargazers_count), { size: 10.5, fill: C.mute, anchor: 'end' });
  const css = `@keyframes bd{0%,40%,100%{opacity:1}20%{opacity:.3}}.bd{animation:bd 3.6s infinite}`;
  return svg(W, H, `${r.name} — ${desc}. ${langs.map((l) => l[0]).join(', ')}. ${r.stargazers_count} stars.`, css, out);
}

/* ─────────────────────────────────── focus ─────────────────────────────────── */
function focus() {
  const W = 840, CW = 258, GAP = 9, top = 54, items = CONFIG.focus;
  const H = top + Math.ceil(items.length / 3) * 44 + 12;
  let out = heading('Current focus', 'what I am learning next');
  items.forEach((label, i) => {
    const x = 24 + (i % 3) * (CW + GAP), y = top + Math.floor(i / 3) * 44;
    out += `<g class="t" style="animation-delay:${n1(0.2 + i * 0.1)}s"><rect x="${x}.5" y="${y}.5" width="${CW - 1}" height="35" rx="6" fill="${C.grid}" stroke="${C.border}"/>`;
    for (let k = 0; k < 4; k++) out += `<rect class="f" style="animation-delay:${n1((1 + i * 0.35 + k * 0.16) * 100) / 100}s" x="${x + 12 + k * 9}" y="${y + 14}" width="7" height="7" rx="1.5" fill="${LV[k + 1]}"/>`;
    out += text(x + 56, y + 22.5, label, { size: 12.5 }) + '</g>';
  });
  const css = `@keyframes f{0%,30%,100%{opacity:1}12%{opacity:.25}}.t{animation:fade .5s both}.f{animation:f 4.2s infinite}`;
  return svg(W, H, `Current focus: ${items.join(', ')}`, css, out);
}

/* ────────────────────────────── divider + links ────────────────────────────── */
function divider() {
  const W = 840, n = 70; let out = '';
  for (let i = 0; i < n; i++) {
    const l = Math.round((1 - Math.abs(i - (n - 1) / 2) / ((n - 1) / 2)) * 4);
    out += `<rect class="d" style="animation-delay:${n1(i * 0.045 * 100) / 100}s" x="${1 + i * 12}" y="2" width="9" height="9" rx="2" fill="${LV[l]}"/>`;
  }
  const css = `@keyframes d{0%,22%,100%{opacity:1}10%{opacity:.25}}.d{animation:d 5s infinite}`;
  return svg(W, 13, 'Section divider', css, out, { frame: false });
}
function link(l) {
  const W = 204, H = 60;
  const arrow = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 1], [1, 2], [0, 3]];
  const out = icon(ICONS[l.icon].path, 16, 19, 22, C.g4) + text(50, 28, l.label, { size: 14, weight: 700 }) + text(50, 43.5, l.sub, { size: 9.5, fill: C.mute })
    + `<g class="a">${arrow.map(([x, y]) => `<rect x="${W - 38 + x * 5}" y="${21 + y * 5}" width="4" height="4" rx="1" fill="${x === 3 || y === 0 ? C.g4 : C.g3}"/>`).join('')}</g>`;
  const css = `@keyframes a{0%,60%,100%{transform:translate(0,0)}30%{transform:translate(2px,-2px)}}.a{animation:a 2.8s infinite}`;
  return svg(W, H, `${l.label}: ${l.sub}`, css, out);
}

/* ──────────────────────────────── README ────────────────────────────────── */
function image(name, alt, width, href) {
  const img = `<img src="./assets/${name}" width="${width}" alt="${esc(alt)}" />`;
  const picture = `<picture><source media="(max-width: 767px), (max-width: 959px) and (pointer: coarse)" srcset="./assets/mobile/${name}" />${img}</picture>`;
  return href ? `<a href="${esc(href)}">${picture}</a>` : picture;
}

const centered = (...lines) => `<p align="center">\n${lines.filter(Boolean).join('\n')}\n</p>`;
const projectFile = (repo) => {
  const [owner, name] = repo.full_name.split('/');
  return owner.toLowerCase() === CONFIG.username ? `project-${name}.svg` : `projects/${owner}/${name}.svg`;
};

function readme(data, user, files) {
  const github = `https://github.com/${user.login}`;
  const alt = (name, fallback) => files[name]?.match(/<title>(.*?)<\/title>/s)?.[1]
    .replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&') ?? fallback;
  const card = (name, fallback, width = 840, href) => image(name, alt(name, fallback), width, href);
  const divider = centered(image('divider.svg', '', 840));
  const featured = data?.featured ?? CONFIG.originalProjects.map((name) => ({
    name, full_name: `${user.login}/${name}`, html_url: `${github}/${name}`,
  }));
  const projectLinks = featured.map((r) => card(projectFile(r), r.name, 272, r.html_url));
  const title = data?.featuredSource === 'pinned' ? 'Pinned projects' : 'Featured projects';
  const calendarNote = data ? (data.today ? '' : `[View contribution activity on GitHub](${github}#contribution-activity).`)
    : '<p align="center"><sub>GitHub figures below are from the supplied artwork. The first live refresh replaces them with API data.</sub></p>';
  return [
    '<!-- Generated by scripts/generate.mjs. See SETUP.md for maintenance. -->',
    centered(card('hero.svg', `${user.login} · ${user.name || CONFIG.role}`, 840, github)),
    `I build web projects with React and Node.js and am deepening my work in backend architecture, system design, and AI tools.`,
    centered(card('about.svg', 'About me')),
    divider,
    centered(card('contributions.svg', 'GitHub contribution grid', 840, `${github}#contribution-activity`)),
    calendarNote,
    centered(card('stats.svg', 'GitHub statistics', 415), card('languages.svg', 'Repository languages', 415)),
    centered(card('activity.svg', 'Recent repository activity')),
    divider,
    centered(card('tech.svg', 'Technology stack')),
    `## ${title}`,
    projectLinks.length ? centered(...projectLinks) : `[Browse repositories](${github}?tab=repositories)`,
    centered(card('focus.svg', 'Current focus')),
    divider,
    '## Contact',
    centered(...CONFIG.links.map((l) => card(`link-${l.id}.svg`, l.label, 204, l.url))),
  ].filter(Boolean).join('\n\n') + '\n';
}

function writeChanged(path, content, checkOnly = false) {
  if (existsSync(path) && readFileSync(path, 'utf8') === content) return;
  if (checkOnly) throw new Error(`${path.slice(ROOT.length + 1)} is missing or stale. Run node scripts/generate.mjs --offline.`);
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  writeFileSync(temp, content);
  renameSync(temp, path);
  console.log(`Updated ${path.slice(ROOT.length + 1)}`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some((arg) => !['--offline', '--check'].includes(arg))) {
    throw new Error('Usage: node scripts/generate.mjs [--offline | --check]');
  }
  const checkOnly = args.includes('--check');
  const offline = checkOnly || args.includes('--offline');
  const previous = existsSync(SNAPSHOT) ? JSON.parse(readFileSync(SNAPSHOT, 'utf8')) : null;
  if (previous && previous.user?.login?.toLowerCase() !== CONFIG.username) throw new Error('Snapshot account does not match the profile');
  const snapshot = offline ? previous : await fetchProfile(CONFIG.username, previous, {
    token: process.env.GITHUB_TOKEN || process.env.GH_TOKEN,
    graphToken: process.env.PROFILE_GRAPHQL_TOKEN,
  });
  const data = snapshot ? renderData(snapshot) : null;
  const user = data?.user ?? { login: CONFIG.username, location: CONFIG.location };
  const files = {
    'hero.svg': hero({ user }), 'about.svg': about({ user }),
    'tech.svg': tech(), 'focus.svg': focus(), 'divider.svg': divider(),
    ...Object.fromEntries(CONFIG.links.map((l) => [`link-${l.id}.svg`, link(l)])),
  };
  if (data) {
    Object.assign(files, {
      'stats.svg': stats(data), 'languages.svg': languages(data),
      'contributions.svg': contributions(data), 'activity.svg': activity(data),
      ...Object.fromEntries(data.featured.map((repo) => [projectFile(repo), project(repo)])),
    });
  } else {
    console.warn('Offline with the supplied artwork. Run a live refresh to create data/github.json.');
    for (const name of ['stats', 'languages', 'contributions', 'activity', ...CONFIG.originalProjects.map((n) => `project-${n}`)]) {
      files[`${name}.svg`] = readFileSync(join(OUT, `${name}.svg`), 'utf8')
        .replace(/#39D353|#26A641|#006D32|#0E4429/g, (color) => ({
          '#39D353': C.g4, '#26A641': C.g3, '#006D32': C.g2, '#0E4429': C.g1,
        })[color]);
    }
  }
  const markdown = readme(data, user, files);
  for (const [name, body] of Object.entries(files)) {
    writeChanged(join(OUT, name), body, checkOnly);
    // The SVG geometry already represents the finished frame, including in the supplied artwork.
    const css = name === 'hero.svg' ? TEXT_CSS + HERO_LOAD_CSS : TEXT_CSS;
    const mobile = body.replace(/<style>[\s\S]*?<\/style>/, () => `<style>${css}</style>`)
      .replace(/ style="animation-delay:[-\d.,s ]+"/g, '');
    writeChanged(join(OUT, 'mobile', name), mobile, checkOnly);
  }
  writeChanged(join(ROOT, 'README.md'), markdown, checkOnly);
  if (snapshot && !offline) {
    writeChanged(SNAPSHOT, JSON.stringify(snapshot, null, 2) + '\n');
  }
}
main().catch((error) => {
  console.error(`Profile refresh failed: ${error.message}`);
  process.exitCode = 1;
});
