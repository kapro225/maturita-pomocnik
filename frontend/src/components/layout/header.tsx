import { cn } from '@/lib/utils'
import { SidebarTrigger } from '@/components/ui/sidebar'

type HeaderProps = React.HTMLAttributes<HTMLElement> & {
  fixed?: boolean
  ref?: React.Ref<HTMLElement>
}

export function Header({ className, children, ...props }: HeaderProps) {
  return (
    <header
      className={cn('sticky top-0 z-50 h-14 bg-background/80 backdrop-blur-md', className)}
      {...props}
    >
      <div className='flex h-full items-center gap-3 px-4 sm:px-6'>
        <SidebarTrigger variant='ghost' className='-ms-1 size-9 rounded-full' />
        {children}
      </div>
    </header>
  )
}
