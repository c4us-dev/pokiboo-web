/** Lecture tolérante des objets renvoyés par l'API (les noms de champs varient selon les routes). */
import { API_URL } from './api';
import { finAcces, optionsOffre } from './offre';

const url = (chemin, dossier) => {
  if (!chemin) return '';
  const s = String(chemin);
  // Derrière le proxy, le serveur peut renvoyer des liens http : on les passe en https si l'API l'est
  if (/^https?:\/\//.test(s)) return API_URL.startsWith('https:') ? s.replace(/^http:/, 'https:') : s;
  return `${API_URL}/${dossier}/image/${s.split('/').pop()}`;
};

const actif = (o) => (o?.active ?? o?.isActive ?? true) !== false;

export const produit = (p = {}) => ({
  id: String(p.id ?? ''),
  nom: p.productName || 'Produit',
  description: p.productDescription || '',
  prix: Number(p.productPrice) || 0,
  prixAchat: Number(p.prixAchat) || 0,
  stock: Number(p.productQte) || 0,
  seuil: Number(p.stockAlert) || 0,
  code: p.productQrCode || '',
  categorieId: String(p.categoryId ?? ''),
  photo: url(p.productPhotoUrl, 'product'),
  actif: actif(p),
  brut: p,
});

export const categorie = (c = {}) => ({
  id: String(c.id ?? ''),
  nom: c.nameCat || 'Catégorie',
  description: c.description || '',
  photo: url(c.categoryPhotoUrl || c.photoCat, 'category'),
  actif: actif(c),
  brut: c,
});

/** Adresse de la photo de profil d'un utilisateur (nom de fichier renvoyé par l'API). */
export const photoUtilisateur = (nom) => url(nom, 'user');

export const structure = (s = {}) => ({
  id: String(s.idStructure ?? s.id ?? s.structureId ?? ''),
  nom: s.nomStructure || 'Business',
  ville: s.villeStructure || '',
  type: s.typeStructure || '',
  plan: s.planStructure || '',
  code: s.codeStructure || '',
  supprime: s.deleted === true,
  limites: {
    categories: s.nombreCategorieParBusiness ?? null,
    produits: s.nombreProdParBusiness ?? null,
    utilisateurs: s.nombreUsers ?? null,
  },
  photo: url(s.structPhotoUrl, 'structure'),
  role: s.roleInStructure || '',
  // Profil et fonctionnalités de la personne connectée dans ce business (ils peuvent différer d'un business à l'autre)
  monProfil: s.monProfil || '',
  mesDroits: Array.isArray(s.mesFonctionnalites) ? s.mesFonctionnalites : null,
  actif: actif(s),
  suspendu: s.suspendu === true,
  motifSuspension: s.motifSuspension || '',
  finAbonnement: s.endSub || null,
  finAcces: finAcces(s),
  offre: optionsOffre(s),
  brut: s,
});

export const STATUTS = {
  COMPLETED: { libelle: 'Payée', ton: 'ok' },
  PENDING: { libelle: 'Non réglée', ton: 'attention' },
  CANCELLED: { libelle: 'Annulée', ton: 'danger' },
};

export const vente = (o = {}) => {
  const statut = String(o.status || 'COMPLETED').toUpperCase();
  const paye = Number(o.totalAmount) || 0;
  const credit = Number(o.totalCredit) || 0;
  return {
    id: String(o.id ?? ''),
    statut,
    paye,
    credit,
    total: paye + credit,
    mode: o.paymentMethod || '',
    client: o.customerName || '',
    telephone: o.customerNum || '',
    vendeur: o.userName || '',
    vendeurId: o.userId || '',
    points: Number(o.pointsAttribues) || 0,
    ristourne: Number(o.ristourne) || 0,
    encaissePar: o.regleParNom || '',
    annuleePar: o.annuleeParNom || '',
    parQr: o.valideParQr === true,
    signalee: o.validationSignalee === true,
    modifieePar: o.modifieeParNom || '',
    modifications: Number(o.nombreModifications) || 0,
    /** Argent que le client doit récupérer après une modification à la baisse. */
    aRestituer: Number(o.montantARestituer) || 0,
    restituePar: o.restitueParNom || '',
    date: o.orderDate || o.lastUpdated || '',
    lignes: (o.items || []).map((l) => ({
      produitId: l.productId || '',
      nom: l.productName || 'Article',
      quantite: Number(l.quantity) || 0,
      prix: Number(l.unitPrice) || 0,
    })),
    brut: o,
  };
};

export const utilisateur = (u = {}) => ({
  id: String(u.id ?? ''),
  nom: u.userName || 'Utilisateur',
  telephone: u.userPhone || '',
  email: u.userEmail || '',
  profil: u.userProfile || '',
  code: u.codeUser || '',
  salaire: u.salaireBase ?? null,
  photo: url(u.userPhoto, 'user'),
  actif: (u.active ?? u.isActive ?? u.enabled ?? true) !== false,
  brut: u,
});

export const MODES_PAIEMENT = ['Espèces', 'Orange Money', 'Moov Money', 'Wave', 'SANK'];
