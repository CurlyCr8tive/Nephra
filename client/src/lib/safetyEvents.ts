import { SAFETY_HEADER } from "@shared/safety-rules";

// The server runs deterministic safety rules on every write and names the rules
// that fired in a response header. This wraps window.fetch once so every request
// in the app (apiRequest, react-query, and direct fetch calls) surfaces them.

export const SAFETY_EVENT = "nephra:safety";

let installed = false;

export function installSafetyInterceptor() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (...args: Parameters<typeof fetch>) => {
    const res = await originalFetch(...args);
    try {
      const header = res.headers.get(SAFETY_HEADER);
      if (header) {
        const ids = header.split(",").map((s) => s.trim()).filter(Boolean);
        if (ids.length) window.dispatchEvent(new CustomEvent<string[]>(SAFETY_EVENT, { detail: ids }));
      }
    } catch {
      // Never let safety plumbing break a request.
    }
    return res;
  };
}
