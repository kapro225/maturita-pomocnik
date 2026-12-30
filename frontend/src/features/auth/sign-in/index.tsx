import { useSearch } from '@tanstack/react-router'
import { AuthLayout } from '../auth-layout'
import { UserAuthForm } from './components/user-auth-form'

export function SignIn() {
  const { redirect } = useSearch({ from: '/(auth)/sign-in' })

  return (
    <AuthLayout>
      <div className='space-y-2'>
        <h2 className='text-[32px] leading-tight font-semibold tracking-[-0.04em]'>Přihlas se</h2>
        <p className='text-[15px] leading-snug text-muted-foreground'>
          Přihlas se jménem a heslem, nebo si během chvilky vytvoř účet.
        </p>
      </div>
      <UserAuthForm redirectTo={redirect} />
    </AuthLayout>
  )
}
