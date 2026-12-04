import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import {
  CAMPUSES,
  pb,
  pbFileUrl,
  formatPrice,
  ITEM_CONDITIONS,
  type ExpandItemSeller,
} from '@/lib/pb'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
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
import { useCategories } from '@/features/market/api'

const MAX_IMAGES = 9
const MAX_SIZE = 5 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const formSchema = z.object({
  title: z.string().min(2, '标题至少 2 个字').max(60, '标题最多 60 个字'),
  description: z
    .string()
    .min(5, '描述至少 5 个字')
    .max(2000, '描述最多 2000 个字'),
  category: z.string().min(1, '请选择分类'),
  price: z
    .string()
    .min(1, '请输入售价')
    .refine(
      (v) => Number.isFinite(Number(v)) && Number(v) > 0,
      '请输入大于 0 的售价'
    ),
  originalPrice: z
    .string()
    .optional()
    .refine(
      (v) => !v || (Number.isFinite(Number(v)) && Number(v) >= 0),
      '请输入有效价格'
    ),
  condition: z.string().min(1, '请选择成色'),
  campus: z
    .string()
    .refine(
      (value) => CAMPUSES.some((campus) => campus === value),
      '请选择所在校区'
    ),
  location: z.string().max(100, '位置最多 100 个字符').optional(),
})

type ItemFormValues = z.infer<typeof formSchema>

/** 根据原价计算推荐售价区间（原价的 4–6 折，保留 1 位小数） */
function getRecommendedRange(originalPrice: string) {
  const n = Number(originalPrice)
  if (!originalPrice || !Number.isFinite(n) || n <= 0) return null
  const round = (v: number) => Math.round(v * 10) / 10
  return { min: round(n * 0.4), max: round(n * 0.6) }
}

