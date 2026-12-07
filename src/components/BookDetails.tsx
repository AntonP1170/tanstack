import {useQuery} from "@tanstack/react-query";
import {getErrorMessage} from "../api/errors.ts";
import {bookQueries, useBorrowBook, useReturnBook} from "../queries/books.ts";

// Завдання 2.3. Книга:
//   • дані — useQuery(bookQueries.detail(id));
//   • isPending → <p className="hint">Завантаження…</p>;
//   • error     → <p className="error">{getErrorMessage(error)}</p>;
//   • дані:
//       <h3 className="text-lg font-semibold">{book.title}</h3>
//       <p>{book.author}, {book.year}</p>
//       <p>Статус: {status}</p>   — 'видана вам' | 'доступна' | 'видана'
//
// Завдання 3 (після лекції про мутації). Кнопки:
//   • книга доступна  → «Взяти книгу»   (useBorrowBook);
//   • книга у вас     → «Повернути книгу» (useReturnBook);
//   • поки мутація виконується — кнопка вимкнена з текстом «Оформлення…»;
//   • помилка мутації → <p className="error">…</p>.
export function BookDetails({ id }: { id: number }) {
  const {data: book, isPending, error} = useQuery(bookQueries.detail(id))
  const borrow = useBorrowBook()
  const returnBook = useReturnBook()

  if (isPending) return <p className="hint">Завантаження…</p>
  if (error) return <p className="error">{getErrorMessage(error)}</p>
  if (!book) return null

  const status = book.borrowedByMe ? 'видана вам' : book.available ? 'доступна' : 'видана'
  const mutation = book.borrowedByMe ? returnBook : borrow
  const canBorrow = book.available || book.borrowedByMe

  return (
    <div className="space-y-2">
      <h3 className="text-lg font-semibold">{book.title}</h3>
      <p>{book.author}, {book.year}</p>
      <p>Статус: {status}</p>
      {canBorrow && (
        <button
          className="btn"
          onClick={() => mutation.mutate(id)}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? 'Оформлення…' : book.borrowedByMe ? 'Повернути книгу' : 'Взяти книгу'}
        </button>
      )}
      {mutation.isError && <p className="error">{getErrorMessage(mutation.error)}</p>}
    </div>
  )
}
