"use client";

import dynamic from "next/dynamic";

/** Il configuratore si carica a parte (chunk suo), solo su questa pagina e dopo il resto. */
const ConfiguratoreSemplice = dynamic(() => import("./ConfiguratoreSemplice"), {
  ssr: false,
  loading: () => <div className="min-h-[70svh] animate-pulse rounded-md border border-line bg-surface" aria-busy="true" />,
});

export function ConfiguratoreLazy({ requestPath }: { requestPath: string }) {
  return <ConfiguratoreSemplice requestPath={requestPath} />;
}
