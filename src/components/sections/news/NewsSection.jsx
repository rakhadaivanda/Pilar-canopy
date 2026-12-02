import { useEffect, useRef, useState } from "react";
import SectionEyebrow from "../../ui/SectionEyebrow";
import Icon from "../../ui/Icon";
import NewsCard from "./NewsCard";
import NewsSkeleton from "./NewsSkeleton";
import { NEWS_CONFIG, NEWS_HEADER } from "../../../data/news";
import { fetchBlogspotPosts, readCachedNews } from "../../../lib/newsApi";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-bright";

function StatePanel({ icon, title, message, children }) {
  return (
    <div className="rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/80 px-6 py-12 text-center shadow-sm backdrop-blur">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary/15 text-secondary">
        <Icon name={icon} className="text-[28px]" />
      </div>
      <h3 className="font-headline-sm text-lg font-bold text-primary">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-on-surface-variant">
        {message}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div>
    </div>
  );
}

/* BARU: Section "Berita Terbaru" (id="news") tepat di bawah Hero, mengambil feed Blogspot via /api/news. */
export default function NewsSection() {
  const [initialCache] = useState(readCachedNews);
  const [items, setItems] = useState(() => initialCache?.items ?? []);
  const [extraItems, setExtraItems] = useState([]);
  const [status, setStatus] = useState(() => (initialCache ? "success" : "loading"));
  const [total, setTotal] = useState(() => initialCache?.total ?? 0);
  const [nextIndex, setNextIndex] = useState(() => initialCache?.nextIndex ?? 1);
  const [hasMore, setHasMore] = useState(() => initialCache?.hasMore ?? false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const listRef = useRef(null);

  // Halaman pertama: tampilkan cache (jika ada) lalu revalidasi ke feed terbaru.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    if (!initialCache) setStatus("loading");
    fetchBlogspotPosts({
      signal: controller.signal,
      startIndex: 1,
      maxResults: NEWS_CONFIG.JUMLAH_POST,
      refresh: true,
    })
      .then((result) => {
        if (!active) return;
        setItems(result.items);
        setTotal(result.total);
        setNextIndex(result.nextIndex);
        setHasMore(result.hasMore);
        setExtraItems([]);
        setLoadMoreError(false);
        setStatus("success");
      })
      .catch((error) => {
        if (!active || error?.name === "AbortError") return;
        if (!initialCache) setStatus("error");
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt, initialCache]);

  // Reveal khusus kartu berita: konten baru muncul setelah fetch, jadi tidak ikut init GSAP.
  useEffect(() => {
    if (status !== "success" || !listRef.current) return undefined;

    const nodes = Array.from(
      listRef.current.querySelectorAll("[data-news-reveal]:not(.is-visible)")
    );
    if (!nodes.length) return undefined;

    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion || typeof IntersectionObserver === "undefined") {
      nodes.forEach((node) => node.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [status, items, extraItems]);

  const featured = items[0];
  const rest = items.slice(1);
  const featuredSpan = rest.length === 0 ? "lg:col-span-12" : "lg:col-span-7";
  const restGridClass = rest.length === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2";
  const shownCount = items.length + extraItems.length;

  const handleRetry = () => setAttempt((value) => value + 1);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;

    setLoadingMore(true);
    setLoadMoreError(false);
    try {
      const result = await fetchBlogspotPosts({
        startIndex: nextIndex,
        maxResults: NEWS_CONFIG.LOAD_MORE_COUNT,
        refresh: true,
      });

      const seen = new Set([...items, ...extraItems].map((post) => post.id));
      const additions = result.items.filter((post) => !seen.has(post.id));

      if (additions.length > 0) {
        setExtraItems((prev) => [...prev, ...additions]);
      }
      setTotal(result.total);
      setNextIndex(result.nextIndex);
      setHasMore(result.hasMore && additions.length > 0);
    } catch {
      setLoadMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <section
      id="news"
      data-section
      aria-labelledby="news-heading"
      className="relative w-full overflow-hidden bg-surface-bright py-16 sm:py-24 lg:py-28"
    >
      {/* Aksen dekoratif lembut agar section tidak terasa flat */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-24 top-8 h-72 w-72 rounded-full bg-secondary/10 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-outline-variant/60 to-transparent" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-6 lg:px-12">
        {/* Header section */}
        <div
          data-reveal-group
          className="mb-10 flex flex-col gap-6 sm:mb-14 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="max-w-2xl">
            <SectionEyebrow className="mb-3">{NEWS_HEADER.eyebrow}</SectionEyebrow>
            <h2
              id="news-heading"
              data-reveal-item="heading"
              className="font-headline-lg text-2xl font-bold tracking-tight text-primary sm:text-3xl lg:text-4xl"
            >
              {NEWS_HEADER.heading}
            </h2>
            <p
              data-reveal-item
              className="mt-2 font-body-md text-base leading-relaxed text-on-surface-variant"
            >
              {NEWS_HEADER.description}
            </p>
          </div>

          <a
            data-reveal-item
            href={NEWS_CONFIG.BLOG_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`group inline-flex w-fit items-center gap-2 rounded-full border border-primary/25 bg-surface-container-lowest/70 px-5 py-3 font-label-caps text-label-caps uppercase tracking-wider text-primary shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-secondary hover:bg-secondary hover:text-on-secondary hover:shadow-lg ${focusRing}`}
          >
            {NEWS_HEADER.ctaLabel}
            <Icon
              name="arrow_forward"
              className="text-[16px] transition-transform duration-300 group-hover:translate-x-1"
            />
          </a>
        </div>

        {/* Loading */}
        {status === "loading" && (
          <div role="status" aria-live="polite">
            <span className="sr-only">Memuat berita terbaru...</span>
            <NewsSkeleton />
          </div>
        )}

        {/* Error */}
        {status === "error" && (
          <StatePanel
            icon="wifi_off"
            title="Berita belum bisa dimuat"
            message="Koneksi ke blog sedang terganggu. Silakan coba lagi atau kunjungi blog kami langsung."
          >
            <button
              type="button"
              onClick={handleRetry}
              className={`inline-flex items-center gap-2 rounded-full bg-secondary px-5 py-3 font-label-caps text-label-caps uppercase tracking-wider text-on-secondary shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${focusRing}`}
            >
              <Icon name="refresh" className="text-[16px]" />
              Coba lagi
            </button>
            <a
              href={NEWS_CONFIG.BLOG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 rounded-full border border-primary/25 px-5 py-3 font-label-caps text-label-caps uppercase tracking-wider text-primary transition-all duration-300 hover:border-primary/50 hover:bg-surface-container ${focusRing}`}
            >
              Kunjungi Blog
            </a>
          </StatePanel>
        )}

        {/* Empty */}
        {status === "success" && items.length === 0 && (
          <StatePanel
            icon="article"
            title="Belum ada berita"
            message="Saat ini belum ada artikel yang bisa ditampilkan. Cek blog kami untuk update terbaru."
          >
            <a
              href={NEWS_CONFIG.BLOG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 rounded-full bg-secondary px-5 py-3 font-label-caps text-label-caps uppercase tracking-wider text-on-secondary shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${focusRing}`}
            >
              Kunjungi Blog
              <Icon name="arrow_forward" className="text-[16px]" />
            </a>
          </StatePanel>
        )}

        {/* Daftar berita */}
        {status === "success" && featured && (
          <div ref={listRef}>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-12">
              <div data-news-reveal className={`h-full sm:col-span-2 ${featuredSpan}`}>
                <NewsCard post={featured} featured />
              </div>

              {rest.length > 0 && (
                <div
                  className={`grid gap-5 sm:col-span-2 sm:gap-6 lg:col-span-5 ${restGridClass}`}
                >
                  {rest.map((post, index) => (
                    <div
                      key={post.id}
                      data-news-reveal
                      style={{ transitionDelay: `${(index + 1) * 80}ms` }}
                      className={`h-full ${
                        rest.length > 1 &&
                        rest.length % 2 === 1 &&
                        index === rest.length - 1
                          ? "sm:col-span-2"
                          : ""
                      }`}
                    >
                      <NewsCard post={post} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Postingan tambahan setelah klik "Muat Lebih Banyak" */}
            {extraItems.length > 0 && (
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:mt-6 lg:grid-cols-3">
                {extraItems.map((post, index) => (
                  <div
                    key={post.id}
                    data-news-reveal
                    style={{ transitionDelay: `${(index % NEWS_CONFIG.LOAD_MORE_COUNT) * 80}ms` }}
                    className="h-full"
                  >
                    <NewsCard post={post} />
                  </div>
                ))}
              </div>
            )}

            {/* Footer: progres + tombol muat lebih banyak */}
            <div className="mt-8 flex flex-col items-center gap-3">
              {total > 0 && (
                <p className="font-spec-code text-[11px] uppercase tracking-[0.1em] text-on-surface-variant">
                  Menampilkan {shownCount} dari {total} artikel
                </p>
              )}

              {hasMore && (
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className={`inline-flex items-center gap-2 rounded-full border border-primary/25 bg-surface-container-lowest/70 px-5 py-3 font-label-caps text-label-caps uppercase tracking-wider text-primary shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-secondary hover:bg-secondary hover:text-on-secondary hover:shadow-lg disabled:cursor-wait disabled:opacity-70 ${focusRing}`}
                >
                  <Icon
                    name={loadingMore ? "progress_activity" : "expand_more"}
                    className={`text-[18px] ${loadingMore ? "animate-spin" : ""}`}
                  />
                  {loadingMore ? "Memuat..." : loadMoreError ? "Coba Lagi" : "Muat Lebih Banyak"}
                </button>
              )}

              {!hasMore && extraItems.length > 0 && (
                <p className="text-xs text-on-surface-variant">
                  Semua postingan sudah ditampilkan.
                </p>
              )}

              {loadMoreError && (
                <p className="text-xs text-error">Gagal memuat postingan lain. Silakan coba lagi.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
