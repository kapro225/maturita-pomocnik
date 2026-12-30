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
import { NavGroup } from './nav-group'
import { NavUser } from './nav-user'

export function AppSidebar() {
  return (
    <Sidebar collapsible='icon' variant='sidebar'>
      <SidebarHeader className='px-3 pt-4 pb-2'>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size='lg' tooltip='Maturitní pomocník'>
              <Link to='/' className='gap-3 px-2'>
                <span className='flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground'>
                  <GraduationCap className='size-4' />
                </span>
                <span className='grid flex-1 text-start leading-tight group-data-[collapsible=icon]:hidden'>
                  <span className='truncate text-[15px] font-[540] tracking-[-0.01em]'>
                    Maturitní pomocník
                  </span>
                  <span className='truncate font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground'>
                    Studijní poznámky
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
      <SidebarFooter>
        <NavUser user={sidebarData.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
