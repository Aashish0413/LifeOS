// Local storage hook placeholder.
export function useLocalStorage<T>(_key: string, initialValue: T) { return [initialValue, (_value: T) => {}] as const }
