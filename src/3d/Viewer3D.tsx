import type { Configurazione } from "@/data/types";

/**
 * SEGNAPOSTO (parte A, 02/12/2026). Il visualizzatore vero lo fa la parte B (branch tecno-B-3d)
 * e sostituisce questo file con le stesse props del contratto comune.
 */
export function Viewer3D({ config, quote = false, vista = "iso" }: { config: Configurazione; quote?: boolean; vista?: "iso" | "fronte" | "lato" }) {
  return (
    <div
      className="grid aspect-[4/3] w-full place-items-center border border-dashed border-line-strong bg-surface-2 text-center"
      data-viewer3d-placeholder
      data-prodotto={config.prodottoId}
      data-wr={config.wr}
      data-quote={quote ? "1" : "0"}
      data-vista={vista}
    >
      <span className="annot uppercase tracking-[0.14em] text-muted">Anteprima 3D</span>
    </div>
  );
}
