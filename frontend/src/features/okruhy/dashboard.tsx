import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, Plus } from 'lucide-react'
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
import { useCreateOkruh, useOkruhy } from './hooks'

const BLOCK_COLORS = [
  'bg-block-lime',
  'bg-block-lilac',
  'bg-block-mint',
  'bg-block-cream',
  'bg-block-pink',
  'bg-block-coral',
]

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
        <div className='ms-auto flex items-center gap-4'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-16'>
        <section className='border-b border-border pb-8'>
          <p className='font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground'>
            Přehled
          </p>
          <div className='mt-3 flex flex-wrap items-end justify-between gap-6'>
            <div className='max-w-3xl space-y-3'>
              <h1 className='text-[40px] leading-[1.02] font-[340] tracking-[-0.045em] sm:text-[56px]'>
                Maturitní okruhy
              </h1>
              <p className='max-w-xl text-lg leading-snug font-[340] text-muted-foreground'>
                Vyber si okruh, projdi otázky a klidně se k nim vracíš, dokud je nebudeš umět.
              </p>
            </div>
            <Button onClick={() => setOpen(true)} size='lg'>
              <Plus /> Přidat okruh
            </Button>
          </div>

          <div className='mt-10 grid max-w-2xl grid-cols-3 gap-6'>
            <div>
              <p className='font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground'>
                Otázek celkem
              </p>
              <p className='mt-1 text-3xl font-[340] tracking-[-0.03em]'>{celkem}</p>
            </div>
            <div>
              <p className='font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground'>
                Umím
              </p>
              <p className='mt-1 text-3xl font-[340] tracking-[-0.03em] text-success'>{umim}</p>
            </div>
            <div>
              <p className='font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground'>
                Problémové
              </p>
              <p className='mt-1 text-3xl font-[340] tracking-[-0.03em]'>{problem}</p>
            </div>
          </div>
        </section>

        {isLoading ? (
          <div className='mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className='h-52 rounded-3xl' />
            ))}
          </div>
        ) : data?.length === 0 ? (
          <div className='mt-8 flex flex-col items-start gap-4 rounded-3xl border border-dashed border-border p-10'>
            <p className='text-xl font-[340] tracking-[-0.02em]'>
              Zatím nemáš žádné okruhy. Začni prvním, třeba ICT1.
            </p>
            <Button onClick={() => setOpen(true)}>
              <Plus /> Přidat okruh
            </Button>
          </div>
        ) : (
          <div className='mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
            {data?.map((okruh, i) => {
              const procento = okruh.pocet ? Math.round((okruh.umim / okruh.pocet) * 100) : 0
              return (
                <Link
                  key={okruh.id}
                  to='/okruh/$okruhId'
                  params={{ okruhId: String(okruh.id) }}
                  className={cn(
                    'group flex min-h-52 flex-col justify-between rounded-3xl p-6 text-black transition-transform duration-200 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none sm:p-7',
                    BLOCK_COLORS[i % BLOCK_COLORS.length]
                  )}
                >
                  <div className='flex items-start justify-between gap-4'>
                    <h2 className='max-w-[85%] text-[24px] leading-[1.15] font-[540] tracking-[-0.025em]'>
                      {okruh.nazev}
                    </h2>
                    <span className='shrink-0 rounded-full bg-black/10 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.08em]'>
                      {okruh.poradi.toString().padStart(2, '0')}
                    </span>
                  </div>

                  <div className='space-y-3'>
                    {okruh.pocet === 0 ? (
                      <p className='text-[15px] font-[340] text-black/65'>
                        Zatím bez otázek. Přidej první.
                      </p>
                    ) : (
                      <>
                        <div className='flex items-end justify-between gap-3'>
                          <span className='text-[15px] font-[480]'>
                            Umím {okruh.umim} z {okruh.pocet}
                          </span>
                          {okruh.problem > 0 && (
                            <span className='flex items-center gap-1 text-sm font-[480]'>
                              <AlertTriangle className='size-4' />
                              {okruh.problem}
                            </span>
                          )}
                        </div>
                        <div className='h-1.5 w-full overflow-hidden rounded-full bg-black/15'>
                          <div
                            className='h-full rounded-full bg-black transition-all'
                            style={{ width: `${procento}%` }}
                          />
                        </div>
                      </>
                    )}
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
