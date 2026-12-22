// C2 银河竖流: gathering starlight. Typing draws stars out of the river to one
// point ahead of the craft; sending lights it, and the river becomes the road.

import { FULL, above, dots, f, f3, fbm, glint, lerp, probe, radial, rng, sky, starTone, sweep } from './kit'
import type { Ctx, Drawn, Look, Star } from './kit'

/** The river's spine, from its foot to the top right corner, and its lean. */
const spine = (t: number, wave: (x: number) => number): [number, number] => [lerp(1208, 1610, t) + wave(t * 3) * 42, lerp(630, -110, t)]
const LEAN = -61.5
const MID = [1420, 250] as const
/** Where the light is gathered, and the craft under it. */
const [gx, gy] = [1450, 432] as const
const CRAFT = [1408, 494] as const


function galaxy({ p }: Ctx): { defs: string; draw: string } {
  const g = rng(64)
  const wave = fbm(12, 3)
  let glow = ''
  for (let i = 0; i < 26; i++) {
    const t = g() * 1.05
    const [x, y] = spine(t, wave)
    const near = i > 15
    const off = (g() + g() + g() - 1.5) * (near ? 46 : 128)
    const tone = near ? 'c' : (['a', 'b', 'a', 'c'][Math.floor(g() * 4)] ?? 'a')
    const size = near ? 30 + g() * 54 : 60 + g() * 120
    const [ex, ey] = [x + off, y + off * 0.3]
    glow += `<ellipse cx="${f(ex)}" cy="${f(ey)}" rx="${f(size * 0.7)}" ry="${f(size * 1.5)}" transform="rotate(${f(29 + (g() - 0.5) * 16)} ${f(ex)} ${f(ey)})" fill="url(#${tone})" opacity="${f3((near ? 0.4 + g() * 0.36 : 0.32 + g() * 0.32) * lerp(0.3, 1, above(y + size * 0.4)))}"/>`
  }
  // The dust: a broken dark lane along the spine, with feathers off it.
  let dust = ''
  for (let i = 0; i < 19; i++) {
    const t = 0.06 + (i / 19) * 0.96
    const [x, y] = spine(t, wave)
    const feather = i % 3 === 2
    const off = Math.sin(i * 1.3) * 20 + (g() - 0.5) * 26 + (feather ? 30 : 0)
    dust += `<ellipse cx="${f(x + off)}" cy="${f(y)}" rx="${f(feather ? 9 + g() * 9 : 11 + g() * 15)}" ry="${f(50 + g() * 62)}" transform="rotate(${f(feather ? 62 + g() * 24 : 22 + g() * 20)} ${f(x + off)} ${f(y)})" fill="url(#d)" opacity="${f3((feather ? 0.24 + g() * 0.24 : 0.42 + g() * 0.42) * lerp(0.4, 1, above(y)))}"/>`
  }
  const swarm: Star[] = []
  for (let i = 0; i < 760; i++) {
    const [x, y] = spine(g() * 1.06, wave)
    const off = (g() + g() + g() + g() - 2) * 138
    const k = Math.pow(g(), 8)
    swarm.push([x + off, y + off * 0.42 + (g() - 0.5) * 40, 0.4 + k * 1.5, (0.18 + g() * 0.5 + k * 0.3) * above(y), starTone(p, g())])
  }
  // Clusters: a few tight knots.
  for (const [t, off, n] of [[0.78, 54, 34], [0.5, -62, 26], [0.93, -40, 22]] as const) {
    const [x, y] = spine(t, wave)
    for (let i = 0; i < n; i++) {
      const q = Math.pow(g(), 1.7) * 26
      const a = g() * 6.28
      swarm.push([x + off + q * Math.cos(a), y + q * Math.sin(a), 0.4 + g() * 0.5, 0.35 + g() * 0.5, p.star0])
    }
  }
  return {
    defs: radial(`a`, [[0, p.limb, 0.5], [1, p.limb, 0]]) + radial(`b`, [[0, p.ring2, 0.55], [1, p.ring2, 0]]) + radial(`c`, [[0, p.ring1, 0.62], [1, p.ring1, 0]]) + radial(`d`, [[0, p.deep, 0.92], [0.55, p.deep, 0.46], [1, p.deep, 0]]),
    draw: glow + dust + dots(swarm),
  }
}

