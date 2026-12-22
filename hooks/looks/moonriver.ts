// D3 月涌大江: raising sail. Each load of fuel hoists one panel of a junk's sail
// and brings the tide up; sending sails her past ten thousand hills.

import { FULL, clamp, f, f3, fbm, lerp, linear, radial, rng, sky, smooth, sweep } from './kit'
import type { Ctx, Drawn, Look } from './kit'

const [mx, my, mr] = [1470, 186, 98] as const
const SHORE = 330
const [bx, by] = [1424, 404] as const
const BOAT = `transform-origin:${bx}px ${by}px;`


function ridge(seed: number, base: number, height: number, from: number, to: number, { step = 10, freq = 0.0046, sharp = 0.54, ends = 220 }: { step?: number; freq?: number; sharp?: number; ends?: number } = {}): [number, number][] {
  const wave = fbm(seed, 6, sharp)
  const g = rng(seed * 7 + 1)
  const peaks = Array.from({ length: Math.max(2, Math.round((to - from) / 210)) }, (_, i): [number, number, number] => [from + 130 + i * 205 + g() * 90, 54 + g() * 78, 0.45 + g() * 0.75])
  const pts: [number, number][] = []
  for (let x = from; x <= to; x += step) {
    const swell = smooth(from, from + ends, x) * (1 - smooth(to - ends, to, x))
    const peak = peaks.reduce((m, [at, wide, tall]) => Math.max(m, tall * Math.exp(-(((x - at) / wide) ** 2))), 0)
    pts.push([x, base - height * swell * clamp(0.28 + 0.42 * wave(x * freq + seed) + 0.09 * wave(x * freq * 7) + 0.62 * peak, 0.02, 1.4)])
  }
  return pts
}
const line = (pts: readonly (readonly [number, number])[]): string => pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')

/** A junk under her battened sail, `up` panels of five hoisted. */
function junk({ p, pick, s }: Ctx, up: number, wasUp: number, { secs = 0.8, wait = 0 } = {}): string {
  // Each panel stands on the one below, leaning back and widening as it goes.
  const edge = (i: number): [number, number, number] => [lerp(-29, -20, i / FULL), lerp(24, 33, i / FULL) - (i === FULL ? 9 : 0), -15 - i * 13.5 + (i === FULL ? 3 : 0)]
  let sail = ''
  for (let i = 0; i < FULL; i++) {
    const [l0, r0, y0] = edge(i)
    const [l1, r1, y1] = edge(i + 1)
    const isUp = i < up
    const was = i < wasUp
    if (!isUp && !was) continue
    const panel = `<path d="M${f(l0)} ${f(y0)}Q${f((l0 + r0) / 2 + 2)} ${f(y0 + 3)} ${f(r0)} ${f(y0 - 2)}Q${f(r0 + 5)} ${f((y0 + y1) / 2 - 2)} ${f(r1)} ${f(y1 - 2)}Q${f((l1 + r1) / 2 + 2)} ${f(y1 + 3)} ${f(l1)} ${f(y1)}Q${f(l0 - 1)} ${f((y0 + y1) / 2)} ${f(l0)} ${f(y0)}Z" fill="url(#sail)" stroke="${pick(p.bg, p.ink)}" stroke-width=".9"/>`
    const down = `transform:translateY(${f(9)}px) scaleY(.08);opacity:0`
    const full = 'transform:translateY(0px) scaleY(1);opacity:1'
    const turn = isUp ? i - wasUp : wasUp - 1 - i
    sail += `<g ${s.once(was ? full : down, isUp ? full : down, was === isUp ? 0 : secs, { delay: wait + Math.max(0, turn) * 0.2, base: `transform-origin:0px ${f(y0)}px;` })}>${panel}</g>`
  }
  const lamp = `<circle cx="33" cy="-13" r="17" fill="url(#lamp)"/><circle cx="33" cy="-13" r="2.1" fill="${pick('#ffe3b5', p.warm)}"/><path d="M33 -11V-3" stroke="${p.ink}" stroke-width=".8"/>`
  return (
    `<g transform="translate(${bx} ${by}) scale(1.16)"><path d="M1 0V-90" stroke="${p.ink}" stroke-width="1.7"/>${sail}` +
    `<path d="M-45 -8Q-40 6 -22 7H22Q38 6 47 -11Q36 -4 20 -3H-20Q-36 -3 -45 -8Z" fill="${p.ink}"/><path d="M-32 -4Q-31 -15 -21 -15.5Q-11 -15 -10 -4Z" fill="${p.ink}" opacity=".82"/><path d="M-26 -4V-12M-16 -4V-12" stroke="${p.bg}" stroke-width=".7" opacity=".6"/><path d="M-40 -1Q-20 4 0 4T42 -4" fill="none" stroke="${p.bg}" stroke-width=".7" opacity=".45"/>${lamp}</g>`
  )
}

