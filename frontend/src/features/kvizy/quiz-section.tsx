import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { CheckCircle2, Loader2, RefreshCw, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ApiError } from '@/lib/api'
import {
  useKviz,
  useMe,
  useGenerateKviz,
  useDeleteKviz,
  useSmazatPrubehKvizu,
} from '@/features/okruhy/hooks'

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Něco se nepovedlo'
}

export function QuizSection({
  otazkaId,
  maPdf,
}: {
  otazkaId: number
  maPdf: boolean
}) {
  const { data: me } = useMe()
  const { data: kviz, isLoading } = useKviz(otazkaId)
  const generate = useGenerateKviz(otazkaId)
  const remove = useDeleteKviz(otazkaId)
  const resetProgress = useSmazatPrubehKvizu(otazkaId)
  const navigate = useNavigate()
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmRestart, setConfirmRestart] = useState(false)

  if (!me?.ai) return null

  function start() {
    generate.mutate(undefined, {
      onError: (err) => toast.error(errorMessage(err)),
    })
  }

  const generating = kviz?.stav === 'generating' || generate.isPending
  const pokracuje = kviz?.stav === 'ready' && kviz.prubeh != null

  return (
    <section className='rounded-[20px] bg-card p-5 sm:p-6'>
      <div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
        <div className='flex gap-4'>
          <span className='flex size-14 shrink-0 items-center justify-center rounded-[15px] bg-block-lilac text-black'>
            <Sparkles className='size-6' />
          </span>
          <div className='space-y-1'>
            <h2 className='text-[22px] leading-tight font-semibold tracking-[-0.03em]'>Opakovací kvíz</h2>
            <p className='max-w-xl text-[15px] text-muted-foreground'>
              {!maPdf
                ? 'Nejdřív nahraj PDF, z kterého se kvíz vytvoří.'
                : '20 otázek z tohoto PDF: 14 klikacích a 6 otevřených. Kvíz se můžeš učit opakovaně.'}
            </p>
          </div>
        </div>

        {maPdf && !isLoading && (!kviz || kviz.stav === 'error') && (
          <Button onClick={start} disabled={generating} className='shrink-0'>
            {generating ? <Loader2 className='animate-spin' /> : <Sparkles />}
            {generating ? 'Generuji…' : 'Vytvořit kvíz'}
          </Button>
        )}
      </div>

      {maPdf && kviz?.stav === 'generating' && (
        <p className='mt-4 flex items-center gap-2 text-sm text-muted-foreground'>
          <Loader2 className='size-4 animate-spin' /> AI právě skládá otázky z tvého PDF.
          Obvykle to trvá 10–30 sekund.
        </p>
      )}

      {maPdf && kviz?.stav === 'error' && (
        <div className='mt-4 space-y-3'>
          <p className='text-sm font-semibold text-destructive'>
            {kviz.chyba ?? 'Generování se nepovedlo.'}
          </p>
          <Button onClick={start} disabled={generating}>
            <RefreshCw /> Zkusit znovu
          </Button>
        </div>
      )}

      {maPdf && kviz?.stav === 'ready' && (
        <div className='mt-5 space-y-3'>
          <div className='flex flex-wrap items-center gap-2'>
            <Button asChild>
              <Link to='/kviz/$otazkaId' params={{ otazkaId: String(otazkaId) }}>
                <CheckCircle2 /> {pokracuje ? 'Pokračovat v kvízu' : 'Spustit kvíz'}
              </Link>
            </Button>
            {pokracuje && (
              <Button
                variant='ghost'
                onClick={() => setConfirmRestart(true)}
                disabled={resetProgress.isPending}
              >
                <RotateCcw /> Začít od začátku
              </Button>
            )}
            <Button
              variant='secondary'
              onClick={() => setConfirmRegenerate(true)}
              disabled={generating}
            >
              <RefreshCw /> Vygenerovat nový
            </Button>
            <Button
              variant='ghost'
              onClick={() => setConfirmDelete(true)}
              disabled={generating}
            >
              <Trash2 /> Smazat kvíz
            </Button>
          </div>
          {pokracuje && kviz.prubeh && (
            <p className='text-xs text-muted-foreground'>
              Rozdělaný kvíz: otázka {Math.min(kviz.prubeh.index + 1, kviz.otazky.length)} z{' '}
              {kviz.otazky.length}
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmRegenerate}
        onOpenChange={setConfirmRegenerate}
        title='Vygenerovat nový kvíz?'
        desc='Stávající kvíz se nahradí novým. Spotřebuje to jedno z denních generování.'
        confirmText='Vygenerovat'
        destructive
        handleConfirm={() => {
          setConfirmRegenerate(false)
          start()
        }}
      />
      <ConfirmDialog
        open={confirmRestart}
        onOpenChange={setConfirmRestart}
        title='Začít kvíz od začátku?'
        desc='Rozdělaný postup se smaže a kvíz začne znovu od první otázky.'
        confirmText='Začít od začátku'
        destructive
        handleConfirm={() => {
          resetProgress.mutate(undefined, {
            onSuccess: () => {
              setConfirmRestart(false)
              navigate({ to: '/kviz/$otazkaId', params: { otazkaId: String(otazkaId) } })
            },
            onError: (err) => toast.error(errorMessage(err)),
          })
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title='Smazat kvíz?'
        desc='Kvíz se u této otázky smaže. PDF ani otázka zůstanou.'
        confirmText='Smazat'
        destructive
        handleConfirm={() => {
          setConfirmDelete(false)
          remove.mutate(undefined, {
            onError: (err) => toast.error(errorMessage(err)),
          })
        }}
      />
    </section>
  )
}
