import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Card } from '../../components/ui'
import { authApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'

const schema = z.object({ email: z.string().trim().email('Enter a valid email address') })
type Input = z.infer<typeof schema>

export function ForgotPasswordPage() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Input>({ resolver: zodResolver(schema) })
  const [sent, setSent] = useState(false)

  const onSubmit = async (data: Input) => {
    try {
      const res = await authApi.forgotPassword(data.email)
      setSent(true)
      toast.success(res.message)
    } catch (e) { toast.error(errorMessage(e)) }
  }

  return (
    <AuthShell>
      <Card className="p-7">
        <img src="/assets/logo/lifeos-logo.svg" alt="LifeOS" className="mb-6 h-9 w-auto" />
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#E1F3E9] text-[#075B43]"><Mail size={20} /></div>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Forgot Password?</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">Enter your email and we'll send a secure link to reset your password.</p>
        {sent ? (
          <div role="status" className="mt-6 rounded-xl bg-[#F0F8F3] p-4 text-xs leading-relaxed text-[#075B43]">
            <p className="font-semibold">Check your inbox</p>
            <p className="mt-1 text-[#4B7060]">If an account exists for that email, a password reset link has been sent. It expires in 1 hour.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="forgot-email" className="label">Email address</label>
              <input id="forgot-email" type="email" {...register('email')} className="input" placeholder="you@example.com" autoComplete="email" />
              {errors.email && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.email.message}</p>}
            </div>
            <Button type="submit" loading={isSubmitting} className="w-full">Send reset link</Button>
          </form>
        )}
        <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#075B43] hover:underline">
          <ArrowLeft size={14} /> Back to login
        </Link>
      </Card>
    </AuthShell>
  )
}

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#F4F8F6] p-4">
      <img src="/assets/auth/auth-background.png" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35" />
      <div className="relative z-10 w-full max-w-md">{children}</div>
    </div>
  )
}
