import { createFileRoute } from '@tanstack/react-router'
import { Dashboard } from '@/features/okruhy/dashboard'

export const Route = createFileRoute('/_authenticated/')({
  component: Dashboard,
})
