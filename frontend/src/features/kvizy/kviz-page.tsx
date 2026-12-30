import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, Check, RotateCcw, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ThemeSwitch } from '@/components/theme-switch'
import { cn } from '@/lib/utils'
import { useKviz, useOtazka, type KvizOtazka } from '@/features/okruhy/hooks'

const LETTERS = ['A', 'B', 'C', 'D']

function KvizPlayer({
  otazky,
  otazkaId,
}: {
  otazky: KvizOtazka[]
  otazkaId: number
}) {
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [openText, setOpenText] = useState('')
  const [results, setResults] = useState<boolean[]>([])
  const [finished, setFinished] = useState(false)

  const question = otazky[index]
  const total = otazky.length

  function next(correct: boolean) {
    const newResults = [...results, correct]
    setResults(newResults)
    setSelected(null)
    setRevealed(false)
    setOpenText('')
    if (index + 1 >= total) {
      setFinished(true)
    } else {
      setIndex(index + 1)
    }
  }

  function restart() {
    setIndex(0)
    setSelected(null)
    setRevealed(false)
    setOpenText('')
    setResults([])
    setFinished(false)
  }

  if (finished) {
    const correct = results.filter(Boolean).length
    const percent = Math.round((correct / total) * 100)
    return (
      <div className='mx-auto max-w-xl space-y-6 text-center'>
        <h2 className='text-2xl font-bold'>Hotovo!</h2>
        <p className='text-5xl font-bold'>
          {correct} / {total}
        </p>
        <p className='text-muted-foreground'>Úspěšnost {percent} %</p>
        <div className='flex flex-wrap justify-center gap-2'>
          <Button onClick={restart}>
            <RotateCcw /> Zkusit znovu
          </Button>
          <Button asChild variant='outline'>
            <Link to='/otazka/$otazkaId' params={{ otazkaId: String(otazkaId) }}>
              Zpět na otázku
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  const isChoice = question.typ === 'choice'
  const options = question.moznosti ?? []

  return (
    <div className='mx-auto max-w-2xl space-y-6'>
      <div className='space-y-2'>
        <div className='flex items-center justify-between text-sm text-muted-foreground'>
          <span>
            Otázka {index + 1} z {total}
          </span>
          <Badge variant='outline'>
            {isChoice ? 'Výběr z možností' : 'Otevřená otázka'}
          </Badge>
        </div>
        <div className='h-2 w-full overflow-hidden rounded-full bg-muted'>
          <div
            className='h-full rounded-full bg-primary transition-all'
            style={{ width: `${(index / total) * 100}%` }}
          />
        </div>
      </div>

      <h2 className='text-xl font-semibold leading-snug sm:text-2xl'>
        {question.text}
      </h2>

      {isChoice ? (
        <div className='space-y-2'>
          {options.map((option, i) => {
            const isCorrect = i === question.spravna
            const isSelected = i === selected
            return (
              <button
                key={i}
                type='button'
                disabled={revealed}
                onClick={() => {
                  setSelected(i)
                  setRevealed(true)
                }}
                className={cn(
                  'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition',
                  !revealed && 'hover:bg-accent',
                  revealed &&
                    isCorrect &&
                    'border-green-500 bg-green-500/15 text-green-800 dark:text-green-200',
                  revealed &&
                    isSelected &&
                    !isCorrect &&
                    'border-red-500 bg-red-500/15 text-red-800 dark:text-red-200',
                  revealed && !isCorrect && !isSelected && 'opacity-60'
                )}
              >
                <span className='flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold'>
                  {LETTERS[i] ?? i + 1}
                </span>
                <span className='pt-0.5'>{option}</span>
                {revealed && isCorrect && <Check className='ms-auto size-5 shrink-0' />}
                {revealed && isSelected && !isCorrect && (
                  <X className='ms-auto size-5 shrink-0' />
                )}
              </button>
            )
          })}
        </div>
      ) : (
        <div className='space-y-3'>
          {!revealed && (
            <>
              <textarea
                value={openText}
                onChange={(e) => setOpenText(e.target.value)}
                placeholder='Napiš odpověď vlastními slovy…'
                rows={4}
                className='w-full rounded-lg border bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring'
              />
              <Button onClick={() => setRevealed(true)}>
                Zobrazit vzorovou odpověď
              </Button>
            </>
          )}
        </div>
      )}

      {revealed && (
        <div className='space-y-4 rounded-lg border bg-muted/40 p-4'>
          {isChoice ? (
            <p className='font-medium'>
              {selected === question.spravna
                ? 'Správně!'
                : `Špatně. Správná odpověď je ${LETTERS[question.spravna ?? 0]}.`}
            </p>
          ) : (
            <div className='space-y-1'>
              <p className='text-sm font-medium text-muted-foreground'>Vzorová odpověď</p>
              <p>{question.vzorova_odpoved}</p>
            </div>
          )}
          {question.vysvetleni && (
            <div className='space-y-1'>
              <p className='text-sm font-medium text-muted-foreground'>Vysvětlení</p>
              <p className='text-sm'>{question.vysvetleni}</p>
            </div>
          )}

          {isChoice ? (
            <Button onClick={() => next(selected === question.spravna)}>
              {index + 1 >= total ? 'Dokončit' : 'Další'}
            </Button>
          ) : (
            <div className='space-y-2'>
              <p className='text-sm font-medium'>Uměl/a jsi to?</p>
              <div className='flex flex-wrap gap-2'>
                <Button
                  variant='outline'
                  className='border-green-500 text-green-700 hover:bg-green-500/10 dark:text-green-300'
                  onClick={() => next(true)}
                >
                  <Check /> Ano, umím
                </Button>
                <Button
                  variant='outline'
                  className='border-red-500 text-red-700 hover:bg-red-500/10 dark:text-red-300'
                  onClick={() => next(false)}
                >
                  <X /> Ne, ještě ne
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function KvizPage({ otazkaId }: { otazkaId: number }) {
  const { data: otazka, isLoading: loadingOtazka } = useOtazka(otazkaId)
  const { data: kviz, isLoading: loadingKviz } = useKviz(otazkaId)

  const backLink = (
    <Link
      to='/otazka/$otazkaId'
      params={{ otazkaId: String(otazkaId) }}
      className='inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground'
    >
      <ArrowLeft className='size-4' /> Zpět na otázku
    </Link>
  )

  return (
    <>
      <Header>
        <SidebarTrigger variant='outline' className='scale-125 sm:scale-100' />
        <div className='ms-auto flex items-center gap-4'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main>
        {loadingOtazka || loadingKviz ? (
          <Skeleton className='mx-auto h-64 max-w-2xl rounded-xl' />
        ) : (
          <div className='space-y-6'>
            <div className='mx-auto max-w-2xl space-y-2'>
              {backLink}
              <h1 className='text-2xl font-bold tracking-tight'>
                Kvíz: {otazka?.nazev ?? ''}
              </h1>
            </div>

            {!kviz || kviz.stav === 'generating' ? (
              <div className='mx-auto max-w-2xl rounded-xl border border-dashed p-8 text-center text-muted-foreground'>
                Kvíz se ještě generuje. Vrať se na otázku a chvíli počkej.
              </div>
            ) : kviz.stav === 'error' ? (
              <div className='mx-auto max-w-2xl space-y-2 rounded-xl border border-dashed p-8 text-center'>
                <p className='text-destructive'>{kviz.chyba ?? 'Kvíz se nepodařilo vytvořit.'}</p>
                <p className='text-sm text-muted-foreground'>
                  Zkus ho vygenerovat znovu na stránce otázky.
                </p>
              </div>
            ) : (
              <KvizPlayer key={kviz.upraveno} otazky={kviz.otazky} otazkaId={otazkaId} />
            )}
          </div>
        )}
      </Main>
    </>
  )
}
