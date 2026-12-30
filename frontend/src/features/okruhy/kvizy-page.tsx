import { Link } from '@tanstack/react-router'
import { Play, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { ThemeSwitch } from '@/components/theme-switch'
import { useKvizyPrehled } from './hooks'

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
              {data?.map((item) => {
                const p = item.prubeh
                const progressText = p
                  ? `rozděláno: otázka ${Math.min(p.index + 1, item.pocet_otazek)} z ${item.pocet_otazek}`
                  : null
                return (
                  <li
                    key={item.otazka_id}
                    className='flex flex-wrap items-center gap-3 rounded-[10px] px-3 py-3 transition-colors hover:bg-accent sm:flex-nowrap'
                  >
                    <span className='flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-secondary text-foreground'>
                      <Sparkles className='size-4' />
                    </span>
                    <div className='min-w-0 flex-1'>
                      <Link
                        to='/kviz/$otazkaId'
                        params={{ otazkaId: String(item.otazka_id) }}
                        className='block truncate text-[15px] leading-snug font-medium tracking-[-0.01em] hover:underline hover:underline-offset-4'
                      >
                        {item.otazka_nazev}
                      </Link>
                      <p className='mt-0.5 truncate text-xs text-muted-foreground'>
                        {item.okruh_nazev} · {otazkyText(item.pocet_otazek)}
                        {progressText && ` · ${progressText}`}
                      </p>
                    </div>
                    <Button
                      asChild
                      size='sm'
                      variant={p ? 'default' : 'secondary'}
                      className='shrink-0'
                    >
                      <Link
                        to='/kviz/$otazkaId'
                        params={{ otazkaId: String(item.otazka_id) }}
                      >
                        <Play className='size-3.5' /> {p ? 'Pokračovat' : 'Spustit'}
                      </Link>
                    </Button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </Main>
    </>
  )
}
