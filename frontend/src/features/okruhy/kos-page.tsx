import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { FileText, FolderOpen, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { ThemeSwitch } from '@/components/theme-switch'
import { ApiError } from '@/lib/api'
import {
  useKos,
  useObnovitZKose,
  useSmazatZKoseNavzdy,
  useVysypatKos,
  type KosPolozka,
} from './hooks'

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Něco se nepovedlo'
}

function zbyvaText(sec: number) {
  if (sec <= 0) return 'právě se maže'
  const totalMinutes = Math.floor(sec / 60)
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  if (h > 0) return `zbývá ${h} h ${m} min`
  return `zbývá ${Math.max(1, totalMinutes)} min`
}

function otazkyText(count: number) {
  if (count === 1) return '1 otázka'
  if (count >= 2 && count <= 4) return `${count} otázky`
  return `${count} otázek`
}

export function KosPage() {
  const { data, isLoading } = useKos()
  const obnovit = useObnovitZKose()
  const smazat = useSmazatZKoseNavzdy()
  const vysypat = useVysypatKos()
  const [toDelete, setToDelete] = useState<KosPolozka | null>(null)
  const [confirmEmpty, setConfirmEmpty] = useState(false)

  function handleRestore(item: KosPolozka) {
    obnovit.mutate(
      { typ: item.typ, id: item.id },
      {
        onSuccess: () => toast.success('Obnoveno'),
        onError: (err) => toast.error(errorMessage(err)),
      }
    )
  }

  return (
    <>
      <Header>
        <div className='ms-auto flex items-center gap-2'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-24'>
        <section className='flex flex-wrap items-end justify-between gap-4'>
          <div className='space-y-3'>
            <h1 className='text-[36px] leading-[1.0] font-semibold tracking-[-0.045em] sm:text-[52px]'>
              Koš
            </h1>
            <p className='max-w-xl text-[15px] leading-snug text-muted-foreground'>
              Smazané okruhy a otázky se tu drží 24 hodin. Pak se samy nenávratně smažou
              i s PDF.
            </p>
          </div>
          {!isLoading && data && data.length > 0 && (
            <Button variant='ghost' size='sm' onClick={() => setConfirmEmpty(true)}>
              <Trash2 /> Vysypat koš
            </Button>
          )}
        </section>

        {isLoading ? (
          <div className='mt-9 space-y-2'>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className='h-16 rounded-[10px]' />
            ))}
          </div>
        ) : data?.length === 0 ? (
          <div className='mt-9 flex flex-col items-start gap-4 rounded-[20px] bg-card p-8'>
            <span className='flex size-12 items-center justify-center rounded-[12px] bg-secondary text-foreground'>
              <Trash2 className='size-5' />
            </span>
            <div className='space-y-1'>
              <p className='text-lg font-medium tracking-[-0.02em]'>Koš je prázdný</p>
              <p className='max-w-md text-sm text-muted-foreground'>
                Když něco smažeš, najdeš to tady ještě 24 hodin a můžeš to obnovit.
              </p>
            </div>
            <Button asChild variant='secondary' size='sm'>
              <Link to='/'>Přejít na okruhy</Link>
            </Button>
          </div>
        ) : (
          <div className='mt-9 rounded-[20px] bg-card p-2 sm:p-3'>
            <ul className='space-y-0.5'>
              {data?.map((item) => (
                <li
                  key={`${item.typ}-${item.id}`}
                  className='flex flex-wrap items-center gap-3 rounded-[10px] px-3 py-3 transition-colors hover:bg-accent sm:flex-nowrap'
                >
                  <span className='flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-secondary text-foreground'>
                    {item.typ === 'okruh' ? (
                      <FolderOpen className='size-4' />
                    ) : item.typ === 'kviz' ? (
                      <Sparkles className='size-4' />
                    ) : (
                      <FileText className='size-4' />
                    )}
                  </span>
                  <div className='min-w-0 flex-1'>
                    <p className='truncate text-[15px] leading-snug font-medium tracking-[-0.01em]'>
                      {item.nazev}
                    </p>
                    <p className='mt-0.5 truncate text-xs text-muted-foreground'>
                      {item.typ === 'okruh'
                        ? `Okruh · ${otazkyText(item.pocet_otazek ?? 0)}`
                        : item.typ === 'kviz'
                          ? `Kvíz · ${item.okruh_nazev ?? ''}`
                          : `Otázka · ${item.okruh_nazev ?? ''}`}
                      {' · '}
                      {zbyvaText(item.zbyva_sekund)}
                    </p>
                  </div>
                  <div className='flex shrink-0 items-center gap-1'>
                    <Button
                      size='sm'
                      variant='secondary'
                      disabled={obnovit.isPending}
                      onClick={() => handleRestore(item)}
                    >
                      <RotateCcw /> Obnovit
                    </Button>
                    <Button
                      size='icon'
                      variant='ghost'
                      className='size-9 text-muted-foreground hover:text-destructive'
                      aria-label='Smazat navždy'
                      title='Smazat navždy'
                      onClick={() => setToDelete(item)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Main>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title='Smazat navždy?'
        desc={`Položka „${toDelete?.nazev ?? ''}“ se nenávratně smaže i s PDF. Tuto akci nejde vrátit.`}
        confirmText='Smazat navždy'
        destructive
        handleConfirm={() => {
          if (toDelete) {
            smazat.mutate(
              { typ: toDelete.typ, id: toDelete.id },
              {
                onSuccess: () => toast.success('Smazáno navždy'),
                onError: (err) => toast.error(errorMessage(err)),
              }
            )
          }
          setToDelete(null)
        }}
      />

      <ConfirmDialog
        open={confirmEmpty}
        onOpenChange={setConfirmEmpty}
        title='Vysypat koš?'
        desc='Všechny položky v koši se nenávratně smažou i s PDF. Tuto akci nejde vrátit.'
        confirmText='Vysypat koš'
        destructive
        handleConfirm={() => {
          setConfirmEmpty(false)
          vysypat.mutate(undefined, {
            onSuccess: () => toast.success('Koš je prázdný'),
            onError: (err) => toast.error(errorMessage(err)),
          })
        }}
      />
    </>
  )
}
