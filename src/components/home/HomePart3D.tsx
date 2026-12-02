import Image from "next/image";

/**
 * Il pezzo del configuratore nella home: IMMAGINE (il fotogramma del configuratore), non più 3D live.
 *
 * 02/12/2026 (velocità): prima qui partiva un secondo renderer WebGL (three.js + ambiente PMREM + ombre
 * VSM + rotazione automatica continua) nella stessa pagina del percorso «Segui il segnale», che ha già
 * il suo. Regola della parte B: un solo renderer WebGL per pagina, nelle sezioni di passaggio solo
 * immagini. Il 3D vero, da girare con il dito, è nel configuratore (il pulsante accanto porta lì).
 * `locale` e `hint` restano nelle props per non toccare chi lo usa; `hint` («trascina per ruotare») non
 * si mostra più. Per tornare al 3D live: `git show 255f231:src/components/home/HomePart3D.tsx`.
 */
export function HomePart3D({ poster, alt }: { poster: string; alt: string; locale?: string; hint?: string }) {
  return (
    <div className="hx-3d">
      <Image src={poster} alt={alt} width={1600} height={1000} sizes="(min-width: 64rem) 56vw, 92vw" className="hx-3d-poster" />
    </div>
  );
}
