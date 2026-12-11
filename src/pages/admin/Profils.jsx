import { useState } from 'react';
import { Crown, Pencil, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
import { admin } from '../../lib/admin';
import { useToast } from '../../ui/toast';
import { Bouton, Carte, Champ, Chargement, Erreur, Fenetre, Pastille, Saisie, Vide, useConfirmation, useDonnees } from '../../ui/kit';
import { EnTete } from '../../ui/Coque';

const parOrdre = (a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'fr');

/** Regroupe les fonctionnalités par thème, dans l'ordre du catalogue. */
const parGroupe = (fonctions) => fonctions.reduce((g, f) => {
  (g[f.groupe] ||= []).push(f);
  return g;
}, {});

export default function Profils() {
  const notifier = useToast();
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(
    async () => {
      const [profils, fonctions] = await Promise.all([admin.profils.lister(), admin.fonctionnalites()]);
      return { profils, fonctions };
    }, []);
  const [edition, setEdition] = useState(null); // {} : nouveau profil
  const [enCours, setEnCours] = useState(null);

  const profils = [...(donnees?.profils || [])].sort(parOrdre);
  const fonctions = donnees?.fonctions || [];
  const libelle = Object.fromEntries(fonctions.map((f) => [f.code, f.libelle]));
  const remplacer = (p) => setDonnees((d) => ({ ...d, profils: d.profils.map((x) => (x.id === p.id ? p : x)) }));

  const basculer = async (p) => {
    setEnCours(p.id);
    try {
      remplacer(await admin.profils.modifier(p.id, { nom: p.nom, description: p.description, actif: !p.actif }));
      notifier(p.actif ? `« ${p.nom} » n'est plus proposé pour les nouveaux membres.` : `« ${p.nom} » est de nouveau proposé.`);
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnCours(null);
    }
  };

  const supprimer = async (p) => {
    const ok = await confirmer({ titre: `Supprimer le profil « ${p.nom} » ?`, texte: 'Cette action est définitive.', action: 'Supprimer', danger: true });
    if (!ok) return;
    setEnCours(p.id);
    try {
      await admin.profils.supprimer(p.id);
      setDonnees((d) => ({ ...d, profils: d.profils.filter((x) => x.id !== p.id) }));
      notifier(`Profil supprimé : ${p.nom}.`);
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnCours(null);
    }
  };

  return (
    <>
      <EnTete titre="Profils et droits"
        sousTitre="Chaque utilisateur de l'app a un profil ; le web et le mobile ne lui montrent que les fonctionnalités cochées pour ce profil.">
        <Bouton icone={Plus} onClick={() => setEdition({})}>Nouveau profil</Bouton>
      </EnTete>

      {chargement && !donnees ? <Chargement /> : erreur ? <Erreur message={erreur} onReessayer={recharger} /> : profils.length === 0 ? (
        <Carte><Vide icone={ShieldCheck} titre="Aucun profil" action={<Bouton icone={Plus} onClick={() => setEdition({})}>Nouveau profil</Bouton>} /></Carte>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {profils.map((p) => (
            <Carte key={p.id} className="flex flex-col p-5">
              <div className="flex items-start gap-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${p.systeme ? 'bg-amber-50 text-amber-700' : 'bg-brand-soft text-brand'}`}>
                  {p.systeme ? <Crown size={20} /> : <ShieldCheck size={20} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`font-bold ${p.actif ? 'text-ink' : 'text-muted line-through decoration-1'}`}>{p.nom}</p>
                  {p.description && <p className="mt-0.5 text-sm text-muted">{p.description}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Bouton petit variante="fantome" icone={Pencil} aria-label={`Modifier ${p.nom}`} onClick={() => setEdition(p)} />
                  {!p.systeme && (
                    <Bouton petit variante="fantome" icone={Trash2} aria-label={`Supprimer ${p.nom}`} className="text-red-700"
                      disabled={p.utilisateurs > 0 || enCours === p.id}
                      title={p.utilisateurs > 0 ? 'Attribué à des utilisateurs : désactivez-le plutôt.' : undefined}
                      onClick={() => supprimer(p)} />
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {p.systeme && <Pastille ton="attention">Propriétaire · protégé</Pastille>}
                {!p.systeme && <Pastille ton={p.actif ? 'ok' : 'neutre'}>{p.actif ? 'Proposé' : 'Désactivé'}</Pastille>}
                <Pastille><Users size={12} className="mr-1 inline" />{p.utilisateurs} utilisateur{p.utilisateurs > 1 ? 's' : ''}</Pastille>
                <Pastille ton="marque">{p.fonctionnalites.length} / {fonctions.length} fonctionnalités</Pastille>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.fonctionnalites.length === 0
                  ? <span className="text-sm text-muted">Aucune fonctionnalité.</span>
                  : p.fonctionnalites.map((c) => <span key={c} className="rounded-lg border border-line px-2 py-0.5 text-xs text-ink">{libelle[c] || c}</span>)}
              </div>

              {!p.systeme && (
                <div className="mt-auto flex justify-end pt-4">
                  <Bouton petit variante="secondaire" chargement={enCours === p.id} onClick={() => basculer(p)}>
                    {p.actif ? 'Désactiver' : 'Réactiver'}
                  </Bouton>
                </div>
              )}
            </Carte>
          ))}
        </div>
      )}

      <FormProfil element={edition} fonctions={fonctions} onFermer={() => setEdition(null)}
        onEnregistre={(p, nouveau) => {
          setDonnees((d) => ({ ...d, profils: nouveau ? [...d.profils, p] : d.profils.map((x) => (x.id === p.id ? p : x)) }));
          setEdition(null);
          notifier(`${nouveau ? 'Profil créé' : 'Profil enregistré'} : ${p.nom}.`);
        }} />
      {fenetreConfirmation}
    </>
  );
}

function FormProfil({ element, fonctions, onFermer, onEnregistre }) {
  const nouveau = !element?.id;
  const systeme = !!element?.systeme;
  const [f, setF] = useState({ nom: '', description: '', droits: [] });
  const [ouvertPour, setOuvertPour] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');

  if (element && ouvertPour !== element) {
    setOuvertPour(element);
    setF({ nom: element.nom || '', description: element.description || '', droits: element.fonctionnalites || [] });
    setErreur('');
  }

  const coche = (code) => setF((x) => ({ ...x, droits: x.droits.includes(code) ? x.droits.filter((c) => c !== code) : [...x.droits, code] }));
  const groupes = parGroupe(fonctions);
  const toutGroupe = (liste, oui) => setF((x) => {
    const codes = liste.map((l) => l.code);
    return { ...x, droits: oui ? [...new Set([...x.droits, ...codes])] : x.droits.filter((c) => !codes.includes(c)) };
  });

  const enregistrer = async (e) => {
    e?.preventDefault();
    if (!f.nom.trim()) return setErreur('Le nom est obligatoire.');
    setChargement(true);
    setErreur('');
    try {
      const corps = { nom: f.nom.trim(), description: f.description.trim(), fonctionnalites: f.droits };
      const p = nouveau
        ? await admin.profils.creer({ ...corps, actif: true })
        : await admin.profils.modifier(element.id, { ...corps, actif: element.actif, ordre: element.ordre });
      onEnregistre(p, nouveau);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={!!element} onFermer={onFermer} large
      titre={nouveau ? 'Nouveau profil' : `Modifier « ${element?.nom} »`}
      sousTitre={systeme
        ? "Profil du propriétaire d'un business : il garde toujours toutes les fonctionnalités."
        : !nouveau && element?.utilisateurs > 0
          ? `Les ${element.utilisateurs} utilisateur(s) de ce profil reçoivent les changements à leur prochaine ouverture de l'app.`
          : undefined}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton chargement={chargement} onClick={enregistrer}>{nouveau ? 'Créer le profil' : 'Enregistrer'}</Bouton>
      </>}>
      <form onSubmit={enregistrer} className="space-y-5" noValidate>
        <Erreur message={erreur} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Champ label="Nom" aide={systeme ? 'Nom fixe.' : 'Affiché dans l’équipe du business.'}>
            <Saisie value={f.nom} disabled={systeme} maxLength={40} placeholder="Ex. Caissier"
              onChange={(e) => setF({ ...f, nom: e.target.value })} />
          </Champ>
          <Champ label="Description" aide="Aide le commerçant à choisir le bon profil.">
            <Saisie value={f.description} maxLength={300} placeholder="Ex. Encaisse les ventes, sans annulation."
              onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Champ>
        </div>

        <div className="space-y-4">
          {Object.entries(groupes).map(([groupe, liste]) => {
            const tous = liste.every((l) => f.droits.includes(l.code));
            return (
              <fieldset key={groupe} className="rounded-xl border border-line p-3">
                <legend className="flex w-full items-center justify-between px-1 text-sm font-semibold">
                  <span>{groupe}</span>
                  {!systeme && (
                    <button type="button" onClick={() => toutGroupe(liste, !tous)} className="text-xs font-semibold text-brand hover:underline">
                      {tous ? 'Tout décocher' : 'Tout cocher'}
                    </button>
                  )}
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {liste.map((fn) => {
                    const actif = systeme || f.droits.includes(fn.code);
                    return (
                      <label key={fn.code} className={`flex items-start gap-3 rounded-lg p-2 ${systeme ? '' : 'cursor-pointer hover:bg-canvas'} ${actif ? 'bg-brand-soft/40' : ''}`}>
                        <input type="checkbox" checked={actif} disabled={systeme} onChange={() => coche(fn.code)} className="mt-1 accent-[#e0590b]" />
                        <span>
                          <span className="block text-sm font-semibold text-ink">{fn.libelle}</span>
                          <span className="text-xs text-muted">{fn.description}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
      </form>
    </Fenetre>
  );
}
