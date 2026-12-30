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
import { blockColorFor } from '@/features/okruhy/colors'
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
  const coverColor = okruh ? blockColorFor(okruh.poradi) : 'bg-block-lilac'

  return (
    <>
      <Header>
        <div className='ms-auto flex items-center gap-2'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-20'>
        {isLoading || !otazka ? (
          <Skeleton className='h-56 rounded-xl' />
        ) : (
          <div className='space-y-6'>
            <div className='space-y-4'>
              <Link
                to='/okruh/$okruhId'
                params={{ okruhId: String(otazka.okruh_id) }}
                className='inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground'
              >
                <ArrowLeft className='size-4' /> {okruh?.nazev ?? 'Zpět na okruh'}
              </Link>

              <div className='flex items-end gap-4 sm:gap-5'>
                <div
                  className={cn(
                    'flex size-20 shrink-0 flex-col justify-between rounded-lg p-3 text-black sm:size-28 sm:p-3.5',
                    coverColor
                  )}
                >
                  <span className='text-[9px] font-bold uppercase tracking-[0.14em] text-black/60 sm:text-[10px]'>
                    Otázka
                  </span>
                  <FileText className='size-7 sm:size-9' strokeWidth={1.75} />
                </div>
                <div className='min-w-0 space-y-1.5 pb-0.5'>
                  <h1 className='text-[24px] leading-[1.1] font-bold tracking-[-0.035em] sm:text-[38px]'>
                    {otazka.nazev}
                  </h1>
                  {otazka.ma_pdf && otazka.pdf_nazev && (
                    <p className='truncate text-xs text-muted-foreground'>{otazka.pdf_nazev}</p>
                  )}
                </div>
              </div>
            </div>

            <QuizSection otazkaId={otazkaId} maPdf={otazka.ma_pdf} />

            {otazka.ma_pdf ? (
              <section className='space-y-3'>
                <div className='flex flex-wrap items-center justify-between gap-3'>
                  <h2 className='text-base font-bold tracking-[-0.01em]'>Vypracování</h2>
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
                <div className='rounded-xl bg-card p-2 shadow-[var(--shadow-card)] sm:p-3'>
                  <PdfViewer url={pdfVersion} />
                </div>
              </section>
            ) : (
              <div className='flex flex-col items-start gap-4 rounded-xl bg-card p-6 shadow-[var(--shadow-card)] sm:p-8'>
                <span className='flex size-14 items-center justify-center rounded-lg bg-block-cream text-black'>
                  <FileText className='size-6' />
                </span>
                <div className='space-y-1'>
                  <p className='text-xl leading-snug font-bold tracking-[-0.02em]'>
                    PDF s vypracováním zatím není nahrané
                  </p>
                  <p className='max-w-md text-sm text-muted-foreground'>
                    Nahraj ho a budeš ho mít po ruce i v telefonu.
                  </p>
                </div>
                <Button
                  onClick={() => inputRef.current?.click()}
                  disabled={upload.isPending}
                >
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
