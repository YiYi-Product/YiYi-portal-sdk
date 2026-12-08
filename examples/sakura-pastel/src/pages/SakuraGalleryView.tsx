import { Clock, Heart, Loader2, Sparkles, Trash2 } from "lucide-react";
import { usePortalClient, useWatchAndFavorites } from "../hooks";

const CARD_PALETTES = [
  "from-pink-300 via-rose-200 to-amber-100",
  "from-violet-300 via-fuchsia-200 to-pink-100",
  "from-sky-300 via-indigo-200 to-purple-100",
  "from-amber-200 via-rose-200 to-violet-200",
  "from-emerald-200 via-teal-100 to-sky-200",
];

export function SakuraGalleryView() {
  const client = usePortalClient();
  const { history, favorites, summary, loading, error, deleteHistoryItem, removeFavorite } =
    useWatchAndFavorites(30);

  if (loading && history.length === 0 && favorites.items.length === 0) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-muted gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-sakura-500" />
        加载追番片单画廊…
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-sakura-500" />
            追番足迹与心愿单
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">海报画廊视图，记录你看过的每一部心动作品</p>
        </div>
        {summary && (
          <div className="sakura-card px-4 py-2 text-xs font-semibold text-sakura-600">
            累计追番 {(summary.totalWatchedMs / 3600_000).toFixed(1)} 小时
          </div>
        )}
      </div>

      {error && <div className="sakura-card p-4 border-rose-300 text-sm text-rose-600">{error.message}</div>}

      {/* Poster-Card Watch History Gallery */}
      <section className="space-y-3.5">
        <h3 className="text-sm font-bold flex items-center gap-2 text-ink">
          <Clock className="w-4 h-4 text-wisteria-500" />
          最近观看 ({history.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {history.map((item, idx) => {
            const pct =
              item.durationSeconds && item.durationSeconds > 0
                ? Math.min(100, Math.round(((item.progressSeconds ?? 0) / item.durationSeconds) * 100))
                : item.isCompleted
                  ? 100
                  : 0;
            const poster = item.posterUrl ? client.resolveUrl(item.posterUrl) : null;
            return (
              <article key={item.id} className="sakura-card overflow-hidden flex flex-col">
                <div className="relative h-36 overflow-hidden">
                  {poster ? (
                    <img src={poster} alt={item.mediaTitle} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${CARD_PALETTES[idx % CARD_PALETTES.length]} p-4 flex flex-col justify-between`}
                    >
                      <span className="self-start rounded-full bg-white/80 px-2.5 py-0.5 text-[10px] font-bold text-sakura-600">
                        {item.mediaType}
                      </span>
                      <div className="text-base font-bold text-ink line-clamp-2 drop-shadow-sm">{item.mediaTitle}</div>
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label={`删除 ${item.mediaTitle}`}
                    onClick={() => void deleteHistoryItem(item.id)}
                    className="absolute top-2.5 right-2.5 rounded-full bg-white/85 p-1.5 text-ink-muted hover:text-rose-600 shadow-sm transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <div className="absolute bottom-0 inset-x-0 h-1.5 bg-white/50">
                    <div className="h-full bg-gradient-to-r from-sakura-500 to-wisteria-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-ink truncate">{item.mediaTitle}</h4>
                    {item.mediaSubTitle && <p className="text-xs text-ink-muted truncate mt-0.5">{item.mediaSubTitle}</p>}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-ink-soft">
                    <span>{new Date(item.watchedAt).toLocaleDateString()}</span>
                    <span className={item.isCompleted ? "text-emerald-600 font-semibold" : "text-sakura-600 font-semibold"}>
                      {item.isCompleted ? "已看完 ✨" : `进度 ${pct}%`}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
          {history.length === 0 && (
            <div className="sakura-card p-10 text-center text-xs text-ink-muted sm:col-span-2 lg:col-span-3">
              还没有观影记录，快去挑选一部新番吧~
            </div>
          )}
        </div>
      </section>

      {/* Poster-Card Favorites Gallery */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold flex items-center gap-2 text-ink">
            <Heart className="w-4 h-4 text-sakura-500 fill-sakura-400" />
            我的收藏夹 ({favorites.items.length})
          </h3>
          {favorites.truncated && <span className="text-xs text-amber-600">仅展示前 {favorites.limit} 部</span>}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {favorites.items.map((fav, idx) => {
            const poster = fav.posterUrl ? client.resolveUrl(fav.posterUrl) : null;
            return (
              <article key={fav.itemId} className="sakura-card overflow-hidden flex flex-col">
                <div className="relative h-40 overflow-hidden">
                  {poster ? (
                    <img src={poster} alt={fav.title || fav.itemId} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${CARD_PALETTES[(idx + 2) % CARD_PALETTES.length]} p-3.5 flex flex-col justify-between`}
                    >
                      <span className="self-start rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-wisteria-600">
                        {fav.mediaType || "Favorite"}
                      </span>
                      <span className="text-sm font-bold text-ink line-clamp-2">{fav.title || fav.itemId}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label={`取消收藏 ${fav.title || fav.itemId}`}
                    onClick={() => void removeFavorite(fav.itemId)}
                    className="absolute top-2 right-2 rounded-full bg-white/85 p-1.5 text-sakura-500 hover:text-rose-600 shadow-sm"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-3">
                  <div className="font-bold text-xs text-ink truncate">{fav.title || fav.itemId}</div>
                  <div className="text-[11px] text-ink-soft mt-0.5">{fav.releaseDate || "已收藏"}</div>
                </div>
              </article>
            );
          })}
          {favorites.items.length === 0 && (
            <div className="sakura-card p-10 text-center text-xs text-ink-muted col-span-2 sm:col-span-3 lg:col-span-4">
              收藏夹空空如也~
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
