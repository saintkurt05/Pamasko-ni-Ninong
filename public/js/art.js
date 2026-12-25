// All illustrations are drawn here as SVG, so there are no image downloads.
const C = { red: '#c8202f', redDark: '#9c1522', gold: '#f2b632', goldDark: '#d1901b', green: '#1b8157', greenDark: '#0f5f40', cream: '#fff3d9', creamDark: '#f0d9ab', ink: '#3a1512' };
const pt = (r, deg) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)].map((n) => n.toFixed(1)).join(',');

/** A Filipino star lantern: faceted star, ring of chasing bulbs, two paper tails. */
export function parol() {
  let rays = '';
  let facets = '';
  let bulbs = '';
  const pairs = [[C.red, C.redDark], [C.gold, C.goldDark], [C.red, C.redDark], [C.gold, C.goldDark], [C.red, C.redDark]];
  for (let i = 0; i < 5; i++) {
    const a = -90 + 72 * i;
    facets += `<path d="M0,0 L${pt(41, a - 36)} L${pt(100, a)}Z" fill="${pairs[i][0]}"/><path d="M0,0 L${pt(100, a)} L${pt(41, a + 36)}Z" fill="${pairs[i][1]}"/>`;
    rays += `<path d="M${pt(41, a)} L${pt(94, a + 36 - 14)} A94 94 0 0 1 ${pt(94, a + 36 + 14)} L${pt(41, a + 72)}Z" fill="${i % 2 ? C.greenDark : C.green}"/>`;
  }
  for (let i = 0; i < 25; i++) bulbs += `<circle class="bulb b${i % 3}" cx="${pt(104, i * 14.4).split(',')[0]}" cy="${pt(104, i * 14.4).split(',')[1]}" r="4.6"/>`;
  const petals = Array.from({ length: 10 }, (_, i) => `<ellipse cx="0" cy="-14" rx="5" ry="11" fill="${i % 2 ? C.gold : C.cream}" transform="rotate(${i * 36})"/>`).join('');
  const tail = (x, cls) => `<g transform="translate(${x} 96)"><g class="tail ${cls}">
    <circle cy="8" r="11" fill="${C.gold}"/><circle cy="8" r="5" fill="${C.red}"/>
    ${[-10, -5, 0, 5, 10].map((o, i) => `<path d="M${o / 2},18 Q${o * 1.2},45 ${o * 1.5},${74 - Math.abs(o)}" stroke="${[C.red, C.cream, C.gold, C.cream, C.red][i]}" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('')}
  </g></g>`;
  return `<svg class="parol" viewBox="-125 -170 250 350" aria-hidden="true"><path d="M0,-170 V-100" stroke="${C.creamDark}" stroke-width="2"/>
    ${tail(-58, 't1')}${tail(58, 't2')}
    <circle r="104" fill="#0a3024" stroke="${C.creamDark}" stroke-width="3"/>${rays}<g class="star">${facets}</g>${petals}<circle r="8" fill="${C.red}"/>${bulbs}</svg>`;
}

/** The gift box character. Its eyes open a little more with each tap. */
export function giftBox({ box = C.red, shade = C.redDark, ribbon = C.gold, ribbonShade = C.goldDark, dots = true } = {}) {
  const spots = dots ? [[42, 124], [70, 204], [176, 128], [202, 176], [38, 176], [166, 208]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${C.cream}" opacity=".55"/>`).join('') : '';
  const eye = (x) => `<g class="eye" transform="translate(${x} 158)"><path class="eye-shut" d="M-11,0 Q0,9 11,0" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>
    <g class="eye-open"><ellipse rx="10" ry="12" fill="${C.ink}"/><circle cx="3.5" cy="-4.5" r="3.6" fill="#fff"/><circle cx="-3" cy="4" r="1.8" fill="#fff"/></g></g>`;
  return `<svg class="gift" viewBox="0 0 240 240" aria-hidden="true">
    <ellipse class="gift-shadow" cx="120" cy="228" rx="96" ry="9" fill="#04150f" opacity=".45"/>
    <g class="gift-body"><rect x="24" y="92" width="192" height="134" rx="14" fill="${box}"/><path d="M24,92 h192 v16 h-192Z" fill="${shade}"/>${spots}
      <rect x="102" y="92" width="36" height="134" fill="${ribbon}"/><rect x="102" y="92" width="36" height="16" fill="${ribbonShade}"/>
      ${eye(74)}${eye(166)}
      <ellipse cx="56" cy="180" rx="11" ry="7" fill="#ff9d8f" opacity=".7"/><ellipse cx="184" cy="180" rx="11" ry="7" fill="#ff9d8f" opacity=".7"/>
      <path class="mouth-sleep" d="M112,180 q8,6 16,0" fill="none" stroke="${C.ink}" stroke-width="4.5" stroke-linecap="round"/>
      <path class="mouth-open" d="M106,174 h28 q0,20 -14,20 t-14,-20Z" fill="${C.ink}"/></g>
    <g class="gift-lid"><rect x="12" y="62" width="216" height="38" rx="10" fill="${box}"/><path d="M12,88 h216 v2 a10,10 0 0 1 -10,10 h-196 a10,10 0 0 1 -10,-10Z" fill="${shade}"/><rect x="102" y="62" width="36" height="38" fill="${ribbon}"/>
      <path d="M120,60 C96,8 44,14 54,42 C60,60 96,62 120,60Z" fill="${ribbon}"/><path d="M120,60 C144,8 196,14 186,42 C180,60 144,62 120,60Z" fill="${ribbon}"/>
      <path d="M114,56 C98,30 72,28 74,42 C78,52 98,56 114,56Z" fill="${ribbonShade}"/><path d="M126,56 C142,30 168,28 166,42 C162,52 142,56 126,56Z" fill="${ribbonShade}"/>
      <rect x="107" y="44" width="26" height="24" rx="9" fill="${ribbon}" stroke="${ribbonShade}" stroke-width="3"/></g></svg>`;
}

