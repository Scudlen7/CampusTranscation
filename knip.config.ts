import type { KnipConfig } from 'knip'

const config: KnipConfig = {
  ignore: [
    'src/components/ui/**',
    'src/tanstack-table.d.ts',
    'server/**',
  ],
  ignoreDependencies: [
    '@radix-ui/react-checkbox',
    'input-otp',
    'react-day-picker',
  ],
}

export default config
