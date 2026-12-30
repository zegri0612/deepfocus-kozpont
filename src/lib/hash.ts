import { useSyncExternalStore } from "react";

const listen = (f: () => void) => {
  addEventListener("popstate", f);
  addEventListener("hashchange", f);
  return () => {
    removeEventListener("popstate", f);
    removeEventListener("hashchange", f);
  };
};
export const useHash = () => useSyncExternalStore(listen, () => location.hash.slice(1));
export const goHash = (to: string) => {
  if (location.hash.slice(1) === to) return;
  history.pushState(null, "", to ? `#${to}` : location.pathname + location.search);
  dispatchEvent(new PopStateEvent("popstate"));
};
