import { Link } from '@tanstack/react-router'
import { GraduationCap } from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import { sidebarData } from './data/sidebar-data'
import { AiLimitWidget } from './ai-limit-widget'
import { NavGroup } from './nav-group'
import { NavUser } from './nav-user'

export function AppSidebar() {
  return (
    <Sidebar collapsible='icon' variant='sidebar'>
      <SidebarHeader className='px-3 pt-4 pb-2 group-data-[collapsible=icon]:px-2'>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size='lg' tooltip='Maturitní pomocník'>
              <Link to='/' className='gap-3 px-2'>
                <span className='flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground group-data-[collapsible=icon]:size-8'>
                  <GraduationCap className='size-4' />
                </span>
                <span className='grid flex-1 text-start leading-tight group-data-[collapsible=icon]:hidden'>
                  <span className='truncate text-[15px] font-bold tracking-[-0.01em]'>
                    Maturitní pomocník
                  </span>
                  <span className='truncate text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground'>
                    Osobní studium
                  </span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {sidebarData.navGroups.map((props) => (
          <NavGroup key={props.title} {...props} />
        ))}
      </SidebarContent>
      <AiLimitWidget />
      <SidebarFooter>
        <NavUser user={sidebarData.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
