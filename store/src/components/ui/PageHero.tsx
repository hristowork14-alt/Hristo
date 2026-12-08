/** Big editorial page header used by content pages. */
export function PageHero({ eyebrow, title, accent, intro }: { eyebrow: string; title: string; accent?: string; intro?: React.ReactNode }) {
  return (
    <header className="container-luxe" data-reveal>
      <span className="eyebrow">{eyebrow}</span>
      <h1 className="display mt-6 text-[clamp(2.6rem,7vw,6rem)] text-ink">
        {title}
        {accent ? (
          <>
            <br />
            <span className="text-gold-gradient">{accent}</span>
          </>
        ) : null}
      </h1>
      {intro ? <div className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">{intro}</div> : null}
    </header>
  );
}
