import { useState } from 'react';
import { CheckCircle2, Store } from 'lucide-react';
import { comptes } from '../lib/services';
import { entrepriseACreer } from '../lib/session';
import { aller } from '../lib/router';
import { Bouton, Champ, Erreur, Saisie, SaisiePin } from '../ui/kit';
import CadrePublic from './Accueil';

/** Création du compte propriétaire (profil « Administrateur »), comme le premier écran de l'app mobile. */
export default function Inscription() {
  const [f, setF] = useState({ nom: '', telephone: '', email: '', pin: '', confirmation: '' });
  const [erreurs, setErreurs] = useState({});
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(false);
  const [termine, setTermine] = useState(false);
  // Numéro déjà connu (employé d'un business…) : il peut créer son entreprise avec ce même numéro
  const [dejaInscrit, setDejaInscrit] = useState('');
  const maj = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const valider = async (e) => {
    e.preventDefault();
    const err = {};
    if (f.nom.trim().length < 2) err.nom = 'Indiquez votre nom.';
    if (f.telephone.replace(/\D/g, '').length < 8) err.telephone = 'Numéro de téléphone invalide.';
    if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) err.email = 'Adresse e-mail invalide.';
    if (f.pin.length !== 4) err.pin = 'Le code PIN doit contenir 4 chiffres.';
    else if (f.pin !== f.confirmation) err.confirmation = 'Les deux codes ne correspondent pas.';
    setErreurs(err);
    if (Object.keys(err).length) return;

    setChargement(true);
    setErreur('');
    try {
      const telephone = f.telephone.replace(/\s/g, '');
      const email = f.email.trim().toLowerCase();
      if (!(await comptes.telephoneLibre(telephone))) {
        setDejaInscrit(telephone);
        return;
      }
      if (email && !(await comptes.emailLibre(email))) throw new Error('Cette adresse e-mail est déjà utilisée.');
      await comptes.inscrire({
        userName: f.nom.trim(),
        userPhone: telephone,
        userPassword: f.pin,
        userProfile: 'Administrateur',
        ...(email ? { userEmail: email } : {}),
      });
      setTermine(true);
    } catch (err2) {
      setErreur(err2.status === 400 ? 'Inscription refusée : vérifiez vos informations.' : err2.message);
    } finally {
      setChargement(false);
    }
  };

  if (dejaInscrit) {
    return (
      <CadrePublic>
        <div className="text-center">
          <Store size={48} className="mx-auto text-brand" />
          <h1 className="mt-4 text-2xl font-extrabold">Ce numéro a déjà un compte</h1>
          <p className="mt-2 text-sm text-muted">
            Vous travaillez peut-être déjà dans un business Pokiboo avec ce numéro. Vous pouvez créer votre propre entreprise
            avec ce même numéro : connectez-vous avec votre code PIN habituel. Vous en serez l'administrateur, et vos accès
            d'employé ne changent pas.
          </p>
          <Bouton className="mt-6 w-full py-3" onClick={() => { entrepriseACreer.demander(dejaInscrit); aller('/connexion'); }}>
            Créer mon entreprise avec ce numéro
          </Bouton>
          <button type="button" onClick={() => setDejaInscrit('')} className="mt-4 text-sm font-medium text-muted hover:text-ink">
            Utiliser un autre numéro
          </button>
        </div>
      </CadrePublic>
    );
  }

  if (termine) {
    return (
      <CadrePublic>
        <div className="text-center">
          <CheckCircle2 size={48} className="mx-auto text-emerald-600" />
          <h1 className="mt-4 text-2xl font-extrabold">Compte créé</h1>
          <p className="mt-2 text-sm text-muted">Connectez-vous avec votre numéro de téléphone et votre code PIN, puis créez votre premier business.</p>
          <a href="#/connexion" className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand-dark">
            Se connecter
          </a>
        </div>
      </CadrePublic>
    );
  }

  return (
    <CadrePublic>
      <h1 className="text-2xl font-extrabold tracking-tight">Créer un compte</h1>
      <p className="mt-1 text-sm text-muted">Pour les propriétaires de boutique. Vos agents reçoivent leurs accès depuis l'espace Équipe.</p>
      <form onSubmit={valider} className="mt-8 space-y-4" noValidate>
        <Erreur message={erreur} />
        <Champ label="Nom complet" erreur={erreurs.nom}>
          <Saisie autoFocus autoComplete="name" value={f.nom} onChange={maj('nom')} />
        </Champ>
        <Champ label="Téléphone" erreur={erreurs.telephone} aide="Il vous servira d'identifiant.">
          <Saisie type="tel" autoComplete="tel" value={f.telephone} onChange={maj('telephone')} placeholder="70 00 00 00" />
        </Champ>
        <Champ label="E-mail (recommandé)" erreur={erreurs.email} aide="Pour recevoir les alertes de stock et récupérer votre code PIN.">
          <Saisie type="email" autoComplete="email" value={f.email} onChange={maj('email')} />
        </Champ>
        <div className="grid grid-cols-2 gap-3">
          <Champ label="Code PIN" erreur={erreurs.pin}><SaisiePin value={f.pin} onChange={maj('pin')} /></Champ>
          <Champ label="Confirmation" erreur={erreurs.confirmation}><SaisiePin value={f.confirmation} onChange={maj('confirmation')} /></Champ>
        </div>
        <Bouton type="submit" chargement={chargement} className="w-full py-3">Créer mon compte</Bouton>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Déjà inscrit ? <a href="#/connexion" className="font-semibold text-brand hover:text-brand-dark">Se connecter</a>
      </p>
      <p className="mt-4 text-center text-xs text-muted">
        En créant un compte, vous acceptez la{' '}
        <a className="underline" href="https://api.c4uslabs.io/pokiboo/confidentialite.html" target="_blank" rel="noreferrer">politique de confidentialité</a>.
      </p>
    </CadrePublic>
  );
}
