import { useEffect, useState } from "react";

export type DataState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; error: Error };

/** Carrega dados assíncronos com cancelamento. `key` muda → recarrega. */
export function useData<T>(loader: () => Promise<T>, key: string): DataState<T> {
  const [state, setState] = useState<{ key: string; value: DataState<T> }>({
    key,
    value: { status: "loading" },
  });

  useEffect(() => {
    let alive = true;
    loader().then(
      (data) => alive && setState({ key, value: { status: "ready", data } }),
      (error: unknown) =>
        alive &&
        setState({
          key,
          value: { status: "error", error: error instanceof Error ? error : new Error(String(error)) },
        }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return state.key === key ? state.value : { status: "loading" };
}
