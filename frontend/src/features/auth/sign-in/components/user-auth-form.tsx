import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Loader2, LogIn, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { api, ApiError, json } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/password-input'

interface UserAuthFormProps extends React.HTMLAttributes<HTMLFormElement> {
  redirectTo?: string
}

export function UserAuthForm({ className, redirectTo, ...props }: UserAuthFormProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()

  const isRegister = mode === 'register'

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsLoading(true)
    try {
      await api(isRegister ? '/register' : '/login', json({ username: username.trim(), password }))
      navigate({ to: redirectTo || '/', replace: true })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Něco se nepovedlo')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className={cn('grid gap-5', className)} {...props}>
      <div className='grid gap-2'>
        <Label htmlFor='username'>Jméno</Label>
        <Input
          id='username'
          autoComplete='username'
          autoFocus
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder='např. karel'
        />
      </div>
      <div className='grid gap-2'>
        <Label htmlFor='password'>Heslo</Label>
        <PasswordInput
          id='password'
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          placeholder={isRegister ? 'alespoň 6 znaků' : '••••••••'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <Button className='mt-1 h-11 w-full' disabled={isLoading || !username.trim() || !password}>
        {isLoading ? (
          <Loader2 className='animate-spin' />
        ) : isRegister ? (
          <UserPlus />
        ) : (
          <LogIn />
        )}
        {isRegister ? 'Vytvořit účet' : 'Přihlásit'}
      </Button>
      <button
        type='button'
        className='mx-auto text-[13px] font-semibold text-muted-foreground underline decoration-1 underline-offset-4 hover:text-foreground'
        onClick={() => setMode(isRegister ? 'login' : 'register')}
      >
        {isRegister ? 'Už mám účet, přihlásit se' : 'Nemám účet, zaregistrovat se'}
      </button>
    </form>
  )
}
