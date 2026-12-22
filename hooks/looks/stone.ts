// B2 石刻天文图: lighting the five palaces. The old sky has a palace to each
// quarter and one at the pole; each load of fuel lights one. Sending turns the
// Dipper, and the stars draw out into trails round the pole.

import { FULL, arc, f, f3, fbm, glint, probe, radial, rng, starTone } from './kit'
import type { Ctx, Drawn, Look } from './kit'

const [cx, cy, r] = [1404, 204, 298] as const
const CENTRE = `transform-origin:${cx}px ${cy}px;`
const pt = (deg: number, q: number): [number, number] => [cx + q * Math.sin((deg * Math.PI) / 180), cy - q * Math.cos((deg * Math.PI) / 180)]

/** The mansions: name, how many of the old 365¼ degrees it spans, how many stars it has. */
const PALACES: readonly [name: string, houses: readonly (readonly [house: string, wide: number, stars: number])[]][] = [
  ['苍龙', [['角', 12, 2], ['亢', 9, 4], ['氐', 15, 4], ['房', 5, 4], ['心', 5, 3], ['尾', 18, 9], ['箕', 11, 4]]],
  ['玄武', [['斗', 26, 6], ['牛', 8, 6], ['女', 12, 4], ['虚', 10, 2], ['危', 17, 3], ['室', 16, 2], ['壁', 9, 2]]],
  ['白虎', [['奎', 16, 16], ['娄', 12, 3], ['胃', 14, 3], ['昴', 11, 7], ['毕', 16, 8], ['觜', 2, 3], ['参', 9, 7]]],
  ['朱雀', [['井', 33, 8], ['鬼', 4, 4], ['柳', 15, 8], ['星', 7, 7], ['张', 18, 6], ['翼', 18, 22], ['轸', 17, 4]]],
]
const DIPPER: readonly (readonly [number, number])[] = [[-33, -26], [-15, -37], [-4, -27], [10, -22], [13, -5], [33, -3], [36, -21]]


/** The chart cut once: each palace's rays, names and stars, by its place on the rim. */
const CHART = (() => {
  const g = rng(1247)
  let at = 0
  return PALACES.map(([name, houses]) => {
    const from = (at / 365) * 360
    let rays = ''
    let rings = ''
    let links = ''
    let names = ''
    for (const [house, wide, many] of houses) {
      const a0 = (at / 365) * 360
      const a1 = ((at + wide) / 365) * 360
      rays += `M${pt(a0, r * 0.2).map(f).join(' ')}L${pt(a0, r * 0.915).map(f).join(' ')}`
      if (wide > 4) {
        const [x, y] = pt((a0 + a1) / 2, r * 0.957)
        names += `<text transform="translate(${f(x)} ${f(y)}) rotate(${f((a0 + a1) / 2)})" y="4.5" text-anchor="middle">${house}</text>`
      }
      // The house's own stars, as many as it is counted to have, in a chain that keeps inside it.
      const pad = Math.min(2.2, (a1 - a0) * 0.18)
      let deg = a0 + pad + g() * (a1 - a0 - 2 * pad)
      let q = r * (0.62 + g() * 0.2)
      let way = g() < 0.5 ? 1 : -1
      let prev: [number, number] | undefined
      let first: [number, number] | undefined
      for (let k = 0; k < many; k++) {
        const [x, y] = pt(deg, q)
        rings += `M${f(x - 2)} ${f(y)}a2 2 0 1 0 4 0a2 2 0 1 0 -4 0`
        if (prev !== undefined) links += `M${f(prev[0])} ${f(prev[1])}L${f(x)} ${f(y)}`
        first ??= [x, y]
        prev = [x, y]
        const hop = 9 + g() * 9
        const turn = (hop / q) * 57.3 * way * (0.35 + g() * 0.65)
        if (deg + turn < a0 + pad || deg + turn > a1 - pad) way = -way
        deg = Math.min(a1 - pad, Math.max(a0 + pad, deg + (hop / q) * 57.3 * way * (0.35 + g() * 0.65)))
        q = Math.min(r * 0.89, Math.max(r * 0.42, q + (g() - 0.46) * 22))
      }
      if (many === 4 && first !== undefined && prev !== undefined) links += `M${f(prev[0])} ${f(prev[1])}L${f(first[0])} ${f(first[1])}`
      at += wide
    }
    return { name, from, to: (at / 365) * 360, rays, rings, links, names }
  })
})()
/** How far the chart is turned when so much is loaded: the palace just lit stands at the foot. */
const TURNS = [198, ...CHART.map(c => 180 - (c.from + c.to) / 2), -150]
const turned = (n: number): number => TURNS[n] ?? 0

