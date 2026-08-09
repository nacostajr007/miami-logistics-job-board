import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Strip a leading "{httpStatus}: " prefix from thrown error strings. */
export function stripStatusPrefix(err: unknown): string {
  const msg = String((err as { message?: string })?.message || err);
  return msg.replace(/^\d+:\s*/, "");
}
