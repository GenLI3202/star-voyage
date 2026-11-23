// Renders the README's pictures from the skin's own `scene()`: the same pure
// function the app calls, at chosen moments. Around it is a mock conversation
// (made-up text); the voyage, squads and everything drawn behind it are real.
//
//   bun docs/render-previews.ts     writes docs/_build/<set>/NNN.html and manifest.json
//   docs/build-previews.sh          screenshots them with Chrome and makes the GIFs

import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { scene } from '../hooks/scene'
import type { Motion } from '../hooks/scene'
import { POEMS } from '../hooks/poems'
import { parseDay, voyageOf } from '../hooks/voyage'
import type { Phase, Squad, View } from '../types'

const voyage = voyageOf(
  { from: '2024-09-01', to: '2028-06-30', dest: '毕业', ports: [{ date: '2025-06-01', name: '开题' }, { date: '2026-06-01', name: '中期' }, { date: '2027-09-01', name: '初稿' }] },
  parseDay('2024-09-01')!,
)
const T0 = parseDay('2026-07-10')! + 10 * 3600_000
const fleet: Squad[] = [
  { name: '论文初稿', status: 'wait' },
  { name: '数据清洗', status: 'work' },
  { name: '周报整理', status: 'need' },
  { name: '旅行计划', status: 'dock' },
]
const poemIndex = (needle: string): number => POEMS.findIndex(p => p[0].includes(needle))

type Frame = { t: number; view: View }
const view = (over: Partial<View> & { phase: Phase }): View => ({
  level: 0, from: over.phase, fromLevel: 0, at: T0, poem: null, poemAt: 0, progressAt: 0, fleet, ...over,
})

/** The mock conversation laid over the scene. Made-up text. */
const thread = `
<div class="col">
  <div class="me">帮我把第三章的实验结果整理成一张对比表</div>
  <p>整理好了。三组实验里，方案二在收敛速度和稳态误差上都占优，方案三只在低负载区间略好。</p>
  <p>表格放在 tables/ch3_compare.md，要不要顺手把图 3-4 的坐标轴也统一一下？</p>
</div>
<div class="box">在这里打字…</div>`

const page = (svg: string, scheme: 'dark' | 'light'): string => `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;background:${scheme === 'dark' ? '#0a101d' : '#f5f4ed'}}
.stage{position:relative;width:1600px;height:900px;overflow:hidden;font:15px/1.7 -apple-system,"PingFang SC","Helvetica Neue",sans-serif;color:${scheme === 'dark' ? '#d9deea' : '#3d3929'}}
.stage>svg{position:absolute;inset:0;width:100%;height:100%}
.col{position:absolute;left:470px;top:150px;width:650px}
.me{margin:0 0 18px auto;width:fit-content;max-width:520px;padding:10px 16px;border-radius:12px;background:${scheme === 'dark' ? 'rgba(80,95,130,.35)' : 'rgba(120,100,60,.14)'}}
p{margin:0 0 12px}
.box{position:absolute;left:470px;top:770px;width:650px;padding:14px 18px;border-radius:14px;border:1px solid ${scheme === 'dark' ? 'rgba(160,185,235,.25)' : 'rgba(90,70,40,.3)'};background:${scheme === 'dark' ? 'rgba(12,18,32,.7)' : 'rgba(255,253,247,.7)'};color:${scheme === 'dark' ? '#8a97b0' : '#7d7462'}}
*{animation-play-state:paused!important}
</style><div class="stage">${svg}${thread}</div>`

const opts = (motion: Motion = 'full') => ({ voyage, poems: POEMS, motion, ground: 120, side: 0, veil: 0 })

type Set = { name: string; kind: 'gif' | 'still'; fps: number; scheme: 'dark' | 'light'; frames: Frame[] }
const sets: Set[] = []
const span = (from: number, to: number, fps: number, make: (t: number) => Frame): Frame[] => {
  const out: Frame[] = []
  for (let t = from; t <= to + 1e-9; t += 1 / fps) out.push(make(t))
  return out
}

