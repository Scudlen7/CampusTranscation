import { Link } from '@tanstack/react-router'
import { Logo } from '@/assets/logo'
import { Button } from '@/components/ui/button'
import { Main } from '@/components/layout/main'

const messages = {
  401: ['请先登录', '登录校园集市后就能访问这个页面。'],
  403: ['没有访问权限', '当前账号无法访问这个页面。请确认账号是否正确。'],
  404: ['页面不存在', '链接可能有误，或内容已经被删除。'],
  500: ['页面加载失败', '请刷新页面重试。如果问题持续出现，请稍后再来。'],
  503: ['系统维护中', '校园集市暂时无法访问，请稍后再试。'],
}

function ErrorPage({ code }: { code: keyof typeof messages }) {
  const [title, description] = messages[code]
  return (
    <Main
      pageTitle={title}
      className='grid min-h-[80svh] content-center justify-items-center gap-4 text-center'
    >
      <Logo className='size-14' />
      <p className='text-sm font-semibold text-primary'>校园集市 · {code}</p>
      <h1 className='text-3xl font-bold'>{title}</h1>
      <p className='max-w-sm text-sm leading-6 text-muted-foreground'>
        {description}
      </p>
      <div className='mt-3 flex flex-wrap justify-center gap-3'>
        {code >= 500 ? (
          <Button variant='outline' onClick={() => location.reload()}>
            重新加载
          </Button>
        ) : (
          window.history.state?.__TSR_index > 0 && (
            <Button variant='outline' onClick={() => window.history.back()}>
              返回上一页
            </Button>
          )
        )}
        <Button asChild>
          <Link to={code === 401 ? '/sign-in' : '/'}>
            {code === 401 ? '去登录' : '回到首页'}
          </Link>
        </Button>
      </div>
    </Main>
  )
}

export function UnauthorisedError() {
  return <ErrorPage code={401} />
}
export function ForbiddenError() {
  return <ErrorPage code={403} />
}
export function NotFoundError() {
  return <ErrorPage code={404} />
}
export function GeneralError() {
  return <ErrorPage code={500} />
}
export function MaintenanceError() {
  return <ErrorPage code={503} />
}
