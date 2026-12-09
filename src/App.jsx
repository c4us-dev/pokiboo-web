import { useState } from 'react';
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

  if (chemin === '/inscription') return <Inscription />;
  if (!s) {
    if (chemin !== '/connexion') aller('/connexion');
    return <Connexion onConnecte={() => rafraichir((n) => n + 1)} />;
  }
  if (chemin === '/connexion') {
    aller('/business');
    return null;
  }

  const biz = session.business();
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
