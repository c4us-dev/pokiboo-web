import { useEffect, useState } from 'react';

/** Navigation par hash (#/caisse) : fonctionne sur tout hébergement statique, sans configuration. */
const lireChemin = () => window.location.hash.replace(/^#/, '') || '/';

export function useChemin() {
  const [chemin, setChemin] = useState(lireChemin);
  useEffect(() => {
    const maj = () => setChemin(lireChemin());
    window.addEventListener('hashchange', maj);
    return () => window.removeEventListener('hashchange', maj);
  }, []);
  return chemin;
}

export function aller(chemin) {
  window.location.hash = chemin;
}
