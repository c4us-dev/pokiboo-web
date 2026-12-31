/** Appels à l'API Pokiboo, repris de l'application mobile (mêmes routes, mêmes formats). */
import { api, enc, liste } from './api';

const multipart = (champs) => {
  const fd = new FormData();
  Object.entries(champs).forEach(([k, v]) => fd.append(k, v));
  return fd;
};

// ------------------------------------------------------------------ profils (gérés par le super-admin)
export const profils = {
  /** Profils qu'on peut donner à un membre : [{ nom, description, fonctionnalites }]. */
  assignables: async () => liste(await api('/profil')),
  droits: (profil) => api(`/profil/droits?profil=${enc(profil)}`),
};

// ------------------------------------------------------------------ comptes
export const comptes = {
  connexion: (identifier, password) => api('/user/login', { method: 'POST', body: { identifier, password } }),
  /** Jeton neuf (renouvelé à l'ouverture du site). */
  renouvelerJeton: () => api('/user/jeton', { method: 'POST' }),
  inscrire: (utilisateur, { codeStructure } = {}) =>
    api(`/user${codeStructure ? `?codeStructure=${enc(codeStructure)}` : ''}`, { method: 'POST', body: utilisateur }),
  emailLibre: async (email) => (await api(`/user/check-email?email=${enc(email)}`))?.available !== false,
  telephoneLibre: async (phone) => (await api(`/user/check-phone?phone=${enc(phone)}`))?.available !== false,
  premierPin: (id, oldPassword, newPassword, token) =>
    api(`/user/change-password/${id}`, { method: 'PATCH', body: { oldPassword, newPassword }, token }),
  /** Nom, e-mail et numéro de la personne elle-même (tous ses business) ; le PIN si le numéro ou l'e-mail change. */
  mesInformations: (id, infos) => api(`/user/${enc(id)}/mes-informations`, { method: 'PUT', body: infos }),
  changerPin: (id, oldPassword, newPassword) =>
    api(`/user/reset-password/${id}`, { method: 'PATCH', body: { oldPassword, newPassword } }),
  pinOublie: (identifier) => api('/user/forgot-password', { method: 'POST', body: { identifier } }),
  equipe: async (idStructure) => liste(await api(`/user/users/${enc(idStructure)}`)),
  /** {@code business} : le profil et le salaire ne changent que dans ce business. */
  modifier: (id, donnees, business) =>
    api(`/user/update/${id}${business ? `?business=${enc(business)}` : ''}`, { method: 'PUT', body: donnees }),
  /** Active ou désactive la personne dans ce business seulement (ses autres business ne changent pas). */
  activer: (id, actif, business) =>
    api(`/user/${actif ? 'enable' : 'disable'}/${id}${business ? `?business=${enc(business)}` : ''}`, { method: 'PATCH' }),
  /** Photo de profil (JPEG, PNG ou WebP) : renvoie { userPhoto }. */
  photo: (id, fichier) => api(`/user/${enc(id)}/photo`, { method: 'PUT', body: multipart({ file: fichier }) }),
  retirerPhoto: (id) => api(`/user/${enc(id)}/photo`, { method: 'DELETE' }),
  /** Code QR de validation (droit Encaisser) ; nouveau = l'ancien ne valide plus rien. */
  codeValidation: (id) => api(`/user/${enc(id)}/code-validation`),
  nouveauCodeValidation: (id) => api(`/user/${enc(id)}/code-validation`, { method: 'POST' }),
};

// ------------------------------------------------------------------ business (structures)
/** Réglage du business : demander le nom et le numéro du client à chaque vente. */
export const collecteClient = {
  lire: async (id) => (await api(`/structure/${enc(id)}/collecte-client`))?.actif === true,
  definir: async (id, actif) => (await api(`/structure/${enc(id)}/collecte-client`, { method: 'PUT', body: { actif } }))?.actif === true,
};

export const business = {
  duUtilisateur: async (userId) => liste(await api(`/structure/user/${enc(userId)}`)),
  lire: (id) => api(`/structure/${enc(id)}`),
  creer: (userId, donnees) => api(`/structure?userId=${enc(userId)}`, { method: 'POST', body: donnees }),
  nomPris: async (nom) => {
    try {
      return (await api(`/structure/exists?nom=${enc(nom.trim())}`)) === true;
    } catch {
      return false;
    }
  },
  modifier: (id, donnees) => api(`/structure/${enc(id)}`, { method: 'PUT', body: multipart({ structure: JSON.stringify(donnees) }) }),
  photo: (id, fichier) => api('/structure/photo', { method: 'PUT', body: multipart({ id, file: fichier }) }),
  activer: (id, active) => api(`/structure/updateStatus/${enc(id)}`, { method: 'PATCH', body: { active } }),
  changerPlan: (id, plan) => api(`/structure/update-plan?id=${enc(id)}&plan=${enc(plan)}`, { method: 'PUT' }),
  types: async () => liste(await api('/typestructure')),
  villes: async () => liste(await api('/villestructure')),
  plans: async () => liste(await api('/souscriptions')),
};

// ------------------------------------------------------------------ catalogue
export const categories = {
  duBusiness: async (id) => liste(await api(`/category/structure/${enc(id)}`)),
  creer: (d) => api('/category', { method: 'POST', body: { ...d, isActive: true, deleted: false } }),
  modifier: (id, d) => api(`/category/${id}`, { method: 'PUT', body: d }),
  supprimer: (id) => api(`/category/${id}`, { method: 'DELETE' }),
  photo: (id, fichier) => api('/category/photo', { method: 'PUT', body: multipart({ id, file: fichier }) }),
  activer: (id, active) => api(`/category/updateStatus/${id}`, { method: 'PATCH', body: { active } }),
};

