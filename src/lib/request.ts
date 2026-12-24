"use client";

import { useSyncExternalStore } from "react";
import type { PartSpec } from "./part";
import { arrivaDalGemello } from "./gemello";

/**
 * "La tua richiesta": lista dei pezzi da quotare, salvata nel localStorage del browser
 * (nessun prezzo, nessun pagamento). Si svuota dopo l'invio.
 */
/** Ancora del passo «I tuoi dati» di «La tua richiesta»: chi ha appena scelto un pezzo atterra lì. */
export const PASSO_DATI = "#dati";

export type RequestItem = {
  id: string;
  /** configured = dal configuratore · ready = misura standard dal catalogo · custom = pezzo su disegno */
  kind: "configured" | "ready" | "custom";
  spec?: PartSpec;
  code: string;
  /** riga leggibile per l'email: tipo, misura, banda, lunghezza, flange */
  detail?: string;
  qty: number;
  notes: string;
};

const KEY = "tl-request-v1";
const EVENT = "tl:request";
const EMPTY: RequestItem[] = [];

let cache: RequestItem[] | null = null;

function read(): RequestItem[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed) ? (parsed as RequestItem[]).filter((i) => i && typeof i.id === "string" && typeof i.code === "string") : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(items: RequestItem[]) {
  cache = items;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // Archivio pieno o disabilitato: la lista resta in memoria per questa pagina.
  }
  window.dispatchEvent(new Event(EVENT));
}

const BAGAGLIO = "tl-richiesta=";

/** La lista dei pezzi (mai i dati del cliente) da portare sull'altro dominio, nell'ancora dell'indirizzo: non arriva al server. */
export function bagaglioRichiesta(): string {
  const items = read();
  if (!items.length) return "";
  const testo = encodeURIComponent(JSON.stringify(items));
  return testo.length > 30_000 ? "" : BAGAGLIO + testo;
}

/** All'arrivo dall'altro dominio: riprende la lista, se qui è vuota, e pulisce l'indirizzo. */
function riprendiBagaglio(): void {
  const { hash, pathname, search } = window.location;
  if (!hash.startsWith(`#${BAGAGLIO}`)) return;
  window.history.replaceState(window.history.state, "", pathname + search);
  // solo se si arriva davvero dall'altro dominio del sito: un link costruito da altri non può riempire la lista
  if (!arrivaDalGemello() || read().length) return;
  try {
    window.localStorage.setItem(KEY, decodeURIComponent(hash.slice(BAGAGLIO.length + 1)));
    cache = null;
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // ancora rovinata: si parte con la lista vuota
  }
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      cb();
    }
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  riprendiBagaglio();
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Lista della richiesta, sincronizzata tra componenti e schede del browser. */
export function useRequestItems(): RequestItem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function requestCount(items: RequestItem[]): number {
  return items.length;
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Aggiunge un pezzo (se lo stesso codice è già in lista ne aumenta la quantità). Restituisce l'id. */
export function addItem(item: Omit<RequestItem, "id" | "qty" | "notes"> & { qty?: number; notes?: string }): string {
  const items = read();
  const same = item.kind !== "custom" ? items.find((i) => i.code === item.code && i.kind === item.kind && !item.notes && !i.notes) : undefined;
  if (same) {
    write(items.map((i) => (i === same ? { ...i, qty: i.qty + (item.qty ?? 1) } : i)));
    return same.id;
  }
  const id = newId();
  write([...items, { id, qty: item.qty ?? 1, notes: item.notes ?? "", ...item }]);
  return id;
}

export function updateItem(id: string, patch: Partial<Pick<RequestItem, "qty" | "notes">>): void {
  write(read().map((i) => (i.id === id ? { ...i, ...patch } : i)));
}

export function removeItem(id: string): void {
  write(read().filter((i) => i.id !== id));
}

export function clearRequest(): void {
  write([]);
}

/* ---------------------------------------------- dati del cliente (bozza) */

const DRAFT_KEY = "tl-request-customer-v1";

export type CustomerDraft = { company: string; name: string; email: string; phone: string; country: string; vat: string };

export function loadDraft(): CustomerDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as CustomerDraft) : null;
  } catch {
    return null;
  }
}

/** I dati inseriti non si perdono se l'invio fallisce o la pagina si ricarica. */
export function saveDraft(draft: CustomerDraft): void {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignorato
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignorato
  }
}
