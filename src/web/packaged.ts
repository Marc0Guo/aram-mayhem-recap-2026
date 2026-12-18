import { createServer } from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { WebHost } from './host'
import { imageMediaType } from '@shared/asset-urls'

export async function launchWebServer(host: WebHost, rendererDir: string, iconPath: string) {
  const index = (await fs.readFile(path.join(rendererDir, 'index.html'), 'utf8'))
    .replace('<html ', '<html data-folder-picker="true" ')
    .replace('</head>', '<link rel="icon" href="/favicon.ico"></head>')
  const icon = await fs.readFile(iconPath)
  let authority = ''
  const server = createServer(async (req, res) => {
    if (req.headers.host !== authority ||
        (req.headers.origin && req.headers.origin !== `http://${authority}`) ||
        req.headers['sec-fetch-site'] === 'cross-site') {
      res.writeHead(403).end()
      return
    }
    res.setHeader('x-content-type-options', 'nosniff')
    try {
      if (await host.handle(req, res)) return
      if (req.method !== 'GET') { res.writeHead(405).end(); return }
      const pathname = new URL(req.url ?? '/', `http://${authority}`).pathname
      if (pathname === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(index)
        return
      }
      if (pathname === '/favicon.ico') {
        res.writeHead(200, { 'content-type': 'image/x-icon' }).end(icon)
        return
      }
      const asset = /^\/app-assets\/([\w.-]+)$/.exec(pathname)?.[1]
      if (!asset || asset === '..' || asset === '.') { res.writeHead(404).end(); return }
      const bytes = await fs.readFile(path.join(rendererDir, 'app-assets', asset))
      const type = asset.endsWith('.js') ? 'text/javascript' : asset.endsWith('.css') ? 'text/css' : imageMediaType(bytes)
      if (!type) { res.writeHead(404).end(); return }
      res.writeHead(200, { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable' }).end(bytes)
    } catch {
      if (!res.headersSent) res.writeHead(404)
      res.end()
    }
  })
  const listen = (port: number) => new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject)
      const address = server.address()
      if (address && typeof address !== 'string') authority = `127.0.0.1:${address.port}`
      resolve()
    })
  })
  try {
    await listen(4173)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error
    await listen(0)
  }
  return { url: `http://${authority}/`, close: () => server.close() }
}
