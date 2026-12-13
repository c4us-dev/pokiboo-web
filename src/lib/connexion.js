import { useSyncExternalStore } from 'react';

/**
 * État de la connexion au serveur, partagé par toute l'app : « hors ligne » dès qu'un appel échoue
 * faute de réseau (ou que le navigateur perd le réseau), « en ligne » dès qu'un appel réussit.
 */
let horsLigne = typeof navigator !== 'undefined' && navigator.onLine === false;
const abonnes = new Set();

function changer(valeur) {
  if (horsLigne === valeur) return;
  horsLigne = valeur;
  abonnes.forEach((f) => f());
}

export const connexion = {
  signalerEchec: () => changer(true),
  signalerSucces: () => changer(false),
};

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => changer(true));
  // Le navigateur a du réseau : on le croit jusqu'au prochain appel au serveur
  window.addEventListener('online', () => changer(false));
}

/** true quand le serveur est injoignable. */
export function useHorsLigne() {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => horsLigne,
  );
}
