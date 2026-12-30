import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, ArrowUpRight, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { ThemeSwitch } from '@/components/theme-switch'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { blockColorFor, problemStatColor } from './colors'
import { useCreateOkruh, useOkruhy } from './hooks'

export function Dashboard() {
  const { data, isLoading } = useOkruhy()
  const createOkruh = useCreateOkruh()
  const [open, setOpen] = useState(false)
  const [nazev, setNazev] = useState('')

  const celkem = data?.reduce((sum, o) => sum + o.pocet, 0) ?? 0
  const umim = data?.reduce((sum, o) => sum + o.umim, 0) ?? 0
  const problem = data?.reduce((sum, o) => sum + o.problem, 0) ?? 0
  const dniDoMaturity = daysUntilMaturita()

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!nazev.trim()) return
    createOkruh.mutate(nazev.trim(), {
      onSuccess: () => {
        setNazev('')
        setOpen(false)
      },
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Něco se nepovedlo'),
    })
  }

  return (
    <>
      <Header>
        <div className='ms-auto flex items-center gap-2'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-24'>
        <section className='flex flex-wrap items-end justify-between gap-6'>
          <div className='space-y-4'>
            <h1 className='text-[44px] leading-[0.98] font-semibold tracking-[-0.05em] sm:text-[64px]'>
              Maturitní okruhy
            </h1>
            <p className='max-w-xl text-lg leading-snug tracking-[-0.01em] text-muted-foreground'>
              Vyber si okruh a pokračuj tam, kde jsi skončil.
            </p>
          </div>
          <Button onClick={() => setOpen(true)} size='lg'>
            <Plus /> Přidat okruh
          </Button>
        </section>

        <div className='mt-8'>
          <div className='flex items-center gap-4 sm:gap-10'>
            <div className='flex min-w-0 flex-1 flex-wrap gap-x-3.5 gap-y-2 sm:flex-none sm:gap-x-8'>
              <div className='flex items-baseline gap-1.5 sm:gap-2'>
                <span className='text-[22px] font-medium tracking-[-0.03em] sm:text-2xl'>
                  {celkem}
                </span>
                <span className='text-[13px] text-muted-foreground sm:text-sm'>
                  otázek celkem
                </span>
              </div>
              <div className='flex items-baseline gap-1.5 sm:gap-2'>
                <span className='text-[22px] font-medium tracking-[-0.03em] text-success sm:text-2xl'>
                  {umim}
                </span>
                <span className='text-[13px] text-muted-foreground sm:text-sm'>umím</span>
              </div>
              <div className='flex items-baseline gap-1.5 sm:gap-2'>
                <span
                  className={cn(
                    'text-[22px] font-medium tracking-[-0.03em] sm:text-2xl',
                    problemStatColor(problem)
                  )}
                >
                  {problem}
                </span>
                <span className='text-[13px] text-muted-foreground sm:text-sm'>problémových</span>
              </div>
            </div>

            <ProgressRing percent={celkem ? Math.round((umim / celkem) * 100) : 0} />

            <MaturitaCountdown days={dniDoMaturity} className='ms-auto hidden sm:block' />
          </div>
          <MaturitaCountdown days={dniDoMaturity} className='mt-4 sm:hidden' />
        </div>

        {isLoading ? (
          <div className='mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className='aspect-[4/3] rounded-[20px]' />
            ))}
          </div>
        ) : data?.length === 0 ? (
          <div className='mt-10 flex flex-col items-start gap-4 rounded-[20px] bg-card p-8'>
            <p className='text-xl font-medium tracking-[-0.02em]'>
              Zatím nemáš žádné okruhy. Začni prvním, třeba ICT1.
            </p>
            <Button onClick={() => setOpen(true)}>
              <Plus /> Přidat okruh
            </Button>
          </div>
        ) : (
          <div className='mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
            {data?.map((okruh) => {
              const procento = okruh.pocet ? Math.round((okruh.umim / okruh.pocet) * 100) : 0
              return (
                <Link
                  key={okruh.id}
                  to='/okruh/$okruhId'
                  params={{ okruhId: String(okruh.id) }}
                  className='group block rounded-[20px] bg-card p-3 transition-colors duration-200 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
                >
                  <div
                    className={cn(
                      'relative flex aspect-[16/10] w-full flex-col justify-between rounded-[15px] p-4 text-black sm:p-5',
                      blockColorFor(okruh.poradi)
                    )}
                  >
                    <div className='flex items-start justify-between'>
                      <span className='text-[11px] font-medium tracking-[0.08em] text-black/60 uppercase'>
                        Okruh {String(okruh.poradi).padStart(2, '0')}
                      </span>
                      <span className='flex size-8 items-center justify-center rounded-full bg-black/10 text-black opacity-100 backdrop-blur-sm transition-transform group-hover:scale-110 sm:opacity-0 sm:group-hover:opacity-100'>
                        <ArrowUpRight className='size-4' />
                      </span>
                    </div>
                    <div className='space-y-3'>
                      <div className='flex items-end justify-between gap-3'>
                        <div>
                          <p className='text-[44px] leading-[0.9] font-semibold tracking-[-0.05em] sm:text-[54px]'>
                            {procento} %
                          </p>
                          <p className='mt-1 text-sm text-black/65'>
                            {okruh.pocet === 0 ? 'zatím bez otázek' : 'umím'}
                          </p>
                        </div>
                      </div>
                      <div className='h-1.5 w-full overflow-hidden rounded-full bg-black/15'>
                        <div
                          className='h-full rounded-full bg-black'
                          style={{ width: `${procento}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className='px-1 pt-4 pb-1'>
                    <h2 className='truncate text-[19px] leading-tight font-semibold tracking-[-0.025em]'>
                      {okruh.nazev}
                    </h2>
                    <div className='mt-1.5 flex items-center justify-between gap-2 text-sm text-muted-foreground'>
                      <span className='truncate'>
                        {okruh.pocet === 0 ? 'Přidej první otázku' : `Umím ${okruh.umim} z ${okruh.pocet}`}
                      </span>
                      {okruh.problem > 0 && (
                        <span
                          className={cn(
                            'flex shrink-0 items-center gap-1 font-medium',
                            problemStatColor(okruh.problem)
                          )}
                        >
                          <AlertTriangle className='size-3.5' />
                          {okruh.problem}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </Main>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={handleCreate}>
            <DialogHeader>
              <DialogTitle>Nový okruh</DialogTitle>
              <DialogDescription>Např. ICT1, Četba ČJ, AJ – témata.</DialogDescription>
            </DialogHeader>
            <Input
              className='my-5'
              autoFocus
              value={nazev}
              onChange={(e) => setNazev(e.target.value)}
              placeholder='Název okruhu'
            />
            <DialogFooter>
              <Button type='submit' disabled={!nazev.trim() || createOkruh.isPending}>
                Přidat okruh
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}


function ProgressRing({ percent }: { percent: number }) {
  const radius = 32
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - Math.min(100, Math.max(0, percent)) / 100)

  return (
    <div
      className='flex shrink-0 items-center gap-2.5 sm:gap-3'
      role='img'
      aria-label={`Umíš ${percent} % otázek`}
    >
      <div className='relative size-[76px] shrink-0'>
        <svg viewBox='0 0 80 80' className='size-full -rotate-90'>
          <circle
            cx='40'
            cy='40'
            r={radius}
            fill='none'
            strokeWidth='6'
            className='text-border'
            stroke='currentColor'
          />
          <circle
            cx='40'
            cy='40'
            r={radius}
            fill='none'
            strokeWidth='6'
            strokeLinecap='round'
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className='text-primary transition-[stroke-dashoffset] duration-700 ease-out'
            stroke='currentColor'
          />
        </svg>
        <span className='absolute inset-0 flex items-center justify-center text-[17px] font-semibold tracking-[-0.03em]'>
          {percent} %
        </span>
      </div>
      <span className='text-[13px] text-muted-foreground sm:text-sm'>umíš</span>
    </div>
  )
}


// Nejčasnější termín jarní maturity 2027
const MATURITA_DATE = new Date(2027, 4, 16)

function daysUntilMaturita(): number {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.ceil((MATURITA_DATE.getTime() - today.getTime()) / 86_400_000)
}

function MaturitaCountdown({ days, className }: { days: number; className?: string }) {
  const suffix = days === 1 ? 'den' : days >= 2 && days <= 4 ? 'dny' : 'dní'

  return (
    <p className={cn('text-sm text-muted-foreground', className)}>
      {days > 0 ? (
        <>
          Maturita přibližně za{' '}
          <span className='text-[17px] font-semibold tracking-[-0.02em] text-accent-blue tabular-nums'>
            {days}
          </span>{' '}
          {suffix}
        </>
      ) : days === 0 ? (
        <>
          Maturita je <span className='font-semibold text-accent-blue'>dnes</span>
        </>
      ) : (
        <>
          Maturita byla před{' '}
          <span className='text-[17px] font-semibold tracking-[-0.02em] text-accent-blue tabular-nums'>
            {Math.abs(days)}
          </span>{' '}
          {Math.abs(days) === 1 ? 'dnem' : 'dny'}
        </>
      )}
    </p>
  )
}
