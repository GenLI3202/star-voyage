// The small type of a look: the poem, the voyage and the squads. Set in strips
// that hang beside the conversation's text, 900 units to the window's height.

import { HOLD, HOLD_UNDER_WAY, SQUAD_WORD, brushed, columns, drift, driftSpan, esc, progress, squadName, verseCount } from '../scene'
import type { Poem, Voyage } from '../scene'
import type { Squad, View } from '../../types'
import { f, rng } from './kit'
import type { Ctx, Look } from './kit'

/** The wait before a poem's first glyph, in seconds. */
export const POEM_WAIT = 1.2
const TOP = 118
/** Where the voyage's line stands in the strip, and the room left of it for a poem. */
const AXIS = 212
const ROOM = 190

export const WORDS_CSS =
  'text{font:12.5px -apple-system,"PingFang SC","Helvetica Neue",sans-serif;fill:var(--muted)}' +
  '.brush{font-family:"Long Cang","Xingkai SC","STXingkai","Kaiti SC","STKaiti",serif;fill:var(--ink)}.ink{fill:var(--ink)}' +
  '.kai{font-family:"Kaiti SC","STKaiti",serif}.song{font-family:"Songti SC","STSong",serif;font-weight:500;fill:var(--ink)}.hi{fill:var(--ink)}' +
  '.gl{transform-box:fill-box;transform-origin:center;animation:glin 1.2s ease backwards,glout 2.4s ease-in forwards}' +
  '@keyframes glin{from{opacity:0;transform:translateY(7px)}}@keyframes glout{to{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--rot))}}'

/** A soft patch of the page's colour, so small type never fights the scene. */
const patch = (x: number, y: number, w: number, h: number, o: number): string => `<rect x="${f(x - 60)}" y="${f(y - 44)}" width="${f(w + 120)}" height="${f(h + 88)}" fill="url(#gPatch)" opacity="${o}"/>`

/** The poem on show, and how many seconds ago its first glyph was due; `undefined` when there is none or it has gone. */
export function poemUp(view: View, now: number, poems: readonly Poem[]): { poem: Poem; since: number; hold: number } | undefined {
  const poem = view.poem === null ? undefined : poems[view.poem]
  if (poem === undefined) return undefined
  const since = (now - view.poemAt) / 1000 - POEM_WAIT
  const hold = view.phase === 'work' ? HOLD_UNDER_WAY : HOLD
  return since < driftSpan(verseCount(poem), hold) ? { poem, since, hold } : undefined
}

/** A clause in lines of at most `most` characters, cut as evenly as it will go. */
function broken(clause: readonly string[], most: number): string[] {
  const n = Math.ceil(clause.length / most)
  const each = Math.ceil(clause.length / n)
  return Array.from({ length: n }, (_, i) => clause.slice(i * each, (i + 1) * each).join(''))
}

/** Set across, in lines: room for a long saying. */
function caption(poem: Poem, since: number, hold: number, seed: number): string {
  const clauses = columns(poem[0]).flatMap(col => col.join('').split(' ')).map(clause => [...clause])
  const longest = Math.max(...clauses.map(clause => clause.length))
  const size = Math.min(20, Math.max(17, ROOM / (longest + 1)))
  const lines = clauses.flatMap((clause, i) => broken(clause, Math.floor(ROOM / size) - 1).map((part, k, all) => part + (k < all.length - 1 ? '' : i < clauses.length - 1 ? '，' : '。')))
  const r = rng(seed)
  let y = TOP
  let out = ''
  lines.forEach((line, i) => {
    y += size * 1.82
    out += `<g class="gl" style="${drift(r, i * 4, since, hold)}"><text class="song" y="${f(y - size * 0.5)}" style="font-size:${f(size)}px">${esc(line)}</text></g>`
  })
  // Who said it and where: on two lines when one would run too far.
  const cut = poem[1].indexOf('《')
  const signed = cut > 0 && [...poem[1]].length * 13 > ROOM ? [poem[1].slice(0, cut).trim(), poem[1].slice(cut)] : [poem[1]]
  signed.forEach((line, i) => {
    out += `<g class="gl" style="${drift(r, lines.length * 4 + i * 2, since, hold)}"><text y="${f(y + 16 + i * 19)}" style="font-size:13px">${esc(line)}</text></g>`
  })
  return patch(0, TOP, longest * size, y - TOP + 30, 0.85) + out
}

