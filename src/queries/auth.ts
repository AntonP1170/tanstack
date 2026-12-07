// Поточний користувач (готово, змінювати не потрібно)
import { useQuery } from '@tanstack/react-query'
import { fetchMe } from '../api/auth'

export const authKeys = { me: ['me'] as const }

export function useMe() {
  return useQuery({ queryKey: authKeys.me, queryFn: fetchMe, staleTime: Infinity })
}
