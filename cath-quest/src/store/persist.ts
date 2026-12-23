/** localStorage with an in-memory fallback, so the app still runs where storage is blocked. */
const memory = new Map<string, string>();
export function read<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { raw = memory.get(key) ?? null; }
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}
export function write(key: string, value: unknown): boolean {
  const raw = JSON.stringify(value);
  try { localStorage.setItem(key, raw); return true; } catch { memory.set(key, raw); return false; }
}
export function remove(key: string) { try { localStorage.removeItem(key); } catch { /* blocked */ } memory.delete(key); }
