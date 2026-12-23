"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, FileText } from "lucide-react";
import { PASSO_DATI, addItem } from "@/lib/request";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/cn";

/**
 * «Richiedi preventivo» di una scheda: mette il pezzo (codice + descrizione) nella richiesta e apre il
 * modulo già compilato. Stesso flusso del configuratore.
 */
export function RichiediPezzo({ code, detail, requestPath, label, source, className }: { code: string; detail: string; requestPath: string; label: string; source: string; className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={cn("btn btn-primary", className)}
      data-richiedi-pezzo={code}
      onClick={() => {
        addItem({ kind: "ready", code, detail });
        track("request_add", { kind: "ready", type: source, source });
        router.push(requestPath + PASSO_DATI);
      }}
    >
      {label}
      <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </button>
  );
}

/** Riquadro per i pezzi senza 3D verificato: niente modello né PDF, solo la richiesta. */
export function DisegnoSuRichiesta({ titolo, testo, children, className }: { titolo: string; testo: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid aspect-[4/3] w-full content-center justify-items-center gap-4 border border-line bg-surface-2 p-6 text-center", className)} data-disegno-su-richiesta>
      <FileText aria-hidden="true" className="size-9 text-muted" strokeWidth={1.25} />
      <div className="grid gap-1.5">
        <p className="text-lg font-semibold">{titolo}</p>
        <p className="mx-auto max-w-xs text-sm text-muted">{testo}</p>
      </div>
      {children}
    </div>
  );
}
