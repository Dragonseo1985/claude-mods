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

test('dải cộng dồn token và hiện % ngữ cảnh, chi phí sau mỗi lượt', async ($, on) => {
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
  const turn = { answer: 'ok', durationMs: 10, isAborted: false, reason: 'answer' as const, usage }
  await $.turn.complete({ ...turn, turnId: 't1' })
  await $.turn.complete({ ...turn, turnId: 't2' })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /^25%$/ }))?.text).toBe('25%')
    expect((await ui.find({ type: 'Text', text: /vào/ }))?.text).toBe('↑ vào 66k')
    expect((await ui.find({ type: 'Text', text: /ra/ }))?.text).toBe('↓ ra 1.6k')
    expect((await ui.find({ type: 'Text', text: /≈/ }))?.text).toBe('≈ $0.43')
    expect((await ui.find({ type: 'Text', text: /lượt/ }))?.text).toBe('ước tính · 2 lượt')
    expect((await ui.find({ type: 'Text', text: /^13%$/ }))?.text).toBe('13%')
    expect((await ui.find({ type: 'Text', text: /03:20/ }))?.text).toBe('đặt lại 03:20')
    expect((await ui.find({ type: 'Text', text: /13:00/ }))?.text).toBe('đặt lại 13:00 T7')
    await ui.unmount()
  }
})

test('ảnh chụp cũ chưa có limits vẫn vẽ được, không có hàng giới hạn', async ($, on) => {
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
