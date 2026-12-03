import Link from "next/link";
import { REEL_KIND_LABELS, reelsQuery, type ExcelKind } from "@cables/shared";
import { INLINE_LINK } from "@/lib/links";

/**
 * Above the search when it shows the cables of one reel (fase 17): the reel filter sits under
 * «Más filtros», so without this it would not be clear that the list is only that reel. Any
 * name of the reel works (number, drum or request): the notice says which reels it found.
 */
export function ReelNotice({
  reel,
  reels = [],
  status,
  clearHref,
}: {
  reel: string;
  /** The reels of the Excel that name matches: one links to its page. */
  reels?: { id: string; label: string; kind: ExcelKind }[];
  /** Its state in the Excel («En Sitio»), when it brings one. */
  status: string | null;
  /** The same search without the reel. */
  clearHref: string;
}) {
  // Los dos Excel numeran desde 1: con una de cada, se dice de cuál es cada una.
  const kinds = new Set(reels.map((item) => item.kind)).size;
  const many = reels.length > 3;
  return (
    <div
      role="status"
      className="border-primary/45 bg-primary/10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border px-3.5 py-2.5 text-sm"
    >
      <p className="min-w-0 break-words">
        {many ? (
          <>
            <span className="text-muted-foreground">Cables de las {reels.length} bobinas con</span>{" "}
            <span className="font-mono font-semibold">«{reel}»</span>
          </>
        ) : reels.length > 0 ? (
          <>
            <span className="text-muted-foreground">
              {reels.length === 1 ? "Cables de la bobina" : "Cables de las bobinas"}
            </span>{" "}
            {reels.map((item, index) => (
              <span key={item.id}>
                {index > 0 ? ", " : ""}
                <Link
                  href={`/reels/${item.id}`}
                  className={`${INLINE_LINK} font-mono font-semibold`}
                >
                  {item.label}
                </Link>
                {kinds > 1 ? (
                  <span className="text-muted-foreground">
                    {" "}
                    ({REEL_KIND_LABELS[item.kind].toLowerCase()})
                  </span>
                ) : null}
              </span>
            ))}
          </>
        ) : (
          <>
            <span className="text-muted-foreground">Cables de la bobina</span>{" "}
            <span className="font-mono font-semibold">{reel}</span>
          </>
        )}
        {status ? <span className="text-muted-foreground"> · {status}</span> : null}
      </p>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        {many ? (
          <Link href={`/reels${reelsQuery({ q: reel })}`} className={INLINE_LINK}>
            Ver esas bobinas
          </Link>
        ) : (
          <Link href="/reels" className={INLINE_LINK}>
            Ver todas las bobinas
          </Link>
        )}
        <Link href={clearHref} className={INLINE_LINK}>
          Quitar filtro
        </Link>
      </p>
    </div>
  );
}
