import { alleger, srcSetImage, tailleImage } from '../lib/images';
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Package, X } from 'lucide-react';
import { photoUtilisateur } from '../lib/modeles';

const variantes = {
  primaire: 'bg-brand text-white hover:bg-brand-dark disabled:bg-brand/50',
  secondaire: 'bg-white text-ink border border-line hover:bg-canvas disabled:text-muted',
  fantome: 'text-ink hover:bg-canvas disabled:text-muted',
  danger: 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
  sombre: 'bg-ink text-white hover:bg-ink/90 disabled:bg-ink/40',
};

export function Bouton({ variante = 'primaire', chargement = false, icone: Icone, className = '', children, petit, ...props }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || chargement}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed ${
        petit ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5 text-sm'
      } ${variantes[variante]} ${className}`}
    >
      {chargement ? <Loader2 size={16} className="animate-spin" /> : Icone && <Icone size={16} />}
      {children}
    </button>
  );
}

export function Champ({ label, aide, erreur, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>}
      {children}
      {erreur ? <span className="mt-1 block text-xs font-medium text-red-600">{erreur}</span> : aide && <span className="mt-1 block text-xs text-muted">{aide}</span>}
    </label>
  );
}

const styleSaisie =
  'rounded-xl border border-line bg-white px-3.5 py-2.5 text-base sm:text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-canvas';

/** Pleine largeur par défaut, sauf si une largeur est donnée (w-auto, w-64…). */
const classes = (c = '') => `${styleSaisie} ${/(^|\s)w-/.test(c) ? '' : 'w-full'} ${c}`;
export const Saisie = (props) => <input {...props} className={classes(props.className)} />;
export const Zone = (props) => <textarea rows={3} {...props} className={`${classes(props.className)} resize-y`} />;
export const Liste = ({ children, ...props }) => (
  <select {...props} className={classes(props.className)}>
    {children}
  </select>
);

/** Saisie d'un code PIN à 4 chiffres. */
export const SaisiePin = (props) => (
  <Saisie type="password" inputMode="numeric" autoComplete="off" maxLength={4} placeholder="••••" {...props}
    onChange={(e) => props.onChange?.({ ...e, target: { ...e.target, value: e.target.value.replace(/\D/g, '').slice(0, 4) } })}
    className="tracking-[0.5em] text-center text-lg font-bold" />
);

export function Carte({ children, className = '', ...props }) {
  return (
    <div {...props} className={`rounded-2xl border border-line bg-white ${className}`}>
      {children}
    </div>
  );
}

export function Pastille({ ton = 'neutre', children }) {
  const tons = {
    neutre: 'bg-canvas text-muted',
    ok: 'bg-emerald-50 text-emerald-700',
    attention: 'bg-amber-50 text-amber-800',
    danger: 'bg-red-50 text-red-700',
    marque: 'bg-brand-soft text-brand-dark',
  };
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${tons[ton]}`}>{children}</span>;
}

export function Chargement({ texte = 'Chargement…', plein }) {
  return (
    <div className={`flex items-center justify-center gap-3 text-sm text-muted ${plein ? 'min-h-[60vh]' : 'py-16'}`}>
      <Loader2 size={20} className="animate-spin text-brand" /> {texte}
    </div>
  );
}

