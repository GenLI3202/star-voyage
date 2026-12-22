// The looks beside the first one, and how one of them is made into a drawing.

import { ROOM, TEXT_HALF, VERSE_GAP, becalm, driftSpan, esc, verseCount } from '../scene'
import type { Poem, SceneOptions } from '../scene'
import type { View } from '../../types'
import { GALAXY } from './galaxy'
import { LAMPS, f3, lerp, linear, radial, sheet } from './kit'
import type { Colours, Ctx, Look, Moment } from './kit'
import { MOONRIVER } from './moonriver'
import { NEPTUNE } from './neptune'
import { RECORD } from './record'
import { STONE } from './stone'
import { POEM_WAIT, WORDS_CSS, aside, fleet, poemUp } from './words'

export { fuelOf } from './kit'

export const LOOKS = { neptune: NEPTUNE, record: RECORD, stone: STONE, galaxy: GALAXY, moonriver: MOONRIVER } as const satisfies Record<string, Look>
export type LookKey = keyof typeof LOOKS
/** `classic` is the first drawing, the star chart in `scene.ts`: what stands unless another is asked for. */
export type LookName = 'classic' | LookKey

/** How long a jump and an arrival play before they have come to rest, in seconds. */
const JUMP = 10.5
const ARRIVE = 5.8

/** What the first drawing is called, and what else it answers to. */
export const CLASSIC = { name: '星图', play: '镜头靠近飞船，扎进星际穿梭', also: ['原版', 'classic', 'chart', '默认'] } as const

/** Every look there is, in the order they are shown. */
export const LOOK_NAMES: readonly LookName[] = ['classic', ...(Object.keys(LOOKS) as LookKey[])]
export const nameOf = (look: LookName): string => (look === 'classic' ? CLASSIC.name : LOOKS[look].name)
export const playOf = (look: LookName): string => (look === 'classic' ? CLASSIC.play : LOOKS[look].play)

/**
 * The look a person means. A name will do, or any part of one that is only
 * one look's: 月 is 江月, while 星 is in two and so in none. `next` is the one
 * after the look that stands.
 */
export function lookNamed(said: string, standing: LookName = 'classic'): LookName | undefined {
  const word = said.trim().toLowerCase()
  if (word === '') return undefined
  if (word === 'next' || word === '下一款' || word === '下一个' || word === '换') return LOOK_NAMES[(LOOK_NAMES.indexOf(standing) + 1) % LOOK_NAMES.length]
  const words = (look: LookName): readonly string[] => (look === 'classic' ? [CLASSIC.name, ...CLASSIC.also] : [LOOKS[look].name, look, ...LOOKS[look].also])
  const exact = LOOK_NAMES.find(look => words(look).includes(word))
  if (exact !== undefined) return exact
  // A part of a name: any Chinese character of the short name, or three letters and more of an English one.
  const isLatin = /^[\x20-\x7e]+$/.test(word)
  if (isLatin && word.length < 3) return undefined
  const found = LOOK_NAMES.filter(look => (isLatin ? words(look).some(name => name.startsWith(word)) : nameOf(look).includes(word) || words(look).some(name => name.length > 2 && name.includes(word) && word.length > 1)))
  return found.length === 1 ? found[0] : undefined
}

/** The heights of the groove a draft cuts, a digit each: the same words cut the same groove, and cannot be read back from it. */
export function grooveOf(text: string): string {
  let out = ''
  for (const glyph of [...text].slice(0, 42)) {
    const code = glyph.codePointAt(0) ?? 0
    for (let i = 0; i < 3; i++) out += Math.floor((Math.abs(Math.sin(code * 12.9898 + i * 4.1) * 43758.5453) % 1) * 9.99)
  }
  return out
}

function heightsOf(groove: string): number[] {
  const out = Array.from({ length: 360 }, () => 0)
  for (let i = 0; i < 360; i++) {
    const digit = Number(groove[i] ?? (i * 7 + 3) % 10)
    out[(((184 - i) % 360) + 360) % 360] = 0.15 + 0.085 * digit * (0.6 + 0.4 * Math.sin(i * 0.9))
  }
  return out
}

/** How far the scene stands back for the words at this moment: all the way for a poem alone, half while there is typing to show. */
export function standsBack(view: View, now: number, poems: readonly Poem[]): number {
  if (view.phase !== 'cruise' || poemUp(view, now, poems) === undefined) return 0
  return view.level > 0 ? 0.5 : 1
}

