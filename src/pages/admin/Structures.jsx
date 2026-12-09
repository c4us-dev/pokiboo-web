import { useMemo, useState } from 'react';
import { Ban, Building2, Gem, Phone, RotateCcw, Users } from 'lucide-react';
import { admin } from '../../lib/admin';
import { isoJour, jour, nombre } from '../../lib/format';
import { useToast } from '../../ui/toast';
import { Bouton, Carte, Champ, Chargement, Erreur, Fenetre, Liste, Pastille, Recherche, Saisie, Vide, Zone, useDonnees } from '../../ui/kit';
import { EnTete } from '../../ui/Coque';
import { Indicateur } from '../Ventes';

const expire = (s) => !!s.finAbonnement && new Date(s.finAbonnement) < new Date();

/** Statut affiché : la suspension par la plateforme prime sur le reste. */
function statut(s) {
  if (s.supprimee) return { cle: 'supprimes', libelle: 'Supprimé', ton: 'neutre' };
  if (s.suspendue) return { cle: 'suspendus', libelle: 'Suspendu', ton: 'danger' };
  if (!s.active) return { cle: 'inactifs', libelle: 'Désactivé par le propriétaire', ton: 'neutre' };
  if (expire(s)) return { cle: 'expires', libelle: 'Abonnement expiré', ton: 'attention' };
  return { cle: 'actifs', libelle: 'Actif', ton: 'ok' };
}

const FILTRES = [
  ['tous', 'Tous'],
  ['actifs', 'Actifs'],
  ['expires', 'Abonnement expiré'],
  ['suspendus', 'Suspendus'],
  ['inactifs', 'Désactivés'],
  ['supprimes', 'Supprimés'],
];

