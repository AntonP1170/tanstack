import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { login } from '../src/api/auth'
import { tokenStore } from '../src/api/tokenStore'
import { AddBookForm } from '../src/components/AddBookForm'
import { BookDetails } from '../src/components/BookDetails'
import { BookList } from '../src/components/BookList'
import { installFakeServer, type FakeServer } from './fakeServer'
import { renderWithQuery } from './render'

let server: FakeServer
beforeEach(() => {
  server = installFakeServer(60)
  tokenStore.set(null)
})
afterEach(cleanup)

const asReader = () => login('reader@knu.edu.ua', 'library2026')
const asLibrarian = () => login('librarian@knu.edu.ua', 'library2026')
const noop = () => {}
const statusOf = (title: string) => {
  const li = screen.getAllByRole('listitem').find((x) => x.querySelector('button')?.textContent === title)!
  return within(li).getByTestId('status').textContent
}

describe('Завдання 3. Мутації (після лекції про useMutation)', () => {
  it('«Взяти книгу»: «Оформлення…», потім статус і список оновлюються самі', async () => {
    await asReader()
    const user = userEvent.setup()
    renderWithQuery(<><BookList onSelect={noop} /><BookDetails id={1} /></>)
    await screen.findByText('Статус: доступна')
    await waitFor(() => expect(statusOf('Кобзар')).toBe('доступна'))
    server.calls.length = 0
    await user.click(screen.getByRole('button', { name: 'Взяти книгу' }))
    const busy = screen.getByRole('button', { name: 'Оформлення…' }) as HTMLButtonElement
    expect(busy.disabled).toBe(true)
    expect(await screen.findByText('Статус: видана вам')).toBeTruthy()
    await waitFor(() => expect(statusOf('Кобзар')).toBe('у вас'))
    expect(server.calls[0]).toBe('POST /api/books/1/borrow 200')
    expect(server.calls.some((c) => c.startsWith('GET /api/books/1 '))).toBe(true)
    expect(server.calls.some((c) => c.startsWith('GET /api/books?') || c.startsWith('GET /api/books '))).toBe(true)
  })

  it('«Повернути книгу»: книга знову доступна', async () => {
    await asReader()
    const user = userEvent.setup()
    renderWithQuery(<BookDetails id={2} />)
    await user.click(await screen.findByRole('button', { name: 'Взяти книгу' }))
    await user.click(await screen.findByRole('button', { name: 'Повернути книгу' }))
    expect(await screen.findByText('Статус: доступна')).toBeTruthy()
    expect(server.calls.filter((c) => c.startsWith('POST'))).toEqual([
      'POST /api/auth/login 200',
      'POST /api/books/2/borrow 200',
      'POST /api/books/2/return 200',
    ])
  })

  it('видана іншому книга: кнопок «Взяти» і «Повернути» немає', async () => {
    await asReader()
    renderWithQuery(<BookDetails id={5} />)
    await screen.findByText('Статус: видана')
    expect(screen.queryByRole('button', { name: 'Взяти книгу' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Повернути книгу' })).toBeNull()
  })

  it('бібліотекар додає книгу: «Збереження…», форма очищується, каталог оновлюється сам', async () => {
    await asLibrarian()
    const user = userEvent.setup()
    renderWithQuery(<><BookList onSelect={noop} /><AddBookForm /></>)
    await screen.findByText('Кобзар')
    await user.type(screen.getByPlaceholderText('Назва'), 'Intermezzo')
    await user.type(screen.getByPlaceholderText('Автор'), 'Михайло Коцюбинський')
    await user.type(screen.getByPlaceholderText('Рік'), '1908')
    await user.click(screen.getByRole('button', { name: 'Додати книгу' }))
    expect((screen.getByRole('button', { name: 'Збереження…' }) as HTMLButtonElement).disabled).toBe(true)
    expect(await screen.findByText('Intermezzo')).toBeTruthy()
    expect((screen.getByPlaceholderText('Назва') as HTMLInputElement).value).toBe('')
    expect(server.calls.filter((c) => c.startsWith('POST /api/books'))).toEqual(['POST /api/books 201'])
  })

  it('читач додає книгу: 403 — під формою текст сервера «Недостатньо прав»', async () => {
    await asReader()
    const user = userEvent.setup()
    renderWithQuery(<AddBookForm />)
    await user.type(screen.getByPlaceholderText('Назва'), 'Нова')
    await user.type(screen.getByPlaceholderText('Автор'), 'Автор')
    await user.type(screen.getByPlaceholderText('Рік'), '2024')
    await user.click(screen.getByRole('button', { name: 'Додати книгу' }))
    expect(await screen.findByText('Недостатньо прав')).toBeTruthy()
    expect((screen.getByPlaceholderText('Назва') as HTMLInputElement).value).toBe('Нова')
  })
})
