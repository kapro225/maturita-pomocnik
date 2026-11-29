import { createFileRoute } from '@tanstack/react-router'
import { OkruhPage } from '@/features/okruhy/okruh-page'

export const Route = createFileRoute('/_authenticated/okruh/$okruhId')({
  component: OkruhRoute,
})

function OkruhRoute() {
  const { okruhId } = Route.useParams()
  return <OkruhPage okruhId={Number(okruhId)} />
}
