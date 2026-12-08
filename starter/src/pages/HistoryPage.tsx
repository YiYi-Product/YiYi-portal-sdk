import { Clock, Heart, Loader2, Trash2 } from "lucide-react";
import { useWatchAndFavorites } from "../hooks";

function formatHours(ms: number): string {
  return `${(ms / 3600_000).toFixed(1)} 小时`;
}

export function HistoryPage() {
  const { history, favorites, summary, loading, error, deleteHistoryItem, removeFavorite } =
    useWatchAndFavorites(30);

  if (loading && history.length === 0 && favorites.items.length === 0) {
    return (
      <div className="flex items-center justify-center py-16 text-ink-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        加载观影历史与收藏...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-control border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          {error.message}
        </div>
      )}

      {summary && (
        <div className="portal-card p-4 flex items-center justify-between text-sm">
          <span className="text-ink-muted">累计观看时长</span>
          <span className="font-semibold text-accent">{formatHours(summary.totalWatchedMs)}</span>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <Clock className="w-4 h-4 text-accent" />
          最近观看 ({history.length})
        </h2>
        <div className="space-y-2">
          {history.map((item) => (
            <div key={item.id} className="portal-card p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium truncate">
                  {item.mediaTitle}
                  {item.mediaSubTitle ? ` · ${item.mediaSubTitle}` : ""}
                </div>
                <div className="text-xs text-ink-muted">
                  {item.mediaType} · {new Date(item.watchedAt).toLocaleString()}
                  {item.isCompleted ? " · 已看完" : ""}
                </div>
              </div>
              <button
                type="button"
                className="text-ink-muted hover:text-danger p-1.5"
                aria-label={`删除 ${item.mediaTitle}`}
                onClick={() => void deleteHistoryItem(item.id)}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {history.length === 0 && (
            <p className="text-sm text-ink-muted py-4">暂无观影历史记录。</p>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2">
            <Heart className="w-4 h-4 text-danger" />
            我的收藏 ({favorites.items.length})
          </h2>
          {favorites.truncated && (
            <span className="text-xs text-warning">仅展示前 {favorites.limit} 条收藏</span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {favorites.items.map((fav) => (
            <div key={fav.itemId} className="portal-card p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-medium truncate">{fav.title || fav.itemId}</div>
                <div className="text-xs text-ink-muted">
                  {fav.mediaType || "Media"} {fav.releaseDate ? `· ${fav.releaseDate}` : ""}
                </div>
              </div>
              <button
                type="button"
                className="text-ink-muted hover:text-danger p-1.5"
                aria-label={`取消收藏 ${fav.title || fav.itemId}`}
                onClick={() => void removeFavorite(fav.itemId)}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {favorites.items.length === 0 && (
            <p className="text-sm text-ink-muted py-4">暂无收藏影片。</p>
          )}
        </div>
      </section>
    </div>
  );
}
