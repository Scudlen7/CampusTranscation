import { useRef, useState } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Camera, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { CAMPUSES, pb, userAvatarUrl, type UsersRecord } from '@/lib/pb'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

const profileFormSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(1, '请输入昵称')
    .max(30, '昵称最多 30 个字符'),
  name: z.string().max(30, '姓名最多 30 个字符').optional(),
  campus: z.enum(CAMPUSES),
  phone: z
    .string()
    .max(20, '电话最多 20 个字符')
    .refine((v) => !v || /^[\d\-+ ]+$/.test(v), '电话号码格式不正确')
    .optional(),
  wechat: z.string().max(40, '微信号最多 40 个字符').optional(),
  bio: z.string().max(200, '简介最多 200 个字符').optional(),
})

type ProfileFormValues = z.infer<typeof profileFormSchema>

export function ProfileForm() {
  const qc = useQueryClient()
  const user = pb.authStore.record as UsersRecord | null
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      nickname: user?.nickname ?? '',
      name: user?.name ?? '',
      campus: (user?.campus as ProfileFormValues['campus']) ?? CAMPUSES[0],
      phone: user?.phone ?? '',
      wechat: user?.wechat ?? '',
      bio: user?.bio ?? '',
    },
  })

  async function handleAvatarUpload(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('请选择图片文件')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('头像不能超过 5MB')
      return
    }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('avatar', file)
      await pb.collection('users').update(user!.id, fd)
      qc.invalidateQueries()
      toast.success('头像已更新')
    } catch {
      toast.error('头像上传失败，请重试')
    } finally {
      setUploading(false)
    }
  }

  async function onSubmit(values: ProfileFormValues) {
    try {
      await pb.collection('users').update(user!.id, {
        nickname: values.nickname,
        name: values.name ?? '',
        campus: values.campus,
        phone: values.phone ?? '',
        wechat: values.wechat ?? '',
        bio: values.bio ?? '',
      })
      qc.invalidateQueries()
      toast.success('个人资料已保存')
    } catch {
      toast.error('保存失败，请重试')
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-6'>
        {/* 头像 */}
        <div className='flex items-center gap-4'>
          <div className='relative shrink-0'>
            <Avatar className='size-20'>
              {userAvatarUrl(user) ? (
                <AvatarImage src={userAvatarUrl(user)} alt='头像' />
              ) : null}
              <AvatarFallback className='text-xl'>
                {(user?.nickname || user?.name || 'U').slice(0, 1)}
              </AvatarFallback>
            </Avatar>
            <button
              type='button'
              onClick={() => avatarInputRef.current?.click()}
              className='absolute -end-1 -bottom-1 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow hover:opacity-90'
              aria-label='更换头像'
              disabled={uploading}
            >
              {uploading ? (
                <Loader2 className='size-3.5 animate-spin' />
              ) : (
                <Camera className='size-3.5' />
              )}
            </button>
            <input
              ref={avatarInputRef}
              type='file'
              accept='image/*'
              className='hidden'
              onChange={(e) => {
                handleAvatarUpload(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>
          <div className='grid min-w-0 gap-1 text-sm wrap-anywhere'>
            <span className='font-medium'>{user?.email}</span>
            <span className='text-muted-foreground'>
              点击相机图标更换头像（不超过 5MB）
            </span>
          </div>
        </div>

        <div className='grid gap-4 sm:grid-cols-2'>
          <FormField
            control={form.control}
            name='nickname'
            render={({ field }) => (
              <FormItem>
                <FormLabel>昵称</FormLabel>
                <FormControl>
                  <Input placeholder='展示给其他同学' {...field} />
                </FormControl>
                <FormDescription>买家和卖家都会看到这个昵称</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='name'
            render={({ field }) => (
              <FormItem>
                <FormLabel>真实姓名（选填）</FormLabel>
                <FormControl>
                  <Input placeholder='选填' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name='campus'
          render={({ field }) => (
            <FormItem>
              <FormLabel>所在校区</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger className='w-full sm:w-56'>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {CAMPUSES.map((campus) => (
                    <SelectItem key={campus} value={campus}>
                      {campus}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className='grid gap-4 sm:grid-cols-2'>
          <FormField
            control={form.control}
            name='phone'
            render={({ field }) => (
              <FormItem>
                <FormLabel>联系电话（选填）</FormLabel>
                <FormControl>
                  <Input
                    type='tel'
                    autoComplete='tel'
                    placeholder='13800000000'
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  可留空，双方也能在站内商量面交
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='wechat'
            render={({ field }) => (
              <FormItem>
                <FormLabel>微信号（选填）</FormLabel>
                <FormControl>
                  <Input placeholder='微信号' {...field} />
                </FormControl>
                <FormDescription>仅交易进行期间可见</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name='bio'
          render={({ field }) => (
            <FormItem>
              <FormLabel>个人简介（选填）</FormLabel>
              <FormControl>
                <Textarea
                  placeholder='例如：大四毕业清仓，都是自用好物，可小刀~'
                  className='resize-none'
                  rows={3}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type='submit' disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? '保存中…' : '保存修改'}
        </Button>
      </form>
    </Form>
  )
}