/** Bloc gris animé qui tient la place du contenu pendant le chargement. */
export function Squelette({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-line/70 ${className}`} />;
}

/** Page en cours de chargement : la forme de la page apparaît tout de suite (titre, cartes, lignes). */
export function ChargementPage() {
  return (
    <div aria-busy="true" aria-label="Chargement" className="space-y-6">
      <div className="space-y-2">
        <Squelette className="h-7 w-48" />
        <Squelette className="h-4 w-32" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <Squelette key={i} className="h-24" />)}
      </div>
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => <Squelette key={i} className="h-16" />)}
      </div>
    </div>
  );
}

/** Liste en cours de chargement. */
export function ChargementListe({ lignes = 4 }) {
  return (
    <div aria-busy="true" aria-label="Chargement" className="space-y-3 p-4">
      {Array.from({ length: lignes }, (_, i) => <Squelette key={i} className="h-16" />)}
    </div>
  );
}

export function Vide({ icone: Icone = Package, titre, texte, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
        <Icone size={26} />
      </div>
      <p className="font-semibold text-ink">{titre}</p>
      {texte && <p className="mt-1 max-w-sm text-sm text-muted">{texte}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Erreur({ message, onReessayer }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <span>{message}</span>
      {onReessayer && <Bouton petit variante="danger" onClick={onReessayer}>Réessayer</Bouton>}
    </div>
  );
}

export function Fenetre({ ouverte, onFermer, titre, sousTitre, children, pied, large }) {
  const ref = useRef(null);
  const fermer = useRef(onFermer);
  useEffect(() => {
    fermer.current = onFermer;
  });
  useEffect(() => {
    if (!ouverte) return undefined;
    const echap = (e) => e.key === 'Escape' && fermer.current?.();
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  }, [ouverte]);
  // Focus sur le premier champ, une seule fois à l'ouverture (pas à chaque rendu)
  useEffect(() => {
    if (!ouverte) return;
    const t = setTimeout(() => {
      const zone = ref.current?.querySelector('[data-corps]');
      if (zone && !zone.contains(document.activeElement)) {
        zone.querySelector('input:not([type=file]):not([type=radio]),select,textarea')?.focus();
      }
    }, 50);
    return () => clearTimeout(t);
  }, [ouverte]);
  if (!ouverte) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onFermer?.()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={titre}
        className={`flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl ${large ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">{titre}</h2>
            {sousTitre && <p className="mt-0.5 text-sm text-muted">{sousTitre}</p>}
          </div>
          {onFermer && (
            <button type="button" onClick={onFermer} aria-label="Fermer" className="rounded-lg p-1.5 text-muted hover:bg-canvas">
              <X size={18} />
            </button>
          )}
        </div>
        <div data-corps className="overflow-y-auto px-5 py-4">{children}</div>
        {pied && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{pied}</div>}
      </div>
    </div>
  );
}

/** Demande de confirmation : const [confirmer, fenetre] = useConfirmation(); await confirmer({...}) */
export function useConfirmation() {
  const [etat, setEtat] = useState(null);
  const confirmer = (options) => new Promise((resolve) => setEtat({ ...options, resolve }));
  const fermer = (ok) => {
    etat?.resolve(ok);
    setEtat(null);
  };
  const fenetre = (
    <Fenetre ouverte={!!etat} onFermer={() => fermer(false)} titre={etat?.titre}
      pied={<>
        <Bouton variante="secondaire" onClick={() => fermer(false)}>Retour</Bouton>
        <Bouton variante={etat?.danger ? 'danger' : 'primaire'} onClick={() => fermer(true)}>{etat?.action || 'Confirmer'}</Bouton>
      </>}>
      <p className="text-sm text-muted">{etat?.texte}</p>
    </Fenetre>
  );
  return [confirmer, fenetre];
}

/** Photo d'un produit, d'une catégorie ou d'un business, avec repli sur une icône. */
/**
 * Photo (produit, catégorie, business) dans un cadre fixe. {@code sizes} : largeur affichée, pour que le
 * navigateur télécharge la plus petite taille qui suffit (par défaut : une vignette).
 */
export function Vignette({ src, alt = '', icone: Icone = Package, className = 'h-12 w-12', taille = 20, sizes = '64px' }) {
  const [echec, setEchec] = useState(false);
  useEffect(() => setEchec(false), [src]);
  if (!src || echec) {
    return (
      <div className={`flex shrink-0 items-center justify-center rounded-xl bg-canvas text-muted ${className}`}>
        <Icone size={taille} />
      </div>
    );
  }
  return (
    <img src={tailleImage(src, 160)} srcSet={srcSetImage(src)} sizes={sizes} alt={alt} loading="lazy" decoding="async"
      onError={() => setEchec(true)} className={`shrink-0 rounded-xl object-cover bg-canvas ${className}`} />
  );
}

/** Choix d'une photo avec aperçu. */
export function ChoixPhoto({ fichier, urlActuelle, onChange, libelle = 'Ajouter une photo' }) {
  const [apercu, setApercu] = useState(null);
  useEffect(() => {
    if (!fichier) return setApercu(null);
    const url = URL.createObjectURL(fichier);
    setApercu(url);
    return () => URL.revokeObjectURL(url);
  }, [fichier]);
  const image = apercu || urlActuelle;
  return (
    <label className="flex cursor-pointer items-center gap-4 rounded-xl border border-dashed border-line p-3 hover:border-brand hover:bg-brand-soft/40">
      {image ? <img src={image} alt="" className="h-16 w-16 rounded-xl object-cover" /> : (
        <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-brand-soft text-brand"><ImagePlus size={24} /></div>
      )}
      <span className="text-sm">
        <span className="block font-semibold text-ink">{image ? 'Changer la photo' : libelle}</span>
        <span className="text-muted">JPG ou PNG · allégée automatiquement avant l'envoi</span>
      </span>
      <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only"
        onChange={async (e) => {
          const f = e.target.files?.[0] ? await alleger(e.target.files[0]) : null;
          if (f && f.size > 5 * 1024 * 1024) return alert('Photo trop lourde (5 Mo maximum).');
          onChange(f);
        }} />
    </label>
  );
}

/** Champ de recherche avec icône. */
export function Recherche({ valeur, onChange, placeholder = 'Rechercher…', className = '', ...props }) {
  return (
    <div className={`relative ${className}`}>
      <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
      <Saisie type="search" value={valeur} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9" {...props} />
    </div>
  );
}

/** Données chargées depuis l'API, avec état de chargement et d'erreur. */
export function useDonnees(charger, deps = []) {
  const [etat, setEtat] = useState({ donnees: null, chargement: true, erreur: '' });
  const [tour, setTour] = useState(0);
  useEffect(() => {
    let actif = true;
    setEtat((e) => ({ ...e, chargement: true, erreur: '' }));
    charger()
      .then((donnees) => actif && setEtat({ donnees, chargement: false, erreur: '' }))
      .catch((e) => actif && setEtat((p) => ({ ...p, chargement: false, erreur: e.message || 'Erreur de chargement.' })));
    return () => {
      actif = false;
    };
  }, [...deps, tour]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...etat, recharger: () => setTour((t) => t + 1), setDonnees: (d) => setEtat((e) => ({ ...e, donnees: typeof d === 'function' ? d(e.donnees) : d })) };
}

/** Photo de profil ronde, ou l'initiale s'il n'y en a pas (ou si elle ne se charge pas). */
export function Avatar({ nom, photo, className = 'h-10 w-10' }) {
  const [echec, setEchec] = useState(false);
  const src = photo ? photoUtilisateur(photo) : '';
  if (src && !echec) return <img src={tailleImage(src, 160)} alt="" loading="lazy" decoding="async" onError={() => setEchec(true)} className={`${className} shrink-0 rounded-full object-cover`} />;
  return (
    <div className={`${className} flex shrink-0 items-center justify-center rounded-full bg-brand font-bold text-white`}>
      {(nom || '?').charAt(0).toUpperCase()}
    </div>
  );
}
