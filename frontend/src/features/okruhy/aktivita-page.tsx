import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ThemeSwitch } from '@/components/theme-switch'
import { ActivityCalendar, ActivityDaysCounter } from './activity-calendar'

export function AktivitaPage() {
  return (
    <>
      <Header>
        <div className='ms-auto flex items-center gap-2'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-24'>
        <section className='space-y-3'>
          <h1 className='text-[36px] leading-[1.0] font-semibold tracking-[-0.045em] sm:text-[52px]'>
            Aktivita
          </h1>
          <p className='max-w-xl text-[15px] leading-snug text-muted-foreground'>
            Přehled dnů, kdy ses učil. Zeleně se vybarví každý den, kdy v aplikaci označíš
            otázku, nahraješ PDF nebo dokončíš kvíz.
          </p>
        </section>

        <div className='mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-stretch'>
          <ActivityCalendar />
          <ActivityDaysCounter />
        </div>
      </Main>
    </>
  )
}
