import { blocage, inclut, OPTION_DE_FONCTIONNALITE } from './offre';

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
  /**
   * Business ouvert. Une même personne peut avoir un profil différent dans chacun de ses business :
   * on prend celui de ce business (le serveur le donne avec la liste « Mes business »).
   */
  choisirBusiness(b) {
    localStorage.setItem(CLE_BUSINESS, JSON.stringify(b));
    if (b?.monProfil && this.get()) this.maj({ profil: b.monProfil, ...(Array.isArray(b.mesDroits) ? { droits: b.mesDroits } : {}) });
  },
  oublierBusiness: () => localStorage.removeItem(CLE_BUSINESS),
};

/**
 * Fonctionnalités ouvertes par le profil de l'utilisateur (codes définis par le super-admin :
 * CAISSE, VENTE_ANNULER, CATALOGUE…). Envoyées à la connexion, rafraîchies à l'ouverture de l'app.
 */
export function droits(s = session.get()) {
  return Array.isArray(s?.droits) ? s.droits : droitsHistoriques(s?.profil);
}

/**
 * L'utilisateur voit-il cette fonctionnalité dans le business choisi ? D'abord l'offre du business doit
 * l'inclure (sinon jamais, même cochée dans le profil), ensuite son profil doit l'avoir.
 * Avec une liste : au moins une. Le serveur applique la même règle.
 */
export const peut = (code, s = session.get(), biz = session.business()) =>
  (Array.isArray(code) ? code : [code]).some((c) => inclut(biz, OPTION_DE_FONCTIONNALITE[c]) && droits(s).includes(c));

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

/**
 * Inscription avec un numéro qui a déjà un compte (souvent un employé) : il garde son compte
 * et crée sa propre entreprise en se connectant juste après. La demande ne vaut que pour cette
 * connexion : quitter la page de connexion sans se connecter l'annule.
 */
let numeroDemande = null; // inscription → page de connexion
let creationAOuvrir = false; // connexion réussie → « Mes business »
export const entrepriseACreer = {
  demander: (telephone) => { numeroDemande = telephone; },
  telephone: () => numeroDemande,
  /** La page de connexion est quittée : la demande ne sert plus. */
  oublier: () => { numeroDemande = null; },
  /** Connexion réussie depuis la demande : « Mes business » ouvrira la création. */
  confirmer: () => { creationAOuvrir = true; },
  /** Lu une seule fois par « Mes business ». */
  prendre: () => {
    const oui = creationAOuvrir;
    creationAOuvrir = false;
    return oui;
  },
};
