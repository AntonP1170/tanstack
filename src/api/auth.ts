import { isAxiosError } from 'axios'
import type { LoginResponse, UserDto } from './types'
import {tokenStore} from "./tokenStore.ts";
import {api} from "./http.ts";

// Завдання 1.1. Вхід: POST '/auth/login' { email, password } → LoginResponse;
//               accessToken — у tokenStore; повернути user.
export async function login(email: string, password: string): Promise<UserDto> {
    const res = await api.post<LoginResponse>("/auth/login", {email, password})
    tokenStore.set(res.data.accessToken);
    return res.data.user
}

// Завдання 1.1. Вихід: POST '/auth/logout'; видалити токен з tokenStore.
export async function logout(): Promise<void> {
   await api.post("/auth/logout");
   tokenStore.set(null)

}

// Завдання 1.2. Поточний користувач: GET '/me' → UserDto;
//               якщо помилка 401 (сесії немає) — повернути null, інші помилки — далі.
export async function fetchMe(): Promise<UserDto | null> {
  try {
    const res = await api.get<UserDto>("/me")
    return res.data
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 401) return null
    throw error
  }
}
