import { useEffect, useState } from 'react';
import { BarChart3, Building2, Gem, LogOut, MapPin, Menu, ShieldCheck, Tags, UserCog, Wallet, X } from 'lucide-react';
import { adminSession, connexionAdmin } from '../../lib/admin';
import { aller } from '../../lib/router';
import { Bouton, Champ, Erreur, Saisie } from '../../ui/kit';
import CadrePublic from '../Accueil';
import Structures from './Structures';
import Statistiques from './Statistiques';
import Plans from './Plans';
import Referentiel from './Referentiel';
import ModesPaiement from './ModesPaiement';
import Profils from './Profils';

const SECTIONS = [
  { chemin: '/admin', libelle: 'Business', icone: Building2, rendu: () => <Structures /> },
  { chemin: '/admin/statistiques', libelle: 'Statistiques', icone: BarChart3, rendu: () => <Statistiques /> },
  { chemin: '/admin/plans', libelle: 'Plans', icone: Gem, rendu: () => <Plans /> },
  { chemin: '/admin/profils', libelle: 'Profils et droits', icone: UserCog, rendu: () => <Profils /> },
  { chemin: '/admin/paiements', libelle: 'Modes de paiement', icone: Wallet, rendu: () => <ModesPaiement /> },
  { chemin: '/admin/types', libelle: 'Types de business', icone: Tags, rendu: () => <Referentiel genre="types" key="types" /> },
  { chemin: '/admin/villes', libelle: 'Villes', icone: MapPin, rendu: () => <Referentiel genre="villes" key="villes" /> },
];

export default function Admin({ chemin }) {
  const [session, setSession] = useState(adminSession.get);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const sortir = () => setSession(null);
    window.addEventListener('pokiboo-admin-deconnecte', sortir);
    return () => window.removeEventListener('pokiboo-admin-deconnecte', sortir);
  }, []);

  if (!session) return <ConnexionAdmin onConnecte={() => setSession(adminSession.get())} />;

  const section = SECTIONS.find((s) => s.chemin === chemin);
  if (!section) {
    aller('/admin');
    return null;
  }
  const deconnecter = () => {
    adminSession.clear();
    setSession(null);
  };

  const navigation = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-5">
        <img src="/pokiboo.png" alt="" className="h-9 w-9 rounded-xl" />
        <div>
          <p className="font-extrabold leading-tight tracking-tight">Pokiboo</p>
          <p className="flex items-center gap-1 text-xs font-semibold text-brand-dark"><ShieldCheck size={12} />Super admin</p>
        </div>
      </div>
      <div className="flex-1 space-y-1 px-3">
        {SECTIONS.map(({ chemin: c, libelle, icone: Icone }) => (
          <a key={c} href={`#${c}`} onClick={() => setMenu(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
              c === chemin ? 'bg-brand-soft text-brand-dark' : 'text-muted hover:bg-canvas hover:text-ink'
            }`}>
            <Icone size={18} />{libelle}
          </a>
        ))}
      </div>
      <div className="border-t border-line p-4">
        <p className="truncate text-sm font-semibold">{session.nom || 'Super admin'}</p>
        <p className="truncate text-xs text-muted">{session.email}</p>
        <Bouton variante="secondaire" petit icone={LogOut} onClick={deconnecter} className="mt-3 w-full">Déconnexion</Bouton>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-white lg:block">{navigation}</aside>
      {menu && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setMenu(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl">
            <button type="button" aria-label="Fermer le menu" onClick={() => setMenu(false)} className="absolute right-3 top-5 rounded-lg p-1.5 text-muted hover:bg-canvas"><X size={18} /></button>
            {navigation}
          </aside>
        </div>
      )}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-white px-4 py-3 lg:hidden">
        <button type="button" aria-label="Ouvrir le menu" onClick={() => setMenu(true)} className="rounded-lg p-1.5 hover:bg-canvas"><Menu size={20} /></button>
        <span className="font-bold">{section.libelle}</span>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">{section.rendu()}</main>
    </div>
  );
}

function ConnexionAdmin({ onConnecte }) {
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');

  const connecter = async (e) => {
    e.preventDefault();
    if (!email.trim() || !motDePasse) return setErreur('Saisissez votre e-mail et votre mot de passe.');
    setChargement(true);
    setErreur('');
    try {
      await connexionAdmin(email.trim(), motDePasse);
      onConnecte();
    } catch (err) {
      setErreur(err.status === 401 ? 'E-mail ou mot de passe incorrect.' : err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <CadrePublic>
      <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-dark"><ShieldCheck size={16} />Espace réservé</p>
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Administration Pokiboo</h1>
      <p className="mt-1 text-sm text-muted">Connectez-vous avec le compte super-admin de la plateforme C4US.</p>
      <form onSubmit={connecter} className="mt-8 space-y-4" noValidate>
        <Erreur message={erreur} />
        <Champ label="E-mail">
          <Saisie type="email" autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Champ>
        <Champ label="Mot de passe">
          <Saisie type="password" autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
        </Champ>
        <Bouton type="submit" chargement={chargement} className="w-full py-3">Se connecter</Bouton>
      </form>
      <a href="#/connexion" className="mt-6 inline-block text-sm font-medium text-muted hover:text-ink">← Retour à la connexion commerçant</a>
    </CadrePublic>
  );
}
