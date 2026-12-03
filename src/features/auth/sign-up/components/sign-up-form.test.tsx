import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, type RenderResult } from 'vitest-browser-react'
import { type Locator, userEvent } from 'vitest/browser'
import { SignUpForm } from './sign-up-form'

const FORM_MESSAGES = {
  emailEmpty: '请输入邮箱',
  passwordEmpty: '密码至少 8 位',
  confirmPasswordEmpty: '请再次输入密码',
  passwordMismatch: '两次输入的密码不一致',
} as const

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  authWithPassword: vi.fn(),
  navigate: vi.fn(),
  success: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: mocks.success } }))
// 表单从 @/lib/pb 引入校区常量，mock 中需一并提供
vi.mock('@/lib/pb', () => ({
  CAMPUSES: ['普陀校区', '闵行校区', '滴水湖校区'],
  pb: { collection: () => mocks },
}))
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useNavigate: () => mocks.navigate,
}))

describe('SignUpForm', () => {
  let screen: RenderResult
  let emailInput: Locator
  let nicknameInput: Locator
  let passwordInput: Locator
  let confirmPasswordInput: Locator
  let submitButton: Locator

  beforeEach(async () => {
    vi.clearAllMocks()

    screen = await render(<SignUpForm />)
    emailInput = screen.getByRole('textbox', { name: '邮箱' })
    nicknameInput = screen.getByRole('textbox', { name: '昵称' })
    passwordInput = screen.getByLabelText('密码', { exact: true })
    confirmPasswordInput = screen.getByLabelText('确认密码', { exact: true })
    submitButton = screen.getByRole('button', { name: '注册', exact: true })
  })

  it('renders fields and submit button', async () => {
    await expect.element(emailInput).toBeInTheDocument()
    await expect.element(nicknameInput).toBeInTheDocument()
    await expect.element(passwordInput).toBeInTheDocument()
    await expect.element(confirmPasswordInput).toBeInTheDocument()
    await expect.element(submitButton).toBeInTheDocument()
  })

  it('shows validation messages when submitting empty form', async () => {
    await userEvent.click(submitButton)

    await expect
      .element(screen.getByText(FORM_MESSAGES.emailEmpty))
      .toBeInTheDocument()
    await expect
      .element(screen.getByText(FORM_MESSAGES.passwordEmpty))
      .toBeInTheDocument()
    await expect
      .element(screen.getByText(FORM_MESSAGES.confirmPasswordEmpty))
      .toBeInTheDocument()
  })

  it('shows a mismatch error when passwords do not match', async () => {
    await userEvent.fill(emailInput, 'a@b.com')
    await userEvent.fill(nicknameInput, '测试同学')
    await userEvent.fill(passwordInput, '12345678')
    await userEvent.fill(confirmPasswordInput, '87654321')

    await userEvent.click(submitButton)
    await expect
      .element(screen.getByText(FORM_MESSAGES.passwordMismatch))
      .toBeInTheDocument()
  })

  it('disables submit until registration finishes and signs the new user in', async () => {
    let finishRegistration!: () => void
    const registration = new Promise<void>((resolve) => {
      finishRegistration = resolve
    })
    mocks.create.mockReturnValueOnce(registration)
    await userEvent.fill(emailInput, 'a@b.com')
    await userEvent.fill(nicknameInput, '测试同学')
    await userEvent.fill(passwordInput, '12345678')
    await userEvent.fill(confirmPasswordInput, '12345678')

    await userEvent.click(submitButton)
    await expect.element(submitButton).toBeDisabled()

    finishRegistration()
    await expect.element(submitButton).toBeEnabled()
    expect(mocks.authWithPassword).toHaveBeenCalledWith('a@b.com', '12345678')
    expect(mocks.navigate).toHaveBeenCalledWith({ to: '/', replace: true })
  })
})
