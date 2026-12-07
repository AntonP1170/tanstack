// Завдання 1.1. Access-токен — лише в пам'яті (змінна модуля), НЕ в localStorage.
// get() повертає поточний токен (або null), set(token) — зберігає новий.
let accessToken: string | null = null
export const tokenStore = {
  get: (): string | null => accessToken,           // TODO
  set: (token: string | null): void => {    // TODO
    accessToken = token
  },
}
