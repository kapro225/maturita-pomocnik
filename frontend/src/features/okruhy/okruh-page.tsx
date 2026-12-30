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
        <div className='ms-auto flex items-center gap-4'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-16'>
        <Link
          to='/'
          className='inline-flex items-center gap-1.5 text-sm font-[480] hover:opacity-70'
        >
          <ArrowLeft className='size-4' /> Všechny okruhy
        </Link>

        <div className='mt-4 flex flex-wrap items-end justify-between gap-6 border-b border-border pb-8'>
          <div className='max-w-3xl space-y-3'>
            <p className='font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground'>
              {okruh ? `Okruh ${String(okruh.poradi).padStart(2, '0')}` : 'Okruh'}
            </p>
            <h1 className='text-[34px] leading-[1.05] font-[340] tracking-[-0.04em] sm:text-[46px]'>
              {okruh?.nazev ?? 'Okruh'}
            </h1>
            {okruh && (
              <p className='text-[15px] font-[340] text-muted-foreground'>
                Umím {okruh.umim} z {okruh.pocet}
                {okruh.problem > 0 && ` · problémové ${okruh.problem}`}
              </p>
            )}
          </div>
          <Button variant='ghost' onClick={() => setConfirmDelete(true)}>
            <Trash2 /> Smazat okruh
          </Button>
        </div>

        {isLoading ? (
          <div className='mt-8 space-y-3'>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className='h-14 rounded-2xl' />
            ))}
          </div>
        ) : otazky?.length === 0 ? (
          <div className='mt-8 rounded-3xl border border-dashed border-border p-10 text-center'>
            <p className='text-lg font-[340] tracking-[-0.02em]'>
              Zatím tu nejsou žádné otázky. Přidej první níže.
            </p>
          </div>
        ) : (
          <ul className='mt-6 divide-y divide-border border-b border-border'>
            {otazky?.map((otazka) => (
              <li key={otazka.id} className='flex items-center gap-3 py-3.5 sm:gap-4'>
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
                  className='min-w-0 flex-1 text-[16px] leading-snug font-[480] tracking-[-0.01em] hover:underline hover:underline-offset-4 sm:text-[17px]'
                >
                  {otazka.nazev}
                </Link>
                {otazka.ma_pdf ? (
                  <FileText
                    className='size-4 shrink-0 text-muted-foreground'
                    aria-label='Má PDF'
                  />
                ) : (
                  <Badge variant='outline' className='hidden shrink-0 text-muted-foreground sm:inline-flex'>
                    bez PDF
                  </Badge>
                )}
                <Button
                  size='icon'
                  variant='ghost'
                  className='shrink-0 text-muted-foreground hover:text-destructive'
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
                    'shrink-0',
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
        )}

        <form
          onSubmit={handleCreate}
          className='mt-10 rounded-3xl bg-block-lime p-6 text-black sm:p-8'
        >
          <div className='max-w-xl space-y-2'>
            <h2 className='text-[26px] leading-tight font-[540] tracking-[-0.025em]'>
              Přidat otázku
            </h2>
            <p className='text-[15px] font-[340] text-black/70'>
              Napiš název maturitní otázky. PDF k ní nahraješ až na její stránce.
            </p>
          </div>
          <div className='mt-5 flex flex-col gap-3 sm:flex-row'>
            <Input
              value={nazev}
              onChange={(e) => setNazev(e.target.value)}
              placeholder='Např. Síťová vrstva modelu ISO/OSI'
              className='border-black/15 bg-white/80 text-black placeholder:text-black/45 focus-visible:border-black focus-visible:ring-black/10 dark:bg-white/80'
            />
            <Button
              type='submit'
              disabled={!nazev.trim() || createOtazka.isPending}
              className='shrink-0'
            >
              <Plus /> Přidat otázku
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
