import { lazy, Suspense, useEffect, useState } from 'react';
import { aller, useChemin } from './lib/router';
import { session, peut, pageDAccueil } from './lib/session';
import { comptes, profils } from './lib/services';
import Coque from './ui/Coque';
import Connexion from './pages/Connexion';
import MesBusiness from './pages/MesBusiness';
import { ChargementPage } from './ui/kit';

// Chaque page n'est téléchargée qu'à sa première ouverture : premier affichage plus rapide sur un réseau lent
const Inscription = lazy(() => import('./pages/Inscription'));
const Caisse = lazy(() => import('./pages/Caisse'));
const Ventes = lazy(() => import('./pages/Ventes'));
const Catalogue = lazy(() => import('./pages/Catalogue'));
const Stock = lazy(() => import('./pages/Stock'));
const TableauDeBord = lazy(() => import('./pages/TableauDeBord'));
const Depenses = lazy(() => import('./pages/Depenses'));
const Equipe = lazy(() => import('./pages/Equipe'));
const Reglages = lazy(() => import('./pages/Reglages'));
const Fidelite = lazy(() => import('./pages/Fidelite'));
const Paie = lazy(() => import('./pages/Paie'));
const MonProfil = lazy(() => import('./pages/MonProfil'));
const Admin = lazy(() => import('./pages/admin/Admin'));
import { business } from './lib/services';
import { structure } from './lib/modeles';
import { useToast } from './ui/toast';
import { blocage, EVENEMENT_OFFRE } from './lib/offre';
import PageVerrouillee from './ui/PageVerrouillee';

/** Pages d'un business et fonctionnalité (droit du profil) qui les ouvre ; Réglages reste ouvert (code PIN). */
const PAGES = {
  '/caisse': { composant: Caisse, droit: ['CAISSE', 'VENTE_CREDIT'] },
  '/ventes': { composant: Ventes, droit: ['VENTES_HISTORIQUE', 'VENTE_CREDIT'] },
  '/catalogue': { composant: Catalogue, droit: 'CATALOGUE' },
  '/stock': { composant: Stock, droit: 'STOCK_VOIR' },
  '/tableau': { composant: TableauDeBord, droit: 'TABLEAU_BORD' },
  '/depenses': { composant: Depenses, droit: 'DEPENSES' },
  '/equipe': { composant: Equipe, droit: 'EQUIPE' },
  '/fidelite': { composant: Fidelite, droit: 'FIDELITE' },
  '/paie': { composant: Paie, droit: 'PAIE' },
  '/reglages': { composant: Reglages },
  '/profil': { composant: MonProfil },
};

export default function App() {
  const chemin = useChemin();
  const [, rafraichir] = useState(0);
  const s = session.get();
  const biz = s ? session.business() : null;
  useBusinessUtilisable(chemin.startsWith('/admin') ? null : biz?.id, chemin, () => rafraichir((n) => n + 1));
  useDroitsAJour(s && !chemin.startsWith('/admin') ? s.profil : null, () => rafraichir((n) => n + 1));
  useJetonRenouvele(s?.token);

  if (chemin === '/admin' || chemin.startsWith('/admin/')) return <Suspense fallback={<ChargementPage />}><Admin chemin={chemin} /></Suspense>;
  if (chemin === '/inscription') return <Suspense fallback={<ChargementPage />}><Inscription /></Suspense>;
  if (!s) {
    if (chemin !== '/connexion') aller('/connexion');
    return <Connexion onConnecte={() => rafraichir((n) => n + 1)} />;
  }
  if (chemin === '/connexion') {
    aller('/business');
    return null;
  }

  const page = PAGES[chemin];
  if (!page || !biz) {
    if (chemin !== '/business') aller('/business');
    return <MesBusiness />;
  }
  if (page.droit && !peut(page.droit, s)) {
    aller(pageDAccueil());
    return null;
  }
  const Page = page.composant;
  const bloquee = blocage(biz, chemin);
  return (
    <Coque chemin={chemin} biz={biz}>
      <Suspense fallback={<ChargementPage />}>
        {bloquee ? <PageVerrouillee raison={bloquee} chemin={chemin} biz={biz} /> : <Page biz={biz} key={biz.id} />}
      </Suspense>
    </Coque>
  );
}

