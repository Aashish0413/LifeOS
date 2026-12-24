import { Outlet, Link } from 'react-router-dom'
export function AuthLayout() {
  return <main className="grid min-h-screen place-items-center bg-app p-6"><div className="w-full max-w-lg"><Link to="/dashboard" className="mb-8 flex items-center justify-center gap-2 font-semibold"><span className="grid size-9 place-items-center rounded-xl bg-ink text-white">✦</span>LifeOS</Link><Outlet /></div></main>
}
