import { useEffect, useState } from 'react'
import { notify } from '../api/events'

// Повідомлення від мережевого шару (403, 500, timeout…)
export function Toasts() {
  const [items, setItems] = useState<{ id: number; text: string }[]>([])

  useEffect(
    () =>
      notify.subscribe((text) => {
        const id = Date.now() + Math.random()
        setItems((prev) => [...prev, { id, text }])
        setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4000)
      }),
    [],
  )

  return (
    <div className="fixed bottom-4 left-4 flex flex-col gap-2">
      {items.map((t) => (
        <div key={t.id} role="alert" className="rounded-lg bg-slate-900 px-4 py-3 text-white shadow-lg">
          {t.text}
        </div>
      ))}
    </div>
  )
}
