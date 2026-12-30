import { useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ExternalLink, FileText, FileUp } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { ThemeSwitch } from '@/components/theme-switch'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { gradientFor } from '@/features/okruhy/colors'
import { useOkruhy, useOtazka, useUploadPdf } from '@/features/okruhy/hooks'
import { PdfViewer } from './pdf-viewer'
import { QuizSection } from '@/features/kvizy/quiz-section'

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Nahrání se nepovedlo'
}

export function OtazkaPage({ otazkaId }: { otazkaId: number }) {
  const { data: otazka, isLoading } = useOtazka(otazkaId)
  const { data: okruhy } = useOkruhy()
  const upload = useUploadPdf(otazkaId)
  const inputRef = useRef<HTMLInputElement>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)

  function send(file: File) {
    upload.mutate(file, {
      onSuccess: () => toast.success('PDF je nahrané'),
      onError: (err) => toast.error(errorMessage(err)),
    })
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (otazka?.ma_pdf) {
      setPendingFile(file)
    } else {
      send(file)
    }
  }

  const pdfUrl = `/api/otazky/${otazkaId}/pdf`
  const pdfVersion = otazka ? `${pdfUrl}?v=${encodeURIComponent(otazka.upraveno)}` : pdfUrl
  const okruh = okruhy?.find((o) => o.id === otazka?.okruh_id)
  const gradient = okruh ? gradientFor(okruh.poradi) : 'bg-[linear-gradient(135deg,#6a4cf5_0%,#d44df0_100%)]'

  return (
    <>
      <Header>
        <div className='ms-auto flex items-center gap-2'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-24'>
        {isLoading || !otazka ? (
          <Skeleton className='h-56 rounded-[20px]' />
        ) : (
          <div className='space-y-6'>
            <div className='space-y-5'>
              <Link
                to='/okruh/$okruhId'
                params={{ okruhId: String(otazka.okruh_id) }}
                className='inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground'
              >
                <ArrowLeft className='size-4' /> {okruh?.nazev ?? 'Zpět na okruh'}
              </Link>

              <div className='flex items-end gap-4 sm:gap-5'>
                <div
                  className={cn(
                    'flex size-24 shrink-0 flex-col justify-between rounded-[20px] p-3.5 text-white sm:size-32 sm:p-4',
                    gradient
                  )}
                >
                  <span className='text-[10px] font-medium tracking-[0.08em] text-white/80 uppercase'>
                    Otázka
                  </span>
                  <FileText className='size-8 sm:size-10' strokeWidth={1.6} />
                </div>
                <div className='min-w-0 space-y-2 pb-0.5'>
                  <h1 className='text-[28px] leading-[1.02] font-semibold tracking-[-0.045em] sm:text-[48px]'>
                    {otazka.nazev}
                  </h1>
                  {otazka.ma_pdf && otazka.pdf_nazev && (
                    <p className='truncate text-[13px] text-muted-foreground'>{otazka.pdf_nazev}</p>
                  )}
                </div>
              </div>
            </div>

            <QuizSection otazkaId={otazkaId} maPdf={otazka.ma_pdf} />

            {otazka.ma_pdf ? (
              <section className='space-y-3'>
                <div className='flex flex-wrap items-center justify-between gap-3'>
                  <h2 className='text-lg font-semibold tracking-[-0.02em]'>Vypracování</h2>
                  <div className='flex flex-wrap items-center gap-2'>
                    <Button asChild size='sm'>
                      <a href={pdfUrl} target='_blank' rel='noreferrer'>
                        <ExternalLink /> Otevřít PDF
                      </a>
                    </Button>
                    <Button
                      size='sm'
                      variant='secondary'
                      onClick={() => inputRef.current?.click()}
                      disabled={upload.isPending}
                    >
                      <FileUp /> Nahradit PDF
                    </Button>
                  </div>
                </div>
                <div className='rounded-[20px] bg-card p-2 sm:p-3'>
                  <PdfViewer url={pdfVersion} />
                </div>
              </section>
            ) : (
              <div className='flex flex-col items-start gap-4 rounded-[20px] bg-card p-6 sm:p-8'>
                <span className='flex size-14 items-center justify-center rounded-[15px] bg-secondary text-foreground'>
                  <FileText className='size-6' />
                </span>
                <div className='space-y-1.5'>
                  <p className='text-[22px] leading-snug font-semibold tracking-[-0.025em]'>
                    PDF s vypracováním zatím není nahrané
                  </p>
                  <p className='max-w-md text-[15px] text-muted-foreground'>
                    Nahraj ho a budeš ho mít po ruce i v telefonu.
                  </p>
                </div>
                <Button onClick={() => inputRef.current?.click()} disabled={upload.isPending}>
                  <FileUp /> {upload.isPending ? 'Nahrávám…' : 'Nahrát PDF'}
                </Button>
              </div>
            )}

            <input
              ref={inputRef}
              type='file'
              accept='application/pdf'
              className='hidden'
              onChange={handleFile}
            />
          </div>
        )}
      </Main>

      <ConfirmDialog
        open={pendingFile !== null}
        onOpenChange={(open) => !open && setPendingFile(null)}
        title='PDF už existuje'
        desc='U této otázky už PDF je. Chceš ho nahradit novým? Staré PDF se smaže.'
        confirmText='Nahradit'
        destructive
        handleConfirm={() => {
          if (pendingFile) send(pendingFile)
          setPendingFile(null)
        }}
      />
    </>
  )
}
