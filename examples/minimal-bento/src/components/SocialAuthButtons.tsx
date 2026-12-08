import type { TelegramWidgetPayload } from "@yiyi/portal-sdk";
import { useEffect, useRef } from "react";

interface GoogleAccountsId {
  initialize: (cfg: { client_id: string; callback: (res: { credential?: string }) => void }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
    __yiyiBentoTelegramAuth?: (user: TelegramWidgetPayload) => void;
  }
}

export function GoogleSignInButton({
  clientId,
  theme = "light",
  onCredential,
}: {
  clientId: string;
  theme?: "light" | "dark";
  onCredential: (credential: string) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  onCredentialRef.current = onCredential;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const themeMountedRef = useRef(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!clientId || !host) return;
    let cancelled = false;

    const render = () => {
      const gis = window.google?.accounts?.id;
      if (cancelled || !gis || !hostRef.current) return;
      gis.initialize({
        client_id: clientId,
        callback: (res) => {
          if (res.credential) onCredentialRef.current(res.credential);
        },
      });
      hostRef.current.innerHTML = "";
      gis.renderButton(hostRef.current, {
        theme: themeRef.current === "dark" ? "filled_black" : "outline",
        size: "large",
        width: 300,
        shape: "rectangular",
      });
    };

    if (window.google?.accounts?.id) {
      render();
      return () => {
        cancelled = true;
      };
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener("load", render, { once: true });
      return () => {
        cancelled = true;
        existing.removeEventListener("load", render);
      };
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", render, { once: true });
    document.head.appendChild(script);

    return () => {
      cancelled = true;
      script.removeEventListener("load", render);
    };
  }, [clientId]);

  useEffect(() => {
    if (!themeMountedRef.current) {
      themeMountedRef.current = true;
      return;
    }
    const gis = window.google?.accounts?.id;
    if (!gis || !hostRef.current) return;
    hostRef.current.innerHTML = "";
    gis.renderButton(hostRef.current, {
      theme: theme === "dark" ? "filled_black" : "outline",
      size: "large",
      width: 300,
      shape: "rectangular",
    });
  }, [theme]);

  return <div ref={hostRef} className="flex justify-center" />;
}

export function TelegramLoginWidget({
  botUsername,
  onAuth,
}: {
  botUsername: string;
  onAuth: (payload: TelegramWidgetPayload) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onAuthRef = useRef(onAuth);
  onAuthRef.current = onAuth;

  useEffect(() => {
    const container = containerRef.current;
    if (!botUsername || !container) return;
    window.__yiyiBentoTelegramAuth = (user) => onAuthRef.current(user);

    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", botUsername);
    script.setAttribute("data-size", "medium");
    script.setAttribute("data-radius", "10");
    script.setAttribute("data-onauth", "__yiyiBentoTelegramAuth(user)");
    script.setAttribute("data-request-access", "write");

    container.innerHTML = "";
    container.appendChild(script);

    return () => {
      delete window.__yiyiBentoTelegramAuth;
      container.innerHTML = "";
    };
  }, [botUsername]);

  return <div ref={containerRef} className="flex justify-center" />;
}
