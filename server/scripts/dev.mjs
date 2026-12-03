import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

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
const backend = spawn(
  fileURLToPath(pocketbase),
  ['serve', '--http=127.0.0.1:8090'],
  {
    cwd: server,
    stdio: 'inherit',
  }
)
const frontend = spawn(
  process.execPath,
  [
    vite,
    '--host',
    '127.0.0.1',
    '--port',
    '5173',
    '--strictPort',
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' }
)

function stop(code) {
  process.exitCode ??= code
  backend.kill()
  frontend.kill()
}

process.once('SIGINT', () => stop(130))
process.once('SIGTERM', () => stop(143))

for (const [name, child] of [
  ['PocketBase', backend],
  ['Vite', frontend],
]) {
  child.once('error', (error) => {
    console.error(`${name} 启动失败：${error.message}`)
    stop(1)
  })
  child.once('exit', (code) => {
    if (process.exitCode !== undefined) return
    console.error(`${name} 已退出（退出码：${code ?? '未知'}）`)
    stop(code || 1)
  })
}
