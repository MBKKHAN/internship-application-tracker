import type { ReactNode } from 'react'

export function GlassCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`glass-panel quiet-transition rounded-[18px] ${className}`}>{children}</section>
}

export type StatusTone = 'saved' | 'applied' | 'assessment' | 'interview' | 'offer' | 'rejected' | 'withdrawn'

const toneClasses: Record<StatusTone, string> = {
  saved: 'border-[#d4cdc1] bg-[#f5f2eb] text-[#57534e]',
  applied: 'border-[#d6b88d] bg-[#fbf6ee] text-[#855818]',
  assessment: 'border-[#c7cbe6] bg-[#f4f5fb] text-[#434c8c]',
  interview: 'border-[#a7c7b5] bg-[#f0f7f3] text-[#2f5c43]',
  offer: 'border-[#98cbb0] bg-[#edf8f2] text-[#1f5c3d]',
  rejected: 'border-[#dfb3b3] bg-[#fbf2f2] text-[#8f3636]',
  withdrawn: 'border-[#d4d4d8] bg-[#f4f4f5] text-[#52525b]',
}

export function StatusBadge({ status }: { status: StatusTone }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize ${toneClasses[status]}`}>
      {status === 'interview' && <span className="status-pulse-dot h-1.5 w-1.5 rounded-full bg-[#4a725b]" aria-hidden="true" />}
      {status}
    </span>
  )
}

export function MetricTile({
  label,
  value,
  detail,
  icon,
  sparkline,
  trendLabel,
}: {
  label: string
  value: string
  detail: string
  icon?: ReactNode
  sparkline?: number[]
  trendLabel?: string
}) {
  const values = sparkline && sparkline.length > 1 ? sparkline : [0, 1]
  const max = Math.max(1, ...values)
  const min = Math.min(0, ...values)
  const range = max - min || 1
  const width = 132
  const height = 42
  const coordinates = values.map((point, index) => ({
    x: (index / (values.length - 1)) * width,
    y: height - ((point - min) / range) * height,
  }))
  const line = coordinates.map((point) => `${point.x},${point.y}`).join(' ')
  const area = `0,${height} ${line} ${width},${height}`

  return (
    <GlassCard className="relative overflow-hidden p-5 transition-transform hover:-translate-y-0.5 md:p-6">
      <span className="absolute right-5 top-0 h-px w-16 bg-gradient-to-l from-[#d6b88d] to-transparent" aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">{label}</p>
        {icon && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#d4cdc1] bg-[#f5f2eb] text-[#9a6b26]">{icon}</span>}
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="font-mono-code tabular text-3xl font-semibold tracking-tight text-[var(--text-primary)]">{value}</p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">{detail}</p>
        </div>
        {sparkline && (
          <div className="w-[132px] shrink-0">
            <svg viewBox={`0 0 ${width} ${height}`} className="h-[42px] w-full" role="img" aria-label={trendLabel ?? `${label} trend`}>
              <defs>
                <linearGradient id={`metric-spark-${label.replace(/\W/g, '-')}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#9a6b26" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#9a6b26" stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon points={area} fill={`url(#metric-spark-${label.replace(/\W/g, '-')})`} />
              <polyline points={line} fill="none" stroke="#9a6b26" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {trendLabel && <p className="mt-1 text-right text-[10px] font-medium text-[var(--text-secondary)]">{trendLabel}</p>}
          </div>
        )}
      </div>
    </GlassCard>
  )
}

export function SegmentedMeter({
  segments = 5,
  filled,
  tone = 'amber',
}: {
  segments?: number
  filled: number
  tone?: 'amber' | 'teal' | 'emerald'
}) {
  const activeColor = tone === 'teal'
    ? 'bg-[#4a725b]'
    : tone === 'emerald'
      ? 'bg-[#39734f]'
      : 'bg-[#9a6b26]'

  return (
    <div
      className="flex h-2.5 w-full items-center gap-1 rounded-full border border-[var(--hairline)] bg-[#ece8df] p-0.5"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={segments}
      aria-valuenow={Math.max(0, Math.min(filled, segments))}
    >
      {Array.from({ length: segments }, (_, index) => (
        <span
          key={index}
          className={`h-1.5 flex-1 rounded-full quiet-transition ${
            index < filled ? activeColor : 'bg-[#e4dfd5]'
          }`}
          aria-hidden="true"
        />
      ))}
    </div>
  )
}

