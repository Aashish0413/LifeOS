import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, ArrowRight, CheckCircle2, Sparkles, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../components/ui'
import { useAuthStore } from '../../store/useAuthStore'
import { errorMessage } from '../../services/api'

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean(),
})
type LoginInput = z.infer<typeof loginSchema>

interface LoginState {
  from?: { pathname?: string; search?: string }
  registered?: boolean
  reset?: boolean
  expired?: boolean
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state ?? {}) as LoginState
  const login = useAuthStore((s) => s.login)
  const [showPassword, setShowPassword] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: false },
  })

  const onSubmit = async (data: LoginInput) => {
    try {
      await login(data.email, data.password, data.rememberMe)
      const target = state.from?.pathname && state.from.pathname !== '/login'
        ? `${state.from.pathname}${state.from.search ?? ''}`
        : '/dashboard'
      toast.success('Welcome back to LifeOS')
      navigate(target, { replace: true })
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <div className="grid min-h-screen bg-[#F4F8F6] lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-[#E1F3E9] via-[#D2EBDD] to-[#0D9568] p-12 lg:flex">
        <img src="/assets/auth/auth-background.png" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60" />
        <div className="relative z-10 flex items-center gap-3">
          <img src="/assets/logo/lifeos-logo.svg" alt="LifeOS" className="h-11 w-auto" />
        </div>
        <div className="relative z-10 my-auto max-w-md">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1.5 text-[11px] font-semibold text-[#075B43] backdrop-blur">
            <Sparkles size={13} /> Your personal operating system
          </div>
          <h1 className="mt-5 text-[42px] font-extrabold leading-[1.12] tracking-[-0.04em] text-[#064E3B]">
            Dream Big.<br />Achieve More.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#2E5B49]">
            One calm space for your schedule, tasks, habits, goals, notes, and personal finances.
            Build consistency, see your progress, and make every day count.
          </p>
          <div className="mt-7 flex flex-wrap gap-2">
            {['Focus. Plan. Achieve.', 'Build better habits', 'Track real progress'].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 text-[11px] font-semibold text-[#075B43]">
                <CheckCircle2 size={13} /> {item}
              </span>
            ))}
          </div>
        </div>
        <img src="/assets/auth/login-illustration.png" alt="LifeOS mountains and growth illustration" className="relative z-10 mx-auto w-full max-w-[520px] object-contain" />
      </div>

      <div className="flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 lg:hidden">
            <img src="/assets/logo/lifeos-logo.svg" alt="LifeOS" className="h-10 w-auto" />
          </div>
          <h2 className="text-[28px] font-extrabold tracking-[-0.03em] text-[var(--ink)]">Welcome Back</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">Sign in to your personal workspace</p>

          {state.registered && (
            <div role="status" className="mt-5 rounded-xl border border-[#CDE7D9] bg-[#F0F8F3] px-4 py-3 text-xs font-medium text-[#075B43]">
              Account created successfully. Sign in to continue.
            </div>
          )}
          {state.reset && (
            <div role="status" className="mt-5 rounded-xl border border-[#CDE7D9] bg-[#F0F8F3] px-4 py-3 text-xs font-medium text-[#075B43]">
              Your password has been updated. Sign in with your new password.
            </div>
          )}
          {(state.expired || new URLSearchParams(location.search).get('reason') === 'expired') && (
            <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-[#F3D6A4] bg-[#FFF8EC] px-4 py-3 text-xs font-medium text-[#9A5B00]">
              <ShieldAlert size={15} className="mt-0.5 shrink-0" /> Your session expired. Please sign in again.
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="label">Email address</label>
              <input id="login-email" type="email" {...register('email')} placeholder="you@example.com" className="input" autoComplete="email" />
              {errors.email && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.email.message}</p>}
            </div>
            <div>
              <label htmlFor="login-password" className="label">Password</label>
              <div className="relative">
                <input id="login-password" type={showPassword ? 'text' : 'password'} {...register('password')} placeholder="Enter your password" className="input pr-10" autoComplete="current-password" />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.password.message}</p>}
            </div>
            <div className="flex items-center justify-between text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-[var(--muted)]">
                <input type="checkbox" {...register('rememberMe')} className="h-4 w-4 rounded border-[var(--border)] accent-[#075B43]" />
                Remember me
              </label>
              <Link to="/forgot-password" className="font-semibold text-[#075B43] hover:underline">Forgot password?</Link>
            </div>
            <Button type="submit" loading={isSubmitting} className="w-full py-3">
              Sign in <ArrowRight size={15} />
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-[var(--muted)]">
            New to LifeOS? <Link to="/register" className="font-semibold text-[#075B43] hover:underline">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
