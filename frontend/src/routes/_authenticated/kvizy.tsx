import { createFileRoute } from '@tanstack/react-router'
import { KvizyPage } from '@/features/okruhy/kvizy-page'

export const Route = createFileRoute('/_authenticated/kvizy')({
  component: KvizyPage,
})
