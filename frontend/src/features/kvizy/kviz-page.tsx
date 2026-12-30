import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, Check, RotateCcw, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { ThemeSwitch } from '@/components/theme-switch'
import { cn } from '@/lib/utils'
import { useKviz, useOtazka, type KvizOtazka } from '@/features/okruhy/hooks'

const LETTERS = ['A', 'B', 'C', 'D']
const BLACK_PILL = 'bg-black text-white hover:bg-black/80 dark:bg-black dark:text-white dark:hover:bg-black/80'
const OUTLINE_ON_PASTEL =
  'border border-black/20 text-black hover:bg-black/10 dark:border-black/20 dark:bg-transparent dark:text-black dark:hover:bg-black/10'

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
      <div className='mx-auto max-w-2xl rounded-xl bg-block-lime p-8 text-black shadow-[var(--shadow-card)] sm:p-10'>
        <p className='text-[11px] font-bold uppercase tracking-[0.14em] text-black/60'>Výsledek</p>
        <h2 className='mt-2 text-3xl leading-none font-bold tracking-[-0.03em]'>Hotovo!</h2>
        <p className='mt-7 text-7xl leading-none font-extrabold tracking-[-0.05em] sm:text-8xl'>
          {correct} / {total}
        </p>
        <p className='mt-4 text-base font-medium text-black/70'>Úspěšnost {percent} %</p>
        <div className='mt-8 flex flex-wrap gap-2'>
          <Button onClick={restart} className={BLACK_PILL}>
            <RotateCcw /> Zkusit znovu
          </Button>
          <Button asChild className={OUTLINE_ON_PASTEL}>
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
      <div className='space-y-2.5'>
        <div className='flex items-center justify-between gap-4'>
          <span className='text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground'>
            Otázka {index + 1} z {total}
          </span>
          <Badge variant='outline'>{isChoice ? 'Výběr z možností' : 'Otevřená otázka'}</Badge>
        </div>
        <div className='h-1.5 w-full overflow-hidden rounded-full bg-secondary'>
          <div
            className='h-full rounded-full bg-primary transition-all'
            style={{ width: `${(index / total) * 100}%` }}
          />
        </div>
      </div>

      <h2 className='text-[24px] leading-[1.2] font-bold tracking-[-0.03em] sm:text-[32px]'>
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
                  'flex w-full items-start gap-3 rounded-lg bg-card p-4 text-left text-[15px] font-medium shadow-[var(--shadow-card)] transition-all sm:text-base',
                  !revealed && 'hover:bg-accent',
                  revealed && isCorrect && 'bg-block-lime text-black',
                  revealed && isSelected && !isCorrect && 'bg-block-pink text-black',
                  revealed && !isCorrect && !isSelected && 'opacity-45'
                )}
              >
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    !revealed && 'bg-secondary text-secondary-foreground',
                    revealed && (isCorrect || isSelected) && 'bg-black text-white'
                  )}
                >
                  {LETTERS[i] ?? i + 1}
                </span>
                <span className='pt-0.5'>{option}</span>
                {revealed && isCorrect && <Check className='ms-auto size-5 shrink-0' strokeWidth={3} />}
                {revealed && isSelected && !isCorrect && (
                  <X className='ms-auto size-5 shrink-0' strokeWidth={3} />
                )}
              </button>
            )
          })}
        </div>
      ) : (
        !revealed && (
          <div className='space-y-4'>
            <textarea
              value={openText}
              onChange={(e) => setOpenText(e.target.value)}
              placeholder='Napiš odpověď vlastními slovy…'
              rows={5}
              className='w-full rounded-lg bg-secondary p-4 text-[15px] outline-none placeholder:text-muted-foreground/75 focus-visible:ring-2 focus-visible:ring-primary/60'
            />
            <Button onClick={() => setRevealed(true)}>Zobrazit vzorovou odpověď</Button>
          </div>
        )
      )}

      {revealed && (
        <div
          className={cn(
            'space-y-4 rounded-xl p-5 sm:p-6',
            isChoice
              ? 'bg-card text-card-foreground shadow-[var(--shadow-card)]'
              : 'bg-block-cream text-black shadow-[var(--shadow-card)]'
          )}
        >
          {isChoice ? (
            <p className='text-lg font-bold tracking-[-0.015em]'>
              {selected === question.spravna
                ? 'Správně!'
                : `Špatně. Správná odpověď je ${LETTERS[question.spravna ?? 0]}.`}
            </p>
          ) : (
            <div className='space-y-1.5'>
              <p className='text-[11px] font-bold uppercase tracking-[0.14em] text-black/55'>
                Vzorová odpověď
              </p>
              <p className='text-[15px] leading-relaxed'>{question.vzorova_odpoved}</p>
            </div>
          )}
          {question.vysvetleni && (
            <div className='space-y-1.5 border-t border-current/10 pt-4'>
              <p
                className={cn(
                  'text-[11px] font-bold uppercase tracking-[0.14em]',
                  isChoice ? 'text-muted-foreground' : 'text-black/55'
                )}
              >
                Vysvětlení
              </p>
              <p className='text-[15px] leading-relaxed'>{question.vysvetleni}</p>
            </div>
          )}

          {isChoice ? (
            <Button
              onClick={() => next(selected === question.spravna)}
              className={BLACK_PILL}
            >
              {index + 1 >= total ? 'Dokončit' : 'Další'}
            </Button>
          ) : (
            <div className='space-y-3 border-t border-black/10 pt-4'>
              <p className='text-[15px] font-bold'>Uměl/a jsi to?</p>
              <div className='flex flex-wrap gap-2'>
                <Button onClick={() => next(true)} className={BLACK_PILL}>
                  <Check /> Ano, umím
                </Button>
                <Button onClick={() => next(false)} className={OUTLINE_ON_PASTEL}>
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

  return (
    <>
      <Header>
        <div className='ms-auto flex items-center gap-2'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-20'>
        <div className='mx-auto mb-6 max-w-2xl space-y-2.5'>
          <Link
            to='/otazka/$otazkaId'
            params={{ otazkaId: String(otazkaId) }}
            className='inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground'
          >
            <ArrowLeft className='size-4' /> Zpět na otázku
          </Link>
          <h1 className='text-[24px] leading-[1.12] font-bold tracking-[-0.03em] sm:text-[32px]'>
            Kvíz: {otazka?.nazev ?? ''}
          </h1>
        </div>

        {loadingOtazka || loadingKviz ? (
          <Skeleton className='mx-auto h-64 max-w-2xl rounded-xl' />
        ) : !kviz || kviz.stav === 'generating' ? (
          <div className='mx-auto max-w-2xl rounded-xl bg-card p-10 text-center text-sm text-muted-foreground shadow-[var(--shadow-card)]'>
            Kvíz se ještě generuje. Vrať se na otázku a chvíli počkej.
          </div>
        ) : kviz.stav === 'error' ? (
          <div className='mx-auto max-w-2xl space-y-2 rounded-xl bg-card p-10 text-center shadow-[var(--shadow-card)]'>
            <p className='font-bold text-destructive'>{kviz.chyba ?? 'Kvíz se nepodařilo vytvořit.'}</p>
            <p className='text-sm text-muted-foreground'>
              Zkus ho vygenerovat znovu na stránce otázky.
            </p>
          </div>
        ) : (
          <KvizPlayer key={kviz.upraveno} otazky={kviz.otazky} otazkaId={otazkaId} />
        )}
      </Main>
    </>
  )
}
