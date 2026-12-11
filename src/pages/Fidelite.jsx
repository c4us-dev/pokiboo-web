import { useEffect, useMemo, useState } from 'react';
import { Award, Gift, HandCoins, Users } from 'lucide-react';
import { fidelite } from '../lib/services';
import { fcfa, isoJour, isoMois, lireNombre, moisLong, nombre } from '../lib/format';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import { Bouton, Carte, Chargement, Champ, Erreur, Recherche, Saisie, Vide, useDonnees } from '../ui/kit';

const EXEMPLE = 10000;

/** Points gagnés pour un montant payé, comme le calcule le serveur. */
export function pointsPour(r, montant) {
  if (!r?.pointsActifs || montant <= 0 || montant < (Number(r.montantMinimum) || 0)) return 0;
  if (r.modePoints === 'MONTANT') {
    const tranche = Number(r.montantTranche) || 0;
    return tranche > 0 ? Math.floor(montant / tranche) * (Number(r.pointsParTranche) || 0) : 0;
  }
  return Math.floor((montant * (Number(r.pourcentagePoints) || 0)) / 100);
}

/**
 * Programme de fidélité du business : points donnés aux clients (chaque business a son propre fichier
 * clients) et ristourne de chaque vendeur sur ses ventes.
 */
export default function Fidelite({ biz }) {
  const { donnees: reglages, chargement, erreur, recharger } = useDonnees(() => fidelite.lire(biz.id), [biz.id]);

  return (
    <>
      <EnTete titre="Programme de fidélité" sousTitre={`${biz.nom} · points des clients et ristourne des vendeurs`} />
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
            <div className="space-y-6">
              <Ristournes biz={biz} />
              <Clients biz={biz} />
            </div>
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
  const apercu = { ...r, ...nombres };
  const exemplePoints = pointsPour(apercu, EXEMPLE);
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
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-dark"><Award size={20} /></div>
          <div className="flex-1">
            <h2 className="font-bold">Points des clients</h2>
            <p className="text-sm text-muted">Chaque client gagne des points sur ce qu'il paie dans ce business. Ses points ici ne comptent pas dans vos autres business.</p>
          </div>
          <Interrupteur actif={r.pointsActifs} onChange={maj('pointsActifs')} libelle="Donner des points aux clients" />
        </div>
        {r.pointsActifs && (
          <div className="mt-5 space-y-4">
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-semibold">Comment calculer les points ?</legend>
              {[['POURCENTAGE', 'Pourcentage de la commande', 'Ex. 2 % : 10 000 F payés = 200 points'],
                ['MONTANT', 'Points par tranche de montant', 'Ex. 1 point par tranche de 1 000 F']].map(([v, titre, aide]) => (
                <label key={v} className={`cursor-pointer rounded-xl border p-3 ${r.modePoints === v ? 'border-brand bg-brand-soft/40' : 'border-line'}`}>
                  <span className="flex items-center gap-2 font-semibold">
                    <input type="radio" name="modePoints" value={v} checked={r.modePoints === v} onChange={() => maj('modePoints')(v)} className="accent-brand" />
                    {titre}
                  </span>
                  <span className="mt-1 block text-xs text-muted">{aide}</span>
                </label>
              ))}
            </fieldset>
            {r.modePoints === 'MONTANT' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Champ label="Points donnés"><Saisie inputMode="decimal" value={r.pointsParTranche} onChange={maj('pointsParTranche')} required /></Champ>
                <Champ label="Par tranche de (F)"><Saisie inputMode="numeric" value={r.montantTranche} onChange={maj('montantTranche')} required /></Champ>
              </div>
            ) : (
              <Champ label="Pourcentage du montant payé (%)"><Saisie inputMode="decimal" value={r.pourcentagePoints} onChange={maj('pourcentagePoints')} required /></Champ>
            )}
            <Champ label="Montant minimum d'achat (F)" aide="En dessous, la vente ne donne pas de points. 0 : toutes les ventes.">
              <Saisie inputMode="numeric" value={r.montantMinimum} onChange={maj('montantMinimum')} />
            </Champ>
            <p className="rounded-xl bg-canvas px-3 py-2 text-sm">Exemple : un client qui paie <b>{fcfa(EXEMPLE)}</b> gagne <b>{nombre(exemplePoints)} point{exemplePoints > 1 ? 's' : ''}</b>.
              <span className="block text-xs text-muted">Vente à crédit : les points sont donnés au fur et à mesure des paiements. Vente annulée : ses points sont retirés.</span></p>
          </div>
        )}
      </Carte>

      <Carte className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><HandCoins size={20} /></div>
          <div className="flex-1">
            <h2 className="font-bold">Ristourne des vendeurs</h2>
            <p className="text-sm text-muted">Le vendeur qui enregistre une vente reçoit ce pourcentage de son montant.</p>
          </div>
          <Interrupteur actif={r.ristourneActive} onChange={maj('ristourneActive')} libelle="Verser une ristourne aux vendeurs" />
        </div>
        {r.ristourneActive && (
          <div className="mt-5 space-y-4">
            <Champ label="Pourcentage de chaque vente (%)"><Saisie inputMode="decimal" value={r.tauxRistourne} onChange={maj('tauxRistourne')} required /></Champ>
            <p className="rounded-xl bg-canvas px-3 py-2 text-sm">Exemple : pour une vente de <b>{fcfa(EXEMPLE)}</b>, le vendeur reçoit <b>{fcfa(exempleRistourne)}</b>.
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
  const total = (donnees || []).reduce((s, v) => s + (Number(v.ristourne) || 0), 0);

  return (
    <Carte>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <div>
          <h2 className="font-bold">Ristournes à verser</h2>
          <p className="text-xs text-muted">{moisLong(mois)} · ventes non annulées</p>
        </div>
        <Saisie type="month" value={mois} max={isoMois()} onChange={(e) => e.target.value && setMois(e.target.value)} className="w-auto" />
      </div>
      <Erreur message={erreur} onReessayer={recharger} />
      {chargement && !donnees ? <Chargement /> : !donnees?.length ? (
        <Vide icone={HandCoins} titre="Aucune vente ce mois-ci" />
      ) : (
        <>
          <ul className="divide-y divide-line">
            {donnees.map((v) => (
              <li key={v.userId || v.userName} className="flex items-center gap-4 px-4 py-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft font-bold text-brand-dark">{(v.userName || '?').charAt(0).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{v.userName}</p>
                  <p className="text-xs text-muted">{v.nombreVentes} vente{v.nombreVentes > 1 ? 's' : ''} · {fcfa(v.montantVentes)}</p>
                </div>
                <p className="num font-bold">{fcfa(v.ristourne)}</p>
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

function Clients({ biz }) {
  const { donnees, chargement, erreur, recharger } = useDonnees(() => fidelite.clients(biz.id), [biz.id]);
  const [q, setQ] = useState('');
  const [limite, setLimite] = useState(30);
  useEffect(() => setLimite(30), [q]);
  const liste = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (donnees || []).filter((c) => !t || `${c.customerName} ${c.numCust}`.toLowerCase().includes(t));
  }, [donnees, q]);

  return (
    <Carte>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <div>
          <h2 className="font-bold">Clients et points</h2>
          <p className="text-xs text-muted">{donnees ? `${donnees.length} client${donnees.length > 1 ? 's' : ''} dans ce business` : ' '}</p>
        </div>
        <Recherche valeur={q} onChange={setQ} placeholder="Nom ou téléphone" className="w-full sm:w-56" />
      </div>
      <Erreur message={erreur} onReessayer={recharger} />
      {chargement && !donnees ? <Chargement /> : liste.length === 0 ? (
        <Vide icone={Users} titre={q ? 'Aucun client trouvé' : 'Pas encore de client'}
          texte={q ? undefined : 'Un client est ajouté dès qu\'une vente porte son numéro de téléphone.'} />
      ) : (
        <>
          <ul className="divide-y divide-line">
            {liste.slice(0, limite).map((c) => (
              <li key={c.id} className="flex items-center gap-4 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.customerName || c.numCust}</p>
                  <p className="text-xs text-muted">{c.numCust} · {c.nombreAchats} achat{c.nombreAchats > 1 ? 's' : ''}</p>
                </div>
                <p className="num font-bold text-brand-dark">{nombre(c.points)} pt{c.points > 1 ? 's' : ''}</p>
              </li>
            ))}
          </ul>
          {liste.length > limite && (
            <div className="border-t border-line p-3 text-center">
              <Bouton petit variante="fantome" onClick={() => setLimite((n) => n + 30)}>Voir plus ({liste.length - limite})</Bouton>
            </div>
          )}
        </>
      )}
    </Carte>
  );
}
