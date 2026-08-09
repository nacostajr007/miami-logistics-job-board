import * as React from "react";
import type { ToastProps } from "@/components/ui/toast";

const TOAST_LIMIT = 3;
const TOAST_REMOVE_DELAY = 5000;

type ToasterToast = ToastProps & {
  id: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
};

let count = 0;
function genId() {
  count = (count + 1) % Number.MAX_SAFE_INTEGER;
  return count.toString();
}

type State = { toasts: ToasterToast[] };

const listeners: Array<(state: State) => void> = [];
let memoryState: State = { toasts: [] };

function dispatch(fn: (s: State) => State) {
  memoryState = fn(memoryState);
  listeners.forEach((l) => l(memoryState));
}

const timeouts = new Map<string, ReturnType<typeof setTimeout>>();

function scheduleRemoval(id: string) {
  if (timeouts.has(id)) return;
  timeouts.set(
    id,
    setTimeout(() => {
      timeouts.delete(id);
      dispatch((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, TOAST_REMOVE_DELAY),
  );
}

export function toast(props: Omit<ToasterToast, "id">) {
  const id = genId();
  const dismiss = () => dispatch((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  dispatch((s) => ({
    toasts: [
      { ...props, id, open: true, onOpenChange: (open: boolean) => !open && dismiss() },
      ...s.toasts,
    ].slice(0, TOAST_LIMIT),
  }));
  scheduleRemoval(id);
  return { id, dismiss };
}

export function useToast() {
  const [state, setState] = React.useState<State>(memoryState);
  React.useEffect(() => {
    listeners.push(setState);
    return () => {
      const index = listeners.indexOf(setState);
      if (index > -1) listeners.splice(index, 1);
    };
  }, []);
  return { ...state, toast };
}
