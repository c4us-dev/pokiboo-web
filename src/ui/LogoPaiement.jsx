import { useEffect, useState } from 'react';
import { Banknote, Wallet } from 'lucide-react';
import { API_URL } from '../lib/api';

/** Lien complet vers le logo d'un mode de paiement (le serveur renvoie un chemin). */
export const urlLogo = (logoUrl) => (!logoUrl ? '' : /^https?:/.test(logoUrl) ? logoUrl : `${API_URL}${logoUrl}`);

/** Logo d'un mode de paiement, ou une icône si aucun logo n'a été fourni. */
export default function LogoPaiement({ mode, className = 'h-10 w-10', taille = 18 }) {
  const src = urlLogo(mode?.logoUrl);
  const [echec, setEchec] = useState(false);
  useEffect(() => setEchec(false), [src]);
  if (!src || echec) {
    const Icone = /esp[eè]ce|cash/i.test(mode?.nom || '') ? Banknote : Wallet;
    return (
      <span className={`flex shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-dark ${className}`}>
        <Icone size={taille} />
      </span>
    );
  }
  return (
    <img src={src} alt="" loading="lazy" onError={() => setEchec(true)}
      className={`shrink-0 rounded-xl border border-line bg-white object-contain p-1 ${className}`} />
  );
}
