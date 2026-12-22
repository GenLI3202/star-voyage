// What the looks are drawn with. A look is a way of drawing the voyage: the
// first one lives in `scene.ts`, the others here, a file each.
//
// One drawing serves night and day. A surface shows it in the mode the app is
// in and tells no hook which that is, so every colour is a name the drawing's
// own style sheet gives twice, and `pick` makes such a name for any other
// value that differs between the two.

import type { SquadStatus } from '../../types'

export const f = (n: number): string => (Math.round(n * 10) / 10).toString()
export const f3 = (n: number): string => (Math.round(n * 1000) / 1000).toString()
export const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** How much of the light is left at this height: the foot belongs to the message box. */
export const above = (y: number): number => 1 - smooth(400, 600, y)

/** The most fuel a draft can load. */
export const FULL = 5

/** How much a draft of this many characters has loaded. */
export function fuelOf(length: number): number {
  if (length === 0) return 0
  if (length < 6) return 1
  if (length < 14) return 2
  if (length < 26) return 3
  return length < 42 ? 4 : FULL
}

export type Colours = {
  bg: string
  ink: string
  muted: string
  line: string
  warm: string
  edge: string
  lit: string
  mid: string
  deep: string
  limb: string
  ring1: string
  ring2: string
  ring3: string
  star0: string
  star1: string
  star2: string
  star3: string
}

/** The four lights a squad can show, in the order work, wait, dock, need. */
export const LAMPS: Record<'night' | 'day', Record<SquadStatus, string>> = {
  night: { work: '#5ddc8f', wait: '#79b2ff', dock: '#66738c', need: '#ff7b72' },
  day: { work: '#23834b', wait: '#2f6fb6', dock: '#9aa0a6', need: '#c9372c' },
}

/** What a look is told of the moment it draws. */
export type Moment = {
  /** `jump` is the first seconds under way, `arrive` the first after; `work` and `cruise` are what they come to. */
  phase: 'cruise' | 'jump' | 'work' | 'arrive' | 'dock'
  /** The fuel on board, 0 to `FULL`, and what there was before this view. */
  level: number
  fromLevel: number
  /** Turns done in this conversation: each leaves its mark. */
  turns: number
  /** How far the scene stands back for a poem, 0 to 1, and how far it did before. */
  quiet: number
  fromQuiet: number
  /** 360 heights, 0 to 1: the groove the draft cuts. */
  heights: readonly number[]
}

export type Drawn = { defs: string; back: string; scene: string; front: string; over?: string }

type OnceOptions = { ease?: string; delay?: number; base?: string }
type PlayOptions = OnceOptions & { loop?: boolean; back?: boolean }

export type Sheet = {
  once(from: string, to: string, secs: number, o?: OnceOptions): string
  play(frames: string, rest: string, secs: number, o?: PlayOptions): string
  glide(from: string, rest: string, secs: number, loop: string, turn: number, o?: OnceOptions & { phase?: number }): string
  readonly css: string
}

export type Ctx = {
  p: Colours
  s: Sheet
  view: Moment
  /** A value that is `night` by night and `day` by day. */
  pick(night: string | number, day: string | number): string
  /** Markup shown by night alone. */
  dark(markup: string): string
}

/**
 * The styles of one drawing, begun `since` seconds ago. Every layer's own style
 * is where it ends up and an animation only plays the way there, so what has
 * played out is left out, and a drawing made part-way goes on from there.
 */