/**
 * Vérifie que le business choisi est toujours utilisable, à chaque changement de page et quand
 * l'onglet redevient visible : s'il a été suspendu par Pokiboo ou désactivé, retour à la liste ;
 * si son offre ou son abonnement ont changé, l'affichage suit.
 */
function useBusinessUtilisable(id, chemin, onRetire) {
  const notifier = useToast();
  const [visible, setVisible] = useState(0);
  useEffect(() => {
    const surVisibilite = () => document.visibilityState === 'visible' && setVisible((n) => n + 1);
    const surRefus = () => setVisible((n) => n + 1);
    document.addEventListener('visibilitychange', surVisibilite);
    window.addEventListener(EVENEMENT_OFFRE, surRefus);
    return () => {
      document.removeEventListener('visibilitychange', surVisibilite);
      window.removeEventListener(EVENEMENT_OFFRE, surRefus);
    };
  }, []);
  useEffect(() => {
    if (!id) return undefined;
    let actif = true;
    business.lire(id).then((brut) => {
      if (!actif || !brut) return;
      const b = structure(brut);
      if (b.suspendu || !b.actif) {
        session.oublierBusiness();
        notifier(b.suspendu ? `${b.nom} a été suspendu par Pokiboo. Contactez le support.` : `${b.nom} est désactivé.`, 'erreur');
        onRetire();
        return;
      }
      // Offre ou abonnement changés par Pokiboo : on garde le business choisi à jour
      const ancien = session.business();
      if (!ancien || ancien.id !== id) return;
      const maj = { ...ancien, plan: b.plan, limites: b.limites, offre: b.offre, finAbonnement: b.finAbonnement, finAcces: b.finAcces };
      const cle = (x) => JSON.stringify([x.plan, x.limites, x.offre, x.finAbonnement, x.finAcces]);
      if (cle(maj) !== cle(ancien)) {
        session.choisirBusiness(maj);
        onRetire();
      }
    }).catch(() => { /* hors ligne : on laisse travailler */ });
    return () => {
      actif = false;
    };
  }, [id, chemin, visible]); // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * Le super-admin peut changer les droits d'un profil à tout moment : on les relit à l'ouverture
 * de l'app, quand l'onglet redevient visible et toutes les 2 min (sans connexion, on garde les derniers connus).
 */
/** Jeton de connexion renouvelé une fois par jour à l'ouverture : la session ne s'arrête pas tant qu'on revient. */
function useJetonRenouvele(jeton) {
  useEffect(() => {
    const s = session.get();
    if (!jeton || !s || Date.now() - (s.jetonLe || 0) < 86400000) return;
    comptes.renouvelerJeton()
      .then((r) => r?.token && session.set({ ...session.get(), token: r.token, jetonLe: Date.now() }))
      .catch(() => {});
  }, [jeton]);
}

function useDroitsAJour(profil, onChange) {
  const [visible, setVisible] = useState(0);
  useEffect(() => {
    const surVisibilite = () => document.visibilityState === 'visible' && setVisible((n) => n + 1);
    document.addEventListener('visibilitychange', surVisibilite);
    // Aussi toutes les 2 min tant que l'onglet est affiché : un droit retiré s'applique sans recharger
    const minuteur = setInterval(surVisibilite, 120000);
    return () => {
      document.removeEventListener('visibilitychange', surVisibilite);
      clearInterval(minuteur);
    };
  }, []);
  useEffect(() => {
    if (!profil) return;
    let annule = false;
    profils.droits(profil).then((r) => {
      if (annule || !r) return;
      const avant = JSON.stringify(session.get()?.droits);
      session.maj({ profil: r.nom || profil, droits: r.fonctionnalites || [] });
      if (avant !== JSON.stringify(r.fonctionnalites || [])) onChange();
    }).catch(() => {});
    return () => { annule = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profil, visible]);
}