export function RingGauge({
  percentage,
  size = 72,
  tone = 'amber',
}: {
  percentage: number
  size?: number
  tone?: 'amber' | 'teal' | 'emerald'
}) {
  const normalized = Math.max(0, Math.min(100, percentage))
  const radius = 28
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (normalized / 100) * circumference
  const color = tone === 'teal' ? '#4a725b' : tone === 'emerald' ? '#39734f' : '#9a6b26'

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`${normalized}%`}>
        <circle cx="32" cy="32" r={radius} fill="none" stroke="#ece8df" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 32 32)"
          style={{ transition: 'stroke-dashoffset 500ms ease-out' }}
        />
      </svg>
      <span className="font-mono-code tabular absolute inset-0 grid place-items-center text-xs font-semibold text-[var(--text-primary)]">
        {normalized}%
      </span>
    </div>
  )
}

export function ActivityBarChart({
  bars,
}: {
  bars: Array<{ label: string; value: number; secondaryValue?: number }>
}) {
  const max = Math.max(1, ...bars.map((bar) => bar.secondaryValue != null
    ? Math.max(bar.value, bar.secondaryValue)
    : bar.value))

  return (
    <div className="relative h-44">
      <div className="absolute inset-x-0 top-0 flex h-full flex-col justify-between" aria-hidden="true">
        {[0, 1, 2, 3].map((line) => (
          <span key={line} className="block border-t border-[var(--hairline)]" />
        ))}
      </div>
      <div className="absolute inset-0 flex items-end justify-between gap-2 px-1">
        {bars.map((bar) => {
          const primaryHeight = `${Math.max(6, (bar.value / max) * 100)}%`
          const secondaryHeight = bar.secondaryValue == null
            ? null
            : `${Math.max(4, (bar.secondaryValue / max) * 100)}%`
          return (
            <div key={bar.label} className="group relative flex h-full flex-1 items-end justify-center gap-1">
              <span
                className="quiet-transition block w-full max-w-5 rounded-t-md bg-[#9a6b26] opacity-90 group-hover:bg-[#855818]"
                style={{ height: primaryHeight }}
                aria-label={`${bar.label}: ${bar.value}`}
              />
              {secondaryHeight && (
                <span
                  className="quiet-transition block w-full max-w-5 rounded-t-md bg-[#4a725b] opacity-70"
                  style={{ height: secondaryHeight }}
                  aria-label={`${bar.label} secondary: ${bar.secondaryValue}`}
                />
              )}
              <span className="font-mono-code pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-[var(--hairline)] bg-white px-2 py-1 text-[9px] shadow-sm group-hover:block">
                {bar.value}{bar.secondaryValue != null ? ` / ${bar.secondaryValue}` : ''}
              </span>
              <span className="absolute -bottom-6 text-[9px] text-[var(--text-muted)]">{bar.label}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function TrendSparkline({
  points,
  tone = 'amber',
}: {
  points: number[]
  tone?: 'amber' | 'teal'
}) {
  const values = points.length > 1 ? points : [0, 0]
  const max = Math.max(1, ...values)
  const min = Math.min(0, ...values)
  const range = max - min || 1
  const width = 180
  const height = 48
  const coordinates = values.map((value, index) => ({
    x: (index / (values.length - 1)) * width,
    y: height - ((value - min) / range) * height,
  }))
  const line = coordinates.map((point) => `${point.x},${point.y}`).join(' ')
  const area = `0,${height} ${line} ${width},${height}`
  const color = tone === 'teal' ? '#4a725b' : '#9a6b26'
  const gradientId = tone === 'teal' ? 'sparkline-teal' : 'sparkline-amber'

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-12 w-full" role="img" aria-label="Trend line">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gradientId})`} />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
