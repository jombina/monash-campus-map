import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { buildSteps } from './routeSteps.js'
import { answerLine } from './answerLine.js'
import { routeSummary } from '../ui/format/routeLabel.js'

const dirs = ['src/data/sampleRoutes', 'e2e/fixtures/routes']
const routes = dirs.flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => [f, JSON.parse(readFileSync(`${d}/${f}`, 'utf8'))]))
const l1 = { id: 'bridge-b5-b4-l1', name: 'B5-B4 Level 1 bridge' }

test('no route text ever says "Level 1 bridge"', () => {
  assert.ok(routes.length > 5)
  for (const [file, r] of routes) {
    for (const opts of [r, { ...r, covered: r.covered && { ...r.covered, via: l1 } }]) {
      const text = [
        ...['Hot', 'Rain', 'Haze', 'Clear'].flatMap((w) => [answerLine(w, opts)?.before ?? '', routeSummary(opts, { weather: w }) ?? '']),
        ...[opts.fastest, opts.covered].filter(Boolean).flatMap((o) => buildSteps(o, null, null).steps.map((s) => s.title)),
      ]
      for (const t of text) assert.doesNotMatch(t, /Level 1 bridge/, `${file}: ${t}`)
    }
  }
})
