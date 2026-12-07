import type { BookDto, NewBookDto } from './types'
import {api} from "./http.ts";

// ---------- Завдання 1.2 ----------

// GET '/books' з параметром q (пошук): api.get<BookDto[]>('/books', { params: { q: search } })
export async function fetchBooks(search = ''): Promise<BookDto[]> {
  const res = await api.get<BookDto[]>("/books",{params: {q:search}});
  return res.data
}

// GET '/books/:id'
export async function fetchBook(id: number): Promise<BookDto> {
  const res = await api.get<BookDto>(`/books/${id}`);
  return res.data
}

// ---------- Завдання 3 (після лекції про мутації) ----------

// POST '/books/:id/borrow' → BookDto
export async function borrowBook(id: number): Promise<BookDto> {
  const res = await api.post(`/books/${id}/borrow`)
  return res.data
}

// POST '/books/:id/return' → BookDto
export async function returnBook(id: number): Promise<BookDto> {
  const res = await api.post(`/books/${id}/return`)
  return res.data
}

// POST '/books' { title, author, year } → BookDto
export async function createBook(book: NewBookDto): Promise<BookDto> {
  const res = await api.post("/books", {title:book.title, author:book.author,year:book.year});
  return res.data
}
