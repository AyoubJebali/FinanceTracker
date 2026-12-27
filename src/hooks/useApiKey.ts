const STORAGE_KEY = 'ft-claude-api-key';

export function useApiKey() {
  const get = (): string => localStorage.getItem(STORAGE_KEY) ?? '';
  const set = (key: string): void => {
    if (key.trim()) localStorage.setItem(STORAGE_KEY, key.trim());
    else localStorage.removeItem(STORAGE_KEY);
  };
  return { get, set };
}
