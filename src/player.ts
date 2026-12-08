import { YiYiApiError } from "./errors.js";
import type {
  EmbyItem,
  EmbyItemList,
  EmbyMediaSource,
  EmbyMediaStream,
  EmbyView,
  PlaybackInfo,
  PlaybackReport,
  QueryItemsOptions,
} from "./types.js";

export const TICKS_PER_SECOND = 10_000_000;
export const WEB_PLAYER_HEADER_NAME = "X-YiYi-Web-Player";

const BASE_EMBY_HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
  "X-Emby-Authorization":
    'MediaBrowser Client="YiYi Web", Device="Browser", DeviceId="yiyi-web-player", Version="2.0.0"',
};

export function ticksToSeconds(ticks?: number | null): number {
  if (!ticks || !Number.isFinite(ticks) || ticks <= 0) return 0;
  return ticks / TICKS_PER_SECOND;
}

export function secondsToTicks(seconds?: number | null): number {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.round(seconds * TICKS_PER_SECOND);
}

export function isMixedContentUrl(url: string, pageProtocol?: string): boolean {
  const proto =
    pageProtocol ?? (typeof window !== "undefined" ? window.location.protocol : undefined);
  return proto === "https:" && /^http:\/\//i.test(url.trim());
}

export function pickBestMediaSource(sources?: EmbyMediaSource[] | null): EmbyMediaSource | null {
  if (!sources || sources.length === 0) return null;
  const score = (src: EmbyMediaSource): number => {
    let s = 0;
    if (src.DirectStreamUrl) s += 10;
    const video = src.MediaStreams?.find((st) => st.Type === "Video");
    if (video?.Height) s += Math.min(video.Height, 4320) / 100;
    if (src.Bitrate) s += Math.min(src.Bitrate / 1_000_000, 50) / 10;
    return s;
  };
  return [...sources].sort((a, b) => score(b) - score(a))[0] ?? null;
}

export function getAudioStreams(source?: EmbyMediaSource | null): EmbyMediaStream[] {
  return (source?.MediaStreams ?? []).filter((s) => s.Type === "Audio");
}

export function getSubtitleStreams(source?: EmbyMediaSource | null): EmbyMediaStream[] {
  return (source?.MediaStreams ?? []).filter((s) => s.Type === "Subtitle");
}

function trimBase(url: string): string {
  return url.replace(/\/+$/, "");
}

function isSameOriginAsBase(targetUrl: string, baseUrl: string): boolean {
  try {
    const base = new URL(baseUrl);
    const target = new URL(targetUrl, base);
    return target.origin === base.origin;
  } catch {
    return false;
  }
}

