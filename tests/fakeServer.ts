// Навчальний сервер для тестів: та сама логіка (server/core.ts), але замість мережі —
// axios-адаптер. Тести бачать кожен запит застосунку в server.calls.
import axios, { AxiosError, type AxiosAdapter, type AxiosResponse } from 'axios'
import { expireAccessTokens, handle, resetServer } from '../server/core'
import { api } from '../src/api/http'

export interface FakeServer {
  calls: string[]                 // 'GET /api/books?q=… 200'
  expire: () => void              // анулювати access-токени
  failBooks: boolean              // GET /api/books → 500
  hasRefreshCookie: () => boolean
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function installFakeServer(delay = 40): FakeServer {
  resetServer()
  let cookie = ''   // «браузерна» cookie refresh_token
  const server: FakeServer = {
    calls: [],
    expire: expireAccessTokens,
    failBooks: false,
    hasRefreshCookie: () => cookie !== '',
  }

  const adapter: AxiosAdapter = async (config) => {
    const url = new URL((config.baseURL ?? '') + (config.url ?? ''), 'http://localhost')
    for (const [k, v] of Object.entries(config.params ?? {})) url.searchParams.set(k, String(v))
    const method = (config.method ?? 'get').toUpperCase()
    const body = typeof config.data === 'string' ? JSON.parse(config.data || '{}') : (config.data ?? {})
    const authorization = config.headers?.get?.('Authorization')?.toString()

    let r = handle({
      method,
      path: url.pathname,
      query: url.searchParams,
      body,
      authorization,
      cookie: url.pathname.startsWith('/api/auth/') && cookie ? `refresh_token=${cookie}` : undefined,
    })
    if (server.failBooks && method === 'GET' && url.pathname === '/api/books') {
      r = { status: 500, body: { message: 'Internal Server Error' }, delay: 0 }
    }
    const query = url.search ? decodeURIComponent(url.search) : ''
    server.calls.push(`${method} ${url.pathname}${query} ${r.status}`)

    if (r.setCookie?.startsWith('refresh_token=')) {
      cookie = r.setCookie.match(/^refresh_token=([^;]*)/)![1]
    }

    // «повільний» запит: якщо timeout налаштовано — помилка тайм-ауту
    if (r.delay > 5000 && config.timeout && config.timeout < r.delay) {
      await sleep(Math.min(config.timeout, 50))
      throw new AxiosError(`timeout of ${config.timeout}ms exceeded`, AxiosError.ECONNABORTED, config)
    }
    await sleep(delay)

    const response: AxiosResponse = {
      data: r.body,
      status: r.status,
      statusText: String(r.status),
      headers: {},
      config,
    }
    if (r.status >= 400) {
      throw new AxiosError(
        `Request failed with status code ${r.status}`,
        r.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        response,
      )
    }
    return response
  }

  api.defaults.adapter = adapter      // наш інстанс
  axios.defaults.adapter = adapter    // «чистий» axios (refresh)
  return server
}
