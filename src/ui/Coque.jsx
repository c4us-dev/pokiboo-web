import { useEffect, useState } from 'react';
import {
  AlertTriangle, Banknote, BarChart3, Boxes, ChevronsUpDown, Gift, Lock, LogOut, Menu, Receipt, Settings, ShoppingCart, Tags, UserCircle, Users, Wallet, Wifi, WifiOff, X,
} from 'lucide-react';
import { aller } from '../lib/router';
import { session, peut } from '../lib/session';
import { useHorsLigne } from '../lib/connexion';
import { Vignette, Avatar } from './kit';
import { blocage, enGrace, expire } from '../lib/offre';
import { jour } from '../lib/format';

const MENU = [
  { chemin: '/caisse', libelle: 'Caisse', icone: ShoppingCart, droit: ['CAISSE', 'VENTE_CREDIT'] },
  { chemin: '/ventes', libelle: 'Ventes', icone: Receipt, droit: ['VENTES_HISTORIQUE', 'VENTE_CREDIT'] },
  { chemin: '/catalogue', libelle: 'Catalogue', icone: Tags, droit: 'CATALOGUE' },
  { chemin: '/stock', libelle: 'Stock', icone: Boxes, droit: 'STOCK_VOIR' },
  { chemin: '/tableau', libelle: 'Tableau de bord', icone: BarChart3, droit: 'TABLEAU_BORD' },
  { chemin: '/depenses', libelle: 'Dépenses', icone: Wallet, droit: 'DEPENSES' },
  { chemin: '/paie', libelle: 'Paie', icone: Banknote, droit: 'PAIE' },
  { chemin: '/equipe', libelle: 'Équipe', icone: Users, droit: 'EQUIPE' },
  { chemin: '/fidelite', libelle: 'Fidélité', icone: Gift, droit: 'FIDELITE' },
  { chemin: '/reglages', libelle: 'Réglages', icone: Settings },
  { chemin: '/profil', libelle: 'Mon profil', icone: UserCircle },
];

export function deconnecter() {
  session.clear();
  aller('/connexion');
  window.location.reload();
}

/** Mise en page de l'espace d'un business : barre latérale (repliable sur mobile) + contenu. */
export default function Coque({ chemin, biz, children }) {
  const [ouvert, setOuvert] = useState(false);
  const [, rafraichir] = useState(0);
  useEffect(() => {
    const maj = () => rafraichir((n) => n + 1);
    window.addEventListener('pokiboo-session', maj);
    return () => window.removeEventListener('pokiboo-session', maj);
  }, []);
  const s = session.get();

  const nav = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <img src="/pokiboo.png" alt="" className="h-9 w-9 rounded-xl" />
        <span className="text-lg font-extrabold tracking-tight text-ink">Pokiboo</span>
      </div>

      <button type="button" onClick={() => { session.oublierBusiness(); aller('/business'); }}
        className="mx-3 mb-4 flex items-center gap-3 rounded-xl border border-line p-2.5 text-left hover:bg-canvas">
        <Vignette src={biz.photo} className="h-9 w-9" taille={16} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{biz.nom}</span>
          <span className="block truncate text-xs text-muted">{biz.ville || 'Changer de business'}</span>
        </span>
        <ChevronsUpDown size={16} className="text-muted" />
      </button>

      <ul className="flex-1 space-y-0.5 px-3">
        {MENU.filter((m) => !m.droit || peut(m.droit, s)).map(({ chemin: c, libelle, icone: Icone }) => {
          const actif = chemin === c;
          const verrou = blocage(biz, c);
          return (
            <li key={c}>
              <a href={`#${c}`} onClick={() => setOuvert(false)} aria-current={actif ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  actif ? 'bg-brand-soft text-brand-dark font-semibold' : 'text-muted hover:bg-canvas hover:text-ink'
                }`}>
                <Icone size={18} /> <span className="flex-1">{libelle}</span>
                {verrou && <Lock size={14} className="text-muted" aria-label={verrou === 'expire' ? 'Abonnement expiré' : 'Hors offre'} />}
              </a>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 px-2 py-2">
          <a href="#/profil" onClick={() => setOuvert(false)} title="Mon profil" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl hover:bg-canvas">
            <Avatar nom={s?.nom} photo={s?.photo} className="h-9 w-9 text-sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{s?.nom}</p>
              <p className="truncate text-xs text-muted">{s?.profil}</p>
            </div>
          </a>
          <button type="button" onClick={deconnecter} title="Se déconnecter" aria-label="Se déconnecter"
            className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-ink">
            <LogOut size={18} />
          </button>
        </div>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-muted">
          Une solution <img src="/c4us.png" alt="C4US" className="h-3.5" />
        </p>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-white lg:block">{nav}</aside>

      {ouvert && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOuvert(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl">
            <button type="button" onClick={() => setOuvert(false)} aria-label="Fermer le menu" className="absolute right-3 top-5 rounded-lg p-1.5 text-muted hover:bg-canvas">
              <X size={18} />
            </button>
            {nav}
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <button type="button" onClick={() => setOuvert(true)} aria-label="Ouvrir le menu" className="rounded-lg p-1.5 hover:bg-canvas">
          <Menu size={22} />
        </button>
        <span className="truncate font-bold">{biz.nom}</span>
      </header>

      <BandeauConnexion />
      <BandeauAbonnement biz={biz} />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}

/** En-tête de page : titre, sous-titre et actions. */
export function EnTete({ titre, sousTitre, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">{titre}</h1>
        {sousTitre && <p className="mt-1 text-sm text-muted">{sousTitre}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** Bandeau en haut de page : hors connexion, puis « de retour en ligne » quelques secondes. */
export function BandeauConnexion() {
  const horsLigne = useHorsLigne();
  const [retour, setRetour] = useState(false);
  const [etaitHorsLigne, setEtaitHorsLigne] = useState(horsLigne);
  if (horsLigne !== etaitHorsLigne) {
    setEtaitHorsLigne(horsLigne);
    if (!horsLigne) setRetour(true);
  }
  useEffect(() => {
    if (!retour) return undefined;
    const t = setTimeout(() => setRetour(false), 4000);
    return () => clearTimeout(t);
  }, [retour]);

  if (!horsLigne && !retour) return null;
  return (
    <div role="status" className={`sticky top-0 z-20 flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold ${
      horsLigne ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
      {horsLigne ? <WifiOff size={16} /> : <Wifi size={16} />}
      {horsLigne ? 'Pas de connexion internet : les données affichées peuvent ne pas être à jour.' : 'De retour en ligne.'}
    </div>
  );
}

/** Abonnement expiré (seuls catalogue et stock restent ouverts) ou dans son délai de grâce. */
function BandeauAbonnement({ biz }) {
  if (expire(biz)) {
    return (
      <div role="alert" className="flex items-start gap-2 border-b border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800 sm:px-6 lg:px-8">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
        <span>L'abonnement de <b>{biz.nom}</b> a expiré. Seuls le catalogue et le stock restent accessibles : pas de vente ni de consultation des ventes. Pour le renouveler, contactez Pokiboo sur WhatsApp au +226 61 61 61 34 ou à support@c4uslabs.io.</span>
      </div>
    );
  }
  if (enGrace(biz)) {
    return (
      <div role="status" className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 sm:px-6 lg:px-8">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
        <span>L'abonnement de <b>{biz.nom}</b> est terminé : accès maintenu jusqu'au {jour(biz.finAcces)}. Pour le renouveler, contactez Pokiboo sur WhatsApp au +226 61 61 61 34.</span>
      </div>
    );
  }
  return null;
}
