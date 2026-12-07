// Підключення навчального сервера до `npm run dev` / `npm run preview`. Змінювати не потрібно.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { expireAccessTokens, handle, log } from './core.ts'

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let b = ''
    req.on('data', (c) => (b += c))
    req.on('end', () => {
      try {
        resolve(JSON.parse(b || '{}'))
      } catch {
        resolve({})
      }
    })
  })
}

async function middleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (!url.pathname.startsWith('/api/')) return next()

  // службові маршрути для панелі розробника
  if (url.pathname === '/api/debug/log') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(log.slice(-50)))
    if (url.searchParams.has('clear')) log.length = 0
    return
  }
  if (url.pathname === '/api/debug/expire') {
    expireAccessTokens()
    log.push('— усі access-токени анульовано —')
    return res.end('ok')
  }

  const r = handle({
    method: req.method ?? 'GET',
    path: url.pathname,
    query: url.searchParams,
    body: req.method === 'GET' ? {} : await readBody(req),
    authorization: req.headers.authorization,
    cookie: req.headers.cookie,
  })
  const color = r.status >= 500 ? 31 : r.status >= 400 ? 33 : 32
  console.log(`\x1b[${color}m[api] ${log[log.length - 1]}\x1b[0m`)
  setTimeout(() => {
    if (res.writableEnded || res.destroyed) return
    res.statusCode = r.status
    if (r.setCookie) res.setHeader('Set-Cookie', r.setCookie)
    if (r.body === undefined) return res.end()
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(r.body))
  }, r.delay)
}

export const libraryServer = (): Plugin => ({
  name: 'library-server',
  configureServer: (s) => void s.middlewares.use((req, res, next) => void middleware(req, res, next)),
  configurePreviewServer: (s) => void s.middlewares.use((req, res, next) => void middleware(req, res, next)),
})