/** Where the star of the nth turn stands in the river. */
function born(n: number): [x: number, y: number, size: number] {
  const g = rng(400 + n * 17)
  const [x, y] = spine(0.32 + ((n * 0.618) % 1) * 0.6, fbm(12, 3))
  return [x + (g() - 0.5) * 150, y + (g() - 0.5) * 30, 8 + g() * 6]
}

/**
 * The river as a road: a rush of light down its length as the jump begins,
 * then a few quiet strokes that slow and lie still along it.
 */
function flow({ p, s, view }: Ctx): string {
  const { phase } = view
  const isJump = phase === 'jump'
  const place = (at0: number, across: number): number => MID[1] - at0 * 0.88 + across * 0.48
  let out = ''
  if (isJump) {
    const g = rng(808)
    for (let i = 0; i < 22; i++) {
      const across = (g() + g() - 1) * 250
      const len = 90 + g() * 190
      const o = (0.35 + g() * 0.6) * (0.5 + 0.5 * above(place(-120, across)))
      out += `<path d="M${f(-len / 2)} ${f(across)}h${f(len)}" stroke="${starTone(p, g())}" stroke-width="${f(0.9 + g() * 1.5)}" opacity="${f3(o)}" ${s.play('from{transform:translateX(900px)}to{transform:translateX(-1000px)}', 'transform:translateX(-1200px)', 1.15, { ease: 'cubic-bezier(.45,.05,.6,.95)', delay: 0.75 + g() * 1.1 })}/>`
    }
  }
  const g = rng(41)
  for (let i = 0; i < 16; i++) {
    const across = (g() + g() - 1) * 210
    const len = 34 + g() * 92
    const at0 = (g() - 0.5) * 720
    const o = (0.16 + g() * 0.3) * above(place(at0, across) + 20)
    if (o < 0.05) continue
    out += `<g opacity="${f3(o)}"><path d="M${f(at0 - len / 2)} ${f(across)}h${f(len)}" stroke="${starTone(p, g())}" stroke-width="${f(0.8 + g() * 0.7)}" ${s.glide(`transform:translateX(${f(300 + g() * 260)}px);opacity:0`, 'transform:translateX(0px);opacity:1', isJump ? 6 : 0, 'from{transform:translateX(190px);opacity:0}25%{opacity:1}75%{opacity:1}to{transform:translateX(-190px);opacity:0}', 13, { delay: isJump ? 1.6 : 0, phase: g() })}/></g>`
  }
  return `<g transform="translate(${MID[0]} ${MID[1]}) rotate(${LEAN})" stroke-linecap="round">${out}</g>`
}

