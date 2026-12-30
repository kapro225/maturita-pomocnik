import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, Play, Plus } from 'lucide-react'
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
import { blockColorFor } from './colors'
import { useCreateOkruh, useOkruhy } from './hooks'

export function Dashboard() {
  const { data, isLoading } = useOkruhy()
  const createOkruh = useCreateOkruh()
  const [open, setOpen] = useState(false)
  const [nazev, setNazev] = useState('')

  const celkem = data?.reduce((sum, o) => sum + o.pocet, 0) ?? 0
  const umim = data?.reduce((sum, o) => sum + o.umim, 0) ?? 0
  const problem = data?.reduce((sum, o) => sum + o.problem, 0) ?? 0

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

      <Main className='pb-20'>
        <section className='flex flex-wrap items-end justify-between gap-4'>
          <div className='space-y-1.5'>
            <h1 className='text-[28px] leading-tight font-bold tracking-[-0.03em] sm:text-[32px]'>
              Maturitní okruhy
            </h1>
            <p className='text-sm text-muted-foreground'>
              Vyber si okruh a pokračuj tam, kde jsi skončil.
            </p>
          </div>
          <Button onClick={() => setOpen(true)}>
            <Plus /> Přidat okruh
          </Button>
        </section>

        <div className='mt-5 flex flex-wrap gap-2'>
          <span className='inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground'>
            {celkem} otázek celkem
          </span>
          <span className='inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground'>
            <span className='size-2 rounded-full bg-success' />
            {umim} umím
          </span>
          <span className='inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground'>
            <span className='size-2 rounded-full bg-accent-magenta' />
            {problem} problémových
          </span>
        </div>

        {isLoading ? (
          <div className='mt-7 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5'>
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className='aspect-[4/5] rounded-xl' />
            ))}
          </div>
        ) : data?.length === 0 ? (
          <div className='mt-7 flex flex-col items-start gap-4 rounded-xl bg-card p-8 shadow-[var(--shadow-card)]'>
            <p className='text-lg font-bold tracking-[-0.01em]'>
              Zatím nemáš žádné okruhy. Začni prvním, třeba ICT1.
            </p>
            <Button onClick={() => setOpen(true)}>
              <Plus /> Přidat okruh
            </Button>
          </div>
        ) : (
          <div className='mt-7 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5'>
            {data?.map((okruh) => {
              const procento = okruh.pocet ? Math.round((okruh.umim / okruh.pocet) * 100) : 0
              return (
                <Link
                  key={okruh.id}
                  to='/okruh/$okruhId'
                  params={{ okruhId: String(okruh.id) }}
                  className='group block rounded-xl bg-card p-3 shadow-[var(--shadow-card)] transition-all duration-200 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
                >
                  <div
                    className={cn(
                      'relative flex aspect-square w-full flex-col justify-between rounded-lg p-3.5 text-black sm:p-4',
                      blockColorFor(okruh.poradi)
                    )}
                  >
                    <div className='flex items-start justify-between'>
                      <span className='text-[10px] font-bold uppercase tracking-[0.14em] text-black/60'>
                        Okruh {String(okruh.poradi).padStart(2, '0')}
                      </span>
                      <span className='flex size-8 items-center justify-center rounded-full bg-black text-white opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100'>
                        <Play className='size-3.5 fill-current' />
                      </span>
                    </div>
                    <div className='space-y-2.5'>
                      <div>
                        <p className='text-[38px] leading-none font-extrabold tracking-[-0.045em] sm:text-[44px]'>
                          {procento} %
                        </p>
                        <p className='mt-1 text-xs font-semibold text-black/65'>
                          {okruh.pocet === 0 ? 'zatím bez otázek' : 'umím'}
                        </p>
                      </div>
                      <div className='h-1.5 w-full overflow-hidden rounded-full bg-black/15'>
                        <div
                          className='h-full rounded-full bg-black'
                          style={{ width: `${procento}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className='mt-3 px-0.5'>
                    <h2 className='truncate text-[15px] leading-tight font-bold tracking-[-0.01em]'>
                      {okruh.nazev}
                    </h2>
                    <div className='mt-1 flex items-center justify-between gap-2 text-[13px] text-muted-foreground'>
                      <span className='truncate'>
                        {okruh.pocet === 0 ? 'Přidej první otázku' : `Umím ${okruh.umim} z ${okruh.pocet}`}
                      </span>
                      {okruh.problem > 0 && (
                        <span className='flex shrink-0 items-center gap-1 font-semibold text-accent-magenta'>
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
