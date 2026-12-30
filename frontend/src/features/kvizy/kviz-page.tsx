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
const DARK_PILL = 'bg-black text-white hover:bg-black/80 dark:bg-black dark:text-white dark:hover:bg-black/80'
const LIGHT_PILL =
  'border border-black/20 bg-transparent text-black hover:bg-black/10 dark:bg-transparent dark:text-black dark:hover:bg-black/10'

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
      <div className='mx-auto max-w-2xl rounded-3xl bg-block-lime p-8 text-black sm:p-12'>
        <p className='font-mono text-[11px] uppercase tracking-[0.14em] text-black/60'>Výsledek</p>
        <h2 className='mt-3 text-[32px] leading-none font-[340] tracking-[-0.04em]'>Hotovo!</h2>
        <p className='mt-8 text-7xl leading-none font-[340] tracking-[-0.055em] sm:text-8xl'>
          {correct} / {total}
        </p>
        <p className='mt-4 text-lg font-[340] text-black/70'>Úspěšnost {percent} %</p>
        <div className='mt-8 flex flex-wrap gap-2'>
          <Button onClick={restart} className={DARK_PILL}>
            <RotateCcw /> Zkusit znovu
          </Button>
          <Button asChild className={LIGHT_PILL}>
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
    <div className='mx-auto max-w-2xl space-y-7'>
      <div className='space-y-2.5'>
        <div className='flex items-center justify-between gap-4'>
          <span className='font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground'>
            Otázka {index + 1} z {total}
          </span>
          <Badge variant='outline'>{isChoice ? 'Výběr z možností' : 'Otevřená otázka'}</Badge>
        </div>
        <div className='h-1.5 w-full overflow-hidden rounded-full bg-border'>
          <div
            className='h-full rounded-full bg-primary transition-all'
            style={{ width: `${(index / total) * 100}%` }}
          />
        </div>
      </div>

      <h2 className='text-[24px] leading-[1.2] font-[540] tracking-[-0.03em] sm:text-[32px]'>
        {question.text}
      </h2>

      {isChoice ? (
        <div className='space-y-2.5'>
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
                  'flex w-full items-start gap-3 rounded-2xl border border-border bg-card p-4 text-left text-[15px] transition-all sm:text-base',
                  !revealed && 'hover:border-foreground/40 hover:bg-accent',
                  revealed &&
                    isCorrect &&
                    'border-transparent bg-block-lime text-black',
                  revealed &&
                    isSelected &&
                    !isCorrect &&
                    'border-transparent bg-block-pink text-black',
                  revealed && !isCorrect && !isSelected && 'opacity-50'
                )}
              >
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-[480]',
                    !revealed && 'border-foreground/25',
                    revealed && isCorrect && 'border-black/20 bg-black text-white',
                    revealed && isSelected && !isCorrect && 'border-black/20 bg-black text-white'
                  )}
                >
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
        !revealed && (
          <div className='space-y-4'>
            <textarea
              value={openText}
              onChange={(e) => setOpenText(e.target.value)}
              placeholder='Napiš odpověď vlastními slovy…'
              rows={5}
              className='w-full rounded-2xl border border-input bg-card p-4 text-[15px] outline-none placeholder:text-muted-foreground/70 focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-ring/20'
            />
            <Button onClick={() => setRevealed(true)}>
              Zobrazit vzorovou odpověď
            </Button>
          </div>
        )
      )}

      {revealed && (
        <div className='space-y-5 rounded-3xl bg-block-cream p-6 text-black sm:p-7'>
          {isChoice ? (
            <p className='text-lg font-[540] tracking-[-0.015em]'>
              {selected === question.spravna
                ? 'Správně!'
                : `Špatně. Správná odpověď je ${LETTERS[question.spravna ?? 0]}.`}
            </p>
          ) : (
            <div className='space-y-1.5'>
              <p className='font-mono text-[11px] uppercase tracking-[0.14em] text-black/55'>
                Vzorová odpověď
              </p>
              <p className='text-[16px] leading-relaxed font-[340]'>{question.vzorova_odpoved}</p>
            </div>
          )}
          {question.vysvetleni && (
            <div className='space-y-1.5 border-t border-black/10 pt-4'>
              <p className='font-mono text-[11px] uppercase tracking-[0.14em] text-black/55'>
                Vysvětlení
              </p>
              <p className='text-[15px] leading-relaxed font-[340]'>{question.vysvetleni}</p>
            </div>
          )}

          {isChoice ? (
            <Button onClick={() => next(selected === question.spravna)} className={DARK_PILL}>
              {index + 1 >= total ? 'Dokončit' : 'Další'}
            </Button>
          ) : (
            <div className='space-y-3 border-t border-black/10 pt-4'>
              <p className='text-[15px] font-[480]'>Uměl/a jsi to?</p>
              <div className='flex flex-wrap gap-2'>
                <Button onClick={() => next(true)} className={DARK_PILL}>
                  <Check /> Ano, umím
                </Button>
                <Button onClick={() => next(false)} className={LIGHT_PILL}>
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
        <div className='ms-auto flex items-center gap-4'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-16'>
        <div className='mx-auto mb-7 max-w-2xl space-y-3'>
          <Link
            to='/otazka/$otazkaId'
            params={{ otazkaId: String(otazkaId) }}
            className='inline-flex items-center gap-1.5 text-sm font-[480] hover:opacity-70'
          >
            <ArrowLeft className='size-4' /> Zpět na otázku
          </Link>
          <h1 className='text-[26px] leading-[1.1] font-[340] tracking-[-0.035em] sm:text-[36px]'>
            Kvíz: {otazka?.nazev ?? ''}
          </h1>
        </div>

        {loadingOtazka || loadingKviz ? (
          <Skeleton className='mx-auto h-64 max-w-2xl rounded-3xl' />
        ) : !kviz || kviz.stav === 'generating' ? (
          <div className='mx-auto max-w-2xl rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground'>
            Kvíz se ještě generuje. Vrať se na otázku a chvíli počkej.
          </div>
        ) : kviz.stav === 'error' ? (
          <div className='mx-auto max-w-2xl space-y-2 rounded-3xl border border-dashed border-border p-10 text-center'>
            <p className='font-[480] text-destructive'>{kviz.chyba ?? 'Kvíz se nepodařilo vytvořit.'}</p>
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
