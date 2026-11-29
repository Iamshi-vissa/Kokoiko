/** npm run eval  ->  scores findPlaces() against eval/captions.json. Needs ANTHROPIC_API_KEY. Add your own real captions to the file. */
import { readFileSync } from 'node:fs'
import { findPlaces } from '../lib/extract'

type Case = { id: number; tags: string[]; caption: string; expect: string[]; avoid?: string[] }
const norm = (s = '') => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const hit = (want: string, got: { name_en: string; name_zh?: string }[]) =>
  got.some(g => [g.name_en, g.name_zh].some(n => n && (norm(n).includes(norm(want)) || norm(want).includes(norm(n)))))

async function main() {
  const cases: Case[] = JSON.parse(readFileSync(new URL('./captions.json', import.meta.url), 'utf8'))
  let tp = 0, fp = 0, fn = 0, avoided = 0, avoidTotal = 0, noneFalse = 0, noneTotal = 0
  const byTag: Record<string, { tp: number; fn: number; fp: number }> = {}
  for (const c of cases) {
    const got = await findPlaces(c.caption)
    const matched = c.expect.filter(w => hit(w, got)).length
    const gotMatchedAny = (g: (typeof got)[number]) => c.expect.some(w => hit(w, [g]))
    const extra = got.filter(g => !gotMatchedAny(g)).length
    tp += matched; fn += c.expect.length - matched; fp += extra
    if (!c.expect.length) { noneTotal++; if (got.length) noneFalse++ }
    for (const a of c.avoid ?? []) { avoidTotal++; if (hit(a, got)) avoided++ }
    for (const t of c.tags) { const b = (byTag[t] ??= { tp: 0, fn: 0, fp: 0 }); b.tp += matched; b.fn += c.expect.length - matched; b.fp += extra }
    if (matched < c.expect.length || extra) console.log(`#${c.id} [${c.tags.join(',')}] expected=${JSON.stringify(c.expect)} got=${JSON.stringify(got.map(g => g.name_en))}`)
  }
  const pct = (a: number, b: number) => (b ? (100 * a / b).toFixed(0) + '%' : 'n/a')
  const f1 = (t: number, f: number, n: number) => (t ? (2 * t / (2 * t + f + n)).toFixed(2) : '0.00')
  console.log(`\nPrecision ${pct(tp, tp + fp)}  Recall ${pct(tp, tp + fn)}  F1 ${f1(tp, fp, fn)}  (cases: ${cases.length})`)
  console.log(`No-place cases wrongly given a place: ${noneFalse}/${noneTotal}   Places that should NOT appear but did: ${avoided}/${avoidTotal}`)
  for (const [t, b] of Object.entries(byTag)) console.log(`  ${t.padEnd(12)} F1 ${f1(b.tp, b.fp, b.fn)}  recall ${pct(b.tp, b.tp + b.fn)}`)
}
main()
