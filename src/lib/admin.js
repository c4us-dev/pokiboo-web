import { api, ApiError, enc } from './api';

/**
 * Espace super-admin : session (jeton JWT du compte super-admin de la plateforme C4US)
 * gardée le temps de l'onglet, et appels à /api/saas/plateforme/pokiboo.
 */
const CLE = 'pokiboo_admin';

export const adminSession = {
  get() {
    try {
      return JSON.parse(sessionStorage.getItem(CLE));
    } catch {
      return null;
    }
  },
  set: (s) => sessionStorage.setItem(CLE, JSON.stringify(s)),
  clear: () => sessionStorage.removeItem(CLE),
};

/** Appel authentifié ; un jeton expiré ou refusé ferme la session. */
async function appel(path, options = {}) {
  const s = adminSession.get();
  try {
    return await api(`/api/saas/plateforme/pokiboo${path}`, { ...options, token: s?.token });
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
      adminSession.clear();
      window.dispatchEvent(new Event('pokiboo-admin-deconnecte'));
      throw new ApiError('Session expirée : reconnectez-vous.', e.status);
    }
    throw e;
  }
}

export async function connexionAdmin(email, motDePasse) {
  const r = await api('/api/saas/auth/connexion', { method: 'POST', body: { email, motDePasse } });
  if (r?.role !== 'SUPER_ADMIN') throw new ApiError("Ce compte n'est pas un compte super-admin.", 403);
  adminSession.set({ token: r.token, nom: r.nom, email: r.email });
  return r;
}

const referentiel = (chemin) => ({
  lister: () => appel(`/${chemin}`),
  creer: (d) => appel(`/${chemin}`, { method: 'POST', body: d }),
  modifier: (id, d) => appel(`/${chemin}/${enc(id)}`, { method: 'PUT', body: d }),
  supprimer: (id) => appel(`/${chemin}/${enc(id)}`, { method: 'DELETE' }),
});

export const admin = {
  /** Statistiques globales, ou d'un business (structure) ; pas : JOUR ou MOIS. */
  statistiques: ({ du, au, pas, structure }) => {
    const q = new URLSearchParams({ du, au, pas });
    if (structure) q.set('structure', structure);
    return appel(`/statistiques?${q}`);
  },
  profils: referentiel('profils'),
  fonctionnalites: () => appel('/fonctionnalites'),
  types: referentiel('types'),
  villes: referentiel('villes'),
  plans: referentiel('plans'),
  modesPaiement: {
    ...referentiel('modes-paiement'),
    logo: (id, fichier) => {
      const fd = new FormData();
      fd.append('file', fichier);
      return appel(`/modes-paiement/${enc(id)}/logo`, { method: 'PUT', body: fd });
    },
    retirerLogo: (id) => appel(`/modes-paiement/${enc(id)}/logo`, { method: 'DELETE' }),
  },
  structures: {
    lister: () => appel('/structures'),
    suspendre: (id, suspendue, motif) => appel(`/structures/${enc(id)}/suspension`, { method: 'PATCH', body: { suspendue, motif } }),
    changerPlan: (id, plan, finAbonnement) =>
      appel(`/structures/${enc(id)}/plan`, { method: 'PUT', body: { plan, finAbonnement: finAbonnement || null } }),
  },
};