export const produits = {
  duBusiness: async (id) => liste(await api(`/product/structure/${enc(id)}`)),
  creer: (d) => api('/product', { method: 'POST', body: d }),
  modifier: (id, d) => api(`/product/${id}`, { method: 'PUT', body: d }),
  supprimer: (id) => api(`/product/${id}`, { method: 'DELETE' }),
  photo: (id, fichier) => api('/product/photo', { method: 'PUT', body: multipart({ id, file: fichier }) }),
  activer: (id, active) => api(`/product/updateStatus/${id}`, { method: 'PATCH', body: { active } }),
  entreeStock: (productQrCode, codeStructure, quantity) =>
    api('/product/stock-entry', { method: 'POST', body: { productQrCode, codeStructure, quantity } }),
  /** Ajustement par identifiant (quantité négative = ajout), comme l'écran d'alertes mobile. */
  ajusterStock: (productId, deductQuantity) =>
    api('/product/update-stock', { method: 'POST', body: { productId, deductQuantity } }),
  /** Perte (casse, périmé, vol…) : sort du stock et devient une dépense « Pertes ». */
  perte: (productId, quantity, motif, note, userId) =>
    api('/product/perte', { method: 'POST', body: { productId, quantity, motif, note, userId } }),
  enAlerte: async (id) => liste(await api(`/product/status/low-stock/${enc(id)}`)),
};

// ------------------------------------------------------------------ ventes
export const ventes = {
  creer: (commande) => api('/command', { method: 'POST', body: commande }),
  duBusiness: async (id) => liste(await api(`/command/structure/${enc(id)}`)),
  /** Seulement les ventes modifiées depuis {@code depuis} (date ISO du serveur) : léger sur un réseau faible. */
  modifieesDepuis: async (id, depuis) =>
    liste(await api(`/command/sync/${enc(id)}${depuis ? `?lastSync=${enc(depuis)}` : ''}`, { timeout: 12000 })),
  annuler: (id, userId) => api(`/command/${enc(id)}/cancel`, { method: 'PUT', body: { userId } }),
  regler: (id, amountPaid, paymentMethod, userId) =>
    api(`/command/settle/${enc(id)}`, { method: 'PUT', body: { amountPaid, paymentMethod, userId } }),
  /** Remplace les articles : le serveur recalcule le total, le stock et l'argent à récupérer ou à rendre. */
  modifier: (id, userId, items) => api(`/command/${enc(id)}/modifier`, { method: 'PUT', body: { userId, items } }),
  /** Le caissier confirme avoir rendu l'argent au client. */
  restituer: (id, userId) => api(`/command/${enc(id)}/restitue`, { method: 'PUT', body: { userId } }),
};

// ------------------------------------------------------------------ tableau de bord et dépenses
export const stats = {
  resume: (date, code) => api(`/command/dashboard/summary?date=${date}&code=${enc(code)}`),
  modesPaiement: (date, code) => api(`/command/stats/payment-methods?date=${date}&code=${enc(code)}`),
  parVendeur: async (code) => liste(await api(`/command/structure/${enc(code)}/sales-by-user`)),
  ventesDuMois: (code, mois) => api(`/command/structure/${enc(code)}/monthly-daily-sales?period=${mois}`),
  depensesDuMois: (code, mois) => api(`/depense/structure/${enc(code)}/monthly-daily-expenses?period=${mois}`),
};

export const depenses = {
  duBusiness: async (code) => liste(await api(`/depense/structure/${enc(code)}`)),
  creer: (d) => api('/depense', { method: 'POST', body: d }),
  supprimer: (id) => api(`/depense/${id}`, { method: 'DELETE' }),
};

// ------------------------------------------------------------------ fidélité (par business)
export const fidelite = {
  lire: (id) => api(`/fidelite/${enc(id)}`),
  enregistrer: (id, reglages) => api(`/fidelite/${enc(id)}`, { method: 'PUT', body: reglages }),
  clients: async (id) => liste(await api(`/fidelite/${enc(id)}/clients`)),
  ristournes: async (id, du, au) => liste(await api(`/fidelite/${enc(id)}/ristournes?du=${du}&au=${au}`)),
};

/** Mois de l'utilisateur, toutes boutiques : ventes, ristourne, salaire de base, total (mois AAAA-MM). */
/** Paie des employés (salaire de base + ristourne) ; chaque paiement crée une dépense « Salaires ». */
export const paie = {
  mois: (id, mois) => api(`/paie/${enc(id)}${mois ? `?mois=${mois}` : ''}`),
  payer: (id, paiement) => api(`/paie/${enc(id)}/paiements`, { method: 'POST', body: paiement }),
  annuler: (paiementId, userId) => api(`/paie/paiements/${enc(paiementId)}?userId=${enc(userId)}`, { method: 'DELETE' }),
  employe: (userId, mois) => api(`/paie/employe/${enc(userId)}${mois ? `?mois=${mois}` : ''}`),
};

/** Tableau de bord du business sur [du, au], calculé par le serveur (mêmes chiffres que le mobile). */
export const tableauDeBord = (id, du, au) => api(`/tableau-de-bord/${enc(id)}?du=${du}&au=${au}`);

/** Mois de la personne ; {@code business} : son profil et son salaire dans ce business. */
export const monMois = (userId, mois, business) => {
  const q = new URLSearchParams({ ...(mois ? { mois } : {}), ...(business ? { business } : {}) }).toString();
  return api(`/fidelite/vendeur/${enc(userId)}${q ? `?${q}` : ''}`);
};