function stone({ p, pick, s, view }: Ctx, lit: number, was: number, seen: { outer: string; middle: string; inner: string }): string {
  const { turns, phase } = view
  let plain = ''
  let red = ''
  CHART.forEach((c, i) => {
    plain += `<path d="${c.rays}" stroke-width=".7" opacity=".34"/><path d="${c.links}" stroke-width=".9" opacity=".62"/><path d="${c.rings}" stroke-width="1" fill="${p.bg}" opacity=".9"/>`
    if (i >= Math.max(lit, was)) return
    const on = i < lit
    const old = i < was
    const [ax, ay] = pt(c.from, r * 0.915)
    const [bx, by] = pt(c.to, r * 0.915)
    const [ix, iy] = pt(c.to, r * 0.2)
    const [jx, jy] = pt(c.from, r * 0.2)
    const wide = c.to - c.from > 180 ? 1 : 0
    const mid = (c.from + c.to) / 2
    const word = [...c.name].map((ch, k) => {
      const [x, y] = pt(mid, r * (k ? 0.468 : 0.36))
      return `<text class="kai" transform="translate(${f(x)} ${f(y)}) rotate(${f(mid + 180)})" y="9" text-anchor="middle" font-size="27">${ch}</text>`
    }).join('')
    red += `<g ${s.once(old ? 'opacity:1' : 'opacity:0', on ? 'opacity:1' : 'opacity:0', old === on ? 0 : 1.1, { delay: on ? 0.55 + Math.max(0, i - was) * 0.2 : 0 })}><path d="M${f(ax)} ${f(ay)}A${f(r * 0.915)} ${f(r * 0.915)} 0 ${wide} 1 ${f(bx)} ${f(by)}L${f(ix)} ${f(iy)}A${f(r * 0.2)} ${f(r * 0.2)} 0 ${wide} 0 ${f(jx)} ${f(jy)}Z" fill="${p.warm}" stroke="none" opacity="${pick(0.12, 0.09)}"/><path d="${c.links}" stroke-width="1.7"/><path d="${c.rings}" stroke-width="1.2" fill="${p.warm}"/><path d="${arc(cx, cy, r * 0.957, c.from + 1, c.to - 1)}" stroke-width="22" opacity="${pick(0.3, 0.2)}"/><g fill="${p.warm}" stroke="none">${word}</g></g>`
  })
  // The river of stars, as two wandering banks.
  const wave = fbm(88, 4)
  const bank = (shift: number, seed: number): string => {
    let d = ''
    for (let i = 0; i <= 56; i++) {
      const t = -1 + i / 28
      const x = t * r * 0.9
      const y = Math.sqrt(Math.max(0, 1 - t * t)) * r * 0.48 + shift + wave(i * 0.17 + seed) * 18
      if (Math.hypot(x, y) < r * 0.905) d += `${d === '' ? 'M' : 'L'}${f(cx + x)} ${f(cy + y)}`
    }
    return d
  }
  let ticks = ''
  for (let i = 0; i < 183; i++) {
    const a = (i * 2 * 360) / 366
    ticks += `M${pt(a, r).map(f).join(' ')}L${pt(a, r * (i % 5 ? 1.018 : 1.036)).map(f).join(' ')}`
  }
  // Guest stars: what the old records called a star that had not been there before.
  let guests = ''
  const many = Math.min(turns, 8)
  for (let n = 0; n < many; n++) {
    const g = rng(1054 + n * 7)
    const [x, y] = pt(150 + n * 137.5 + g() * 12, r * (0.36 + ((n * 0.618) % 1) * 0.44))
    const isNew = phase === 'arrive' && n === many - 1
    const at = `transform-origin:${f(x)}px ${f(y)}px;`
    guests += `<g ${isNew ? s.play('from{transform:scale(0);opacity:0}45%{transform:scale(2.4);opacity:1}to{transform:scale(1);opacity:1}', 'transform:scale(1);opacity:1', 1.9, { ease: 'cubic-bezier(.2,.7,.2,1)', delay: 2.7, base: at }) : ''}><circle cx="${f(x)}" cy="${f(y)}" r="17" fill="url(#red)" opacity=".7"/>${glint(x, y, 9, p.warm)}</g>`
  }
  const spin = `<g fill="none" stroke="${p.ink}">${plain}<g stroke-width=".8" opacity=".4"><path d="${bank(0, 1)}"/><path d="${bank(38, 9)}"/></g></g><g class="kai" font-size="12.5" fill="${p.ink}" opacity=".85">${CHART.map(c => c.names).join('')}</g><path d="${ticks}" stroke="${p.ink}" stroke-width=".7" opacity=".6" fill="none"/><g fill="none" stroke="${p.warm}" stroke-linejoin="round">${red}</g>${guests}`

  const isPole = lit >= FULL
  const wasPole = was >= FULL
  const stars = (isLit: boolean): string => DIPPER.map(([x, y]) => `<circle cx="${cx + x}" cy="${cy + y + 14}" r="${isLit ? 3.4 : 2.4}"/>`).join('')
  const plough = `M${DIPPER.slice(0, 5).map(([x, y]) => `${cx + x} ${cy + y + 14}`).join('L')}L${cx + 33} ${cy + 11}L${cx + 36} ${cy - 7}L${cx + 10} ${cy - 8}`
  const pole =
    `<g><circle cx="${cx}" cy="${cy}" r="${f(r * 0.2)}" fill="${p.bg}" fill-opacity=".5" stroke="${p.ink}" stroke-width="1.1"/><path d="${plough}" fill="none" stroke="${p.ink}" stroke-width="1.1" opacity=".85"/><g fill="${p.ink}">${stars(false)}</g>` +
    (isPole || wasPole ? `<g ${s.once(wasPole ? 'opacity:1' : 'opacity:0', isPole ? 'opacity:1' : 'opacity:0', isPole === wasPole ? 0 : 1, { delay: isPole ? 0.5 : 0 })}><circle cx="${cx}" cy="${cy}" r="${f(r * 0.34)}" fill="url(#red)"/><path d="${plough}" fill="none" stroke="${p.warm}" stroke-width="2.2"/><g fill="${p.warm}">${stars(true)}</g></g>` : '') +
    '</g>'
  const frame = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#stone)"/><g fill="none" stroke="${p.ink}"><circle cx="${cx}" cy="${cy}" r="${f(r * 0.915)}" stroke-width="1"/><circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="${f(r * 0.55)}" stroke-width=".9" opacity=".6"/></g>`
  const ecliptic = `<circle cx="${f(cx + r * 0.105)}" cy="${f(cy - r * 0.07)}" r="${f(r * 0.55)}" fill="none" stroke="${p.ink}" stroke-width=".9" opacity=".6"/>`
  return `${frame}<g ${seen.outer}>${spin}</g><g ${seen.middle}>${ecliptic}</g><g ${seen.inner}>${pole}</g>`
}

