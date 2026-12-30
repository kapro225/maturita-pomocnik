import { cn } from '@/lib/utils'
import { useAiLimit } from '@/features/okruhy/hooks'

const RADIUS = 19
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function resetText(iso: string) {
  const diff = new Date(iso).getTime() - Date.now()
  if (diff <= 0) return 'brzy'
  const totalMinutes = Math.ceil(diff / 60000)
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  if (h > 0) return m > 0 ? `za ${h} h ${m} min` : `za ${h} h`
  return `za ${Math.max(1, m)} min`
}

export function AiLimitWidget() {
  const { data } = useAiLimit()
  if (!data?.ai) return null

  const { limit, zbyva } = data
  const fraction = limit > 0 ? Math.min(1, Math.max(0, zbyva / limit)) : 0
  const offset = CIRCUMFERENCE * (1 - fraction)
  const tone =
    zbyva <= 0
      ? 'text-[#ff5577]'
      : zbyva <= 3
        ? 'text-yellow-600 dark:text-yellow-400'
        : 'text-primary'
  const obnova = resetText(data.reset_utc)
  const title = `Kvízy dnes: zbývá ${zbyva} z ${limit} generování, obnoví se ${obnova}`

  return (
    <div
      className='shrink-0 px-3 pb-2 group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0'
      title={title}
    >
      <div className='flex items-center gap-3 rounded-[12px] bg-sidebar-accent/60 p-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0'>
        <div className='relative size-11 shrink-0'>
          <svg viewBox='0 0 48 48' className='size-full -rotate-90'>
            <circle
              cx='24'
              cy='24'
              r={RADIUS}
              fill='none'
              strokeWidth='5'
              stroke='currentColor'
              className='text-border'
            />
            <circle
              cx='24'
              cy='24'
              r={RADIUS}
              fill='none'
              strokeWidth='5'
              strokeLinecap='round'
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={offset}
              stroke='currentColor'
              className={cn('transition-[stroke-dashoffset] duration-500', tone)}
            />
          </svg>
          <span
            className={cn(
              'absolute inset-0 flex items-center justify-center text-[13px] font-semibold tabular-nums',
              zbyva <= 3 ? tone : 'text-sidebar-foreground'
            )}
          >
            {zbyva}
          </span>
        </div>
        <div className='min-w-0 group-data-[collapsible=icon]:hidden'>
          <p className='text-xs font-medium text-sidebar-foreground'>Kvízy dnes</p>
          <p className='text-xs text-muted-foreground'>
            zbývá {zbyva} z {limit}
          </p>
          <p className='text-[11px] text-muted-foreground/80'>obnoví se {obnova}</p>
        </div>
      </div>
    </div>
  )
}
