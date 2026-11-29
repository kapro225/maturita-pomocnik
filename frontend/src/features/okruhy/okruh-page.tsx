import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { AlertTriangle, ArrowLeft, FileText, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Skeleton } from '@/components/ui/skeleton'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { ThemeSwitch } from '@/components/theme-switch'
import { ApiError } from '@/lib/api'
import {
  useCreateOtazka,
  useDeleteOkruh,
  useDeleteOtazka,
  useOkruhy,
  useOtazky,
  usePatchOtazka,
} from './hooks'

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Něco se nepovedlo'
}

export function OkruhPage({ okruhId }: { okruhId: number }) {
  const navigate = useNavigate()
  const { data: okruhy } = useOkruhy()
  const { data: otazky, isLoading } = useOtazky(okruhId)
  const createOtazka = useCreateOtazka(okruhId)
  const patchOtazka = usePatchOtazka(okruhId)
  const deleteOkruh = useDeleteOkruh()
  const deleteOtazka = useDeleteOtazka(okruhId)
  const [nazev, setNazev] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [otazkaKSmazani, setOtazkaKSmazani] = useState<{ id: number; nazev: string } | null>(null)

  const okruh = okruhy?.find((o) => o.id === okruhId)

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!nazev.trim()) return
    createOtazka.mutate(nazev.trim(), {
      onSuccess: () => setNazev(''),
      onError: (err) => toast.error(errorMessage(err)),
    })
  }

  function handleDeleteOtazka() {
    if (!otazkaKSmazani) return
    deleteOtazka.mutate(otazkaKSmazani.id, {
      onSuccess: () => toast.success('Otázka smazána'),
      onError: (err) => toast.error(errorMessage(err)),
    })
    setOtazkaKSmazani(null)
  }

  function handleDelete() {
    deleteOkruh.mutate(okruhId, {
      onSuccess: () => navigate({ to: '/', replace: true }),
      onError: (err) => toast.error(errorMessage(err)),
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
          <div className='space-y-1'>
            <Link
              to='/'
              className='inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground'
            >
              <ArrowLeft className='size-4' /> Okruhy
            </Link>
            <h1 className='text-2xl font-bold tracking-tight'>{okruh?.nazev ?? 'Okruh'}</h1>
            {okruh && (
              <p className='text-muted-foreground'>
                Umím {okruh.umim} z {okruh.pocet}
                {okruh.problem > 0 && ` · problémové: ${okruh.problem}`}
              </p>
            )}
          </div>
          <Button variant='outline' onClick={() => setConfirmDelete(true)}>
            <Trash2 /> Smazat okruh
          </Button>
        </div>

        {isLoading ? (
          <div className='space-y-2'>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className='h-14 rounded-lg' />
            ))}
          </div>
        ) : otazky?.length === 0 ? (
          <p className='rounded-lg border border-dashed p-6 text-center text-muted-foreground'>
            Zatím tu nejsou žádné otázky. Přidej první níže.
          </p>
        ) : (
          <ul className='space-y-2'>
            {otazky?.map((otazka) => (
              <li
                key={otazka.id}
                className='flex items-center gap-3 rounded-lg border bg-card p-3'
              >
                <Checkbox
                  checked={otazka.umim}
                  aria-label='Umím'
                  onCheckedChange={(checked) =>
                    patchOtazka.mutate({ id: otazka.id, umim: checked === true })
                  }
                />
                <Link
                  to='/otazka/$otazkaId'
                  params={{ otazkaId: String(otazka.id) }}
                  className='min-w-0 flex-1 truncate font-medium hover:underline'
                >
                  {otazka.nazev}
                </Link>
                {otazka.ma_pdf ? (
                  <FileText className='size-4 shrink-0 text-muted-foreground' aria-label='Má PDF' />
                ) : (
                  <Badge variant='outline' className='shrink-0'>
                    bez PDF
                  </Badge>
                )}
                <Button
                  size='icon'
                  variant='ghost'
                  aria-label='Smazat otázku'
                  title='Smazat otázku'
                  onClick={() => setOtazkaKSmazani({ id: otazka.id, nazev: otazka.nazev })}
                >
                  <Trash2 />
                </Button>
                <Button
                  size='icon'
                  variant={otazka.problem ? 'destructive' : 'ghost'}
                  aria-label='Problémová otázka'
                  title='Problémová otázka'
                  onClick={() =>
                    patchOtazka.mutate({ id: otazka.id, problem: !otazka.problem })
                  }
                >
                  <AlertTriangle />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleCreate} className='mt-6 flex gap-2'>
          <Input
            value={nazev}
            onChange={(e) => setNazev(e.target.value)}
            placeholder='Nová maturitní otázka'
          />
          <Button type='submit' disabled={!nazev.trim() || createOtazka.isPending}>
            <Plus /> Přidat
          </Button>
        </form>
      </Main>

      <ConfirmDialog
        open={otazkaKSmazani !== null}
        onOpenChange={(open) => !open && setOtazkaKSmazani(null)}
        title='Smazat otázku?'
        desc={`Smaže se otázka „${otazkaKSmazani?.nazev ?? ''}“ včetně jejího PDF. Tuto akci nejde vrátit.`}
        confirmText='Smazat'
        destructive
        handleConfirm={handleDeleteOtazka}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title='Smazat okruh?'
        desc='Smažou se všechny otázky v okruhu a jejich PDF. Tuto akci nejde vrátit.'
        confirmText='Smazat'
        destructive
        handleConfirm={handleDelete}
      />
    </>
  )
}
