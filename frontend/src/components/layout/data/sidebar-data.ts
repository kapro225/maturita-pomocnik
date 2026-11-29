import { GraduationCap, LayoutDashboard } from 'lucide-react'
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
      title: 'Přehled',
      items: [
        {
          title: 'Okruhy',
          url: '/',
          icon: LayoutDashboard,
        },
      ],
    },
  ],
}
