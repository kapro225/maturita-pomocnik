import { createFileRoute } from '@tanstack/react-router'
import { OtazkaPage } from '@/features/otazky/otazka-page'

export const Route = createFileRoute('/_authenticated/otazka/$otazkaId')({
  component: OtazkaRoute,
})

function OtazkaRoute() {
  const { otazkaId } = Route.useParams()
  return <OtazkaPage otazkaId={Number(otazkaId)} />
}