function momentOf(view: View, now: number, poems: readonly Poem[]): Moment {
  const since = Math.max(0, (now - view.at) / 1000)
  const load = view.load ?? 0
  const rest = { turns: view.turns ?? 0, quiet: standsBack(view, now, poems), fromQuiet: view.stoodBack ?? 0, heights: heightsOf(view.groove ?? '') }
  if (view.phase === 'work') return { ...rest, phase: view.from !== 'work' && since < JUMP ? 'jump' : 'work', level: load, fromLevel: load, quiet: 0, fromQuiet: 0 }
  if (view.phase === 'dock') return { ...rest, phase: 'dock', level: 0, fromLevel: view.from === 'cruise' ? view.fromLevel : 0 }
  if (view.from === 'work' && since < ARRIVE) return { ...rest, phase: 'arrive', level: 0, fromLevel: 0 }
  // Past its way in, a view is drawn where it ends up.
  const isSettled = view.from !== 'cruise'
  return { ...rest, phase: 'cruise', level: view.level, fromLevel: isSettled ? view.level : view.fromLevel, fromQuiet: isSettled ? rest.quiet : rest.fromQuiet }
}

const named = (colours: Colours): string => Object.entries(colours).map(([name, value]) => `--${name}:${value}`).join(';')
const PAINT = Object.fromEntries(Object.keys(NEPTUNE.night).map(name => [name, `var(--${name})`])) as Colours

/** Dusk behind the reading column, in pixels from the window's middle: the scene goes dim there and stays bright beside it. */
function dusk(strength: number): string {
  const [from, to] = [-TEXT_HALF - 90, TEXT_HALF + 26]
  const at = (x: number): number => (x - from) / (to - from)
  const stops = [[from, 0], [from + 50, 0.34], [from + 120, 0.8], [from + 220, 1], [to - 256, 1], [to - 166, 0.83], [to - 100, 0.54], [to - 50, 0.23], [to, 0]] as const
  return linear('gDusk', stops.map(([x, o]) => [at(x), 'var(--bg)', o * strength] as const), 'x1="0" y1="0" x2="1" y2="0"')
}

/**
 * The strips on either side of the text are `STRIP` of the window wide at most,
 * and drawn smaller sooner than cut off: that is what a window 1110 pixels
 * wide, a laptop's, leaves beside the conversation. The words stand a gap out
 * from the text where there is room, and move in to its edge where there is
 * not; the squads keep to the middle of their margin, and never past the
 * window's edge. An svg takes no sum for its place, so the group round it does.
 */
const STRIP = '16%'
const WORDS_AT = `clamp(${TEXT_HALF - 28}px, 34% - 4px, ${TEXT_HALF + VERSE_GAP}px)`
const SQUADS_AT = `max(0px, 17% - ${TEXT_HALF / 2}px)`

/** The backdrop for a view in one of the looks, as one SVG document. */
export function lookScene(key: LookKey, view: View, now: number, o: SceneOptions): string {
  const lab = o.lab ?? []
  if (lab.includes('bare')) return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><rect width="100%" height="100%" fill="none"/></svg>`
  const whole = drawn(key, view, now, o)
  // Brushed glyphs are heavy: a long poem over a busy moment gives way.
  const fitted = whole.length <= ROOM || view.poem === null ? whole : drawn(key, { ...view, poem: null }, now, o)
  return o.motion === 'still' || (o.motion === 'calm' && now >= lookQuietAt(view, o.poems)) ? becalm(fitted) : fitted
}

/** The scene's own end: the page's colour, coming up over it. */
const SOIL = linear('gSoil', [[0, 'var(--bg)', 0], [0.3, 'var(--bg)', 0.14], [0.55, 'var(--bg)', 0.46], [0.8, 'var(--bg)', 0.85], [1, 'var(--bg)']])

/** What a look draws with, and the values it picked by night and by day along the way. */
function context(s: Ctx['s'], view: Moment): { ctx: Ctx; pairs: Map<string, string> } {
  const pairs = new Map<string, string>()
  const ctx: Ctx = {
    p: PAINT,
    s,
    view,
    pick(night, day) {
      const pair = `${night}|${day}`
      const name = pairs.get(pair) ?? `--v${pairs.size}`
      pairs.set(pair, name)
      return `var(${name})`
    },
    dark: markup => `<g class="n">${markup}</g>`,
  }
  return { ctx, pairs }
}

/** Every name a drawing uses, given twice: by night, and by day. */
function names(look: Look, pairs: ReadonlyMap<string, string>): string {
  const own = (side: 0 | 1): string => [...pairs].map(([pair, name]) => `${name}:${pair.split('|')[side]}`).join(';')
  const lamps = (side: 'night' | 'day'): string => Object.entries(LAMPS[side]).map(([name, value]) => `--${name}:${value}`).join(';')
  return `svg{${named(look.night)};${lamps('night')};--n:inline;${own(0)}}@media (prefers-color-scheme:light){svg{${named(look.day)};${lamps('day')};--n:none;${own(1)}}}.n{display:var(--n)}`
}

/** The size of the small pictures looks are chosen by. */
export const PICTURE = { width: 320, height: 180 }

/** A small still picture of a look: the part of it that tells it from the others, half-way through loading. */
export function lookPicture(key: LookKey): string {
  const look: Look = LOOKS[key]
  const { crop, load } = look.picture
  const s = sheet(1e6, 'calm')
  const { ctx, pairs } = context(s, { phase: 'cruise', level: load, fromLevel: load, turns: key === 'moonriver' ? 3 : 0, quiet: 0, fromQuiet: 0, heights: heightsOf('58372916405938271640593827164') })
  const d = look.draw(ctx)
  return becalm(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PICTURE.width}" height="${PICTURE.height}" viewBox="${crop.join(' ')}" preserveAspectRatio="xMidYMid slice"><style>${names(look, pairs)}.kai{font-family:"Kaiti SC","STKaiti",serif}</style><defs>${d.defs}${SOIL}</defs>` +
      `<rect x="-3000" y="-3000" width="8000" height="8000" fill="var(--bg)"/>${d.back}${d.scene}<rect x="-3000" y="400" width="7600" height="205" fill="url(#gSoil)"/>${d.front}</svg>`,
  )
}