/**
 * Star trails: what a night's turning leaves on one plate. Three bands of arcs,
 * each a few shapes, come up one after another while the plate turns as one.
 */
function trails({ p, s, view }: Ctx): string {
  const { phase } = view
  const g = rng(365)
  const bands = [new Map<string, string>(), new Map<string, string>(), new Map<string, string>()] as const
  for (let i = 0; i < 66; i++) {
    const q = 24 + Math.pow(i / 66, 1.35) * 900 + g() * 8
    const a = g() * 360
    const long = 24 + g() * 56
    const o = Math.round((0.24 + g() * 0.5) * (q < 340 ? 1 : q < 640 ? 0.6 : 0.36) * 5) / 5 || 0.12
    const tone = g() > 0.93 ? p.warm : starTone(p, Math.pow(g(), 1.6))
    const key = `stroke="${tone}" stroke-width="${g() > 0.5 ? 1.9 : 1}" opacity="${f3(o)}"`
    const band = bands[q < 190 ? 0 : q < 430 ? 1 : 2]
    band.set(key, `${band.get(key) ?? ''}${arc(cx, cy, q, a, a + long)}`)
  }
  const spun = phase === 'arrive' ? `style="${CENTRE}transform:rotate(0deg)"` : s.glide('transform:rotate(58deg)', 'transform:rotate(0deg)', phase === 'jump' ? 9 : 0, 'to{transform:rotate(-360deg)}', 170, { base: CENTRE })
  return `<g ${spun} fill="none">${bands.map((band, i) => `<g ${s.once('opacity:0', 'opacity:1', phase === 'jump' ? 1.1 : 0, { delay: 0.3 + i * 0.28 })}>${[...band].map(([key, d]) => `<path d="${d}" ${key}/>`).join('')}</g>`).join('')}</g>`
}

