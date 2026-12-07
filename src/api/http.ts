import axios, { AxiosError, type InternalAxiosRequestConfig} from 'axios'
import {tokenStore} from "./tokenStore.ts";
import {notify, sessionExpired} from "./events.ts";

// Завдання 1.1. Інстанс axios: baseURL '/api', timeout 5000 мс,
//               заголовок 'Content-Type': 'application/json'.
export const api = axios.create({baseURL:"/api",timeout:5000, headers:{"Content-Type":"application/json"}})

// Завдання 1.3а. Перехоплювач запиту: якщо в tokenStore є токен —
//                заголовок Authorization: `Bearer ${token}`.
api.interceptors.request.use((config) => {
    const token = tokenStore.get();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
})
// Завдання 1.3б. Функція refreshAccessToken():
//   • POST '/api/auth/refresh' через «чистий» axios (НЕ через api!) — cookie браузер додасть сам;
//   • новий токен — у tokenStore;
//   • один спільний проміс на всі одночасні 401 (змінна refreshing).
let refreshing:Promise<string > | null = null

async function refreshAccessToken() {
    refreshing ??= axios.post<{accessToken:string}>('/api/auth/refresh')
        .then((res) =>{
            tokenStore.set(res.data.accessToken)
            return res.data.accessToken
        })
        .finally(() =>{
            refreshing = null
        })
    return refreshing;
}
interface RetryConfig extends InternalAxiosRequestConfig {
    _retry?: boolean 
}
api.interceptors.response.use(
    (response) => response,
    async (error:AxiosError) => {
        const original = error.config as RetryConfig | undefined;
        const status = error.response?.status;
        const isAuthUrl = original?.url?.startsWith("/auth/")
        if(status === 401 && original && !original._retry && !isAuthUrl) {
            original._retry = true;
            try {
                const token = await refreshAccessToken();
                original.headers.Authorization = `Bearer ${token}`;
                return api(original)
            }
            catch {
                tokenStore.set(null)
                sessionExpired.emit()
            }
        }
        if(status === 403) {
            notify.emit("Недостатньо прав для цієї дії")
        }
        if(status !== undefined && status >= 500){
            notify.emit('Помилка сервера. Спробуйте пізніше');
        }
        if(error.code === AxiosError.ECONNABORTED){
            notify.emit('Сервер не відповідає')
        }
        return Promise.reject(error)
    }
)
// Завдання 1.3в. Перехоплювач відповіді:
//   • 401 (крім адрес '/auth/…', і лише один раз для запиту — позначка _retry)
//       → refreshAccessToken() → повторити запит з новим токеном;
//       якщо refresh не вдався → tokenStore.set(null) і sessionExpired.emit();
//   • 403 → notify.emit('Недостатньо прав для цієї дії');
//   • 500 і більше → notify.emit('Помилка сервера. Спробуйте пізніше');
//   • тайм-аут (error.code === AxiosError.ECONNABORTED) → notify.emit('Сервер не відповідає');
//   • в усіх випадках, крім успішного повтору, — return Promise.reject(error).
//   notify і sessionExpired — з './events'.
