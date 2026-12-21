import { useEffect, useState } from 'react';
import { MESSAGE_SESSION } from '../lib/api';
import { comptes } from '../lib/services';
import { entrepriseACreer, session } from '../lib/session';
import { aller } from '../lib/router';
import { useToast } from '../ui/toast';
import { Bouton, Champ, Erreur, Fenetre, Saisie, SaisiePin } from '../ui/kit';
import CadrePublic from './Accueil';

export default function Connexion({ onConnecte }) {
  const notifier = useToast();
  // Venu de l'inscription avec un numéro déjà connu : créer son entreprise après la connexion
  const [numeroEntreprise] = useState(() => entrepriseACreer.telephone());
  useEffect(() => () => entrepriseACreer.oublier(), []);
  const [identifiant, setIdentifiant] = useState(numeroEntreprise || '');
  const [pin, setPin] = useState('');
  const [chargement, setChargement] = useState(false);
  // Message laissé par une session refusée (jeton expiré, PIN changé ailleurs…)
  const [erreur, setErreur] = useState(() => sessionStorage.getItem(MESSAGE_SESSION) || '');

  const [premier, setPremier] = useState(null); // utilisateur qui doit choisir son PIN
  const [oubli, setOubli] = useState(false);

  const ouvrirSession = (u) => {
    session.set({
      id: String(u.id), nom: u.userName || '', telephone: u.userPhone || '', email: u.userEmail || '', profil: u.userProfile || '',
      photo: u.userPhoto || '',
      // Jeton de connexion : envoyé avec chaque requête (absent avec un serveur plus ancien)
      ...(u.token ? { token: u.token, jetonLe: Date.now() } : {}),
      // Fonctionnalités de son profil (absentes si le serveur est plus ancien : déduites du profil)
      ...(Array.isArray(u.fonctionnalites) ? { droits: u.fonctionnalites } : {}),
    });
    if (numeroEntreprise) entrepriseACreer.confirmer();
    aller('/business');
    onConnecte();
  };

  const connecter = async (e) => {
    e.preventDefault();
    if (!identifiant.trim() || pin.length !== 4) return setErreur('Saisissez votre identifiant et votre code PIN à 4 chiffres.');
    setChargement(true);
    setErreur('');
    sessionStorage.removeItem(MESSAGE_SESSION); // message de session expirée : lu, on passe à la suite
    try {
      const u = await comptes.connexion(identifiant.trim(), pin);
      if (u?.isFirstLogin === true) setPremier({ ...u, pinTemporaire: pin });
      else ouvrirSession(u);
    } catch (err) {
      // 429 : trop d'essais ; 401 : le serveur peut indiquer les essais restants
      setErreur(err.status === 401 && !/Encore/.test(err.message) ? 'Identifiant ou code PIN incorrect.' : err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <CadrePublic>
      <h1 className="text-2xl font-extrabold tracking-tight">Connexion</h1>
      <p className="mt-1 text-sm text-muted">
        {numeroEntreprise
          ? 'Entrez votre code PIN habituel pour créer votre entreprise avec ce numéro.'
          : "Utilisez le même compte que sur l'application mobile."}
      </p>

      <form onSubmit={connecter} className="mt-8 space-y-4" noValidate>
        <Erreur message={erreur} />
        <Champ label="Téléphone, e-mail ou code utilisateur">
          <Saisie autoFocus autoComplete="username" value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} placeholder="Ex. 70 00 00 00" />
        </Champ>
        <Champ label="Code PIN">
          <SaisiePin value={pin} onChange={(e) => setPin(e.target.value)} />
        </Champ>
        <Bouton type="submit" chargement={chargement} className="w-full py-3">Se connecter</Bouton>
      </form>

      <div className="mt-6 flex items-center justify-between text-sm">
        <button type="button" onClick={() => setOubli(true)} className="font-medium text-muted hover:text-ink">Code PIN oublié ?</button>
        <a href="#/inscription" className="font-semibold text-brand hover:text-brand-dark">Créer un compte</a>
      </div>

      <PremierPin utilisateur={premier} onFermer={() => setPremier(null)} onTermine={(u) => { notifier('Code PIN enregistré.'); ouvrirSession(u); }} />
      <PinOublie ouverte={oubli} onFermer={() => setOubli(false)} identifiantInitial={identifiant} />
    </CadrePublic>
  );
}

function PremierPin({ utilisateur, onFermer, onTermine }) {
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');

  const valider = async (e) => {
    e.preventDefault();
    if (pin.length !== 4) return setErreur('Le code PIN doit contenir 4 chiffres.');
    if (pin !== confirmation) return setErreur('Les deux codes ne correspondent pas.');
    if (pin === utilisateur.pinTemporaire) return setErreur('Choisissez un code différent du code temporaire.');
    setChargement(true);
    setErreur('');
    try {
      // Jeton de la connexion avec le PIN temporaire ; le serveur en renvoie un neuf
      const r = await comptes.premierPin(utilisateur.id, utilisateur.pinTemporaire, pin, utilisateur.token);
      onTermine(r?.token ? { ...utilisateur, token: r.token } : utilisateur);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={!!utilisateur} onFermer={onFermer} titre="Choisissez votre code PIN"
      sousTitre="Première connexion : remplacez le code temporaire par un code personnel.">
      <form onSubmit={valider} className="space-y-4">
        <Erreur message={erreur} />
        <Champ label="Nouveau code PIN"><SaisiePin value={pin} onChange={(e) => setPin(e.target.value)} /></Champ>
        <Champ label="Confirmez le code"><SaisiePin value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></Champ>
        <Bouton type="submit" chargement={chargement} className="w-full">Enregistrer et continuer</Bouton>
      </form>
    </Fenetre>
  );
}

function PinOublie({ ouverte, onFermer, identifiantInitial }) {
  const [saisie, setSaisie] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [resultat, setResultat] = useState(null);
  const identifiant = saisie ?? identifiantInitial;

  const envoyer = async (e) => {
    e.preventDefault();
    if (!identifiant.trim()) return;
    setChargement(true);
    try {
      const r = await comptes.pinOublie(identifiant.trim());
      setResultat({ ok: true, message: (typeof r === 'string' ? r : r?.message) || 'Un code temporaire vous a été envoyé.' });
    } catch (err) {
      setResultat({ ok: false, message: err.message });
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={ouverte} onFermer={() => { setResultat(null); setSaisie(null); onFermer(); }} titre="Code PIN oublié"
      sousTitre="Nous envoyons un code temporaire à l'adresse e-mail du compte.">
      <form onSubmit={envoyer} className="space-y-4">
        {resultat && (
          <p className={`rounded-xl px-4 py-3 text-sm ${resultat.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{resultat.message}</p>
        )}
        <Champ label="Téléphone ou e-mail">
          <Saisie value={identifiant} onChange={(e) => setSaisie(e.target.value)} />
        </Champ>
        <Bouton type="submit" chargement={chargement} className="w-full">
          Recevoir un code temporaire
        </Bouton>
        <p className="text-xs text-muted">Pas d'e-mail sur le compte ? Contactez le support : support@c4uslabs.io.</p>
      </form>
    </Fenetre>
  );
}