// 1. Typing: the camera closes in on the ship in three steps, the engine glows.
{
  const steps = [0.4, 2.6, 4.8]
  sets.push({ name: 'typing', kind: 'gif', fps: 8, scheme: 'dark', frames: span(0, 7.2, 8, t => {
    const level = steps.filter(s => t >= s).length
    const at = level === 0 ? T0 : T0 + steps[level - 1]! * 1000
    return { t, view: view({ phase: 'cruise', level, fromLevel: Math.max(0, level - 1), at }) }
  }) })
}
// 2. Send: the camera dives into the ship and cuts to the warp; the voyage line runs down the side.
sets.push({ name: 'warp', kind: 'gif', fps: 10, scheme: 'dark', frames: span(0, 6, 10, t => {
  const sent = 0.8
  return { t, view: t < sent ? view({ phase: 'cruise', level: 3, fromLevel: 3 }) : view({ phase: 'work', from: 'cruise', fromLevel: 3, at: T0 + sent * 1000 }) }
}) })
// 3. The turn ends: the camera pulls back to the chart, and a line of poetry comes in.
{
  const poem = poemIndex('长风破浪')
  sets.push({ name: 'arrive', kind: 'gif', fps: 8, scheme: 'dark', frames: span(0, 9, 8, t => ({
    t, view: view({ phase: 'cruise', from: 'work', at: T0, poem, poemAt: T0 + 1500, progressAt: T0 + 3200 }),
  })) })
}
// 4. Harbour: the cache has gone cold; the ship rests on the horizon of a small planet.
sets.push({ name: 'harbour', kind: 'gif', fps: 8, scheme: 'dark', frames: span(0, 5, 8, t => ({
  t, view: view({ phase: 'dock', from: 'cruise', at: T0 }),
})) })
// 5. Lift-off from harbour.
sets.push({ name: 'liftoff', kind: 'gif', fps: 10, scheme: 'dark', frames: span(0, 4.4, 10, t => ({
  t, view: view({ phase: 'work', from: 'dock', at: T0 }),
})) })

const still = (name: string, scheme: 'dark' | 'light', v: View, t: number): Set => ({ name, kind: 'still', fps: 1, scheme, frames: [{ t, view: v }] })
sets.push(still('cruise', 'dark', view({ phase: 'cruise', at: T0 - 20_000, progressAt: T0 + 1500 }), 3))
sets.push(still('poem', 'dark', view({ phase: 'cruise', from: 'work', at: T0 - 20_000, poem: poemIndex('星垂平野'), poemAt: T0 - 4_000 }), 0))
sets.push(still('harbour-still', 'dark', view({ phase: 'dock', from: 'cruise', at: T0 - 20_000 }), 0))

// Every set in both themes: the scene follows the colour scheme, `-night` is deep space, `-day` is Claude's warm paper.
const both = sets.flatMap(s => (['dark', 'light'] as const).map(scheme => ({ ...s, scheme, name: `${s.name}-${scheme === 'dark' ? 'night' : 'day'}` })))
sets.length = 0
sets.push(...both)

// ONLY=poem rebuilds just the sets whose name starts with it.
const only = process.env.ONLY
if (only) { const keep = sets.filter(s => s.name.startsWith(only)); sets.length = 0; sets.push(...keep) } else rmSync(new URL('./_build/', import.meta.url), { recursive: true, force: true })
const manifest = sets.map(s => ({ name: s.name, kind: s.kind, fps: s.fps, scheme: s.scheme, frames: s.frames.length }))
for (const s of sets) {
  const dir = new URL(`./_build/${s.name}/`, import.meta.url)
  mkdirSync(dir, { recursive: true })
  s.frames.forEach((f, i) => {
    // Every frame is drawn at its own moment, counted from T0.
    const now = T0 + f.t * 1000
    const svg = scene(f.view, now, opts('full'))
    writeFileSync(new URL(`${String(i).padStart(3, '0')}.html`, dir), page(svg, s.scheme))
  })
}
writeFileSync(new URL('./_build/manifest.json', import.meta.url), JSON.stringify(manifest, null, 1))
console.log(manifest.map(m => `${m.name}:${m.frames}`).join(' '))
