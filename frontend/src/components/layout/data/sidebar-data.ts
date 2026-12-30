import { AlertTriangle, CalendarDays, CheckCircle2, GraduationCap, LayoutDashboard, Sparkles, Trash2 } from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: {
    name: 'Účet',
    email: '',
    avatar: '',
  },
  teams: [
    {
      name: 'Maturitní pomocník',
      logo: GraduationCap,
      plan: 'Osobní',
    },
  ],
  navGroups: [
    {
      title: 'Studium',
      items: [
        {
          title: 'Okruhy',
          url: '/',
          icon: LayoutDashboard,
        },
        {
          title: 'Problémové',
          url: '/problemove',
          icon: AlertTriangle,
        },
        {
          title: 'Naučené',
          url: '/naucene',
          icon: CheckCircle2,
        },
        {
          title: 'Kvízy',
          url: '/kvizy',
          icon: Sparkles,
        },
        {
          title: 'Aktivita',
          url: '/aktivita',
          icon: CalendarDays,
        },
        {
          title: 'Koš',
          url: '/kos',
          icon: Trash2,
        },
      ],
    },
  ],
}
