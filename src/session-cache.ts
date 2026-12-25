import type { ICache } from "@auth0/auth0-react";

const prefix = "device-loan.auth.";

export const sessionCache: ICache = {
  set(key, value) {
    sessionStorage.setItem(prefix + key, JSON.stringify(value));
  },
  get<T>(key: string) {
    const value = sessionStorage.getItem(prefix + key);
    if (!value) return undefined;

    try {
      return JSON.parse(value) as T;
    } catch {
      sessionStorage.removeItem(prefix + key);
      return undefined;
    }
  },
  remove(key) {
    sessionStorage.removeItem(prefix + key);
  },
  allKeys() {
    return Object.keys(sessionStorage)
      .filter((key) => key.startsWith(prefix))
      .map((key) => key.slice(prefix.length));
  },
};
