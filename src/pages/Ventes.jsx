import { useMemo, useState } from 'react';
import { Receipt } from 'lucide-react';
import { ventes as apiVentes } from '../lib/services';
import { vente, STATUTS } from '../lib/modeles';
import { useModesPaiement } from '../lib/modesPaiement';
import { fcfa, dateHeure, isoJour } from '../lib/format';
import { peut, session } from '../lib/session';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import Recu from '../ui/Recu';
import { Bouton, Carte, Chargement, Champ, Erreur, Fenetre, Liste, Pastille, Recherche, Saisie, Vide, useConfirmation, useDonnees } from '../ui/kit';

const PERIODES = { jour: "Aujourd'hui", '7j': '7 jours', '30j': '30 jours', tout: 'Tout' };

export default function Ventes({ biz }) {
  const moi = session.get()?.id;
  const toutVoir = peut('VENTES_HISTORIQUE');
  const notifier = useToast();
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(
    async () => (await apiVentes.duBusiness(biz.id)).map(vente)
      // Sans l'historique, le vendeur ne voit que ses propres commandes (comme sur le téléphone)
      .filter((v) => toutVoir || v.vendeurId === moi)
      .sort((a, b) => String(b.date).localeCompare(String(a.date))),
    [biz.id],
  );
  const [statut, setStatut] = useState('');
  const [periode, setPeriode] = useState('jour');
  const [q, setQ] = useState('');
  const [recu, setRecu] = useState(null);
  const [reglement, setReglement] = useState(null);
  const toutAnnuler = peut('VENTE_ANNULER');
  // Le vendeur annule sa propre commande tant qu'elle n'est pas validée (non réglée, rien encaissé)
  const annulable = (v) => v.statut !== 'CANCELLED'
    && (toutAnnuler || (v.vendeurId === moi && v.statut === 'PENDING' && v.paye === 0));
  const reglable = peut('CAISSE');

  const dansPeriode = (v) => {
    if (periode === 'tout') return true;
    const d = new Date(v.date);
    if (Number.isNaN(d.getTime())) return true;
    if (periode === 'jour') return isoJour(d) === isoJour();
    const jours = periode === '7j' ? 7 : 30;
    return Date.now() - d.getTime() <= jours * 86400000;
  };

  const liste = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (donnees || []).filter((v) => dansPeriode(v) && (!statut || v.statut === statut)
      && (!t || [v.id, v.client, v.telephone, v.vendeur].some((x) => String(x).toLowerCase().includes(t))));
  }, [donnees, statut, periode, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const totaux = useMemo(() => {
    const actives = (donnees || []).filter((v) => dansPeriode(v) && v.statut !== 'CANCELLED');
    return {
      encaisse: actives.reduce((s, v) => s + v.paye, 0),
      credit: (donnees || []).filter((v) => v.statut === 'PENDING').reduce((s, v) => s + v.credit, 0),
      nombre: actives.length,
    };
  }, [donnees, periode]); // eslint-disable-line react-hooks/exhaustive-deps

  const remplacer = (brut) => setDonnees((l) => l.map((v) => (v.id === brut.id ? vente(brut) : v)));

  const annuler = async (v) => {
    const ok = await confirmer({
      titre: 'Annuler cette vente ?',
      texte: `${v.client ? `La commande de ${v.client}` : 'Cette vente'} (${fcfa(v.total)}) sera annulée. Les articles retournent en stock.`,
      action: 'Annuler la vente',
      danger: true,
    });
    if (!ok) return;
    try {
      remplacer(await apiVentes.annuler(v.id, moi));
      notifier('Vente annulée.');
    } catch (e) {
      notifier(e.message, 'erreur');
    }
  };

  return (
    <>
      <EnTete titre="Ventes" sousTitre="Historique, crédits clients et reçus.">
        <Bouton variante="secondaire" petit onClick={recharger}>Actualiser</Bouton>
      </EnTete>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Indicateur libelle={`Encaissé · ${PERIODES[periode].toLowerCase()}`} valeur={fcfa(totaux.encaisse)} />
        <Indicateur libelle="Ventes" valeur={totaux.nombre} />
        <Indicateur libelle="Crédits à recouvrer" valeur={fcfa(totaux.credit)} ton={totaux.credit > 0 ? 'attention' : ''} />
      </div>

      <Carte>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <Recherche valeur={q} onChange={setQ} placeholder="Client, téléphone, n° de vente…" className="min-w-56 flex-1" />
          <Liste value={periode} onChange={(e) => setPeriode(e.target.value)} className="w-auto">
            {Object.entries(PERIODES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Liste>
          <div className="flex gap-1.5">
            {[['', 'Toutes'], ['COMPLETED', 'Payées'], ['PENDING', 'Non réglées'], ['CANCELLED', 'Annulées']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setStatut(k)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ${statut === k ? 'bg-ink text-white' : 'text-muted hover:bg-canvas'}`}>{l}</button>
            ))}
          </div>
        </div>
        <div className="p-4 pt-0"><Erreur message={erreur} onReessayer={recharger} /></div>

        {chargement && !donnees ? <Chargement /> : liste.length === 0 ? (
          <Vide icone={Receipt} titre="Aucune vente" texte="Aucune vente ne correspond à ces filtres." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Client</th>
                  <th className="px-4 py-3 font-semibold">Articles</th>
                  <th className="px-4 py-3 font-semibold">Paiement</th>
                  <th className="px-4 py-3 text-right font-semibold">Montant</th>
                  <th className="px-4 py-3 font-semibold">Statut</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {liste.map((v) => (
                  <tr key={v.id} className="hover:bg-canvas/60">
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-medium">{dateHeure(v.date)}</p>
                      <p className="text-xs text-muted">{v.vendeur || '—'}</p>
                      {v.ristourne > 0 && v.statut !== 'CANCELLED' && <p className="text-xs text-emerald-700">Ristourne {fcfa(v.ristourne)}</p>}
                      {v.encaissePar && <p className="text-xs text-muted">Encaissée par {v.encaissePar}{v.parQr ? ' (QR)' : ''}</p>}
                      {v.annuleePar && <p className="text-xs text-red-700">Annulée par {v.annuleePar}</p>}
                      {v.signalee && <p className="text-xs font-semibold text-red-700">Code QR refusé : à vérifier</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{v.client || <span className="text-muted">Client de passage</span>}</p>
                      {v.telephone && <p className="text-xs text-muted">{v.telephone}</p>}
                    </td>
                    <td className="max-w-56 px-4 py-3 text-muted">
                      <p className="truncate">{v.lignes.map((l) => `${l.quantite}× ${l.nom}`).join(', ') || '—'}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{v.statut === 'PENDING' && v.paye === 0 ? '—' : v.mode}</td>
                    <td className="num whitespace-nowrap px-4 py-3 text-right">
                      <p className="font-bold">{fcfa(v.total)}</p>
                      {v.credit > 0 && <p className="text-xs font-medium text-amber-700">Reste {fcfa(v.credit)}</p>}
                    </td>
                    <td className="px-4 py-3"><Pastille ton={STATUTS[v.statut]?.ton}>{STATUTS[v.statut]?.libelle || v.statut}</Pastille></td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        {reglable && v.statut === 'PENDING' && <Bouton petit onClick={() => setReglement(v)}>Régler</Bouton>}
                        <Bouton petit variante="secondaire" onClick={() => setRecu(v)}>Reçu</Bouton>
                        {annulable(v) && <Bouton petit variante="fantome" className="text-red-700" onClick={() => annuler(v)}>Annuler</Bouton>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Carte>

      <Reglement biz={biz} vente={reglement} onFermer={() => setReglement(null)} onRegle={(brut) => { remplacer(brut); setReglement(null); notifier('Règlement enregistré.'); }} />
      <Recu vente={recu} biz={biz} onFermer={() => setRecu(null)} />
      {fenetreConfirmation}
    </>
  );
}

export function Indicateur({ libelle, valeur, ton, detail }) {
  return (
    <Carte className="p-4">
      <p className="text-sm text-muted">{libelle}</p>
      <p className={`num mt-1 text-2xl font-extrabold ${ton === 'attention' ? 'text-amber-700' : ton === 'ok' ? 'text-emerald-700' : ton === 'danger' ? 'text-red-700' : 'text-ink'}`}>{valeur}</p>
      {detail && <p className="mt-1 text-xs text-muted">{detail}</p>}
    </Carte>
  );
}

function Reglement({ biz, vente: v, onFermer, onRegle }) {
  const { acceptes } = useModesPaiement(biz.id);
  const [montant, setMontant] = useState('');
  const [choix, setMode] = useState('');
  const mode = acceptes.some((m) => m.nom === choix) ? choix : acceptes[0]?.nom || '';
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  if (!v) return null;
  const valeur = montant === '' ? v.credit : Number(montant.replace(/\s/g, '')) || 0;

  const valider = async (e) => {
    e.preventDefault();
    if (valeur <= 0) return setErreur('Indiquez un montant.');
    if (valeur > v.credit) return setErreur(`Le montant dépasse le reste dû (${fcfa(v.credit)}).`);
    setChargement(true);
    setErreur('');
    try {
      onRegle(await apiVentes.regler(v.id, valeur, mode, session.get()?.id));
      setMontant('');
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte onFermer={onFermer} titre="Régler la commande" sousTitre={`${v.client || v.telephone || 'Client'} · reste dû ${fcfa(v.credit)}`}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Retour</Bouton>
        <Bouton type="submit" form="form-reglement" chargement={chargement}>Enregistrer</Bouton>
      </>}>
      <form id="form-reglement" onSubmit={valider} className="space-y-4">
        <Erreur message={erreur} />
        <DetailArticles vente={v} />
        <Champ label="Montant payé" aide="Laissez vide pour solder la totalité.">
          <Saisie inputMode="numeric" value={montant} placeholder={String(v.credit)} onChange={(e) => setMontant(e.target.value.replace(/[^\d\s]/g, ''))} />
        </Champ>
        <Champ label="Mode de paiement">
          <Liste value={mode} onChange={(e) => setMode(e.target.value)}>
            {acceptes.map((m) => <option key={m.id} value={m.nom}>{m.nom}</option>)}
          </Liste>
        </Champ>
      </form>
    </Fenetre>
  );
}

/** Contenu de la commande, à vérifier avant de la valider. */
function DetailArticles({ vente: v }) {
  return (
    <div className="rounded-xl border border-line">
      <p className="border-b border-line px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
        Contenu · vendu par {v.vendeur || '—'}
      </p>
      <ul className="divide-y divide-line text-sm">
        {v.lignes.map((l, i) => (
          <li key={i} className="flex items-center gap-3 px-3 py-2">
            <span className="num w-10 shrink-0 font-bold">{l.quantite}×</span>
            <span className="min-w-0 flex-1 truncate">{l.nom}</span>
            <span className="num shrink-0 text-muted">{fcfa(l.prix)}</span>
            <span className="num w-24 shrink-0 text-right font-semibold">{fcfa(l.quantite * l.prix)}</span>
          </li>
        ))}
        {v.lignes.length === 0 && <li className="px-3 py-2 text-muted">Aucun article</li>}
      </ul>
      <div className="space-y-0.5 border-t border-line px-3 py-2 text-sm">
        <p className="flex justify-between font-bold"><span>Total</span><span className="num">{fcfa(v.total)}</span></p>
        {v.paye > 0 && <p className="flex justify-between text-muted"><span>Déjà payé</span><span className="num">{fcfa(v.paye)}</span></p>}
        <p className="flex justify-between text-amber-700"><span>Reste à payer</span><span className="num">{fcfa(v.credit)}</span></p>
      </div>
    </div>
  );
}
