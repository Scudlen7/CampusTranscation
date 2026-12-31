import { Link } from '@tanstack/react-router'
import smallScene from '@/assets/campus-768.webp'
import campus from '@/assets/campus.webp'
import { Logo } from '@/assets/logo'
import { usePageTitle } from '@/hooks/use-page-title'
import './auth-layout.css'
import exchange from './exchange.webp'

type AuthLayoutProps = {
  mode: 'sign-in' | 'sign-up'
  redirectTo?: string
  children: React.ReactNode
}

export function AuthLayout({ mode, redirectTo, children }: AuthLayoutProps) {
  const isSignIn = mode === 'sign-in'
  usePageTitle(isSignIn ? '登录' : '注册')
  return (
    <main className='mx-auto grid min-h-svh max-w-400 grid-rows-[auto_1fr] bg-card lg:grid-cols-[1fr_1.04fr] lg:grid-rows-1'>
      <picture className='order-first block overflow-hidden lg:order-last lg:m-4 lg:ms-0 lg:rounded-2xl'>
        <source media='(max-width: 639px)' srcSet={smallScene} />
        <source media='(max-width: 1023px)' srcSet={campus} />
        <img
          src={exchange}
          width={1024}
          height={1280}
          alt=''
          fetchPriority='high'
          className='h-32 w-full object-cover object-right sm:h-48 lg:h-full lg:max-h-[calc(100svh-2rem)] lg:min-h-full lg:object-center'
        />
      </picture>
      <div className='flex items-center justify-center px-6 py-8 sm:p-10'>
        <div className='w-full max-w-96'>
          <div className='mb-8 flex items-center gap-2 text-xl font-bold lg:mb-14'>
            <Logo /> 校园集市
          </div>
          <h1 className='text-[1.875rem] font-bold'>
            {isSignIn ? '欢迎回来' : '注册账号'}
          </h1>
          <p className='mt-2 mb-7 text-[15px] leading-relaxed text-muted-foreground'>
            {isSignIn
              ? '登录后，看看同学们最近在转让什么。'
              : '选好常用校区，方便和同学约个地方见面。'}
          </p>
          <div className='auth-form'>{children}</div>
          <p className='mt-6 flex items-center justify-center gap-1 text-sm text-muted-foreground'>
            {isSignIn ? '还没有账号？' : '已有账号？'}
            <Link
              to={isSignIn ? '/sign-up' : '/sign-in'}
              search={{ redirect: redirectTo }}
              className='rounded-sm py-1 font-semibold text-primary hover:underline'
            >
              {isSignIn ? '去注册' : '去登录'}
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}
