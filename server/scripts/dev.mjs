import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { testPort } from './test-port.mjs'

const server = new URL('../', import.meta.url)
const pocketbase = new URL(
  process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase',
  server
)

if (!existsSync(pocketbase)) {
  console.error(
    '缺少 PocketBase。请按 README 将 PocketBase 可执行文件放到 server/。'
  )
  process.exit(1)
}

const vite = fileURLToPath(
  new URL('bin/vite.js', import.meta.resolve('vite/package.json'))
)
const demo = process.argv[2] === '--demo'
const check = demo && process.argv.includes('--check')
const host = '127.0.0.1:' + (check ? await testPort() : demo ? '8091' : '8090')
const url = `http://${host}`
const database = demo && mkdtempDisposableSync(join(tmpdir(), 'campus-demo-'))
const args = demo
  ? [
      `--dir=${database.path}`,
      '--dev=false',
      '--migrationsDir=pb_migrations',
      '--hooksDir=pb_hooks',
    ]
  : []
const children = []

function stop(code) {
  if (process.exitCode !== undefined) return
  process.exitCode = code
  for (const child of children) child.kill()
}

process.once('SIGINT', () => stop(130))
process.once('SIGTERM', () => stop(143))

function start(name, command, args, options = {}) {
  const child = spawn(command, args, { stdio: 'inherit', ...options })
  children.push(child)
  child.once('error', (error) => {
    console.error(`${name} 启动失败：${error.message}`)
    stop(1)
  })
  child.once('exit', (code) => {
    if (process.exitCode !== undefined) return
    if (name === 'Playwright') return stop(code ?? 1)
    console.error(`${name} 已退出（退出码：${code ?? '未知'}）`)
    stop(code || 1)
  })
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (process.exitCode !== undefined) return false
    if (
      (
        await fetch(url, { signal: AbortSignal.timeout(1500) }).catch(
          () => null
        )
      )?.ok
    )
      return true
    await setTimeout(100)
  }
  throw new Error('本地服务未就绪')
}

try {
  const email = 'local-demo@campus.test'
  const password = randomUUID()
  if (demo) {
    process.once('exit', () => database.remove())
    execFileSync(
      fileURLToPath(pocketbase),
      ['superuser', 'create', email, password, ...args],
      { cwd: server }
    )
  }
  start(
    'PocketBase',
    fileURLToPath(pocketbase),
    ['serve', `--http=${host}`, ...args],
    {
      cwd: server,
    }
  )
  if (demo && (await waitFor(url + '/api/health'))) {
    const env = {
      ...process.env,
      PB_URL: url,
      PB_SUPERUSER_EMAIL: email,
      PB_SUPERUSER_PASSWORD: password,
      PB_DEMO_EMAIL: '',
      PB_DEMO_PASSWORD: '',
      PB_SELLER_EMAIL: '',
      PB_SELLER_PASSWORD: '',
      PB_ADMIN_EMAIL: 'admin@campus.test',
      PB_ADMIN_PASSWORD: 'Test123456!',
    }
    for (const script of [
      'seed',
      'create-admin',
      ...(check ? ['e2e-check'] : []),
    ]) {
      execFileSync(
        process.execPath,
        ['server/scripts/' + script + '.mjs', '--demo'],
        { stdio: 'inherit', env }
      )
    }
  }
  if (process.exitCode === undefined) {
    const webPort = check ? await testPort() : demo ? '5174' : '5173'
    start(
      'Vite',
      process.execPath,
      [
        vite,
        '--host',
        '127.0.0.1',
        '--port',
        webPort,
        '--strictPort',
        ...(demo ? [] : process.argv.slice(2)),
      ],
      demo
        ? {
            env: {
              ...process.env,
              VITE_POCKETBASE_URL: url,
              VITE_CAMPUS_DEMO: '1',
              VITE_CAMPUS_DEMO_ID: randomUUID(),
            },
          }
        : {}
    )
    if (check && (await waitFor('http://127.0.0.1:' + webPort))) {
      start('Playwright', process.execPath, [
        'server/scripts/acceptance.mjs',
        webPort,
      ])
    }
  }
} catch {
  console.error('启动失败，请检查端口、可执行文件和本地数据初始化日志。')
  stop(1)
}
