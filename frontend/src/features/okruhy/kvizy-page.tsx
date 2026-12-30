import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Loader2, Play, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { ThemeSwitch } from '@/components/theme-switch'
import { ApiError } from '@/lib/api'
import {
  useDeleteKviz,
  useGenerateKviz,
  useKvizyPrehled,
  type KvizPrehled,
} from './hooks'

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Něco se nepovedlo'
}

function kvizyText(count: number) {
  if (count === 1) return '1 kvíz'
  if (count >= 2 && count <= 4) return `${count} kvízy`
  return `${count} kvízů`
}

function otazkyText(count: number) {
  if (count === 1) return '1 otázka'
  if (count >= 2 && count <= 4) return `${count} otázky`
  return `${count} otázek`
}

function KvizRow({ item }: { item: KvizPrehled }) {
  const generate = useGenerateKviz(item.otazka_id)
  const remove = useDeleteKviz(item.otazka_id)
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const generating = item.stav === 'generating' || generate.isPending
  const p = item.prubeh
  const progressText = p
    ? `rozděláno: otázka ${Math.min(p.index + 1, item.pocet_otazek)} z ${item.pocet_otazek}`
    : null

  function handleRegenerate() {
    generate.mutate(undefined, {
      onSuccess: () => toast.success('Generuji nový kvíz…'),
      onError: (err) => toast.error(errorMessage(err)),
    })
  }

  function handleDelete() {
    remove.mutate(undefined, {
      onSuccess: () => toast.success('Kvíz přesunut do koše'),
      onError: (err) => toast.error(errorMessage(err)),
    })
  }

  return (
    <>
      <li className='flex flex-wrap items-center gap-3 rounded-[10px] px-3 py-3 transition-colors hover:bg-accent sm:flex-nowrap'>
        <span className='flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-secondary text-foreground'>
          {generating ? (
            <Loader2 className='size-4 animate-spin' />
          ) : (
            <Sparkles className='size-4' />
          )}
        </span>
        <div className='min-w-0 flex-1'>
          {generating ? (
            <p className='truncate text-[15px] leading-snug font-medium tracking-[-0.01em]'>
              {item.otazka_nazev}
            </p>
          ) : (
            <Link
              to='/kviz/$otazkaId'
              params={{ otazkaId: String(item.otazka_id) }}
              className='block truncate text-[15px] leading-snug font-medium tracking-[-0.01em] hover:underline hover:underline-offset-4'
            >
              {item.otazka_nazev}
            </Link>
          )}
          <p className='mt-0.5 truncate text-xs text-muted-foreground'>
            {item.okruh_nazev} ·{' '}
            {generating
              ? 'generuje se nový kvíz…'
              : `${otazkyText(item.pocet_otazek)}${progressText ? ` · ${progressText}` : ''}`}
          </p>
        </div>

        {generating ? (
          <span className='flex shrink-0 items-center gap-2 text-xs text-muted-foreground'>
            <Loader2 className='size-3.5 animate-spin' /> Generuje se…
          </span>
        ) : (
          <div className='flex shrink-0 items-center gap-1'>
            <Button asChild size='sm' variant={p ? 'default' : 'secondary'}>
              <Link to='/kviz/$otazkaId' params={{ otazkaId: String(item.otazka_id) }}>
                <Play className='size-3.5' /> {p ? 'Pokračovat' : 'Spustit'}
              </Link>
            </Button>
            <Button
              size='icon'
              variant='ghost'
              className='size-9 text-muted-foreground hover:text-foreground'
              aria-label='Vygenerovat znovu'
              title='Vygenerovat znovu'
              onClick={() => setConfirmRegenerate(true)}
            >
              <RefreshCw />
            </Button>
            <Button
              size='icon'
              variant='ghost'
              className='size-9 text-muted-foreground hover:text-destructive'
              aria-label='Smazat kvíz'
              title='Smazat kvíz'
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 />
            </Button>
          </div>
        )}
      </li>

      <ConfirmDialog
        open={confirmRegenerate}
        onOpenChange={setConfirmRegenerate}
        title='Vygenerovat kvíz znovu?'
        desc='Stávající kvíz se nahradí novým a rozpracovaný postup se smaže. Spotřebuje to jedno z denních generování AI.'
        confirmText='Vygenerovat'
        destructive
        handleConfirm={() => {
          setConfirmRegenerate(false)
          handleRegenerate()
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title='Přesunout kvíz do koše?'
        desc={`Kvíz k otázce „${item.otazka_nazev}“ se přesune do koše. Můžeš ho tam 24 hodin obnovit.`}
        confirmText='Přesunout do koše'
        destructive
        handleConfirm={() => {
          setConfirmDelete(false)
          handleDelete()
        }}
      />
    </>
  )
}

export function KvizyPage() {
  const { data, isLoading } = useKvizyPrehled()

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
              Kvízy
            </h1>
            <p className='max-w-xl text-[15px] leading-snug text-muted-foreground'>
              Vytvořené opakovací kvízy z tvých otázek. Můžeš je kdykoliv znovu spustit
              nebo pokračovat v rozdělaném.
            </p>
          </div>
          {!isLoading && data && data.length > 0 && (
            <span className='text-sm text-muted-foreground'>{kvizyText(data.length)}</span>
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
              <Sparkles className='size-5' />
            </span>
            <div className='space-y-1'>
              <p className='text-lg font-medium tracking-[-0.02em]'>Zatím žádné kvízy</p>
              <p className='max-w-md text-sm text-muted-foreground'>
                Otevři otázku s PDF a klikni na „Vytvořit kvíz“. Vytvořené kvízy se pak
                objeví tady.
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
                <KvizRow key={item.otazka_id} item={item} />
              ))}
            </ul>
          </div>
        )}
      </Main>
    </>
  )
}
