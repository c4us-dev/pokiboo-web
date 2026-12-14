import { useEffect, useMemo, useRef, useState } from 'react';
import { Banknote, CloudCheck, CloudOff, Receipt, RefreshCw } from 'lucide-react';
import { ventes as apiVentes } from '../lib/services';
import { vente, STATUTS } from '../lib/modeles';
import { useModesPaiement } from '../lib/modesPaiement';
import { fcfa, dateHeure, isoJour } from '../lib/format';
import { peut, session } from '../lib/session';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import { useHorsLigne } from '../lib/connexion';
import Recu from '../ui/Recu';
import { Bouton, Carte, ChargementListe, Champ, Erreur, Fenetre, Liste, Pastille, Recherche, Saisie, Vide, useConfirmation, useDonnees } from '../ui/kit';

const PERIODES = { jour: "Aujourd'hui", '7j': '7 jours', '30j': '30 jours', tout: 'Tout' };

/** Mise à jour automatique de la liste tant que l'onglet est visible. */
const INTERVALLE = 20000;
const TONS = { COMPLETED: 'border-l-emerald-500', PENDING: 'border-l-amber-500', CANCELLED: 'border-l-red-400' };

/** Plus grande date de mise à jour reçue, moins 2 minutes (marge entre horloges). */
function reference(brutes, precedente) {
  let max = null;
  for (const b of brutes) {
    const d = new Date(b.lastUpdated || 0);
    if (!Number.isNaN(d.getTime()) && (!max || d > max)) max = d;
  }
  if (!max) return precedente;
  const ref = new Date(max.getTime() - 120000).toISOString().slice(0, 19);
  return precedente && precedente > ref ? precedente : ref;
}

