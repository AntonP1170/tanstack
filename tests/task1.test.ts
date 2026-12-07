import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMe, login, logout } from '../src/api/auth'
import { fetchBook, fetchBooks } from '../src/api/books'
import { getErrorMessage } from '../src/api/errors'
import { notify, sessionExpired } from '../src/api/events'
import { api } from '../src/api/http'
import { tokenStore } from '../src/api/tokenStore'
import { installFakeServer, type FakeServer } from './fakeServer'

let server: FakeServer
const toasts: string[] = []
const unsub: (() => void)[] = []

beforeEach(() => {
  server = installFakeServer(5)
  tokenStore.set(null)
  toasts.length = 0
  unsub.push(notify.subscribe((t) => toasts.push(t)))
})
afterEach(() => {
  unsub.splice(0).forEach((u) => u())
})

const reader = () => login('reader@knu.edu.ua', 'library2026')

describe('Завдання 1.1. Інстанс axios і токен', () => {
  it('api: baseURL /api, timeout 5000 мс', () => {
    expect(api.defaults.baseURL).toBe('/api')
    expect(api.defaults.timeout).toBe(5000)
  })

  it('tokenStore зберігає токен у пам\'яті', () => {
    tokenStore.set('abc')
    expect(tokenStore.get()).toBe('abc')
    tokenStore.set(null)
    expect(tokenStore.get()).toBeNull()
  })

  it('login: POST /api/auth/login, токен — у tokenStore, повертає користувача', async () => {
    const user = await reader()
    expect(user).toMatchObject({ email: 'reader@knu.edu.ua', role: 'reader' })
    expect(tokenStore.get()).toMatch(/^at_/)
    expect(server.calls).toEqual(['POST /api/auth/login 200'])
    expect(server.hasRefreshCookie()).toBe(true)
  })

  it('неправильний пароль: помилка з текстом сервера, без спроби refresh', async () => {
    const error = await login('reader@knu.edu.ua', 'wrong').catch((e) => e)
    expect(getErrorMessage(error)).toBe('Невірний email або пароль')
    expect(server.calls).toEqual(['POST /api/auth/login 401'])
  })

  it('logout: POST /api/auth/logout, токен видалено', async () => {
    await reader()
    await logout()
    expect(tokenStore.get()).toBeNull()
    expect(server.calls.at(-1)).toBe('POST /api/auth/logout 204')
  })
})

describe('Завдання 1.2. Функції запитів і помилки', () => {
  it('fetchBooks(): GET /api/books з Bearer-токеном, повертає масив книг', async () => {
    await reader()
    const books = await fetchBooks()
    expect(books).toHaveLength(5)
    expect(books[0]).toEqual({
      id: 1, title: 'Кобзар', author: 'Тарас Шевченко', year: 1840, available: true, borrowedByMe: false,
    })
  })

  it('fetchBooks(\'франко\'): пошук через параметр q', async () => {
    await reader()
    const books = await fetchBooks('франко')
    expect(books.map((b) => b.title)).toEqual(['Захар Беркут'])
    expect(server.calls.at(-1)).toBe('GET /api/books?q=франко 200')
  })

  it('fetchBook(id): одна книга; неіснуюча → «Книгу не знайдено»', async () => {
    await reader()
    expect((await fetchBook(3)).title).toBe('Лісова пісня')
    const error = await fetchBook(99).catch((e) => e)
    expect(getErrorMessage(error)).toBe('Книгу не знайдено')
  })

  it('getErrorMessage: звичайна помилка → її message', () => {
    expect(getErrorMessage(new Error('Щось пішло не так'))).toBe('Щось пішло не так')
  })

  it('fetchMe(): користувач або null без сесії', async () => {
    expect(await fetchMe()).toBeNull()
    await reader()
    expect(await fetchMe()).toMatchObject({ name: 'Іван Петренко' })
  })
})

describe('Завдання 1.3. Перехоплювачі', () => {
  it('після входу запит одразу йде з Bearer-токеном — без 401 і refresh', async () => {
    await reader()
    server.calls.length = 0
    await fetchBooks()
    await fetchBook(1)
    expect(server.calls.map((c) => c.replace('?q= ', ' '))).toEqual(['GET /api/books 200', 'GET /api/books/1 200'])
  })

  it('без токена заголовка Authorization немає → 401', async () => {
    const error = await fetchBooks().catch((e) => e)
    expect(getErrorMessage(error)).toBe('Потрібна автентифікація')
  })

  it('прострочений токен: 401 → refresh → повтор запиту, результат отримано', async () => {
    await reader()
    server.expire()
    server.calls.length = 0
    const books = await fetchBooks()
    expect(books).toHaveLength(5)
    expect(server.calls.map((c) => c.replace('?q= ', ' '))).toEqual([
      'GET /api/books 401',
      'POST /api/auth/refresh 200',
      'GET /api/books 200',
    ])
  })

  it('три одночасні запити з простроченим токеном → лише ОДИН refresh', async () => {
    await reader()
    server.expire()
    server.calls.length = 0
    await Promise.all([fetchBooks(), fetchBook(1), fetchBook(2)])
    expect(server.calls.filter((c) => c.startsWith('POST /api/auth/refresh'))).toHaveLength(1)
    expect(server.calls.filter((c) => c.endsWith(' 200'))).toHaveLength(4)
  })

  it('refresh не вдався: токен видалено, подія sessionExpired, запит завершується помилкою', async () => {
    await reader()
    await logout()                         // cookie видалено на сервері
    tokenStore.set('at_old')
    const expired = vi.fn()
    unsub.push(sessionExpired.subscribe(expired))
    const error = await fetchBooks().catch((e) => e)
    expect(error).toBeInstanceOf(AxiosError)
    expect(expired).toHaveBeenCalledTimes(1)
    expect(tokenStore.get()).toBeNull()
  })

  it('403, 500 і тайм-аут: глобальні повідомлення, помилка передається далі', async () => {
    await reader()
    const e403 = await api.post('/books', { title: 'X', author: 'Y', year: 2000 }).catch((e) => e)
    const e500 = await api.get('/reports').catch((e) => e)
    const eTimeout = await api.get('/slow').catch((e) => e)
    expect([e403, e500, eTimeout].every((e) => e instanceof AxiosError)).toBe(true)
    expect(toasts).toEqual([
      'Недостатньо прав для цієї дії',
      'Помилка сервера. Спробуйте пізніше',
      'Сервер не відповідає',
    ])
  })
})
