// Every move to a folder or file is a new entry of the browser's history, and back and forward
// return to the scroll position the entry was left at.
import { useCallback, useEffect, useState } from "react";
import { waitingAddress } from "./paths.ts";

export type Location = {
  pathname: string;
  hash: string;
  /** Names the history entry; its scroll position is kept under it. */
  key: string;
  /** How the entry was reached: "return" is back, forward or a reload. */
  how: "start" | "push" | "return";
};

const STORE = "flume.scroll";

function positions(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) ?? "{}");
  } catch {
    return {};
  }
}

function savePosition(key: string) {
  try {
    sessionStorage.setItem(STORE, JSON.stringify({ ...positions(), [key]: window.scrollY }));
  } catch {
    // No storage: the position is not kept.
  }
}

export const savedPosition = (key: string): number | undefined => positions()[key];

const newKey = () => Math.random().toString(36).slice(2);

/** The current entry, giving it a key when it has none. */
function current(how: Location["how"]): Location {
  let key: string | undefined = history.state?.key;
  if (!key) {
    key = newKey();
    history.replaceState({ key }, "");
  } else if (how === "start") {
    how = "return";
  }
  return { pathname: location.pathname, hash: location.hash, key, how };
}

export function useRouter() {
  const [at, setAt] = useState(() => current("start"));

  const go = useCallback((href: string, replace = false) => {
    const url = new URL(href, window.location.href);
    const key: string = history.state?.key;
    if (url.href === window.location.href) {
      window.scrollTo(0, 0);
      return;
    }
    savePosition(key);
    if (replace) history.replaceState({ key }, "", url);
    else history.pushState({ key: newKey() }, "", url);
    setAt({ ...current("push"), how: "push" });
  }, []);

  useEffect(() => {
    history.scrollRestoration = "manual";
    let key = at.key;
    const onPop = () => {
      // The page still shows the entry being left.
      savePosition(key);
      const next = current("return");
      key = next.key;
      setAt(next);
    };
    // Leaving the UI (an image, another site) or reloading.
    const onLeave = () => savePosition(key);
    window.addEventListener("popstate", onPop);
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pagehide", onLeave);
    };
  }, [at.key]);

  // Plain clicks on links to pages stay in the app; anything else is the browser's.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target || link.dataset.full) return;
      const href = link.getAttribute("href") ?? "";
      if (href.startsWith("#")) {
        // A heading of the same page is not a move to another file.
        event.preventDefault();
        document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView();
      } else if (/^\/docs(\/|#|$)/.test(href) || href === waitingAddress) {
        event.preventDefault();
        go(href);
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [go]);

  return { at, go };
}
