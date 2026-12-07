// Прості «події» мережевого шару: повідомлення для користувача і завершення сесії
type Listener<T> = (payload: T) => void

function createEvent<T>() {
  const listeners = new Set<Listener<T>>()
  return {
    emit: (payload: T) => listeners.forEach((l) => l(payload)),
    subscribe: (l: Listener<T>) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
  }
}

export const notify = createEvent<string>()   // показати повідомлення (toast)
export const sessionExpired = createEvent<void>()   // refresh не вдався → на вхід