export function ItemForm({
  itemId,
  prefillTitle,
  prefillCategory,
}: {
  itemId?: string
  prefillTitle?: string
  prefillCategory?: string
}) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.auth.user)
  const isEdit = !!itemId
  const restrictedCreate = !isEdit && user?.marketRestricted === true
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrls = useRef(new Set<string>())

  const { data: categories } = useCategories()

  // 编辑模式：加载已有商品
  const [existingItem, setExistingItem] = useState<ExpandItemSeller | null>(
    null
  )
  const [loadingItem, setLoadingItem] = useState(isEdit)

  // 已有图片（编辑模式，文件名列表，可删除）
  const [keptImages, setKeptImages] = useState<string[]>([])
  const [newImages, setNewImages] = useState<{ file: File; url: string }[]>([])
  const [submitting, setSubmitting] = useState(false)

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: prefillTitle ?? '',
      description: '',
      category: prefillCategory ?? '',
      price: '',
      originalPrice: '',
      condition: '',
      campus: CAMPUSES.find((campus) => campus === user?.campus) ?? '',
      location: '',
    },
  })

  useEffect(() => {
    if (!itemId) return
    let cancelled = false
    pb.collection('items')
      .getOne<ExpandItemSeller>(itemId)
      .then((item) => {
        if (cancelled) return
        if (item.seller !== pb.authStore.record?.id) {
          toast.error('只有卖家可以编辑这件商品')
          navigate({ to: '/items/$id', params: { id: itemId }, replace: true })
          return
        }
        setExistingItem(item)
        setKeptImages(item.images ?? [])
        form.reset({
          title: item.title,
          description: item.description,
          category: item.category,
          price: String(item.price),
          originalPrice: item.originalPrice ? String(item.originalPrice) : '',
          condition: item.condition,
          campus:
            item.campus ||
            CAMPUSES.find((campus) => campus === pb.authStore.record?.campus) ||
            '',
          location: item.location ?? '',
        })
      })
      .catch(() => {
        if (cancelled) return
        toast.error('商品加载失败，可能已被删除')
        navigate({ to: '/my/items' })
      })
      .finally(() => {
        if (!cancelled) setLoadingItem(false)
      })
    return () => {
      cancelled = true
    }
  }, [itemId, form, navigate])

  const totalImages = keptImages.length + newImages.length

  // 原价填写后给出推荐售价区间
  const originalPriceValue =
    useWatch({ control: form.control, name: 'originalPrice' }) ?? ''
  const priceValue = useWatch({ control: form.control, name: 'price' }) ?? ''
  const recommended = getRecommendedRange(originalPriceValue)
  const priceNum = Number(priceValue)
  const priceOutOfOriginal =
    recommended &&
    priceValue &&
    Number.isFinite(priceNum) &&
    priceNum > Number(originalPriceValue)

  useEffect(() => {
    const urls = previewUrls.current
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  function handleAddFiles(files: FileList | null) {
    if (!files) return
    const incoming = Array.from(files).filter(
      (f) => IMAGE_TYPES.includes(f.type) && f.size <= MAX_SIZE
    )
    const invalid = Array.from(files).length - incoming.length
    if (invalid > 0) {
      toast.warning('请上传不超过 5MB 的 JPG、PNG 或 WebP 图片')
    }
    const room = MAX_IMAGES - totalImages
    if (incoming.length > room) toast.warning(`最多上传 ${MAX_IMAGES} 张图片`)
    const added = incoming.slice(0, room).map((file) => {
      const url = URL.createObjectURL(file)
      previewUrls.current.add(url)
      return { file, url }
    })
    setNewImages((prev) => [...prev, ...added])
  }

  async function onSubmit(values: ItemFormValues) {
    if (restrictedCreate || submitting) return
    if (totalImages === 0) {
      toast.error('请至少上传一张商品图片')
      return
    }
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('title', values.title)
      fd.append('description', values.description)
      fd.append('category', values.category)
      fd.append('price', values.price)
      fd.append('originalPrice', values.originalPrice || '0')
      fd.append('condition', values.condition)
      fd.append('campus', values.campus)
      fd.append('location', values.location || '')

      if (isEdit) {
        for (const name of existingItem?.images ?? []) {
          if (!keptImages.includes(name)) fd.append('images-', name)
        }
        newImages.forEach(({ file }) => fd.append('images+', file))
        await pb.collection('items').update(itemId as string, fd)
        qc.invalidateQueries({ queryKey: ['item', itemId] })
        toast.success('商品已更新')
        navigate({ to: '/items/$id', params: { id: itemId as string } })
      } else {
        newImages.forEach(({ file }) => fd.append('images', file))
        fd.append('seller', pb.authStore.record?.id as string)
        fd.append('status', 'on_sale')
        const created = await pb.collection('items').create(fd)
        toast.success('发布成功！')
        navigate({ to: '/items/$id', params: { id: created.id } })
      }
      qc.invalidateQueries({ queryKey: ['my-items'] })
      qc.invalidateQueries({ queryKey: ['market-items'] })
    } catch (err: unknown) {
      if (pb.authStore.record?.marketRestricted && !isEdit) {
        toast.error('你的账号当前处于交易受限状态，暂时无法发布商品')
      } else {
        const msg = String((err as { message?: string })?.message ?? '')
        if (msg.includes('seller') || msg.includes('status')) {
          toast.error('发布失败：登录状态异常，请重新登录后重试')
        } else {
          toast.error(isEdit ? '更新失败，请重试' : '发布失败，请重试')
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingItem) {
    return (
      <div className='flex justify-center py-24'>
        <Loader2 className='size-8 animate-spin text-muted-foreground' />
      </div>
    )
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className='mx-auto grid w-full max-w-2xl gap-6'
      >
        <Card className='gap-4'>
          <CardHeader>
            <CardTitle>{isEdit ? '编辑商品' : '发布二手商品'}</CardTitle>
            <CardDescription>
              {isEdit
                ? '修改商品信息后保存'
                : '填写商品信息，上传实物照片更容易卖出哦'}
            </CardDescription>
          </CardHeader>
          <CardContent className='grid gap-4'>
            <FormField
              control={form.control}
              name='title'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>标题</FormLabel>
                  <FormControl>
                    <Input
                      placeholder='例如：考研数学复习全书 2026版'
                      maxLength={60}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name='description'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>描述</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder='描述一下使用时长、成色细节、出售原因、是否可小刀等'
                      rows={5}
                      maxLength={2000}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className='grid gap-4 sm:grid-cols-2'>
              <FormField
                control={form.control}
                name='category'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>分类</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className='w-full'>
                          <SelectValue placeholder='选择分类' />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {categories?.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name='condition'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>成色</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className='w-full'>
                          <SelectValue placeholder='选择成色' />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ITEM_CONDITIONS.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className='grid gap-4 sm:grid-cols-2'>
              <FormField
                control={form.control}
                name='campus'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>所在校区</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className='w-full'>
                          <SelectValue placeholder='选择校区' />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CAMPUSES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='location'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>交易位置（选填）</FormLabel>
                    <FormControl>
                      <Input
                        placeholder='例如：中北5舍 / 秋林阁食堂门口'
                        maxLength={100}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className='grid gap-4 sm:grid-cols-2'>
              <FormField
                control={form.control}
                name='price'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>售价（¥）</FormLabel>
                    <FormControl>
                      <Input placeholder='35' inputMode='decimal' {...field} />
                    </FormControl>
                    {recommended && (
                      <div
                        role='status'
                        className='rounded-md border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs text-foreground'
                      >
                        <span className='font-medium text-primary'>
                          推荐售价 {formatPrice(recommended.min)} –{' '}
                          {formatPrice(recommended.max)}
                        </span>
                        <span className='text-muted-foreground'>
                          {' '}
                          （原价的 4–6 折，校园二手更容易出手）
                        </span>
                      </div>
                    )}
                    {priceOutOfOriginal && (
                      <p className='text-xs text-destructive'>
                        售价高于原价，请确认是否填写有误
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='originalPrice'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>原价（选填）</FormLabel>
                    <FormControl>
                      <Input placeholder='98' inputMode='decimal' {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* 图片上传 */}
            <div className='grid gap-2'>
              <div className='flex items-center justify-between'>
                <FormLabel className='mb-0'>商品图片</FormLabel>
                <span className='text-xs text-muted-foreground'>
                  {totalImages}/{MAX_IMAGES} 张，每张不超过 5MB
                </span>
              </div>
              <div className='@container/content grid grid-cols-4 gap-2 sm:grid-cols-5'>
                {existingItem &&
                  keptImages.map((filename) => (
                    <div
                      key={filename}
                      className='relative aspect-square overflow-hidden rounded-md border bg-muted'
                    >
                      <img
                        src={pbFileUrl(existingItem, filename, {
                          thumb: '150x150',
                        })}
                        alt='商品图'
                        className='size-full object-cover'
                      />
                      <button
                        type='button'
                        onClick={() =>
                          setKeptImages((prev) =>
                            prev.filter((name) => name !== filename)
                          )
                        }
                        className='absolute end-1 top-1 flex size-8 items-center justify-center rounded-md bg-black/70 text-white hover:bg-destructive focus-visible:ring-2 focus-visible:ring-ring'
                        aria-label='删除图片'
                      >
                        <Trash2 className='size-4' />
                      </button>
                    </div>
                  ))}
                {newImages.map(({ url }) => (
                  <div
                    key={url}
                    className='relative aspect-square overflow-hidden rounded-md border bg-muted'
                  >
                    <img
                      src={url}
                      alt='新图片'
                      className='size-full object-cover'
                    />
                    <button
                      type='button'
                      onClick={() => {
                        URL.revokeObjectURL(url)
                        previewUrls.current.delete(url)
                        setNewImages((prev) =>
                          prev.filter((image) => image.url !== url)
                        )
                      }}
                      className='absolute end-1 top-1 flex size-8 items-center justify-center rounded-md bg-black/70 text-white hover:bg-destructive focus-visible:ring-2 focus-visible:ring-ring'
                      aria-label='删除图片'
                    >
                      <Trash2 className='size-4' />
                    </button>
                  </div>
                ))}
                {totalImages < MAX_IMAGES && (
                  <button
                    type='button'
                    onClick={() => fileInputRef.current?.click()}
                    className={cn(
                      'flex aspect-square flex-col items-center justify-center gap-1 rounded-md border border-dashed text-muted-foreground transition-colors hover:border-primary hover:text-primary'
                    )}
                  >
                    <ImagePlus className='size-5' />
                    <span className='text-[11px]'>添加图片</span>
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type='file'
                accept={IMAGE_TYPES.join(',')}
                multiple
                className='hidden'
                onChange={(e) => {
                  handleAddFiles(e.target.files)
                  e.target.value = ''
                }}
              />
            </div>
          </CardContent>
        </Card>

        <div className='flex justify-end gap-2'>
          <Button
            type='button'
            variant='outline'
            onClick={() => window.history.back()}
            disabled={submitting}
          >
            取消
          </Button>
          <Button type='submit' disabled={submitting || restrictedCreate}>
            {submitting ? <Loader2 className='animate-spin' /> : <Upload />}
            {restrictedCreate
              ? '账号受限，暂不可发布'
              : isEdit
                ? '保存修改'
                : '发布'}
          </Button>
        </div>
      </form>
    </Form>
  )
}
