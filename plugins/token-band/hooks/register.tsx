import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Limit, Snapshot, Totals } from '../types'

const EMPTY: Totals = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, turns: 0 }

const totals = atom({ plugin: 'token-band', key: 'totals' } as const, EMPTY)
const snapshot = atom({ plugin: 'token-band', key: 'snapshot' } as const, null)

const GREEN = {
  bright: '#4ade80',
  mid: '#22c55e',
  deep: '#15803d',
  track: '#1f3d2b',
  warn: '#facc15',
  hot: '#f97316',
  alert: '#ef4444',
}

// Ngưỡng cảnh báo giới hạn sử dụng (%).
const ALERT_PCT = 80

const BAR_CELLS = 8

function short(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`
  if (n >= 10_000) return `${Math.round(n / 1000)}k`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

function money(usd: number): string {
  if (usd < 0.01) return '<$0.01'
  if (usd < 10) return `$${usd.toFixed(2)}`
  return `$${usd.toFixed(1)}`
}

function barColor(pct: number): string {
  if (pct >= 85) return GREEN.hot
  if (pct >= 65) return GREEN.warn
  return GREEN.bright
}

type Usage = {
  context: { percent?: number; tokens?: number; window: number }
  cost?: { usd: number; hasUnknownPrice?: true }
  rateLimits: readonly { kind: string; percentUsed: number; resetsAt?: string }[]
}

const LIMIT_LABELS: Record<string, string> = {
  five_hour: '5h',
  seven_day: 'Tuần',
  spend_limit: 'Hạn mức chi',
}

function remainingLabel(iso: string | null, now: number): string {
  if (!iso) return ''
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return ''
  const mins = Math.max(0, Math.round((ms - now) / 60_000))
  if (mins < 60) return `còn ${mins}p`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h < 24) return m ? `còn ${h}h${String(m).padStart(2, '0')}` : `còn ${h}h`
  const d = Math.floor(h / 24)
  const rh = h % 24
  return rh ? `còn ${d}n ${rh}h` : `còn ${d}n`
}

const LIMIT_CELLS = 8

function snap(u: Usage): Snapshot {
  return {
    percent: u.context.percent ?? null,
    tokens: u.context.tokens ?? null,
    window: u.context.window,
    usd: u.cost?.usd ?? null,
    hasUnknownPrice: u.cost?.hasUnknownPrice === true,
    limits: u.rateLimits.map(
      (r): Limit => ({ kind: r.kind, percent: r.percentUsed, resetsAt: r.resetsAt ?? null }),
    ),
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const s = snap(await $.session.usage())
    await update($, snapshot, () => s)
    return result
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    const u = e.usage
    if (u) {
      await update($, totals, t => ({
        input: t.input + u.input_tokens,
        output: t.output + u.output_tokens,
        cacheRead: t.cacheRead + u.cache_read_input_tokens,
        cacheWrite: t.cacheWrite + u.cache_creation_input_tokens,
        turns: e.agentId ? t.turns : t.turns + 1,
      }))
    }
    const prev = await read($, snapshot)
    const s = snap(await $.session.usage())
    await update($, snapshot, () => s)
    for (const l of s.limits ?? []) {
      const before = prev?.limits?.find(p => p.kind === l.kind)?.percent ?? 0
      if (l.percent >= ALERT_PCT && before < ALERT_PCT) {
        const name = LIMIT_LABELS[l.kind] ?? l.kind
        $.ui.toast(`⚠ Giới hạn ${name} đã dùng ${l.percent}%`, { key: `token-band-${l.kind}` })
      }
    }
    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const s = await read($, snapshot)
    const { Box, Text } = $.ui.resolve(e)

    const now = await $.clock.now()
    const pct = s?.percent ?? null
    const cost = s?.usd != null ? money(s.usd) + (s.hasUnknownPrice ? '*' : '') : '—'
    const limits = s?.limits ?? []

    // Thanh khối liền: ô nền màu thay cho ký tự █░.
    const bar = (percent: number | null, cells: number, color: string) => {
      const n = percent === null ? 0 : Math.round((Math.min(percent, 100) / 100) * cells)
      return (
        <Box flexDirection="row">
          <Text backgroundColor={color}>{' '.repeat(n)}</Text>
          <Text backgroundColor={GREEN.track}>{' '.repeat(cells - n)}</Text>
        </Box>
      )
    }
    const sep = (k: string) => <Text key={k} color={GREEN.deep}>│</Text>

    const groups = [
      <Box key="ctx" flexDirection="row" gap={1} flexShrink={0}>
        <Text color={GREEN.mid} bold>◆ Ngữ cảnh</Text>
        {bar(pct, BAR_CELLS, pct === null ? GREEN.deep : barColor(pct))}
        <Text color={pct === null ? GREEN.deep : barColor(pct)} bold>{pct === null ? '—' : `${pct}%`}</Text>
      </Box>,
      ...limits.map(l => {
        const alert = l.percent >= ALERT_PCT
        const c = alert ? GREEN.alert : barColor(l.percent)
        const left = remainingLabel(l.resetsAt, now)
        return (
          <Box key={l.kind} flexDirection="row" gap={1} flexShrink={0}>
            <Text color={alert ? GREEN.alert : GREEN.mid} bold>{(alert ? '⚠ ' : '') + (LIMIT_LABELS[l.kind] ?? l.kind)}</Text>
            {bar(l.percent, LIMIT_CELLS, c)}
            <Text color={c} bold>{`${l.percent}%`}</Text>
            {left ? <Text color={GREEN.deep}>{left}</Text> : null}
          </Box>
        )
      }),
      <Box key="cost" flexDirection="row" flexShrink={0}>
        <Text color={GREEN.mid} bold>{`≈${cost}`}</Text>
      </Box>,
    ]

    return (
      <Box flexDirection="row" flexWrap="wrap" columnGap={1} paddingX={1}>
        {groups.flatMap((g, i) => (i === 0 ? [g] : [sep(`s${i}`), g]))}
      </Box>
    )
  })
}
