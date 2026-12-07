// Каркас застосунку (готово, змінювати не потрібно)
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { logout } from './api/auth'
import { sessionExpired } from './api/events'
import { AddBookForm } from './components/AddBookForm'
import { BookDetails } from './components/BookDetails'
import { BookList } from './components/BookList'
import { DevPanel } from './components/DevPanel'
import { LoginForm } from './components/LoginForm'
import { Toasts } from './components/Toasts'
import { authKeys, useMe } from './queries/auth'

export default function App() {
  const queryClient = useQueryClient()
  const { data: me, isPending } = useMe()
  const [selected, setSelected] = useState<number | null>(null)

  // refresh не вдався → форма входу
  useEffect(() => sessionExpired.subscribe(() => queryClient.setQueryData(authKeys.me, null)), [queryClient])

  async function handleLogout() {
    await logout().catch(() => {})
    queryClient.setQueryData(authKeys.me, null)
    queryClient.removeQueries({ queryKey: ['books'] })
    setSelected(null)
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-6">
      <h1 className="text-2xl font-bold">Бібліотека</h1>
      {isPending ? (
        <p className="hint">Перевірка сесії…</p>
      ) : !me ? (
        <LoginForm />
      ) : (
        <>
          <header className="flex items-center justify-between">
            <p>
              <b>{me.name}</b>{' '}
              <span className="hint">({me.role === 'librarian' ? 'бібліотекар' : 'читач'})</span>
            </p>
            <button className="btn-light" onClick={handleLogout}>Вийти</button>
          </header>
          <div className="grid grid-cols-2 gap-4">
            <section className="card">
              <h2>Каталог</h2>
              <BookList onSelect={setSelected} />
            </section>
            <section className="card space-y-4">
              <h2>Книга</h2>
              {selected ? <BookDetails id={selected} /> : <p className="hint">Оберіть книгу в каталозі</p>}
              <h2>Нова книга</h2>
              <AddBookForm />
            </section>
          </div>
        </>
      )}
      <DevPanel />
      <Toasts />
    </main>
  )
}
