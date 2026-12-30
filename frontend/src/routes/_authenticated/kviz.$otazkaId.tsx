import { createFileRoute } from '@tanstack/react-router'
import { KvizPage } from '@/features/kvizy/kviz-page'

export const Route = createFileRoute('/_authenticated/kviz/$otazkaId')({
  component: KvizRoute,
})

function KvizRoute() {
  const { otazkaId } = Route.useParams()
  return <KvizPage otazkaId={Number(otazkaId)} />
}