/** The chart as it goes: its lit palaces and its rings alone, gone in under a second. */
function parting({ p }: Ctx, lit: number): string {
  const shown = CHART.map((c, i) => `<path d="${c.links}" stroke="${i < lit ? p.warm : p.ink}" stroke-width="${i < lit ? 1.7 : 0.9}" opacity="${i < lit ? 1 : 0.5}"/>`).join('')
  const plough = `M${DIPPER.map(([x, y]) => `${cx + x} ${cy + y + 14}`).join('L')}`
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#stone)"/><g fill="none"><g transform="rotate(${f(turned(lit))} ${cx} ${cy})">${shown}</g><g stroke="${p.ink}"><circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="${f(r * 0.915)}"/><circle cx="${cx}" cy="${cy}" r="${f(r * 0.2)}"/></g><path d="${plough}" transform="rotate(${-24 * lit} ${cx} ${cy})" stroke="${lit >= FULL ? p.warm : p.ink}" stroke-width="1.8"/></g>`
}

function draw(ctx: Ctx): Drawn {
  const { p, pick, s, view } = ctx
  const { phase, level, fromLevel, quiet, fromQuiet } = view
  const isAway = phase === 'jump' || phase === 'work'
  const turn = (n: number): string => `transform:rotate(${f(n)}deg)`
  const slow = { ease: 'cubic-bezier(.45,0,.2,1)', base: CENTRE }

  let seen: { outer: string; middle: string; inner: string }
  if (phase === 'jump') {
    seen = { outer: '', middle: '', inner: '' }
  } else if (phase === 'arrive') {
    const stopping = { ease: 'cubic-bezier(.1,.6,.2,1)', base: CENTRE, delay: 0.3 }
    seen = { outer: s.once(turn(turned(0) + 22), turn(turned(0)), 2.4, stopping), middle: '', inner: s.once(turn(50), turn(0), 2.4, stopping) }
  } else {
    // As the palaces light, the Dipper's handle goes round with them.
    seen = { outer: s.once(turn(turned(fromLevel)), turn(turned(level)), 1.5, slow), middle: s.once(turn(-12 * fromLevel), turn(-12 * level), 1.5, slow), inner: s.once(turn(-24 * fromLevel), turn(-24 * level), 1.5, slow) }
  }
  const dim = (q: number): string => f3(1 - 0.7 * q)
  const lean = (n: number): string => `transform:scale(${f3(1 + 0.12 * (n / FULL))})`
  const camera =
    phase === 'jump'
      ? s.once(`${lean(level)};opacity:1`, `${lean(level)};opacity:0`, 0.75, { ease: 'ease-out', base: CENTRE })
      : phase === 'arrive'
        ? s.once('transform:scale(1);opacity:0', `transform:scale(1);opacity:${dim(quiet)}`, 1.4, { ease: 'ease', delay: 0.5, base: CENTRE })
        : s.once(`${lean(fromLevel)};opacity:${dim(fromQuiet)}`, `${lean(level)};opacity:${phase === 'dock' ? 0.5 : dim(quiet)}`, 1.5, { base: CENTRE })
  const chart = phase === 'work' ? '' : phase === 'jump' ? `<g ${camera}>${parting(ctx, level)}</g>` : `<g ${camera}>${stone(ctx, phase === 'arrive' || phase === 'dock' ? 0 : level, phase === 'arrive' ? 0 : fromLevel, seen)}</g>`
  const plate = isAway || phase === 'arrive' ? `<g ${phase === 'arrive' ? s.once('opacity:1', 'opacity:0', 0.9) : ''}>${trails(ctx)}</g><circle cx="${cx}" cy="${cy}" r="130" fill="url(#pole)" ${phase === 'arrive' ? s.once('opacity:1', 'opacity:0', 1.4) : ''}/>` : ''

  // ---- the craft: at the foot of the chart, sighting up it to the pole
  const [x, y] = pt(180, r * 1.105)
  const warm = (n: number): string => `opacity:${f3(n / FULL)}`
  const craft = `<g ${
    phase === 'jump'
      ? s.once('transform:translate(0px,0px) scale(1);opacity:1', `transform:translate(0px,${f(cy - y)}px) scale(.12);opacity:0`, 1.7, { ease: 'cubic-bezier(.7,0,.8,.5)', delay: 0.15, base: `transform-origin:${f(x)}px ${f(y)}px;` })
      : phase === 'work'
        ? 'style="opacity:0"'
        : phase === 'arrive'
          ? 'style="opacity:0"'
          : s.once(`opacity:${fromQuiet === 1 ? 0 : 1}`, `opacity:${quiet === 1 ? 0 : 1}`, 1.2)
  }><circle cx="${f(x)}" cy="${f(y)}" r="40" fill="url(#red)" ${s.once(warm(fromLevel), warm(phase === 'dock' ? 3 : level), 1)}/>${probe(p, x, y, -90, 1.08)}</g>`
  return {
    defs:
      radial(`stone`, [[0, p.mid, pick(0.6, 0.5)], [0.86, p.mid, pick(0.46, 0.36)], [1, p.mid, pick(0.72, 0.56)]]) +
      radial(`red`, [[0, p.warm, 0.5], [0.4, p.warm, 0.18], [1, p.warm, 0]]) +
      radial(`pole`, [[0, pick('#ffffff', p.warm), pick(0.5, 0.35)], [0.12, pick(p.lit, p.warm), 0.2], [1, pick(p.lit, p.warm), 0]]),
    back: '',
    scene: plate + chart,
    front: craft,
  }
}

