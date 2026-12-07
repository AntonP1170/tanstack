// Панель розробника (готово): журнал запитів навчального сервера і перевірка токенів
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api } from '../api/http'

export function DevPanel() {
  const queryClient = useQueryClient()
  const [log, setLog] = useState<string[]>([])

  useEffect(() => {
    const id = setInterval(async () => {
      const res = await fetch('/api/debug/log')
      if (res.ok) setLog(await res.json())
    }, 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <section className="card space-y-3">
      <h2>Панель розробника</h2>
      <div className="flex flex-wrap gap-2">
        <button className="btn-light" onClick={() => fetch('/api/debug/expire', { method: 'POST' })}>
          Прострочити access-токен
        </button>
        <button className="btn-light" onClick={() => queryClient.invalidateQueries()}>
          Оновити всі запити
        </button>
        <button className="btn-light" onClick={() => api.get('/reports').catch(() => {})}>
          Помилка 500
        </button>
        <button className="btn-light" onClick={() => api.get('/slow').catch(() => {})}>
          Повільний запит
        </button>
        <button className="btn-light" onClick={() => fetch('/api/debug/log?clear')}>
          Очистити журнал
        </button>
      </div>
      <pre className="max-h-56 overflow-auto rounded-lg bg-slate-900 p-3 text-xs leading-5 text-slate-100">
        {log.length ? log.slice(-12).join('\n') : 'Журнал сервера порожній'}
      </pre>
    </section>
  )
}
