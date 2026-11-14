import { getSource } from "@/lib/sources/registry";

/**
 * Renders a public, clickable citation from the typed source registry -
 * never an internal research/*.md path (P4 correction). Unverified
 * secondary sources render as a labeled caveat instead of a fabricated link.
 */
export function SourceLink({ id }: { id: string }) {
  const source = getSource(id);
  if (!source) {
    return <span className="text-xs text-red-600">Unknown source id &quot;{id}&quot;</span>;
  }

  if (source.evidenceTier === "SECONDARY_UNVERIFIED") {
    return (
      <span className="text-xs text-black/50 dark:text-white/50 italic">
        {source.organization} - {source.title} (secondary source, not independently verified; no official endorsement implied)
      </span>
    );
  }

  return (
    <a
      href={source.url ?? undefined}
      target="_blank"
      rel="noopener noreferrer"
      className="text-xs underline underline-offset-2 text-black/70 dark:text-white/70 hover:text-black dark:hover:text-white"
    >
      {source.organization} - {source.title} ({source.accessedOrPublished})
    </a>
  );
}

export function SourceList({ ids }: { ids: string[] }) {
  if (ids.length === 0) return null;
  return (
    <ul className="space-y-1">
      {ids.map((id) => (
        <li key={id}>
          <SourceLink id={id} />
        </li>
      ))}
    </ul>
  );
}
