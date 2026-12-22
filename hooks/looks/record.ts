// B1 黄金唱片: cutting a groove. What is typed is cut into the record as its own
// waveform; sending drops the needle, spins it up and dives into the groove.

import { FULL, f, f3, glint, probe, radial, rng, sky } from './kit'
import type { Colours, Ctx, Drawn, Look } from './kit'

const [cx, cy, r] = [1404, 192, 320] as const
const CENTRE = `transform-origin:${cx}px ${cy}px;`
/** Where the cutting head stands, from the top and clockwise. */
const HEAD = 184
/** How far the record turns for each load of fuel. */
const NOTCH = 25
const pt = (deg: number, q: number): [number, number] => [cx + q * Math.sin((deg * Math.PI) / 180), cy - q * Math.cos((deg * Math.PI) / 180)]


/** The map on the record's cover: fourteen pulsars, each line's ticks its beat in binary. */
function pulsars(p: Colours): string {
  const lines: [number, number][] = [[2, 92], [28, 61], [51, 78], [74, 48], [97, 104], [131, 57], [158, 83], [181, 43], [204, 96], [229, 66], [254, 74], [281, 52], [309, 88], [336, 58]]
  const g = rng(1977)
  const [x, y] = [cx - 6, cy + 3]
  let d = ''
  for (const [deg, len] of lines) {
    const a = (deg * Math.PI) / 180
    const [ux, uy] = [Math.sin(a), -Math.cos(a)]
    d += `M${f(x)} ${f(y)}L${f(x + ux * len)} ${f(y + uy * len)}`
    for (let q = len - 3; q > len * 0.42; q -= 3.4) {
      const half = g() > 0.45 ? 1.5 : 3
      d += `M${f(x + ux * q - uy * half)} ${f(y + uy * q + ux * half)}L${f(x + ux * q + uy * half)} ${f(y + uy * q - ux * half)}`
    }
  }
  return `<path d="${d}M${f(x)} ${f(y)}H${f(x + 112)}" fill="none" stroke="${p.edge}" stroke-width=".95"/>`
}

/** A ring of sound: one stroke across the groove for each degree. */
function wave(q: number, from: number, to: number, heights: readonly number[], tall: number, every = 1): string {
  let d = ''
  for (let a = Math.ceil(from); a <= to; a += every) {
    const h = tall * (0.12 + 0.88 * (heights[((Math.floor(a) % heights.length) + heights.length) % heights.length] ?? 0))
    const [x1, y1] = pt(a, q - h)
    const [x2, y2] = pt(a, q + h)
    d += `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`
  }
  return d
}

/** Speech-like heights from a seed, for the rings that earlier turns left. */
function murmur(seed: number): number[] {
  const g = rng(seed)
  let loud = 0.5
  return Array.from({ length: 72 }, () => {
    loud = Math.min(1, Math.max(0.1, loud + (g() - 0.5) * 0.7))
    return loud * (0.35 + g() * 0.65)
  })
}

function face({ p }: Ctx): string {
  const wedge = (a: number, b: number, o: string): string => {
    const e = (q: number): string => pt(q, r * 0.985).map(f).join(' ')
    return `<path d="M${cx} ${cy}L${e(a)}A${f(r * 0.985)} ${f(r * 0.985)} 0 0 1 ${e(b)}Z" fill="url(#sheen)" opacity="${o}"/>`
  }
  // The shine belongs to the light, not to the record: it stays while the record turns.
  const fan = (mid: number, half: number, k = 1): string => Array.from({ length: 9 }, (_, i) => wedge(mid - (half * (9 - i)) / 9, mid + (half * (9 - i)) / 9, f3(k * 0.15))).join('')
  const g = rng(5)
  let grooves = ''
  for (let q = 0.4; q < 0.99; q += 0.0145) {
    if (Math.abs(q - 0.545) < 0.006 || Math.abs(q - 0.7) < 0.006 || Math.abs(q - 0.948) < 0.03) continue
    grooves += `<circle cx="${cx}" cy="${cy}" r="${f(r * q)}" opacity="${f3(0.1 + g() * 0.26)}"/>`
  }
  let ticks = ''
  for (let i = 0; i < 120; i++) {
    const [x1, y1] = pt(i * 3, r + 8)
    const [x2, y2] = pt(i * 3, r + (i % 10 ? 12 : 18))
    ticks += `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`
  }
  return (
    `<g id="face"><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#disc)"/>${fan(-44, 24)}${fan(143, 24)}` +
    `<g fill="none" stroke="${p.lit}" stroke-width=".8">${grooves}</g><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${p.lit}" stroke-width="1.5" opacity=".85"/><path d="${ticks}" stroke="${p.lit}" stroke-width=".8" opacity=".42"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${f(r * 0.375)}" fill="${p.deep}" stroke="${p.lit}" stroke-width="1.1"/><circle cx="${cx}" cy="${cy}" r="${f(r * 0.352)}" fill="none" stroke="${p.lit}" stroke-width=".7" opacity=".5"/></g>`
  )
}
/** The record with what turns laid on it. The face is drawn once and shown wherever a record is. */
const plate = ({ p }: Ctx, turned: string): string => `<use href="#face"/>${turned}<circle cx="${cx}" cy="${cy}" r="4.5" fill="${p.bg}" stroke="${p.lit}"/>`

