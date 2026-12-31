import { toast } from 'sonner'

const messages: Record<number, string> = {
  0: '网络连接失败，请检查网络后重试',
  204: '暂无内容',
  401: '登录已失效，请重新登录',
  403: '当前账号没有操作权限',
  404: '内容不存在或暂不可见',
}

export function handleServerError(error: unknown) {
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.log(error)
  }

  const { status, response } = (error ?? {}) as {
    status?: number
    response?: { data?: { title?: unknown } }
  }
  const title = response?.data?.title
  toast.error(
    typeof title === 'string' && title.trim()
      ? title
      : (messages[Number(status)] ?? '操作失败，请稍后重试')
  )
}
