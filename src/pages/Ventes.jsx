import { useEffect, useMemo, useRef, useState } from 'react';
import { Banknote, ChevronLeft, ChevronRight, CloudCheck, CloudOff, Eye, HandCoins, Info, Minus, Pencil, Plus, Printer, Receipt, RefreshCw, Trash2, Undo2, XCircle } from 'lucide-react';
import { ventes as apiVentes, produits as apiProduits } from '../lib/services';
import { vente, produit, STATUTS } from '../lib/modeles';
import { useModesPaiement } from '../lib/modesPaiement';
import { fcfa, dateHeure, isoJour } from '../lib/format';
import { peut, session } from '../lib/session';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import { useHorsLigne } from '../lib/connexion';
import Recu from '../ui/Recu';
import { Bouton, Carte, ChargementListe, Champ, Erreur, Fenetre, Liste, Pastille, Recherche, Saisie, Vide, Vignette, useConfirmation, useDonnees } from '../ui/kit';

const PERIODES = { jour: "Aujourd'hui", date: 'Choisir une date…', '7j': '7 jours', '30j': '30 jours', tout: 'Tout' };
const PAR_PAGE = [20, 50, 100];

/** « mardi 12 décembre 2026 » pour une date AAAA-MM-JJ. */
const jourLong = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** Jour AAAA-MM-JJ décalé de n jours. */
const decaler = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return isoJour(d); };

