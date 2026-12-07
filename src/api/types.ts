// DTO — форма даних, як їх повертає навчальний сервер. Змінювати не потрібно.

export interface UserDto {
  id: number
  name: string
  email: string
  role: 'librarian' | 'reader'
}

export interface BookDto {
  id: number
  title: string
  author: string
  year: number
  available: boolean       // книга на полиці
  borrowedByMe: boolean    // книга у поточного користувача
}

export type NewBookDto = Pick<BookDto, 'title' | 'author' | 'year'>

export interface LoginResponse {
  accessToken: string
  user: UserDto
}

export interface ErrorDto {
  message: string
}
