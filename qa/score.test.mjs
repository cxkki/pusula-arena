import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newMatch, newRaid, step, blank, DT } from '../src/rules.js'
import { readdirSync, readFileSync } from 'node:fs'

test('points include effective damage, combo, KO and victory only once and survive a new round', () => {
  const game = newMatch()
  const [hero, bot] = game.fighters
  bot.hp = 14
  for (let i = 0; i < 140 && game.mode !== 'break'; i++)
    step(game, [{ ...blank(), action: 'punch' }, blank()])
  assert.equal(bot.hp, 0)
  assert.equal(hero.combo, 2)
  assert.deepEqual(game.points, [140 + 5 + 100 + 250, 0])
  for (let i = 0; i < 130; i++) step(game, [blank(), blank()])
  assert.equal(game.round, 2)
  assert.equal(game.fighters[1].hp, 100)
  assert.deepEqual(game.points, [495, 0])
  assert.deepEqual(newMatch().points, [0, 0])
})
test('unanswered attacks, draws and team knockouts score correctly', () => {
  const s = newMatch()
  s.fighters[0].x = -7
  s.fighters[1].x = 7
  s.remaining = 0.6
  for (let i = 0; i < 70; i++) step(s, [{ ...blank(), action: 'punch' }, blank()])
  assert.deepEqual(s.points, [0, 0])
  const raid = newRaid('mira')
  raid.fighters[1].hp = 1
  for (let i = 0; i < 130; i++) step(raid, [{ ...blank(), action: 'punch' }])
  assert.deepEqual(raid.points, [360, 0])
  for (let i = 0; i < 160; i++) step(raid, [blank()])
  assert.equal(raid.round, 2)
  raid.fighters[0].hp = 1
  raid.remaining = DT
  step(raid, [blank()])
  assert.deepEqual(raid.points, [360, 250])
})
test('20 complete UI dictionaries preserve formats and interpolation fields', () => {
  const dir = new URL('../src/locales/', import.meta.url)
  const all = readdirSync(dir).filter((n) => n.endsWith('.json'))
  const en = JSON.parse(readFileSync(new URL('en.json', dir)))
  assert.equal(all.length, 20)
  const fields = (s) => (s.match(/\{\w+\}/g) || []).sort()
  for (const name of all) {
    const messages = JSON.parse(readFileSync(new URL(name, dir)))
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(en).sort(), name)
    for (const [key, value] of Object.entries(messages)) {
      assert.equal(typeof value, 'string')
      assert.ok(value.trim() && !/[<>]/.test(value), name + ' ' + key)
      assert.deepEqual(fields(value), fields(en[key]), name + ' ' + key)
    }
    assert.ok(messages.hostHelp.includes('Play Duel.cmd'), name)
  }
})
