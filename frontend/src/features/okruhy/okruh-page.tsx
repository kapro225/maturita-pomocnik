import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { AlertTriangle, ArrowLeft, FileText, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { ThemeSwitch } from '@/components/theme-switch'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { blockColorFor } from './colors'
import {
  useCreateOtazka,
  useDeleteOkruh,
  useDeleteOtazka,
  useOkruhy,
  useOtazky,
  usePatchOtazka,
} from './hooks'

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Něco se nepovedlo'
}

export function OkruhPage({ okruhId }: { okruhId: number }) {
  const navigate = useNavigate()
  const { data: okruhy } = useOkruhy()
  const { data: otazky, isLoading } = useOtazky(okruhId)
  const createOtazka = useCreateOtazka(okruhId)
  const patchOtazka = usePatchOtazka(okruhId)
  const deleteOkruh = useDeleteOkruh()
  const deleteOtazka = useDeleteOtazka(okruhId)
  const [nazev, setNazev] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [otazkaKSmazani, setOtazkaKSmazani] = useState<{ id: number; nazev: string } | null>(null)

  const okruh = okruhy?.find((o) => o.id === okruhId)
  const procento = okruh?.pocet ? Math.round((okruh.umim / okruh.pocet) * 100) : 0

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!nazev.trim()) return
    createOtazka.mutate(nazev.trim(), {
      onSuccess: () => setNazev(''),
      onError: (err) => toast.error(errorMessage(err)),
    })
  }

  function handleDeleteOtazka() {
    if (!otazkaKSmazani) return
    deleteOtazka.mutate(otazkaKSmazani.id, {
      onSuccess: () => toast.success('Otázka smazána'),
      onError: (err) => toast.error(errorMessage(err)),
    })
    setOtazkaKSmazani(null)
  }

  function handleDelete() {
    deleteOkruh.mutate(okruhId, {
      onSuccess: () => navigate({ to: '/', replace: true }),
      onError: (err) => toast.error(errorMessage(err)),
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
        <Link
          to='/'
          className='inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground'
        >
          <ArrowLeft className='size-4' /> Všechny okruhy
        </Link>

        <section className='mt-5 flex flex-col gap-5 sm:flex-row sm:items-end'>
          {okruh && (
            <div
              className={cn(
                'flex size-32 shrink-0 flex-col justify-between rounded-lg p-4 text-black sm:size-40',
                blockColorFor(okruh.poradi)
              )}
            >
              <span className='text-[10px] font-bold uppercase tracking-[0.14em] text-black/60'>
                Okruh {String(okruh.poradi).padStart(2, '0')}
              </span>
              <div>
                <p className='text-4xl leading-none font-extrabold tracking-[-0.045em]'>
                  {procento} %
                </p>
                <p className='mt-1 text-xs font-semibold text-black/65'>umím</p>
              </div>
            </div>
          )}

          <div className='min-w-0 flex-1 space-y-2.5'>
            <p className='text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground'>
              Maturitní okruh
            </p>
            <h1 className='text-[30px] leading-[1.08] font-bold tracking-[-0.035em] sm:text-[42px]'>
              {okruh?.nazev ?? 'Okruh'}
            </h1>
            {okruh && (
              <p className='text-sm text-muted-foreground'>
                {okruh.pocet} otázek
                {okruh.pocet > 0 && ` · umím ${okruh.umim} z ${okruh.pocet}`}
                {okruh.problem > 0 && ` · ${okruh.problem} problémových`}
              </p>
            )}
            <div className='flex flex-wrap gap-2 pt-1'>
              <Button variant='ghost' size='sm' onClick={() => setConfirmDelete(true)}>
                <Trash2 /> Smazat okruh
              </Button>
            </div>
          </div>
        </section>

        {isLoading ? (
          <div className='mt-7 space-y-2'>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className='h-12 rounded-lg' />
            ))}
          </div>
        ) : otazky?.length === 0 ? (
          <div className='mt-7 rounded-xl bg-card p-8 text-center shadow-[var(--shadow-card)]'>
            <p className='text-base font-bold'>Zatím tu nejsou žádné otázky.</p>
            <p className='mt-1 text-sm text-muted-foreground'>Přidej první níže.</p>
          </div>
        ) : (
          <div className='mt-7 rounded-xl bg-card p-2 shadow-[var(--shadow-card)] sm:p-3'>
            <ul className='space-y-0.5'>
              {otazky?.map((otazka, index) => (
                <li
                  key={otazka.id}
                  className='group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-accent'
                >
                  <span className='hidden w-5 shrink-0 text-right text-sm tabular-nums text-muted-foreground sm:block'>
                    {index + 1}
                  </span>
                  <Checkbox
                    checked={otazka.umim}
                    aria-label='Umím'
                    onCheckedChange={(checked) =>
                      patchOtazka.mutate({ id: otazka.id, umim: checked === true })
                    }
                  />
                  <Link
                    to='/otazka/$otazkaId'
                    params={{ otazkaId: String(otazka.id) }}
                    className='min-w-0 flex-1 truncate text-[15px] leading-snug font-semibold tracking-[-0.005em] hover:underline hover:underline-offset-4'
                  >
                    {otazka.nazev}
                  </Link>
                  {otazka.ma_pdf ? (
                    <FileText
                      className='size-4 shrink-0 text-muted-foreground'
                      aria-label='Má PDF'
                    />
                  ) : (
                    <Badge
                      variant='outline'
                      className='hidden shrink-0 text-muted-foreground sm:inline-flex'
                    >
                      bez PDF
                    </Badge>
                  )}
                  <Button
                    size='icon'
                    variant='ghost'
                    className='size-9 shrink-0 text-muted-foreground hover:text-destructive'
                    aria-label='Smazat otázku'
                    title='Smazat otázku'
                    onClick={() => setOtazkaKSmazani({ id: otazka.id, nazev: otazka.nazev })}
                  >
                    <Trash2 />
                  </Button>
                  <Button
                    size='icon'
                    variant='ghost'
                    className={cn(
                      'size-9 shrink-0',
                      otazka.problem
                        ? '!bg-accent-magenta !text-white hover:!bg-accent-magenta/90'
                        : 'text-muted-foreground'
                    )}
                    aria-label='Problémová otázka'
                    aria-pressed={otazka.problem}
                    title='Problémová otázka'
                    onClick={() =>
                      patchOtazka.mutate({ id: otazka.id, problem: !otazka.problem })
                    }
                  >
                    <AlertTriangle />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <form
          onSubmit={handleCreate}
          className='mt-6 rounded-xl bg-card p-5 shadow-[var(--shadow-card)] sm:p-6'
        >
          <div className='flex items-center gap-3'>
            <span className='flex size-10 shrink-0 items-center justify-center rounded-lg bg-block-lime text-black'>
              <Plus className='size-5' />
            </span>
            <div>
              <h2 className='text-lg leading-tight font-bold tracking-[-0.015em]'>Přidat otázku</h2>
              <p className='text-[13px] text-muted-foreground'>
                PDF k ní nahraješ až na stránce otázky.
              </p>
            </div>
          </div>
          <div className='mt-4 flex flex-col gap-2.5 sm:flex-row'>
            <Input
              value={nazev}
              onChange={(e) => setNazev(e.target.value)}
              placeholder='Např. Síťová vrstva modelu ISO/OSI'
            />
            <Button
              type='submit'
              disabled={!nazev.trim() || createOtazka.isPending}
              className='shrink-0'
            >
              <Plus /> Přidat
            </Button>
          </div>
        </form>
      </Main>

      <ConfirmDialog
        open={otazkaKSmazani !== null}
        onOpenChange={(open) => !open && setOtazkaKSmazani(null)}
        title='Smazat otázku?'
        desc={`Smaže se otázka „${otazkaKSmazani?.nazev ?? ''}“ včetně jejího PDF. Tuto akci nejde vrátit.`}
        confirmText='Smazat'
        destructive
        handleConfirm={handleDeleteOtazka}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title='Smazat okruh?'
        desc='Smažou se všechny otázky v okruhu a jejich PDF. Tuto akci nejde vrátit.'
        confirmText='Smazat'
        destructive
        handleConfirm={handleDelete}
      />
    </>
  )
}
