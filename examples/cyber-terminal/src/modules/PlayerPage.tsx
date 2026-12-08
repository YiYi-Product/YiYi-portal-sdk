import {
  getAudioStreams,
  getSubtitleStreams,
  isMixedContentUrl,
  pickBestMediaSource,
  secondsToTicks,
  ticksToSeconds,
  WEB_PLAYER_HEADER_NAME,
  type EmbyFilterKey,
  type EmbyItem,
  type EmbyMediaSource,
  type EmbySortBy,
  type EmbyView,
  type PlaybackInfo,
} from "@yiyi/portal-sdk";
import Hls from "hls.js";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Film,
  Heart,
  Loader2,
  MonitorPlay,
  PictureInPicture2,
  Play,
  RefreshCw,
  Search,
  Server,
  Sparkles,
  Star,
  Subtitles,
  Volume2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useWebPlayer } from "@yiyi/portal-sdk/react";

export interface PlayerPageProps {
  webPlayerEnabled: boolean;
  onRequestSubscribe?: (query: string) => void;
}

type PlayerViewMode = "home" | "library" | "detail";

const PAGE_SIZE = 24;
const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2];

function formatDuration(ticks?: number | null): string {
  const totalSec = Math.floor(ticksToSeconds(ticks));
  if (totalSec <= 0) return "";
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

function getProgressPercent(item: EmbyItem): number {
  if (typeof item.UserData?.PlayedPercentage === "number") {
    return Math.min(100, Math.max(0, Math.round(item.UserData.PlayedPercentage)));
  }
  const pos = item.UserData?.PlaybackPositionTicks ?? 0;
  const total = item.RunTimeTicks ?? 0;
  if (pos > 0 && total > 0) {
    return Math.min(100, Math.max(1, Math.round((pos / total) * 100)));
  }
  return 0;
}

function formatSourceLabel(src: EmbyMediaSource, index: number): string {
  const video = src.MediaStreams?.find((s) => s.Type === "Video");
  const res = video?.Height ? `${video.Height}p` : "";
  const codec = video?.Codec ? video.Codec.toUpperCase() : "";
  const hdr = video?.VideoRangeType && video.VideoRangeType !== "SDR" ? video.VideoRangeType : "";
  const parts = [src.Name || `版本 ${index + 1}`, res, codec, hdr].filter(Boolean);
  return parts.join(" · ");
}

function isSameOriginUrl(url: string, baseUrl: string): boolean {
  try {
    return new URL(url, baseUrl).origin === new URL(baseUrl).origin;
  } catch {
    return false;
  }
}

export function PlayerPage({ webPlayerEnabled, onRequestSubscribe }: PlayerPageProps) {
  const {
    config,
    servers,
    activeServer,
    latencies,
    api,
    loading: connecting,
    error: connectError,
    reconnect,
    selectServer,
  } = useWebPlayer();

  // Navigation state
  const [viewMode, setViewMode] = useState<PlayerViewMode>("home");
  const [views, setViews] = useState<EmbyView[]>([]);
  const [resumeItems, setResumeItems] = useState<EmbyItem[]>([]);
  const [latestByView, setLatestByView] = useState<Array<{ view: EmbyView; items: EmbyItem[] }>>([]);
  const [homeLoading, setHomeLoading] = useState(false);

  // Library browse & search state
  const [selectedParentId, setSelectedParentId] = useState<string>("");
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [filterKey, setFilterKey] = useState<EmbyFilterKey | "ALL">("ALL");
  const [sortBy, setSortBy] = useState<EmbySortBy>("DateCreated");
  const [pageIndex, setPageIndex] = useState(0);
  const [libraryItems, setLibraryItems] = useState<EmbyItem[]>([]);
  const [libraryTotal, setLibraryTotal] = useState(0);
  const [libraryLoading, setLibraryLoading] = useState(false);

  // Detail view state
  const [detailItem, setDetailItem] = useState<EmbyItem | null>(null);
  const [detailSeasons, setDetailSeasons] = useState<EmbyItem[]>([]);
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>("");
  const [detailEpisodes, setDetailEpisodes] = useState<EmbyItem[]>([]);
  const [detailSimilar, setDetailSimilar] = useState<EmbyItem[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [previousViewMode, setPreviousViewMode] = useState<"home" | "library">("home");

  // Active playback stage state
  const [playingItem, setPlayingItem] = useState<EmbyItem | null>(null);
  const [playbackInfo, setPlaybackInfo] = useState<PlaybackInfo | null>(null);
  const [selectedSourceId, setSelectedSourceId] = useState<string>("");
  const [selectedSubtitleIndex, setSelectedSubtitleIndex] = useState<number | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [playbackLoading, setPlaybackLoading] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [streamWarning, setStreamWarning] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const lastReportTsRef = useRef<number>(0);
  const hasSeekedResumeRef = useRef<boolean>(false);
  const playingContextRef = useRef<{
    item: EmbyItem;
    playSessionId?: string;
    mediaSourceId?: string;
  } | null>(null);

  const quotaBlocked = config?.playbackBlockCode === "USER_TRAFFIC_QUOTA_EXCEEDED";
  const mixedContent = activeServer ? isMixedContentUrl(activeServer.url) : false;

  // ── Load Home Data (Views + Resume + Latest) ─────────────────────────────
  const loadHome = useCallback(async () => {
    if (!api || mixedContent) {
      setViews([]);
      setResumeItems([]);
      setLatestByView([]);
      setHomeLoading(false);
      return;
    }
    setHomeLoading(true);
    setActionError(null);
    try {
      const [fetchedViews, fetchedResume] = await Promise.all([
        api.getViews(),
        api.getResume(12).catch(() => [] as EmbyItem[]),
      ]);
      setViews(fetchedViews);
      setResumeItems(fetchedResume);

      const latestList = await Promise.all(
        fetchedViews.slice(0, 6).map(async (v) => ({
          view: v,
          items: await api.getLatest(v.Id, 12).catch(() => [] as EmbyItem[]),
        })),
      );
      setLatestByView(latestList.filter((entry) => entry.items.length > 0));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "加载媒体库失败");
    } finally {
      setHomeLoading(false);
    }
  }, [api, mixedContent]);

  useEffect(() => {
    if (!webPlayerEnabled || !api || mixedContent) return;
    void loadHome();
  }, [webPlayerEnabled, api, mixedContent, loadHome]);

  // ── Load Library Items ───────────────────────────────────────────────────
  const loadLibrary = useCallback(async () => {
    if (!api || mixedContent || viewMode !== "library") return;
    setLibraryLoading(true);
    setActionError(null);
    try {
      const res = await api.queryItems({
        parentId: selectedParentId || undefined,
        searchTerm: activeSearch || undefined,
        filters: filterKey === "ALL" ? undefined : [filterKey],
        sortBy,
        startIndex: pageIndex * PAGE_SIZE,
        limit: PAGE_SIZE,
        includeItemTypes: activeSearch ? undefined : ["Movie", "Series"],
      });
      setLibraryItems(res.Items ?? []);
      setLibraryTotal(res.TotalRecordCount ?? res.Items?.length ?? 0);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "查询媒体列表失败");
    } finally {
      setLibraryLoading(false);
    }
  }, [api, viewMode, selectedParentId, activeSearch, filterKey, sortBy, pageIndex]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  // ── Open Item Detail ─────────────────────────────────────────────────────
  const openDetail = useCallback(
    async (item: EmbyItem) => {
      if (!api) return;
      if (viewMode !== "detail") {
        setPreviousViewMode(viewMode);
      }
      setViewMode("detail");
      setDetailLoading(true);
      setActionError(null);
      setDetailSeasons([]);
      setDetailEpisodes([]);
      setDetailSimilar([]);
      setSelectedSeasonId("");
      try {
        const targetId = item.Type === "Episode" && item.SeriesId ? item.SeriesId : item.Id;
        const full = await api.getItem(targetId);
        setDetailItem(full);
        const similar = await api.getSimilar(full.Id, 8).catch(() => [] as EmbyItem[]);
        setDetailSimilar(similar);

        if (full.Type === "Series") {
          const [seasons, episodes] = await Promise.all([
            api.getSeasons(full.Id).catch(() => [] as EmbyItem[]),
            api.getEpisodes(full.Id).catch(() => [] as EmbyItem[]),
          ]);
          setDetailSeasons(seasons);
          setDetailEpisodes(episodes);
          if (seasons.length > 0) {
            setSelectedSeasonId(seasons[0].Id);
          }
        }
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "加载影片详情失败");
      } finally {
        setDetailLoading(false);
      }
    },
    [api, viewMode],
  );

  // ── Report Playback Stopped Helper ───────────────────────────────────────
  const flushStopReport = useCallback(() => {
    if (!api || !playingContextRef.current) return;
    const ctx = playingContextRef.current;
    const currentSec = videoRef.current?.currentTime ?? 0;
    void api
      .reportStopped({
        ItemId: ctx.item.Id,
        PositionTicks: secondsToTicks(currentSec),
        RunTimeTicks: ctx.item.RunTimeTicks,
        PlaySessionId: ctx.playSessionId,
        MediaSourceId: ctx.mediaSourceId,
      })
      .catch(() => {});
    playingContextRef.current = null;
  }, [api]);

  const closePlayer = useCallback(() => {
    flushStopReport();
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    setPlayingItem(null);
    setPlaybackInfo(null);
    setSelectedSourceId("");
    setSelectedSubtitleIndex(null);
    setPlaybackError(null);
    setStreamWarning(null);
  }, [flushStopReport]);

  // ── Start Playing an Item ────────────────────────────────────────────────
  const startPlayback = useCallback(
    async (item: EmbyItem, preferredSourceId?: string) => {
      if (!api || quotaBlocked) return;
      flushStopReport();
      setPlaybackLoading(true);
      setPlaybackError(null);
      setStreamWarning(null);
      hasSeekedResumeRef.current = false;

      try {
        let targetItem = item;
        if (item.Type === "Series") {
          const nextUp = await api.getNextUp(item.Id);
          if (nextUp) {
            targetItem = nextUp;
          } else {
            const eps = detailEpisodes.length > 0 ? detailEpisodes : await api.getEpisodes(item.Id);
            if (eps.length === 0) {
              setPlaybackError("该剧集暂无可播放的分集。");
              setPlaybackLoading(false);
              return;
            }
            targetItem = eps[0];
          }
        }

        const info = await api.getPlaybackInfo(targetItem.Id, true, preferredSourceId ?? null);
        const sources = info.MediaSources ?? targetItem.MediaSources ?? [];
        const chosen =
          (preferredSourceId ? sources.find((s) => s.Id === preferredSourceId) : null) ??
          pickBestMediaSource(sources);

        if (!chosen) {
          setPlaybackError("未获取到可用媒体源，请切换线路或使用外部客户端播放。");
          setPlaybackLoading(false);
          return;
        }

        const subs = getSubtitleStreams(chosen);
        const defaultSub = subs.find((s) => s.IsDefault) ?? null;

        setPlayingItem(targetItem);
        setPlaybackInfo(info);
        setSelectedSourceId(chosen.Id ?? "");
        setSelectedSubtitleIndex(defaultSub?.Index ?? null);
        playingContextRef.current = {
          item: targetItem,
          playSessionId: info.PlaySessionId,
          mediaSourceId: chosen.Id,
        };
      } catch (err) {
        setPlaybackError(err instanceof Error ? err.message : "获取播放地址失败");
      } finally {
        setPlaybackLoading(false);
      }
    },
    [api, detailEpisodes, flushStopReport, quotaBlocked],
  );

  // Active source & tracks
  const availableSources = useMemo(
    () => playbackInfo?.MediaSources ?? playingItem?.MediaSources ?? [],
    [playbackInfo, playingItem],
  );
  const activeSource = useMemo(() => {
    if (availableSources.length === 0) return null;
    return availableSources.find((s) => s.Id === selectedSourceId) ?? availableSources[0];
  }, [availableSources, selectedSourceId]);

  const audioStreams = useMemo(() => getAudioStreams(activeSource), [activeSource]);
  const subtitleStreams = useMemo(() => getSubtitleStreams(activeSource), [activeSource]);

  const resolvedStreamUrl = useMemo(() => {
    if (!api || !playingItem || !activeSource) return null;
    if (activeSource.DirectStreamUrl) {
      return api.streamUrl(activeSource.DirectStreamUrl);
    }
    return api.hlsUrl(playingItem.Id, activeSource.Id);
  }, [api, playingItem, activeSource]);

  // ── Mount Video / HLS Pipeline ───────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !api || !playingItem || !resolvedStreamUrl) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isHlsStream = /\.m3u8(\?|$)/i.test(resolvedStreamUrl);
    if (isHlsStream && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        xhrSetup: (xhr, url) => {
          if (isSameOriginUrl(url, api.baseUrl)) {
            xhr.setRequestHeader("X-Emby-Token", api.token);
            if (api.webPlayerProof) {
              xhr.setRequestHeader(WEB_PLAYER_HEADER_NAME, api.webPlayerProof);
            }
          }
        },
      });
      hlsRef.current = hls;
      hls.loadSource(resolvedStreamUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          setStreamWarning(
            "HLS 流播放异常（可能是浏览器编解码不支持或网络中断），可尝试切换片源版本或线路。",
          );
        }
      });
    } else {
      video.src = resolvedStreamUrl;
    }

    video.playbackRate = playbackRate;

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [api, playingItem, resolvedStreamUrl, playbackRate]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      flushStopReport();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [flushStopReport]);

  // Apply playback rate live
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // ── Video Event Handlers (Resume + Progress Reporting) ───────────────────
  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video || !playingItem || hasSeekedResumeRef.current) return;
    const resumeSec = ticksToSeconds(playingItem.UserData?.PlaybackPositionTicks);
    if (resumeSec > 5 && (!video.duration || resumeSec < video.duration - 10)) {
      video.currentTime = resumeSec;
    }
    hasSeekedResumeRef.current = true;
  };

  const handleVideoPlay = () => {
    if (!api || !playingItem || !videoRef.current) return;
    void api
      .reportStart({
        ItemId: playingItem.Id,
        PositionTicks: secondsToTicks(videoRef.current.currentTime),
        RunTimeTicks: playingItem.RunTimeTicks,
        IsPaused: false,
        PlaySessionId: playbackInfo?.PlaySessionId,
        MediaSourceId: activeSource?.Id,
      })
      .catch(() => {});
  };

  const handleVideoTimeUpdate = () => {
    if (!api || !playingItem || !videoRef.current) return;
    const now = Date.now();
    if (now - lastReportTsRef.current < 10_000) return;
    lastReportTsRef.current = now;
    void api
      .reportProgress({
        ItemId: playingItem.Id,
        PositionTicks: secondsToTicks(videoRef.current.currentTime),
        RunTimeTicks: playingItem.RunTimeTicks,
        IsPaused: videoRef.current.paused,
        PlaySessionId: playbackInfo?.PlaySessionId,
        MediaSourceId: activeSource?.Id,
      })
      .catch(() => {});
  };

  const handleVideoPause = () => {
    if (!api || !playingItem || !videoRef.current) return;
    void api
      .reportProgress({
        ItemId: playingItem.Id,
        PositionTicks: secondsToTicks(videoRef.current.currentTime),
        RunTimeTicks: playingItem.RunTimeTicks,
        IsPaused: true,
        PlaySessionId: playbackInfo?.PlaySessionId,
        MediaSourceId: activeSource?.Id,
      })
      .catch(() => {});
  };

  const handleTogglePiP = async () => {
    const video = videoRef.current;
    if (!video || typeof document === "undefined" || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      // ignore PiP denial
    }
  };

  // Next episode lookup when playing a Series episode
  const nextEpisode = useMemo(() => {
    if (!playingItem || playingItem.Type !== "Episode" || detailEpisodes.length === 0) return null;
    const idx = detailEpisodes.findIndex((ep) => ep.Id === playingItem.Id);
    if (idx < 0 || idx >= detailEpisodes.length - 1) return null;
    return detailEpisodes[idx + 1];
  }, [playingItem, detailEpisodes]);

  // ── Detail Favorites & Played Toggle ─────────────────────────────────────
  const handleToggleFavorite = async () => {
    if (!api || !detailItem) return;
    const isFav = Boolean(detailItem.UserData?.IsFavorite);
    try {
      if (isFav) {
        await api.unfavorite(detailItem.Id);
      } else {
        await api.favorite(detailItem.Id);
      }
      setDetailItem((prev) =>
        prev ? { ...prev, UserData: { ...prev.UserData, IsFavorite: !isFav } } : prev,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "更新收藏状态失败");
    }
  };

  const handleTogglePlayed = async () => {
    if (!api || !detailItem) return;
    const isPlayed = Boolean(detailItem.UserData?.Played);
    try {
      if (isPlayed) {
        await api.markUnplayed(detailItem.Id);
      } else {
        await api.markPlayed(detailItem.Id);
      }
      setDetailItem((prev) =>
        prev ? { ...prev, UserData: { ...prev.UserData, Played: !isPlayed } } : prev,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "更新观影状态失败");
    }
  };

  const handleHideResume = async (itemId: string) => {
    if (!api) return;
    try {
      await api.hideFromResume(itemId);
      setResumeItems((prev) => prev.filter((item) => item.Id !== itemId));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "移除继续观看失败");
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
    setPageIndex(0);
    setViewMode("library");
  };

  const openLibraryView = (parentId = "") => {
    setSelectedParentId(parentId);
    setActiveSearch("");
    setSearchInput("");
    setFilterKey("ALL");
    setPageIndex(0);
    setViewMode("library");
  };

  // Filtered episodes by selected season
  const visibleEpisodes = useMemo(() => {
    if (!selectedSeasonId) return detailEpisodes;
    const season = detailSeasons.find((s) => s.Id === selectedSeasonId);
    if (!season) return detailEpisodes;
    const seasonNum = season.IndexNumber;
    return detailEpisodes.filter(
      (ep) => ep.ParentId === selectedSeasonId || (seasonNum != null && ep.ParentIndexNumber === seasonNum),
    );
  }, [detailEpisodes, detailSeasons, selectedSeasonId]);

  const activeSubtitleStream = useMemo(() => {
    if (selectedSubtitleIndex == null) return null;
    return subtitleStreams.find((s) => s.Index === selectedSubtitleIndex) ?? null;
  }, [selectedSubtitleIndex, subtitleStreams]);

  const activeSubtitleUrl = useMemo(() => {
    if (!api || !playingItem || !activeSubtitleStream) return null;
    return api.resolveSubtitleUrl(playingItem.Id, activeSubtitleStream, activeSource?.Id);
  }, [api, playingItem, activeSubtitleStream, activeSource?.Id]);

  // ── Guard: Disabled Web Player ───────────────────────────────────────────
  if (!webPlayerEnabled) {
    return (
      <div className="portal-card p-8 text-center space-y-3" data-testid="native-player-disabled">
        <MonitorPlay className="w-8 h-8 text-ink-muted mx-auto" />
        <h2 className="text-lg font-semibold">网页播放器未开启</h2>
        <p className="text-sm text-ink-muted max-w-md mx-auto">
          管理员当前关闭了站点或当前账号的网页端直连播放权限，请前往「客户端线路」使用 Infuse、SenPlayer 或 Emby 官方客户端观影。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="native-player-page">
      {/* Header & Server Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <MonitorPlay className="w-5 h-5 text-accent" />
            网页播放器
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            直连播放节点浏览片库与原生 HTML5 / HLS 播放，支持片源切换、外挂 WebVTT 字幕与断点续播。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {servers.length > 0 && (
            <div className="flex items-center gap-1.5 rounded-control border border-border bg-surface-elevated px-2.5 py-1.5 text-xs">
              <Server className="w-3.5 h-3.5 text-accent shrink-0" />
              <select
                aria-label="选择播放线路"
                className="bg-transparent text-ink outline-none text-xs"
                value={activeServer?.url ?? ""}
                onChange={(e) => {
                  closePlayer();
                  selectServer(e.target.value);
                  setViewMode("home");
                }}
              >
                {servers.map((srv) => {
                  const lat = latencies[srv.url];
                  const latText = lat?.reachable && lat.latencyMs != null ? ` (${lat.latencyMs}ms)` : "";
                  return (
                    <option key={srv.id} value={srv.url}>
                      {srv.name}
                      {latText}
                    </option>
                  );
                })}
              </select>
            </div>
          )}
          <button
            type="button"
            className="portal-btn-secondary text-xs"
            onClick={() => void reconnect(activeServer?.url)}
            disabled={connecting}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${connecting ? "animate-spin" : ""}`} />
            测速重连
          </button>
        </div>
      </div>

      {/* Banners: Quota block / Mixed Content / Errors */}
      {quotaBlocked && (
        <div
          className="rounded-control border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger flex items-start gap-2.5"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">当前周期播放流量已耗尽</div>
            <div className="text-xs opacity-90 mt-0.5">
              您仍可浏览片库与管理收藏，播放流已暂停
              {config?.playbackResetAt
                ? `，将于 ${new Date(config.playbackResetAt).toLocaleString("zh-CN", { hour12: false })} 重置。`
                : "。"}
            </div>
          </div>
        </div>
      )}

      {mixedContent && (
        <div className="rounded-control border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            当前门户为 HTTPS，而所选播放线路 ({activeServer?.url}) 为 HTTP，浏览器可能会阻止混合内容加载，建议切换 HTTPS 线路。
          </span>
        </div>
      )}

      {(connectError || actionError || playbackError) && (
        <div className="rounded-control border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">
          {playbackError || actionError || connectError?.message}
        </div>
      )}

      {/* Active Playback Stage */}
      {(playingItem || playbackLoading) && (
        <section className="portal-card overflow-hidden border-accent/40" data-testid="player-stage">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-border bg-surface-muted/40">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                {playingItem
                  ? playingItem.SeriesName
                    ? `${playingItem.SeriesName} · S${playingItem.ParentIndexNumber ?? 1}E${playingItem.IndexNumber ?? 1} ${playingItem.Name ?? ""}`
                    : playingItem.Name || "正在播放"
                  : "正在解析播放源..."}
              </div>
              {activeSource && (
                <div className="text-[11px] text-ink-muted truncate">
                  {formatSourceLabel(activeSource, 0)}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              {nextEpisode && (
                <button
                  type="button"
                  className="portal-btn text-xs py-1 px-2.5"
                  onClick={() => void startPlayback(nextEpisode)}
                >
                  下一集 E{nextEpisode.IndexNumber ?? "?"}
                </button>
              )}
              <button
                type="button"
                className="portal-btn-secondary text-xs py-1 px-2"
                onClick={closePlayer}
                aria-label="关闭播放器"
              >
                <X className="w-3.5 h-3.5" />
                关闭
              </button>
            </div>
          </div>

          {playbackLoading ? (
            <div className="aspect-video bg-black flex items-center justify-center text-white/80 gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin" />
              正在加载视频流...
            </div>
          ) : (
            <div className="bg-black relative">
              <video
                ref={videoRef}
                controls
                playsInline
                crossOrigin="anonymous"
                className="w-full aspect-video max-h-[70vh] bg-black"
                onLoadedMetadata={handleLoadedMetadata}
                onPlay={handleVideoPlay}
                onTimeUpdate={handleVideoTimeUpdate}
                onPause={handleVideoPause}
                onEnded={() => {
                  flushStopReport();
                  if (nextEpisode) {
                    void startPlayback(nextEpisode);
                  }
                }}
              >
                {activeSubtitleUrl && (
                  <track
                    key={`${playingItem?.Id}-${selectedSubtitleIndex}`}
                    kind="subtitles"
                    src={activeSubtitleUrl}
                    label={activeSubtitleStream?.DisplayTitle || activeSubtitleStream?.Language || "字幕"}
                    srcLang={activeSubtitleStream?.Language || "zh"}
                    default
                  />
                )}
              </video>
            </div>
          )}

          {streamWarning && (
            <div className="px-4 py-2 text-xs text-warning bg-warning/10 border-t border-warning/30">
              {streamWarning}
            </div>
          )}

          {/* Playback Controls Bar: Source / Audio / Subtitle / Rate / PiP */}
          {playingItem && !playbackLoading && (
            <div className="p-3.5 flex flex-wrap items-center gap-3 text-xs border-t border-border bg-surface-elevated">
              {availableSources.length > 1 && (
                <label className="flex items-center gap-1.5">
                  <span className="text-ink-muted">片源:</span>
                  <select
                    className="portal-input py-1 px-2 text-xs w-auto"
                    value={activeSource?.Id ?? ""}
                    onChange={(e) => void startPlayback(playingItem, e.target.value)}
                  >
                    {availableSources.map((src, idx) => (
                      <option key={src.Id ?? idx} value={src.Id ?? ""}>
                        {formatSourceLabel(src, idx)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {audioStreams.length > 0 && (
                <div className="flex items-center gap-1 text-ink-muted">
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>
                    音轨:{" "}
                    {audioStreams
                      .slice(0, 2)
                      .map((a) => a.DisplayTitle || a.Language || a.Codec || "默认")
                      .join(" / ")}
                  </span>
                </div>
              )}

              {subtitleStreams.length > 0 && (
                <label className="flex items-center gap-1.5">
                  <Subtitles className="w-3.5 h-3.5 text-ink-muted" />
                  <select
                    aria-label="选择字幕"
                    className="portal-input py-1 px-2 text-xs w-auto"
                    value={selectedSubtitleIndex == null ? "" : String(selectedSubtitleIndex)}
                    onChange={(e) =>
                      setSelectedSubtitleIndex(e.target.value === "" ? null : Number(e.target.value))
                    }
                  >
                    <option value="">关闭字幕</option>
                    {subtitleStreams.map((sub, idx) => (
                      <option key={sub.Index ?? idx} value={String(sub.Index ?? idx)}>
                        {sub.DisplayTitle || sub.Title || sub.Language || `字幕 #${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="flex items-center gap-1.5">
                <span className="text-ink-muted">倍速:</span>
                <select
                  aria-label="播放倍速"
                  className="portal-input py-1 px-2 text-xs w-auto"
                  value={String(playbackRate)}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                >
                  {PLAYBACK_RATES.map((rate) => (
                    <option key={rate} value={String(rate)}>
                      {rate}x
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className="portal-btn-secondary text-xs py-1 px-2.5 ml-auto"
                onClick={() => void handleTogglePiP()}
              >
                <PictureInPicture2 className="w-3.5 h-3.5" />
                画中画
              </button>
            </div>
          )}
        </section>
      )}

      {/* Search & Mode Bar */}
      {api && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className={`px-3 py-1.5 rounded-control text-xs font-medium transition ${
                viewMode === "home"
                  ? "bg-accent text-accent-fg"
                  : "bg-surface-muted text-ink-muted hover:text-ink"
              }`}
              onClick={() => setViewMode("home")}
            >
              发现首页
            </button>
            <button
              type="button"
              className={`px-3 py-1.5 rounded-control text-xs font-medium transition ${
                viewMode === "library" && !selectedParentId
                  ? "bg-accent text-accent-fg"
                  : "bg-surface-muted text-ink-muted hover:text-ink"
              }`}
              onClick={() => openLibraryView("")}
            >
              全部片库
            </button>
            {views.map((v) => (
              <button
                key={v.Id}
                type="button"
                className={`px-3 py-1.5 rounded-control text-xs font-medium transition ${
                  viewMode === "library" && selectedParentId === v.Id
                    ? "bg-accent text-accent-fg"
                    : "bg-surface-muted text-ink-muted hover:text-ink"
                }`}
                onClick={() => openLibraryView(v.Id)}
              >
                {v.Name}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className="portal-input pl-8 py-1.5 text-xs"
                placeholder="搜索片名、演员..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <button type="submit" className="portal-btn text-xs py-1.5 px-3">
              搜索
            </button>
          </form>
        </div>
      )}

      {/* Connecting / Empty Servers */}
      {connecting && !api ? (
        <div className="flex items-center justify-center py-16 text-ink-muted gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          正在探测播放线路并连接...
        </div>
      ) : !api ? (
        <div className="portal-card p-8 text-center space-y-2">
          <Server className="w-7 h-7 text-ink-muted mx-auto" />
          <div className="text-sm font-medium">暂无可用播放线路</div>
          <p className="text-xs text-ink-muted">
            请确认您的账号有效且管理员已分配可用播放节点。
          </p>
        </div>
      ) : viewMode === "home" ? (
        /* ── HOME VIEW ─────────────────────────────────────────────────────── */
        <div className="space-y-6">
          {homeLoading && resumeItems.length === 0 && latestByView.length === 0 ? (
            <div className="flex items-center justify-center py-14 text-ink-muted gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin" />
              正在加载片库内容...
            </div>
          ) : (
            <>
              {/* Continue Watching */}
              {resumeItems.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <Clock className="w-4 h-4 text-accent" />
                    继续观看
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {resumeItems.map((item) => {
                      const pct = getProgressPercent(item);
                      const img = api.imageUrl(
                        item.SeriesId || item.Id,
                        "Primary",
                        item.SeriesPrimaryImageTag || item.ImageTags?.Primary,
                        320,
                      );
                      return (
                        <div
                          key={item.Id}
                          className="portal-card p-3 flex items-center gap-3 hover:border-accent/50 transition"
                        >
                          <div className="w-14 h-20 rounded bg-surface-muted overflow-hidden shrink-0 flex items-center justify-center">
                            {img && (item.ImageTags?.Primary || item.SeriesPrimaryImageTag) ? (
                              <img src={img} alt={item.Name || ""} className="w-full h-full object-cover" />
                            ) : (
                              <Film className="w-5 h-5 text-ink-muted" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="text-sm font-medium truncate">
                              {item.SeriesName ? `${item.SeriesName} · ${item.Name}` : item.Name}
                            </div>
                            <div className="text-[11px] text-ink-muted flex items-center gap-2">
                              {item.ParentIndexNumber != null && item.IndexNumber != null && (
                                <span>
                                  S{item.ParentIndexNumber}E{item.IndexNumber}
                                </span>
                              )}
                              <span>已看 {pct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-surface-muted overflow-hidden">
                              <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                            <div className="flex items-center gap-2 pt-0.5">
                              <button
                                type="button"
                                className="portal-btn text-[11px] py-1 px-2.5"
                                onClick={() => void startPlayback(item)}
                                disabled={quotaBlocked}
                              >
                                <Play className="w-3 h-3" />
                                续播
                              </button>
                              <button
                                type="button"
                                className="text-[11px] text-ink-muted hover:text-ink"
                                onClick={() => void openDetail(item)}
                              >
                                详情
                              </button>
                              <button
                                type="button"
                                className="text-[11px] text-ink-muted hover:text-danger ml-auto"
                                onClick={() => void handleHideResume(item.Id)}
                              >
                                移除
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Latest Per View */}
              {latestByView.map(({ view, items }) => (
                <section key={view.Id} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">最新入库 · {view.Name}</h2>
                    <button
                      type="button"
                      className="text-xs text-accent hover:underline"
                      onClick={() => openLibraryView(view.Id)}
                    >
                      查看全部 →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {items.map((item) => {
                      const img = item.ImageTags?.Primary
                        ? api.imageUrl(item.Id, "Primary", item.ImageTags.Primary, 360)
                        : null;
                      return (
                        <button
                          key={item.Id}
                          type="button"
                          onClick={() => void openDetail(item)}
                          className="portal-card overflow-hidden text-left hover:border-accent/60 transition group"
                        >
                          <div className="aspect-[2/3] bg-surface-muted relative overflow-hidden flex items-center justify-center">
                            {img ? (
                              <img
                                src={img}
                                alt={item.Name || ""}
                                className="w-full h-full object-cover group-hover:scale-105 transition"
                              />
                            ) : (
                              <Film className="w-7 h-7 text-ink-muted" />
                            )}
                            {item.CommunityRating != null && (
                              <span className="absolute top-1.5 right-1.5 rounded bg-black/70 text-white text-[10px] px-1.5 py-0.5 flex items-center gap-0.5">
                                <Star className="w-2.5 h-2.5 text-warning fill-warning" />
                                {item.CommunityRating.toFixed(1)}
                              </span>
                            )}
                          </div>
                          <div className="p-2">
                            <div className="text-xs font-medium truncate">{item.Name}</div>
                            <div className="text-[11px] text-ink-muted">
                              {item.ProductionYear || (item.Type === "Series" ? "剧集" : "影片")}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}

              {!homeLoading && resumeItems.length === 0 && latestByView.length === 0 && (
                <div className="portal-card p-8 text-center text-sm text-ink-muted">
                  当前线路暂无可展示的媒体内容。
                </div>
              )}
            </>
          )}
        </div>
      ) : viewMode === "library" ? (
        /* ── LIBRARY BROWSE / SEARCH VIEW ─────────────────────────────────── */
        <div className="space-y-4">
          <div className="portal-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "ALL", label: "全部" },
                  { id: "IsFavorite", label: "我的收藏" },
                  { id: "IsUnplayed", label: "未看" },
                  { id: "IsPlayed", label: "已看" },
                ] as Array<{ id: EmbyFilterKey | "ALL"; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`px-2.5 py-1 rounded-control transition ${
                    filterKey === f.id
                      ? "bg-accent text-accent-fg font-medium"
                      : "bg-surface-muted text-ink-muted hover:text-ink"
                  }`}
                  onClick={() => {
                    setFilterKey(f.id);
                    setPageIndex(0);
                  }}
                >
                  {f.label}
                </button>
              ))}
              {activeSearch && (
                <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent/15 text-accent">
                  关键词: {activeSearch}
                  <button
                    type="button"
                    aria-label="清除搜索"
                    onClick={() => {
                      setActiveSearch("");
                      setSearchInput("");
                      setPageIndex(0);
                    }}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>

            <label className="flex items-center gap-1.5">
              <span className="text-ink-muted">排序:</span>
              <select
                className="portal-input py-1 px-2 text-xs w-auto"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as EmbySortBy);
                  setPageIndex(0);
                }}
              >
                <option value="DateCreated">最近入库</option>
                <option value="PremiereDate">发行日期</option>
                <option value="CommunityRating">评分最高</option>
                <option value="SortName">名称排序</option>
              </select>
            </label>
          </div>

          {libraryLoading ? (
            <div className="flex items-center justify-center py-14 text-ink-muted gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin" />
              正在加载片库...
            </div>
          ) : libraryItems.length === 0 ? (
            <div className="portal-card p-8 text-center space-y-3">
              <div className="text-sm text-ink-muted">
                {activeSearch ? `片库中未找到与「${activeSearch}」匹配的作品。` : "当前筛选条件下暂无影片。"}
              </div>
              {activeSearch && onRequestSubscribe && (
                <button
                  type="button"
                  className="portal-btn text-xs"
                  onClick={() => onRequestSubscribe(activeSearch)}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  去求片订阅「{activeSearch}」
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {libraryItems.map((item) => {
                  const img = item.ImageTags?.Primary
                    ? api.imageUrl(item.Id, "Primary", item.ImageTags.Primary, 360)
                    : null;
                  return (
                    <button
                      key={item.Id}
                      type="button"
                      onClick={() => void openDetail(item)}
                      className="portal-card overflow-hidden text-left hover:border-accent/60 transition group"
                    >
                      <div className="aspect-[2/3] bg-surface-muted relative overflow-hidden flex items-center justify-center">
                        {img ? (
                          <img
                            src={img}
                            alt={item.Name || ""}
                            className="w-full h-full object-cover group-hover:scale-105 transition"
                          />
                        ) : (
                          <Film className="w-7 h-7 text-ink-muted" />
                        )}
                        {item.UserData?.Played && (
                          <span className="absolute top-1.5 left-1.5 rounded bg-success/90 text-white p-0.5">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                        {item.CommunityRating != null && (
                          <span className="absolute top-1.5 right-1.5 rounded bg-black/70 text-white text-[10px] px-1.5 py-0.5 flex items-center gap-0.5">
                            <Star className="w-2.5 h-2.5 text-warning fill-warning" />
                            {item.CommunityRating.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <div className="p-2">
                        <div className="text-xs font-medium truncate">{item.Name}</div>
                        <div className="text-[11px] text-ink-muted">
                          {item.ProductionYear || (item.Type === "Series" ? "剧集" : "影片")}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {libraryTotal > PAGE_SIZE && (
                <div className="flex items-center justify-between text-xs pt-2">
                  <span className="text-ink-muted">
                    共 {libraryTotal} 项 · 第 {pageIndex + 1} / {Math.ceil(libraryTotal / PAGE_SIZE)} 页
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="portal-btn-secondary text-xs py-1 px-3"
                      disabled={pageIndex === 0}
                      onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                    >
                      上一页
                    </button>
                    <button
                      type="button"
                      className="portal-btn-secondary text-xs py-1 px-3"
                      disabled={(pageIndex + 1) * PAGE_SIZE >= libraryTotal}
                      onClick={() => setPageIndex((p) => p + 1)}
                    >
                      下一页
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        /* ── DETAIL VIEW ───────────────────────────────────────────────────── */
        <div className="space-y-5" data-testid="player-detail-view">
          <button
            type="button"
            className="portal-btn-secondary text-xs"
            onClick={() => setViewMode(previousViewMode)}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回列表
          </button>

          {detailLoading || !detailItem ? (
            <div className="flex items-center justify-center py-14 text-ink-muted gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin" />
              正在加载详情...
            </div>
          ) : (
            <>
              <section className="portal-card p-5 flex flex-col sm:flex-row gap-5">
                <div className="w-36 sm:w-44 aspect-[2/3] rounded-control bg-surface-muted overflow-hidden shrink-0 flex items-center justify-center">
                  {detailItem.ImageTags?.Primary ? (
                    <img
                      src={api.imageUrl(detailItem.Id, "Primary", detailItem.ImageTags.Primary, 480) ?? ""}
                      alt={detailItem.Name || ""}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Film className="w-10 h-10 text-ink-muted" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-3">
                  <div>
                    <h2 className="text-xl font-bold">{detailItem.Name}</h2>
                    {detailItem.OriginalTitle && detailItem.OriginalTitle !== detailItem.Name && (
                      <div className="text-xs text-ink-muted mt-0.5">{detailItem.OriginalTitle}</div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    {detailItem.ProductionYear && <span>{detailItem.ProductionYear}</span>}
                    {detailItem.OfficialRating && (
                      <span className="px-1.5 py-0.5 rounded bg-surface-muted">{detailItem.OfficialRating}</span>
                    )}
                    {detailItem.CommunityRating != null && (
                      <span className="inline-flex items-center gap-1 text-warning font-medium">
                        <Star className="w-3.5 h-3.5 fill-warning" />
                        {detailItem.CommunityRating.toFixed(1)}
                      </span>
                    )}
                    {detailItem.RunTimeTicks ? <span>{formatDuration(detailItem.RunTimeTicks)}</span> : null}
                  </div>

                  {detailItem.Genres && detailItem.Genres.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {detailItem.Genres.map((g) => (
                        <span
                          key={g}
                          className="text-[11px] px-2 py-0.5 rounded-full bg-surface-muted text-ink-muted"
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                  )}

                  {detailItem.Overview && (
                    <p className="text-sm text-ink-muted leading-relaxed">{detailItem.Overview}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      className="portal-btn text-xs"
                      onClick={() => void startPlayback(detailItem)}
                      disabled={quotaBlocked || playbackLoading}
                    >
                      <Play className="w-3.5 h-3.5" />
                      {detailItem.Type === "Series"
                        ? "播放下一集"
                        : getProgressPercent(detailItem) > 0
                          ? `继续播放 (${getProgressPercent(detailItem)}%)`
                          : "立即播放"}
                    </button>
                    <button
                      type="button"
                      className="portal-btn-secondary text-xs"
                      onClick={() => void handleToggleFavorite()}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          detailItem.UserData?.IsFavorite ? "text-danger fill-danger" : ""
                        }`}
                      />
                      {detailItem.UserData?.IsFavorite ? "已收藏" : "加入收藏"}
                    </button>
                    <button
                      type="button"
                      className="portal-btn-secondary text-xs"
                      onClick={() => void handleTogglePlayed()}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {detailItem.UserData?.Played ? "标记未看" : "标记已看"}
                    </button>
                  </div>
                </div>
              </section>

              {/* Series Seasons & Episodes */}
              {detailItem.Type === "Series" && (
                <section className="portal-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm">选集播放</h3>
                    {detailSeasons.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {detailSeasons.map((season) => (
                          <button
                            key={season.Id}
                            type="button"
                            className={`px-2.5 py-1 rounded-control text-xs transition ${
                              selectedSeasonId === season.Id
                                ? "bg-accent text-accent-fg font-medium"
                                : "bg-surface-muted text-ink-muted hover:text-ink"
                            }`}
                            onClick={() => setSelectedSeasonId(season.Id)}
                          >
                            {season.Name || `第 ${season.IndexNumber ?? "?"} 季`}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {visibleEpisodes.length === 0 ? (
                    <div className="text-xs text-ink-muted py-4">当前季暂无分集。</div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {visibleEpisodes.map((ep) => {
                        const pct = getProgressPercent(ep);
                        const isPlaying = playingItem?.Id === ep.Id;
                        return (
                          <button
                            key={ep.Id}
                            type="button"
                            disabled={quotaBlocked}
                            onClick={() => void startPlayback(ep)}
                            className={`p-3 rounded-control border text-left transition flex items-start gap-3 ${
                              isPlaying
                                ? "border-accent bg-accent/10"
                                : "border-border hover:border-accent/50 bg-surface"
                            }`}
                          >
                            <div className="w-8 h-8 rounded bg-surface-muted flex items-center justify-center text-xs font-semibold shrink-0">
                              E{ep.IndexNumber ?? "?"}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="text-xs font-semibold truncate">{ep.Name || `第 ${ep.IndexNumber} 集`}</div>
                              {ep.Overview && (
                                <div className="text-[11px] text-ink-muted line-clamp-2">{ep.Overview}</div>
                              )}
                              <div className="flex items-center gap-2 text-[10px] text-ink-muted">
                                {ep.RunTimeTicks ? <span>{formatDuration(ep.RunTimeTicks)}</span> : null}
                                {ep.UserData?.Played && <span className="text-success">已看</span>}
                                {!ep.UserData?.Played && pct > 0 && <span>已播 {pct}%</span>}
                              </div>
                            </div>
                            <Play className="w-4 h-4 text-accent shrink-0 mt-1" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* Similar Recommendations */}
              {detailSimilar.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold">相似推荐</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                    {detailSimilar.map((sim) => (
                      <button
                        key={sim.Id}
                        type="button"
                        onClick={() => void openDetail(sim)}
                        className="portal-card p-2 text-left hover:border-accent/60 transition"
                      >
                        <div className="text-xs font-medium truncate">{sim.Name}</div>
                        <div className="text-[11px] text-ink-muted">{sim.ProductionYear || sim.Type}</div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