export function sheet(since: number, motion: 'low' | 'full' | 'calm'): Sheet {
  let css = ''
  const names = new Map<string, string>()
  const named = (body: string): string => {
    let name = names.get(body)
    if (name === undefined) {
      name = `k${names.size}`
      names.set(body, name)
      css += `@keyframes ${name}{${body}}`
    }
    return name
  }
  const kit: Sheet = {
    /** From one style to another, once. */
    once(from, to, secs, { ease = 'cubic-bezier(.3,0,.2,1)', delay = 0, base = '' } = {}) {
      if (from === to || secs === 0 || since >= delay + secs) return `style="${base}${to}"`
      return `style="${base}${to};animation:${named(`from{${from}}`)} ${f3(secs)}s ${ease} ${f3(delay - since)}s backwards"`
    },
    /** A run of keyframes that comes to rest in `rest`. */
    play(frames, rest, secs, { ease = 'linear', delay = 0, base = '', loop = false, back = false } = {}) {
      if (!loop && (secs === 0 || since >= delay + secs)) return `style="${base}${rest}"`
      // On `low` what goes on for ever moves ten times a second, not sixty.
      const timing = loop && motion === 'low' ? `steps(${Math.max(2, Math.round((secs * 10) / Math.max(1, (frames.match(/\{/g) ?? []).length - 1)))})` : ease
      return `style="${base}${rest};animation:${named(frames)} ${f3(secs)}s ${timing} ${f3(delay - since)}s ${loop ? 'infinite' : 'backwards'}${back ? ' alternate' : ''}"`
    },
    /**
     * How a scene keeps on under way. Calm: it comes in already moving, slows,
     * and is still within `secs`. Otherwise it goes round slowly, `turn`
     * seconds a time, for someone who wants it never to stop.
     */
    glide(from, rest, secs, loop, turn, { delay = 0, base = '', phase = 0 } = {}) {
      return motion === 'calm'
        ? kit.once(from, rest, secs, { ease: 'cubic-bezier(.12,.5,.2,1)', delay, base })
        : kit.play(loop, rest, turn, { loop: true, delay: -phase * turn, base })
    },
    get css() {
      return css
    },
  }
  return kit
}