function withToken(url: string, token: string, allowedBaseUrl?: string): string {
  if (/[?&]api_key=/i.test(url)) return url;
  if (allowedBaseUrl && !isSameOriginAsBase(url, allowedBaseUrl)) {
    return url;
  }
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}api_key=${encodeURIComponent(token)}`;
}

function resolveRelative(baseUrl: string, value?: string | null): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const path = value.startsWith("/") ? value : `/${value}`;
  try {
    const base = new URL(baseUrl);
    const basePath = base.pathname.replace(/\/+$/, "");
    if (basePath && basePath !== "/" && path.toLowerCase().startsWith(`${basePath.toLowerCase()}/`)) {
      return `${base.origin}${path}`;
    }
  } catch {
    // Fall back to simple concatenation
  }
  return `${trimBase(baseUrl)}${path}`;
}

async function parsePlayAgentError(res: Response): Promise<YiYiApiError> {
  let code = `HTTP_${res.status}`;
  let message = `播放节点请求失败（HTTP ${res.status}）`;
  let raw: unknown = null;
  try {
    const text = await res.text();
    if (text) {
      try {
        const parsed = JSON.parse(text) as { code?: unknown; message?: unknown; error?: unknown };
        raw = parsed;
        if (typeof parsed.code === "string" && parsed.code.trim()) code = parsed.code.trim();
        if (typeof parsed.message === "string" && parsed.message.trim()) {
          message = parsed.message.trim();
        } else if (typeof parsed.error === "string" && parsed.error.trim()) {
          message = parsed.error.trim();
        }
      } catch {
        raw = text;
        if (text.length < 180) message = text.trim();
      }
    }
  } catch {
    // ignore read failures
  }
  return new YiYiApiError({ status: res.status, code, message, raw });
}

export interface CreateWebPlayerClientOptions {
  baseUrl: string;
  token: string;
  userId: string | number;
  webPlayerProof?: string | null;
  fetch?: typeof globalThis.fetch;
}

export class WebPlayerClient {
  readonly baseUrl: string;
  readonly token: string;
  readonly userId: string;
  readonly webPlayerProof: string | null;
  private readonly fetchFn: typeof globalThis.fetch;

  constructor(options: CreateWebPlayerClientOptions) {
    this.baseUrl = trimBase(options.baseUrl);
    this.token = options.token;
    this.userId = String(options.userId);
    this.webPlayerProof = options.webPlayerProof ?? null;
    this.fetchFn =
      options.fetch ??
      ((input, init) => {
        if (typeof globalThis.fetch !== "function") {
          throw new Error("Global fetch is not available; pass a custom fetch.");
        }
        return globalThis.fetch(input, init);
      });
  }

  private requestHeaders(extra?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = {
      ...BASE_EMBY_HEADERS,
      "X-Emby-Token": this.token,
      ...extra,
    };
    if (this.webPlayerProof) {
      headers[WEB_PLAYER_HEADER_NAME] = this.webPlayerProof;
    }
    return headers;
  }

  async getViews(signal?: AbortSignal): Promise<EmbyView[]> {
    const data = await this.get<EmbyItemList & { Items?: EmbyView[] }>(
      `/Users/${encodeURIComponent(this.userId)}/Views`,
      signal,
    );
    return data.Items ?? [];
  }

  async getLatest(parentId?: string, limit = 20, signal?: AbortSignal): Promise<EmbyItem[]> {
    const params = new URLSearchParams({
      Limit: String(limit),
      Fields: "Overview,PrimaryImageAspectRatio,MediaSources,Genres",
    });
    if (parentId) params.set("ParentId", parentId);
    const data = await this.get<EmbyItem[] | EmbyItemList>(
      `/Users/${encodeURIComponent(this.userId)}/Items/Latest?${params.toString()}`,
      signal,
    );
    return Array.isArray(data) ? data : (data.Items ?? []);
  }

  async getResume(limit = 16, signal?: AbortSignal): Promise<EmbyItem[]> {
    const data = await this.get<EmbyItemList>(
      `/Users/${encodeURIComponent(this.userId)}/Items/Resume?Limit=${limit}&Fields=Overview,MediaSources`,
      signal,
    );
    return data.Items ?? [];
  }

  async hideFromResume(itemId: string): Promise<void> {
    await this.post<void>(
      `/Users/${encodeURIComponent(this.userId)}/Items/${encodeURIComponent(itemId)}/HideFromResume?Hide=true`,
      {},
    );
  }

  async queryItems(options: QueryItemsOptions = {}): Promise<EmbyItemList> {
    const params = new URLSearchParams({
      StartIndex: String(options.startIndex ?? 0),
      Limit: String(options.limit ?? 48),
      Recursive: "true",
      Fields: "Overview,PrimaryImageAspectRatio,MediaSources,Genres",
    });
    if (options.parentId) params.set("ParentId", options.parentId);
    const sortBy = options.sortBy ?? "DateCreated";
    const sortOrder = options.sortOrder ?? (sortBy === "SortName" ? "Ascending" : "Descending");
    params.set("SortBy", sortBy === "DateCreated" ? "DateCreated,SortName" : sortBy);
    params.set("SortOrder", sortOrder);
    if (options.filters?.length) params.set("Filters", options.filters.join(","));
    if (options.genres?.length) params.set("Genres", options.genres.join("|"));
    if (options.personIds?.length) params.set("PersonIds", options.personIds.join(","));
    if (options.includeItemTypes?.length) params.set("IncludeItemTypes", options.includeItemTypes.join(","));
    if (options.searchTerm?.trim()) params.set("SearchTerm", options.searchTerm.trim());
    return this.get<EmbyItemList>(
      `/Users/${encodeURIComponent(this.userId)}/Items?${params.toString()}`,
      options.signal,
    );
  }

  async search(searchTerm: string, limit = 60, parentId?: string, signal?: AbortSignal): Promise<EmbyItem[]> {
    const keyword = searchTerm.trim();
    if (!keyword) return [];
    const data = await this.queryItems({ searchTerm: keyword, limit, parentId, signal });
    return data.Items ?? [];
  }

  async getItem(itemId: string, signal?: AbortSignal): Promise<EmbyItem> {
    return this.get<EmbyItem>(
      `/Users/${encodeURIComponent(this.userId)}/Items/${encodeURIComponent(itemId)}`,
      signal,
    );
  }

  async getSimilar(itemId: string, limit = 14, signal?: AbortSignal): Promise<EmbyItem[]> {
    const data = await this.get<EmbyItemList>(
      `/Items/${encodeURIComponent(itemId)}/Similar?Limit=${limit}&Fields=Overview,MediaSources`,
      signal,
    );
    return data.Items ?? [];
  }

  async getSeasons(seriesId: string, signal?: AbortSignal): Promise<EmbyItem[]> {
    const data = await this.get<EmbyItemList>(
      `/Shows/${encodeURIComponent(seriesId)}/Seasons`,
      signal,
    );
    return data.Items ?? [];
  }

  async getEpisodes(seriesId: string, signal?: AbortSignal): Promise<EmbyItem[]> {
    const data = await this.get<EmbyItemList>(
      `/Shows/${encodeURIComponent(seriesId)}/Episodes?UserId=${encodeURIComponent(this.userId)}&Fields=Overview,MediaSources,PrimaryImageAspectRatio`,
      signal,
    );
    return data.Items ?? [];
  }

  async getNextUp(seriesId: string): Promise<EmbyItem | null> {
    const params = new URLSearchParams({
      UserId: this.userId,
      SeriesId: seriesId,
      Limit: "1",
      Fields: "Overview,MediaSources,PrimaryImageAspectRatio",
    });
    const data = await this.get<EmbyItemList>(`/Shows/NextUp?${params.toString()}`).catch(
      () => ({ Items: [] }) as EmbyItemList,
    );
    return data.Items?.[0] ?? null;
  }

  async markPlayed(itemId: string): Promise<void> {
    await this.post<void>(
      `/Users/${encodeURIComponent(this.userId)}/PlayedItems/${encodeURIComponent(itemId)}`,
      {},
    );
  }

  async markUnplayed(itemId: string): Promise<void> {
    await this.delete<void>(
      `/Users/${encodeURIComponent(this.userId)}/PlayedItems/${encodeURIComponent(itemId)}`,
    );
  }

  async favorite(itemId: string): Promise<void> {
    await this.post<void>(
      `/Users/${encodeURIComponent(this.userId)}/FavoriteItems/${encodeURIComponent(itemId)}`,
      {},
    );
  }

  async unfavorite(itemId: string): Promise<void> {
    await this.delete<void>(
      `/Users/${encodeURIComponent(this.userId)}/FavoriteItems/${encodeURIComponent(itemId)}`,
    );
  }

  async getPlaybackInfo(
    itemId: string,
    isPlayback = false,
    mediaSourceId?: string | null,
  ): Promise<PlaybackInfo> {
    const params = new URLSearchParams({
      UserId: this.userId,
      IsPlayback: String(isPlayback),
      AutoOpenLiveStream: "false",
      StartTimeTicks: "0",
      MaxStreamingBitrate: "2147483647",
    });
    if (mediaSourceId) params.set("MediaSourceId", mediaSourceId);
    return this.post<PlaybackInfo>(
      `/Items/${encodeURIComponent(itemId)}/PlaybackInfo?${params.toString()}`,
      mediaSourceId ? { MediaSourceId: mediaSourceId } : {},
      { "X-EmbyMirage-Prefer-Direct-Stream-Url": "true" },
    );
  }

  async reportStart(report: PlaybackReport): Promise<void> {
    await this.post<void>("/Sessions/Playing", report);
  }

  async reportProgress(report: PlaybackReport): Promise<void> {
    await this.post<void>("/Sessions/Playing/Progress", report);
  }

  async reportStopped(report: PlaybackReport): Promise<void> {
    await this.post<void>("/Sessions/Playing/Stopped", report, undefined, true);
  }

  imageUrl(
    itemId?: string,
    type: "Primary" | "Backdrop" | "Logo" | "Thumb" = "Primary",
    tag?: string | null,
    maxWidth?: number,
  ): string | null {
    if (!itemId) return null;
    const params = new URLSearchParams();
    if (tag) params.set("tag", tag);
    if (maxWidth) params.set("maxWidth", String(maxWidth));
    const query = params.toString();
    return `${this.baseUrl}/Items/${encodeURIComponent(itemId)}/Images/${type}${query ? `?${query}` : ""}`;
  }

  hlsUrl(itemId: string, sourceId?: string | null): string {
    const params = new URLSearchParams({ api_key: this.token, UserId: this.userId });
    if (sourceId) params.set("MediaSourceId", sourceId);
    return `${this.baseUrl}/Videos/${encodeURIComponent(itemId)}/master.m3u8?${params.toString()}`;
  }

  streamUrl(value?: string | null): string | null {
    const resolved = resolveRelative(this.baseUrl, value);
    return resolved ? withToken(resolved, this.token, this.baseUrl) : null;
  }

  subtitleUrl(itemId: string, streamIndex: number, format = "vtt", mediaSourceId?: string | null): string {
    const encodedItemId = encodeURIComponent(itemId);
    const encodedSourceId = mediaSourceId ? `${encodeURIComponent(mediaSourceId)}/` : "";
    return withToken(
      `${this.baseUrl}/Videos/${encodedItemId}/${encodedSourceId}Subtitles/${streamIndex}/0/Stream.${format}`,
      this.token,
      this.baseUrl,
    );
  }

  resolveSubtitleUrl(
    itemId: string,
    stream: EmbyMediaStream,
    mediaSourceId?: string | null,
  ): string | null {
    if (stream.DeliveryUrl) {
      const normalizedDelivery = stream.DeliveryUrl.replace(/\/Stream\.[^/?#]+/i, "/Stream.vtt");
      const resolved = this.streamUrl(normalizedDelivery);
      if (resolved) return resolved;
    }
    if (stream.Index == null) return null;
    return this.subtitleUrl(itemId, stream.Index, "vtt", mediaSourceId);
  }

  private async get<T>(path: string, signal?: AbortSignal): Promise<T> {
    const res = await this.fetchFn(`${this.baseUrl}${path}`, {
      headers: this.requestHeaders(),
      signal,
    });
    if (!res.ok) throw await parsePlayAgentError(res);
    return (await res.json()) as T;
  }

  private async post<T>(
    path: string,
    body: unknown,
    headers?: Record<string, string>,
    keepalive = false,
  ): Promise<T> {
    const res = await this.fetchFn(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: this.requestHeaders(headers),
      body: JSON.stringify(body ?? {}),
      keepalive,
    });
    if (!res.ok) throw await parsePlayAgentError(res);
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return text ? (JSON.parse(text) as T) : (undefined as T);
  }

  private async delete<T>(path: string): Promise<T> {
    const res = await this.fetchFn(`${this.baseUrl}${path}`, {
      method: "DELETE",
      headers: this.requestHeaders(),
    });
    if (!res.ok) throw await parsePlayAgentError(res);
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return text ? (JSON.parse(text) as T) : (undefined as T);
  }
}

export function createWebPlayerClient(options: CreateWebPlayerClientOptions): WebPlayerClient {
  return new WebPlayerClient(options);
}
