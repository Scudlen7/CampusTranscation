import { Link } from '@tanstack/react-router'
import { Logo } from '@/assets/logo'
import './auth-layout.css'

type AuthLayoutProps = {
  mode: 'sign-in' | 'sign-up'
  children: React.ReactNode
}

export function AuthLayout({ mode, children }: AuthLayoutProps) {
  const isSignIn = mode === 'sign-in'

  return (
    <main className='grid min-h-svh bg-background lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)]'>
      <div className='flex items-center justify-center px-6 py-9 sm:px-12 lg:py-12'>
        <div className='w-full max-w-sm'>
          <div className='mb-7 flex items-center gap-3 text-sm font-semibold'>
            <div className='grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-200'>
              <Logo aria-hidden='true' />
            </div>
            校园集市
          </div>
          <div className='mb-7 space-y-2'>
            <h1 className='text-3xl leading-tight font-semibold tracking-tight sm:text-4xl'>
              {isSignIn ? '登录' : '注册账号'}
            </h1>
            <p className='text-sm leading-relaxed text-muted-foreground'>
              {isSignIn
                ? '输入邮箱和密码登录校园集市。'
                : '填写以下信息，加入校园集市。'}
            </p>
          </div>
          <div className='auth-form'>{children}</div>
          <p className='mt-5 flex flex-wrap items-baseline gap-x-1 text-sm text-muted-foreground'>
            {isSignIn ? '还没有账号？' : '已有账号？'}
            <Link
              to={isSignIn ? '/sign-up' : '/sign-in'}
              className='rounded-sm font-semibold text-blue-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 dark:text-blue-300'
            >
              {isSignIn ? '去注册' : '去登录'}
            </Link>
          </p>
        </div>
      </div>
      <aside className='auth-showcase relative isolate hidden items-end overflow-hidden rounded-[1.75rem] bg-slate-950 p-10 text-white lg:m-3 lg:ms-0 lg:flex xl:p-14'>
        <div>
          <p className='mb-4 flex items-center gap-3 text-sm font-medium tracking-wide text-sky-100 before:h-px before:w-6 before:bg-sky-200/70'>
            校内二手交易
          </p>
          <h2 className='text-[clamp(2.25rem,3.8vw,4.25rem)] leading-[1.16] font-semibold tracking-tight'>
            让闲置好物
            <br />
            在校园里流转
          </h2>
        </div>
      </aside>
    </main>
  )
}
