/**
 * Photos adaptées à l'écran. Le serveur prépare chaque photo en 3 largeurs (160, 480 et 1080 px) ;
 * le navigateur choisit la plus petite qui suffit, selon la taille affichée et la densité de l'écran.
 */
export const LARGEURS = [160, 480, 1080];

const estPhotoApi = (src) => typeof src === 'string' && /\/image\/[^/?#]+$/.test(src);

/** Adresse de la photo à la largeur {@code w} (photos de l'API seulement). */
export const tailleImage = (src, w) => (estPhotoApi(src) ? `${src}?w=${w}` : src);

/** Valeur de srcset : les 3 largeurs préparées par le serveur. */
export const srcSetImage = (src) =>
  (estPhotoApi(src) ? LARGEURS.map((w) => `${src}?w=${w} ${w}w`).join(', ') : undefined);

/**
 * Réduit la photo avant l'envoi (1600 px au plus, JPEG qualité 0,8) : 200 à 400 Ko au lieu de
 * plusieurs Mo, important sur un réseau faible. Renvoie le fichier d'origine si la réduction
 * n'apporte rien ou échoue (format non lu par le navigateur).
 */
export async function alleger(fichier, { max = 1600, qualite = 0.8 } = {}) {
  if (!fichier || !fichier.type?.startsWith('image/') || fichier.type === 'image/gif') return fichier;
  try {
    const bitmap = await createImageBitmap(fichier);
    const echelle = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * echelle);
    const h = Math.round(bitmap.height * echelle);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // fond blanc pour les PNG transparents
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', qualite));
    if (!blob || (echelle === 1 && blob.size >= fichier.size)) return fichier;
    const nom = fichier.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${nom}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return fichier;
  }
}
