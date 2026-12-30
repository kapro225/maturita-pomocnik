import { useSearch } from '@tanstack/react-router'
import { AuthLayout } from '../auth-layout'
import { UserAuthForm } from './components/user-auth-form'

export function SignIn() {
  const { redirect } = useSearch({ from: '/(auth)/sign-in' })

  return (
    <AuthLayout>
      <div className='space-y-2'>
        <h2 className='text-3xl font-[540] tracking-[-0.03em]'>Přihlas se</h2>
        <p className='text-[15px] font-[340] text-muted-foreground'>
          Přihlas se jménem a heslem, nebo si během chvilky vytvoř účet.
        </p>
      </div>
      <UserAuthForm redirectTo={redirect} />
    </AuthLayout>
  )
}
