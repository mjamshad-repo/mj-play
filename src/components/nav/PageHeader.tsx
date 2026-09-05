export function PageHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <header className="flex flex-col gap-1.5 px-5 pb-4 pt-8">
      {eyebrow ? (
        <p className="text-brand font-mono text-[0.7rem] font-semibold uppercase tracking-[0.14em]">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="font-display text-3xl font-extrabold tracking-tight">{title}</h1>
      {subtitle ? <p className="text-ink-soft">{subtitle}</p> : null}
    </header>
  );
}
