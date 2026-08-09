import { QueryClient } from "@tanstack/react-query";
import { getToken } from "./authToken";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: async ({ queryKey }) => {
        const url = queryKey.join("/") as string;
        const headers: Record<string, string> = {};
        const token = getToken();
        if (token) headers["Authorization"] = `Bearer ${token}`;
        const res = await fetch(url, { headers });
        if (!res.ok) {
          let text: string;
          try {
            const json = await res.json();
            text = json.message || JSON.stringify(json);
          } catch {
            text = res.statusText;
          }
          throw new Error(`${res.status}: ${text}`);
        }
        return res.json();
      },
      refetchOnWindowFocus: false,
      staleTime: 30_000,
      retry: false,
    },
  },
});
