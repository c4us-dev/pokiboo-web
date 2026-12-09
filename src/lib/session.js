/** Session locale de l'utilisateur connecté (équivalent des SharedPreferences de l'app mobile). */
const CLE = 'pokiboo_session';
const CLE_BUSINESS = 'pokiboo_business';

const lire = (cle) => {
  try {
    return JSON.parse(localStorage.getItem(cle));
  } catch {
    return null;
  }
};

export const session = {
  get: () => lire(CLE),
  set: (s) => localStorage.setItem(CLE, JSON.stringify(s)),
  maj(partiel) {
    const s = { ...(this.get() || {}), ...partiel };
    this.set(s);
    return s;
  },
  clear() {
    localStorage.removeItem(CLE);
    localStorage.removeItem(CLE_BUSINESS);
  },
  business: () => lire(CLE_BUSINESS),
  choisirBusiness: (b) => localStorage.setItem(CLE_BUSINESS, JSON.stringify(b)),
  oublierBusiness: () => localStorage.removeItem(CLE_BUSINESS),
};

/** Profils qui ont accès à la gestion (catalogue, équipe, dépenses, tableau de bord). */
export function estGestionnaire(s = session.get()) {
  const p = String(s?.profil || '').toLowerCase();
  return p.includes('admin') || p.includes('gestionnaire');
}

/** Administrateurs : équipe, annulation des ventes, réglages du business. */
export function estAdmin(s = session.get()) {
  return String(s?.profil || '').toLowerCase().includes('admin');
}

export function estProprietaire(s = session.get()) {
  return String(s?.profil || '').toLowerCase().includes('super');
}

/** Identifiant de la structure, quel que soit le format reçu. */
export const idBusiness = (b) => String(b?.idStructure ?? b?.id ?? b?.structureId ?? '');
