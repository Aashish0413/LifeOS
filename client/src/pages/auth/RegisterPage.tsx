import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../components/ui'
import { useAuthStore } from '../../store/useAuthStore'
import { errorMessage } from '../../services/api'

const schema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})
type Input = z.infer<typeof schema>

export function RegisterPage() {
  const navigate = useNavigate()
  const registerUser = useAuthStore((s) => s.register)
  const [show, setShow] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Input>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: Input) => {
    try {
      await registerUser(data.email, data.password, data.fullName)
      toast.success('Welcome to LifeOS!')
      navigate('/dashboard', { replace: true })
    } catch (e) { toast.error(errorMessage(e)) }
  }

  return (
    <div className="grid min-h-screen bg-[#F4F8F6] lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-[#E1F3E9] to-[#0D9568] p-12 lg:flex">
        <img src="/assets/auth/auth-background.png" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60" />
        <img src="/assets/logo/lifeos-logo-white.svg" alt="LifeOS" className="relative z-10 h-10 w-auto" />
        <div className="relative z-10 my-auto">
          <h1 className="text-[40px] font-extrabold leading-tight tracking-[-0.04em] text-[#064E3B]">Dream Big.<br />Achieve More.</h1>
          <p className="mt-3 max-w-sm text-sm text-[#2E5B49]">A calmer, more intentional way to organize every part of your personal life.</p>
        </div>
        <img src="/assets/auth/login-illustration.png" alt="" className="relative z-10 mx-auto w-full max-w-[460px] object-contain" />
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">
          <img src="/assets/logo/lifeos-logo.svg" alt="LifeOS" className="mb-6 h-9 w-auto lg:hidden" />
          <h2 className="text-[28px] font-extrabold tracking-tight">Create Your Account</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">Your personal records stay private and isolated.</p>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-4">
            <div>
              <label className="label">Full name</label>
              <input {...register('fullName')} className="input" placeholder="Your name" />
              {errors.fullName && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.fullName.message}</p>}
            </div>
            <div>
              <label className="label">Email address</label>
              <input type="email" {...register('email')} className="input" placeholder="you@example.com" />
              {errors.email && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input type={show ? 'text' : 'password'} {...register('password')} className="input pr-12" placeholder="At least 6 characters" />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#075B43]">{show ? 'Hide' : 'Show'}</button>
              </div>
              {errors.password && <p className="mt-1 text-[11px] text-[#DC2626]">{errors.password.message}</p>}
            </div>
            <Button type="submit" loading={isSubmitting} className="w-full py-3">Create account <ArrowRight size={15} /></Button>
          </form>
          <p className="mt-6 text-center text-xs text-[var(--muted)]">Already have an account? <Link to="/login" className="font-semibold text-[#075B43] hover:underline">Sign in</Link></p>
        </div>
      </div>
    </div>
  )
}
