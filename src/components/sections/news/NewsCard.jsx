import { useState } from "react";
import Icon from "../../ui/Icon";
import fallbackImage from "../../../assets/images/materials/background(1).png";

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return dateFormatter.format(date);
  } catch {
    return "";
  }
}

function CategoryChip({ category }) {
  if (!category) return null;

  return (
    <span className="absolute left-4 top-4 z-20 inline-flex max-w-[85%] items-center gap-1.5 rounded-full border border-white/30 bg-primary/35 px-3 py-1 font-spec-code text-[10px] font-bold uppercase tracking-[0.12em] text-white shadow-sm backdrop-blur-md">
      <span className="h-1.5 w-1.5 flex-none rounded-full bg-secondary" aria-hidden="true" />
      <span className="truncate">{category}</span>
    </span>
  );
}

function Meta({ post, featured }) {
  const date = formatDate(post.publishedAt);
  const readTime = post.readingTime ? `${post.readingTime} menit baca` : "";
  if (!date && !readTime) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 font-spec-code text-[10px] uppercase tracking-[0.1em] ${
        featured ? "text-white/75" : "text-on-surface-variant"
      }`}
    >
      {date && <time dateTime={post.publishedAt}>{date}</time>}
      {date && readTime && (
        <span className="text-secondary" aria-hidden="true">
          &bull;
        </span>
      )}
      {readTime && <span>{readTime}</span>}
    </div>
  );
}

export default function NewsCard({ post, featured = false, className = "" }) {
  const initialSrc = (featured ? post.image : post.thumbnail) || post.image || post.thumbnail;
  const [imgSrc, setImgSrc] = useState(initialSrc || fallbackImage);
  const [imgFailed, setImgFailed] = useState(false);

  const handleImageError = () => {
    if (imgFailed) return;
    setImgFailed(true);
    setImgSrc(fallbackImage);
  };

  const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-bright";

  if (featured) {
    return (
      <article className={`h-full ${className}`}>
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Baca berita: ${post.title}`}
          className={`group relative block h-full min-h-[360px] overflow-hidden rounded-2xl bg-primary text-white shadow-[0_24px_60px_-32px_rgba(64,29,71,0.65)] ring-1 ring-primary/10 transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:shadow-[0_34px_70px_-30px_rgba(64,29,71,0.7)] sm:min-h-[440px] ${focusRing}`}
        >
          <img
            src={imgSrc}
            alt={post.title}
            width={1200}
            height={750}
            loading="eager"
            onError={handleImageError}
            className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/60 to-primary/5" />
          <div className="absolute inset-0 bg-gradient-to-r from-primary/55 via-transparent to-transparent" />

          <CategoryChip category={post.category} />

          <div className="relative z-10 flex h-full flex-col justify-end p-5 sm:p-7">
            <Meta post={post} featured />
            <h3 className="mt-2 font-headline-md text-xl font-bold leading-snug text-white line-clamp-2 sm:text-2xl lg:text-3xl">
              {post.title}
            </h3>
            {post.excerpt && (
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/80 line-clamp-2">
                {post.excerpt}
              </p>
            )}
            <span className="mt-4 inline-flex items-center gap-2 font-label-caps text-[11px] font-bold uppercase tracking-[0.14em] text-secondary-fixed">
              Baca Selengkapnya
              <Icon
                name="arrow_forward"
                className="text-[16px] transition-transform duration-300 group-hover:translate-x-1"
              />
            </span>
          </div>
        </a>
      </article>
    );
  }

  return (
    <article className={`h-full ${className}`}>
      <a
        href={post.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Baca berita: ${post.title}`}
        className={`group flex h-full flex-col overflow-hidden rounded-2xl bg-surface-container-lowest ring-1 ring-outline-variant/50 shadow-[0_12px_30px_-24px_rgba(46,22,54,0.5)] transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:shadow-[0_24px_46px_-24px_rgba(64,29,71,0.45)] ${focusRing}`}
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-surface-container">
          <img
            src={imgSrc}
            alt={post.title}
            width={640}
            height={400}
            loading="lazy"
            onError={handleImageError}
            className="h-full w-full object-cover object-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-primary/25 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
          <CategoryChip category={post.category} />
        </div>

        <div className="flex flex-1 flex-col p-5">
          <Meta post={post} featured={false} />
          <h3 className="mt-2 font-headline-sm text-base font-bold leading-snug text-primary line-clamp-2 transition-colors duration-300 group-hover:text-secondary-ink sm:text-lg">
            {post.title}
          </h3>
          {post.excerpt && (
            <p className="mt-2 text-[13px] leading-relaxed text-on-surface-variant line-clamp-3">
              {post.excerpt}
            </p>
          )}
          <span className="mt-auto inline-flex items-center gap-2 pt-4 font-label-caps text-[10px] font-bold uppercase tracking-[0.14em] text-secondary-ink">
            Baca Selengkapnya
            <Icon
              name="arrow_forward"
              className="text-[15px] transition-transform duration-300 group-hover:translate-x-1"
            />
          </span>
        </div>
      </a>
    </article>
  );
}
