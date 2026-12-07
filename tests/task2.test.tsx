import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { login } from '../src/api/auth'
import { tokenStore } from '../src/api/tokenStore'
import { BookDetails } from '../src/components/BookDetails'
import { BookList } from '../src/components/BookList'
import { bookKeys, bookQueries } from '../src/queries/books'
import { installFakeServer, type FakeServer } from './fakeServer'
import { renderWithQuery } from './render'

let server: FakeServer
beforeEach(async () => {
  server = installFakeServer(40)
  tokenStore.set(null)
  await login('reader@knu.edu.ua', 'library2026')
  server.calls.length = 0
})
afterEach(cleanup)

const titles = () => screen.getAllByRole('listitem').map((li) => li.querySelector('button')!.textContent)
const bookRequests = () => server.calls.filter((c) => c.startsWith('GET /api/books?') || c.startsWith('GET /api/books '))
const noop = () => {}

describe('Завдання 2.1. Фабрика ключів і queryOptions', () => {
  it('bookKeys: ієрархічні ключі', () => {
    expect(bookKeys.all).toEqual(['books'])
    expect(bookKeys.lists()).toEqual(['books', 'list'])
    expect(bookKeys.list('франко')).toEqual(['books', 'list', { search: 'франко' }])
    expect(bookKeys.detail(3)).toEqual(['books', 'detail', 3])
  })

  it('bookQueries: ключ із фабрики, staleTime 30 с для списку', () => {
    expect(bookQueries.list('x').queryKey).toEqual(bookKeys.list('x'))
    expect(bookQueries.list('x').staleTime).toBe(30_000)
    expect(bookQueries.detail(2).queryKey).toEqual(bookKeys.detail(2))
  })
})

describe('Завдання 2.2. Каталог (BookList)', () => {
  it('спочатку «Завантаження книг…», потім 5 книг зі статусами', async () => {
    renderWithQuery(<BookList onSelect={noop} />)
    expect(screen.getByText('Завантаження книг…')).toBeTruthy()
    await screen.findByText('Кобзар')
    expect(titles()).toEqual(['Кобзар', 'Тіні забутих предків', 'Лісова пісня', 'Захар Беркут', 'Місто'])
    expect(screen.getAllByTestId('status').map((s) => s.textContent)).toEqual([
      'доступна', 'доступна', 'доступна', 'доступна', 'видана',
    ])
  })

  it('пошук: кожен текст — окремий ключ; результат «франко» — одна книга', async () => {
    const user = userEvent.setup()
    renderWithQuery(<BookList onSelect={noop} />)
    await screen.findByText('Кобзар')
    await user.type(screen.getByPlaceholderText('Пошук за назвою або автором'), 'франко')
    await waitFor(() => expect(titles()).toEqual(['Захар Беркут']))
    expect(bookRequests().at(-1)).toBe('GET /api/books?q=франко 200')
  })

  it('повернення до вже завантаженого пошуку — без нового запиту (staleTime)', async () => {
    const user = userEvent.setup()
    renderWithQuery(<BookList onSelect={noop} />)
    await screen.findByText('Кобзар')
    const input = screen.getByPlaceholderText('Пошук за назвою або автором')
    await user.type(input, 'ліс')
    await waitFor(() => expect(titles()).toEqual(['Лісова пісня']))
    const before = bookRequests().length
    await user.clear(input)
    expect(titles()).toHaveLength(5)           // одразу, з кешу
    await new Promise((r) => setTimeout(r, 100))
    expect(bookRequests()).toHaveLength(before)
  })

  it('фонове оновлення: дані на екрані + «Оновлення…»', async () => {
    const { queryClient } = renderWithQuery(<BookList onSelect={noop} />)
    await screen.findByText('Кобзар')
    queryClient.invalidateQueries()
    expect(await screen.findByText('Оновлення…')).toBeTruthy()
    expect(titles()).toHaveLength(5)
    await waitFor(() => expect(screen.queryByText('Оновлення…')).toBeNull())
  })

  it('помилка сервера: «Помилка: …» з текстом сервера', async () => {
    server.failBooks = true
    renderWithQuery(<BookList onSelect={noop} />)
    expect(await screen.findByText('Помилка: Internal Server Error')).toBeTruthy()
  })

  it('клік по назві передає id у onSelect', async () => {
    const user = userEvent.setup()
    let selected = 0
    renderWithQuery(<BookList onSelect={(id) => (selected = id)} />)
    await user.click(await screen.findByText('Лісова пісня'))
    expect(selected).toBe(3)
  })
})

describe('Завдання 2.3. Книга (BookDetails)', () => {
  it('«Завантаження…», потім назва, автор, рік і статус', async () => {
    renderWithQuery(<BookDetails id={4} />)
    expect(screen.getByText('Завантаження…')).toBeTruthy()
    expect(await screen.findByRole('heading', { name: 'Захар Беркут' })).toBeTruthy()
    expect(screen.getByText('Іван Франко, 1883')).toBeTruthy()
    expect(screen.getByText('Статус: доступна')).toBeTruthy()
  })

  it('видана книга — «Статус: видана»', async () => {
    renderWithQuery(<BookDetails id={5} />)
    expect(await screen.findByText('Статус: видана')).toBeTruthy()
  })

  it('неіснуюча книга — текст помилки сервера', async () => {
    renderWithQuery(<BookDetails id={99} />)
    expect(await screen.findByText('Книгу не знайдено')).toBeTruthy()
  })

  it('інша книга — інший ключ; повернення до попередньої — одразу з кешу', async () => {
    const { queryClient, rerender } = renderWithQuery(<BookDetails id={2} />)
    await screen.findByRole('heading', { name: 'Тіні забутих предків' })
    rerender(<QueryClientProvider client={queryClient}><BookDetails id={3} /></QueryClientProvider>)
    expect(screen.getByText('Завантаження…')).toBeTruthy()
    await screen.findByRole('heading', { name: 'Лісова пісня' })
    rerender(<QueryClientProvider client={queryClient}><BookDetails id={2} /></QueryClientProvider>)
    expect(screen.getByRole('heading', { name: 'Тіні забутих предків' })).toBeTruthy()   // без «Завантаження…»
  })
})
