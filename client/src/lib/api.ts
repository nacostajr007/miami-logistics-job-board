import { getToken } from "./authToken";

export async function apiRequest(
  method: string,
  url: string,
  body?: unknown,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let text: string;
    let parsed: unknown = null;
    try {
      parsed = await res.json();
      text = (parsed as { message?: string }).message || JSON.stringify(parsed);
    } catch {
      text = res.statusText;
    }
    // Thrown as "{status}: {message}" — display code strips the prefix.
    const err = new Error(`${res.status}: ${text}`) as Error & {
      status?: number;
      body?: unknown;
    };
    err.status = res.status;
    err.body = parsed;
    throw err;
  }
  return res;
}

export async function apiJson<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await apiRequest(method, url, body);
  return (await res.json()) as T;
}
