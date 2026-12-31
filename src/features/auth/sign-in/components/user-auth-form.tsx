import { useState } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from '@tanstack/react-router'
import { Loader2, LogIn } from 'lucide-react'
import { ClientResponseError } from 'pocketbase'
import { toast } from 'sonner'
import { pb } from '@/lib/pb'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'

const formSchema = z.object({
  email: z.email({
    error: (iss) => (iss.input === '' ? '请输入邮箱' : '邮箱格式不正确'),
  }),
  password: z.string().min(1, '请输入密码'),
})

interface UserAuthFormProps extends React.HTMLAttributes<HTMLFormElement> {
  redirectTo?: string
}

export function UserAuthForm({
  className,
  redirectTo,
  ...props
}: UserAuthFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  async function onSubmit(data: z.infer<typeof formSchema>) {
    if (isLoading) return
    setIsLoading(true)
    try {
      const authData = await pb
        .collection('users')
        .authWithPassword(data.email, data.password)

      const targetPath =
        authData.record.isAdmin === true ? '/admin' : redirectTo || '/'
      await navigate({ href: targetPath, replace: true })
    } catch (error) {
      toast.error(
        error instanceof ClientResponseError && error.status === 400
          ? '邮箱或密码错误，请重试'
          : '暂时无法连接集市，请检查网络或本地服务'
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className={cn('grid gap-3', className)}
        {...props}
      >
        <FormField
          control={form.control}
          name='email'
          render={({ field }) => (
            <FormItem>
              <FormLabel>邮箱</FormLabel>
              <FormControl>
                <Input
                  inputMode='email'
                  autoComplete='username'
                  placeholder='name@campus.test'
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='password'
          render={({ field }) => (
            <FormItem className='relative'>
              <FormLabel>密码</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete='current-password'
                  placeholder='请输入密码'
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type='submit' className='mt-2' disabled={isLoading}>
          {isLoading ? <Loader2 className='animate-spin' /> : <LogIn />}
          登录
        </Button>
        {import.meta.env.DEV && import.meta.env.VITE_CAMPUS_DEMO === '1' && (
          <fieldset className='grid grid-cols-3 gap-1.5 border-t pt-4'>
            <legend className='mx-auto px-3 text-sm text-muted-foreground'>
              本地演示 · 重启后重置
            </legend>
            {(['买家', '卖家', '管理'] as const).map((role) => (
              <Button
                key={role}
                type='button'
                variant='secondary'
                className='px-1 text-[13px]'
                disabled={isLoading}
                onClick={() =>
                  onSubmit({
                    email:
                      role === '买家'
                        ? 'demo@campus.test'
                        : role === '卖家'
                          ? 'xiaoyu@campus.test'
                          : 'admin@campus.test',
                    password: 'Test123456!',
                  })
                }
              >
                {role}体验
              </Button>
            ))}
          </fieldset>
        )}
      </form>
    </Form>
  )
}
