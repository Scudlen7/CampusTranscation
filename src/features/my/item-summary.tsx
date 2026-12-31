import { Link } from '@tanstack/react-router'
import { Package } from 'lucide-react'
import { formatPrice, pbFileUrl, type ItemsRecord } from '@/lib/pb'

export function ItemSummary({
  item,
  price,
  children,
}: {
  item?: ItemsRecord
  price: number
  children?: React.ReactNode
}) {
  const content = (
    <>
      {item?.images?.[0] ? (
        <img
          src={pbFileUrl(item, item.images[0], { thumb: '150x150' })}
          alt=''
          loading='lazy'
          className='size-20 shrink-0 rounded-xl object-cover sm:size-24'
        />
      ) : (
        <span className='grid size-20 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground sm:size-24'>
          <Package />
        </span>
      )}
      <div className='grid min-w-0 gap-1'>
        <h2 className='line-clamp-2 text-base leading-snug font-semibold wrap-anywhere group-hover:text-primary sm:text-lg'>
          {item?.title || '商品暂不可见'}
        </h2>
        <p className='text-lg font-bold text-price'>{formatPrice(price)}</p>
        {children}
      </div>
    </>
  )
  const className =
    'group flex min-w-0 flex-1 items-center gap-3 rounded-xl sm:gap-5'
  return item ? (
    <Link to='/items/$id' params={{ id: item.id }} className={className}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  )
}
