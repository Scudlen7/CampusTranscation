import { once } from 'node:events'
import { createServer } from 'node:net'

export async function testPort() {
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const { port } = socket.address()
  await new Promise((resolve) => socket.close(resolve))
  return String(port)
}
