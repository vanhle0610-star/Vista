const CACHE_PREFIX = 'vista_trips_raw_';
const TREASURY_VERIFIED_KEY = 'vista_treasury_verified_uid';
const CACHE_TTL_MS = 5 * 60 * 1000;

function resolveTokenSubject(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const token = localStorage.getItem('vista_token');
    if (token && token.includes('.')) {
      const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(b64));
      if (payload?.sub) return String(payload.sub);
      if (payload?.email) return String(payload.email);
    }
  } catch {}
  return undefined;
}

export function getUserTripsCacheKey(user?: { id?: string; userId?: string; email?: string } | null): string | null {
  const id = user?.id || user?.userId || resolveTokenSubject();
  const email = user?.email;
  const raw = (id || email || '').trim().toLowerCase();
  return raw ? `${CACHE_PREFIX}${raw}` : null;
}

export function getCachedTripsRaw<T = unknown>(
  user?: { id?: string; userId?: string; email?: string } | null,
  maxAgeMs: number = CACHE_TTL_MS
): T[] | null {
  if (typeof window === 'undefined') return null;
  const key = getUserTripsCacheKey(user);
  if (!key) return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; items?: unknown };
    if (!parsed || !Array.isArray(parsed.items)) return null;
    if (typeof parsed.ts === 'number' && Date.now() - parsed.ts > maxAgeMs) {
      return null;
    }
    return parsed.items as T[];
  } catch {
    return null;
  }
}

export function setCachedTripsRaw(
  user: { id?: string; userId?: string; email?: string } | null | undefined,
  items: unknown[]
): void {
  if (typeof window === 'undefined' || !Array.isArray(items)) return;
  const key = getUserTripsCacheKey(user);
  if (!key) return;
  try {
    sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), items }));
    window.dispatchEvent(new CustomEvent('vista-trips-cache-updated'));
  } catch {}
}

export function clearAllTripsCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && (k.startsWith(CACHE_PREFIX) || k === TREASURY_VERIFIED_KEY)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {}
}
