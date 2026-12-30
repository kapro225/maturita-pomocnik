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
      onSuccess: () => toast.success('Otázka přesunuta do koše'),
      onError: (err) => toast.error(errorMessage(err)),
    })
    setOtazkaKSmazani(null)
  }

  async function handleDelete() {
    try {
      await deleteOkruh.mutateAsync(okruhId)
      setConfirmDelete(false)
      toast.success('Okruh přesunut do koše')
      navigate({ to: '/', replace: true })
    } catch (err) {
      setConfirmDelete(false)
      toast.error(errorMessage(err))
    }
  }

  return (
    <>
      <Header>
        <div className='ms-auto flex items-center gap-2'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-24'>
        <Link
          to='/'
          className='inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground'
        >
          <ArrowLeft className='size-4' /> Všechny okruhy
        </Link>

        <section className='mt-6 flex flex-col gap-6 sm:flex-row sm:items-end'>
          {okruh && (
            <div
              className={cn(
                'flex size-32 shrink-0 flex-col justify-between rounded-[20px] p-4 text-black sm:size-44 sm:rounded-[30px] sm:p-5',
                blockColorFor(okruh.poradi)
              )}
            >
              <span className='text-[11px] font-medium tracking-[0.08em] text-black/60 uppercase'>
                Okruh {String(okruh.poradi).padStart(2, '0')}
              </span>
              <div>
                <p className='text-[42px] leading-[0.9] font-semibold tracking-[-0.05em] sm:text-5xl'>
                  {procento} %
                </p>
                <p className='mt-1.5 text-sm text-black/65'>umím</p>
              </div>
            </div>
          )}

          <div className='min-w-0 flex-1 space-y-3'>
            <h1 className='text-[36px] leading-[1.0] font-semibold tracking-[-0.045em] sm:text-[56px]'>
              {okruh?.nazev ?? 'Okruh'}
            </h1>
            {okruh && (
              <p className='text-[15px] text-muted-foreground'>
                {okruh.pocet} otázek
                {okruh.pocet > 0 && ` · umím ${okruh.umim} z ${okruh.pocet}`}
                {okruh.problem > 0 && ` · ${okruh.problem} problémových`}
              </p>
            )}
            <div className='flex flex-wrap gap-2 pt-1'>
              <Button variant='secondary' size='sm' onClick={() => setConfirmDelete(true)}>
                <Trash2 /> Smazat okruh
              </Button>
            </div>
          </div>
        </section>

        {isLoading ? (
          <div className='mt-9 space-y-2'>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className='h-12 rounded-[10px]' />
            ))}
          </div>
        ) : otazky?.length === 0 ? (
          <div className='mt-9 rounded-[20px] bg-card p-8 text-center'>
            <p className='text-lg font-medium tracking-[-0.02em]'>Zatím tu nejsou žádné otázky.</p>
            <p className='mt-1 text-sm text-muted-foreground'>Přidej první níže.</p>
          </div>
        ) : (
          <div className='mt-9 rounded-[20px] bg-card p-2 sm:p-3'>
            <ul className='space-y-0.5'>
              {otazky?.map((otazka, index) => (
                <li
                  key={otazka.id}
                  className='group flex items-center gap-3 rounded-[10px] px-3 py-3 transition-colors hover:bg-accent'
                >
                  <span className='hidden w-5 shrink-0 text-right text-[13px] tabular-nums text-muted-foreground sm:block'>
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
                    className='min-w-0 flex-1 truncate text-[15px] leading-snug font-medium tracking-[-0.01em] hover:underline hover:underline-offset-4'
                  >
                    {otazka.nazev}
                  </Link>
                  {otazka.ma_pdf ? (
                    <FileText
                      className='size-4 shrink-0 text-muted-foreground'
                      aria-label='Má PDF'
                    />
                  ) : (
                    <Badge variant='outline' className='hidden shrink-0 border-border text-muted-foreground sm:inline-flex'>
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
                        ? '!bg-[#ff5577] !text-white hover:!bg-[#ff5577]/90'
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

        <form onSubmit={handleCreate} className='mt-6 rounded-[20px] bg-card p-5 sm:p-6'>
          <div className='flex items-center gap-3'>
            <span className='flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-secondary text-foreground'>
              <Plus className='size-5' />
            </span>
            <div>
              <h2 className='text-lg leading-tight font-semibold tracking-[-0.02em]'>
                Přidat otázku
              </h2>
              <p className='text-sm text-muted-foreground'>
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
        title='Přesunout otázku do koše?'
        desc={`Otázka „${otazkaKSmazani?.nazev ?? ''}“ i s PDF se přesune do koše. Můžeš ji tam 24 hodin obnovit.`}
        confirmText='Přesunout do koše'
        destructive
        handleConfirm={handleDeleteOtazka}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title='Přesunout okruh do koše?'
        desc='Okruh i všechny jeho otázky a PDF se přesunou do koše. Můžeš je tam 24 hodin obnovit.'
        confirmText='Přesunout do koše'
        destructive
        isLoading={deleteOkruh.isPending}
        handleConfirm={handleDelete}
      />
    </>
  )
}
