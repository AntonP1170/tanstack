// ---------- Завдання 2.1 ----------
// Фабрика ключів bookKeys:
//   all       → ['books']
//   lists()   → ['books', 'list']
//   list(s)   → ['books', 'list', { search: s }]
//   detail(i) → ['books', 'detail', i]
// bookQueries (queryOptions):
//   list(search) — ключ bookKeys.list(search), fetchBooks(search), staleTime 30 000 мс
//   detail(id)   — ключ bookKeys.detail(id), fetchBook(id)
import {queryOptions, useMutation, useQueryClient} from "@tanstack/react-query";
import {borrowBook, createBook, fetchBook, fetchBooks, returnBook} from "../api/books.ts";
import type {NewBookDto} from "../api/types.ts";

export const bookKeys = {
    all: ['books'] as const,
    lists: () => [...bookKeys.all, 'list'] as const,
    list: (s: string) => [...bookKeys.lists(), {search: s}] as const,
    detail: (i: number) => [...bookKeys.all, 'detail', i] as const,
}
export const bookQueries = {
    list: (search: string) => queryOptions({
        queryKey: bookKeys.list(search),
        queryFn: () => fetchBooks(search),
        staleTime: 30_000,
    }),
    detail: (id: number) => queryOptions({
        queryKey: bookKeys.detail(id),
        queryFn: () => fetchBook(id),
    }),
}
// ---------- Завдання 3 (після лекції про мутації) ----------
export function useBorrowBook() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: number) => borrowBook(id),
        onSuccess: () => queryClient.invalidateQueries({queryKey: bookKeys.all}),
    })
}

export function useReturnBook() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: number) => returnBook(id),
        onSuccess: () => queryClient.invalidateQueries({queryKey: bookKeys.all}),
    })
}

export function useAddBook() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (book: NewBookDto) => createBook(book),
        onSuccess: () => queryClient.invalidateQueries({queryKey: bookKeys.lists()}),
    })
}
