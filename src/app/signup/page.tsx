import { Suspense } from 'react'
import { SignupForm } from '@/components/auth/SignupForm'

export const metadata = {
  title: 'Create an account | CPRC Psalter',
  description: 'Create an account on the CPRC Psalter.',
}

export default function SignupPage() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center bg-background px-4 py-10">
      <Suspense fallback={null}>
        <SignupForm />
      </Suspense>
    </div>
  )
}
