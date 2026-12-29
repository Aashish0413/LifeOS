import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Card } from '../../components/ui'
import { authApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { strongPasswordSchema } from './passwordRules'

const schema = z
  .object({
    token: z.string().min(1, 'Reset link is missing or invalid'),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
type Input = z.infer<typeof schema>

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [show, setShow] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Input>({
    resolver: zodResolver(schema),
    defaultValues: { token: params.get('token') ?? '' },
  })

  const onSubmit = async (data: Input) => {
    try {
      const res = await authApi.resetPassword(data.token, data.password, data.confirmPassword)
      toast.success(res.message)
      navigate('/login', { replace: true, state: { reset: true } })
    } catch (e) { toast.error(errorMessage(e)) }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#F4F8F6] p-4">
      <img src="/assets/auth/auth-background.png" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35" />
      <Card className="relative z-10 w-full max-w-md p-7">
        <img src="/assets/logo/lifeos-logo.svg" alt="LifeOS" className="mb-6 h-9 w-auto" />
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#E1F3E9] text-[#075B43]"><LockKeyhole size={20} /></div>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Reset Password</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">Choose a new password for your LifeOS account.</p>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <input type="hidden" {...register('token')} />
          {!params.get('token') && <p className="text-[11px] text-[#DC2626]">Open this page using the link from your password reset email.</p>}
          <div>
            <label htmlFor="reset-password" className="label">New password</label>
            <div className="relative">
              <input id="reset-password" type={show ? 'text' : 'password'} {...register('password')} className="input pr-10" placeholder="Create a strong password" autoComplete="new-password" />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[var(--muted)]">8+ characters with uppercase, lowercase, number, and special character.</p>
            {errors.password && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.password.message}</p>}
          </div>
          <div>
            <label htmlFor="reset-confirm" className="label">Confirm new password</label>
            <div className="relative">
              <input id="reset-confirm" type={showConfirm ? 'text' : 'password'} {...register('confirmPassword')} className="input pr-10" placeholder="Re-enter your new password" autoComplete="new-password" />
              <button type="button" onClick={() => setShowConfirm((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-label={showConfirm ? 'Hide password' : 'Show password'}>
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.confirmPassword && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.confirmPassword.message}</p>}
          </div>
          <Button type="submit" loading={isSubmitting} className="w-full">Update password</Button>
        </form>
        <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#075B43] hover:underline">
          <ArrowLeft size={14} /> Back to login
        </Link>
      </Card>
    </div>
  )
}
