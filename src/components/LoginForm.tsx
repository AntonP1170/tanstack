// Форма входу (готово, змінювати не потрібно)
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { login } from '../api/auth'
import { getErrorMessage } from '../api/errors'
import { authKeys } from '../queries/auth'

interface LoginData {
  email: string
  password: string
}

export function LoginForm() {
  const queryClient = useQueryClient()
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginData>({ defaultValues: { email: 'reader@knu.edu.ua', password: '' } })
  const [error, setError] = useState('')

  async function onSubmit({ email, password }: LoginData) {
    setError('')
    try {
      const user = await login(email, password)
      queryClient.setQueryData(authKeys.me, user)   // користувач — у кеш, без зайвого запиту
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card flex w-96 flex-col gap-2">
      <h2>Вхід до бібліотеки</h2>
      <input {...register('email', { required: true })} placeholder="Email" />
      <input type="password" {...register('password', { required: true })} placeholder="Пароль" />
      {error && <p className="error">{error}</p>}
      <button className="btn" disabled={isSubmitting}>
        {isSubmitting ? 'Вхід…' : 'Увійти'}
      </button>
    </form>
  )
}
