// Завдання 1.2. Текст помилки для інтерфейсу:
//   • помилка axios (isAxiosError) → повідомлення сервера error.response?.data?.message,
//     а якщо його немає — error.message;
//   • інша помилка (Error) → error.message;
//   • усе інше → 'Невідома помилка'.
import {isAxiosError} from "axios";

export function getErrorMessage(error: unknown): string {
  if(isAxiosError(error)) {
    return error.response?.data?.message || error.message;
  }
  if(error instanceof Error){
    return error.message;
  }
  return 'Невідома помилка';

}
