/**
 * CourseOS mark: an open ring (a "C" for Course, and a progress ring) with a
 * play triangle inside (YouTube lessons). Rendered on a vermilion glass tile.
 */
export function LogoMark({
  size = 30,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`logo-tile shrink-0 ${className}`}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }}
    >
      <svg
        viewBox="0 0 24 24"
        width={Math.round(size * 0.74)}
        height={Math.round(size * 0.74)}
        fill="none"
      >
        {/* Open ring: gap on the right, forming a "C" and a progress arc */}
        <path
          d="M18.5 15.75A7.5 7.5 0 1 1 18.5 8.25"
          stroke="#fff"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Play triangle */}
        <path
          d="M10.4 8.9 15.2 12l-4.8 3.1Z"
          fill="#fff"
          stroke="#fff"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
