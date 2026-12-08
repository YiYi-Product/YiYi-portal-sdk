import type { TelegramWidgetPayload } from "@yiyi/portal-sdk";
import { useEffect, useRef } from "react";

interface GoogleAccountsId {
  initialize: (cfg: { client_id: string; callback: (res: { credential?: string }) => void }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
    __yiyiSakuraTelegramAuth?: (user: TelegramWidgetPayload) => void;
  }
}

export function GoogleSignInButton({
  clientId,
  onCredential,
}: {
  clientId: string;
  onCredential: (credential: string) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  onCredentialRef.current = onCredential;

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
        theme: "outline",
        size: "large",
        shape: "pill",
        width: 280,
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
    window.__yiyiSakuraTelegramAuth = (user) => onAuthRef.current(user);

    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", botUsername);
    script.setAttribute("data-size", "medium");
    script.setAttribute("data-radius", "20");
    script.setAttribute("data-onauth", "__yiyiSakuraTelegramAuth(user)");
    script.setAttribute("data-request-access", "write");

    container.innerHTML = "";
    container.appendChild(script);

    return () => {
      delete window.__yiyiSakuraTelegramAuth;
      container.innerHTML = "";
    };
  }, [botUsername]);

  return <div ref={containerRef} className="flex justify-center" />;
}