function draw(ctx: Ctx): Drawn {
  const { p, pick, dark, s, view } = ctx
  const { phase, level, fromLevel, turns, quiet, fromQuiet, heights } = view
  const isAway = phase === 'jump' || phase === 'work'
  const OUTER = r * 0.948

  // ---- what turns with the record: its label, and the rings cut into it
  let rings = ''
  const many = Math.min(turns, 7)
  for (let k = 0; k < many; k++) {
    const isNew = phase === 'arrive' && k === many - 1
    const start = 40 + k * 63
    const d = wave(r * (0.875 - k * 0.052), start, start + 292, k === many - 1 && isNew ? heights : murmur(31 + k), 5.2, 1.5)
    rings += `<path d="${d}" stroke="${p.lit}" stroke-width="1" opacity="${pick(0.5, 0.62)}"/>`
    // The newest is still hot from the cutting, and cools as the record stops.
    if (isNew) rings += `<path d="${d}" stroke="${p.warm}" stroke-width="1.5" ${s.once('opacity:1', 'opacity:0', 4, { delay: 1, ease: 'ease' })}/>`
  }
  const label = `<use href="#label"/>`
  const turn = (n: number): string => `transform:rotate(${f(n)}deg)`
  const cut = (n: number): number => NOTCH * n

  // ---- the groove being cut: seen only from the head round to where it has turned
  const isCutting = phase === 'cruise'
  const sector = `<clipPath id="cut"><path d="M${cx} ${cy}L${pt(HEAD, r).map(f).join(' ')}A${r} ${r} 0 0 1 ${pt(HEAD + 178, r).map(f).join(' ')}Z"/></clipPath>`
  const cutting =
    isCutting && level + fromLevel > 0
      ? `<g clip-path="url(#cut)"><g fill="none" ${s.once(turn(cut(fromLevel)), turn(cut(level)), 1.25, { base: CENTRE })}><path d="${wave(OUTER, HEAD - cut(Math.max(level, fromLevel)), HEAD, heights, 11)}" stroke="${p.warm}" stroke-width="5" opacity=".14"/><path d="${wave(OUTER, HEAD - cut(Math.max(level, fromLevel)), HEAD, heights, 11)}" stroke="${p.warm}" stroke-width="1.7"/></g></g>`
      : ''

  // ---- the head: the craft itself, and the gold it throws up
  const [hx, hy] = pt(HEAD, r + 15)
  const [gx, gy] = pt(HEAD, OUTER)
  const g = rng(90 + level)
  let chips = ''
  if (phase === 'cruise' && level > fromLevel) {
    for (let i = 0; i < 20; i++) {
      const [dx, dy] = [18 + g() * 92, -34 + g() * 74]
      chips += `<circle cx="${f(gx)}" cy="${f(gy)}" r="${f(0.8 + g() * 1.3)}" ${s.play(`from{transform:translate(0px,0px);opacity:0}12%{opacity:1}to{transform:translate(${f(dx)}px,${f(dy)}px);opacity:0}`, 'opacity:0', 0.7 + g() * 0.7, { ease: 'cubic-bezier(.1,.6,.4,1)', delay: g() * 0.55 })}/>`
    }
  }
  const hot = (n: number): string => `opacity:${f3(n / FULL)};transform:scale(${f3(0.5 + 0.5 * (n / FULL))})`
  const head =
    `<g ${phase === 'jump' ? s.once('opacity:1', 'opacity:0', 0.6) : phase === 'work' ? 'style="opacity:0"' : phase === 'arrive' ? 'style="opacity:0"' : s.once(`opacity:${fromQuiet === 1 ? 0 : 1}`, `opacity:${quiet === 1 ? 0 : 1}`, 1.2)}>` +
    `<circle cx="${f(gx)}" cy="${f(gy)}" r="62" fill="url(#hot)" ${s.once(hot(fromLevel), hot(phase === 'jump' ? FULL : phase === 'cruise' ? level : 0), 0.8, { base: `transform-origin:${f(gx)}px ${f(gy)}px;` })}/>` +
    `<path d="M${f(hx)} ${f(hy - 6)}L${f(gx)} ${f(gy + 4)}" stroke="${p.ink}" stroke-width="1.5"/><circle cx="${f(gx)}" cy="${f(gy + 3)}" r="2.4" fill="${level > 0 && isCutting ? pick('#fff3dd', p.warm) : p.ink}"/>${probe(p, hx, hy + 2, HEAD - 90, 1.05)}<g fill="${p.warm}">${chips}</g></g>`

  // ---- the camera
  const dim = (q: number): string => f3(1 - 0.66 * q)
  const lean = (n: number): string => `transform:scale(${f3(1 + 0.16 * (n / FULL))})`
  const AT_HEAD = `transform-origin:${f(gx)}px ${f(gy - 30)}px;`
  const defs =
    radial(`disc`, [[0, p.mid, pick(0.5, 0.62)], [0.6, p.mid, pick(0.27, 0.36)], [1, p.mid, pick(0.4, 0.55)]]) +
    radial(`sheen`, [[0.3, p.edge, 0], [0.68, p.edge, pick(0.22, 0.42)], [1, p.edge, 0.05]], `gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"`) +
    radial(`hot`, [[0, pick('#ffe2b8', p.warm), 0.85], [0.2, p.warm, 0.5], [1, p.warm, 0]]) + sector + face(ctx) + `<g id="label" opacity=".92">${pulsars(p)}</g>`

  // Sending is one move: the needle comes down, the record leans back into its
  // place and turns, and what was just cut goes round on it. It slows by itself.
  const loaded = phase === 'work' ? fromLevel : level
  // It comes to rest with that groove at the foot of the record, where it can be seen.
  const [set0, set1] = [turn(cut(loaded)), turn(cut(loaded) + 326 - cut(loaded) / 2)]
  const spin = isAway ? s.glide(set0, set1, phase === 'jump' ? 9 : 0, `from{${set0}}to{${turn(cut(loaded) + 360)}}`, 26, { base: CENTRE, delay: phase === 'jump' ? 0.45 : 0 }) : phase === 'arrive' ? s.once(turn(-46), turn(0), 2.6, { ease: 'cubic-bezier(.1,.6,.2,1)', base: CENTRE }) : s.once(turn(cut(fromLevel)), turn(cut(level)), 1.25, { base: CENTRE })
  const pose = `${lean(phase === 'cruise' ? level : 0)};opacity:${phase === 'dock' ? 0.5 : dim(quiet)}`
  const before = `${lean(phase === 'jump' ? level : phase === 'cruise' ? fromLevel : 0)};opacity:${phase === 'arrive' ? 1 : dim(fromQuiet)}`
  const mine = isAway && loaded > 0 ? `<g ${spin} fill="none"><path d="${wave(OUTER, HEAD - cut(loaded), HEAD, heights, 11)}" stroke="${p.warm}" stroke-width="1.7"/></g>` : ''
  let sound = ''
  if (phase === 'jump') for (let i = 0; i < 2; i++) sound += `<circle cx="${cx}" cy="${cy}" r="${r + 16}" fill="none" stroke="${p.lit}" stroke-width=".9" ${s.play('from{transform:scale(1);opacity:0}12%{opacity:.4}to{transform:scale(1.9);opacity:0}', 'opacity:0', 3.6, { ease: 'cubic-bezier(.2,.6,.5,1)', delay: 0.6 + i * 1.1, base: CENTRE })}/>`
  const scene = `${sound}<g ${s.once(before, pose, phase === 'arrive' ? 2.4 : phase === 'work' ? 0 : 1.4, { base: AT_HEAD })}>${plate(ctx, `<g fill="none">${rings}</g><g ${spin}>${label}</g>`)}${cutting}${mine}</g>`
  const lamp = phase === 'dock' ? `<circle cx="${cx}" cy="${cy}" r="150" fill="url(#hot)" ${s.once('opacity:0', 'opacity:.5', 2)}/>` : ''
  return {
    defs,
    back: dark(sky(p, 77, 240, 0.8) + glint(238, 150, 7, p.edge, 0.5)),
    scene: scene + lamp,
    front: `<g ${s.once(lean(fromLevel), lean(phase === 'jump' ? level : phase === 'cruise' ? level : 0), 1.4, { base: AT_HEAD })}>${head}</g>`,
  }
}

