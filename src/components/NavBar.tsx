import Link from "next/link";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/explorer", label: "Climate Explorer" },
  { href: "/scenario-lab", label: "Rotation & Scenario Lab" },
  { href: "/farm-weather-outlook", label: "Weather Outlook" },
  { href: "/methodology", label: "Method & Data" },
];

export function NavBar() {
  return (
    <header className="border-b border-black/10 dark:border-white/10 sticky top-0 bg-[var(--background)]/90 backdrop-blur z-10">
      <nav className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-1 overflow-x-auto">
        <Link href="/" className="font-bold text-sm mr-4 whitespace-nowrap text-[var(--brand)]">
          FieldShift
        </Link>
        {LINKS.slice(1).map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="text-sm px-3 py-1.5 rounded-md whitespace-nowrap text-black/60 dark:text-white/60 hover:bg-black/5 dark:hover:bg-white/10 hover:text-black dark:hover:text-white transition-colors"
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
