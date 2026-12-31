import {
  formatPrice,
  ITEM_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  pbFileUrl,
  REPORT_KINDS,
  REPORT_STATUS_LABELS,
  userDisplayName,
  WISH_STATUS_LABELS,
} from '@/lib/pb'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  actionLabels,
  dateTime,
  type AdminAction,
  type AdminRecord,
} from './records-data'

const targetLabels = {
  users: '账号',
  items: '商品',
  wishes: '许愿',
  orders: '交易意向',
  item_comments: '留言',
  reports: '举报',
}

export function RecordRow({
  record,
  onAction,
}: {
  record: AdminRecord
  onAction: (action: AdminAction, label: string) => void
}) {
  let title: string
  let status: string
  let action: AdminAction | undefined
  let flagged = false
  let summary: React.ReactNode
  let detail: React.ReactNode

  if ('targetLabel' in record && 'status' in record) {
    title = record.targetLabel
    status = REPORT_STATUS_LABELS[record.status]
    const { subject } = record
    if (record.status === 'pending' && subject) action = 'hide'
    summary = (
      <>
        <span>{REPORT_KINDS[record.kind]}</span>
        <span className='text-sm text-foreground'>
          举报原因 · {record.reason}
        </span>
      </>
    )
    detail = (
      <div className='space-y-2'>
        <p>
          举报编号 {record.id} · 内容 ID {record.target}
        </p>
        {subject ? (
          <>
            <p>
              当前内容 · {subject.title}
              {subject.hidden && '（已隐藏）'}
            </p>
            <p>发布者 ID {subject.author}</p>
            <p className='whitespace-pre-wrap'>{subject.description}</p>
            {subject.images?.length > 0 && (
              <div className='flex flex-wrap gap-2'>
                {subject.images.map((image, i) => (
                  <a
                    key={image}
                    href={pbFileUrl(subject, image)}
                    target='_blank'
                    rel='noreferrer'
                  >
                    <img
                      src={pbFileUrl(subject, image, { thumb: '150x150' })}
                      loading='lazy'
                      className='size-20 rounded-md object-cover'
                      alt={'商品图片 ' + (i + 1)}
                    />
                  </a>
                ))}
              </div>
            )}
          </>
        ) : (
          <p>原内容已删除</p>
        )}
      </div>
    )
  } else if ('content' in record) {
    title = record.content
    flagged = record.moderationHidden
    status = flagged ? '已隐藏' : '公开'
    action = flagged ? 'restore' : 'hide'
    summary = <span>{userDisplayName(record.userProfile)}</span>
    detail = (
      <p>
        商品 ID {record.item} · 留言 ID {record.id} · 发布者 ID {record.user}
      </p>
    )
  } else if ('marketRestricted' in record) {
    title = userDisplayName(record)
    flagged = record.marketRestricted
    status = record.isAdmin ? '管理员' : flagged ? '已限制' : '正常'
    if (!record.isAdmin) action = flagged ? 'unrestrict' : 'restrict'
    summary = (
      <>
        <span>{record.email}</span>
        {record.campus && <span>{record.campus}</span>}
      </>
    )
    detail = <p>账号 ID {record.id}</p>
  } else if ('itemTitle' in record) {
    title = record.itemTitle
    status = ORDER_STATUS_LABELS[record.status]
    if (record.status === 'pending' || record.status === 'accepted')
      action = 'cancel'
    summary = (
      <>
        <span>买家 {record.buyerName}</span>
        <span>卖家 {record.sellerName}</span>
        <span>{formatPrice(record.price)}</span>
      </>
    )
    detail = (
      <div className='space-y-1'>
        <p>意向 ID {record.id}</p>
        <p>商品 ID {record.itemId}</p>
        <p>
          买家 ID {record.buyerId} · 卖家 ID {record.sellerId}
        </p>
        <p>状态更新时间 {dateTime.format(new Date(record.updated))}</p>
        {record.message && (
          <p className='whitespace-pre-wrap'>买家留言 {record.message}</p>
        )}
      </div>
    )
  } else if ('actorName' in record) {
    title = record.targetLabel
    status = actionLabels[record.action]
    summary = (
      <>
        <span>{targetLabels[record.kind]}</span>
        <span>管理员 {record.actorName}</span>
      </>
    )
    detail = (
      <>
        <p className='whitespace-pre-wrap'>处置原因 {record.reason}</p>
        <p>
          对象 ID {record.target} · 管理员 ID {record.actor}
        </p>
      </>
    )
  } else {
    const item = 'seller' in record
    const publisher = item ? record.sellerProfile : record.userProfile
    title = record.title
    flagged = record.moderationHidden
    status = item
      ? ITEM_STATUS_LABELS[record.status]
      : WISH_STATUS_LABELS[record.status]
    action = flagged ? 'restore' : 'hide'
    summary = (
      <>
        <span>{userDisplayName(publisher)}</span>
        {record.expand?.category && <span>{record.expand.category.name}</span>}
        <span>
          {item
            ? formatPrice(record.price)
            : record.budgetMax
              ? '预算 ≤ ' + formatPrice(record.budgetMax)
              : '预算不限'}
        </span>
      </>
    )
    detail = (
      <div className='space-y-2'>
        <p>
          记录 ID {record.id} · 发布者 ID {item ? record.seller : record.user}
        </p>
        {item && (
          <p>
            {record.condition}
            {record.location && ' · ' + record.location}
          </p>
        )}
        {record.description && (
          <p className='whitespace-pre-wrap'>{record.description}</p>
        )}
        {item && record.images?.length > 0 && (
          <div className='flex flex-wrap gap-2'>
            {record.images.map((image, index) => (
              <a
                key={image}
                href={pbFileUrl(record, image)}
                target='_blank'
                rel='noreferrer'
              >
                <img
                  src={pbFileUrl(record, image, { thumb: '150x150' })}
                  alt={title + ' 图片 ' + (index + 1)}
                  loading='lazy'
                  className='size-20 rounded-md border object-cover'
                />
              </a>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <li className='grid gap-3 py-4 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start'>
      <div className='min-w-0 space-y-2'>
        <div className='flex flex-wrap items-center gap-2'>
          <h2 className='font-medium wrap-anywhere'>{title}</h2>
          <Badge
            variant={
              flagged && 'marketRestricted' in record
                ? 'destructive'
                : 'secondary'
            }
          >
            {status}
          </Badge>
          {flagged &&
            'moderationHidden' in record &&
            !('content' in record) && (
              <Badge variant='destructive'>已隐藏</Badge>
            )}
        </div>
        <div className='flex flex-wrap gap-x-3 gap-y-1 text-xs wrap-anywhere text-muted-foreground'>
          {summary}
          <span>{dateTime.format(new Date(record.created))}</span>
        </div>
        <details className='text-sm wrap-anywhere text-muted-foreground'>
          <summary className='w-fit cursor-pointer'>查看详情</summary>
          <div className='mt-2 space-y-1'>{detail}</div>
        </details>
      </div>
      <div className='flex flex-wrap items-center gap-2'>
        {'targetLabel' in record &&
          'status' in record &&
          record.status === 'pending' && (
            <Button
              size='sm'
              variant='outline'
              onClick={() => onAction('dismiss', title)}
            >
              结束核查
            </Button>
          )}
        {action && (
          <Button
            size='sm'
            variant='outline'
            className='justify-self-start'
            aria-label={actionLabels[action] + ' ' + title}
            onClick={() => onAction(action, title)}
          >
            {actionLabels[action]}
          </Button>
        )}
      </div>
    </li>
  )
}
