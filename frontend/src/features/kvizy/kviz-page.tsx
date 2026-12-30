import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Check, LogOut, RotateCcw, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { ThemeSwitch } from '@/components/theme-switch'
import { cn } from '@/lib/utils'
import {
  useKviz,
  useOtazka,
  useSmazatPrubehKvizu,
  useUlozitPrubehKvizu,
  useZaznamAktivity,
  type KvizOtazka,
  type KvizPrubeh,
} from '@/features/okruhy/hooks'

const LETTERS = ['A', 'B', 'C', 'D']
const BLACK_PILL = 'bg-black text-white hover:bg-black/80 dark:bg-black dark:text-white dark:hover:bg-black/80'
const OUTLINE_ON_PASTEL =
  'border border-black/20 bg-transparent text-black hover:bg-black/10 dark:border-black/20 dark:bg-transparent dark:text-black dark:hover:bg-black/10'
const CORAL = '#ff5577'

function KvizPlayer({
  otazky,
  otazkaId,
  progress,
}: {
  otazky: KvizOtazka[]
  otazkaId: number
  progress?: KvizPrubeh | null
}) {
  const total = otazky.length
  const p = progress
  const startIndex = p && p.index >= 0 && p.index < total ? p.index : 0

  const [index, setIndex] = useState(startIndex)
  const [selected, setSelected] = useState<number | null>(p?.selected ?? null)
  const [revealed, setRevealed] = useState(p?.revealed ?? false)
  const [openText, setOpenText] = useState(p?.open_text ?? '')
  const [results, setResults] = useState<boolean[]>(p?.results ?? [])
  const [finished, setFinished] = useState(false)

  const navigate = useNavigate()
  const save = useUlozitPrubehKvizu(otazkaId)
  const clear = useSmazatPrubehKvizu(otazkaId)
  const zaznam = useZaznamAktivity()
  const recordedRef = useRef(false)

  const started =
    index > 0 || selected !== null || revealed || results.length > 0 || openText.trim().length > 0
  const stateRef = useRef<KvizPrubeh>({
    index,
    selected,
    revealed,
    open_text: openText,
    results,
  })
  stateRef.current = { index, selected, revealed, open_text: openText, results }
  const startedRef = useRef(started)
  startedRef.current = started
  const finishedRef = useRef(finished)
  finishedRef.current = finished

  // Automatické ukládání rozdělaného kvízu (s krátkým zpožděním)
  useEffect(() => {
    if (finished || !started) return
    const timer = setTimeout(() => {
      save.mutate(stateRef.current)
    }, 400)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, selected, revealed, openText, results, finished, started])

  // Při odchodu ze stránky (třeba tlačítkem zpět) ještě jednou ulož postup
  useEffect(() => {
    return () => {
      if (startedRef.current && !finishedRef.current) {
        fetch(`/api/otazky/${otazkaId}/kviz/prubeh`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(stateRef.current),
          keepalive: true,
        }).catch(() => {})
      }
    }
  }, [otazkaId])

  // Po dokončení kvízu zaznamenat aktivitu a smazat rozdělaný postup
  useEffect(() => {
    if (finished) {
      if (!recordedRef.current) {
        recordedRef.current = true
        zaznam.mutate()
        clear.mutate()
      }
    } else {
      recordedRef.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished])

  const question = otazky[index]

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

  async function handleExit() {
    if (started && !finished) {
      try {
        await save.mutateAsync(stateRef.current)
      } catch {
        // i když se uložení nepovede, kvíz lze opustit
      }
    }
    navigate({ to: '/otazka/$otazkaId', params: { otazkaId: String(otazkaId) } })
  }

  if (finished) {
    const correct = results.filter(Boolean).length
    const percent = Math.round((correct / total) * 100)
    return (
      <div className='mx-auto max-w-2xl rounded-[30px] bg-block-lime p-8 text-black sm:p-10'>
        <p className='text-[13px] font-medium text-black/60'>Výsledek</p>
        <h2 className='mt-2 text-[32px] leading-none font-semibold tracking-[-0.04em]'>
          Hotovo!
        </h2>
        <p className='mt-8 text-7xl leading-[0.9] font-semibold tracking-[-0.055em] sm:text-8xl'>
          {correct} / {total}
        </p>
        <p className='mt-5 text-base text-black/70'>Úspěšnost {percent} %</p>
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
      <div className='space-y-3'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <span className='text-[13px] font-medium text-muted-foreground'>
            Otázka {index + 1} z {total}
          </span>
          <div className='flex items-center gap-2'>
            <Badge>{isChoice ? 'Výběr z možností' : 'Otevřená otázka'}</Badge>
            <Button variant='secondary' size='sm' onClick={handleExit}>
              <LogOut className='size-3.5' /> Opustit kvíz
            </Button>
          </div>
        </div>
        <div className='h-1.5 w-full overflow-hidden rounded-full bg-secondary'>
          <div
            className='h-full rounded-full bg-primary transition-all'
            style={{ width: `${(index / total) * 100}%` }}
          />
        </div>
      </div>

      <h2 className='text-[26px] leading-[1.15] font-semibold tracking-[-0.035em] sm:text-[34px]'>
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
                  'flex w-full items-start gap-3 rounded-[15px] bg-card p-4 text-left text-[15px] font-medium tracking-[-0.01em] transition-all',
                  !revealed && 'hover:bg-accent',
                  revealed && isCorrect && 'bg-success text-black',
                  revealed && isSelected && !isCorrect && 'bg-[#ff5577] text-white',
                  revealed && !isCorrect && !isSelected && 'opacity-40'
                )}
              >
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                    !revealed && 'bg-secondary text-secondary-foreground',
                    revealed && isCorrect && 'bg-black/10 text-black',
                    revealed && isSelected && !isCorrect && 'bg-white/20 text-white'
                  )}
                >
                  {LETTERS[i] ?? i + 1}
                </span>
                <span className='pt-0.5'>{option}</span>
                {revealed && isCorrect && <Check className='ms-auto size-5 shrink-0' strokeWidth={2.5} />}
                {revealed && isSelected && !isCorrect && (
                  <X className='ms-auto size-5 shrink-0' strokeWidth={2.5} />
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
              className='w-full rounded-[15px] border border-border bg-card p-4 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground/70 focus-visible:border-accent-blue focus-visible:ring-2 focus-visible:ring-accent-blue/20'
            />
            <Button onClick={() => setRevealed(true)}>Zobrazit vzorovou odpověď</Button>
          </div>
        )
      )}

      {revealed && (
        <div className='space-y-5 rounded-[20px] bg-card p-5 sm:p-6'>
          {isChoice ? (
            <p
              className='text-lg font-semibold tracking-[-0.02em]'
              style={{ color: selected === question.spravna ? 'var(--success)' : CORAL }}
            >
              {selected === question.spravna
                ? 'Správně!'
                : `Špatně. Správná odpověď je ${LETTERS[question.spravna ?? 0]}.`}
            </p>
          ) : (
            <div className='space-y-1.5'>
              <p className='text-[12px] font-medium text-muted-foreground'>Vzorová odpověď</p>
              <p className='text-[15px] leading-relaxed'>{question.vzorova_odpoved}</p>
            </div>
          )}
          {question.vysvetleni && (
            <div className='space-y-1.5 border-t border-border pt-4'>
              <p className='text-[12px] font-medium text-muted-foreground'>Vysvětlení</p>
              <p className='text-[15px] leading-relaxed'>{question.vysvetleni}</p>
            </div>
          )}
          {question.zdroj && (
            <div className='space-y-1.5 border-t border-border pt-4'>
              <p className='text-[12px] font-medium text-muted-foreground'>Zdroj v PDF</p>
              <p className='text-[15px] leading-relaxed italic'>„{question.zdroj}“</p>
            </div>
          )}

          {isChoice ? (
            <Button onClick={() => next(selected === question.spravna)}>
              {index + 1 >= total ? 'Dokončit' : 'Další'}
            </Button>
          ) : (
            <div className='space-y-3 border-t border-border pt-4'>
              <p className='text-[15px] font-medium'>Uměl/a jsi to?</p>
              <div className='flex flex-wrap gap-2'>
                <Button onClick={() => next(true)}>
                  <Check /> Ano, umím
                </Button>
                <Button variant='secondary' onClick={() => next(false)}>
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

      <Main className='pb-24'>
        <div className='mx-auto mb-7 max-w-2xl space-y-3'>
          <Link
            to='/otazka/$otazkaId'
            params={{ otazkaId: String(otazkaId) }}
            className='inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground'
          >
            <ArrowLeft className='size-4' /> Zpět na otázku
          </Link>
          <h1 className='text-[28px] leading-[1.05] font-semibold tracking-[-0.04em] sm:text-[40px]'>
            Kvíz: {otazka?.nazev ?? ''}
          </h1>
        </div>

        {loadingOtazka || loadingKviz ? (
          <Skeleton className='mx-auto h-64 max-w-2xl rounded-[20px]' />
        ) : !kviz || kviz.stav === 'generating' ? (
          <div className='mx-auto max-w-2xl rounded-[20px] bg-card p-10 text-center text-[15px] text-muted-foreground'>
            Kvíz se ještě generuje. Vrať se na otázku a chvíli počkej.
          </div>
        ) : kviz.stav === 'error' ? (
          <div className='mx-auto max-w-2xl space-y-2 rounded-[20px] bg-card p-10 text-center'>
            <p className='font-medium text-destructive'>
              {kviz.chyba ?? 'Kvíz se nepodařilo vytvořit.'}
            </p>
            <p className='text-sm text-muted-foreground'>
              Zkus ho vygenerovat znovu na stránce otázky.
            </p>
          </div>
        ) : (
          <KvizPlayer
            key={kviz.upraveno}
            otazky={kviz.otazky}
            otazkaId={otazkaId}
            progress={kviz.prubeh}
          />
        )}
      </Main>
    </>
  )
}
