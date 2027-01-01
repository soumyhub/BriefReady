/** Shown at once after a click, while the next page is on its way. */
export default function Loading() {
  return <main id="main" aria-busy="true" className="wrap min-h-[80svh] pt-6"><div className="loader flex gap-2" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-7 w-4 rounded-t-full bg-lamp" style={{ animationDelay: `${i * 0.17}s` }} />)}</div></main>;
}
