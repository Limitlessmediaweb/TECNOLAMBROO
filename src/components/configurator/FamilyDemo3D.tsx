"use client";

import { useMemo } from "react";
import NextLink from "next/link";
import { ArrowRight } from "lucide-react";
import { useT } from "@/lib/client-i18n";
import type { PartType } from "@/data/configurator/types";
import { defaultSpec, specToParams } from "@/data/configurator/defaults";
import { Viewer3D } from "./Viewer3D";
import { usePartText } from "./Configurator";

/**
 * Pagina famiglia o misura: il pezzo standard in 3D, con il link al configuratore.
 * Il 3D c'è sempre, per tutte le misure e tutte le flange: è un modello generico, senza quote
 * (decisione del titolare, 04/12/2026). Sotto, la riga «Quote e tolleranze nel preventivo».
 * type "straight" = tratto rigido con flange, per le famiglie senza configuratore: niente link
 * al configuratore e didascalia col nome della famiglia (`name`).
 */
export function FamilyDemo3D({
  type,
  shopPath,
  wr = "WR-90",
  stacked = false,
  name,
  ctaLabel,
}: {
  type: PartType | "straight";
  shopPath: string;
  wr?: string;
  stacked?: boolean;
  name?: string;
  ctaLabel?: string;
}) {
  const t = useT("configurator");
  const tc = useT("common");
  const text = usePartText();
  const straight = type === "straight";
  const spec = useMemo(() => (type === "straight" ? { ...defaultSpec("twist", wr), rotation: 0, length: 150 } : defaultSpec(type, wr)), [type, wr]);
  // didascalia senza misure: nome del pezzo e sigla della guida
  const code = `${straight ? (name ?? "") : t(`types.${type}.name`)} · ${wr}`;
  return (
    <div className={stacked ? "grid gap-5" : "grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start"}>
      <figure className="border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
          <figcaption className="annot break-all text-muted">{code}</figcaption>
        </div>
        <Viewer3D spec={spec} label={t("viewerLabel", { code })} />
        <p className="annot border-t border-line px-3 py-2 text-muted" data-quote-nota>
          {tc("quoteNota")}
        </p>
      </figure>
      <div className="grid gap-4">
        {straight ? null : (
          <>
            <p className="text-muted">{text.detail(spec, { geometry: false })}</p>
            <NextLink href={`${shopPath}?${specToParams(spec)}#configura`} className="btn btn-primary justify-self-start">
              {ctaLabel ?? t("customize")}
              <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </NextLink>
          </>
        )}
      </div>
    </div>
  );
}
