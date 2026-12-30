import { useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ExternalLink, FileUp } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { SidebarTrigger } from '@/components/ui/sidebar'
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
        <SidebarTrigger variant='outline' className='scale-125 sm:scale-100' />
        <div className='ms-auto flex items-center gap-4'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main>
        {isLoading || !otazka ? (
          <Skeleton className='h-40 rounded-xl' />
        ) : (
          <div className='space-y-6'>
            <div className='space-y-2'>
              <Link
                to='/okruh/$okruhId'
                params={{ okruhId: String(otazka.okruh_id) }}
                className='inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground'
              >
                <ArrowLeft className='size-4' /> Zpět na okruh
              </Link>
              <h1 className='text-2xl font-bold tracking-tight'>{otazka.nazev}</h1>
            </div>

            <QuizSection otazkaId={otazkaId} maPdf={otazka.ma_pdf} />

            {otazka.ma_pdf ? (
              <div className='space-y-4'>
                <div className='flex flex-wrap items-center gap-2'>
                  <Button asChild variant='outline'>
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
                  {otazka.pdf_nazev && (
                    <span className='truncate text-sm text-muted-foreground'>
                      {otazka.pdf_nazev}
                    </span>
                  )}
                </div>
                <PdfViewer url={pdfVersion} />
              </div>
            ) : (
              <div className='flex flex-col items-center gap-4 rounded-xl border border-dashed p-10 text-center'>
                <p className='text-muted-foreground'>
                  PDF s vypracováním zatím není nahrané.
                </p>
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