export default function Structures() {
  const notifier = useToast();
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(admin.structures.lister, []);
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState('tous');
  const [suspension, setSuspension] = useState(null);
  const [changementPlan, setChangementPlan] = useState(null);
  const [enCours, setEnCours] = useState(null);

  const tous = useMemo(() => (donnees || []).map((s) => ({ ...s, statut: statut(s) })), [donnees]);
  const compte = (cle) => tous.filter((s) => s.statut.cle === cle).length;
  const lignes = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return tous.filter((s) => {
      if (filtre === 'tous' ? s.statut.cle === 'supprimes' : s.statut.cle !== filtre) return false;
      if (!q) return true;
      return [s.nom, s.code, s.proprietaire, s.telephoneProprietaire, s.telephone, s.ville, s.type]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [tous, recherche, filtre]);

  const remplacer = (s) => setDonnees((l) => l.map((x) => (x.id === s.id ? s : x)));

  const reactiver = async (s) => {
    setEnCours(s.id);
    try {
      remplacer(await admin.structures.suspendre(s.id, false));
      notifier(`${s.nom} est réactivé.`);
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnCours(null);
    }
  };

  return (
    <>
      <EnTete titre="Business" sousTitre="Tous les business créés sur Pokiboo, leur plan et leur statut." />

      {chargement && !donnees ? <Chargement /> : erreur ? <Erreur message={erreur} onReessayer={recharger} /> : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Indicateur libelle="Business" valeur={nombre(tous.length - compte('supprimes'))} detail={`${compte('supprimes')} supprimé(s) en plus`} />
            <Indicateur libelle="Actifs" valeur={nombre(compte('actifs'))} ton="ok" />
            <Indicateur libelle="Abonnement expiré" valeur={nombre(compte('expires'))} ton="attention" />
            <Indicateur libelle="Suspendus" valeur={nombre(compte('suspendus'))} ton="danger" />
          </div>

          <Carte>
            <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
              <Recherche valeur={recherche} onChange={setRecherche} placeholder="Nom, code, propriétaire, téléphone…" className="w-full sm:w-80" />
              <div className="flex flex-wrap gap-1.5">
                {FILTRES.map(([cle, libelle]) => (
                  <button key={cle} type="button" onClick={() => setFiltre(cle)}
                    className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors ${filtre === cle ? 'bg-ink text-white' : 'bg-canvas text-muted hover:text-ink'}`}>
                    {libelle}
                  </button>
                ))}
              </div>
            </div>

            {lignes.length === 0 ? (
              <Vide icone={Building2} titre="Aucun business" texte={recherche ? 'Aucun résultat pour cette recherche.' : 'Aucun business dans cette catégorie.'} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-sm">
                  <thead className="bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-3">Business</th>
                      <th className="px-4 py-3">Propriétaire</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Statut</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {lignes.map((s) => (
                      <tr key={s.id} className="align-top">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink">{s.nom}</p>
                          <p className="text-xs text-muted">{[s.code, s.type, s.ville].filter(Boolean).join(' · ')}</p>
                          <p className="text-xs text-muted">Créé le {jour(s.creeLe)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium">{s.proprietaire || '—'}</p>
                          {(s.telephoneProprietaire || s.telephone) && (
                            <p className="flex items-center gap-1 text-xs text-muted"><Phone size={12} />{s.telephoneProprietaire || s.telephone}</p>
                          )}
                          <p className="flex items-center gap-1 text-xs text-muted"><Users size={12} />{s.membres} membre{s.membres > 1 ? 's' : ''}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{s.plan || '—'}</p>
                          <p className={`text-xs ${expire(s) ? 'font-semibold text-amber-700' : 'text-muted'}`}>
                            {s.finAbonnement ? `${expire(s) ? 'Expiré le' : "Jusqu'au"} ${jour(s.finAbonnement)}` : 'Sans échéance'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <Pastille ton={s.statut.ton}>{s.statut.libelle}</Pastille>
                          {s.suspendue && s.motifSuspension && <p className="mt-1 max-w-[220px] text-xs text-muted">{s.motifSuspension}</p>}
                        </td>
                        <td className="px-4 py-3">
                          {!s.supprimee && (
                            <div className="flex justify-end gap-1.5">
                              <Bouton petit variante="secondaire" icone={Gem} onClick={() => setChangementPlan(s)}>Plan</Bouton>
                              {s.suspendue ? (
                                <Bouton petit variante="secondaire" icone={RotateCcw} chargement={enCours === s.id} onClick={() => reactiver(s)}>Réactiver</Bouton>
                              ) : (
                                <Bouton petit variante="danger" icone={Ban} onClick={() => setSuspension(s)}>Suspendre</Bouton>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Carte>
        </>
      )}

      <Suspension structure={suspension} onFermer={() => setSuspension(null)}
        onFait={(s) => {
          remplacer(s);
          setSuspension(null);
          notifier(`${s.nom} est suspendu.`);
        }} />
      <ChangementPlan structure={changementPlan} onFermer={() => setChangementPlan(null)}
        onFait={(s) => {
          remplacer(s);
          setChangementPlan(null);
          notifier(`${s.nom} passe au plan ${s.plan}.`);
        }} />
    </>
  );
}

function Suspension({ structure: s, onFermer, onFait }) {
  const [motif, setMotif] = useState('');
  const [pour, setPour] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  if (s && pour !== s) {
    setPour(s);
    setMotif('');
    setErreur('');
  }

  const suspendre = async () => {
    setChargement(true);
    setErreur('');
    try {
      onFait(await admin.structures.suspendre(s.id, true, motif.trim() || null));
    } catch (e) {
      setErreur(e.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={!!s} onFermer={onFermer} titre={`Suspendre ${s?.nom || ''} ?`}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton variante="danger" icone={Ban} chargement={chargement} onClick={suspendre}>Suspendre</Bouton>
      </>}>
      <div className="space-y-4">
        <Erreur message={erreur} />
        <p className="text-sm text-muted">
          Le business n'est plus utilisable, sur le web comme sur l'application mobile. Le propriétaire ne peut pas le réactiver lui-même.
          Ses données sont conservées : vous pourrez le réactiver à tout moment.
        </p>
        <Champ label="Motif" aide="Facultatif. Visible ici uniquement.">
          <Zone value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={300} placeholder="Ex. Abonnement impayé" />
        </Champ>
      </div>
    </Fenetre>
  );
}

function ChangementPlan({ structure: s, onFermer, onFait }) {
  const { donnees: plans } = useDonnees(admin.plans.lister, []);
  const [plan, setPlan] = useState('');
  const [fin, setFin] = useState('');
  const [pour, setPour] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  if (s && pour !== s) {
    setPour(s);
    setPlan(s.plan || '');
    setFin('');
    setErreur('');
  }
  const choix = (plans || []).filter((p) => p.actif || p.nom === s?.plan);
  const choisi = choix.find((p) => p.nom === plan);

  const valider = async () => {
    if (!plan) return setErreur('Choisissez un plan.');
    setChargement(true);
    setErreur('');
    try {
      onFait(await admin.structures.changerPlan(s.id, plan, fin || null));
    } catch (e) {
      setErreur(e.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={!!s} onFermer={onFermer} titre={`Plan de ${s?.nom || ''}`}
      sousTitre={s?.finAbonnement ? `Actuellement ${s.plan || 'sans plan'}, jusqu'au ${jour(s.finAbonnement)}.` : undefined}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton chargement={chargement} onClick={valider}>Appliquer</Bouton>
      </>}>
      <div className="space-y-4">
        <Erreur message={erreur} />
        <Champ label="Plan">
          <Liste value={plan} onChange={(e) => setPlan(e.target.value)}>
            <option value="" disabled>Choisir…</option>
            {choix.map((p) => <option key={p.id} value={p.nom}>{p.nom}{p.joursSouscription ? ` · ${p.joursSouscription} jours` : ''}</option>)}
          </Liste>
        </Champ>
        <Champ label="Fin de l'abonnement"
          aide={fin ? "L'abonnement prendra fin à cette date."
            : `Laissez vide pour ajouter ${choisi?.joursSouscription ?? 'les'} jours du plan (à la date de fin actuelle si elle n'est pas passée).`}>
          <Saisie type="date" min={isoJour()} value={fin} onChange={(e) => setFin(e.target.value)} />
        </Champ>
        <p className="text-xs text-muted">Les limites et options du plan choisi s'appliquent immédiatement au business.</p>
      </div>
    </Fenetre>
  );
}
