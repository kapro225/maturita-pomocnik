import { GraduationCap } from 'lucide-react'

type AuthLayoutProps = {
  children: React.ReactNode
}

const HIGHLIGHTS = ['Okruhy a otázky', 'Vlastní PDF', 'Opakovací kvízy']

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className='min-h-svh bg-background lg:grid lg:grid-cols-[1.05fr_1fr]'>
      <aside className='relative hidden overflow-hidden p-3 lg:flex'>
        <div className='flex w-full flex-col justify-between rounded-[30px] bg-[linear-gradient(135deg,#6a4cf5_0%,#a44cf0_45%,#d44df0_75%,#ff5577_100%)] p-10 text-white xl:p-12'>
          <div className='flex items-center gap-2.5'>
            <span className='flex size-9 items-center justify-center rounded-full bg-white text-black'>
              <GraduationCap className='size-4' />
            </span>
            <span className='text-[15px] font-semibold tracking-[-0.01em]'>Maturitní pomocník</span>
          </div>

          <div className='space-y-5'>
            <p className='text-[13px] font-medium text-white/75'>Osobní studijní prostor</p>
            <h1 className='max-w-xl text-5xl leading-[0.98] font-semibold tracking-[-0.05em] xl:text-6xl'>
              Všechny otázky k maturitě na jednom místě.
            </h1>
            <p className='max-w-md text-lg leading-snug tracking-[-0.01em] text-white/80'>
              Okruhy, vlastní vypracování v PDF a kvízy na opakování. Uč se klidně z počítače i z telefonu.
            </p>
          </div>

          <div className='flex flex-wrap gap-2'>
            {HIGHLIGHTS.map((item) => (
              <span
                key={item}
                className='rounded-full bg-white/15 px-4 py-2 text-[13px] font-medium text-white backdrop-blur-sm'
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
            <span className='text-[15px] font-semibold tracking-[-0.01em]'>Maturitní pomocník</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
