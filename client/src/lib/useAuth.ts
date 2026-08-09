import { useSyncExternalStore } from "react";
import { getEmail, getToken, subscribeAuth } from "./authToken";

export function useAuth() {
  const token = useSyncExternalStore(subscribeAuth, getToken);
  const email = useSyncExternalStore(subscribeAuth, getEmail);
  return { token, email };
}

/**
 * Validate a `next` query param as a same-origin relative path:
 * must start with "/", must not start with "//", must not contain "://".
 * Falls back to "/admin".
 */
export function sanitizeNextParam(raw: string | null | undefined): string {
  if (!raw) return "/admin";
  if (!raw.startsWith("/")) return "/admin";
  if (raw.startsWith("//")) return "/admin";
  if (raw.includes("://")) return "/admin";
  return raw;
}