/**
 * Set down in brushed columns, read from the right, and signed the way a
 * scroll is: who wrote it and where, small, in a column of its own at the
 * left, and under that a seal cut in line and not in block.
 */
function scroll(ctx: Ctx, poem: Poem, since: number, hold: number, seed: number): string {
  const SIGN = 27
  const SEAL = 37
  const HEIGHT = 420
  const cols = columns(poem[0])
  const longest = Math.max(...cols.map(col => col.length))
  const size = Math.floor(Math.min(46, (ROOM - SIGN) / (1 + 1.4 * (cols.length - 1)), HEIGHT / ((longest + 0.7 * (cols.length - 1)) * 1.08)))
  const step = size * 1.08
  const pitch = size * 1.4
  const r = rng(seed)
  let out = ''
  let index = 0
  let low = 0
  cols.forEach((col, c) => {
    const x = SIGN + (cols.length - 1 - c) * pitch
    const top = TOP + c * step * 0.7
    col.forEach((glyph, i) => {
      if (glyph === ' ') return
      out += `<g class="gl" style="${drift(r, index, since, hold)}">${brushed(glyph, x, size, top + i * step + size * 0.86, size)}</g>`
      index += 1
    })
    low = Math.max(low, top + col.length * step)
  })
  const sign = [...poem[1].replace('《', ' ︽').replace('》', '︾')]
  const small = Math.min(14, (HEIGHT - SEAL) / (sign.length * 1.16))
  const tall = sign.reduce((sum, glyph) => sum + (glyph === ' ' ? 0.5 : 1.16) * small, 0)
  let y = Math.max(TOP, Math.min(TOP + step * (0.7 * (cols.length - 1) + 1), TOP + HEIGHT - tall - SEAL))
  let signed = ''
  for (const glyph of sign) {
    y += small * (glyph === ' ' ? 0.5 : 1.16)
    if (glyph !== ' ') signed += `<text class="kai" x="8" y="${f(y - small * 0.16)}" text-anchor="middle" style="font-size:${f(small)}px">${esc(glyph)}</text>`
  }
  const red = ctx.pick('#e2583f', '#b72d1b')
  const s = y + 8
  signed +=
    `<path d="M1 ${f(s + 0.6)}L15.4 ${f(s)}Q16.4 ${f(s + 0.4)} 16.1 ${f(s + 9)}L16.5 ${f(s + 27.6)}Q16 ${f(s + 28.8)} 8 ${f(s + 28.4)}L.8 ${f(s + 28.8)}Q-.2 ${f(s + 28)} .3 ${f(s + 15)}Z" fill="none" stroke="${red}" stroke-width="1.3" stroke-linejoin="round" opacity=".92"/>` +
    ['远', '征'].map((glyph, i) => `<text class="kai" x="8.2" y="${f(s + 13 + i * 12.6)}" text-anchor="middle" style="font-size:12.5px;fill:${red}">${glyph}</text>`).join('')
  out += `<g class="gl" style="${drift(r, index + 2, since, hold)}">${signed}</g>`
  return patch(0, TOP, SIGN + pitch * (cols.length - 1) + size, Math.max(low, s + 29) - TOP, 0.75) + out
}

