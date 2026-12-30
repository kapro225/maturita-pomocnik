import { createFileRoute } from '@tanstack/react-router'
import { AktivitaPage } from '@/features/okruhy/aktivita-page'

export const Route = createFileRoute('/_authenticated/aktivita')({
  component: AktivitaPage,
})