function draw(ctx: Ctx): Drawn {
  const { p, pick, dark, s, view } = ctx
  const { phase, level, fromLevel, turns, quiet, fromQuiet } = view
  const isAway = phase === 'jump' || phase === 'work'
  const g = rng(714)

  // ---- the moon by night, the sun by day
  const tide = (n: number): string => `opacity:${f3(0.5 + 0.5 * (n / FULL))}`
  const seas = dark(`<g fill="${p.ring3}" opacity=".085"><ellipse cx="${mx - 34}" cy="${my - 28}" rx="27" ry="20"/><ellipse cx="${mx + 4}" cy="${my - 44}" rx="22" ry="13"/><ellipse cx="${mx + 26}" cy="${my - 8}" rx="25" ry="21"/><ellipse cx="${mx - 46}" cy="${my + 14}" rx="17" ry="25"/><ellipse cx="${mx + 8}" cy="${my + 34}" rx="15" ry="10"/><ellipse cx="${mx + 56}" cy="${my - 30}" rx="10" ry="8"/></g>`)
  const up = phase === 'arrive'
  const disc =
    `<clipPath id="sky"><rect x="0" y="-300" width="1700" height="${SHORE + 300}"/></clipPath>` +
    `<g clip-path="url(#sky)"><g ${s.once('transform:translateY(210px);opacity:.2', 'transform:translateY(0px);opacity:1', up ? 3 : 0, { ease: 'cubic-bezier(.16,.65,.2,1)', delay: 0.5 })}><circle cx="${mx}" cy="${my}" r="${mr * 3.6}" fill="url(#halo)" ${s.once(tide(fromLevel), tide(phase === 'jump' ? FULL : phase === 'cruise' ? level : 0), 1.2)}/><circle cx="${mx}" cy="${my}" r="${mr}" fill="url(#disc)"/>${seas}</g></g>`

  // ---- the hills across the water
  const far = ridge(5, SHORE, 74, 900, 1720, { freq: 0.007, ends: 300 })
  const farther = ridge(9, SHORE, 112, 760, 1760, { freq: 0.005, ends: 380 })
  const shoreline = `<path d="M${line(farther)}Z" fill="url(#h3)" opacity=".62"/><path d="M${line(far)}Z" fill="url(#h2)"/>`

  // ---- the water: broken light under the moon, brought up a step by each load
  const strokes = (seed: number, many: number, bright: number, spread: number): string => {
    const q = rng(seed)
    const alike = new Map<string, string>()
    for (let i = 0; i < many; i++) {
      const t = Math.pow(q(), 0.85)
      const y = SHORE + 5 + t * 236
      const reach = lerp(62, spread, Math.pow(t, 0.8))
      const at = mx + (q() + q() - 1) * reach - t * 26
      const len = lerp(44, 26, t) * (0.35 + q() * 1.35)
      const o = Math.round((1 - smooth(0.5, 1, t)) * bright * (0.35 + q() * 0.65) * 6) / 6
      if (o <= 0) continue
      const key = `stroke="${q() > 0.22 ? p.edge : p.warm}" stroke-width="${f(Math.round(lerp(1.1, 3, t) * 2) / 2)}" opacity="${f3(o)}"`
      alike.set(key, `${alike.get(key) ?? ''}M${f(at - len)} ${f(y)}h${f(len * 2)}`)
    }
    return [...alike].map(([key, d]) => `<path d="${d}" ${key}/>`).join('')
  }
  let ripples = ''
  for (let i = 0; i < 46; i++) {
    const y = SHORE + 8 + g() * 220
    const at = 760 + g() * 880
    const len = 14 + g() * 76
    ripples += `M${f(at - len)} ${f(y)}h${f(len * 2)}`
  }
  const loads = Array.from({ length: FULL }, (_, i) => {
    const on = phase === 'jump' || i < level
    const was = i < fromLevel
    if (!on && !was) return ''
    return `<g ${s.once(was ? 'opacity:1;transform:scaleX(1)' : 'opacity:0;transform:scaleX(.55)', on ? 'opacity:1;transform:scaleX(1)' : 'opacity:0;transform:scaleX(.55)', was === on ? 0 : 1.3, { delay: Math.max(0, i - fromLevel) * 0.14, base: `transform-origin:${mx}px 0px;` })}>${strokes(60 + i, 17, 0.95, 240 + i * 46)}</g>`
  }).join('')
  const sea =
    `<path d="M700 ${SHORE}.5H1700" stroke="url(#far)" stroke-width="1" opacity=".7"/><path d="${ripples}" stroke="${p.line}" stroke-width=".8" opacity=".2" fill="none" stroke-linecap="round"/>` +
    `<g fill="none" stroke-linecap="round" ${s.once(`transform:scaleX(${up ? 0.2 : 1});opacity:${up ? 0 : 1}`, 'transform:scaleX(1);opacity:1', up ? 2.6 : 0, { delay: 1.2, base: `transform-origin:${mx}px 0px;` })}>${strokes(33, 74, 0.8, 210)}${loads}</g>`

  // ---- river lanterns, one for each turn that is done
  let lanterns = ''
  const many = Math.min(turns, 9)
  for (let n = 0; n < many; n++) {
    const q = rng(900 + n * 13)
    const x = 1500 - n * 74 + q() * 40
    const y = 372 + ((n * 0.618) % 1) * 104
    const k = lerp(0.6, 1.15, (y - 372) / 104)
    const isNew = phase === 'arrive' && n === many - 1
    lanterns += `<g ${isNew ? s.once('transform:translateX(-90px);opacity:0', 'transform:translateX(0px);opacity:1', 3.4, { ease: 'cubic-bezier(.15,.6,.2,1)', delay: 2 }) : ''}><g transform="translate(${f(x)} ${f(y)}) scale(${f3(k)})"><circle r="25" fill="url(#lamp)" opacity=".85"/><path d="M-6 1L-4.5 -7Q0 -10 4.5 -7L6 1Q0 4 -6 1Z" fill="${pick('#ffd79b', p.warm)}"/><path d="M-8 3Q0 7 8 3" stroke="${p.warm}" stroke-width="1.2" fill="none"/><path d="M-4 9h8M-2.5 13h5M-1.5 17h3" stroke="${p.warm}" stroke-width="1.2" stroke-linecap="round" opacity=".55"/></g></g>`
  }

  // ---- the boat
  const sailUp = phase === 'jump' || phase === 'work' ? FULL : phase === 'cruise' ? level : 0
  const sailWas = phase === 'arrive' || phase === 'work' ? FULL : fromLevel
  const vessel = junk(ctx, sailUp, sailWas, phase === 'arrive' ? { secs: 0.7, wait: 1.9 } : phase === 'jump' ? { secs: 0.35 } : {})
  let rings = ''
  if (phase === 'cruise' && level > fromLevel) {
    for (let i = 0; i < 3; i++) rings += `<ellipse cx="${bx}" cy="${by + 10}" rx="60" ry="9" fill="none" stroke="${p.edge}" stroke-width=".9" ${s.play('from{transform:scale(.6);opacity:0}20%{opacity:.6}to{transform:scale(2.7);opacity:0}', 'opacity:0', 2, { ease: 'cubic-bezier(.2,.6,.4,1)', delay: i * 0.28, base: BOAT })}/>`
  }
  let wash = ''
  if (isAway) {
    const q = rng(44)
    for (let i = 0; i < 30; i++) {
      const y = 372 + Math.pow(q(), 0.8) * 150
      const len = 40 + q() * 150
      const secs = lerp(2.3, 0.9, (y - 372) / 150)
      wash += `<path d="M1240 ${f(y)}h${f(len)}" stroke="${q() > 0.4 ? p.edge : p.line}" stroke-width="${f(lerp(0.9, 2.2, (y - 372) / 150))}" opacity="${f3((0.2 + q() * 0.4) * (1 - smooth(470, 540, y)))}" ${s.glide('transform:translateX(760px)', `transform:translateX(${f((q() - 0.5) * 500)}px)`, phase === 'jump' ? 6 + secs * 1.6 : 0, 'from{transform:translateX(620px)}to{transform:translateX(-900px)}', secs * 3, { phase: q(), delay: phase === 'jump' ? 0.4 : 0 })}/>`
    }
    wash = `<g stroke-linecap="round" ${phase === 'jump' ? s.once('opacity:0', 'opacity:1', 1, { delay: 0.5 }) : ''}>${wash}<path d="M${bx - 52} ${by + 10}Q${bx - 120} ${by + 16} ${bx - 210} ${by + 13}M${bx - 48} ${by + 15}Q${bx - 100} ${by + 24} ${bx - 170} ${by + 25}" fill="none" stroke="${p.edge}" stroke-width="1.3" opacity=".5"/></g>`
  }
  const bob = isAway ? s.play('0%{transform:rotate(0deg)}12%{transform:rotate(-1.8deg)}28%{transform:rotate(1.5deg)}45%{transform:rotate(-1.1deg)}63%{transform:rotate(.7deg)}82%{transform:rotate(-.3deg)}100%{transform:rotate(0deg)}', 'transform:rotate(0deg)', phase === 'jump' ? 9 : 0, { ease: 'ease-in-out', base: BOAT }) : ''
  const shift = (n: number): string => `transform:translate(0px,0px) scale(${f3(1 + 0.16 * (n / FULL))})`
  const place =
    phase === 'jump'
      ? s.play(`from{${shift(level)}}30%{transform:translate(-16px,0px) scale(1.18)}to{transform:translate(0px,0px) scale(1.1)}`, 'transform:translate(0px,0px) scale(1.1)', 1.8, { ease: 'cubic-bezier(.5,0,.2,1)', base: BOAT })
      : phase === 'work'
        ? `style="${BOAT}transform:scale(1.1)"`
        : phase === 'arrive'
          ? s.once('transform:translate(-130px,0px) scale(1.1);opacity:1', 'transform:translate(0px,0px) scale(1);opacity:1', 3, { ease: 'cubic-bezier(.12,.6,.2,1)', base: BOAT })
          : s.once(shift(fromLevel), shift(phase === 'cruise' ? level : 0), 1.3, { base: BOAT })

  // ---- ten thousand hills: near ones sweep past and hide the change of scene
  const passing = (seed: number, base: number, height: number, tone: string, wide: number): string => {
    const pts = ridge(seed, base, height, 0, wide, { freq: 0.0036, ends: 420 })
    return `<path d="M${line(pts)}L${wide} ${base + 60}L0 ${base + 60}Z" fill="url(#${tone})"/>`
  }
  let hills = ''
  if (phase === 'jump') {
    const go = (secs: number, delay: number, wide: number): string => s.play(`from{transform:translateX(1680px)}to{transform:translateX(${-wide - 60}px)}`, 'transform:translateX(1700px);opacity:0', secs, { ease: 'cubic-bezier(.35,.1,.5,1)', delay }).replace('opacity:0;animation', 'animation')
    hills = `<g ${go(3.6, 0.35, 1500)}>${passing(21, 470, 250, 'n3', 1500)}</g><g ${go(2.7, 0.75, 1700)}>${passing(47, 520, 330, 'n2', 1700)}</g><g ${go(2, 1.15, 1900)}>${passing(63, 575, 430, 'n1', 1900)}</g>`
  }
  if (phase === 'arrive') hills = `<g ${s.play('from{transform:translateX(260px)}to{transform:translateX(-1500px)}', 'transform:translateX(1700px)', 2.6, { ease: 'cubic-bezier(.3,.2,.4,1)' })}>${passing(47, 520, 330, 'n2', 1700)}</g>`
  // Under way the far bank keeps gliding by, two spans of it end to end.
  const bank = (seed: number): string => line(ridge(seed, SHORE, 120, 0, 1500, { freq: 0.005, ends: 260 }))
  const gliding = isAway
    ? `<g ${phase === 'jump' ? s.once('opacity:0', 'opacity:1', 1.2, { delay: 1.2 }) : ''}><g ${s.glide('transform:translateX(420px)', 'transform:translateX(-300px)', phase === 'jump' ? 10 : 0, 'from{transform:translateX(0px)}to{transform:translateX(-1500px)}', 48)}><path d="M${bank(71)}Z" fill="url(#h2)"/><path d="M${bank(71)}Z" transform="translate(1500 0)" fill="url(#h2)"/></g></g>`
    : ''

  const dim = (q: number): string => f3(1 - 0.38 * q)
  const heavens = phase === 'arrive' ? s.once('opacity:1', `opacity:${dim(quiet)}`, 3) : s.once(`opacity:${dim(fromQuiet)}`, `opacity:${phase === 'dock' ? 0.72 : dim(quiet)}`, 1.4)
  const birds = `<path d="M1262 128q5 -5 9 0q4 -5 9 0M1290 114q4 -4 7 0q3 -4 7 0M1312 124q3 -3 6 0q3 -3 6 0" fill="none" stroke="${p.ink}" stroke-width="1.1" stroke-linecap="round" opacity="${isAway ? 0 : 0.55}"/>`
  const ramp = (name: string, tone: string, top: number, foot: number, o = 1): string => linear(`${name}`, [[0, tone, o], [0.55, tone, o * 0.86], [1, tone, 0]], `gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${foot}"`)
  return {
    defs:
      radial(`halo`, [[0, p.edge, pick(0.36, 0.4)], [0.3, p.edge, pick(0.17, 0.22)], [0.6, p.edge, pick(0.05, 0.07)], [1, p.edge, 0]]) +
      linear(`disc`, [[0, pick('#fdf8ea', p.edge)], [1, p.lit]]) +
      radial(`lamp`, [[0, p.warm, 0.75], [0.35, p.warm, 0.25], [1, p.warm, 0]]) +
      linear(`sail`, [[0, pick('#c9d3e2', '#9b5b3e')], [1, pick('#8d9cb8', '#7d4630')]], 'x1="0" y1="0" x2="1" y2="0"') +
      linear(`far`, [[0, p.line, 0], [0.4, p.line, 1], [1, p.line, 1]], 'gradientUnits="userSpaceOnUse" x1="700" y1="0" x2="1600" y2="0"') +
      linear(`h2`, [[0, p.ring2], [1, p.ring1]], `gradientUnits="userSpaceOnUse" x1="0" y1="220" x2="0" y2="${SHORE}"`) +
      linear(`h3`, [[0, p.ring3], [1, p.ring2]], `gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2="${SHORE}"`) +
      ramp('n3', pick('#1f2f4b', '#b3a79d'), 200, 520) + ramp('n2', pick('#142036', '#8d8178'), 170, 560) + ramp('n1', pick('#0c1526', '#5f554f'), 130, 596),
    back: dark(`<g ${heavens}>${sky(p, 9, 220, 0.85, [0, -20, 1600, 340])}</g>`),
    scene: `<g ${heavens}>${disc}${birds}${isAway ? gliding : shoreline}${sea}</g>`,
    front: `<g ${isAway ? (phase === 'jump' ? s.once('opacity:1', 'opacity:0', 0.8) : 'style="opacity:0"') : ''}>${lanterns}</g>${wash}${rings}<g ${place}><g ${bob}>${vessel}</g></g>`,
    // What passes between the eye and everything else.
    over: hills,
  }
}

