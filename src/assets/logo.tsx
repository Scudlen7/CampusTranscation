import { type SVGProps } from 'react'
import { cn } from '@/lib/utils'

export function Logo({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      id='campus-market-logo'
      viewBox='0 0 24 24'
      xmlns='http://www.w3.org/2000/svg'
      height='24'
      width='24'
      fill='none'
      stroke='currentColor'
      strokeWidth='2'
      strokeLinecap='round'
      strokeLinejoin='round'
      className={cn('size-6', className)}
      {...props}
    >
      <title>校园集市</title>
      <path d='m3 7 9-4 9 4v2l-1.2.6a2 2 0 0 1-1.6 0L16.5 8.5a2 2 0 0 0-1.7.1l-1.6.9a2 2 0 0 1-1.7-.1L10.2 8.5a2 2 0 0 0-1.7-.1L6.6 9.3a2 2 0 0 1-1.7.1L3 8.8V7Z' />
      <path d='M5 10.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8.5' />
      <path d='M10 15h4' />
    </svg>
  )
}
