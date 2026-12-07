import { useForm } from 'react-hook-form'
import type { NewBookDto } from '../api/types'
import { getErrorMessage } from '../api/errors'
import { useAddBook } from '../queries/books'

// Завдання 3 (після лекції про мутації). Додавання книги через useAddBook():
//   • під час збереження кнопка вимкнена з текстом «Збереження…»;
//   • після успіху форма очищується (reset) — каталог оновлюється сам (інвалідація);
//   • помилка (напр., 403 для читача) → <p className="error">{getErrorMessage(…)}</p>.
export function AddBookForm() {
  const { register, handleSubmit, reset } = useForm<NewBookDto>()
  const addBook = useAddBook()

  async function onSubmit(book: NewBookDto) {
    try {
      await addBook.mutateAsync(book)
      reset()
    } catch {
      // помилка показується нижче через addBook.isError
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-2">
      <input {...register('title', { required: true })} placeholder="Назва" />
      <input {...register('author', { required: true })} placeholder="Автор" />
      <input type="number" placeholder="Рік"
             {...register('year', { required: true, valueAsNumber: true })} />
      <button className="btn" disabled={addBook.isPending}>
        {addBook.isPending ? 'Збереження…' : 'Додати книгу'}
      </button>
      {addBook.isError && <p className="error">{getErrorMessage(addBook.error)}</p>}
    </form>
  )
}
