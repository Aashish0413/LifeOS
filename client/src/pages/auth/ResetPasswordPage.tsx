import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, LockKeyhole } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Card } from '../../components/ui'
import { authApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'

const schema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})
type Input = z.infer<typeof schema>

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [show, setShow] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Input>({
    resolver: zodResolver(schema),
    defaultValues: { token: params.get('token') ?? '' },
  })

  const onSubmit = async (data: Input) => {
    try {
      await authApi.resetPassword(data.token, data.password)
      toast.success('Password updated. Please sign in.')
      navigate('/login')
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
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="label">Reset token</label>
            <input {...register('token')} className="input" placeholder="Paste your reset token" />
            {errors.token && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.token.message}</p>}
          </div>
          <div>
            <label className="label">New password</label>
            <div className="relative">
              <input type={show ? 'text' : 'password'} {...register('password')} className="input pr-12" placeholder="At least 6 characters" />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#075B43]">{show ? 'Hide' : 'Show'}</button>
            </div>
            {errors.password && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.password.message}</p>}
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