export function rng(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Smooth noise along a line, -1 to 1, rough at every scale. */
export function fbm(seed: number, octaves = 5, gain = 0.5): (x: number) => number {
  const fields = Array.from({ length: octaves }, (_, i) => {
    const r = rng(seed + i * 101)
    return Array.from({ length: 256 }, () => r() * 2 - 1)
  })
  return x => {
    let [a, k, sum, top] = [1, 1, 0, 0]
    for (const v of fields) {
      const i = Math.floor(x * k)
      const t = x * k - i
      sum += a * lerp(v[i & 255] ?? 0, v[(i + 1) & 255] ?? 0, t * t * (3 - 2 * t))
      top += a
      a *= gain
      k *= 2.03
    }
    return sum / top
  }
}

export type Star = readonly [x: number, y: number, radius: number, opacity: number, colour: string]

/**
 * Many stars as a few shapes. Under two pixels across a square is a dot, and
 * far cheaper to fill than a round one is to draw; the few large ones are
 * lines of no length with round ends.
 */
export function dots(list: readonly Star[]): string {
  const small = new Map<string, string>()
  const large = new Map<string, string>()
  for (const [x, y, r, o, colour] of list) {
    if (o < 0.05) continue
    const bright = f3(Math.max(1, Math.round(o * 5)) / 5)
    if (r < 1.1) {
      const side = r < 0.7 ? 1 : 1.6
      const key = `fill="${colour}" opacity="${bright}"`
      small.set(key, `${small.get(key) ?? ''}M${f(x)} ${f(y)}h${side}v${side}h-${side}z`)
    } else {
      const key = `stroke="${colour}" stroke-width="${f(Math.round(r * 2.5) / 1.25)}" opacity="${bright}"`
      large.set(key, `${large.get(key) ?? ''}M${f(x)} ${f(y)}h0`)
    }
  }
  const drawn = (shapes: Map<string, string>): string => [...shapes].map(([key, d]) => `<path d="${d}" ${key}/>`).join('')
  return `${drawn(small)}<g fill="none" stroke-linecap="round">${drawn(large)}</g>`
}

export const starTone = (p: Colours, at: number): string => [p.star0, p.star1, p.star2, p.star3][Math.min(3, Math.floor(at * 4))] ?? p.star0

/** A sky of stars, most of them small, thinning toward the foot and behind the text. */
export function sky(p: Colours, seed: number, count: number, dim = 1, box: readonly [number, number, number, number] = [0, -20, 1600, 640]): string {
  const r = rng(seed)
  const list: Star[] = []
  for (let i = 0; i < count; i++) {
    const x = box[0] + r() * box[2]
    const y = box[1] + r() * box[3]
    const k = Math.pow(r(), 5)
    const behindText = 1 - 0.45 * (smooth(460, 640, x) - smooth(1120, 1280, x))
    list.push([x, y, 0.45 + k * 1.5, (0.18 + r() * 0.45 + k * 0.4) * above(y) * dim * behindText, starTone(p, r())])
  }
  return dots(list)
}

/** A bright star with a cross of light. */
export function glint(x: number, y: number, size: number, colour: string, o = 1): string {
  const w = size * 0.045
  return `<path d="M${f(x)} ${f(y - size)}L${f(x + w)} ${f(y - w)}L${f(x + size)} ${f(y)}L${f(x + w)} ${f(y + w)}L${f(x)} ${f(y + size)}L${f(x - w)} ${f(y + w)}L${f(x - size)} ${f(y)}L${f(x - w)} ${f(y - w)}Z" fill="${colour}" opacity="${f3(o)}"/>`
}

type Stop = readonly [at: number, colour: string, opacity?: number | string]
const stop = ([at, colour, o = 1]: Stop): string => `<stop offset="${f3(at)}" stop-color="${colour}"${o === 1 ? '' : ` stop-opacity="${typeof o === 'number' ? f3(o) : o}"`}/>`
export const radial = (id: string, stops: readonly Stop[], at = ''): string => `<radialGradient id="${id}"${at === '' ? '' : ` ${at}`}>${stops.map(stop).join('')}</radialGradient>`
export const linear = (id: string, stops: readonly Stop[], at = 'x1="0" y1="0" x2="0" y2="1"'): string => `<linearGradient id="${id}" ${at}>${stops.map(stop).join('')}</linearGradient>`

/** An arc of a circle from one angle to another, in degrees, clockwise from the top. */
export function arc(cx: number, cy: number, r: number, from: number, to: number): string {
  return sweep(cx, cy, r, from - 90, to - 90)
}

/** The same by SVG's own angles: 0 is right, clockwise. */
export function sweep(cx: number, cy: number, r: number, from: number, to: number): string {
  const at = (deg: number): string => `${f(cx + r * Math.cos((deg * Math.PI) / 180))} ${f(cy + r * Math.sin((deg * Math.PI) / 180))}`
  return `M${at(from)}A${f(r)} ${f(r)} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${at(to)}`
}

/**
 * The craft, after the real Voyager: a dish, a small body and two long booms.
 * About 40 units across, its dish toward the way it goes.
 */
export function probe(p: Colours, x: number, y: number, deg: number, k: number): string {
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f3(k)})"><g fill="none" stroke="${p.ink}" stroke-linecap="round"><path d="M-3 2L-21 13M-3 -2L-15 -15" stroke-width=".8" opacity=".75"/><path d="M-13 8.2L-15.5 12M-9 -8.5L-13 -6" stroke-width=".8" opacity=".6"/><path d="M6 0H11" stroke-width=".9"/></g><path d="M3 -9.5Q9.5 0 3 9.5Q-1 0 3 -9.5Z" fill="${p.ink}"/><rect x="-5" y="-3" width="6" height="6" rx="1" fill="${p.ink}" opacity=".85"/><circle cx="-5.5" cy="0" r="1.5" fill="${p.warm}"/></g>`
}

/** A look: its name, how its parts are set, its colours by night and by day, and how it is drawn. */
export type Look = {
  /** Two characters for what is seen in it: the name is the picture. */
  name: string
  /** What typing and sending do in it, in a line. */
  play: string
  /** Other words a person may call it by. */
  also: readonly string[]
  /** The small picture it is chosen by: which part of the scene, and with how much loaded. */
  picture: { crop: readonly [x: number, y: number, width: number, height: number]; load: number }
  parts: { verse: 'columns' | 'caption'; course: 'axis' | 'rail' | 'count' | 'line'; fleet: 'roll' | 'stars' }
  /** What it shows at rest, for a reader that cannot see it. */
  alt: string
  night: Colours
  day: Colours
  draw(ctx: Ctx): Drawn
}
