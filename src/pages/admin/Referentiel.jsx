import { useMemo, useState } from 'react';
import { MapPin, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { admin } from '../../lib/admin';
import { useToast } from '../../ui/toast';
import { Bouton, Carte, Champ, Chargement, Erreur, Fenetre, Pastille, Recherche, Saisie, Vide, useConfirmation, useDonnees } from '../../ui/kit';
import { EnTete } from '../../ui/Coque';

const TEXTES = {
  types: {
    titre: 'Types de business',
    sousTitre: "Proposés à la création d'un business, sur le web et l'application mobile.",
    un: 'type', nouveau: 'Nouveau type', ajoute: 'Type ajouté', modifie: 'Type enregistré', supprime: 'Type supprimé', masque: "n'est plus proposé", propose: 'est de nouveau proposé', exemple: 'Ex. Pharmacie', icone: Tags,
  },
  villes: {
    titre: 'Villes',
    sousTitre: "Proposées à la création et à la modification d'un business.",
    un: 'ville', nouveau: 'Nouvelle ville', ajoute: 'Ville ajoutée', modifie: 'Ville enregistrée', supprime: 'Ville supprimée', masque: "n'est plus proposée", propose: 'est de nouveau proposée', exemple: 'Ex. Koudougou', icone: MapPin,
  },
};

export default function Referentiel({ genre }) {
  const t = TEXTES[genre];
  const service = admin[genre];
  const notifier = useToast();
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(service.lister, [genre]);
  const [recherche, setRecherche] = useState('');
  const [edition, setEdition] = useState(null); // {} pour un ajout, l'élément pour une modification
  const [enCours, setEnCours] = useState(null);

  const lignes = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return (donnees || []).filter((r) => !q || r.nom.toLowerCase().includes(q));
  }, [donnees, recherche]);
  const actifs = (donnees || []).filter((r) => r.actif).length;

  const remplacer = (r) => setDonnees((l) => l.map((x) => (x.id === r.id ? r : x)));

  const basculer = async (r) => {
    setEnCours(r.id);
    try {
      remplacer(await service.modifier(r.id, { nom: r.nom, actif: !r.actif }));
      notifier(`« ${r.nom} » ${r.actif ? t.masque : t.propose}.`);
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnCours(null);
    }
  };

  const supprimer = async (r) => {
    const ok = await confirmer({
      titre: `Supprimer « ${r.nom} » ?`, texte: 'Cette action est définitive.', action: 'Supprimer', danger: true,
    });
    if (!ok) return;
    setEnCours(r.id);
    try {
      await service.supprimer(r.id);
      setDonnees((l) => l.filter((x) => x.id !== r.id));
      notifier(`${t.supprime} : ${r.nom}.`);
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnCours(null);
    }
  };

  return (
    <>
      <EnTete titre={t.titre} sousTitre={t.sousTitre}>
        <Bouton icone={Plus} onClick={() => setEdition({})}>{t.nouveau}</Bouton>
      </EnTete>

      {chargement && !donnees ? <Chargement /> : erreur ? <Erreur message={erreur} onReessayer={recharger} /> : (
        <Carte>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
            <Recherche valeur={recherche} onChange={setRecherche} placeholder={t.un === 'ville' ? 'Rechercher une ville…' : 'Rechercher un type…'} className="w-full sm:w-72" />
            <p className="text-sm text-muted">{actifs} proposé{genre === 'villes' ? 'e' : ''}{actifs > 1 ? 's' : ''} sur {donnees.length}</p>
          </div>
          {lignes.length === 0 ? (
            <Vide icone={t.icone} titre={recherche ? 'Aucun résultat' : `Aucun ${t.un} pour l'instant`}
              action={!recherche && <Bouton icone={Plus} onClick={() => setEdition({})}>{t.nouveau}</Bouton>} />
          ) : (
            <ul className="divide-y divide-line">
              {lignes.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className={`font-semibold ${r.actif ? 'text-ink' : 'text-muted line-through decoration-1'}`}>{r.nom}</p>
                    <p className="text-xs text-muted">{r.utilisations === 0 ? 'Aucun business' : `${r.utilisations} business`}</p>
                  </div>
                  <Pastille ton={r.actif ? 'ok' : 'neutre'}>{r.actif ? 'Proposé' : 'Masqué'}{genre === 'villes' ? 'e' : ''}</Pastille>
                  <div className="flex items-center gap-1">
                    <Bouton petit variante="secondaire" chargement={enCours === r.id} onClick={() => basculer(r)}>
                      {r.actif ? 'Masquer' : 'Proposer'}
                    </Bouton>
                    <Bouton petit variante="fantome" icone={Pencil} aria-label={`Renommer ${r.nom}`} onClick={() => setEdition(r)} />
                    <Bouton petit variante="fantome" icone={Trash2} aria-label={`Supprimer ${r.nom}`} disabled={r.utilisations > 0 || enCours === r.id}
                      title={r.utilisations > 0 ? 'Utilisé par des business : masquez-le plutôt.' : undefined}
                      onClick={() => supprimer(r)} className="text-red-700" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Carte>
      )}

      <FormReferentiel genre={genre} element={edition} onFermer={() => setEdition(null)}
        onEnregistre={(r, nouveau) => {
          if (nouveau) setDonnees((l) => [...l, r].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')));
          else remplacer(r);
          setEdition(null);
          notifier(`${nouveau ? t.ajoute : t.modifie} : ${r.nom}.`);
        }} />
      {fenetreConfirmation}
    </>
  );
}

function FormReferentiel({ genre, element, onFermer, onEnregistre }) {
  const t = TEXTES[genre];
  const nouveau = !element?.id;
  const [nom, setNom] = useState('');
  const [ouvertPour, setOuvertPour] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');

  // Réinitialise le formulaire à chaque ouverture
  if (element && ouvertPour !== element) {
    setOuvertPour(element);
    setNom(element.nom || '');
    setErreur('');
  }

  const enregistrer = async (e) => {
    e?.preventDefault();
    if (!nom.trim()) return setErreur('Le nom est obligatoire.');
    setChargement(true);
    setErreur('');
    try {
      const r = nouveau
        ? await admin[genre].creer({ nom: nom.trim(), actif: true })
        : await admin[genre].modifier(element.id, { nom: nom.trim(), actif: element.actif });
      onEnregistre(r, nouveau);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={!!element} onFermer={onFermer} titre={nouveau ? t.nouveau : `Renommer « ${element?.nom} »`}
      sousTitre={!nouveau && element?.utilisations > 0 ? `Le nouveau nom s'appliquera aux ${element.utilisations} business concernés.` : undefined}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton chargement={chargement} onClick={enregistrer}>{nouveau ? 'Ajouter' : 'Enregistrer'}</Bouton>
      </>}>
      <form onSubmit={enregistrer} className="space-y-4" noValidate>
        <Erreur message={erreur} />
        <Champ label="Nom">
          <Saisie value={nom} onChange={(e) => setNom(e.target.value)} placeholder={t.exemple} maxLength={80} />
        </Champ>
      </form>
    </Fenetre>
  );
}
