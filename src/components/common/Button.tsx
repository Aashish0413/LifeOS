import type { ButtonHTMLAttributes, ReactNode } from 'react'
type Props = ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode; variant?: 'primary' | 'secondary' }
export function Button({ children, variant = 'primary', className = '', ...props }: Props) {
  return <button className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${variant === 'primary' ? 'bg-[#34483a] text-white hover:bg-[#26372b]' : 'border border-[#e3e9e1] bg-white text-[#344239] hover:bg-[#f4f6f2]'} ${className}`} {...props}>{children}</button>
}
