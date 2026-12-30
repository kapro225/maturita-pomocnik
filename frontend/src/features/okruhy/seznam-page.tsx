import { Link } from '@tanstack/react-router'
import { AlertTriangle, CheckCircle2, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { ThemeSwitch } from '@/components/theme-switch'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import {
  usePatchOtazka,
  useSeznamOtazek,
  type FiltrOtazek,
  type OtazkaPrehled,
} from './hooks'

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Něco se nepovedlo'
}

function SeznamRow({ otazka }: { otazka: OtazkaPrehled }) {
  const patchOtazka = usePatchOtazka(otazka.okruh_id)

  return (
    <li className='group flex items-center gap-3 rounded-[10px] px-3 py-3 transition-colors hover:bg-accent'>
      <Checkbox
        checked={otazka.umim}
        aria-label='Umím'
        onCheckedChange={(checked) =>
          patchOtazka.mutate(
            { id: otazka.id, umim: checked === true },
            { onError: (err) => toast.error(errorMessage(err)) }
          )
        }
      />
      <div className='min-w-0 flex-1'>
        <Link
          to='/otazka/$otazkaId'
          params={{ otazkaId: String(otazka.id) }}
          className='block truncate text-[15px] leading-snug font-medium tracking-[-0.01em] hover:underline hover:underline-offset-4'
        >
          {otazka.nazev}
        </Link>
        <p className='mt-0.5 truncate text-xs text-muted-foreground'>{otazka.okruh_nazev}</p>
      </div>
      {otazka.ma_pdf ? (
        <FileText className='size-4 shrink-0 text-muted-foreground' aria-label='Má PDF' />
      ) : (
        <Badge
          variant='outline'
          className='hidden shrink-0 border-border text-muted-foreground sm:inline-flex'
        >
          bez PDF
        </Badge>
      )}
      <Button
        size='icon'
        variant='ghost'
        className={cn(
          'size-9 shrink-0',
          otazka.problem
            ? '!bg-[#ff5577] !text-white hover:!bg-[#ff5577]/90'
            : 'text-muted-foreground'
        )}
        aria-label='Problémová otázka'
        aria-pressed={otazka.problem}
        title='Problémová otázka'
        onClick={() =>
          patchOtazka.mutate(
            { id: otazka.id, problem: !otazka.problem },
            { onError: (err) => toast.error(errorMessage(err)) }
          )
        }
      >
        <AlertTriangle />
      </Button>
    </li>
  )
}

export function SeznamOtazekPage({ filtr }: { filtr: FiltrOtazek }) {
  const { data, isLoading } = useSeznamOtazek(filtr)
  const jeProblem = filtr === 'problem'
  const pocet = data?.length ?? 0
  const suffix = pocet === 1 ? 'otázka' : pocet >= 2 && pocet <= 4 ? 'otázky' : 'otázek'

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
              {jeProblem ? 'Problémové otázky' : 'Naučené otázky'}
            </h1>
            <p className='max-w-xl text-[15px] leading-snug text-muted-foreground'>
              {jeProblem
                ? 'Otázky, které ti zatím nejdou. Klikni na název a otevři si PDF.'
                : 'Otázky, které už umíš. Můžeš si je kdykoliv zopakovat.'}
            </p>
          </div>
          {!isLoading && data && (
            <span className='text-sm text-muted-foreground'>
              {pocet} {suffix}
            </span>
          )}
        </section>

        {isLoading ? (
          <div className='mt-9 space-y-2'>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className='h-14 rounded-[10px]' />
            ))}
          </div>
        ) : data?.length === 0 ? (
          <div className='mt-9 flex flex-col items-start gap-4 rounded-[20px] bg-card p-8'>
            <span className='flex size-12 items-center justify-center rounded-[12px] bg-secondary text-foreground'>
              {jeProblem ? (
                <CheckCircle2 className='size-5' />
              ) : (
                <AlertTriangle className='size-5' />
              )}
            </span>
            <div className='space-y-1'>
              <p className='text-lg font-medium tracking-[-0.02em]'>
                {jeProblem ? 'Žádné problémové otázky' : 'Zatím žádné naučené otázky'}
              </p>
              <p className='max-w-md text-sm text-muted-foreground'>
                {jeProblem
                  ? 'Nic, co by ti nešlo. To je dobrý stav.'
                  : 'Zaškrtni u otázky v okruhu, že ji umíš, a objeví se tady.'}
              </p>
            </div>
            <Button asChild variant='secondary' size='sm'>
              <Link to='/'>Přejít na okruhy</Link>
            </Button>
          </div>
        ) : (
          <div className='mt-9 rounded-[20px] bg-card p-2 sm:p-3'>
            <ul className='space-y-0.5'>
              {data?.map((otazka) => (
                <SeznamRow key={otazka.id} otazka={otazka} />
              ))}
            </ul>
          </div>
        )}
      </Main>
    </>
  )
}
