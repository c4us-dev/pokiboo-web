import { useEffect, useState } from 'react';
import { Check, KeyRound, Store, UserRound, Wallet } from 'lucide-react';
import { business, collecteClient, comptes } from '../lib/services';
import { structure } from '../lib/modeles';
import { jour } from '../lib/format';
import { session, peut } from '../lib/session';
import { EnTete } from '../ui/Coque';
import LogoPaiement from '../ui/LogoPaiement';
import { apiModesPaiement, useModesPaiement } from '../lib/modesPaiement';
import { useToast } from '../ui/toast';
import { Bouton, Carte, Chargement, Champ, ChoixPhoto, Erreur, Liste, Pastille, Saisie, SaisiePin, Zone, useDonnees } from '../ui/kit';

export default function Reglages({ biz }) {
  return (
    <>
      <EnTete titre="Réglages" sousTitre={biz.nom} />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {peut('REGLAGES') ? <InfosBusiness biz={biz} /> : (
            <Carte className="p-5 text-sm text-muted">Seuls les administrateurs peuvent modifier les informations du business.</Carte>
          )}
          <ModesPaiement biz={biz} modifiable={peut('MODES_PAIEMENT')} />
          <InfosClients biz={biz} modifiable={peut('INFOS_CLIENTS')} />
        </div>
        <div className="space-y-6">
          <Abonnement biz={biz} />
          <ChangerPin />
        </div>
      </div>
    </>
  );
}

