import { EDITION_LABELS, normalizeEdition } from "@/shared/config/editions";

export function EditionBadge({ edition }: { edition?: string }) {
  const value = normalizeEdition(edition);
  return (
    <span
      className={
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset " +
        (value === "extra"
          ? "bg-primary/10 text-primary ring-primary/30"
          : "bg-muted text-muted-foreground ring-border")
      }
    >
      {EDITION_LABELS[value]}
    </span>
  );
}
