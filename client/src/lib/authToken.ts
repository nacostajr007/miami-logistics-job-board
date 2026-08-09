// Module-level auth token: survives React re-renders, cleared on full page
// reload (deliberately not persisted to localStorage).
let currentToken: string | null = null;
let currentEmail: string | null = null;

const listeners = new Set<() => void>();

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setAuth(token: string | null, email: string | null) {
  currentToken = token;
  currentEmail = email;
  listeners.forEach((l) => l());
}

export function getToken(): string | null {
  return currentToken;
}

export function getEmail(): string | null {
  return currentEmail;
}
