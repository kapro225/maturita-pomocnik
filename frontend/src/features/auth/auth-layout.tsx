import { GraduationCap } from 'lucide-react'

type AuthLayoutProps = {
  children: React.ReactNode
}

const HIGHLIGHTS = ['Okruhy a otázky', 'Vlastní PDF', 'Opakovací kvízy']

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className='min-h-svh bg-background lg:grid lg:grid-cols-[1.05fr_1fr]'>
      <aside className='relative hidden overflow-hidden p-3 lg:flex'>
        <div className='flex w-full flex-col justify-between rounded-xl bg-block-lilac p-10 text-black xl:p-12'>
          <div className='flex items-center gap-2.5'>
            <span className='flex size-9 items-center justify-center rounded-full bg-black text-white'>
              <GraduationCap className='size-4' />
            </span>
            <span className='text-[15px] font-bold tracking-[-0.01em]'>Maturitní pomocník</span>
          </div>

          <div className='space-y-5'>
            <p className='text-[11px] font-bold uppercase tracking-[0.14em] text-black/60'>
              Osobní studijní prostor
            </p>
            <h1 className='max-w-xl text-5xl leading-[1.02] font-extrabold tracking-[-0.045em] xl:text-6xl'>
              Všechny otázky k maturitě na jednom místě.
            </h1>
            <p className='max-w-md text-lg leading-snug font-medium text-black/70'>
              Okruhy, vlastní vypracování v PDF a kvízy na opakování. Uč se klidně z počítače i z telefonu.
            </p>
          </div>

          <div className='flex flex-wrap gap-2'>
            {HIGHLIGHTS.map((item) => (
              <span
                key={item}
                className='rounded-full bg-black px-4 py-2 text-[11px] font-bold tracking-[0.08em] text-white uppercase'
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      </aside>

      <div className='flex min-h-svh flex-col justify-center px-6 py-10 sm:px-10'>
        <div className='mx-auto w-full max-w-sm space-y-7'>
          <div className='flex items-center gap-2.5 lg:hidden'>
            <span className='flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground'>
              <GraduationCap className='size-4' />
            </span>
            <span className='text-[15px] font-bold tracking-[-0.01em]'>Maturitní pomocník</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
