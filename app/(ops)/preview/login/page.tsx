import type { Metadata } from 'next'
import { LoginForm } from './LoginForm'

export const metadata: Metadata = { title: { absolute: 'Log in to Elevaris' }, robots: { index: false, follow: false } }

/** Only ever sends someone on to one of our own ops pages. */
const onward = (next?: string) => (typeof next === 'string' && /^\/preview(\/(?!login)[\w/-]*)?(\?[\w=&%.-]*)?$/.test(next) ? next : '/preview')

export default function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#0C0B0E] p-5 text-white">
      <LoginForm next={onward(searchParams.next)} />
    </main>
  )
}
