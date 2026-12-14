/** Client HTTP de l'API Pokiboo (mêmes routes que l'application mobile). */
import { connexion } from './connexion';
import { session } from './session';
import { CODES_OFFRE, EVENEMENT_OFFRE } from './offre';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** Message lisible à partir d'une réponse d'erreur du serveur (texte ou JSON). */
function messageErreur(data, status) {
  const brut = typeof data === 'string' ? data : JSON.stringify(data ?? '');
  if (brut.includes('uk_product_qrcode')) return 'Ce code-barres est déjà utilisé par un autre produit.';
  if (brut.includes('uk_product_name_category')) return 'Un produit porte déjà ce nom dans cette catégorie.';
  if (data && typeof data === 'object') return data.message || data.error || `Erreur ${status}`;
  if (typeof data === 'string' && data.trim() && data.length < 300 && !data.trim().startsWith('<')) return data.trim();
  if (status === 0) return 'Serveur injoignable. Vérifiez votre connexion.';
  if (status >= 500) return 'Le serveur a rencontré une erreur. Réessayez dans un instant.';
  return `Erreur ${status}`;
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Appel à l'API. Réseau faible : une lecture (GET) qui échoue faute de réseau est retentée
 * 2 fois (après 1 s puis 3 s) ; un envoi (POST, PUT…) n'est jamais renvoyé tout seul, pour ne
 * pas enregistrer deux fois la même vente.
 */
export async function api(path, { method = 'GET', body, timeout, token } = {}) {
  const lecture = method === 'GET';
  const attentes = lecture ? [1000, 3000] : [];
  for (let essai = 0; ; essai += 1) {
    try {
      const r = await appel(path, { method, body, token, timeout: timeout ?? (lecture ? 15000 : 30000) });
      connexion.signalerSucces();
      return r;
    } catch (e) {
      if (e.status !== 0) {
        connexion.signalerSucces(); // le serveur a répondu (erreur métier) : la connexion marche
        throw e;
      }
      if (essai >= attentes.length) {
        connexion.signalerEchec();
        throw e;
      }
      await pause(attentes[essai]);
    }
  }
}

/** Le serveur refuse la session (jeton expiré, PIN changé ailleurs, compte désactivé) : retour à la connexion. */
const SESSION_REFUSEE = ['SESSION_EXPIREE', 'CONNEXION_REQUISE'];
export const MESSAGE_SESSION = 'pokiboo_message_connexion';

async function appel(path, { method, body, timeout, token }) {
  const headers = { Accept: 'application/json' };
  // Jeton explicite (espace admin) ou jeton de connexion Pokiboo de la session
  const jeton = token || session.get()?.token;
  if (jeton) headers.Authorization = `Bearer ${jeton}`;
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch {
    throw new ApiError(
      ctrl.signal.aborted
        ? 'Le serveur met trop de temps à répondre. Vérifiez votre connexion et réessayez.'
        : 'Pas de connexion internet. Vérifiez le réseau et réessayez.',
      0,
    );
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return null;
  const text = await res.text();
  let data = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* réponse texte */
  }
  if (res.status === 401 && !token && SESSION_REFUSEE.includes(data?.code) && session.get()) {
    session.clear();
    sessionStorage.setItem(MESSAGE_SESSION, data.message || 'Votre session a expiré : reconnectez-vous.');
    window.location.hash = '/connexion';
    window.location.reload();
  }
  // Abonnement expiré ou option hors offre : l'affichage relit le business pour se mettre à jour
  if (res.status === 403 && CODES_OFFRE.includes(data?.code)) window.dispatchEvent(new Event(EVENEMENT_OFFRE));
  if (!res.ok) throw new ApiError(messageErreur(data, res.status), res.status);
  return data;
}

/** Liste depuis une réponse qui peut être un tableau, { data: [...] } ou { content: [...] }. */
export const liste = (r) => (Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : Array.isArray(r?.content) ? r.content : []);

export const enc = encodeURIComponent;