function drawn(key: LookKey, view: View, now: number, o: SceneOptions): string {
  const look: Look = LOOKS[key]
  const since = Math.max(0, (now - view.at) / 1000)
  const s = sheet(since, o.motion === 'still' ? 'calm' : o.motion)
  const { ctx, pairs } = context(s, momentOf(view, now, o.poems))
  const d = look.draw(ctx)
  const words = lab(o, 'noside') ? { high: '', low: '' } : aside(ctx, look, view, now, o.voyage, o.poems)
  const squads = lab(o, 'nosquads') ? '' : fleet(ctx, look, view.fleet)
  const comes = view.phase === 'cruise' && view.from === 'dock' ? s.once('opacity:.2', 'opacity:1', 1.1) : ''
  const strength = Math.min(0.9, 0.35 + Math.max(0, o.veil ?? 0) * 1.75)
  const style = `${names(look, pairs)}${WORDS_CSS}${s.css}@media (prefers-reduced-motion:reduce){*{animation:none}}`
  const fill = 'width="100%" height="100%"'
  const plate = `viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMin slice" ${fill}`
  // The scene ends in the page's colour well up the window. A window too short
  // for that gives its foot up as well, in its own pixels, to where the app's
  // slab behind the message box can reach.
  const flat = Math.max(0, Math.round((o.ground ?? 0) - 40))
  const ground = flat > 0 ? `<svg y="100%" ${fill} style="overflow:visible"><rect y="${-flat - 50}" width="100%" height="50" fill="url(#gSoil)"/><rect y="${-flat - 1}" width="100%" height="${flat + 9}" fill="var(--bg)"/></svg>` : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" ${fill}><style>${style}</style><defs>${d.defs}${SOIL}${dusk(strength)}${radial('gPatch', [[0, 'var(--bg)', 0.92], [0.42, 'var(--bg)', 0.8], [1, 'var(--bg)', 0]])}</defs>` +
    `<svg ${plate}><g ${comes}>${d.back}${d.scene}</g><rect x="-3000" y="400" width="7600" height="205" fill="url(#gSoil)"/><rect x="-3000" y="604" width="7600" height="3000" fill="var(--bg)"/></svg>${ground}` +
    `<svg ${plate}>${d.front}${d.over ?? ''}</svg>` +
    `<svg x="50%" ${fill} style="overflow:visible"><rect x="${-TEXT_HALF - 90}" width="${2 * TEXT_HALF + 116}" height="100%" fill="url(#gDusk)"/>` +
    `<g style="transform-box:view-box;transform:translateX(${WORDS_AT})"><svg width="${STRIP}" height="100%" viewBox="0 0 250 900" preserveAspectRatio="xMinYMin meet" style="overflow:visible"><g transform="translate(${f3(o.side ?? 0)} 0)">${words.high}</g></svg>` +
    // Kept at its height in the window, however small the strip above it is drawn.
    (words.low === '' ? '' : `<svg y="48%" width="${STRIP}" height="14%" viewBox="0 432 170 126" preserveAspectRatio="xMinYMin meet" style="overflow:visible"><g transform="translate(${f3(o.side ?? 0)} 0)">${words.low}</g></svg>`) +
    `</g></svg>` +
    (squads === '' ? '' : `<g style="transform-box:view-box;transform:translateX(${SQUADS_AT})"><svg width="${STRIP}" height="100%" viewBox="-104 0 208 900" preserveAspectRatio="xMidYMin meet" style="overflow:visible">${squads}</svg></g>`) +
    (o.mark === undefined || o.mark === '' ? '' : `<text x="50%" y="24" text-anchor="middle">${esc(o.mark)}</text>`) +
    `</svg>`
  )
}
const lab = (o: SceneOptions, flag: string): boolean => (o.lab ?? []).includes(flag)

