import { useEffect, useMemo, useRef } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useAktivita } from './hooks'

const WEEKS = 26
const MONTHS = [
  'led',
  'úno',
  'bře',
  'dub',
  'kvě',
  'čvn',
  'čvc',
  'srp',
  'zář',
  'říj',
  'lis',
  'pro',
]

type DayCell = {
  key: string
  date: Date
  count: number
  future: boolean
}

function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function buildWeeks(counts: Map<string, number>) {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dayOfWeek = (today.getDay() + 6) % 7 // pondělí = 0
  const start = new Date(today)
  start.setDate(today.getDate() - dayOfWeek - (WEEKS - 1) * 7)

  const weeks: DayCell[][] = []
  const monthLabels: (string | null)[] = []
  let prevMonth = -1

  for (let w = 0; w < WEEKS; w++) {
    const week: DayCell[] = []
    for (let d = 0; d < 7; d++) {
      const date = new Date(start)
      date.setDate(start.getDate() + w * 7 + d)
      const key = dateKey(date)
      week.push({
        key,
        date,
        count: counts.get(key) ?? 0,
        future: date.getTime() > today.getTime(),
      })
    }
    weeks.push(week)
    const first = week[0].date
    if (first.getMonth() !== prevMonth) {
      monthLabels.push(MONTHS[first.getMonth()])
      prevMonth = first.getMonth()
    } else {
      monthLabels.push(null)
    }
  }
  return { weeks, monthLabels }
}

function cellClass(count: number, future: boolean) {
  if (future) return 'bg-transparent'
  if (count <= 0) return 'bg-accent'
  if (count <= 2) return 'bg-success/30'
  if (count <= 4) return 'bg-success/50'
  if (count <= 7) return 'bg-success/75'
  return 'bg-success'
}

function activityLabel(count: number) {
  if (count === 1) return 'aktivita'
  if (count >= 2 && count <= 4) return 'aktivity'
  return 'aktivit'
}

export function ActivityCalendar() {
  const { data, isLoading } = useAktivita()
  const scrollRef = useRef<HTMLDivElement>(null)

  const counts = useMemo(
    () => new Map((data ?? []).map((d) => [d.den, d.pocet])),
    [data]
  )
  const { weeks, monthLabels } = useMemo(() => buildWeeks(counts), [counts])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [data])

  if (isLoading) {
    return <Skeleton className='h-[190px] rounded-[20px]' />
  }

  const activeInWeeks = weeks
    .flat()
    .filter((c) => !c.future && c.count > 0).length

  return (
    <section className='rounded-[20px] bg-card p-5 sm:p-6'>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div className='space-y-1'>
          <h2 className='text-lg font-semibold tracking-[-0.02em]'>Kalendář aktivity</h2>
          <p className='text-sm text-muted-foreground'>
            {activeInWeeks > 0
              ? `Za posledních ${WEEKS} týdnů: ${activeInWeeks} ${activeInWeeks === 1 ? 'den' : activeInWeeks >= 2 && activeInWeeks <= 4 ? 'dny' : 'dní'} s aktivitou.`
              : 'Dny, kdy ses učil. Zeleně se vybarví, když v aplikaci označíš otázku, nahraješ PDF nebo dokončíš kvíz.'}
          </p>
        </div>
        <div className='flex items-center gap-1.5 text-xs text-muted-foreground'>
          <span className='me-1'>Méně</span>
          {['bg-accent', 'bg-success/30', 'bg-success/50', 'bg-success/75', 'bg-success'].map(
            (cls) => (
              <span key={cls} className={cn('size-[11px] rounded-[3px]', cls)} />
            )
          )}
          <span className='ms-1'>Více</span>
        </div>
      </div>

      <div ref={scrollRef} className='mt-5 overflow-x-auto pb-1'>
        <div className='w-max'>
          <div className='mb-1.5 flex gap-[3px]'>
            {monthLabels.map((label, i) => (
              <div
                key={i}
                className='h-4 w-[14px] shrink-0 text-[11px] leading-none text-muted-foreground'
              >
                {label && <span className='whitespace-nowrap'>{label}</span>}
              </div>
            ))}
          </div>
          <div className='flex gap-[3px]'>
            {weeks.map((week, wi) => (
              <div key={wi} className='flex flex-col gap-[3px]'>
                {week.map((cell) => {
                  const label =
                    cell.count === 0
                      ? 'žádná aktivita'
                      : `${cell.count} ${activityLabel(cell.count)}`
                  const dateLabel = cell.date.toLocaleDateString('cs-CZ', {
                    day: 'numeric',
                    month: 'long',
                  })
                  return (
                    <div
                      key={cell.key}
                      title={cell.future ? undefined : `${dateLabel}: ${label}`}
                      aria-label={cell.future ? undefined : `${dateLabel}: ${label}`}
                      className={cn(
                        'size-[14px] rounded-[3px]',
                        cellClass(cell.count, cell.future)
                      )}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}


export function ActivityDaysCounter() {
  const { data, isLoading } = useAktivita()

  if (isLoading) {
    return <Skeleton className='h-[190px] rounded-[20px]' />
  }

  const activeDays = (data ?? []).filter((d) => d.pocet > 0).length
  const label =
    activeDays === 1 ? 'den' : activeDays >= 2 && activeDays <= 4 ? 'dny' : 'dní'

  return (
    <aside className='flex h-full flex-col justify-between rounded-[20px] bg-card p-6'>
      <div>
        <p className='text-sm text-muted-foreground'>Učil ses</p>
        <p className='mt-4 flex items-baseline gap-2'>
          <span className='text-[64px] leading-[0.9] font-semibold tracking-[-0.055em] text-success tabular-nums'>
            {activeDays}
          </span>
          <span className='text-xl font-medium tracking-[-0.02em]'>{label}</span>
        </p>
      </div>
      <p className='mt-6 text-sm text-muted-foreground'>
        Každý zelený den v kalendáři je den, kdy ses učil.
      </p>
    </aside>
  )
}
