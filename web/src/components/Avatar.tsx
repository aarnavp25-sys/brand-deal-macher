/* eslint-disable @next/next/no-img-element */
/** Creator photo inside an Instagram-style story ring. Falls back to the first letter of the handle, or a lock when gated. */
export function Avatar({ src, name, size = 56, locked = false }: { src?: string | null; name: string; size?: number; locked?: boolean }) {
  const letter = name.replace(/[^a-z0-9]/gi, "").charAt(0).toUpperCase() || "?";
  return (
    <span className="story-ring inline-block shrink-0" style={{ width: size, height: size }}>
      {src && !locked ? (
        <img src={src} alt="" width={size} height={size} loading="lazy" className="block size-full object-cover" />
      ) : (
        <span
          className={`flex size-full items-center justify-center font-bold ${locked ? "bg-espresso text-espresso-ink" : "bg-surface-2 text-muted"}`}
          style={{ fontSize: size * (locked ? 0.34 : 0.38) }}
          aria-hidden
        >
          {locked ? "🔒" : letter}
        </span>
      )}
    </span>
  );
}
