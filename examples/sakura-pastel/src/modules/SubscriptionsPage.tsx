import type {
  SubscriptionCatalogSearchItem,
  SubscriptionLibraryCheckResponse,
  SubscriptionSeasonEpisodesResponse,
  TorrentParseResponse,
} from "@yiyi/portal-sdk";
import {
  CheckCircle2,
  Film,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useSubscriptions } from "@yiyi/portal-sdk/react";

export interface SubscriptionsPageProps {
  initialQuery?: string;
  onInitialQueryConsumed?: () => void;
  onOpenPlayer?: () => void;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: "待审核",
  APPROVED: "已通过",
  DISPATCHED: "追更/下载中",
  COMPLETED: "已入库",
  REJECTED: "已拒绝",
  CANCELLED: "已取消",
  FAILED: "投递失败",
};

const COMPLETENESS_LABELS: Record<string, string> = {
  COMPLETE: "片库已完整",
  UP_TO_DATE_AIRING: "连载已追平",
  PARTIAL: "部分缺集",
  MISSING: "暂未入库",
  UNAIRED: "尚未开播",
};

export function SubscriptionsPage({
  initialQuery,
  onInitialQueryConsumed,
  onOpenPlayer,
}: SubscriptionsPageProps) {
  const {
    overview,
    loading,
    submitting,
    error,
    reload,
    search,
    checkLibrary,
    getSeasonEpisodes,
    parseTorrent,
    submit,
    withdraw,
    submitTorrent,
    withdrawTorrent,
  } = useSubscriptions();

  const [subTab, setSubTab] = useState<"search" | "mine" | "community" | "torrents">("search");
  const [query, setQuery] = useState(initialQuery ?? "");
  const [mediaTypeFilter, setMediaTypeFilter] = useState<"ALL" | "MOVIE" | "TV">("ALL");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SubscriptionCatalogSearchItem[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] = useState<SubscriptionCatalogSearchItem | null>(null);
  const [libraryCheck, setLibraryCheck] = useState<SubscriptionLibraryCheckResponse | null>(null);
  const [checkingLibrary, setCheckingLibrary] = useState(false);
  const [selectedSeasons, setSelectedSeasons] = useState<number[]>([]);
  const [seasonEpisodes, setSeasonEpisodes] = useState<SubscriptionSeasonEpisodesResponse | null>(null);
  const [requestIntent, setRequestIntent] = useState<"MISSING" | "WASH">("MISSING");
  const [requestNote, setRequestNote] = useState("");
  const [targetResolution, setTargetResolution] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Torrent upload state
  const [torrentFile, setTorrentFile] = useState<File | null>(null);
  const [parsingTorrent, setParsingTorrent] = useState(false);
  const [parsedTorrent, setParsedTorrent] = useState<TorrentParseResponse | null>(null);
  const [torrentTargetTmdbId, setTorrentTargetTmdbId] = useState<number | null>(null);
  const [torrentTargetMediaType, setTorrentTargetMediaType] = useState<"MOVIE" | "TV">("MOVIE");
  const [torrentSeason, setTorrentSeason] = useState<number>(1);
  const [torrentNote, setTorrentNote] = useState("");

  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      setQuery(initialQuery.trim());
      setSubTab("search");
      onInitialQueryConsumed?.();
    }
  }, [initialQuery, onInitialQueryConsumed]);

  const handleSearch = async (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearching(true);
    setSearchError(null);
    setSelectedItem(null);
    setLibraryCheck(null);
    setSeasonEpisodes(null);
    try {
      const res = await search(trimmed, mediaTypeFilter);
      setSearchResults(res.items ?? []);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "检索失败");
    } finally {
      setSearching(false);
    }
  };

  const handleInspect = async (item: SubscriptionCatalogSearchItem) => {
    setSelectedItem(item);
    setLibraryCheck(null);
    setSeasonEpisodes(null);
    setRequestIntent("MISSING");
    setRequestNote("");
    setTargetResolution("");
    setCheckingLibrary(true);
    setFeedback(null);
    try {
      const check = await checkLibrary(item.mediaType, item.tmdbId);
      setLibraryCheck(check);
      if (item.mediaType === "TV") {
        const missingSeasons = check.seasons
          .filter((s) => s.completeness === "MISSING" || s.completeness === "PARTIAL")
          .map((s) => s.seasonNumber);
        setSelectedSeasons(
          missingSeasons.length > 0
            ? missingSeasons
            : check.seasons[0]
              ? [check.seasons[0].seasonNumber]
              : [],
        );
      } else {
        setSelectedSeasons([]);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "片库状态检查失败");
    } finally {
      setCheckingLibrary(false);
    }
  };

  const handleLoadEpisodes = async (tmdbId: number, seasonNumber: number) => {
    try {
      const res = await getSeasonEpisodes(tmdbId, seasonNumber);
      setSeasonEpisodes(res);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "加载分集详情失败");
    }
  };

  const handleSubmitSubscription = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setFeedback(null);
    setSearchError(null);
    const res = await submit({
      mediaType: selectedItem.mediaType,
      tmdbId: selectedItem.tmdbId,
      seasons: selectedItem.mediaType === "TV" ? selectedSeasons : undefined,
      requestIntent,
      note: requestNote.trim() || undefined,
      targetResolution: targetResolution.trim() || undefined,
    });
    if (res) {
      setFeedback(res.message || "求片订阅已提交。");
      setSelectedItem(null);
      setLibraryCheck(null);
      setSubTab("mine");
    }
  };

  const handleParseTorrentFile = async (file: File | null) => {
    setTorrentFile(file);
    setParsedTorrent(null);
    setSearchError(null);
    if (!file) return;
    setParsingTorrent(true);
    try {
      const parsed = await parseTorrent(file);
      setParsedTorrent(parsed);
      const matched = parsed.autoMatchedItem ?? parsed.candidates[0] ?? null;
      setTorrentTargetTmdbId(matched?.tmdbId ?? null);
      setTorrentTargetMediaType(matched?.mediaType ?? parsed.likelyMediaType);
      setTorrentSeason(parsed.detectedSeason ?? 1);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "解析种子文件失败");
    } finally {
      setParsingTorrent(false);
    }
  };

  const handleSubmitTorrent = async (e: FormEvent) => {
    e.preventDefault();
    if (!torrentFile || !torrentTargetTmdbId) {
      setSearchError("请先上传种子并选择匹配的影视条目");
      return;
    }
    setFeedback(null);
    const created = await submitTorrent({
      file: torrentFile,
      mediaType: torrentTargetMediaType,
      tmdbId: torrentTargetTmdbId,
      seasonNumber: torrentTargetMediaType === "TV" ? torrentSeason : undefined,
      episodes:
        torrentTargetMediaType === "TV" && parsedTorrent?.detectedEpisodes.length
          ? parsedTorrent.detectedEpisodes
          : undefined,
      wholeSeason: torrentTargetMediaType === "TV" ? parsedTorrent?.wholeSeasonHint : undefined,
      requestIntent,
      note: torrentNote.trim() || undefined,
    });
    if (created) {
      setFeedback(`种子「${created.torrentName}」已提交审阅。`);
      setTorrentFile(null);
      setParsedTorrent(null);
      setTorrentNote("");
    }
  };

  if (loading && !overview) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        加载求片与订阅概览...
      </div>
    );
  }

  if (overview && !overview.portalEnabled) {
    return (
      <div className="portal-card p-8 text-center space-y-2" data-testid="native-subscriptions-disabled">
        <Film className="w-8 h-8 mx-auto text-ink-muted" />
        <h2 className="text-lg font-semibold">站点暂未开放自助求片订阅</h2>
        <p className="text-sm text-ink-muted">管理员当前关闭了门户求片入口。</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="native-subscriptions-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Film className="w-5 h-5 text-accent" />
            追更与求片订阅
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            检索片库缺集、提交求片或洗版申请，并跟踪自动入库进度。
          </p>
        </div>
        <button type="button" className="portal-btn-secondary text-xs" onClick={() => void reload()} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          刷新
        </button>
      </div>

      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="portal-card p-3.5">
            <div className="text-xs text-ink-muted">进行中订阅</div>
            <div className="text-lg font-bold mt-1">
              {overview.myActiveCount} / {overview.maxActivePerUser}
            </div>
          </div>
          <div className="portal-card p-3.5">
            <div className="text-xs text-ink-muted">今日已提交</div>
            <div className="text-lg font-bold mt-1">
              {overview.myTodayCount} / {overview.maxDailyPerUser}
            </div>
          </div>
          <div className="portal-card p-3.5">
            <div className="text-xs text-ink-muted">洗版申请</div>
            <div className="text-sm font-semibold mt-1.5">
              {overview.allowWashRequest ? "已开放" : "未开放"}
            </div>
          </div>
          <div className="portal-card p-3.5">
            <div className="text-xs text-ink-muted">种子投递</div>
            <div className="text-sm font-semibold mt-1.5">
              {overview.allowTorrentUpload
                ? `${overview.myTodayTorrentCount ?? 0} / ${overview.maxDailyTorrentUploads ?? 0}`
                : "未开放"}
            </div>
          </div>
        </div>
      )}

      {feedback && (
        <div className="rounded-control border border-success/40 bg-success/10 px-4 py-3 text-sm text-success flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {(error || searchError) && (
        <div className="rounded-control border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {searchError ?? error?.message}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { id: "search", label: "检索求片" },
            { id: "mine", label: `我的订阅 (${overview?.mySubscriptions.length ?? 0})` },
            { id: "community", label: `大家在追 (${overview?.communityActive.length ?? 0})` },
            ...(overview?.allowTorrentUpload
              ? [{ id: "torrents" as const, label: `种子投递 (${overview?.myTorrents?.length ?? 0})` }]
              : []),
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSubTab(item.id)}
            className={`px-3.5 py-1.5 rounded-control text-xs font-medium transition ${
              subTab === item.id
                ? "bg-accent text-accent-fg"
                : "bg-surface-muted text-ink-muted hover:text-ink"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {subTab === "search" && (
        <div className="space-y-4">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              className="portal-input flex-1"
              placeholder="输入片名、剧名或 TMDB ID 搜索..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              className="portal-input sm:w-32"
              value={mediaTypeFilter}
              onChange={(e) => setMediaTypeFilter(e.target.value as "ALL" | "MOVIE" | "TV")}
            >
              <option value="ALL">全部类型</option>
              <option value="MOVIE">电影</option>
              <option value="TV">剧集</option>
            </select>
            <button type="submit" className="portal-btn text-xs shrink-0" disabled={searching}>
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              搜索
            </button>
          </form>

          {selectedItem && (
            <section className="portal-card p-5 space-y-4 border-accent/40">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-base">
                    {selectedItem.title} {selectedItem.releaseYear ? `(${selectedItem.releaseYear})` : ""}
                  </h3>
                  {libraryCheck?.summaryText && (
                    <p className="text-xs text-ink-muted mt-1">{libraryCheck.summaryText}</p>
                  )}
                </div>
                <button
                  type="button"
                  className="portal-btn-secondary text-xs"
                  onClick={() => {
                    setSelectedItem(null);
                    setLibraryCheck(null);
                  }}
                >
                  关闭详情
                </button>
              </div>

              {checkingLibrary ? (
                <div className="flex items-center gap-2 text-xs text-ink-muted py-4">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  正在比对媒体库与缺集情况...
                </div>
              ) : (
                libraryCheck && (
                  <form onSubmit={handleSubmitSubscription} className="space-y-4">
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-surface-muted px-2.5 py-1">
                        片库状态：{COMPLETENESS_LABELS[libraryCheck.overallCompleteness] ?? libraryCheck.overallCompleteness}
                      </span>
                      {libraryCheck.qualityBadge && (
                        <span className="rounded-full bg-accent/15 text-accent px-2.5 py-1">
                          当前版本：{libraryCheck.qualityBadge}
                        </span>
                      )}
                      {libraryCheck.playableForViewer && onOpenPlayer && (
                        <button
                          type="button"
                          className="rounded-full bg-success/15 text-success px-2.5 py-1 font-medium"
                          onClick={onOpenPlayer}
                        >
                          片库已有，前往网页播放 →
                        </button>
                      )}
                    </div>

                    {selectedItem.mediaType === "TV" && libraryCheck.seasons.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-medium">选择要追更/求片的季：</div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {libraryCheck.seasons.map((s) => {
                            const checked = selectedSeasons.includes(s.seasonNumber);
                            return (
                              <div
                                key={s.seasonNumber}
                                className={`rounded-control border p-2.5 flex items-center justify-between gap-2 text-xs ${
                                  checked ? "border-accent bg-accent/10" : "border-border bg-surface-muted/40"
                                }`}
                              >
                                <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      setSelectedSeasons((prev) =>
                                        e.target.checked
                                          ? [...prev, s.seasonNumber]
                                          : prev.filter((n) => n !== s.seasonNumber),
                                      );
                                    }}
                                  />
                                  <span className="truncate font-medium">
                                    第 {s.seasonNumber} 季（已有 {s.existingEpisodeCount}/{s.airedEpisodes} 集）
                                  </span>
                                </label>
                                <button
                                  type="button"
                                  className="text-accent hover:underline shrink-0"
                                  onClick={() => void handleLoadEpisodes(selectedItem.tmdbId, s.seasonNumber)}
                                >
                                  分集
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {seasonEpisodes && (
                      <div className="rounded-control border border-border bg-surface-muted/30 p-3 space-y-2">
                        <div className="text-xs font-medium">
                          {seasonEpisodes.seasonName} 分集状态（已有 {seasonEpisodes.existingEpisodeCount}/{seasonEpisodes.totalEpisodes}）
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {seasonEpisodes.episodes.map((ep) => (
                            <span
                              key={ep.episodeNumber}
                              title={ep.name}
                              className={`px-2 py-0.5 rounded text-[11px] ${
                                ep.inLibrary
                                  ? "bg-success/15 text-success"
                                  : ep.aired
                                    ? "bg-warning/15 text-warning"
                                    : "bg-surface-muted text-ink-muted"
                              }`}
                            >
                              E{String(ep.episodeNumber).padStart(2, "0")}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-ink-muted mb-1">申请类型</label>
                        <select
                          className="portal-input"
                          value={requestIntent}
                          onChange={(e) => setRequestIntent(e.target.value as "MISSING" | "WASH")}
                        >
                          <option value="MISSING">补缺 / 追更</option>
                          {overview?.allowWashRequest && <option value="WASH">洗版（更高画质）</option>}
                        </select>
                      </div>
                      {requestIntent === "WASH" && (
                        <div>
                          <label className="block text-xs text-ink-muted mb-1">期望分辨率（选填）</label>
                          <input
                            className="portal-input"
                            placeholder="例如 2160p / 4K"
                            value={targetResolution}
                            onChange={(e) => setTargetResolution(e.target.value)}
                          />
                        </div>
                      )}
                      <div className={requestIntent === "WASH" ? "" : "sm:col-span-2"}>
                        <label className="block text-xs text-ink-muted mb-1">备注说明（选填）</label>
                        <input
                          className="portal-input"
                          placeholder="例如：希望中字 / 杜比视界版本"
                          value={requestNote}
                          onChange={(e) => setRequestNote(e.target.value)}
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="portal-btn text-xs"
                      disabled={submitting || (selectedItem.mediaType === "TV" && selectedSeasons.length === 0)}
                    >
                      {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                      提交求片订阅
                    </button>
                  </form>
                )
              )}
            </section>
          )}

          {searchResults.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {searchResults.map((item) => (
                <div
                  key={`${item.mediaType}-${item.tmdbId}`}
                  className="portal-card p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm truncate">{item.title}</span>
                      <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] text-ink-muted">
                        {item.mediaType === "MOVIE" ? "电影" : "剧集"}
                        {item.releaseYear ? ` · ${item.releaseYear}` : ""}
                      </span>
                    </div>
                    {item.overview && (
                      <p className="text-xs text-ink-muted line-clamp-2">{item.overview}</p>
                    )}
                    <div className="text-[11px] text-ink-muted">
                      状态：{item.libraryStatus.presence === "IN_LIBRARY" ? "片库已有" : item.libraryStatus.presence === "PARTIAL_IN_LIBRARY" ? "部分在库" : "未入库"}
                      {item.libraryStatus.activeVoterCount > 0 ? ` · ${item.libraryStatus.activeVoterCount} 人在求` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="portal-btn-secondary text-xs shrink-0"
                    onClick={() => void handleInspect(item)}
                  >
                    检查/求片
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === "mine" && (
        <div className="space-y-3">
          {(overview?.mySubscriptions.length ?? 0) === 0 ? (
            <div className="portal-card p-8 text-center text-sm text-ink-muted">
              暂无个人求片记录，可在「检索求片」中搜索并提交。
            </div>
          ) : (
            overview!.mySubscriptions.map((sub) => (
              <div
                key={sub.id}
                className="portal-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">
                      {sub.title}
                      {sub.mediaType === "TV" && sub.seasonNumber > 0 ? ` · 第 ${sub.seasonNumber} 季` : ""}
                    </span>
                    <span className="rounded-full bg-accent/15 text-accent px-2 py-0.5 text-[11px]">
                      {STATUS_LABELS[sub.status] ?? sub.status}
                    </span>
                    {sub.requestIntent === "WASH" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 text-warning px-2 py-0.5 text-[11px]">
                        <Sparkles className="w-3 h-3" />
                        洗版
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-ink-muted flex flex-wrap gap-3">
                    <span>投票数：{sub.voterCount}</span>
                    {sub.tmdbTotalEpisodes != null && (
                      <span>
                        片库进度：{sub.libraryExistingEpisodes}/{sub.tmdbTotalEpisodes} 集
                      </span>
                    )}
                    {sub.reviewNote && <span>审核备注：{sub.reviewNote}</span>}
                  </div>
                </div>
                {sub.status !== "COMPLETED" && sub.status !== "CANCELLED" && (
                  <button
                    type="button"
                    className="portal-btn-secondary text-xs border-danger/40 text-danger shrink-0"
                    disabled={submitting}
                    onClick={() => void withdraw(sub.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    撤回
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {subTab === "community" && (
        <div className="space-y-3">
          {(overview?.communityActive.length ?? 0) === 0 ? (
            <div className="portal-card p-8 text-center text-sm text-ink-muted">当前暂无社区活跃求片。</div>
          ) : (
            overview!.communityActive.map((sub) => (
              <div
                key={sub.id}
                className="portal-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">
                      {sub.title}
                      {sub.mediaType === "TV" && sub.seasonNumber > 0 ? ` · 第 ${sub.seasonNumber} 季` : ""}
                    </span>
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] text-ink-muted">
                      {STATUS_LABELS[sub.status] ?? sub.status}
                    </span>
                  </div>
                  <div className="text-xs text-ink-muted">
                    发起人：{sub.creatorUsername} · {sub.voterCount} 人同求
                  </div>
                </div>
                {!sub.joinedByMe && (
                  <button
                    type="button"
                    className="portal-btn-secondary text-xs shrink-0"
                    disabled={submitting}
                    onClick={() =>
                      void submit({
                        mediaType: sub.mediaType,
                        tmdbId: sub.tmdbId,
                        seasons: sub.mediaType === "TV" && sub.seasonNumber > 0 ? [sub.seasonNumber] : undefined,
                        requestIntent: sub.requestIntent === "WASH" ? "WASH" : "MISSING",
                      })
                    }
                  >
                    +1 跟投
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {subTab === "torrents" && overview?.allowTorrentUpload && (
        <div className="space-y-4">
          <section className="portal-card p-5 space-y-4">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <Upload className="w-4 h-4 text-accent" />
              上传 `.torrent` 种子文件投递
            </h2>
            <input
              type="file"
              accept=".torrent"
              className="text-xs text-ink-muted"
              onChange={(e) => void handleParseTorrentFile(e.target.files?.[0] ?? null)}
            />
            {parsingTorrent && (
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <Loader2 className="w-4 h-4 animate-spin" />
                正在解析种子内容并匹配 TMDB...
              </div>
            )}
            {parsedTorrent && (
              <form onSubmit={handleSubmitTorrent} className="space-y-3 border-t border-border pt-3">
                <div className="text-sm font-medium">{parsedTorrent.torrentName}</div>
                <div className="text-xs text-ink-muted">
                  视频文件：{parsedTorrent.videoFileCount} 个 · 推测类型：{parsedTorrent.likelyMediaType}
                  {parsedTorrent.qualityBadge ? ` · ${parsedTorrent.qualityBadge}` : ""}
                </div>
                {parsedTorrent.warnings.length > 0 && (
                  <div className="rounded-control bg-warning/10 border border-warning/30 p-2.5 text-xs text-warning">
                    {parsedTorrent.warnings.join("；")}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-ink-muted mb-1">匹配影视条目</label>
                    <select
                      className="portal-input"
                      value={torrentTargetTmdbId ?? ""}
                      onChange={(e) => {
                        const id = Number(e.target.value);
                        setTorrentTargetTmdbId(id || null);
                        const match = parsedTorrent.candidates.find((c) => c.tmdbId === id);
                        if (match) setTorrentTargetMediaType(match.mediaType);
                      }}
                    >
                      <option value="">请选择 TMDB 条目</option>
                      {[
                        ...(parsedTorrent.autoMatchedItem ? [parsedTorrent.autoMatchedItem] : []),
                        ...parsedTorrent.candidates.filter(
                          (c) => c.tmdbId !== parsedTorrent.autoMatchedItem?.tmdbId,
                        ),
                      ].map((c) => (
                        <option key={`${c.mediaType}-${c.tmdbId}`} value={c.tmdbId}>
                          {c.title} ({c.releaseYear ?? "?"}) · {c.mediaType}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-ink-muted mb-1">投递备注（选填）</label>
                    <input
                      className="portal-input"
                      value={torrentNote}
                      onChange={(e) => setTorrentNote(e.target.value)}
                      placeholder="例如：含简繁外挂字幕"
                    />
                  </div>
                </div>
                <button type="submit" className="portal-btn text-xs" disabled={submitting || !torrentTargetTmdbId}>
                  提交种子审阅
                </button>
              </form>
            )}
          </section>

          <div className="space-y-2">
            {(overview.myTorrents ?? []).map((item) => (
              <div key={item.id} className="portal-card p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-medium truncate">{item.title || item.torrentName}</div>
                  <div className="text-xs text-ink-muted">
                    状态：{STATUS_LABELS[item.status] ?? item.status}
                    {item.mpDownloadProgress != null ? ` · 下载进度 ${item.mpDownloadProgress}%` : ""}
                  </div>
                </div>
                {item.status !== "COMPLETED" && item.status !== "CANCELLED" && (
                  <button
                    type="button"
                    className="portal-btn-secondary text-xs border-danger/40 text-danger"
                    disabled={submitting}
                    onClick={() => void withdrawTorrent(item.id)}
                  >
                    撤回
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
