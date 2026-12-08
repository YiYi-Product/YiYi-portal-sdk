import { createPortalClient, type PortalClient } from "@yiyi/portal-sdk";
import { createCinemaMockFetch } from "../mocks/mockFetch";

export const IS_MOCK_MODE = import.meta.env.VITE_MOCK_MODE === "1";
export const API_BASE_URL = (import.meta.env.VITE_YIYI_API_BASE ?? "").trim();

export function getAdminConsoleUrl(): string {
  if (API_BASE_URL) return `${API_BASE_URL.replace(/\/+$/, "")}/admin/`;
  if (typeof window !== "undefined") return `${window.location.origin}/admin/`;
  return "/admin/";
}

export const portalClient: PortalClient = createPortalClient({
  baseUrl: IS_MOCK_MODE ? "" : API_BASE_URL,
  fetch: IS_MOCK_MODE ? createCinemaMockFetch() : undefined,
});
