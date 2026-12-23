import { Notice } from "@ctv/ui";
export function Legal({ title, topics }: { title: string; topics: [string, string][] }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:py-20">
      <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
      <Notice tone="caution" className="mt-6" title="Placeholder, not a legal document">
        A lawyer needs to write this page before ContractorTV accepts real customers. It lists the topics the
        final version must cover.
      </Notice>
      <dl className="mt-8">
        {topics.map(([t, d]) => (
          <div key={t} className="border-t border-line py-5">
            <dt className="font-display text-lg font-semibold">{t}</dt>
            <dd className="mt-1 text-ink-2">{d}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
