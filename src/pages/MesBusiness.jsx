import { useMemo, useState } from 'react';
import { Building2, MapPin, Plus, Store } from 'lucide-react';
import { business } from '../lib/services';
import { structure } from '../lib/modeles';
import { entrepriseACreer, session, peut, pageDAccueil } from '../lib/session';
import { aller } from '../lib/router';
import { jour } from '../lib/format';
import { deconnecter } from '../ui/Coque';
import { useToast } from '../ui/toast';
import { Bouton, Carte, Chargement, Champ, ChoixPhoto, Erreur, Fenetre, Liste, Pastille, Saisie, Vide, Vignette, Zone, useConfirmation, useDonnees } from '../ui/kit';

export default function MesBusiness() {
  const s = session.get();
  const notifier = useToast();
  const { donnees, chargement, erreur, recharger } = useDonnees(() => business.duUtilisateur(s.id), [s.id]);
  // Venu de l'inscription avec un numéro déjà connu : la création s'ouvre directement
  const [creation, setCreation] = useState(() => entrepriseACreer.prendre());
  const liste = useMemo(
    () => (donnees || []).map(structure).filter((b) => b.id && !b.supprime).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    [donnees],
  );
  // Tout compte peut créer son business (un employé ailleurs aussi). Le gérer (désactiver…) dépend de
  // son profil dans CE business : une même personne peut être Administrateur ici et Vente là.
  const gere = (b) => (Array.isArray(b.mesDroits) ? b.mesDroits.includes('BUSINESS') : peut('BUSINESS', s));
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const [enCours, setEnCours] = useState('');

  const basculer = async (b) => {
    const ok = await confirmer(b.actif
      ? { titre: `Désactiver « ${b.nom} » ?`, texte: "Le business ne pourra plus être ouvert pour vendre, sur le web comme sur le mobile, jusqu'à sa réactivation. Ses données sont conservées.", action: 'Désactiver', danger: true }
      : { titre: `Réactiver « ${b.nom} » ?`, texte: 'Le business pourra de nouveau être ouvert pour vendre.', action: 'Réactiver' });
    if (!ok) return;
    setEnCours(b.id);
    try {
      await business.activer(b.id, !b.actif);
      notifier(b.actif ? `${b.nom} est désactivé.` : `${b.nom} est réactivé.`);
      recharger();
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnCours('');
    }
  };

  const ouvrir = (b) => {
    if (b.suspendu) return notifier(`${b.nom} a été suspendu par Pokiboo. Contactez le support pour le réactiver.`, 'erreur');
    if (!b.actif) return notifier(gere(b) ? `${b.nom} est désactivé. Utilisez « Réactiver » pour l'ouvrir.` : `${b.nom} est désactivé. Contactez votre responsable.`, 'erreur');
    session.choisirBusiness(b);
    aller(pageDAccueil());
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2.5">
            <img src="/pokiboo.png" alt="" className="h-9 w-9 rounded-xl" />
            <span className="text-lg font-extrabold tracking-tight">Pokiboo</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted sm:inline">{s.nom}</span>
            <Bouton variante="secondaire" petit onClick={deconnecter}>Déconnexion</Bouton>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Bonjour {s.nom.split(' ')[0]} 👋</h1>
            <p className="mt-1 text-sm text-muted">Choisissez le business à ouvrir.</p>
          </div>
          <Bouton icone={Plus} onClick={() => setCreation(true)}>Nouveau business</Bouton>
        </div>

        <Erreur message={erreur} onReessayer={recharger} />
        {chargement && !donnees ? <Chargement /> : liste.length === 0 ? (
          <Carte>
            <Vide icone={Store} titre="Aucun business pour le moment"
              texte="Créez votre boutique pour commencer à vendre, ou demandez à votre responsable de vous ajouter à son business."
              action={<Bouton icone={Plus} onClick={() => setCreation(true)}>Créer mon business</Bouton>} />
          </Carte>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {liste.map((b) => (
              <div key={b.id} className={`group flex flex-col rounded-2xl border border-line bg-white transition hover:border-brand hover:shadow-md ${b.actif && !b.suspendu ? '' : 'opacity-80'}`}>
              <button type="button" onClick={() => ouvrir(b)} className="flex flex-1 flex-col p-4 text-left">
                <div className="flex items-center gap-3">
                  <Vignette src={b.photo} icone={Building2} className="h-14 w-14" taille={24} />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink group-hover:text-brand-dark">{b.nom}</p>
                    {b.ville && <p className="mt-0.5 flex items-center gap-1 text-sm text-muted"><MapPin size={13} />{b.ville}</p>}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {b.plan && <Pastille ton="marque">Plan {b.plan}</Pastille>}
                  {b.suspendu ? <Pastille ton="danger">Suspendu par Pokiboo</Pastille> : !b.actif && <Pastille>Désactivé</Pastille>}
                  {b.finAbonnement && <Pastille>Jusqu'au {jour(b.finAbonnement)}</Pastille>}
                </div>
              </button>
              {gere(b) && !b.suspendu && (
                <div className="flex justify-end border-t border-line px-4 py-2">
                  <Bouton variante="secondaire" petit chargement={enCours === b.id} onClick={() => basculer(b)}
                    className={b.actif ? 'text-red-700' : ''}>
                    {b.actif ? 'Désactiver' : 'Réactiver'}
                  </Bouton>
                </div>
              )}
              </div>
            ))}
          </div>
        )}
      </main>

      {fenetreConfirmation}
      <NouveauBusiness ouverte={creation} onFermer={() => setCreation(false)} onCree={(b) => { recharger(); ouvrir(b); }} />
    </div>
  );
}

function NouveauBusiness({ ouverte, onFermer, onCree }) {
  const notifier = useToast();
  const ref = useDonnees(async () => {
    if (!ouverte) return null;
    const [types, villes, plans] = await Promise.all([business.types(), business.villes(), business.plans()]);
    return {
      types: types.filter((t) => (t.active ?? t.isActive ?? true) !== false),
      villes: villes.filter((v) => (v.active ?? v.isActive ?? true) !== false),
      plans: plans.filter((p) => p.isActive !== false).sort((a, b) => (a.priorite ?? 0) - (b.priorite ?? 0)),
    };
  }, [ouverte]);
  const vierge = { nom: '', type: '', ville: '', plan: '', description: '', horaires: '', rue: '', telephone: '' };
  const [f, setF] = useState(vierge);
  const [photo, setPhoto] = useState(null);
  const [erreurs, setErreurs] = useState({});
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const maj = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const plans = ref.donnees?.plans || [];
  const planChoisi = f.plan || plans[0]?.name || '';

  const fermer = () => {
    setF(vierge);
    setPhoto(null);
    setErreurs({});
    setErreur('');
    onFermer();
  };

  const creer = async (e) => {
    e.preventDefault();
    const err = {};
    if (f.nom.trim().length < 2) err.nom = 'Indiquez le nom du business.';
    if (!f.type) err.type = 'Choisissez un type.';
    if (!f.ville) err.ville = 'Choisissez une ville.';
    setErreurs(err);
    if (Object.keys(err).length) return;
    setChargement(true);
    setErreur('');
    try {
      if (await business.nomPris(f.nom)) {
        setErreurs({ nom: 'Ce nom est déjà utilisé par un autre business.' });
        return;
      }
      const userId = session.get().id;
      const cree = await business.creer(userId, {
        nomStructure: f.nom.trim(),
        typeStructure: f.type,
        villeStructure: f.ville,
        paysStructure: 'Burkina Faso',
        descriptionStructure: f.description.trim(),
        disponibiliteStructure: f.horaires.trim(),
        rueStructure: f.rue.trim(),
        phone1Structure: f.telephone.trim(),
        planStructure: planChoisi,
      });
      let b = structure(cree);
      if (photo && b.id) {
        try {
          await business.photo(b.id, photo);
          // La relecture ne porte pas le profil du créateur dans ce business : on garde celui de la création
          b = { ...structure(await business.lire(b.id)), monProfil: b.monProfil, mesDroits: b.mesDroits };
        } catch {
          notifier("Business créé, mais la photo n'a pas pu être envoyée.", 'erreur');
        }
      }
      notifier('Business créé ✅');
      fermer();
      onCree(b);
    } catch (err2) {
      setErreur(err2.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={ouverte} onFermer={fermer} large titre="Nouveau business" sousTitre="Vous pourrez modifier ces informations plus tard dans Réglages."
      pied={<>
        <Bouton variante="secondaire" onClick={fermer}>Annuler</Bouton>
        <Bouton type="submit" form="form-business" chargement={chargement}>Créer le business</Bouton>
      </>}>
      {ref.chargement ? <Chargement /> : (
        <form id="form-business" onSubmit={creer} className="space-y-4" noValidate>
          <Erreur message={erreur || ref.erreur} />
          <ChoixPhoto fichier={photo} onChange={setPhoto} libelle="Logo ou photo de la boutique" />
          <Champ label="Nom du business" erreur={erreurs.nom}>
            <Saisie value={f.nom} onChange={maj('nom')} placeholder="Ex. Boutique Wendkouni" />
          </Champ>
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ label="Type" erreur={erreurs.type}>
              <Liste value={f.type} onChange={maj('type')}>
                <option value="">Choisir…</option>
                {(ref.donnees?.types || []).map((t) => <option key={t.id} value={t.id}>{t.nomType}</option>)}
              </Liste>
            </Champ>
            <Champ label="Ville" erreur={erreurs.ville}>
              <Liste value={f.ville} onChange={maj('ville')}>
                <option value="">Choisir…</option>
                {(ref.donnees?.villes || []).map((v) => <option key={v.id} value={v.nomVille}>{v.nomVille}</option>)}
              </Liste>
            </Champ>
            <Champ label="Quartier / rue"><Saisie value={f.rue} onChange={maj('rue')} /></Champ>
            <Champ label="Téléphone de la boutique"><Saisie type="tel" value={f.telephone} onChange={maj('telephone')} /></Champ>
          </div>
          <Champ label="Horaires" aide="Ex. Lun–Sam, 8h–20h"><Saisie value={f.horaires} onChange={maj('horaires')} /></Champ>
          <Champ label="Description"><Zone value={f.description} onChange={maj('description')} /></Champ>
          {plans.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Plan</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {plans.map((p) => (
                  <label key={p.id} className={`cursor-pointer rounded-xl border p-3 text-sm ${planChoisi === p.name ? 'border-brand bg-brand-soft' : 'border-line hover:bg-canvas'}`}>
                    <input type="radio" name="plan" className="sr-only" checked={planChoisi === p.name} onChange={() => setF({ ...f, plan: p.name })} />
                    <span className="block font-bold">{p.name}</span>
                    <span className="block text-muted">{p.price}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </form>
      )}
    </Fenetre>
  );
}