export const MOONRIVER: Look = {
  name: '江月',
  play: '一格格升帆，驶过群山',
  also: ['月涌大江', '帆船', '大江', 'd3', 'moon', 'sail', 'boat'],
  picture: { crop: [940, 60, 660, 371], load: 5 },
  parts: { verse: 'caption', course: 'count', fleet: 'stars' },
  alt: '江上一轮明月，月下泊着一叶帆船',
  night: { bg: '#090e19', ink: '#eceff6', muted: '#9aa5b8', line: '#8195b3', warm: '#f6b06a', edge: '#f7efda', lit: '#dccfae', mid: '#1c2a42', deep: '#0a0f1a', limb: '#36507a', ring1: '#17233a', ring2: '#22324d', ring3: '#33476a', star0: '#eceff6', star1: '#ffffff', star2: '#eceff6', star3: '#ffffff' },
  day: { bg: '#f5f0e8', ink: '#2a2320', muted: '#685c54', line: '#94877e', warm: '#cf5236', edge: '#d8412a', lit: '#ea6c4d', mid: '#e9d9cb', deep: '#f5f0e8', limb: '#a99b90', ring1: '#7d726b', ring2: '#a4988f', ring3: '#cabfb5', star0: '#94877e', star1: '#94877e', star2: '#94877e', star3: '#94877e' },
  draw,
}