export const STONE: Look = {
  name: '石刻',
  play: '一宫宫点亮，转成一圈圈星轨',
  also: ['石刻天文图', '天文图', '二十八宿', 'b2', 'stars'],
  picture: { crop: [800, 0, 800, 450], load: 3 },
  parts: { verse: 'columns', course: 'axis', fleet: 'stars' },
  alt: '一幅石刻的古天文图，正中是北斗',
  night: { bg: '#0d0e0f', ink: '#ece7d9', muted: '#a09b8f', line: '#a8a495', warm: '#ee5e3e', edge: '#fffaf0', lit: '#cfcabb', mid: '#292b2d', deep: '#0b0c0d', limb: '#a8a495', ring1: '#a8a495', ring2: '#a8a495', ring3: '#a8a495', star0: '#ece7d9', star1: '#cddcf5', star2: '#ffd9b0', star3: '#ffffff' },
  day: { bg: '#f1ebdc', ink: '#26221a', muted: '#655d4c', line: '#81775f', warm: '#b42d1a', edge: '#26221a', lit: '#51493a', mid: '#ded2b5', deep: '#ede4cd', limb: '#81775f', ring1: '#81775f', ring2: '#81775f', ring3: '#81775f', star0: '#26221a', star1: '#5a5342', star2: '#7a6f57', star3: '#b42d1a' },
  draw,
}
