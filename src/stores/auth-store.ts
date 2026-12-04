import { create } from 'zustand'
import { pb, type UsersRecord } from '@/lib/pb'

interface AuthUser {
  id: string
  email: string
  name: string
  nickname: string
  campus: string
  avatar: string
  isAdmin: boolean
  marketRestricted: boolean
  muteWishMatch: boolean
  muteOrderUpdate: boolean
}

interface AuthState {
  auth: {
    user: AuthUser | null
    accessToken: string
    setUser: (user: AuthUser | null) => void
    setAccessToken: (accessToken: string) => void
    reset: () => void
  }
}

function toAuthUser(record: unknown): AuthUser | null {
  const r = record as UsersRecord | null | undefined
  if (!r) return null
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    nickname: r.nickname,
    campus: r.campus,
    avatar: r.avatar,
    isAdmin: r.isAdmin === true,
    marketRestricted: r.marketRestricted === true,
    muteWishMatch: r.muteWishMatch === true,
    muteOrderUpdate: r.muteOrderUpdate === true,
  }
}

function syncFromPb(set: (fn: (state: AuthState) => AuthState) => void) {
  set((state) => ({
    ...state,
    auth: {
      ...state.auth,
      user: toAuthUser(pb.authStore.record),
      accessToken: pb.authStore.token ?? '',
    },
  }))
}

export const useAuthStore = create<AuthState>()((set) => {
  // 订阅 PocketBase authStore（登录/登出/token 刷新时自动同步）
  pb.authStore.onChange(() => syncFromPb(set))

  // 初始化：从 localStorage 恢复的会话
  const initialUser = toAuthUser(pb.authStore.record)

  return {
    auth: {
      user: initialUser,
      accessToken: pb.authStore.token ?? '',
      setUser: (user) =>
        set((state) => ({ ...state, auth: { ...state.auth, user } })),
      setAccessToken: (accessToken) =>
        set((state) => ({ ...state, auth: { ...state.auth, accessToken } })),
      reset: () => {
        pb.authStore.clear()
        set((state) => ({
          ...state,
          auth: { ...state.auth, user: null, accessToken: '' },
        }))
      },
    },
  }
})
