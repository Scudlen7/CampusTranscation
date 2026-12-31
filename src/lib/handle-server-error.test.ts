import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handleServerError } from './handle-server-error'

const toastError = vi.hoisted(() => vi.fn())

vi.mock('sonner', () => ({
  toast: {
    error: toastError,
  },
}))

beforeEach(() => {
  vi.mocked(toastError).mockClear()
})

describe('handleServerError', () => {
  it('shows a generic message when the error is not recognised', () => {
    handleServerError(new Error('network'))

    expect(toastError).toHaveBeenCalledWith('操作失败，请稍后重试')
  })

  it('maps a plain object with status 204 to the no-content message', () => {
    handleServerError({ status: 204 })

    expect(toastError).toHaveBeenCalledWith('暂无内容')
  })

  it('prefers the API title when present', () => {
    handleServerError({
      response: { status: 422, data: { title: 'Validation failed' } },
    })

    expect(toastError).toHaveBeenCalledWith('Validation failed')
  })

  it('falls back to the generic message when the response has no data.title', () => {
    handleServerError({ response: { status: 500, data: {} } })

    expect(toastError).toHaveBeenCalledWith('操作失败，请稍后重试')
  })

  it('falls back to the generic message when data.title is an empty string', () => {
    handleServerError({ response: { status: 400, data: { title: '' } } })

    expect(toastError).toHaveBeenCalledWith('操作失败，请稍后重试')
  })

  it.each([
    [401, '登录已失效，请重新登录'],
    [403, '当前账号没有操作权限'],
    [404, '内容不存在或暂不可见'],
    [0, '网络连接失败，请检查网络后重试'],
  ] as const)('explains PocketBase status %i in Chinese', (status, message) => {
    handleServerError({ status })
    expect(toastError).toHaveBeenCalledWith(message)
  })

  it('logs the error to the console in development', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const err = new Error('logged')

    handleServerError(err)

    expect(log).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledWith(err)

    log.mockRestore()
  })

  it('does not log the error to the console in production', () => {
    vi.stubEnv('DEV', false)

    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const err = new Error('not logged')

    handleServerError(err)

    expect(log).not.toHaveBeenCalled()

    log.mockRestore()
  })
})