/** Mise à jour automatique de la liste tant que l'onglet est visible. */
const INTERVALLE = 10000;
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
  // (filtré à l'affichage, pas au chargement : un droit retiré s'applique aussitôt)
  const visibles = (brutes) => brutes.map(vente);
  const estVisible = (v) => toutVoir || v.vendeurId === moi;
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(async () => {
    const brutes = await apiVentes.duBusiness(biz.id);
    depuis.current = reference(brutes, null);
    setMajLe(new Date());
    return trier(visibles(brutes));
  }, [biz.id]);
  const [statut, setStatut] = useState('');
  const [periode, setPeriode] = useState('jour');
  const [jour, setJour] = useState(() => isoJour());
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
  // Modification : le vendeur tant que sa commande n'est pas validée ; le caissier toujours,
  // mais une commande validée seulement le jour de la vente (mêmes règles que le serveur)
  const peutModifier = (v) => {
    if (v.statut === 'CANCELLED') return false;
    const nonValidee = v.statut === 'PENDING' && v.paye <= 0;
    if (!nonValidee) return reglable && duJour(v);
    return reglable || v.vendeurId === moi;
  };
  const [modification, setModification] = useState(null);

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
        const nouvelles = recues.filter((v) => estVisible(v) && !connus.has(v.id) && v.statut === 'PENDING' && v.vendeurId !== moi).length;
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
    if (periode === 'date') return isoJour(d) === jour;
    const jours = periode === '7j' ? 7 : 30;
    return Date.now() - d.getTime() <= jours * 86400000;
  };
  const correspond = (v) => {
    const t = q.trim().toLowerCase();
    return !t || [v.id, v.client, v.telephone, v.vendeur].some((x) => String(x).toLowerCase().includes(t));
  };

  const mes = useMemo(() => (donnees || []).filter(estVisible), [donnees, toutVoir]); // eslint-disable-line react-hooks/exhaustive-deps
  const avantStatut = useMemo(() => mes.filter((v) => dansPeriode(v) && correspond(v)),
    [mes, periode, jour, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const liste = useMemo(() => avantStatut.filter((v) => !statut || v.statut === statut), [avantStatut, statut]);

  // Pagination : retour à la page 1 dès qu'un filtre change (sans effet ni rendu en plus)
  const [parPage, setParPage] = useState(PAR_PAGE[0]);
  const cleFiltres = `${periode}|${jour}|${statut}|${q}|${parPage}`;
  const [pagination, setPagination] = useState({ cle: cleFiltres, page: 1 });
  const nbPages = Math.max(1, Math.ceil(liste.length / parPage));
  const page = Math.min(pagination.cle === cleFiltres ? pagination.page : 1, nbPages);
  const pageListe = liste.slice((page - 1) * parPage, page * parPage);
  const hautListe = useRef(null);
  const allerPage = (n) => {
    setPagination({ cle: cleFiltres, page: n });
    hautListe.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const compte = (k) => avantStatut.filter((v) => !k || v.statut === k).length;

  /** Chiffres de la période (sans la recherche ni le filtre de statut). */
  const totaux = useMemo(() => {
    const periodeV = mes.filter(dansPeriode);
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
      resteToutesDates: somme(mes.filter((v) => v.statut === 'PENDING'), (v) => v.credit),
      annulees: annulees.length,
      montantAnnule: somme(annulees, (v) => v.total),
      vendeurs: [...parId.values()].sort((x, y) => y.vendu - x.vendu),
    };
  }, [mes, periode, jour]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const restituer = async (v) => {
    const ok = await confirmer({
      titre: 'Argent rendu au client ?',
      texte: `Confirmez que ${fcfa(v.aRestituer)} ont été rendus à ${v.client || 'au client'}.`,
      action: 'Oui, rendu',
    });
    if (!ok) return;
    try {
      remplacer(await apiVentes.restituer(v.id, moi));
      setDetail((d) => (d && d.id === v.id ? null : d));
      notifier('Restitution enregistrée.');
    } catch (e) {
      notifier(e.message, 'erreur');
    }
  };

  /** Téléphone : boutons avec texte, « Encaisser » sur sa propre ligne. */
  const actions = (v) => (
    <>
      {reglable && v.statut === 'PENDING' && (
        <Bouton className="w-full" onClick={() => setReglement(v)}>
          <Banknote size={16} /> Encaisser {fcfa(v.credit)}
        </Bouton>
      )}
      <Bouton petit variante="secondaire" onClick={() => setDetail(v)}>Détail</Bouton>
      {peutModifier(v) && <Bouton petit variante="secondaire" onClick={() => setModification(v)}><Pencil size={14} /> Modifier</Bouton>}
      <Bouton petit variante="secondaire" onClick={() => setRecu(v)}>Reçu</Bouton>
      {annulable(v) && <Bouton petit variante="fantome" className="text-red-700" onClick={() => annuler(v)}>Annuler</Bouton>}
    </>
  );

  /** Ordinateur : une seule ligne, « Encaisser » en clair et des icônes nommées au survol. */
  const actionsCompactes = (v) => (
    <div className="flex items-center justify-end gap-1">
      {reglable && v.statut === 'PENDING' && (
        <Bouton petit className="mr-1" onClick={() => setReglement(v)}><Banknote size={15} /> Encaisser</Bouton>
      )}
      <Icone titre="Détail" onClick={() => setDetail(v)}><Eye size={16} /></Icone>
      {peutModifier(v) && <Icone titre="Modifier" onClick={() => setModification(v)}><Pencil size={16} /></Icone>}
      <Icone titre="Reçu" onClick={() => setRecu(v)}><Printer size={16} /></Icone>
      {annulable(v) && <Icone titre="Annuler" danger onClick={() => annuler(v)}><XCircle size={16} /></Icone>}
    </div>
  );

  const infos = (v) => (
    <>
      {v.ristourne > 0 && v.statut !== 'CANCELLED' && <p className="text-xs text-emerald-700">Ristourne {fcfa(v.ristourne)}</p>}
      {v.encaissePar && <p className="text-xs text-muted">Encaissée par {v.encaissePar}{v.parQr ? ' (QR)' : ''}</p>}
      {v.annuleePar && <p className="text-xs text-red-700">Annulée par {v.annuleePar}</p>}
      {v.modifieePar && <p className="text-xs text-blue-700">Modifiée par {v.modifieePar}{v.modifications > 1 ? ` (${v.modifications} fois)` : ''}</p>}
      {v.statut === 'PENDING' && v.paye > 0 && (
        <Bandeau ton="attention" titre="À récupérer chez le client" montant={v.credit} detail={`Déjà payé ${fcfa(v.paye)}`} />
      )}
      {v.aRestituer > 0 && v.statut !== 'CANCELLED' && (
        <Bandeau ton="danger" titre="À restituer au client" montant={v.aRestituer} detail="Commande modifiée à la baisse"
          action={reglable && <Bouton petit variante="secondaire" onClick={(e) => { e.stopPropagation(); restituer(v); }}><HandCoins size={14} /> Rendu</Bouton>} />
      )}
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

      <p className="mb-2 text-sm font-semibold text-muted first-letter:uppercase">{periode === 'date' ? jourLong(jour) : PERIODES[periode]}{toutVoir ? '' : ' · mes ventes'}</p>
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
        <div ref={hautListe} className="flex scroll-mt-4 flex-wrap items-center gap-3 border-b border-line p-4">
          <Recherche valeur={q} onChange={setQ} placeholder="Client, téléphone, n° de vente…" className="min-w-56 flex-1" />
          <Liste value={periode} onChange={(e) => setPeriode(e.target.value)} className="w-auto">
            {Object.entries(PERIODES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Liste>
          {periode === 'date' && (
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setJour((j) => decaler(j, -1))} aria-label="Jour précédent"
                className="inline-flex h-10 w-9 items-center justify-center rounded-lg text-muted hover:bg-canvas"><ChevronLeft size={18} /></button>
              {/* Calendrier du navigateur (téléphone et ordinateur) */}
              <input type="date" value={jour} max={isoJour()} onChange={(e) => e.target.value && setJour(e.target.value)}
                aria-label="Date des ventes"
                className="h-10 rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink focus:border-brand focus:outline-none" />
              <button type="button" onClick={() => setJour((j) => decaler(j, 1))} disabled={jour >= isoJour()} aria-label="Jour suivant"
                className="inline-flex h-10 w-9 items-center justify-center rounded-lg text-muted hover:bg-canvas disabled:opacity-30"><ChevronRight size={18} /></button>
            </div>
          )}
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
              {pageListe.map((v) => (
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
                    {infos(v)}
                  </button>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">{actions(v)}</div>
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
                  {pageListe.map((v) => (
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
                        {actionsCompactes(v)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} nbPages={nbPages} total={liste.length} parPage={parPage}
              onPage={allerPage} onParPage={setParPage} />
          </>
        )}
      </Carte>

      <Fenetre ouverte={!!detail} onFermer={() => setDetail(null)} titre="Détail de la vente"
        sousTitre={detail ? [detail.client || 'Client de passage', detail.telephone, dateHeure(detail.date)].filter(Boolean).join(' · ') : ''}
        pied={detail && <>
          <Bouton variante="secondaire" onClick={() => setDetail(null)}>Fermer</Bouton>
          {peutModifier(detail) && <Bouton variante="secondaire" onClick={() => { setModification(detail); setDetail(null); }}><Pencil size={15} /> Modifier</Bouton>}
          {reglable && detail.statut === 'PENDING' && <Bouton onClick={() => { setReglement(detail); setDetail(null); }}>Encaisser {fcfa(detail.credit)}</Bouton>}
        </>}>
        {detail && <div className="space-y-2"><DetailArticles vente={detail} />{infos(detail)}
          {detail.restituePar && <p className="text-xs text-muted">Argent rendu par {detail.restituePar}</p>}</div>}
      </Fenetre>
      <Reglement biz={biz} vente={reglement} onFermer={() => setReglement(null)} onRegle={(brut) => { remplacer(brut); setReglement(null); notifier('Règlement enregistré.'); }} />
      {modification && (
        <ModifierVente biz={biz} vente={modification} caissier={reglable} confirmer={confirmer} onFermer={() => setModification(null)}
          onModifiee={(brut) => { remplacer(brut); setModification(null); notifier('Commande modifiée.'); }} />
      )}
      <Recu vente={recu} biz={biz} onFermer={() => setRecu(null)} />
      {fenetreConfirmation}
    </>
  );
}

/** Bouton icône d'une ligne du tableau, avec son nom en bulle au survol. */
function Icone({ titre, danger, onClick, children }) {
  return (
    <span className="group relative inline-flex">
      <button type="button" onClick={onClick} aria-label={titre}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white transition-colors ${
          danger ? 'text-red-700 hover:border-red-200 hover:bg-red-50' : 'text-ink hover:bg-canvas'}`}>
        {children}
      </button>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        {titre}
      </span>
    </span>
  );
}

/** Vente du jour (date de la vente, heure locale). */
const duJour = (v) => {
  const d = new Date(v.date);
  return !Number.isNaN(d.getTime()) && isoJour(d) === isoJour();
};

const BANDEAUX = {
  attention: 'border-amber-300 bg-amber-50 text-amber-800',
  danger: 'border-red-300 bg-red-50 text-red-800',
};
/** Somme d'argent à récupérer ou à rendre, bien visible sur la commande. */
function Bandeau({ ton, titre, montant, detail, action }) {
  return (
    <div className={`mt-1.5 flex items-center gap-3 rounded-lg border px-3 py-2 ${BANDEAUX[ton]}`}>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold">{titre}</p>
        <p className="num text-base font-extrabold">{fcfa(montant)}</p>
        {detail && <p className="text-xs opacity-80">{detail}</p>}
      </div>
      {action}
    </div>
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

/** Pages numérotées : 1 … 4 5 6 … 12 (au plus 7 boutons). */
function numerosDePages(page, nb) {
  if (nb <= 7) return Array.from({ length: nb }, (_, i) => i + 1);
  const autour = [page - 1, page, page + 1].filter((n) => n > 1 && n < nb);
  const r = [1];
  if (autour[0] > 2) r.push('…');
  r.push(...autour);
  if (autour[autour.length - 1] < nb - 1) r.push('…');
  r.push(nb);
  return r;
}

function Pagination({ page, nbPages, total, parPage, onPage, onParPage }) {
  const debut = (page - 1) * parPage + 1;
  const fin = Math.min(page * parPage, total);
  const bouton = 'inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-semibold disabled:opacity-30';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="num text-sm text-muted">{debut}–{fin} sur {total}</p>
      {nbPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pages">
          <button type="button" className={`${bouton} hover:bg-canvas`} disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="Page précédente">
            <ChevronLeft size={18} />
          </button>
          {numerosDePages(page, nbPages).map((n, i) => (n === '…'
            ? <span key={`e${i}`} className="px-1 text-muted">…</span>
            : (
              <button key={n} type="button" onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined}
                className={`${bouton} num ${n === page ? 'bg-ink text-white' : 'hover:bg-canvas'}`}>{n}</button>
            )))}
          <button type="button" className={`${bouton} hover:bg-canvas`} disabled={page === nbPages} onClick={() => onPage(page + 1)} aria-label="Page suivante">
            <ChevronRight size={18} />
          </button>
        </nav>
      )}
      <label className="flex items-center gap-2 text-sm text-muted">
        Par page
        <select value={parPage} onChange={(e) => onParPage(Number(e.target.value))}
          className="rounded-lg border border-line bg-white px-2 py-1.5 text-sm text-ink">
          {PAR_PAGE.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
    </div>
  );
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

const cleLigne = (id, nom) => (id ? `id:${id}` : `nom:${String(nom).trim().toLowerCase()}`);

/** Argent à récupérer chez le client et à lui rendre, calculé comme le serveur. */
function ecarts(total, paye, dejaARendre) {
  if (total >= paye) {
    const manque = total - paye;
    const compense = Math.min(manque, dejaARendre);
    return { aRecuperer: manque - compense, aRendre: dejaARendre - compense };
  }
  return { aRecuperer: 0, aRendre: dejaARendre + paye - total };
}

/** Modifier les articles d'une commande : quantités, retrait, ajout depuis le catalogue. */
function ModifierVente({ biz, vente: v, caissier, confirmer, onFermer, onModifiee }) {
  const [lignes, setLignes] = useState(() => {
    const parCle = new Map();
    for (const l of v.lignes) {
      const cle = cleLigne(l.produitId, l.nom);
      const x = parCle.get(cle);
      if (x) { x.quantite += l.quantite; x.avant += l.quantite; } else {
        parCle.set(cle, { cle, produitId: l.produitId, nom: l.nom, prix: l.prix, quantite: l.quantite, avant: l.quantite });
      }
    }
    return [...parCle.values()];
  });
  const { donnees: catalogue } = useDonnees(async () => (await apiProduits.duBusiness(biz.id)).map(produit).filter((p) => p.actif), [biz.id]);
  const [ajout, setAjout] = useState(false);
  const [q, setQ] = useState('');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');

  const quantite = (cle, n) => setLignes((l) => l.map((x) => (x.cle === cle ? { ...x, quantite: Math.max(0, n) } : x)));
  const ajouter = (p) => {
    const cle = cleLigne(p.id, p.nom);
    setLignes((l) => (l.some((x) => x.cle === cle)
      ? l.map((x) => (x.cle === cle ? { ...x, quantite: x.quantite + 1 } : x))
      : [...l, { cle, produitId: p.id, nom: p.nom, prix: p.prix, quantite: 1, avant: 0 }]));
  };

  const total = lignes.reduce((s, l) => s + l.quantite * l.prix, 0);
  const { aRecuperer, aRendre } = ecarts(total, v.paye, v.aRestituer);
  const change = lignes.some((l) => l.quantite !== l.avant);
  const vide = lignes.every((l) => l.quantite === 0);
  const validee = !(v.statut === 'PENDING' && v.paye <= 0);
  // Photo d'une ligne : retrouvée dans le catalogue par identifiant, sinon par nom
  const photos = useMemo(() => {
    const m = new Map();
    for (const p of catalogue || []) { m.set(cleLigne(p.id, p.nom), p.photo); m.set(cleLigne('', p.nom), p.photo); }
    return m;
  }, [catalogue]);
  const photoDe = (l) => photos.get(l.cle) || photos.get(cleLigne('', l.nom)) || '';
  const choix = (catalogue || []).filter((p) => !q.trim() || p.nom.toLowerCase().includes(q.trim().toLowerCase()));

  const enregistrer = async () => {
    if (vide) return setErreur('Une commande garde au moins un article : annulez-la plutôt.');
    if (aRendre > v.aRestituer) {
      const ok = await confirmer({
        titre: 'Argent à rendre au client',
        texte: `Le client a déjà payé ${fcfa(v.paye)}. Après la modification, il faudra lui rendre ${fcfa(aRendre)}.`,
        action: 'Modifier la commande',
      });
      if (!ok) return;
    }
    setChargement(true);
    setErreur('');
    try {
      const items = lignes.filter((l) => l.quantite > 0)
        .map((l) => ({ productId: l.produitId || null, productName: l.nom, quantity: l.quantite, unitPrice: l.prix }));
      onModifiee(await apiVentes.modifier(v.id, session.get()?.id, items));
    } catch (e) {
      setErreur(e.message);
    } finally {
      setChargement(false);
    }
  };

  const bouton = 'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white text-ink hover:bg-canvas disabled:opacity-30';
  return (
    <Fenetre ouverte onFermer={onFermer} titre="Modifier la commande" large
      sousTitre={[v.client || 'Client de passage', dateHeure(v.date)].filter(Boolean).join(' · ')}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Retour</Bouton>
        <Bouton onClick={enregistrer} chargement={chargement} disabled={!change || vide}>Enregistrer</Bouton>
      </>}>
      <div className="space-y-4">
        <Erreur message={erreur} />
        {validee && caissier && (
          <p className="flex items-start gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
            <Info size={15} className="mt-0.5 shrink-0" />
            Commande déjà validée : le total et l&apos;argent à récupérer ou à rendre sont recalculés. Modifiable aujourd&apos;hui seulement.
          </p>
        )}
        <ul className="divide-y divide-line rounded-xl border border-line text-sm">
          {lignes.map((l) => {
            const retiree = l.quantite === 0;
            return (
              <li key={l.cle} className={`flex flex-wrap items-center gap-3 px-3 py-2 ${retiree ? 'bg-canvas/60' : ''}`}>
                <Vignette src={photoDe(l)} alt="" className={`h-11 w-11 ${retiree ? 'opacity-40 grayscale' : ''}`} taille={18} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-medium ${retiree ? 'text-muted line-through' : ''}`}>{l.nom}</p>
                  <p className="text-xs text-muted">
                    {fcfa(l.prix)} · {l.avant === 0 ? <span className="font-semibold text-emerald-700">Nouvel article</span> : `Avant : ${l.avant}`}
                  </p>
                </div>
                {retiree ? (
                  <Bouton petit variante="secondaire" onClick={() => quantite(l.cle, l.avant || 1)}><Undo2 size={14} /> Remettre</Bouton>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button type="button" className={`${bouton} ${l.quantite === 1 ? 'text-red-700' : ''}`} onClick={() => quantite(l.cle, l.quantite - 1)}
                      aria-label={l.quantite === 1 ? 'Retirer' : 'Diminuer'}>{l.quantite === 1 ? <Trash2 size={15} /> : <Minus size={15} />}</button>
                    <span className="num w-8 text-center font-bold">{l.quantite}</span>
                    <button type="button" className={bouton} onClick={() => quantite(l.cle, l.quantite + 1)} aria-label="Augmenter"><Plus size={15} /></button>
                  </div>
                )}
                <span className="num w-24 shrink-0 text-right font-semibold">{fcfa(l.quantite * l.prix)}</span>
              </li>
            );
          })}
        </ul>

        {ajout ? (
          <div className="rounded-xl border border-line">
            <div className="flex items-center gap-2 border-b border-line p-2">
              <Recherche valeur={q} onChange={setQ} placeholder="Chercher un produit…" className="flex-1" />
              <Bouton petit variante="fantome" onClick={() => { setAjout(false); setQ(''); }}>Fermer</Bouton>
            </div>
            {!catalogue && <p className="px-3 py-3 text-sm text-muted">Chargement…</p>}
            {catalogue && choix.length === 0 && <p className="px-3 py-3 text-sm text-muted">Aucun produit</p>}
            <ul className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto p-2 sm:grid-cols-4">
              {choix.map((p) => {
                const dans = lignes.find((x) => x.cle === cleLigne(p.id, p.nom))?.quantite || 0;
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => ajouter(p)}
                      className="relative flex w-full flex-col overflow-hidden rounded-xl border border-line bg-white text-left transition hover:border-brand hover:shadow-sm">
                      <Vignette src={p.photo} alt="" className="h-20 w-full rounded-none" taille={22} sizes="160px" />
                      {dans > 0 && <span className="num absolute right-1.5 top-1.5 rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{dans}</span>}
                      <span className="block truncate px-2 pt-1.5 text-xs font-semibold">{p.nom}</span>
                      <span className="flex items-center justify-between gap-1 px-2 pb-2 pt-0.5">
                        <span className="num text-xs font-bold">{fcfa(p.prix)}</span>
                        <span className={`text-xs ${p.stock <= 0 ? 'font-semibold text-red-700' : 'text-muted'}`}>Stock {p.stock}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <Bouton variante="secondaire" onClick={() => setAjout(true)}><Plus size={15} /> Ajouter un article</Bouton>
        )}

        <div className="space-y-1 rounded-xl bg-canvas px-3 py-2 text-sm">
          <p className="flex justify-between text-muted"><span>Avant</span><span className="num">{fcfa(v.total)}</span></p>
          <p className="flex justify-between font-bold"><span>Nouveau total</span><span className="num">{fcfa(total)}</span></p>
          {v.paye > 0 && <p className="flex justify-between text-muted"><span>Déjà payé</span><span className="num">{fcfa(v.paye)}</span></p>}
          {v.paye > 0 && aRecuperer > 0 && (
            <p className="flex justify-between font-semibold text-amber-700"><span>À récupérer chez le client</span><span className="num">{fcfa(aRecuperer)}</span></p>
          )}
          {aRendre > 0 && (
            <p className="flex justify-between font-semibold text-red-700"><span>À restituer au client</span><span className="num">{fcfa(aRendre)}</span></p>
          )}
        </div>
      </div>
    </Fenetre>
  );
}
