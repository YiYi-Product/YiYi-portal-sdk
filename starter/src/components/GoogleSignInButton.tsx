import { useEffect, useRef } from "react";

export interface GoogleSignInButtonProps {
  clientId: string;
  onCredential: (credential: string) => void;
}

interface GoogleAccountsId {
  initialize: (cfg: {
    client_id: string;
    callback: (res: { credential?: string }) => void;
  }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
  }
}

export function GoogleSignInButton({ clientId, onCredential }: GoogleSignInButtonProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!clientId || !hostRef.current) return;

    const render = () => {
      const gis = window.google?.accounts?.id;
      if (!gis || !hostRef.current) return;
      gis.initialize({
        client_id: clientId,
        callback: (res) => {
          if (res.credential) onCredential(res.credential);
        },
      });
      hostRef.current.innerHTML = "";
      gis.renderButton(hostRef.current, {
        theme: "filled_black",
        size: "large",
        width: 280,
      });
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
  }, [clientId, onCredential]);

  return <div ref={hostRef} className="flex justify-center" />;
}
