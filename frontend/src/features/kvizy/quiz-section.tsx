import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { CheckCircle2, Loader2, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ApiError } from '@/lib/api'
import { useKviz, useMe, useGenerateKviz, useDeleteKviz } from '@/features/okruhy/hooks'

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Něco se nepovedlo'
}

const DARK_PILL = 'bg-black text-white hover:bg-black/80 dark:bg-black dark:text-white dark:hover:bg-black/80'
const LIGHT_PILL =
  'border border-black/20 bg-transparent text-black hover:bg-black/10 dark:bg-transparent dark:text-black dark:hover:bg-black/10'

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
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!me?.ai) return null

  function start() {
    generate.mutate(undefined, {
      onError: (err) => toast.error(errorMessage(err)),
    })
  }

  const generating = kviz?.stav === 'generating' || generate.isPending

  return (
    <section className='rounded-3xl bg-block-lilac p-6 text-black sm:p-8'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div className='max-w-xl space-y-2'>
          <h2 className='flex items-center gap-2.5 text-[26px] leading-tight font-[540] tracking-[-0.025em]'>
            <Sparkles className='size-5' /> Opakovací kvíz
          </h2>
          <p className='text-[15px] font-[340] text-black/70'>
            {!maPdf
              ? 'Nejdřív nahraj PDF, z kterého se kvíz vytvoří.'
              : '20 otázek z tohoto PDF: 14 klikacích a 6 otevřených. Kvíz se můžeš učit opakovaně.'}
          </p>
        </div>

        {maPdf && !isLoading && (!kviz || kviz.stav === 'error') && (
          <Button onClick={start} disabled={generating} className={DARK_PILL}>
            {generating ? <Loader2 className='animate-spin' /> : <Sparkles />}
            {generating ? 'Generuji kvíz…' : 'Vytvořit kvíz'}
          </Button>
        )}
      </div>

      {maPdf && kviz?.stav === 'generating' && (
        <p className='mt-5 flex items-center gap-2 text-sm font-[340] text-black/70'>
          <Loader2 className='size-4 animate-spin' /> AI právě skládá otázky z tvého PDF.
          Obvykle to trvá 10–30 sekund.
        </p>
      )}

      {maPdf && kviz?.stav === 'error' && (
        <div className='mt-5 space-y-3'>
          <p className='text-sm font-[480] text-black'>{kviz.chyba ?? 'Generování se nepovedlo.'}</p>
          <Button onClick={start} disabled={generating} className={DARK_PILL}>
            <RefreshCw /> Zkusit znovu
          </Button>
        </div>
      )}

      {maPdf && kviz?.stav === 'ready' && (
        <div className='mt-6 flex flex-wrap items-center gap-2'>
          <Button asChild className={DARK_PILL}>
            <Link to='/kviz/$otazkaId' params={{ otazkaId: String(otazkaId) }}>
              <CheckCircle2 /> Spustit kvíz
            </Link>
          </Button>
          <Button
            onClick={() => setConfirmRegenerate(true)}
            disabled={generating}
            className={LIGHT_PILL}
          >
            <RefreshCw /> Vygenerovat nový
          </Button>
          <Button
            variant='ghost'
            onClick={() => setConfirmDelete(true)}
            disabled={generating}
            className='text-black hover:bg-black/10 dark:text-black dark:hover:bg-black/10'
          >
            <Trash2 /> Smazat kvíz
          </Button>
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