/** The voyage, in the way the look has it. */
function course(ctx: Ctx, look: Look, voyage: Voyage, now: number, hasPoem: boolean): string {
  const { p, s, view } = ctx
  const { done, daysLeft } = progress(voyage, now)
  const kind = look.parts.course
  if (kind === 'line') {
    return `${patch(0, 536, 120, 18, 0.7)}<text y="552" style="font-size:14px">距${esc(voyage.dest)} <tspan class="hi" style="font-size:17px;font-weight:600">${daysLeft}</tspan> 天</text>`
  }
  if (kind === 'count') {
    const at = 158 * done
    const ports = voyage.harbors.map(h => `<circle cx="${f(158 * h.at)}" cy="${536}" r="2.6" fill="${h.at <= done ? p.warm : p.bg}" stroke="${p.warm}"/>`).join('')
    return (
      `${patch(0, 440, 170, 90, 0.75)}<text class="hi" y="490" style="font:300 58px Avenir Next,Helvetica Neue,sans-serif;letter-spacing:-.03em">${daysLeft}<tspan dx="6" style="font:16px PingFang SC,sans-serif;letter-spacing:0">天</tspan></text>` +
      `<text y="513" style="font-size:13px">距${esc(voyage.dest)}，航程已过 ${Math.round(done * 100)}%</text><path d="M0 536H158" stroke="${p.line}" opacity=".5"/><path d="M0 536H${f(at)}" stroke="${p.warm}" stroke-width="2.4" stroke-linecap="round"/>${ports}` +
      `<path d="M${f(at - 7)} 531q7 4 14 -1q-2 5 -6 5h-4q-3 0 -4 -4zM${f(at)} 530v-9l5 7z" fill="${p.ink}"/>`
    )
  }
  const [head, foot] = [112, 414]
  // On the record the line is the rail its arm runs on, from the rim inward: there the voyage runs down.
  const isRail = kind === 'rail'
  const y = (q: number): number => (isRail ? head + (foot - head) * q : foot - (foot - head) * q)
  const here = y(done)
  // Two-letter harbours stand outside the line; longer names need the room inside it.
  const isShort = voyage.harbors.every(h => [...h.name].length <= 2)
  let out = `<path d="M${AXIS} ${foot}V${head}" stroke="${p.line}" opacity=".5"/><path d="M${AXIS} ${isRail ? head : foot}V${f(here)}" stroke="${p.warm}" stroke-width="2.2"/>`
  for (const h of voyage.harbors) {
    const at = y(h.at)
    const under = isRail && Math.abs(at - here) < 17 ? 18 : 0
    out += `<circle cx="${AXIS}" cy="${f(at)}" r="4" fill="${h.at <= done ? p.warm : p.bg}" stroke="${p.warm}" stroke-width="1.3"/>`
    if (isShort || !hasPoem) out += `<text x="${isShort ? AXIS + 10 : AXIS - 12}" y="${f(at + 4.5 + under)}"${isShort ? '' : ' text-anchor="end"'} style="font-size:12px">${esc(h.name)}</text>`
  }
  if (isRail) {
    const [up, down, away] = ['transform:rotate(5deg)', 'transform:rotate(-1deg)', 'transform:rotate(5deg) scaleX(.24)']
    const base = `transform-origin:${AXIS}px ${f(here)}px;`
    const pose = view.phase === 'jump' ? s.once(up, down, 0.55, { base }) : view.phase === 'work' ? `style="${base}${down}"` : view.phase === 'arrive' ? s.once(down, hasPoem ? away : up, 0.7, { base }) : `style="${base}${hasPoem ? away : up}"`
    out += `<g ${pose}><path d="M${AXIS} ${f(here)}H${AXIS - 88}" stroke="${p.edge}" stroke-width="2.6" stroke-linecap="round"/><path d="M${AXIS - 84} ${f(here - 5)}h-19l-4 5 4 5h19z" fill="${p.edge}"/><circle cx="${AXIS - 102}" cy="${f(here + 6)}" r="1.8" fill="${p.warm}"/></g><rect x="${AXIS - 9}" y="${f(here - 13)}" width="18" height="26" rx="4" fill="${p.deep}" stroke="${p.edge}" stroke-width="1.3"/><circle cx="${AXIS}" cy="${f(here)}" r="3" fill="${p.warm}"/>`
  } else {
    out += `<path d="M${AXIS - 8} ${f(here)}l-9 -4.5v9z" fill="${p.ink}"/>`
  }
  return `${patch(AXIS - 26, head, 44, foot - head, 0.7)}${out}<text class="hi" x="${AXIS + 34}" y="${head - 18}" text-anchor="end" style="font-size:13px">${daysLeft} 天</text>`
}

/**
 * Right of the conversation: the poem, or the harbour's greeting, and the
 * voyage. A voyage that is a line hangs with the poem; one that is a count
 * stands `low`, under the scene's subject, and is placed by itself.
 */