function draw(ctx: Ctx): Drawn {
  const { p, pick, dark, s, view } = ctx
  const { phase, level, fromLevel, turns, quiet, fromQuiet } = view
  const milk = galaxy(ctx)
  const isAway = phase === 'jump' || phase === 'work'
  const burn = phase === 'jump' ? FULL : phase === 'cruise' ? level : 0

  // ---- the light being gathered
  let motes = ''
  if (phase === 'cruise' && level > fromLevel) {
    const g = rng(50 + level)
    const wave = fbm(12, 3)
    for (let i = 0; i < 26; i++) {
      const [x, y] = spine(0.3 + g() * 0.6, wave)
      const [dx, dy] = [x + (g() - 0.5) * 190 - gx, y + (g() - 0.5) * 60 - gy]
      const secs = 1.1 + g() * 0.9
      const wait = g() * 0.5
      const tone = starTone(p, g())
      // Across and down keep different time, so each comes in on a curve.
      motes += `<g ${s.once(`transform:translateX(${f(dx)}px)`, 'transform:translateX(0px)', secs, { ease: 'cubic-bezier(.7,0,.6,1)', delay: wait })}><g ${s.once(`transform:translateY(${f(dy)}px)`, 'transform:translateY(0px)', secs, { ease: 'cubic-bezier(.2,.1,.4,1)', delay: wait })}><circle cx="${gx}" cy="${gy}" r="${f(1 + g() * 1.7)}" fill="${tone}" ${s.play('from{opacity:0}18%{opacity:1}86%{opacity:.95}to{opacity:0}', 'opacity:0', secs, { delay: wait })}/></g></g>`
    }
  }
  const GATHER = `transform-origin:${gx}px ${gy}px;`
  const swell = (n: number): string => `transform:scale(${f3(n === 0 ? 0.05 : 0.34 + 0.66 * (n / FULL))});opacity:${f3(n === 0 ? 0 : 0.5 + 0.5 * (n / FULL))}`
  // Five marks round the star say how much it holds.
  let hold = ''
  for (let i = 0; i < FULL; i++) {
    const a = -90 + i * 72
    const d = sweep(gx, gy, 31, a + 9, a + 63)
    hold += `<path d="${d}" stroke="${p.line}" stroke-width="1" opacity="${level > 0 || fromLevel > 0 ? 0.32 : 0}"/>`
    if (i < level) hold += `<path d="${d}" stroke="${p.warm}" stroke-width="2.6" ${s.once('opacity:0', 'opacity:1', i >= fromLevel ? 0.7 : 0, { delay: 0.9 })}/>`
  }
  const star =
    `<g fill="none" stroke-linecap="round">${phase === 'cruise' ? hold : ''}</g><g ${phase === 'jump' ? s.play(`from{${swell(Math.max(1, level))}}38%{transform:scale(1.7);opacity:1}to{transform:scale(.4);opacity:0}`, 'opacity:0', 1.3, { ease: 'ease', base: GATHER }) : s.once(swell(fromLevel), swell(burn), 1.2, { delay: phase === 'cruise' && level > fromLevel ? 0.45 : 0, base: GATHER })}>` +
    `<circle cx="${gx}" cy="${gy}" r="96" fill="url(#gain)"/>${glint(gx, gy, 30, pick('#ffffff', p.warm))}<g transform="rotate(45 ${gx} ${gy})">${glint(gx, gy, 14, pick(p.edge, p.warm), 0.8)}</g></g>`
  const shock =
    phase === 'jump'
      ? [0, 0.16].map((wait, i) => `<circle cx="${gx}" cy="${gy}" r="60" fill="none" stroke="${i ? p.lit : p.warm}" stroke-width="${i ? 0.5 : 0.9}" ${s.play('from{transform:scale(.1);opacity:0}15%{opacity:.8}to{transform:scale(8);opacity:0}', 'opacity:0', 1.5, { ease: 'cubic-bezier(.15,.6,.4,1)', delay: 0.34 + wait, base: GATHER })}/>`).join('')
      : ''

  // ---- the craft
  const jet = (n: number): string => `transform:scaleX(${f3(0.15 + 0.85 * (n / FULL))});opacity:${f3(n === 0 ? 0 : 0.4 + 0.6 * (n / FULL))}`
  const [x, y] = CRAFT
  const tilt = (Math.atan2(gy - y, gx - x) * 180) / Math.PI
  const body = `<g transform="translate(${x} ${y}) rotate(${f(tilt)})"><g ${s.once(jet(fromLevel), jet(burn), phase === 'jump' ? 0.3 : 0.9, { base: 'transform-origin:-6px 0px;' })}><path d="M-6 -3.5Q-28 -3 -62 0Q-28 3 -6 3.500Z" fill="url(#jet)"/></g></g>${probe(p, x, y, tilt, 1.15)}`
  const craft = `<g ${
    phase === 'jump'
      ? s.once('transform:translate(0px,0px) scale(1);opacity:1', 'transform:translate(250px,-640px) scale(.35);opacity:0', 1.25, { ease: 'cubic-bezier(.7,0,.8,.5)', delay: 0.36, base: `transform-origin:${x}px ${y}px;` })
      : phase === 'work'
        ? 'style="opacity:0"'
        : phase === 'arrive'
          ? s.once('transform:translate(-200px,190px);opacity:0', 'transform:translate(0px,0px);opacity:1', 2.4, { ease: 'cubic-bezier(.12,.7,.2,1)', delay: 0.9 })
          : ''
  }>${body}</g>`

  // ---- the stars earlier turns left
  let kept = ''
  const many = Math.min(turns, 12)
  for (let n = 0; n < many; n++) {
    const [sx, sy, size] = born(n)
    const isNew = phase === 'arrive' && n === many - 1
    const at = `transform-origin:${f(sx)}px ${f(sy)}px;`
    kept += `<g ${isNew ? s.play('from{transform:scale(0);opacity:0}45%{transform:scale(2.6);opacity:1}to{transform:scale(1);opacity:1}', 'transform:scale(1);opacity:1', 2.2, { ease: 'cubic-bezier(.2,.7,.2,1)', delay: 1.9, base: at }) : ''}><circle cx="${f(sx)}" cy="${f(sy)}" r="${f(size * 1.9)}" fill="url(#gain)" opacity=".5"/>${glint(sx, sy, size, pick('#ffffff', p.warm), 0.95)}</g>`
    if (isNew) kept += `<circle cx="${f(sx)}" cy="${f(sy)}" r="30" fill="none" stroke="${p.warm}" stroke-width=".9" ${s.play('from{transform:scale(.1);opacity:0}20%{opacity:.8}to{transform:scale(2.4);opacity:0}', 'opacity:0', 2, { ease: 'ease-out', delay: 2.3, base: at })}/>`
  }

  // ---- the camera
  const dim = (q: number): string => f3(1 - 0.45 * q)
  const ALONG = `transform-origin:${MID[0]}px ${MID[1]}px;`
  const lean = (n: number): string => `transform:scale(${f3(1 + 0.12 * (n / FULL))})`
  const FAST = 'transform:scale(1.14)'
  const world =
    phase === 'jump'
      ? s.once(`${lean(level)};opacity:1`, `${FAST};opacity:.8`, 2.1, { ease: 'cubic-bezier(.7,0,.3,1)', delay: 0.3, base: ALONG })
      : phase === 'work'
        ? `style="${ALONG}${FAST};opacity:.8"`
        : phase === 'arrive'
          ? s.once(`${FAST};opacity:.8`, `${lean(0)};opacity:${dim(quiet)}`, 2.8, { ease: 'cubic-bezier(.15,.6,.2,1)', base: ALONG })
          : s.once(`${lean(fromLevel)};opacity:${dim(fromQuiet)}`, `${lean(phase === 'dock' ? 0 : level)};opacity:${phase === 'dock' ? 0.7 : dim(quiet)}`, 1.4, { base: ALONG })
  const road = isAway || phase === 'arrive' ? `<g ${phase === 'arrive' ? s.once('opacity:1', 'opacity:0', 1.4) : ''}>${flow(ctx)}</g>` : ''
  const lamp = phase === 'dock' ? `<circle cx="${x}" cy="${y}" r="64" fill="url(#gain)" ${s.once('opacity:0', 'opacity:.6', 2)}/>` : ''
  return {
    defs: milk.defs + radial(`gain`, [[0, pick('#fff6ea', p.warm), 0.9], [0.14, p.warm, 0.5], [0.45, p.warm, 0.14], [1, p.warm, 0]]) + `<linearGradient id="jet"><stop offset="0" stop-color="${p.warm}" stop-opacity="0"/><stop offset="1" stop-color="${p.warm}"/></linearGradient>`,
    back: sky(p, 3, 80, 0.9) + dark(sky(p, 4, 180, 0.9)),
    scene: `<g ${world}>${milk.draw}${dark(glint(1398, 206, 10, p.edge, 0.9) + glint(1560, 84, 8, p.edge, 0.8))}${kept}</g>${road}${shock}`,
    front: phase === 'work' ? '' : lamp + motes + star + craft,
  }
}

