const milliers = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** 1250 -> "1 250 FCFA" */
export function fcfa(valeur) {
  const n = Number(String(valeur ?? 0).replace(',', '.')) || 0;
  return `${milliers.format(Math.round(n))} FCFA`;
}

export const nombre = (v) => milliers.format(Math.round(Number(v) || 0));

export function dateHeure(valeur) {
  if (!valeur) return '—';
  const d = new Date(valeur);
  if (Number.isNaN(d.getTime())) return String(valeur);
  return d.toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function jour(valeur) {
  if (!valeur) return '—';
  const d = new Date(valeur);
  if (Number.isNaN(d.getTime())) return String(valeur);
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

const pad = (n) => String(n).padStart(2, '0');
/** Date locale au format AAAA-MM-JJ (pas toISOString : décalage UTC). */
export const isoJour = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const isoMois = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

export const moisLong = (ym) => {
  const [a, m] = ym.split('-').map(Number);
  const t = new Date(a, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Lecture d'un nombre saisi ("1 500", "1,5") ; null si vide ou invalide. */
export function lireNombre(texte) {
  const t = String(texte ?? '').replace(/\s/g, '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