export default function Ventes({ biz }) {
  const moi = session.get()?.id;
  const toutVoir = peut('VENTES_HISTORIQUE');
  const notifier = useToast();
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const depuis = useRef(null);
  const [majLe, setMajLe] = useState(null);
  // Sans l'historique, le vendeur ne voit que ses propres commandes (comme sur le téléphone)
  const visibles = (brutes) => brutes.map(vente).filter((v) => toutVoir || v.vendeurId === moi);
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(async () => {
    const brutes = await apiVentes.duBusiness(biz.id);
    depuis.current = reference(brutes, null);
    setMajLe(new Date());
    return trier(visibles(brutes));
  }, [biz.id]);
  const [statut, setStatut] = useState('');
  const [periode, setPeriode] = useState('jour');
  const [q, setQ] = useState('');
  const [recu, setRecu] = useState(null);
  const [detail, setDetail] = useState(null);
  const [reglement, setReglement] = useState(null);
  const [miseAJour, setMiseAJour] = useState(false);
  const horsLigne = useHorsLigne();
  const toutAnnuler = peut('VENTE_ANNULER');
  // Le vendeur annule sa propre commande tant qu'elle n'est pas validée (non réglée, rien encaissé)
  const annulable = (v) => v.statut !== 'CANCELLED'
    && (toutAnnuler || (v.vendeurId === moi && v.statut === 'PENDING' && v.paye === 0));
  const reglable = peut('CAISSE');

  /** Récupère seulement les ventes modifiées et les fusionne dans la liste. */
  const actualiser = async ({ silencieux } = {}) => {
    if (!donnees || miseAJour) return;
    setMiseAJour(true);
    try {
      const brutes = await apiVentes.modifieesDepuis(biz.id, depuis.current);
      depuis.current = reference(brutes, depuis.current);
      if (brutes.length) {
        const recues = visibles(brutes);
        const connus = new Set(donnees.map((v) => v.id));
        const nouvelles = recues.filter((v) => !connus.has(v.id) && v.statut === 'PENDING' && v.vendeurId !== moi).length;
        setDonnees((liste) => {
          const parId = new Map((liste || []).map((v) => [v.id, v]));
          for (const v of recues) parId.set(v.id, v);
          return trier([...parId.values()]);
        });
        if (nouvelles > 0 && reglable) {
          notifier(nouvelles === 1 ? 'Nouvelle commande à encaisser.' : `${nouvelles} nouvelles commandes à encaisser.`);
        }
      }
      setMajLe(new Date());
    } catch (e) {
      if (!silencieux) notifier(e.message, 'erreur');
    } finally {
      setMiseAJour(false);
    }
  };
  const actualiserRef = useRef(actualiser);
  useEffect(() => { actualiserRef.current = actualiser; });
  useEffect(() => {
    const tic = () => document.visibilityState === 'visible' && actualiserRef.current({ silencieux: true });
    const minuteur = setInterval(tic, INTERVALLE);
    document.addEventListener('visibilitychange', tic);
    return () => {
      clearInterval(minuteur);
      document.removeEventListener('visibilitychange', tic);
    };
  }, []);

  const dansPeriode = (v) => {
    if (periode === 'tout') return true;
    const d = new Date(v.date);
    if (Number.isNaN(d.getTime())) return true;
    if (periode === 'jour') return isoJour(d) === isoJour();
    const jours = periode === '7j' ? 7 : 30;
    return Date.now() - d.getTime() <= jours * 86400000;
  };
  const correspond = (v) => {
    const t = q.trim().toLowerCase();
    return !t || [v.id, v.client, v.telephone, v.vendeur].some((x) => String(x).toLowerCase().includes(t));
  };

  const avantStatut = useMemo(() => (donnees || []).filter((v) => dansPeriode(v) && correspond(v)),
    [donnees, periode, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const liste = useMemo(() => avantStatut.filter((v) => !statut || v.statut === statut), [avantStatut, statut]);
  const compte = (k) => avantStatut.filter((v) => !k || v.statut === k).length;

  /** Chiffres de la période (sans la recherche ni le filtre de statut). */
  const totaux = useMemo(() => {
    const periodeV = (donnees || []).filter(dansPeriode);
    const actives = periodeV.filter((v) => v.statut !== 'CANCELLED');
    const somme = (l, f) => l.reduce((s, v) => s + f(v), 0);
    const enAttente = periodeV.filter((v) => v.statut === 'PENDING');
    const annulees = periodeV.filter((v) => v.statut === 'CANCELLED');
    const vendu = somme(actives, (v) => v.total);
    // Par vendeur : nombre de ventes, montant, encaissé, reste et annulations
    const parId = new Map();
    for (const v of periodeV) {
      const cle = v.vendeurId || v.vendeur || '?';
      const l = parId.get(cle) || { nom: v.vendeur || 'Sans nom', ventes: 0, vendu: 0, encaisse: 0, reste: 0, attente: 0, annulees: 0 };
      if (v.statut === 'CANCELLED') l.annulees += 1;
      else {
        l.ventes += 1;
        l.vendu += v.total;
        l.encaisse += v.paye;
        if (v.statut === 'PENDING') { l.reste += v.credit; l.attente += 1; }
      }
      parId.set(cle, l);
    }
    return {
      nombre: actives.length,
      vendu,
      panierMoyen: actives.length ? vendu / actives.length : 0,
      encaisse: somme(actives, (v) => v.paye),
      payees: actives.filter((v) => v.statut === 'COMPLETED').length,
      attente: enAttente.length,
      reste: somme(enAttente, (v) => v.credit),
      resteToutesDates: somme((donnees || []).filter((v) => v.statut === 'PENDING'), (v) => v.credit),
      annulees: annulees.length,
      montantAnnule: somme(annulees, (v) => v.total),
      vendeurs: [...parId.values()].sort((x, y) => y.vendu - x.vendu),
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

  const actions = (v, grand) => (
    <>
      {reglable && v.statut === 'PENDING' && (
        <Bouton petit={!grand} className={grand ? 'flex-1' : ''} onClick={() => setReglement(v)}>
          <Banknote size={16} /> {grand ? `Encaisser ${fcfa(v.credit)}` : 'Encaisser'}
        </Bouton>
      )}
      <Bouton petit variante="secondaire" onClick={() => setDetail(v)}>Détail</Bouton>
      <Bouton petit variante="secondaire" onClick={() => setRecu(v)}>Reçu</Bouton>
      {annulable(v) && <Bouton petit variante="fantome" className="text-red-700" onClick={() => annuler(v)}>Annuler</Bouton>}
    </>
  );

  const infos = (v) => (
    <>
      {v.ristourne > 0 && v.statut !== 'CANCELLED' && <p className="text-xs text-emerald-700">Ristourne {fcfa(v.ristourne)}</p>}
      {v.encaissePar && <p className="text-xs text-muted">Encaissée par {v.encaissePar}{v.parQr ? ' (QR)' : ''}</p>}
      {v.annuleePar && <p className="text-xs text-red-700">Annulée par {v.annuleePar}</p>}
      {v.signalee && <p className="text-xs font-semibold text-red-700">Code QR refusé : à vérifier</p>}
    </>
  );

  return (
    <>
      <EnTete titre="Ventes" sousTitre="Historique, crédits clients et reçus.">
        <EtatMiseAJour majLe={majLe} enCours={miseAJour} horsLigne={horsLigne} />
        <Bouton variante="secondaire" petit onClick={() => actualiser()} disabled={miseAJour}>
          <RefreshCw size={15} className={miseAJour ? 'animate-spin' : ''} /> Actualiser
        </Bouton>
      </EnTete>

      <p className="mb-2 text-sm font-semibold text-muted">{PERIODES[periode]}{toutVoir ? '' : ' · mes ventes'}</p>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <Indicateur libelle="Ventes" valeur={fcfa(totaux.vendu)}
          detail={`${totaux.nombre} vente${totaux.nombre > 1 ? 's' : ''}${totaux.nombre ? ` · panier moyen ${fcfa(totaux.panierMoyen)}` : ''}`} />
        <Indicateur libelle="Encaissé" valeur={fcfa(totaux.encaisse)} ton="ok"
          detail={`${totaux.payees} payée${totaux.payees > 1 ? 's' : ''}`} />
        <Indicateur libelle="Commandes à encaisser" valeur={totaux.attente} ton={totaux.attente > 0 ? 'attention' : ''}
          detail={`${fcfa(totaux.reste)} à encaisser${totaux.resteToutesDates > totaux.reste ? ` · ${fcfa(totaux.resteToutesDates)} toutes dates` : ''}`} />
        <Indicateur libelle="Annulées" valeur={totaux.annulees} ton={totaux.annulees > 0 ? 'danger' : ''}
          detail={totaux.annulees ? fcfa(totaux.montantAnnule) : 'Aucune'} />
      </div>

      {toutVoir && totaux.vendeurs.length > 1 && <ParVendeur lignes={totaux.vendeurs} />}

      <Carte>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <Recherche valeur={q} onChange={setQ} placeholder="Client, téléphone, n° de vente…" className="min-w-56 flex-1" />
          <Liste value={periode} onChange={(e) => setPeriode(e.target.value)} className="w-auto">
            {Object.entries(PERIODES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Liste>
          <div className="flex flex-wrap gap-1.5">
            {[['', 'Toutes'], ['PENDING', 'Non réglées'], ['COMPLETED', 'Payées'], ['CANCELLED', 'Annulées']].map(([k, l]) => {
              const n = compte(k);
              const choisi = statut === k;
              const alerte = k === 'PENDING' && n > 0;
              return (
                <button key={k} type="button" onClick={() => setStatut(k)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${choisi ? 'bg-ink text-white' : 'text-muted hover:bg-canvas'}`}>
                  {l}
                  <span className={`num rounded-full px-1.5 text-xs font-bold ${
                    choisi ? 'bg-white/20 text-white' : alerte ? 'bg-amber-500 text-white' : 'bg-canvas text-muted'}`}>{n}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="p-4 pt-0"><Erreur message={erreur} onReessayer={recharger} /></div>

        {chargement && !donnees ? <ChargementListe /> : liste.length === 0 ? (
          <Vide icone={Receipt} titre="Aucune vente" texte="Aucune vente ne correspond à ces filtres." />
        ) : (
          <>
            {/* Téléphone et petite tablette : une carte par vente */}
            <ul className="divide-y divide-line md:hidden">
              {liste.map((v) => (
                <li key={v.id} className={`border-l-4 px-4 py-3 ${TONS[v.statut] || 'border-l-line'}`}>
                  <button type="button" onClick={() => setDetail(v)} className="block w-full text-left">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-bold">{v.client || <span className="text-muted">Client de passage</span>}</p>
                        <p className="text-xs text-muted">{heure(v.date)}{v.vendeur ? ` · par ${v.vendeur}` : ''}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="num text-base font-extrabold">{fcfa(v.total)}</p>
                        <Pastille ton={STATUTS[v.statut]?.ton}>{STATUTS[v.statut]?.libelle || v.statut}</Pastille>
                      </div>
                    </div>
                    <p className="mt-1.5 truncate text-sm text-ink/80">{resume(v)}</p>
                    {v.statut === 'PENDING' && v.paye > 0 && <p className="text-xs font-semibold text-amber-700">Déjà payé {fcfa(v.paye)} · reste {fcfa(v.credit)}</p>}
                    {infos(v)}
                  </button>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">{actions(v, true)}</div>
                </li>
              ))}
            </ul>

            {/* Ordinateur : tableau */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Client</th>
                    <th className="px-4 py-3 font-semibold">Articles</th>
                    <th className="hidden px-4 py-3 font-semibold 2xl:table-cell">Paiement</th>
                    <th className="px-4 py-3 text-right font-semibold">Montant</th>
                    <th className="px-4 py-3 font-semibold">Statut</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {liste.map((v) => (
                    <tr key={v.id} className="cursor-pointer hover:bg-canvas/60" onClick={() => setDetail(v)}>
                      <td className={`whitespace-nowrap border-l-4 px-4 py-3 ${TONS[v.statut] || 'border-l-line'}`}>
                        <p className="font-medium">{dateHeure(v.date)}</p>
                        <p className="text-xs text-muted">{v.vendeur || '—'}</p>
                        {infos(v)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="whitespace-nowrap font-medium">{v.client || <span className="text-muted">Client de passage</span>}</p>
                        {v.telephone && <p className="text-xs text-muted">{v.telephone}</p>}
                      </td>
                      <td className="max-w-48 px-4 py-3 text-muted">
                        <p className="truncate">{v.lignes.map((l) => `${l.quantite}× ${l.nom}`).join(', ') || '—'}</p>
                      </td>
                      <td className="hidden whitespace-nowrap px-4 py-3 2xl:table-cell">{v.statut === 'PENDING' && v.paye === 0 ? '—' : v.mode}</td>
                      <td className="num whitespace-nowrap px-4 py-3 text-right">
                        <p className="font-bold">{fcfa(v.total)}</p>
                        {v.credit > 0 && <p className="text-xs font-medium text-amber-700">Reste {fcfa(v.credit)}</p>}
                      </td>
                      <td className="px-4 py-3"><Pastille ton={STATUTS[v.statut]?.ton}>{STATUTS[v.statut]?.libelle || v.statut}</Pastille></td>
                      <td className="whitespace-nowrap px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1.5">{actions(v, false)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Carte>

      <Fenetre ouverte={!!detail} onFermer={() => setDetail(null)} titre="Détail de la vente"
        sousTitre={detail ? [detail.client || 'Client de passage', detail.telephone, dateHeure(detail.date)].filter(Boolean).join(' · ') : ''}
        pied={detail && <>
          <Bouton variante="secondaire" onClick={() => setDetail(null)}>Fermer</Bouton>
          {reglable && detail.statut === 'PENDING' && <Bouton onClick={() => { setReglement(detail); setDetail(null); }}>Encaisser {fcfa(detail.credit)}</Bouton>}
        </>}>
        {detail && <DetailArticles vente={detail} />}
      </Fenetre>
      <Reglement biz={biz} vente={reglement} onFermer={() => setReglement(null)} onRegle={(brut) => { remplacer(brut); setReglement(null); notifier('Règlement enregistré.'); }} />
      <Recu vente={recu} biz={biz} onFermer={() => setRecu(null)} />
      {fenetreConfirmation}
    </>
  );
}

const trier = (l) => l.sort((a, b) => String(b.date).localeCompare(String(a.date)));
const resume = (v) => {
  const n = v.lignes.reduce((s, l) => s + l.quantite, 0);
  const noms = v.lignes.slice(0, 3).map((l) => l.nom).join(', ');
  return `${n} article${n > 1 ? 's' : ''}${noms ? ` · ${noms}` : ''}${v.lignes.length > 3 ? '…' : ''}`;
};
const heure = (d) => {
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? '' : x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

/** « À jour · 08:53 », « Mise à jour… » ou « Hors connexion » : on sait si la liste est fraîche. */
function EtatMiseAJour({ majLe, enCours, horsLigne }) {
  const h = majLe ? majLe.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  if (enCours) return <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700"><RefreshCw size={13} className="animate-spin" /> Mise à jour…</span>;
  if (horsLigne) return <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700"><CloudOff size={14} /> Hors connexion{h ? ` · dernière mise à jour ${h}` : ''}</span>;
  return <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700"><CloudCheck size={14} /> À jour{h ? ` · ${h}` : ''}</span>;
}

/** Récapitulatif par vendeur sur la période, replié par défaut. */
function ParVendeur({ lignes }) {
  return (
    <Carte className="mb-6">
      <details>
        <summary className="cursor-pointer select-none p-4 text-sm font-semibold">Détail par vendeur ({lignes.length})</summary>
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Vendeur</th>
                <th className="px-4 py-2 text-right font-medium">Ventes</th>
                <th className="px-4 py-2 text-right font-medium">Montant</th>
                <th className="px-4 py-2 text-right font-medium">Encaissé</th>
                <th className="px-4 py-2 text-right font-medium">À encaisser</th>
                <th className="px-4 py-2 text-right font-medium">Annulées</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.nom} className="border-t border-line">
                  <td className="whitespace-nowrap px-4 py-2 font-medium">{l.nom}</td>
                  <td className="num px-4 py-2 text-right">{l.ventes}</td>
                  <td className="num whitespace-nowrap px-4 py-2 text-right">{fcfa(l.vendu)}</td>
                  <td className="num whitespace-nowrap px-4 py-2 text-right text-emerald-700">{fcfa(l.encaisse)}</td>
                  <td className="num whitespace-nowrap px-4 py-2 text-right">{l.attente ? <span className="text-amber-700">{fcfa(l.reste)} ({l.attente})</span> : '—'}</td>
                  <td className="num px-4 py-2 text-right">{l.annulees || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Carte>
  );
}

export function Indicateur({ libelle, valeur, ton, detail }) {
  return (
    <Carte className="p-3 sm:p-4">
      <p className="text-xs text-muted sm:text-sm">{libelle}</p>
      <p className={`num mt-1 text-sm font-extrabold sm:text-2xl ${ton === 'attention' ? 'text-amber-700' : ton === 'ok' ? 'text-emerald-700' : ton === 'danger' ? 'text-red-700' : 'text-ink'}`}>{valeur}</p>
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
