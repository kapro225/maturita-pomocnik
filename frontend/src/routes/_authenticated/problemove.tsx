import { createFileRoute } from '@tanstack/react-router'
import { SeznamOtazekPage } from '@/features/okruhy/seznam-page'

export const Route = createFileRoute('/_authenticated/problemove')({
  component: () => <SeznamOtazekPage filtr='problem' />,
})
