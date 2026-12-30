import { useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ExternalLink, FileUp } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { ThemeSwitch } from '@/components/theme-switch'
import { ApiError } from '@/lib/api'
import { useOtazka, useUploadPdf } from '@/features/okruhy/hooks'
import { PdfViewer } from './pdf-viewer'
import { QuizSection } from '@/features/kvizy/quiz-section'

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Nahrání se nepovedlo'
}

export function OtazkaPage({ otazkaId }: { otazkaId: number }) {
  const { data: otazka, isLoading } = useOtazka(otazkaId)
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

  return (
    <>
      <Header>
        <div className='ms-auto flex items-center gap-4'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main className='pb-16'>
        {isLoading || !otazka ? (
          <Skeleton className='h-64 rounded-3xl' />
        ) : (
          <div className='space-y-7'>
            <div className='flex flex-wrap items-start justify-between gap-6'>
              <div className='min-w-0 max-w-3xl space-y-3'>
                <Link
                  to='/okruh/$okruhId'
                  params={{ okruhId: String(otazka.okruh_id) }}
                  className='inline-flex items-center gap-1.5 text-sm font-[480] hover:opacity-70'
                >
                  <ArrowLeft className='size-4' /> Zpět na okruh
                </Link>
                <h1 className='text-[30px] leading-[1.08] font-[340] tracking-[-0.035em] sm:text-[42px]'>
                  {otazka.nazev}
                </h1>
                {otazka.ma_pdf && otazka.pdf_nazev && (
                  <p className='truncate font-mono text-xs tracking-[0.02em] text-muted-foreground'>
                    {otazka.pdf_nazev}
                  </p>
                )}
              </div>
            </div>

            <QuizSection otazkaId={otazkaId} maPdf={otazka.ma_pdf} />

            {otazka.ma_pdf ? (
              <div className='space-y-4'>
                <div className='flex flex-wrap items-center gap-2'>
                  <Button asChild>
                    <a href={pdfUrl} target='_blank' rel='noreferrer'>
                      <ExternalLink /> Otevřít PDF
                    </a>
                  </Button>
                  <Button
                    variant='outline'
                    onClick={() => inputRef.current?.click()}
                    disabled={upload.isPending}
                  >
                    <FileUp /> Nahradit PDF
                  </Button>
                </div>
                <div className='rounded-3xl border border-border bg-card p-3 sm:p-5'>
                  <PdfViewer url={pdfVersion} />
                </div>
              </div>
            ) : (
              <div className='flex flex-col items-start gap-4 rounded-3xl bg-block-cream p-8 text-black sm:p-10'>
                <p className='max-w-md text-[22px] leading-snug font-[340] tracking-[-0.02em]'>
                  PDF s vypracováním zatím není nahrané. Nahraj ho a budeš ho mít po ruce i v telefonu.
                </p>
                <Button
                  onClick={() => inputRef.current?.click()}
                  disabled={upload.isPending}
                  className='bg-black text-white hover:bg-black/80 dark:bg-black dark:text-white dark:hover:bg-black/80'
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
