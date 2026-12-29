import { useMemo, useState } from 'react';
import { Gift, HandCoins } from 'lucide-react';
import { fidelite } from '../lib/services';
import { fcfa, isoJour, isoMois, lireNombre, moisLong } from '../lib/format';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import { Bouton, Carte, Chargement, Champ, Erreur, Saisie, Vide, useDonnees } from '../ui/kit';

const EXEMPLE = 10000;

/**
 * Programme de fidélité du business : ristourne de chaque vendeur sur ses ventes, ajoutée à son salaire
 * de base en fin de mois. Les points des clients sont calculés par le serveur mais pas encore affichés.
 */
export default function Fidelite({ biz }) {
  const { donnees: reglages, chargement, erreur, recharger } = useDonnees(() => fidelite.lire(biz.id), [biz.id]);

  return (
    <>
      <EnTete titre="Programme de fidélité" sousTitre={`${biz.nom} · ristourne des vendeurs et salaires du mois`} />
      <Erreur message={erreur} onReessayer={recharger} />
      {chargement && !reglages ? <Chargement /> : reglages && (
        reglages.inclusDansLAbonnement === false ? (
          <Carte className="p-6">
            <Vide icone={Gift} titre="Non inclus dans votre abonnement"
              texte="Le programme de fidélité fait partie des abonnements supérieurs. Changez d'abonnement dans Réglages pour l'activer."
              action={<Bouton variante="secondaire" onClick={() => { window.location.hash = '#/reglages'; }}>Voir les abonnements</Bouton>} />
          </Carte>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Reglages biz={biz} initial={reglages} onEnregistre={recharger} />
            <Ristournes biz={biz} />
          </div>
        )
      )}
    </>
  );
}

function Interrupteur({ actif, onChange, libelle }) {
  return (
    <button type="button" role="switch" aria-checked={actif} aria-label={libelle} onClick={() => onChange(!actif)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${actif ? 'bg-brand' : 'bg-line'}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${actif ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

const texte = (v) => (v === null || v === undefined ? '' : String(v));

function Reglages({ biz, initial, onEnregistre }) {
  const notifier = useToast();
  const [r, setR] = useState(() => ({
    ...initial,
    pourcentagePoints: texte(initial.pourcentagePoints),
    pointsParTranche: texte(initial.pointsParTranche),
    montantTranche: texte(initial.montantTranche),
    montantMinimum: texte(initial.montantMinimum),
    tauxRistourne: texte(initial.tauxRistourne),
  }));
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const maj = (champ) => (e) => setR((x) => ({ ...x, [champ]: e?.target ? e.target.value : e }));

  const nombres = {
    pourcentagePoints: lireNombre(r.pourcentagePoints),
    pointsParTranche: lireNombre(r.pointsParTranche),
    montantTranche: lireNombre(r.montantTranche),
    montantMinimum: lireNombre(r.montantMinimum) || 0,
    tauxRistourne: lireNombre(r.tauxRistourne) || 0,
  };
  const exempleRistourne = (EXEMPLE * nombres.tauxRistourne) / 100;

  const enregistrer = async (e) => {
    e.preventDefault();
    setErreur('');
    setChargement(true);
    try {
      await fidelite.enregistrer(biz.id, {
        pointsActifs: r.pointsActifs, modePoints: r.modePoints, ...nombres, ristourneActive: r.ristourneActive,
      });
      notifier('Programme de fidélité enregistré.');
      onEnregistre();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <form onSubmit={enregistrer} className="space-y-6">
      <Carte className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><HandCoins size={20} /></div>
          <div className="flex-1">
            <h2 className="font-bold">Ristourne des vendeurs</h2>
            <p className="text-sm text-muted">Le vendeur qui enregistre une vente reçoit ce pourcentage de son montant, ajouté à son salaire de base en fin de mois.</p>
          </div>
          <Interrupteur actif={r.ristourneActive} onChange={maj('ristourneActive')} libelle="Verser une ristourne aux vendeurs" />
        </div>
        {r.ristourneActive && (
          <div className="mt-5 space-y-4">
            <Champ label="Pourcentage de chaque vente (%)"><Saisie inputMode="decimal" value={r.tauxRistourne} onChange={maj('tauxRistourne')} required /></Champ>
            <p className="rounded-xl bg-canvas px-3 py-2 text-sm">Exemple : pour une vente de <b>{fcfa(EXEMPLE)}</b>, le vendeur reçoit <b>{fcfa(exempleRistourne)}</b> une fois la vente payée (à crédit : au fur et à mesure des règlements).
              <span className="block text-xs text-muted">Le taux s'applique aux nouvelles ventes ; les ventes passées gardent celui du jour de la vente.</span></p>
          </div>
        )}
      </Carte>

      {erreur && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}
      <Bouton type="submit" chargement={chargement} className="w-full sm:w-auto">Enregistrer le programme</Bouton>
    </form>
  );
}

function Ristournes({ biz }) {
  const [mois, setMois] = useState(isoMois());
  const borne = useMemo(() => {
    const [a, m] = mois.split('-').map(Number);
    const fin = new Date(a, m, 0);
    const aujourdhui = new Date();
    return { du: `${mois}-01`, au: isoJour(fin > aujourdhui ? aujourdhui : fin) };
  }, [mois]);
  const { donnees, chargement, erreur, recharger } = useDonnees(() => fidelite.ristournes(biz.id, borne.du, borne.au), [biz.id, borne.du, borne.au]);
  const total = (donnees || []).reduce((s, v) => s + (Number(v.totalAVerser) || 0), 0);

  return (
    <Carte className="self-start">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <div>
          <h2 className="font-bold">À verser en fin de mois</h2>
          <p className="text-xs text-muted">{moisLong(mois)} · salaire de base + ristourne sur l'encaissé du mois</p>
        </div>
        <Saisie type="month" value={mois} max={isoMois()} onChange={(e) => e.target.value && setMois(e.target.value)} className="w-auto" />
      </div>
      <Erreur message={erreur} onReessayer={recharger} />
      {chargement && !donnees ? <Chargement /> : !donnees?.length ? (
        <Vide icone={HandCoins} titre="Personne à payer ce mois-ci" texte="Ajoutez le salaire de base de vos employés depuis la page Équipe." />
      ) : (
        <>
          <ul className="divide-y divide-line">
            {donnees.map((v) => (
              <li key={v.userId || v.userName} className="flex items-center gap-4 px-4 py-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft font-bold text-brand-dark">{(v.userName || '?').charAt(0).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{v.userName}</p>
                  <p className="text-xs text-muted">{v.nombreVentes} vente{v.nombreVentes > 1 ? 's' : ''} · {fcfa(v.montantVentes)}</p>
                  <p className="text-xs text-muted">
                    Salaire {v.salaireBase === null || v.salaireBase === undefined ? 'non renseigné' : fcfa(v.salaireBase)}
                    {' + '}ristourne <span className="text-emerald-700">{fcfa(v.ristourne)}</span>
                  </p>
                </div>
                <p className="num font-bold">{fcfa(v.totalAVerser)}</p>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between border-t border-line p-4">
            <p className="text-sm text-muted">Total du mois</p>
            <p className="num text-lg font-extrabold">{fcfa(total)}</p>
          </div>
        </>
      )}
    </Carte>
  );
}
