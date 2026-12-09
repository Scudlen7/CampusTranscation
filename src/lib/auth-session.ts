import { getTokenPayload } from 'pocketbase'
import { clearAuthSession } from '@/stores/auth-store'
import { pb } from './pb'

function sessionExpiresAt() {
  const { exp, refreshable } = getTokenPayload(pb.authStore.token)
  return refreshable === false && Number.isFinite(exp) ? exp * 1000 : 0
}

export function hasActiveSession() {
  return !!pb.authStore.record && sessionExpiresAt() > Date.now()
}

export function watchSessionExpiration() {
  let timer: number | undefined

  function scheduleCheck() {
    window.clearTimeout(timer)
    if (pb.authStore.token) {
      const remaining = sessionExpiresAt() - Date.now()
      timer = window.setTimeout(check, Math.min(remaining, 2 ** 31 - 1))
    }
  }

  function check() {
    // 过期时连 zustand 里的 user 一起清掉，否则侧边栏/菜单还挂着已失效的账号
    if (pb.authStore.token && !hasActiveSession()) clearAuthSession()
    else scheduleCheck()
  }

  const unsubscribe = pb.authStore.onChange(scheduleCheck)
  window.addEventListener('focus', check)
  window.addEventListener('pageshow', check)
  document.addEventListener('visibilitychange', check)
  check()

  return () => {
    unsubscribe()
    window.clearTimeout(timer)
    window.removeEventListener('focus', check)
    window.removeEventListener('pageshow', check)
    document.removeEventListener('visibilitychange', check)
  }
}
