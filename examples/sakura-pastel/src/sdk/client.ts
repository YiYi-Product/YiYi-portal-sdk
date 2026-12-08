import { createPortalClient, type PortalClient } from "@yiyi/portal-sdk";
import { createMockPortalFetch } from "../mocks/mockFetch";

export const IS_MOCK_MODE = import.meta.env.VITE_MOCK_MODE === "1";
export const API_BASE_URL = (import.meta.env.VITE_YIYI_API_BASE ?? "").trim();

export function createAppPortalClient(): PortalClient {
  return createPortalClient({
    baseUrl: IS_MOCK_MODE ? "" : API_BASE_URL,
    fetch: IS_MOCK_MODE ? createMockPortalFetch() : undefined,
  });
}

export const portalClient = createAppPortalClient();

export function resolveAdminConsoleUrl(client: PortalClient): string {
  if (client.baseUrl) return `${client.baseUrl}/admin/`;
  if (typeof window !== "undefined") return `${window.location.origin}/admin/`;
  return "/admin/";
}
