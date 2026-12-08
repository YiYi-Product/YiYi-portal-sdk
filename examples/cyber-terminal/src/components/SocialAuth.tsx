import type { TelegramWidgetPayload } from "@yiyi/portal-sdk";
import { useEffect, useRef } from "react";

interface GoogleAccountsId {
  initialize: (cfg: { client_id: string; callback: (res: { credential?: string }) => void }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
    __hudTelegramAuth?: (user: TelegramWidgetPayload) => void;
  }
}

export function GoogleSignInButton({
  clientId,
  onCredential,
}: {
  clientId: string;
  onCredential: (credential: string) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  onCredentialRef.current = onCredential;

  useEffect(() => {
    if (!clientId || !ref.current) return;
    const render = () => {
      const gis = window.google?.accounts?.id;
      if (!gis || !ref.current) return;
      gis.initialize({
        client_id: clientId,
        callback: (res) => {
          if (res.credential) onCredentialRef.current(res.credential);
        },
      });
      ref.current.innerHTML = "";
      gis.renderButton(ref.current, { theme: "filled_black", size: "medium", width: 260 });
    };
    if (window.google?.accounts?.id) {
      render();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener("load", render, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", render, { once: true });
    document.head.appendChild(script);
  }, [clientId]);

  return <div ref={ref} className="flex justify-center" />;
}

export function TelegramLoginWidget({
  botUsername,
  onAuth,
}: {
  botUsername: string;
  onAuth: (payload: TelegramWidgetPayload) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const onAuthRef = useRef(onAuth);
  onAuthRef.current = onAuth;

  useEffect(() => {
    if (!botUsername || !ref.current) return;
    window.__hudTelegramAuth = (user) => onAuthRef.current(user);
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", botUsername);
    script.setAttribute("data-size", "medium");
    script.setAttribute("data-radius", "2");
    script.setAttribute("data-onauth", "__hudTelegramAuth(user)");
    script.setAttribute("data-request-access", "write");
    ref.current.innerHTML = "";
    ref.current.appendChild(script);
    return () => {
      delete window.__hudTelegramAuth;
    };
  }, [botUsername]);

  return <div ref={ref} className="flex justify-center" />;
}
