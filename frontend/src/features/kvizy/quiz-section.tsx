import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { CheckCircle2, Loader2, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ApiError } from '@/lib/api'
import {
  useDeleteKviz,
  useGenerateKviz,
  useKviz,
  useMe,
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
    <section className='rounded-xl border p-4 sm:p-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='space-y-1'>
          <h2 className='flex items-center gap-2 font-semibold'>
            <Sparkles className='size-4' /> Opakovací kvíz
          </h2>
          {!maPdf && (
            <p className='text-sm text-muted-foreground'>
              Nejdřív nahraj PDF, z kterého se kvíz vytvoří.
            </p>
          )}
          {maPdf && kviz?.stav === 'ready' && (
            <p className='text-sm text-muted-foreground'>
              20 otázek (14 klikacích, 6 otevřených). Kvíz se můžeš učit opakovaně.
            </p>
          )}
        </div>

        {maPdf && (
          <div className='flex flex-wrap gap-2'>
            {!isLoading && (!kviz || kviz.stav === 'error') && (
              <Button onClick={start} disabled={generating}>
                {generating ? (
                  <Loader2 className='animate-spin' />
                ) : (
                  <Sparkles />
                )}
                {generating ? 'Generuji kvíz…' : 'Vytvořit kvíz'}
              </Button>
            )}
          </div>
        )}
      </div>

      {maPdf && kviz?.stav === 'generating' && (
        <p className='mt-4 flex items-center gap-2 text-sm text-muted-foreground'>
          <Loader2 className='size-4 animate-spin' /> AI právě skládá otázky z tvého PDF.
          Obvykle to trvá 10–30 sekund.
        </p>
      )}

      {maPdf && kviz?.stav === 'error' && (
        <div className='mt-4 space-y-2'>
          <p className='text-sm text-destructive'>{kviz.chyba ?? 'Generování se nepovedlo.'}</p>
          <Button variant='outline' onClick={start} disabled={generating}>
            <RefreshCw /> Zkusit znovu
          </Button>
        </div>
      )}

      {maPdf && kviz?.stav === 'ready' && (
        <div className='mt-4 flex flex-wrap items-center gap-2'>
          <Button asChild>
            <Link to='/kviz/$otazkaId' params={{ otazkaId: String(otazkaId) }}>
              <CheckCircle2 /> Spustit kvíz
            </Link>
          </Button>
          <Button
            variant='outline'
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