function InfosBusiness({ biz }) {
  const notifier = useToast();
  const ref = useDonnees(async () => {
    const [actuel, types, villes] = await Promise.all([business.lire(biz.id), business.types(), business.villes()]);
    return { actuel, types, villes };
  }, [biz.id]);
  const [f, setF] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');

  if (ref.chargement && !ref.donnees) return <Carte><Chargement /></Carte>;
  if (!ref.donnees) return <Erreur message={ref.erreur} onReessayer={ref.recharger} />;
  const a = ref.donnees.actuel || {};
  const v = f || {
    nom: a.nomStructure || '', type: a.typeStructure || '', ville: a.villeStructure || '', rue: a.rueStructure || '',
    horaires: a.disponibiliteStructure || '', description: a.descriptionStructure || '',
  };
  const maj = (k) => (e) => setF({ ...v, [k]: e.target.value });
  const actifs = (l) => l.filter((x) => (x.active ?? x.isActive ?? true) !== false);
  const types = actifs(ref.donnees.types);
  const villes = actifs(ref.donnees.villes);

  const enregistrer = async (e) => {
    e.preventDefault();
    if (v.nom.trim().length < 2) return setErreur('Indiquez le nom du business.');
    setChargement(true);
    setErreur('');
    try {
      if (v.nom.trim().toLowerCase() !== String(a.nomStructure || '').toLowerCase() && (await business.nomPris(v.nom))) {
        throw new Error('Ce nom est déjà utilisé par un autre business.');
      }
      // Seuls les champs connus du serveur : il refuse tout champ inattendu
      await business.modifier(biz.id, {
        nomStructure: v.nom.trim(), typeStructure: v.type, villeStructure: v.ville, rueStructure: v.rue.trim(),
        disponibiliteStructure: v.horaires.trim(), descriptionStructure: v.description.trim(),
      });
      if (photo) await business.photo(biz.id, photo);
      const nouveau = structure(await business.lire(biz.id));
      session.choisirBusiness(nouveau);
      notifier('Informations enregistrées.');
      setF(null);
      setPhoto(null);
      window.location.reload();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Carte className="p-5">
      <h2 className="mb-4 flex items-center gap-2 font-bold"><Store size={18} /> Informations du business</h2>
      <form onSubmit={enregistrer} className="space-y-4">
        <Erreur message={erreur} />
        <ChoixPhoto fichier={photo} urlActuelle={biz.photo} onChange={setPhoto} libelle="Logo ou photo" />
        <Champ label="Nom"><Saisie value={v.nom} onChange={maj('nom')} /></Champ>
        <div className="grid gap-4 sm:grid-cols-2">
          <Champ label="Type">
            <Liste value={v.type} onChange={maj('type')}>
              {!types.some((t) => t.id === v.type) && <option value={v.type}>{v.type ? 'Type actuel' : 'Choisir…'}</option>}
              {types.map((t) => <option key={t.id} value={t.id}>{t.nomType}</option>)}
            </Liste>
          </Champ>
          <Champ label="Ville">
            <Liste value={v.ville} onChange={maj('ville')}>
              {!villes.some((x) => x.nomVille === v.ville) && <option value={v.ville}>{v.ville || 'Choisir…'}</option>}
              {villes.map((x) => <option key={x.id} value={x.nomVille}>{x.nomVille}</option>)}
            </Liste>
          </Champ>
          <Champ label="Quartier / rue"><Saisie value={v.rue} onChange={maj('rue')} /></Champ>
          <Champ label="Horaires"><Saisie value={v.horaires} onChange={maj('horaires')} /></Champ>
        </div>
        <Champ label="Description"><Zone value={v.description} onChange={maj('description')} /></Champ>
        <div className="flex justify-end"><Bouton type="submit" chargement={chargement}>Enregistrer</Bouton></div>
      </form>
    </Carte>
  );
}

function Abonnement({ biz }) {
  const l = biz.limites;
  const lim = (n) => (n == null ? '—' : n >= 999 ? 'Illimité' : n);
  return (
    <Carte className="p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Abonnement</h2>
        <Pastille ton="marque">Plan {biz.plan || '—'}</Pastille>
      </div>
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-muted">Catégories</dt><dd className="font-semibold">{lim(l.categories)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted">Produits par catégorie</dt><dd className="font-semibold">{lim(l.produits)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted">Utilisateurs</dt><dd className="font-semibold">{lim(l.utilisateurs)}</dd></div>
        {biz.finAbonnement && <div className="flex justify-between"><dt className="text-muted">Valable jusqu'au</dt><dd className="font-semibold">{jour(biz.finAbonnement)}</dd></div>}
      </dl>
      <p className="mt-4 text-xs text-muted">
        Pour changer de plan, contactez-nous : <a className="font-semibold text-brand" href="mailto:support@c4uslabs.io">support@c4uslabs.io</a> ou WhatsApp +226 61 61 61 34.
      </p>
    </Carte>
  );
}

function ChangerPin() {
  const notifier = useToast();
  const [f, setF] = useState({ ancien: '', nouveau: '', confirmation: '' });
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const maj = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const valider = async (e) => {
    e.preventDefault();
    if (f.ancien.length !== 4 || f.nouveau.length !== 4) return setErreur('Les codes PIN contiennent 4 chiffres.');
    if (f.nouveau !== f.confirmation) return setErreur('Les deux nouveaux codes ne correspondent pas.');
    setChargement(true);
    setErreur('');
    try {
      const r = await comptes.changerPin(session.get().id, f.ancien, f.nouveau);
      // Nouveau PIN : les autres appareils sont déconnectés, celui-ci reçoit un jeton neuf
      if (r?.token) session.maj({ token: r.token, jetonLe: Date.now() });
      setF({ ancien: '', nouveau: '', confirmation: '' });
      notifier('Code PIN modifié.');
    } catch (err) {
      setErreur(err.status === 401 ? 'Code PIN actuel incorrect.' : err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Carte className="p-5">
      <h2 className="mb-4 flex items-center gap-2 font-bold"><KeyRound size={18} /> Mon code PIN</h2>
      <form onSubmit={valider} className="space-y-3">
        <Erreur message={erreur} />
        <Champ label="Code actuel"><SaisiePin value={f.ancien} onChange={maj('ancien')} /></Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Nouveau"><SaisiePin value={f.nouveau} onChange={maj('nouveau')} /></Champ>
          <Champ label="Confirmation"><SaisiePin value={f.confirmation} onChange={maj('confirmation')} /></Champ>
        </div>
        <Bouton type="submit" variante="sombre" chargement={chargement} className="w-full">Changer mon code</Bouton>
      </form>
    </Carte>
  );
}

function InfosClients({ biz, modifiable }) {
  const notifier = useToast();
  const { donnees: actif, chargement, erreur, recharger, setDonnees } = useDonnees(() => collecteClient.lire(biz.id), [biz.id]);
  const [envoi, setEnvoi] = useState(false);

  const basculer = async () => {
    setEnvoi(true);
    try {
      const nouveau = await collecteClient.definir(biz.id, !actif);
      setDonnees(nouveau);
      notifier(nouveau ? 'Le nom et le numéro du client seront demandés à chaque vente.' : 'Plus rien ne sera demandé au client.');
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Carte className="p-5">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-bold"><UserRound size={18} /> Infos des clients</h2>
          <p className="mt-1 text-sm text-muted">
            Activé : le nom et le numéro du client sont demandés à chaque vente (web et application).
            Désactivé : rien n'est demandé au client.
          </p>
        </div>
        {chargement && actif == null ? <Chargement /> : (
          <button type="button" role="switch" aria-checked={!!actif} aria-label="Demander les infos du client"
            disabled={!modifiable || envoi} onClick={basculer}
            className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition ${actif ? 'bg-brand' : 'bg-line'} ${!modifiable || envoi ? 'opacity-60' : 'cursor-pointer'}`}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${actif ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
        )}
      </div>
      {erreur && <div className="mt-3"><Erreur message={erreur} onReessayer={recharger} /></div>}
      {!modifiable && <p className="mt-2 text-xs text-muted">Seul un administrateur peut changer ce réglage.</p>}
    </Carte>
  );
}

function ModesPaiement({ biz, modifiable }) {
  const notifier = useToast();
  const { modes, chargement, erreur, recharger, setModes } = useModesPaiement(biz.id);
  const [choix, setChoix] = useState(null);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreurEnvoi, setErreurEnvoi] = useState('');

  // Repart de la liste du serveur à chaque rechargement
  useEffect(() => setChoix(new Set(modes.filter((m) => m.disponible).map((m) => m.id))), [modes]);
  if (!choix) return null;

  const modifie = modes.some((m) => m.disponible !== choix.has(m.id));
  const basculer = (id) => {
    const s = new Set(choix);
    if (s.has(id)) s.delete(id); else s.add(id);
    setChoix(s);
    setErreurEnvoi('');
  };

  const enregistrer = async () => {
    if (choix.size === 0) return setErreurEnvoi('Gardez au moins un mode de paiement.');
    setEnregistrement(true);
    setErreurEnvoi('');
    try {
      setModes(await apiModesPaiement.choisir(biz.id, [...choix]));
      notifier('Modes de paiement enregistrés.');
    } catch (e) {
      setErreurEnvoi(e.message);
    } finally {
      setEnregistrement(false);
    }
  };

  return (
    <Carte className="p-5">
      <h2 className="flex items-center gap-2 font-bold"><Wallet size={18} /> Modes de paiement acceptés</h2>
      <p className="mt-1 text-sm text-muted">
        {modifiable ? 'Cochez ceux que vos clients peuvent utiliser : seuls ceux-ci sont proposés à la caisse, sur le web et sur l’application.'
          : 'Proposés à la caisse. Seul un administrateur peut les modifier.'}
      </p>
      {erreur && !chargement && <div className="mt-3"><Erreur message={`Liste peut-être pas à jour : ${erreur}`} onReessayer={recharger} /></div>}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {modes.map((m) => {
          const coche = choix.has(m.id);
          return (
            <label key={m.id} className={`flex items-center gap-3 rounded-xl border p-3 transition ${
              coche ? 'border-brand bg-brand-soft/60' : 'border-line'} ${modifiable ? 'cursor-pointer hover:border-brand' : 'cursor-default'}`}>
              <input type="checkbox" className="sr-only" checked={coche} disabled={!modifiable} onChange={() => basculer(m.id)} />
              <LogoPaiement mode={m} className="h-10 w-12" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.nom}</span>
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${coche ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}>
                {coche && <Check size={14} strokeWidth={3} />}
              </span>
            </label>
          );
        })}
      </div>
      {modifiable && (
        <div className="mt-4 space-y-3">
          <Erreur message={erreurEnvoi} />
          <Bouton onClick={enregistrer} chargement={enregistrement} disabled={!modifie}>Enregistrer</Bouton>
        </div>
      )}
    </Carte>
  );
}
