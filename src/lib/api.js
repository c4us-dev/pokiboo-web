/** Client HTTP de l'API Pokiboo (mêmes routes que l'application mobile). */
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

export async function api(path, { method = 'GET', body, timeout = 20000, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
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
    throw new ApiError('Serveur injoignable. Vérifiez votre connexion.', 0);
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
  if (!res.ok) throw new ApiError(messageErreur(data, res.status), res.status);
  return data;
}

/** Liste depuis une réponse qui peut être un tableau, { data: [...] } ou { content: [...] }. */
export const liste = (r) => (Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : Array.isArray(r?.content) ? r.content : []);

export const enc = encodeURIComponent;
