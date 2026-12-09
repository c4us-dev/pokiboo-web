import { useEffect, useState } from 'react';
import { aller, useChemin } from './lib/router';
import { session, estAdmin, estGestionnaire } from './lib/session';
import Coque from './ui/Coque';
import Connexion from './pages/Connexion';
import Inscription from './pages/Inscription';
import MesBusiness from './pages/MesBusiness';
import Caisse from './pages/Caisse';
import Ventes from './pages/Ventes';
import Catalogue from './pages/Catalogue';
import Stock from './pages/Stock';
import TableauDeBord from './pages/TableauDeBord';
import Depenses from './pages/Depenses';
import Equipe from './pages/Equipe';
import Reglages from './pages/Reglages';
import Admin from './pages/admin/Admin';
import { business } from './lib/services';
import { structure } from './lib/modeles';
import { useToast } from './ui/toast';

const PAGES = {
  '/caisse': { composant: Caisse },
  '/ventes': { composant: Ventes },
  '/stock': { composant: Stock },
  '/catalogue': { composant: Catalogue, gestion: true },
  '/tableau': { composant: TableauDeBord, gestion: true },
  '/depenses': { composant: Depenses, gestion: true },
  '/equipe': { composant: Equipe, admin: true },
  '/reglages': { composant: Reglages },
};

export default function App() {
  const chemin = useChemin();
  const [, rafraichir] = useState(0);
  const s = session.get();
  const biz = s ? session.business() : null;
  useBusinessUtilisable(chemin.startsWith('/admin') ? null : biz?.id, chemin, () => rafraichir((n) => n + 1));

  if (chemin === '/admin' || chemin.startsWith('/admin/')) return <Admin chemin={chemin} />;
  if (chemin === '/inscription') return <Inscription />;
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
  if ((page.gestion && !estGestionnaire(s)) || (page.admin && !estAdmin(s))) {
    aller('/caisse');
    return null;
  }
  const Page = page.composant;
  return (
    <Coque chemin={chemin} biz={biz}>
      <Page biz={biz} key={biz.id} />
    </Coque>
  );
}

/**
 * Vérifie que le business choisi est toujours utilisable, à chaque changement de page et quand
 * l'onglet redevient visible : s'il a été suspendu par Pokiboo ou désactivé, retour à la liste.
 */
function useBusinessUtilisable(id, chemin, onRetire) {
  const notifier = useToast();
  const [visible, setVisible] = useState(0);
  useEffect(() => {
    const surVisibilite = () => document.visibilityState === 'visible' && setVisible((n) => n + 1);
    document.addEventListener('visibilitychange', surVisibilite);
    return () => document.removeEventListener('visibilitychange', surVisibilite);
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
      }
    }).catch(() => { /* hors ligne : on laisse travailler */ });
    return () => {
      actif = false;
    };
  }, [id, chemin, visible]); // eslint-disable-line react-hooks/exhaustive-deps
}
