import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ThemeSwitch } from '@/components/theme-switch'
import { Skeleton } from '@/components/ui/skeleton'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ApiError } from '@/lib/api'
import { useCreateOkruh, useOkruhy } from './hooks'

export function Dashboard() {
  const { data, isLoading } = useOkruhy()
  const createOkruh = useCreateOkruh()
  const [open, setOpen] = useState(false)
  const [nazev, setNazev] = useState('')

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!nazev.trim()) return
    createOkruh.mutate(nazev.trim(), {
      onSuccess: () => {
        setNazev('')
        setOpen(false)
      },
      onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Něco se nepovedlo'),
    })
  }

  return (
    <>
      <Header>
        <SidebarTrigger variant='outline' className='scale-125 sm:scale-100' />
        <div className='ms-auto flex items-center gap-4'>
          <ThemeSwitch />
        </div>
      </Header>

      <Main>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-4'>
          <div>
            <h1 className='text-2xl font-bold tracking-tight'>Maturitní okruhy</h1>
            <p className='text-muted-foreground'>Vyber okruh a otevři jeho otázky.</p>
          </div>
          <Button onClick={() => setOpen(true)}>
            <Plus /> Přidat okruh
          </Button>
        </div>

        {isLoading ? (
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className='h-32 rounded-xl' />
            ))}
          </div>
        ) : (
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
            {data?.map((okruh) => {
              const procento = okruh.pocet ? Math.round((okruh.umim / okruh.pocet) * 100) : 0
              return (
                <Link
                  key={okruh.id}
                  to='/okruh/$okruhId'
                  params={{ okruhId: String(okruh.id) }}
                  className='block rounded-xl transition hover:shadow-md'
                >
                  <Card className='h-full'>
                    <CardHeader>
                      <CardTitle className='text-lg'>{okruh.nazev}</CardTitle>
                    </CardHeader>
                    <CardContent className='space-y-3'>
                      <div className='flex items-center justify-between text-sm text-muted-foreground'>
                        <span>
                          Umím {okruh.umim} z {okruh.pocet}
                        </span>
                        {okruh.problem > 0 && (
                          <span className='flex items-center gap-1 text-destructive'>
                            <AlertTriangle className='size-4' />
                            {okruh.problem}
                          </span>
                        )}
                      </div>
                      <div className='h-2 w-full overflow-hidden rounded-full bg-muted'>
                        <div
                          className='h-full rounded-full bg-primary transition-all'
                          style={{ width: `${procento}%` }}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </Main>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={handleCreate}>
            <DialogHeader>
              <DialogTitle>Nový okruh</DialogTitle>
              <DialogDescription>Např. ICT1, Četba ČJ, AJ – témata.</DialogDescription>
            </DialogHeader>
            <Input
              className='my-4'
              autoFocus
              value={nazev}
              onChange={(e) => setNazev(e.target.value)}
              placeholder='Název okruhu'
            />
            <DialogFooter>
              <Button type='submit' disabled={!nazev.trim() || createOkruh.isPending}>
                Přidat
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
