import { useState } from 'react'
import {useQuery} from "@tanstack/react-query";
import {getErrorMessage} from "../api/errors.ts";
import {bookQueries} from "../queries/books.ts";

// Завдання 2.2. Каталог:
//   • дані — useQuery(bookQueries.list(search));
//   • isPending → <p className="hint">Завантаження книг…</p>;
//   • isError   → <p className="error">Помилка: {getErrorMessage(error)}</p>;
//   • isFetching (дані вже є) → <p className="hint">Оновлення…</p> над списком.
export function BookList({ onSelect }: { onSelect: (id: number) => void }) {
  const [search, setSearch] = useState('')
  const {data, isPending, isError, isFetching, error} = useQuery(bookQueries.list(search))

  return (
    <div className="space-y-2">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Пошук за назвою або автором"
      />
      {isPending && <p className="hint">Завантаження книг…</p>}
      {isError && <p className="error">Помилка: {getErrorMessage(error)}</p>}
      {isFetching && !isPending && <p className="hint">Оновлення…</p>}
      {data && data.length === 0 && <p className="hint">Нічого не знайдено</p>}
      <ul className="divide-y">
        {data?.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-2 py-2">
            <span>
              <button className="font-medium hover:underline" onClick={() => onSelect(b.id)}>
                {b.title}
              </button>{' '}
              <span className="hint">
                — {b.author}, {b.year}
              </span>
            </span>
            <span data-testid="status" className="hint">
              {b.borrowedByMe ? 'у вас' : b.available ? 'доступна' : 'видана'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
