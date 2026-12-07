// ================= Навчальний сервер «Бібліотека» (логіка без HTTP) =================
// Цю логіку використовують і dev-сервер Vite (server/plugin.ts), і автотести.
// Змінювати не потрібно.

export interface ApiRequest {
  method: string
  path: string                      // напр. '/api/books/1'
  query: URLSearchParams
  body: Record<string, unknown>
  authorization?: string            // заголовок Authorization
  cookie?: string                   // заголовок Cookie
}

export interface ApiResponse {
  status: number
  body?: unknown
  setCookie?: string
  delay: number                     // імітація мережі (мс) — для dev-сервера
}

const ACCESS_TTL_MS = Number(globalThis.process?.env?.ACCESS_TTL_MS ?? 60_000)
const REFRESH_TTL_S = 7 * 24 * 3600

interface User { id: number; name: string; email: string; role: 'librarian' | 'reader'; password: string }
interface Book { id: number; title: string; author: string; year: number }

const users: User[] = [
  { id: 1, name: 'Олена Гнатюк', email: 'librarian@knu.edu.ua', role: 'librarian', password: 'library2026' },
  { id: 2, name: 'Іван Петренко', email: 'reader@knu.edu.ua', role: 'reader', password: 'library2026' },
]
const INITIAL_BOOKS: Book[] = [
  { id: 1, title: 'Кобзар', author: 'Тарас Шевченко', year: 1840 },
  { id: 2, title: 'Тіні забутих предків', author: 'Михайло Коцюбинський', year: 1911 },
  { id: 3, title: 'Лісова пісня', author: 'Леся Українка', year: 1911 },
  { id: 4, title: 'Захар Беркут', author: 'Іван Франко', year: 1883 },
  { id: 5, title: 'Місто', author: "Валер'ян Підмогильний", year: 1928 },
]

let books: Book[] = []
let loans = new Map<number, number>()             // bookId → userId
let nextId = 6
const access = new Map<string, { userId: number; exp: number }>()
const refresh = new Map<string, number>()         // refresh-токен → userId
export const log: string[] = []

/** Початковий стан (для тестів і перезапуску). */
export function resetServer() {
  books = INITIAL_BOOKS.map((b) => ({ ...b }))
  loans = new Map([[5, 1]])                        // «Місто» видано бібліотекарці
  nextId = 6
  access.clear()
  refresh.clear()
  log.length = 0
}
resetServer()

/** Службове: анулювати всі access-токени (імітація закінчення терміну дії). */
export function expireAccessTokens() {
  access.clear()
}

const token = (p: string) => `${p}_${crypto.randomUUID().replaceAll('-', '').slice(0, 20)}`
const publicUser = ({ password: _p, ...u }: User) => u
const dto = (b: Book, userId: number) => ({
  ...b,
  available: !loans.has(b.id),
  borrowedByMe: loans.get(b.id) === userId,
})
const cookieValue = (cookie: string | undefined, name: string) =>
  cookie?.split(/;\s*/).find((c) => c.startsWith(name + '='))?.slice(name.length + 1)

export function handle(req: ApiRequest): ApiResponse {
  const { method, path } = req
  const res = (status: number, body?: unknown, delay = 300, setCookie?: string): ApiResponse => {
    log.push(`${method} ${path}${req.query.toString() ? '?' + decodeURIComponent(req.query.toString()) : ''} ${status}`)
    return { status, body, delay, setCookie }
  }

  // ---- автентифікація ----
  if (path === '/api/auth/login' && method === 'POST') {
    const u = users.find((x) => x.email === req.body.email && x.password === req.body.password)
    if (!u) return res(401, { message: 'Невірний email або пароль' })
    const at = token('at'), rt = token('rt')
    access.set(at, { userId: u.id, exp: Date.now() + ACCESS_TTL_MS })
    refresh.set(rt, u.id)
    return res(200, { accessToken: at, user: publicUser(u) }, 300,
      `refresh_token=${rt}; HttpOnly; SameSite=Strict; Path=/api/auth; Max-Age=${REFRESH_TTL_S}`)
  }
  if (path === '/api/auth/refresh' && method === 'POST') {
    const userId = refresh.get(cookieValue(req.cookie, 'refresh_token') ?? '')
    if (!userId) return res(401, { message: 'Сесію завершено' })
    const at = token('at')
    access.set(at, { userId, exp: Date.now() + ACCESS_TTL_MS })
    return res(200, { accessToken: at })
  }
  if (path === '/api/auth/logout' && method === 'POST') {
    refresh.delete(cookieValue(req.cookie, 'refresh_token') ?? '')
    return res(204, undefined, 200, 'refresh_token=; HttpOnly; SameSite=Strict; Path=/api/auth; Max-Age=0')
  }

  // ---- далі — лише з access-токеном ----
  const auth = req.authorization ?? ''
  const session = auth.startsWith('Bearer ') ? access.get(auth.slice(7)) : undefined
  if (!session || session.exp < Date.now()) return res(401, { message: 'Потрібна автентифікація' }, 100)
  const me = users.find((u) => u.id === session.userId)!

  if (path === '/api/me') return res(200, publicUser(me), 200)
  if (path === '/api/reports') return res(500, { message: 'Internal Server Error' })
  if (path === '/api/slow') return res(200, { ok: true }, 8000)

  if (path === '/api/books' && method === 'GET') {
    const q = (req.query.get('q') ?? '').trim().toLowerCase()
    const list = books.filter((b) => !q || `${b.title} ${b.author}`.toLowerCase().includes(q))
    return res(200, list.map((b) => dto(b, me.id)), 600)
  }
  if (path === '/api/books' && method === 'POST') {
    if (me.role !== 'librarian') return res(403, { message: 'Недостатньо прав' })
    const title = String(req.body.title ?? '').trim()
    const author = String(req.body.author ?? '').trim()
    const year = Number(req.body.year)
    if (!title || !author || !Number.isInteger(year)) return res(400, { message: 'Заповніть назву, автора і рік' })
    const book = { id: nextId++, title, author, year }
    books = [...books, book]
    return res(201, dto(book, me.id), 800)
  }
  const m = path.match(/^\/api\/books\/(\d+)(\/borrow|\/return)?$/)
  if (m) {
    const book = books.find((b) => b.id === Number(m[1]))
    if (!book) return res(404, { message: 'Книгу не знайдено' })
    if (!m[2] && method === 'GET') return res(200, dto(book, me.id), 400)
    if (m[2] === '/borrow' && method === 'POST') {
      if (loans.has(book.id)) return res(409, { message: 'Книгу вже видано' })
      loans.set(book.id, me.id)
      return res(200, dto(book, me.id), 700)
    }
    if (m[2] === '/return' && method === 'POST') {
      if (loans.get(book.id) !== me.id) return res(409, { message: 'Ця книга не у вас' })
      loans.delete(book.id)
      return res(200, dto(book, me.id), 700)
    }
  }
  return res(404, { message: 'Не знайдено' })
}