export const GALAXY: Look = {
  name: '银河',
  play: '聚起一颗星，点燃它',
  also: ['银河竖流', '星河', 'c2', 'river'],
  picture: { crop: [840, 70, 760, 428], load: 5 },
  parts: { verse: 'caption', course: 'line', fleet: 'roll' },
  alt: '银河竖在右侧，飞船停在它的下游',
  night: { bg: '#070912', ink: '#ebedf8', muted: '#9ba1bf', line: '#8791bd', warm: '#ffb074', edge: '#fff4e4', lit: '#b3c0f2', mid: '#39407a', deep: '#06070f', limb: '#4a6cc6', ring1: '#c08a72', ring2: '#7d5cb0', ring3: '#d6a58c', star0: '#ffffff', star1: '#d6e2ff', star2: '#ffe3c4', star3: '#c5b8f5' },
  day: { bg: '#f3f1f5', ink: '#262236', muted: '#5f5a72', line: '#8b86a0', warm: '#c1522f', edge: '#4b4470', lit: '#9a92c6', mid: '#cdc6df', deep: '#f8f4f2', limb: '#9db0df', ring1: '#edb99e', ring2: '#c0abdf', ring3: '#e9c5b0', star0: '#4b4470', star1: '#6d5f94', star2: '#a0573f', star3: '#54639c' },
  draw,
}
