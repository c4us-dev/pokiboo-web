/**
 * Règles de l'offre souscrite par un business (copiées depuis l'offre par le serveur) :
 * options incluses et fin d'accès (date de fin + délai de grâce). Le serveur applique les mêmes règles.
 */

/** Options de l'offre lues dans une structure ou une offre brute de l'API (mêmes règles que le serveur). */
export const optionsOffre = (o = {}) => ({
  tableau: o.dashboardWeb === true || o.dashboard === true,
  mini: o.miniDashboard === true,
  equipe: o.userManagement === true,
  fidelite: o.loyaltyAccess === true,
  ia: o.iaActive === true,
});

/** Fonctionnalités de profil vendues selon l'offre, et l'option qui les inclut ; les autres sont dans toutes les offres. */
export const OPTION_DE_FONCTIONNALITE = {
  TABLEAU_BORD: 'tableau', MINI_TABLEAU_BORD: 'mini', EQUIPE: 'equipe', FIDELITE: 'fidelite', ASSISTANT_IA: 'ia',
};

/** Fin de l'accès : date de fin d'abonnement + délai de grâce ; null si aucune date ou offre gratuite. */
export function finAcces(s = {}) {
  // Offre gratuite (coût 0) : pas d'expiration, comme sur le serveur et dans l'application mobile
  if (!s.endSub || !(Number(s.cout) > 0)) return null;
  const d = new Date(s.endSub);
  if (Number.isNaN(d.getTime())) return null;
  d.setDate(d.getDate() + (Number(s.gracePeriode) || 0));
  return d.toISOString();
}

/** L'abonnement est-il expiré (délai de grâce compris) ? */
export const expire = (biz, maintenant = new Date()) => Boolean(biz?.finAcces) && new Date(biz.finAcces) < maintenant;

/** Dans le délai de grâce : abonnement terminé mais accès maintenu. */
export const enGrace = (biz, maintenant = new Date()) =>
  Boolean(biz?.finAcces) && !expire(biz, maintenant) && Boolean(biz?.finAbonnement) && new Date(biz.finAbonnement) < maintenant;

/** L'offre inclut-elle cette option ? (business enregistré avant cette version : on laisse ouvert jusqu'à la relecture) */
export const inclut = (biz, option) => !option || !biz?.offre || biz.offre[option] === true;

/** Pages restant ouvertes quand l'abonnement a expiré : catégories et produits, réglages et profil. */
export const PAGES_SANS_ABONNEMENT = ['/catalogue', '/stock', '/reglages', '/profil'];

/** Option de l'offre nécessaire à chaque page. */
export const OPTION_DE_PAGE = { '/tableau': 'tableau', '/equipe': 'equipe', '/fidelite': 'fidelite' };

export const NOM_OPTION = { tableau: 'Le tableau de bord', equipe: "La gestion de l'équipe", fidelite: 'La fidélité et la ristourne' };

/** Raison pour laquelle l'offre bloque une page : 'expire', 'offre' ou null. */
export function blocage(biz, chemin) {
  if (expire(biz) && !PAGES_SANS_ABONNEMENT.includes(chemin)) return 'expire';
  if (!inclut(biz, OPTION_DE_PAGE[chemin])) return 'offre';
  return null;
}

/** Codes d'erreur du serveur liés à l'offre : le business est relu pour mettre l'affichage à jour. */
export const CODES_OFFRE = ['ABONNEMENT_EXPIRE', 'OFFRE_NON_INCLUSE'];
export const EVENEMENT_OFFRE = 'pokiboo-offre';
