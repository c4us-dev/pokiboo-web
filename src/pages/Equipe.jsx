import { useState } from 'react';
import { Copy, MessageCircle, UserPlus, Users } from 'lucide-react';
import { comptes, profils } from '../lib/services';
import { utilisateur } from '../lib/modeles';
import { fcfa, lireNombre } from '../lib/format';
import { session, estProprietaire } from '../lib/session';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import { Bouton, Carte, Chargement, Champ, Erreur, Fenetre, Pastille, Saisie, Vide, useConfirmation, useDonnees, Avatar } from '../ui/kit';

/** Profils proposés par Pokiboo (gérés par le super-admin), avec leur description. */
function ChoixProfil({ valeur, onChange }) {
  const { donnees, chargement, erreur, recharger } = useDonnees(profils.assignables, []);
  const liste = donnees || [];
  if (chargement && !donnees) return <Chargement />;
  if (erreur) return <Erreur message={erreur} onReessayer={recharger} />;
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">Profil</legend>
      <div className="space-y-2">
        {liste.map((p) => (
          <label key={p.nom} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${valeur === p.nom ? 'border-brand bg-brand-soft' : 'border-line hover:bg-canvas'}`}>
            <input type="radio" name="profil" checked={valeur === p.nom} onChange={() => onChange(p.nom)} className="mt-1 accent-[#e0590b]" />
            <span>
              <span className="block text-sm font-semibold">{p.nom}</span>
              {p.description && <span className="text-xs text-muted">{p.description}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function Equipe({ biz }) {
  const notifier = useToast();
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const moi = session.get();
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(async () => (await comptes.equipe(biz.id)).map(utilisateur), [biz.id]);
  const [ajout, setAjout] = useState(false);
  const [acces, setAcces] = useState(null);
  const [changement, setChangement] = useState(null); // membre dont on change le profil
  const liste = [...(donnees || [])].sort((a, b) => Number(b.actif) - Number(a.actif) || a.nom.localeCompare(b.nom, 'fr'));

  const basculer = async (u) => {
    if (u.actif && !(await confirmer({ titre: `Désactiver ${u.nom} ?`, texte: `Cette personne n'aura plus accès à « ${biz.nom} » (ses autres business ne changent pas). Vous pourrez la réactiver à tout moment.`, action: 'Désactiver', danger: true }))) return;
    try {
      await comptes.activer(u.id, !u.actif, biz.id);
      setDonnees((l) => l.map((x) => (x.id === u.id ? { ...x, actif: !u.actif } : x)));
      notifier(u.actif ? `${u.nom} est désactivé.` : `${u.nom} est réactivé.`);
    } catch (e) {
      notifier(e.message, 'erreur');
    }
  };

  return (
    <>
      <EnTete titre="Équipe" sousTitre={biz.limites.utilisateurs ? `${liste.filter((u) => u.actif).length} / ${biz.limites.utilisateurs} utilisateurs (plan ${biz.plan})` : 'Les personnes qui ont accès à ce business.'}>
        <Bouton icone={UserPlus} onClick={() => setAjout(true)}>Ajouter un membre</Bouton>
      </EnTete>
      <Erreur message={erreur} onReessayer={recharger} />
      <Carte>
        {chargement && !donnees ? <Chargement /> : liste.length === 0 ? (
          <Vide icone={Users} titre="Personne pour le moment" texte="Ajoutez vos vendeurs : ils recevront un code PIN pour se connecter." />
        ) : (
          <ul className="divide-y divide-line">
            {liste.map((u) => (
              <li key={u.id} className={`flex flex-wrap items-center gap-4 px-4 py-3 ${u.actif ? '' : 'opacity-60'}`}>
                <Avatar nom={u.nom} photo={u.photo} />
                <div className="min-w-40 flex-1">
                  <p className="font-semibold">{u.nom} {u.id === moi.id && <span className="text-sm font-normal text-muted">(vous)</span>}</p>
                  <p className="text-xs text-muted">{[u.telephone, u.email, u.code].filter(Boolean).join(' · ')}</p>
                  {u.salaire > 0 && <p className="text-xs text-muted">Salaire de base : {fcfa(u.salaire)}</p>}
                </div>
                <Pastille ton={estProprietaire(u.profil) || /gérant/i.test(u.profil) ? 'marque' : 'neutre'}>{u.profil || 'Vente'}</Pastille>
                {u.actif ? <Pastille ton="ok">Actif</Pastille> : <Pastille ton="danger">Désactivé</Pastille>}
                {u.id !== moi.id && !estProprietaire(u.profil) && (
                  <>
                    <Bouton petit variante="fantome" onClick={() => setChangement(u)}>Modifier</Bouton>
                    <Bouton petit variante={u.actif ? 'secondaire' : 'primaire'} onClick={() => basculer(u)}>{u.actif ? 'Désactiver' : 'Réactiver'}</Bouton>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </Carte>
      <NouveauMembre ouverte={ajout} biz={biz} onFermer={() => setAjout(false)}
        onCree={(infos) => { setAjout(false); setAcces(infos); recharger(); }}
        onRattache={(message) => { setAjout(false); notifier(message); recharger(); }} />
      <PartageAcces acces={acces} biz={biz} onFermer={() => setAcces(null)} />
      <ChangerProfil membre={changement} biz={biz} onFermer={() => setChangement(null)}
        onChange={(u, profil, salaire) => {
          setDonnees((l) => l.map((x) => (x.id === u.id ? { ...x, profil, salaire } : x)));
          setChangement(null);
          notifier(profil !== u.profil
            ? `${u.nom} a maintenant le profil « ${profil} ». Ses accès changent à sa prochaine ouverture de l'app.`
            : `${u.nom} : modifications enregistrées.`);
        }} />
      {fenetreConfirmation}
    </>
  );
}

const pinAleatoire = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0');

function NouveauMembre({ ouverte, biz, onFermer, onCree, onRattache }) {
  const [f, setF] = useState({ nom: '', telephone: '', email: '', profil: '', salaire: '' });
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const maj = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const valider = async (e) => {
    e.preventDefault();
    const telephone = f.telephone.replace(/\s/g, '');
    const email = f.email.trim().toLowerCase();
    if (f.nom.trim().length < 2) return setErreur('Indiquez le nom.');
    if (telephone.replace(/\D/g, '').length < 8) return setErreur('Numéro de téléphone invalide.');
    if (!f.profil) return setErreur('Choisissez un profil.');
    const salaire = lireNombre(f.salaire);
    if (f.salaire.trim() && (salaire === null || salaire < 0)) return setErreur('Salaire de base invalide.');
    if (!biz.code) return setErreur("Code du business introuvable : rouvrez le business depuis « Mes business ».");
    setChargement(true);
    setErreur('');
    try {
      // Un numéro qui a déjà un compte Pokiboo (autre business) rejoint simplement l'équipe : pas de second compte
      const existe = !(await comptes.telephoneLibre(telephone));
      if (!existe && email && !(await comptes.emailLibre(email))) throw new Error('Cette adresse e-mail est déjà utilisée.');
      const pin = pinAleatoire();
      const r = await comptes.inscrire(
        { userName: f.nom.trim(), userPhone: telephone, userPassword: pin, userProfile: f.profil, ...(email && !existe ? { userEmail: email } : {}), ...(salaire !== null ? { salaireBase: salaire } : {}) },
        { codeStructure: biz.code },
      );
      setF({ nom: '', telephone: '', email: '', profil: '', salaire: '' });
      if (r?.rattache) return onRattache(r.message || `${r.userName || f.nom.trim()} rejoint votre équipe avec son code PIN habituel.`);
      onCree({ nom: f.nom.trim(), telephone, profil: f.profil, pin });
    } catch (err) {
      setErreur(err.status === 400 && /^Erreur 400$/.test(err.message)
        ? "Création refusée : l'équipe a peut-être atteint le nombre de personnes permis par votre offre. Pour passer à une offre supérieure, contactez Pokiboo sur WhatsApp au +226 61 61 61 34." : err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={ouverte} onFermer={onFermer} titre="Ajouter un membre" sousTitre="Un code PIN temporaire est créé : la personne le change à sa première connexion."
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton type="submit" form="form-membre" chargement={chargement}>Créer l'accès</Bouton>
      </>}>
      <form id="form-membre" onSubmit={valider} className="space-y-4">
        <Erreur message={erreur} />
        <Champ label="Nom complet"><Saisie value={f.nom} onChange={maj('nom')} /></Champ>
        <div className="grid gap-3 sm:grid-cols-2">
          <Champ label="Téléphone" aide="Son identifiant de connexion. S'il a déjà un compte Pokiboo, il rejoint votre équipe avec son code habituel."><Saisie type="tel" value={f.telephone} onChange={maj('telephone')} /></Champ>
          <Champ label="E-mail (facultatif)"><Saisie type="email" value={f.email} onChange={maj('email')} /></Champ>
        </div>
        <ChoixProfil valeur={f.profil} onChange={(profil) => setF({ ...f, profil })} />
        <Champ label="Salaire de base (FCFA par mois)" aide="Facultatif. La ristourne de ses ventes s'y ajoute en fin de mois (page Fidélité).">
          <Saisie inputMode="numeric" value={f.salaire} onChange={maj('salaire')} placeholder="Ex. 60 000" />
        </Champ>
      </form>
    </Fenetre>
  );
}

function PartageAcces({ acces, biz, onFermer }) {
  const notifier = useToast();
  if (!acces) return null;
  const message = `Bonjour ${acces.nom}, voici vos accès Pokiboo pour « ${biz.nom} ».\n\nIdentifiant : ${acces.telephone}\nCode PIN temporaire : ${acces.pin}\n\nVous choisirez votre propre code à la première connexion.`;
  const numero = acces.telephone.replace(/\D/g, '');
  const wa = `https://wa.me/${numero.length === 8 ? `226${numero}` : numero}?text=${encodeURIComponent(message)}`;
  return (
    <Fenetre ouverte onFermer={onFermer} titre="Accès créé ✅" sousTitre="Transmettez ces informations à la personne. Le code ne sera plus affiché ensuite."
      pied={<Bouton onClick={onFermer}>Terminé</Bouton>}>
      <div className="rounded-xl bg-canvas p-4 text-center">
        <p className="text-sm text-muted">Code PIN temporaire de {acces.nom}</p>
        <p className="num mt-1 text-4xl font-extrabold tracking-[0.3em]">{acces.pin}</p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
          <MessageCircle size={16} /> WhatsApp
        </a>
        <Bouton variante="secondaire" icone={Copy} onClick={() => navigator.clipboard.writeText(message).then(() => notifier('Message copié.'))}>Copier</Bouton>
      </div>
    </Fenetre>
  );
}

function ChangerProfil({ membre, biz, onFermer, onChange }) {
  const [profil, setProfil] = useState('');
  const [salaire, setSalaire] = useState('');
  const [pour, setPour] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  if (membre && pour !== membre) {
    setPour(membre);
    setProfil(membre.profil);
    setSalaire(membre.salaire === null || membre.salaire === undefined ? '' : String(membre.salaire));
    setErreur('');
  }
  const enregistrer = async () => {
    const montant = lireNombre(salaire);
    if (salaire.trim() && (montant === null || montant < 0)) return setErreur('Salaire de base invalide.');
    if (profil === membre.profil && montant === membre.salaire) return onFermer();
    setChargement(true);
    setErreur('');
    try {
      await comptes.modifier(membre.id, {
        userName: membre.nom, userPhone: membre.telephone, userProfile: profil, ...(montant !== null ? { salaireBase: montant } : {}),
      }, biz.id);
      onChange(membre, profil, montant ?? membre.salaire);
    } catch (e) {
      setErreur(e.message);
    } finally {
      setChargement(false);
    }
  };
  return (
    <Fenetre ouverte={!!membre} onFermer={onFermer} titre={`Modifier ${membre?.nom || ''}`}
      sousTitre="Le profil décide des fonctionnalités auxquelles la personne a accès."
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton chargement={chargement} onClick={enregistrer}>Enregistrer</Bouton>
      </>}>
      <div className="space-y-4">
        <Erreur message={erreur} />
        {membre && <ChoixProfil valeur={profil} onChange={setProfil} />}
        <Champ label="Salaire de base (FCFA par mois)" aide="La ristourne de ses ventes s'y ajoute en fin de mois.">
          <Saisie inputMode="numeric" value={salaire} onChange={(e) => setSalaire(e.target.value)} placeholder="Ex. 60 000" />
        </Champ>
      </div>
    </Fenetre>
  );
}