/** When a look's poem has gone, in milliseconds on the clock; 0 when it has none. */
function poemEnds(view: View, poems: readonly Poem[]): number {
  const poem = view.poem === null ? undefined : poems[view.poem]
  return poem === undefined ? 0 : view.poemAt + (POEM_WAIT + driftSpan(verseCount(poem), 9)) * 1000
}

/** The moment from which a view of a look has nothing left to play. */
export function lookQuietAt(view: View, poems: readonly Poem[]): number {
  const wayIn =
    view.phase === 'work' ? (view.from === 'work' ? 0 : JUMP) : view.phase === 'dock' ? (view.from === 'cruise' ? 3 : 0) : view.from === 'work' ? ARRIVE : view.from === 'dock' ? 1.2 : view.fromLevel !== view.level ? 2.8 : (view.stoodBack ?? 0) !== standsBack(view, view.at, poems) ? 1.6 : 0
  const at = view.at + wayIn * 1000
  const poem = view.poem === null ? undefined : poems[view.poem]
  if (poem === undefined) return at
  // Under way a poem stays up until the next: quiet once it is all in.
  return Math.max(at, view.phase === 'work' ? view.poemAt + (POEM_WAIT + verseCount(poem) * 0.09 + 2.4) * 1000 : poemEnds(view, poems))
}

/** How long after it begins a view of a look has something to be cleared away, in seconds: 0 for nothing. */
export function lookSettlesAfter(view: View, poems: readonly Poem[]): number {
  if (view.phase === 'work') return 0
  const fading = view.phase === 'cruise' && view.from === 'work' ? ARRIVE : 0
  return Math.max(fading, (poemEnds(view, poems) - view.at) / 1000)
}

/** What a look shows, for a reader that cannot see it. */
export function lookDescribe(key: LookKey, view: View): string {
  const squads = view.fleet.length > 0 ? `；另有 ${view.fleet.length} 支小队` : ''
  const doing = view.phase === 'work' ? '，正在航行' : view.phase === 'dock' ? '，已经入港' : view.level > 0 ? '，正在加燃料' : ''
  return `${LOOKS[key].alt}${doing}${squads}`
}

type Grays = { 'surface-0': string; 'surface-1': string; 'surface-2': string; 'surface-3'?: string; 'text-primary': string; 'text-secondary': string; 'text-muted': string }

/** The colours of a look as the design system's anchors take them: its page is the scene's own ground. */
export function anchorsOf(key: LookKey): Record<'light' | 'dark', { accent: string; gray: Grays }> {
  const mix = (a: string, b: string, t: number): string => `#${[1, 3, 5].map(i => Math.round(lerp(Number.parseInt(a.slice(i, i + 2), 16), Number.parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('')}`
  const { night, day } = LOOKS[key]
  return {
    dark: { accent: night.warm, gray: { 'surface-0': mix(night.bg, '#000000', 0.35), 'surface-1': night.bg, 'surface-2': mix(night.bg, night.line, 0.05), 'surface-3': mix(night.bg, night.line, 0.08), 'text-primary': night.ink, 'text-secondary': mix(night.ink, night.muted, 0.45), 'text-muted': night.muted } },
    light: { accent: day.warm, gray: { 'surface-0': mix(day.bg, day.line, 0.08), 'surface-1': day.bg, 'surface-2': mix(day.bg, '#ffffff', 0.5), 'text-primary': day.ink, 'text-secondary': mix(day.ink, day.muted, 0.5), 'text-muted': day.muted } },
  }
}