export const giftColors = [
  { box: C.green, shade: C.greenDark, ribbon: C.cream, ribbonShade: C.creamDark },
  { box: C.red, shade: C.redDark, ribbon: C.gold, ribbonShade: C.goldDark },
  { box: C.gold, shade: C.goldDark, ribbon: C.red, ribbonShade: C.redDark, dots: false },
];

/** Strings of lights with paper flags, like a barangay street in December. */
export function streetLights() {
  let out = '';
  const strand = (y, sag, offset) => {
    let s = `<path d="M-10,${y} Q200,${y + sag * 2} 410,${y}" fill="none" stroke="#062219" stroke-width="2"/>`;
    for (let i = 0; i <= 12; i++) {
      const t = (i + 0.5) / 13;
      const x = -10 + 420 * t;
      const cy = y + sag * 4 * t * (1 - t);
      s += (i + offset) % 2
        ? `<circle class="bulb b${i % 3}" cx="${x}" cy="${cy + 6}" r="5"/>`
        : `<path d="M${x - 9},${cy} h18 l-9,18Z" fill="${[C.red, C.cream, C.green][i % 3]}"/>`;
    }
    return s;
  };
  out += strand(4, 22, 0) + strand(-6, 46, 1);
  return `<svg class="lights" viewBox="0 0 400 80" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
}

export function village() {
  const far = '#0d4635';
  const near = '#072a20';
  const glow = C.gold;
  const palm = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${near}" stroke-linecap="round"><path d="M0,0 Q-8,-50 6,-100" stroke-width="8"/>${[[-52, -92], [-40, -128], [2, -146], [50, -130], [64, -94], [30, -76], [-24, -70]].map(([a, b]) => `<path d="M6,-100 Q${a * 0.5 + 4},${b - 14} ${a},${b + 14}" stroke-width="9"/>`).join('')}</g>`;
  const kubo = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-46,0 V-30 M46,0 V-30 M-16,0 V-30 M16,0 V-30" stroke="${near}" stroke-width="6"/><rect x="-54" y="-72" width="108" height="44" fill="${near}"/><path d="M-78,-66 L-36,-122 H36 L78,-66Z" fill="#0a3629"/><rect class="window" x="-38" y="-60" width="26" height="20" fill="${glow}"/><rect class="window" x="12" y="-60" width="26" height="20" fill="${glow}"/></g>`;
  const church = `<g transform="translate(400 214)" fill="${far}"><rect x="-58" y="-96" width="116" height="96"/><path d="M-58,-96 Q-40,-98 -34,-120 Q-20,-126 0,-146 Q20,-126 34,-120 Q40,-98 58,-96Z"/><path d="M-2,-172 h4 v28 h-4Z M-10,-164 h20 v4 h-20Z"/><rect x="64" y="-128" width="38" height="128"/><path d="M60,-128 L83,-158 L106,-128Z"/><path class="window" d="M-14,0 V-34 a14,14 0 0 1 28,0 V0Z" fill="${glow}"/><circle class="window" cy="-84" r="12" fill="${glow}"/><path class="window" d="M76,-88 v-14 a7,7 0 0 1 14,0 v14Z" fill="${glow}"/></g>`;
  return `<svg class="village" viewBox="0 0 800 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="M0,190 Q140,120 300,176 T600,160 T800,180 V260 H0Z" fill="#0c3d2f"/>${church}
    ${palm(286, 226, 0.8)}${kubo(262, 230, 0.8)}${kubo(556, 232, 0.92)}${palm(506, 232, 0.72)}${palm(640, 234, 1)}${kubo(110, 236, 1)}${palm(40, 236, 1)}${kubo(724, 236, 1)}
    <path d="M0,232 Q120,206 260,226 T520,224 T800,226 V260 H0Z" fill="${C.cream}"/><path d="M0,248 Q200,228 420,244 T800,240 V260 H0Z" fill="${C.creamDark}"/></svg>`;
}
