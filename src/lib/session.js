import { blocage } from './offre';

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
    // Le menu (nom, photo) se met à jour sans recharger la page
    window.dispatchEvent(new Event('pokiboo-session'));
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

/**
 * Fonctionnalités ouvertes par le profil de l'utilisateur (codes définis par le super-admin :
 * CAISSE, VENTE_ANNULER, CATALOGUE…). Envoyées à la connexion, rafraîchies à l'ouverture de l'app.
 */
export function droits(s = session.get()) {
  return Array.isArray(s?.droits) ? s.droits : droitsHistoriques(s?.profil);
}

/** L'utilisateur a-t-il accès à cette fonctionnalité ? */
/** Le profil a-t-il cette fonctionnalité ? Avec une liste : au moins une. */
export const peut = (code, s = session.get()) =>
  Array.isArray(code) ? code.some((c) => droits(s).includes(c)) : droits(s).includes(code);

/** Peut remplir un panier : Encaisser (payé) ou Vente à crédit (commande non réglée). */
export const VENDRE = ['CAISSE', 'VENTE_CREDIT'];

/** Première page qu'ouvre le profil après le choix du business, parmi celles que l'offre permet (Réglages reste toujours accessible). */
export function pageDAccueil(s = session.get()) {
  const ordre = [['/caisse', VENDRE], ['/ventes', 'VENTES_HISTORIQUE'], ['/catalogue', 'CATALOGUE'], ['/stock', 'STOCK_VOIR'],
    ['/tableau', 'TABLEAU_BORD'], ['/depenses', 'DEPENSES'], ['/equipe', 'EQUIPE']];
  const biz = session.business();
  return ordre.find(([c, d]) => peut(d, s) && !blocage(biz, c))?.[0] || '/reglages';
}

/**
 * Compte propriétaire (créé à l'inscription) : profil « Administrateur », anciennement « Super admin ».
 * Le seul super-admin est le compte de la plateforme Pokiboo, qui n'est pas un compte de l'app.
 */
export const estProprietaire = (profil) => /super/i.test(profil || '') || String(profil || '').trim().toLowerCase() === 'administrateur';

/** Session ouverte avant la gestion des profils : mêmes accès qu'avant, le temps du rafraîchissement. */
function droitsHistoriques(profil) {
  const p = String(profil || '').toLowerCase();
  // Vente : seulement ses propres ventes (pas d'historique de l'équipe)
  const vente = ['CAISSE', 'VENTE_CREDIT', 'STOCK_VOIR'];
  const gestion = [...vente, 'VENTES_HISTORIQUE', 'STOCK', 'CATALOGUE', 'DEPENSES', 'TABLEAU_BORD'];
  const admin = [...gestion, 'VENTE_ANNULER', 'EQUIPE', 'REGLAGES', 'MODES_PAIEMENT', 'INFOS_CLIENTS', 'FIDELITE', 'PAIE'];
  if (estProprietaire(profil)) return [...admin, 'BUSINESS'];
  if (p.includes('admin') || p.includes('gérant') || p.includes('gerant')) return admin;
  if (p.includes('gestion')) return gestion;
  return vente;
}

/** Identifiant de la structure, quel que soit le format reçu. */
export const idBusiness = (b) => String(b?.idStructure ?? b?.id ?? b?.structureId ?? '');
