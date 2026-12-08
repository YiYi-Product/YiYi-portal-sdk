import type { TelegramWidgetPayload } from "@yiyi/portal-sdk";
import { useEffect, useRef } from "react";

export interface TelegramLoginWidgetProps {
  botUsername: string;
  onAuth: (payload: TelegramWidgetPayload) => void;
}

declare global {
  interface Window {
    __yiyiTelegramAuthCallback?: (user: TelegramWidgetPayload) => void;
  }
}

export function TelegramLoginWidget({ botUsername, onAuth }: TelegramLoginWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!botUsername || !containerRef.current) return;
    window.__yiyiTelegramAuthCallback = (user) => {
      onAuth(user);
    };

    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", botUsername);
    script.setAttribute("data-size", "medium");
    script.setAttribute("data-radius", "8");
    script.setAttribute("data-onauth", "__yiyiTelegramAuthCallback(user)");
    script.setAttribute("data-request-access", "write");

    containerRef.current.innerHTML = "";
    containerRef.current.appendChild(script);

    return () => {
      delete window.__yiyiTelegramAuthCallback;
    };
  }, [botUsername, onAuth]);

  return <div ref={containerRef} className="flex justify-center" />;
}
