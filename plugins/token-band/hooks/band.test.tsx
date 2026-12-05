import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'token-band',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 1 },
    view: {},
  },
} as const

test('một dòng gọn: % ngữ cảnh, giới hạn kèm thời gian còn lại, chi phí', async ($, on) => {
  // Bây giờ: 18:05 UTC ngày 5/12/2026.
  on('clock.now', () => ({ value: Date.parse('2026-12-05T18:05:00Z') }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { tokens: 50_000, window: 200_000, percent: 25 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 13, resetsAt: '2026-12-05T20:20:00Z' },
        { kind: 'seven_day', percentUsed: 2, resetsAt: '2026-12-12T06:00:00Z' },
      ],
      cost: { usd: 0.4321 },
    },
  }))
  on('turn.complete', (_, e) => ({ text: e.answer }))

  const usage = {
    input_tokens: 1200,
    output_tokens: 800,
    cache_read_input_tokens: 30_000,
    cache_creation_input_tokens: 2000,
    model: 'claude-opus-5-5',
  }
  await $.turn.complete({ answer: 'ok', durationMs: 10, isAborted: false, reason: 'answer' as const, usage, turnId: 't1' })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /^25%$/ }))?.text).toBe('25%')
    expect((await ui.find({ type: 'Text', text: /^5h$/ }))?.text).toBe('5h')
    expect((await ui.find({ type: 'Text', text: /^13%$/ }))?.text).toBe('13%')
    expect((await ui.find({ type: 'Text', text: /còn 2h15/ }))?.text).toBe('còn 2h15')
    expect((await ui.find({ type: 'Text', text: /còn 6n/ }))?.text).toBe('còn 6n 11h')
    expect((await ui.find({ type: 'Text', text: /≈/ }))?.text).toBe('≈$0.43')
    expect(await ui.find({ type: 'Text', text: /cache|lượt|█|░/ })).toBeFalsy()
    expect(await ui.find({ type: 'Text', text: /⚠/ })).toBeFalsy()
    await ui.unmount()
  }
})

test('giới hạn 5h vượt 80% thì đổi đỏ, có dấu ⚠', async ($, on) => {
  on('clock.now', () => ({ value: Date.parse('2026-12-05T20:00:00Z') }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { tokens: 50_000, window: 200_000, percent: 25 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt: '2026-12-05T20:20:00Z' }],
      cost: { usd: 1 },
    },
  }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  await $.turn.complete({ answer: 'ok', durationMs: 10, isAborted: false, reason: 'answer' as const, turnId: 't1' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /⚠/ }))?.text).toBe('⚠ 5h')
  expect((await ui.find({ type: 'Text', text: /còn 20p/ }))?.text).toBe('còn 20p')
  await ui.unmount()
})

test('ảnh chụp cũ chưa có limits vẫn vẽ được, không có hàng giới hạn', async ($, on) => {
  on('clock.now', () => ({ value: 0 }))
  on('state.get', (_, e) =>
    e.key === 'snapshot'
      ? { value: { value: { percent: 40, tokens: 80_000, window: 200_000, usd: 1, hasUnknownPrice: false }, version: 1 } }
      : { value: { value: undefined, version: 0 } },
  )
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^40%$/ }))?.text).toBe('40%')
  expect(await ui.find({ type: 'Text', text: /Tuần/ })).toBeFalsy()
  await ui.unmount()
})
