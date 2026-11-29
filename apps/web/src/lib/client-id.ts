const KEY = 'ev-planner.client-id';
let fallback: string | undefined;

// Marks "my" reservations without an account. Storage can be blocked (private mode), then it lasts for this tab.
export function clientId(): string {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved;
    const created = crypto.randomUUID();
    localStorage.setItem(KEY, created);
    return created;
  } catch {
    fallback ??= crypto.randomUUID();
    return fallback;
  }
}