export const RECORD: Look = {
  name: '唱片',
  play: '把你的话刻成声纹，落针转起来',
  also: ['黄金唱片', '声纹', 'b1', 'vinyl'],
  picture: { crop: [760, 20, 840, 472], load: 4 },
  parts: { verse: 'columns', course: 'rail', fleet: 'roll' },
  alt: '一张金色唱片，边上是正在刻纹的飞船',
  night: { bg: '#0b0a0c', ink: '#f5ebd4', muted: '#ab9d82', line: '#a88b50', warm: '#ff914f', edge: '#ffe9b0', lit: '#d5aa55', mid: '#7c5a1f', deep: '#14100b', limb: '#a88b50', ring1: '#a88b50', ring2: '#a88b50', ring3: '#a88b50', star0: '#ffeecb', star1: '#ffffff', star2: '#ffeecb', star3: '#ffffff' },
  day: { bg: '#f4f0e5', ink: '#30261a', muted: '#6b5f49', line: '#9c8654', warm: '#bd471f', edge: '#76561a', lit: '#9f7a30', mid: '#dfc78c', deep: '#efe2be', limb: '#9c8654', ring1: '#9c8654', ring2: '#9c8654', ring3: '#9c8654', star0: '#a5905e', star1: '#a5905e', star2: '#a5905e', star3: '#a5905e' },
  draw,
}
