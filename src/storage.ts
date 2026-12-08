import type { PortalUser, TokenStorage } from "./types.js";

const DEFAULT_TOKEN_KEY = "yiyi_portal_token";
const DEFAULT_USER_KEY = "yiyi_portal_user";

export interface WebStorageAdapterOptions {
  tokenKey?: string;
  userKey?: string;
}

function createWebStorageAdapter(
  getStorage: () => Storage | null,
  options: WebStorageAdapterOptions = {},
): TokenStorage {
  const tokenKey = options.tokenKey ?? DEFAULT_TOKEN_KEY;
  const userKey = options.userKey ?? DEFAULT_USER_KEY;
  let memoryToken: string | null = null;
  let memoryUser: PortalUser | null = null;

  return {
    getToken(): string | null {
      const store = getStorage();
      if (!store) return memoryToken;
      try {
        return store.getItem(tokenKey);
      } catch {
        return memoryToken;
      }
    },
    setToken(token: string | null): void {
      memoryToken = token;
      const store = getStorage();
      if (!store) return;
      try {
        if (token === null) {
          store.removeItem(tokenKey);
        } else {
          store.setItem(tokenKey, token);
        }
      } catch {
        // Fallback to in-memory mirror when storage is unavailable (e.g., private browsing).
      }
    },
    getUser(): PortalUser | null {
      const store = getStorage();
      if (!store) return memoryUser;
      try {
        const raw = store.getItem(userKey);
        if (!raw) return null;
        return JSON.parse(raw) as PortalUser;
      } catch {
        return memoryUser;
      }
    },
    setUser(user: PortalUser | null): void {
      memoryUser = user;
      const store = getStorage();
      if (!store) return;
      try {
        if (user === null) {
          store.removeItem(userKey);
        } else {
          store.setItem(userKey, JSON.stringify(user));
        }
      } catch {
        // Ignore storage quota / privacy errors.
      }
    },
    clear(): void {
      memoryToken = null;
      memoryUser = null;
      const store = getStorage();
      if (!store) return;
      try {
        store.removeItem(tokenKey);
        store.removeItem(userKey);
      } catch {
        // Ignore storage errors.
      }
    },
  };
}

export function createLocalStorageAdapter(
  options?: WebStorageAdapterOptions,
): TokenStorage {
  return createWebStorageAdapter(
    () => (typeof globalThis !== "undefined" && "localStorage" in globalThis ? globalThis.localStorage : null),
    options,
  );
}

export function createSessionStorageAdapter(
  options?: WebStorageAdapterOptions,
): TokenStorage {
  return createWebStorageAdapter(
    () => (typeof globalThis !== "undefined" && "sessionStorage" in globalThis ? globalThis.sessionStorage : null),
    options,
  );
}

export function createMemoryStorageAdapter(): TokenStorage {
  let token: string | null = null;
  let user: PortalUser | null = null;
  return {
    getToken: () => token,
    setToken: (next) => {
      token = next;
    },
    getUser: () => user,
    setUser: (next) => {
      user = next;
    },
    clear: () => {
      token = null;
      user = null;
    },
  };
}
