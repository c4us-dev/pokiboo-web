import { useState } from 'react';
import { Banknote, HandCoins, KeyRound, LogOut, Phone, Receipt, Wallet } from 'lucide-react';
import { monMois } from '../lib/services';
import { fcfa, isoMois, moisLong } from '../lib/format';
import { session } from '../lib/session';
import { EnTete, deconnecter } from '../ui/Coque';
import { Bouton, Carte, Chargement, Erreur, Saisie, useDonnees } from '../ui/kit';

/** Profil de l'utilisateur connecté : qui il est, et ce qui lui revient ce mois-ci (salaire de base + ristourne). */
export default function MonProfil() {
  const s = session.get();
  const [mois, setMois] = useState(isoMois());
  const { donnees: m, chargement, erreur, recharger } = useDonnees(() => monMois(s.id, mois), [s.id, mois]);
  const initiales = (s.nom || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('');

  return (
    <>
      <EnTete titre="Mon profil" sousTitre="Vos informations et ce qui vous revient ce mois-ci." />
      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Carte className="self-start overflow-hidden">
          <div className="relative overflow-hidden bg-brand px-6 py-7 text-white">
            <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/10" />
            <div className="absolute -right-24 top-4 h-48 w-48 rounded-full bg-white/10" />
            <div className="relative flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-white/90 bg-white text-xl font-extrabold text-brand-dark">{initiales}</div>
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">{s.nom}</p>
                <p className="truncate text-sm text-white/85">{s.profil}</p>
              </div>
            </div>
          </div>
          <ul className="divide-y divide-line text-sm">
            {s.telephone && <li className="flex items-center gap-3 px-5 py-3"><Phone size={18} className="text-muted" /> {s.telephone}</li>}
            <li>
              <a href="#/reglages" className="flex items-center gap-3 px-5 py-3 hover:bg-canvas"><KeyRound size={18} className="text-muted" /> Changer mon code PIN</a>
            </li>
            <li>
              <button type="button" onClick={deconnecter} className="flex w-full items-center gap-3 px-5 py-3 text-left text-red-700 hover:bg-red-50"><LogOut size={18} /> Se déconnecter</button>
            </li>
          </ul>
        </Carte>

        <Carte className="self-start">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
            <div>
              <h2 className="font-bold">Mon mois</h2>
              <p className="text-xs text-muted">{moisLong(mois)} · toutes vos boutiques</p>
            </div>
            <Saisie type="month" value={mois} max={isoMois()} onChange={(e) => e.target.value && setMois(e.target.value)} className="w-auto" />
          </div>
          <Erreur message={erreur} onReessayer={recharger} />
          {chargement && !m ? <Chargement /> : m && (
            <>
              <ul className="divide-y divide-line">
                <Ligne icone={Receipt} libelle="Mes ventes" valeur={`${m.nombreVentes} · ${fcfa(m.montantVentes)}`} />
                <Ligne icone={Banknote} libelle="Salaire de base" valeur={m.salaireBase === null || m.salaireBase === undefined ? 'Non renseigné' : fcfa(m.salaireBase)} />
                <Ligne icone={HandCoins} libelle="Ma ristourne" valeur={fcfa(m.ristourne)} pastille="bg-emerald-50 text-emerald-700" />
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-line bg-canvas/60 p-4">
                <span className="flex items-center gap-3 font-semibold"><Wallet size={20} className="text-brand" /> À recevoir pour le mois</span>
                <span className="num text-xl font-extrabold">{fcfa(m.totalAVerser)}</span>
              </div>
              <p className="px-4 pb-4 pt-2 text-xs text-muted">La ristourne est un pourcentage de vos ventes non annulées, fixé par l'administrateur de chaque boutique.</p>
            </>
          )}
        </Carte>
      </div>
      <div className="mt-6 lg:hidden"><Bouton variante="secondaire" icone={LogOut} onClick={deconnecter}>Se déconnecter</Bouton></div>
    </>
  );
}

function Ligne({ icone: Icone, libelle, valeur, pastille }) {
  return (
    <li className="flex items-center gap-4 px-4 py-3.5">
      <Icone size={20} className="text-muted" />
      <span className="flex-1">{libelle}</span>
      <span className={`num font-semibold ${pastille ? `rounded-full px-3 py-0.5 ${pastille}` : ''}`}>{valeur}</span>
    </li>
  );
}
