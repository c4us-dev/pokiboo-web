import { useMemo, useState } from 'react';
import { Plus, Trash2, Wallet } from 'lucide-react';
import { depenses as apiDepenses } from '../lib/services';
import { fcfa, isoJour, isoMois, jour, lireNombre, moisLong } from '../lib/format';
import { session } from '../lib/session';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import { Bouton, Carte, Chargement, Champ, Erreur, Fenetre, Pastille, Saisie, Vide, useConfirmation, useDonnees } from '../ui/kit';

const lire = (d) => ({
  id: d.id,
  intitule: d.intitule || 'Dépense',
  montant: lireNombre(d.amount) || 0,
  date: d.dateDepense ? String(d.dateDepense).slice(0, 10) : '',
  auteur: d.userName || '',
  perte: d.categorie === 'PERTES',
  salaire: d.categorie === 'SALAIRES',
});

export default function Depenses({ biz }) {
  const notifier = useToast();
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(
    async () => (await apiDepenses.duBusiness(biz.id)).map(lire).sort((a, b) => b.date.localeCompare(a.date)),
    [biz.id],
  );
  const [mois, setMois] = useState(isoMois());
  const [ajout, setAjout] = useState(false);
  const liste = useMemo(() => (donnees || []).filter((d) => d.date.startsWith(mois)), [donnees, mois]);
  const total = liste.reduce((s, d) => s + d.montant, 0);

  const supprimer = async (d) => {
    if (!(await confirmer({
      titre: d.perte ? 'Annuler cette perte ?' : 'Supprimer cette dépense ?',
      texte: `${d.intitule} · ${fcfa(d.montant)}${d.perte ? '. La quantité revient dans le stock.' : ''}`,
      action: d.perte ? 'Annuler la perte' : 'Supprimer',
      danger: true,
    }))) return;
    try {
      await apiDepenses.supprimer(d.id);
      setDonnees((l) => l.filter((x) => x.id !== d.id));
      notifier(d.perte ? 'Perte annulée : le stock est rétabli.' : 'Dépense supprimée.');
    } catch (e) {
      notifier(e.message, 'erreur');
    }
  };

  return (
    <>
      <EnTete titre="Dépenses" sousTitre="Loyer, transport, achats divers… pour un bénéfice juste.">
        <Saisie type="month" value={mois} max={isoMois()} onChange={(e) => e.target.value && setMois(e.target.value)} className="w-auto" />
        <Bouton icone={Plus} onClick={() => setAjout(true)}>Nouvelle dépense</Bouton>
      </EnTete>
      <Erreur message={erreur} onReessayer={recharger} />
      <Carte>
        <div className="flex items-baseline justify-between border-b border-line p-4">
          <p className="font-bold">{moisLong(mois)}</p>
          <p className="text-sm text-muted">Total : <span className="num text-lg font-extrabold text-ink">{fcfa(total)}</span></p>
        </div>
        {chargement && !donnees ? <Chargement /> : liste.length === 0 ? (
          <Vide icone={Wallet} titre="Aucune dépense ce mois-ci" action={<Bouton icone={Plus} onClick={() => setAjout(true)}>Ajouter une dépense</Bouton>} />
        ) : (
          <ul className="divide-y divide-line">
            {liste.map((d) => (
              <li key={d.id} className="flex items-center gap-4 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {d.perte && <span className="mr-1.5 align-middle"><Pastille ton="danger">Perte de stock</Pastille></span>}
                    {d.salaire && <span className="mr-1.5 align-middle"><Pastille ton="neutre">Salaire</Pastille></span>}
                    {d.intitule}
                  </p>
                  <p className="text-xs text-muted">{jour(d.date)}{d.auteur && ` · ${d.auteur}`}</p>
                </div>
                <p className="num font-bold">{fcfa(d.montant)}</p>
                <button type="button" aria-label={`Supprimer ${d.intitule}`} onClick={() => supprimer(d)} className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-700"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        )}
      </Carte>
      <NouvelleDepense ouverte={ajout} biz={biz} onFermer={() => setAjout(false)} onAjoutee={() => { setAjout(false); notifier('Dépense enregistrée.'); recharger(); }} />
      {fenetreConfirmation}
    </>
  );
}

function NouvelleDepense({ ouverte, biz, onFermer, onAjoutee }) {
  const [intitule, setIntitule] = useState('');
  const [montant, setMontant] = useState('');
  const [date, setDate] = useState(isoJour());
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');

  const valider = async (e) => {
    e.preventDefault();
    const m = lireNombre(montant);
    if (!intitule.trim()) return setErreur("Indiquez l'objet de la dépense.");
    if (!m || m <= 0) return setErreur('Indiquez un montant.');
    setChargement(true);
    setErreur('');
    const s = session.get();
    try {
      await apiDepenses.creer({ codeStructure: biz.id, amount: String(m), intitule: intitule.trim(), dateDepense: date, userId: s.id, userName: s.nom, createdBy: s.id });
      setIntitule('');
      setMontant('');
      setDate(isoJour());
      onAjoutee();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={ouverte} onFermer={onFermer} titre="Nouvelle dépense"
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton type="submit" form="form-depense" chargement={chargement}>Enregistrer</Bouton>
      </>}>
      <form id="form-depense" onSubmit={valider} className="space-y-4">
        <Erreur message={erreur} />
        <Champ label="Objet"><Saisie value={intitule} onChange={(e) => setIntitule(e.target.value)} placeholder="Ex. Facture d'électricité" /></Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Montant (FCFA)"><Saisie inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value.replace(/[^\d\s]/g, ''))} /></Champ>
          <Champ label="Date"><Saisie type="date" value={date} max={isoJour()} onChange={(e) => setDate(e.target.value)} /></Champ>
        </div>
      </form>
    </Fenetre>
  );
}
