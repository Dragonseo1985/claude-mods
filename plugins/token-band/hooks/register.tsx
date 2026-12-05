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
}

const BAR_CELLS = 16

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

// Giờ Việt Nam (UTC+7), vì container chạy theo UTC.
const TZ_OFFSET_H = 7
const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

const LIMIT_LABELS: Record<string, string> = {
  five_hour: 'Phiên 5h',
  seven_day: 'Tuần',
  spend_limit: 'Hạn mức chi',
}

function resetLabel(kind: string, iso: string | null): string {
  if (!iso) return ''
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return ''
  const d = new Date(ms + TZ_OFFSET_H * 3600_000)
  const hhmm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
  return kind === 'five_hour' ? `đặt lại ${hhmm}` : `đặt lại ${hhmm} ${WEEKDAYS[d.getUTCDay()]}`
}

const LIMIT_CELLS = 10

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
    const s = snap(await $.session.usage())
    await update($, snapshot, () => s)
    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const s = await read($, snapshot)
    const t = await read($, totals)
    const { Box, Text } = $.ui.resolve(e)

    const pct = s?.percent ?? null
    const filled = pct === null ? 0 : Math.round((Math.min(pct, 100) / 100) * BAR_CELLS)
    const color = pct === null ? GREEN.deep : barColor(pct)
    const inputAll = t.input + t.cacheRead + t.cacheWrite
    const ctx = s?.tokens != null ? `${short(s.tokens)}/${short(s.window)}` : '—'
    const cost = s?.usd != null ? money(s.usd) + (s.hasUnknownPrice ? '*' : '') : '—'

    const limits = s?.limits ?? []

    const usageRow = (
      <Box key="usage" flexDirection="row" gap={1}>
        <Text color={GREEN.mid} bold>◆ Ngữ cảnh</Text>
        <Text color={color}>{'█'.repeat(filled)}</Text>
        <Text color={GREEN.track}>{'░'.repeat(BAR_CELLS - filled)}</Text>
        <Text color={color} bold>{pct === null ? '—' : `${pct}%`}</Text>
        <Text color={GREEN.deep}>{ctx}</Text>
        <Text color={GREEN.deep}>│</Text>
        <Text color={GREEN.bright}>{`↑ vào ${short(inputAll)}`}</Text>
        <Text color={GREEN.deep}>{`(cache ${short(t.cacheRead)})`}</Text>
        <Text color={GREEN.bright}>{`↓ ra ${short(t.output)}`}</Text>
        <Text color={GREEN.deep}>│</Text>
        <Text color={GREEN.mid} bold>{`≈ ${cost}`}</Text>
        <Text color={GREEN.deep}>{`ước tính · ${t.turns} lượt`}</Text>
      </Box>
    )

    const limitRow =
      limits.length === 0 ? null : (
        <Box key="limits" flexDirection="row" gap={1}>
          {limits.map((l, i) => {
            const cells = Math.round((Math.min(l.percent, 100) / 100) * LIMIT_CELLS)
            const c = barColor(l.percent)
            const reset = resetLabel(l.kind, l.resetsAt)
            return (
              <Box key={l.kind} flexDirection="row" gap={1}>
                {i > 0 ? <Text color={GREEN.deep}>│</Text> : null}
                <Text color={GREEN.mid} bold>{LIMIT_LABELS[l.kind] ?? l.kind}</Text>
                <Text color={c}>{'█'.repeat(cells)}</Text>
                <Text color={GREEN.track}>{'░'.repeat(LIMIT_CELLS - cells)}</Text>
                <Text color={c} bold>{`${l.percent}%`}</Text>
                {reset ? <Text color={GREEN.deep}>{reset}</Text> : null}
              </Box>
            )
          })}
        </Box>
      )

    return (
      <Box flexDirection="column" paddingX={1}>
        {usageRow}
        {limitRow}
      </Box>
    )
  })
}
