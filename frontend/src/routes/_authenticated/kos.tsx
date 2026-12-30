import { createFileRoute } from '@tanstack/react-router'
import { KosPage } from '@/features/okruhy/kos-page'

export const Route = createFileRoute('/_authenticated/kos')({
  component: KosPage,
})