export function aside(ctx: Ctx, look: Look, view: View, now: number, voyage: Voyage, poems: readonly Poem[]): { high: string; low: string } {
  const up = poemUp(view, now, poems)
  const seed = view.poemAt | 0
  let words = ''
  if (up !== undefined) words = look.parts.verse === 'columns' ? scroll(ctx, up.poem, up.since, up.hold, seed) : caption(up.poem, up.since, up.hold, seed)
  else if (view.phase === 'dock') words = `${patch(0, TOP, 150, 60, 0.8)}<text class="song" y="146" style="font-size:19px">入港歇歇脚，</text><text class="song" y="181" style="font-size:19px">漫看这片星河。</text>`
  const voyaged = course(ctx, look, voyage, now, words !== '')
  const isLow = look.parts.course === 'count' || look.parts.course === 'line'
  return { high: isLow ? words : voyaged + words, low: isLow ? voyaged : '' }
}

/** Left of the conversation: the other sessions. `x` runs from -98 to 98. */
export function fleet(ctx: Ctx, look: Look, squads: readonly Squad[]): string {
  if (squads.length === 0) return ''
  const { p } = ctx
  const shown = squads.length > 6 ? squads.slice(0, 5) : squads
  const rest = squads.length - shown.length
  const lamp = (squad: Squad): string => `var(--${squad.status in SQUAD_WORD ? squad.status : 'wait'})`
  const word = (squad: Squad): string => SQUAD_WORD[squad.status] ?? SQUAD_WORD.wait
  let out = ''
  if (look.parts.fleet === 'roll') {
    const isSleeve = look.parts.course === 'rail'
    shown.forEach((squad, i) => {
      const y = 134 + i * 34
      if (isSleeve) out += `<path d="M-98 ${y - 22}H98" stroke="${p.line}" opacity=".26"/>`
      out += `<circle cx="-93" cy="${y - 4}" r="3.6" fill="${lamp(squad)}"/><text class="hi" x="-80" y="${y}" style="font-size:13.5px">${esc(squadName(String(squad.name), 8.5))}</text><text x="98" y="${y}" text-anchor="end" style="font-size:12px${squad.status === 'need' ? ';fill:var(--need)' : ''}">${word(squad)}</text>`
    })
    if (rest > 0) out += `<text x="-80" y="${134 + shown.length * 34}" style="font-size:12px">另有 ${rest} 队</text>`
    return out
  }
  const PLACES = [[-74, 138], [-12, 192], [-56, 262], [10, 318], [-34, 392], [20, 446]] as const
  const at = shown.map((_, i) => PLACES[i] ?? PLACES[0])
  if (at.length > 1) out += `<path d="M${at.map(([x, y]) => `${x} ${y}`).join('L')}" fill="none" stroke="${p.line}" opacity=".42"/>`
  shown.forEach((squad, i) => {
    const [x, y] = at[i] ?? PLACES[0]
    const colour = lamp(squad)
    const s = squad.status === 'need' ? 10 : 8
    const o = squad.status === 'dock' ? 0.65 : 1
    out +=
      `<circle cx="${x}" cy="${y}" r="15" fill="${colour}" opacity="${squad.status === 'work' || squad.status === 'need' ? 0.17 : 0.07}"/><circle cx="${x}" cy="${y}" r="9" fill="${p.bg}"/>` +
      `<path d="M${x} ${y - s}L${f(x + 1.6)} ${f(y - 1.6)}L${x + s} ${y}L${f(x + 1.6)} ${f(y + 1.6)}L${x} ${y + s}L${f(x - 1.6)} ${f(y + 1.6)}L${x - s} ${y}L${f(x - 1.6)} ${f(y - 1.6)}Z" fill="${colour}" opacity="${o}"/>` +
      `<text class="hi" x="${x + 17}" y="${y + 1}" opacity="${o}" style="font-size:13px">${esc(squadName(String(squad.name), 6))}</text><text x="${x + 17}" y="${y + 17}" style="font-size:12px${squad.status === 'need' ? ';fill:var(--need)' : ''}">${word(squad)}</text>`
  })
  if (rest > 0) out += `<text x="20" y="450" style="font-size:12px">另有 ${rest} 队</text>`
  return out
}
