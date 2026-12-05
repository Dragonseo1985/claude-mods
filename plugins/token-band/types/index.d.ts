export type Totals = {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  turns: number
}

export type Limit = {
  kind: string
  percent: number
  resetsAt: string | null
}

export type Snapshot = {
  /** Absent in a snapshot stored before this field existed. */
  limits?: Limit[]
  percent: number | null
  tokens: number | null
  window: number
  usd: number | null
  hasUnknownPrice: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'token-band': { totals: Totals; snapshot: Snapshot | null }
  }
}
