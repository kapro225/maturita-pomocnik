import { useEffect, useRef, useState } from 'react'
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export function PdfViewer({ url }: { url: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let cancelled = false
    let task: pdfjs.PDFDocumentLoadingTask | null = null

    async function render() {
      try {
        const response = await fetch(url, { credentials: 'same-origin' })
        if (!response.ok) throw new Error('PDF se nepodařilo načíst')
        const data = new Uint8Array(await response.arrayBuffer())
        task = pdfjs.getDocument({ data })
        const doc = await task.promise
        if (cancelled) return

        const width = container!.clientWidth
        const dpr = window.devicePixelRatio || 1
        container!.replaceChildren()

        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i)
          if (cancelled) return
          const base = page.getViewport({ scale: 1 })
          const viewport = page.getViewport({ scale: (width / base.width) * dpr })

          const canvas = document.createElement('canvas')
          canvas.width = Math.floor(viewport.width)
          canvas.height = Math.floor(viewport.height)
          canvas.style.width = `${width}px`
          canvas.style.height = `${(viewport.height / dpr).toFixed(2)}px`
          canvas.className = 'mb-3 rounded-[10px] bg-white shadow-[0_10px_30px_rgba(0,0,0,0.3)] sm:mb-4'
          container!.appendChild(canvas)

          const context = canvas.getContext('2d')
          if (!context) throw new Error('Plátno není dostupné')
          await page.render({ canvas, canvasContext: context, viewport }).promise
        }
        setStatus('ready')
      } catch {
        if (!cancelled) setStatus('error')
      }
    }

    setStatus('loading')
    render()

    return () => {
      cancelled = true
      task?.destroy()
    }
  }, [url])

  return (
    <div className='space-y-2'>
      {status === 'loading' && (
        <p className='text-sm text-muted-foreground'>Načítám PDF…</p>
      )}
      {status === 'error' && (
        <p className='text-sm text-destructive'>PDF se nepodařilo zobrazit. Zkus „Otevřít PDF“.</p>
      )}
      <div ref={containerRef} className='w-full' />
    </div>
  )
}
