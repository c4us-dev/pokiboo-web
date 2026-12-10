import { useCallback, useEffect, useState } from 'react';
import { api, enc } from './api';
import { MODES_PAIEMENT } from './modeles';

/**
 * Modes de paiement d'un business : ceux proposés par Pokiboo, avec ceux qu'il accepte
 * marqués « disponible ». Gardés en mémoire locale pour rester utilisables hors connexion.
 */
const cle = (id) => `pokiboo_modes_${id}`;
const DEFAUT = MODES_PAIEMENT.map((nom, i) => ({ id: nom, nom, logoUrl: null, ordre: i + 1, disponible: true }));

const lireCache = (id) => {
  try {
    const l = JSON.parse(localStorage.getItem(cle(id)));
    return Array.isArray(l) && l.length ? l : null;
  } catch {
    return null;
  }
};

export const apiModesPaiement = {
  duBusiness: (id) => api(`/modepaiement/structure/${enc(id)}`),
  choisir: (id, ids) => api(`/modepaiement/structure/${enc(id)}`, { method: 'PUT', body: { ids } }),
};

export const estEspeces = (nom) => /esp[eè]ce|cash/i.test(nom || '');

export function useModesPaiement(bizId) {
  const [modes, setModesEtat] = useState(() => lireCache(bizId) || DEFAUT);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');

  const setModes = useCallback((l) => {
    setModesEtat(l);
    localStorage.setItem(cle(bizId), JSON.stringify(l));
  }, [bizId]);

  const recharger = useCallback(async () => {
    setChargement(true);
    try {
      const l = await apiModesPaiement.duBusiness(bizId);
      if (Array.isArray(l) && l.length) setModes(l);
      setErreur('');
    } catch (e) {
      setErreur(e.message); // on garde la dernière liste connue
    } finally {
      setChargement(false);
    }
  }, [bizId, setModes]);

  useEffect(() => {
    setModesEtat(lireCache(bizId) || DEFAUT);
    recharger();
  }, [bizId, recharger]);

  const acceptes = modes.filter((m) => m.disponible);
  return { modes, acceptes: acceptes.length ? acceptes : modes, chargement, erreur, recharger, setModes };
}
