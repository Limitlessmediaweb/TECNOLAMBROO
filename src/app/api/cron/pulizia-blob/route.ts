import { del, list } from "@vercel/blob";

/**
 * GET /api/cron/pulizia-blob — job programmato di Vercel (vercel.json → crons, ogni notte alle 03:00 UTC).
 * Cancella da Vercel Blob i file caricati con le richieste di preventivo (cartella "richieste/") più
 * vecchi di 24 mesi, come scritto nella privacy policy (sezione 4. Conservazione).
 * Protetto da CRON_SECRET: Vercel lo manda da solo come "Authorization: Bearer …" se la variabile
 * esiste nel progetto. Senza CRON_SECRET la pulizia non parte (risponde 401).
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MESI = 24;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ ok: false }, { status: 401 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return Response.json({ ok: true, deleted: 0, note: "Blob non configurato" });

  const limite = new Date();
  limite.setMonth(limite.getMonth() - MESI);
  let cursor: string | undefined;
  let deleted = 0;
  do {
    const page = await list({ prefix: "richieste/", cursor, limit: 1000 });
    const vecchi = page.blobs.filter((b) => new Date(b.uploadedAt) < limite).map((b) => b.url);
    if (vecchi.length) {
      await del(vecchi);
      deleted += vecchi.length;
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  console.info(`[pulizia-blob] cancellati ${deleted} file caricati prima del ${limite.toISOString().slice(0, 10)}`);
  return Response.json({ ok: true, deleted, before: limite.toISOString() });
}
