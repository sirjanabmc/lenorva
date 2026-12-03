function formatCurrency(value) {
  return new Intl.NumberFormat("en-NP", {
    style: "currency",
    currency: "NPR",
    maximumFractionDigits: 0,
  }).format(value)
}

export default function TrendChart({ data, metric, color, title, days }) {
  const width = 720
  const height = 220
  const padding = { top: 16, right: 18, bottom: 30, left: 44 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom
  const values = data.map((item) => item[metric])
  const maxValue = Math.max(...values, 1)
  const points = data.map((item, index) => {
    const x = padding.left + (data.length < 2 ? chartWidth / 2 : (index / (data.length - 1)) * chartWidth)
    const y = padding.top + chartHeight - (item[metric] / maxValue) * chartHeight
    return { x, y, item }
  })
  const line = points.map((point) => `${point.x},${point.y}`).join(" ")
  const area = `${padding.left},${padding.top + chartHeight} ${line} ${padding.left + chartWidth},${padding.top + chartHeight}`
  const yTicks = [0, 0.5, 1].map((fraction) => ({
    y: padding.top + chartHeight - chartHeight * fraction,
    value: Math.round(maxValue * fraction),
  }))
  const labelIndexes = new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-gray-900 dark:text-gray-100">{title}</h2>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Last {days} days</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
          {metric === "revenueNpr" ? "NPR" : "Learners"}
        </span>
      </div>
      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title} over the last ${days} days`}
          className="h-auto w-full"
        >
          <defs>
            <linearGradient id={`fill-${metric}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={color} stopOpacity="0.01" />
            </linearGradient>
          </defs>
          {yTicks.map((tick) => (
            <g key={tick.y}>
              <line x1={padding.left} x2={width - padding.right} y1={tick.y} y2={tick.y} stroke="currentColor" className="text-gray-100 dark:text-gray-800" strokeDasharray="4 5" />
              <text x={padding.left - 8} y={tick.y + 4} textAnchor="end" fontSize="10" fill="currentColor" className="text-gray-400 dark:text-gray-500">
                {metric === "revenueNpr" ? formatCurrency(tick.value).replace("NPR", "").trim() : tick.value}
              </text>
            </g>
          ))}
          <polygon points={area} fill={`url(#fill-${metric})`} />
          <polyline points={line} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {points.map((point, index) => (
            <g key={point.item.date}>
              {data.length <= 30 && <circle cx={point.x} cy={point.y} r="3.5" fill="white" stroke={color} strokeWidth="2" />}
              {labelIndexes.has(index) && (
                <text x={point.x} y={height - 7} textAnchor={index === 0 ? "start" : index === data.length - 1 ? "end" : "middle"} fontSize="10" fill="currentColor" className="text-gray-400 dark:text-gray-500">
                  {new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${point.item.date}T00:00:00Z`))}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
    </section>
  )
}
