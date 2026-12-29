import { useState } from 'react';
import { Banknote, ChevronDown, Printer, Trash2 } from 'lucide-react';
import { paie as apiPaie } from '../lib/services';
import { photoUtilisateur } from '../lib/modeles';
import { useModesPaiement } from '../lib/modesPaiement';
import { dateHeure, fcfa, isoMois, lireNombre, moisLong } from '../lib/format';
import { session } from '../lib/session';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import { Indicateur } from './Ventes';
import { Avatar, Bouton, Carte, Chargement, Champ, Erreur, Fenetre, Liste, Pastille, Saisie, Vide, useConfirmation, useDonnees } from '../ui/kit';

const STATUTS = {
  A_PAYER: { libelle: 'À payer', ton: 'attention' },
  PARTIEL: { libelle: 'Payé en partie', ton: 'marque' },
  PAYE: { libelle: 'Payé', ton: 'ok' },
  RIEN: { libelle: 'Rien à payer', ton: 'neutre' },
};

/**
 * Paie du mois : salaire de base + ristourne des ventes de chaque employé, moins le trop-perçu du mois
 * précédent. Paiement en une ou plusieurs fois ; chaque paiement est aussi une dépense « Salaires ».
 */
export default function Paie({ biz }) {
  const notifier = useToast();
  const [mois, setMois] = useState(isoMois());
  const { donnees: p, chargement, erreur, recharger } = useDonnees(() => apiPaie.mois(biz.id, mois), [biz.id, mois]);
  const [aPayer, setAPayer] = useState(null);
  const [recu, setRecu] = useState(null);
  const [ouvert, setOuvert] = useState(null);
  const [confirmer, fenetreConfirmation] = useConfirmation();

  const annuler = async (paiement) => {
    const ok = await confirmer({
      titre: 'Annuler ce paiement ?', danger: true, action: 'Annuler le paiement',
      texte: `${fcfa(paiement.montant)} versés le ${dateHeure(paiement.datePaiement)} à ${paiement.userName}. La dépense « Salaires » correspondante sera aussi retirée.`,
    });
    if (!ok) return;
    try {
      await apiPaie.annuler(paiement.id, session.get().id);
      notifier('Paiement annulé.');
      recharger();
    } catch (e) {
      notifier(e.message, 'erreur');
    }
  };

  return (
    <>
      <EnTete titre="Paie" sousTitre={`${biz.nom} · salaire de base et ristourne des employés`}>
        <Saisie type="month" value={mois} max={isoMois()} onChange={(e) => e.target.value && setMois(e.target.value)} className="w-auto" />
      </EnTete>
      <Erreur message={erreur} onReessayer={recharger} />
      {chargement && !p ? <Chargement /> : p && (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            <Indicateur libelle={`Total dû · ${moisLong(mois)}`} valeur={fcfa(p.totalDu)} detail="Salaires + ristournes, retenues déduites" />
            <Indicateur libelle="Déjà versé" valeur={fcfa(p.totalVerse)} ton="ok" />
            <Indicateur libelle="Reste à payer" valeur={fcfa(p.totalReste)} ton={p.totalReste > 0 ? 'attention' : 'ok'} />
          </div>
          <Carte>
            {p.employes.length === 0 ? (
              <Vide icone={Banknote} titre="Personne à payer" texte="Ajoutez vos employés et leur salaire de base depuis la page Équipe." />
            ) : (
              <ul className="divide-y divide-line">
                {p.employes.map((e) => (
                  <li key={e.userId}>
                    <div className="flex flex-wrap items-center gap-4 px-4 py-3">
                      <Avatar nom={e.userName} photo={photoUtilisateur(e.userPhoto)} className="h-10 w-10" />
                      <div className="min-w-44 flex-1">
                        <p className="font-semibold">{e.userName}</p>
                        <p className="text-xs text-muted">{e.profil || '—'} · {e.nombreVentes} vente{e.nombreVentes > 1 ? 's' : ''} ({fcfa(e.montantVentes)})</p>
                      </div>
                      <dl className="grid grid-cols-3 gap-x-5 text-right text-sm sm:w-[30rem] sm:grid-cols-5">
                        <div><dt className="text-xs text-muted">Salaire</dt><dd className="num">{e.salaireBase === null || e.salaireBase === undefined ? '—' : fcfa(e.salaireBase)}</dd></div>
                        <div><dt className="text-xs text-muted">Ristourne</dt><dd className="num text-emerald-700">{fcfa(e.ristourne)}</dd></div>
                        <div className="hidden sm:block"><dt className="text-xs text-muted">Retenue</dt><dd className="num">{e.retenue > 0 ? `− ${fcfa(e.retenue)}` : '—'}</dd></div>
                        <div className="hidden sm:block"><dt className="text-xs text-muted">Versé</dt><dd className="num">{fcfa(e.verse)}</dd></div>
                        <div><dt className="text-xs text-muted">Reste</dt><dd className="num font-bold">{fcfa(e.reste)}</dd></div>
                      </dl>
                      <div className="flex items-center justify-end gap-2 sm:w-72">
                        <Pastille ton={STATUTS[e.statut]?.ton}>{STATUTS[e.statut]?.libelle}</Pastille>
                        {e.reste > 0 && <Bouton petit onClick={() => setAPayer(e)}>Payer</Bouton>}
                        {e.paiements.length > 0 && (
                          <Bouton petit variante="fantome" onClick={() => setOuvert(ouvert === e.userId ? null : e.userId)} aria-expanded={ouvert === e.userId}>
                            {e.paiements.length} paiement{e.paiements.length > 1 ? 's' : ''} <ChevronDown size={14} className={ouvert === e.userId ? 'rotate-180' : ''} />
                          </Bouton>
                        )}
                      </div>
                    </div>
                    {e.tropPercu > 0 && (
                      <p className="mx-4 mb-3 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                        Trop-perçu de {fcfa(e.tropPercu)} (vente annulée après paiement) : il sera retiré de la paie du mois suivant.
                      </p>
                    )}
                    {ouvert === e.userId && (
                      <ul className="mx-4 mb-3 divide-y divide-line rounded-xl border border-line text-sm">
                        {e.paiements.map((x) => (
                          <li key={x.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                            <span className="num font-semibold">{fcfa(x.montant)}</span>
                            <span className="text-muted">{x.modePaiement} · {dateHeure(x.datePaiement)} · par {x.payeParNom}</span>
                            {x.note && <span className="text-muted">« {x.note} »</span>}
                            <span className="ml-auto flex gap-1">
                              <Bouton petit variante="secondaire" onClick={() => setRecu({ paiement: x })}><Printer size={14} /> Reçu</Bouton>
                              <Bouton petit variante="fantome" className="text-red-700" onClick={() => annuler(x)} aria-label="Annuler ce paiement"><Trash2 size={14} /></Bouton>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Carte>
          <p className="mt-3 text-xs text-muted">
            Chaque paiement est aussi enregistré dans les Dépenses (catégorie Salaires). Les ristournes comptent l'argent encaissé dans le mois : ventes payées et règlements des ventes à crédit.
          </p>
        </>
      )}
      {aPayer && (
        <Payer biz={biz} mois={mois} employe={aPayer} onFermer={() => setAPayer(null)}
          onPaye={(x) => { setAPayer(null); recharger(); setRecu({ paiement: x, employe: aPayer }); notifier(`${fcfa(x.montant)} versés à ${x.userName}.`); }} />
      )}
      {recu && <RecuPaie biz={biz} {...recu} onFermer={() => setRecu(null)} />}
      {fenetreConfirmation}
    </>
  );
}

function Payer({ biz, mois, employe: e, onFermer, onPaye }) {
  const { acceptes } = useModesPaiement(biz.id);
  const [montant, setMontant] = useState(String(e.reste));
  const [choix, setChoix] = useState('');
  const mode = acceptes.some((m) => m.nom === choix) ? choix : acceptes[0]?.nom || 'Espèces';
  const [note, setNote] = useState('');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const valeur = lireNombre(montant) || 0;

  const valider = async (ev) => {
    ev.preventDefault();
    if (valeur <= 0) return setErreur('Indiquez un montant.');
    if (valeur > e.reste) return setErreur(`Le montant dépasse le reste à payer (${fcfa(e.reste)}).`);
    setChargement(true);
    setErreur('');
    try {
      onPaye(await apiPaie.payer(biz.id, { userId: e.userId, mois, montant: valeur, modePaiement: mode, note, payeParId: session.get().id }));
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte onFermer={onFermer} titre={`Payer ${e.userName}`} sousTitre={`${moisLong(mois)} · reste à payer ${fcfa(e.reste)}`}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Retour</Bouton>
        <Bouton type="submit" form="form-paie" chargement={chargement}>{valeur > 0 && valeur < e.reste ? 'Verser une avance' : 'Payer'}</Bouton>
      </>}>
      <form id="form-paie" onSubmit={valider} className="space-y-4">
        <Erreur message={erreur} />
        <dl className="grid grid-cols-2 gap-2 rounded-xl bg-canvas p-3 text-sm">
          <dt className="text-muted">Salaire de base</dt><dd className="num text-right">{fcfa(e.salaireBase)}</dd>
          <dt className="text-muted">Ristourne ({e.nombreVentes} ventes)</dt><dd className="num text-right">{fcfa(e.ristourne)}</dd>
          {e.retenue > 0 && <><dt className="text-muted">Retenue (trop-perçu)</dt><dd className="num text-right">− {fcfa(e.retenue)}</dd></>}
          {e.verse > 0 && <><dt className="text-muted">Déjà versé</dt><dd className="num text-right">− {fcfa(e.verse)}</dd></>}
          <dt className="font-semibold">Reste à payer</dt><dd className="num text-right font-bold">{fcfa(e.reste)}</dd>
        </dl>
        <Champ label="Montant versé (F)" aide="Moins que le reste : c'est une avance, le solde reste à payer.">
          <Saisie inputMode="numeric" value={montant} onChange={(x) => setMontant(x.target.value)} required />
        </Champ>
        <Champ label="Mode de paiement">
          <Liste value={mode} onChange={(x) => setChoix(x.target.value)}>
            {(acceptes.length ? acceptes : [{ id: 'esp', nom: 'Espèces' }]).map((m) => <option key={m.id} value={m.nom}>{m.nom}</option>)}
          </Liste>
        </Champ>
        <Champ label="Note (facultatif)"><Saisie value={note} onChange={(x) => setNote(x.target.value)} placeholder="Ex. avance du 15" /></Champ>
      </form>
    </Fenetre>
  );
}

function RecuPaie({ biz, paiement: x, employe: e, onFermer }) {
  return (
    <Fenetre ouverte onFermer={onFermer} titre="Reçu de paie"
      pied={<Bouton onClick={() => window.print()}><Printer size={16} /> Imprimer</Bouton>}>
      <div className="print-zone mx-auto max-w-xs font-mono text-sm">
        <p className="text-center font-bold">{biz.nom}</p>
        <p className="mb-3 text-center">REÇU DE PAIE</p>
        <p>Employé : {x.userName}</p>
        <p>Mois : {moisLong(x.mois)}</p>
        <p>Date : {dateHeure(x.datePaiement)}</p>
        <hr className="my-2 border-dashed border-ink" />
        <p className="flex justify-between"><span>Salaire de base</span><span>{fcfa(x.salaireBase)}</span></p>
        <p className="flex justify-between"><span>Ristourne</span><span>{fcfa(x.ristourne)}</span></p>
        {x.retenue > 0 && <p className="flex justify-between"><span>Retenue</span><span>− {fcfa(x.retenue)}</span></p>}
        <hr className="my-2 border-dashed border-ink" />
        <p className="flex justify-between font-bold"><span>Montant versé</span><span>{fcfa(x.montant)}</span></p>
        <p>Paiement : {x.modePaiement}</p>
        {x.note && <p>Note : {x.note}</p>}
        <p className="mt-2">Payé par : {x.payeParNom}</p>
        <p className="mt-6">Signature de l'employé :</p>
        <p className="mt-8 border-b border-dashed border-ink" />
        {e && e.reste - x.montant > 0 && <p className="mt-3 text-xs">Reste à payer après ce versement : {fcfa(Math.max(0, e.reste - x.montant))}</p>}
      </div>
    </Fenetre>
  );
}
