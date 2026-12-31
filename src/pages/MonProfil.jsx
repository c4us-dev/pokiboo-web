import { alleger } from '../lib/images';
import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Banknote, Camera, HandCoins, Loader2, LogOut, Mail, Pencil, Phone, Printer, QrCode, RefreshCw, Trash2, Wallet } from 'lucide-react';
import { comptes, monMois, paie } from '../lib/services';
import { dateHeure, fcfa, isoMois, moisLong } from '../lib/format';
import { peut, session } from '../lib/session';
import { EnTete, deconnecter } from '../ui/Coque';
import { Avatar, Bouton, Carte, Chargement, Champ, Erreur, Fenetre, Saisie, SaisiePin, useDonnees } from '../ui/kit';
import { useToast } from '../ui/toast';

/** Profil de l'utilisateur connecté : qui il est, et ce qui lui revient ce mois-ci (salaire de base + ristourne). */
export default function MonProfil() {
  const notifier = useToast();
  const [s, setS] = useState(session.get);
  const [envoi, setEnvoi] = useState(false);
  const entree = useRef(null);
  const [mois, setMois] = useState(isoMois());
  const encaisse = peut('CAISSE');
  const [codeQr, setCodeQr] = useState('');
  const [qrOuvert, setQrOuvert] = useState(false);
  const [edition, setEdition] = useState(false);

  useEffect(() => {
    if (!encaisse || !s.id) return;
    comptes.codeValidation(s.id).then((r) => setCodeQr(r?.code || '')).catch(() => setCodeQr(''));
  }, [encaisse, s.id]);

  const nouveauCode = async () => {
    if (!window.confirm("Nouveau code ? L'ancien (badge imprimé, photo) ne validera plus aucune commande.")) return;
    try {
      setCodeQr((await comptes.nouveauCodeValidation(s.id)).code);
      notifier('Nouveau code QR créé.');
    } catch (e) {
      notifier(e.message, 'erreur');
    }
  };
  const { donnees: m, chargement, erreur, recharger } = useDonnees(async () => {
    const [mm, p] = await Promise.all([monMois(s.id, mois, session.business()?.id), paie.employe(s.id, mois).catch(() => null)]);
    return { ...mm, recu: p?.verse || 0, paiements: p?.paiements || [] };
  }, [s.id, mois]);

  /** Nouvelle photo (ou aucune) : enregistrée sur le serveur et dans la session. */
  const changerPhoto = async (fichier) => {
    setEnvoi(true);
    try {
      const r = fichier ? await comptes.photo(s.id, fichier) : (await comptes.retirerPhoto(s.id), { userPhoto: '' });
      session.maj({ photo: r?.userPhoto || '' });
      setS(session.get());
      notifier(fichier ? 'Photo de profil enregistrée.' : 'Photo retirée.');
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnvoi(false);
      if (entree.current) entree.current.value = '';
    }
  };

  return (
    <>
      {edition && <MesInformations s={s} onFermer={() => setEdition(false)}
        onEnregistre={(u) => {
          session.maj({ nom: u.userName || '', telephone: u.userPhone || '', email: u.userEmail || '' });
          setS(session.get());
          setEdition(false);
          notifier('Vos informations sont enregistrées.');
        }} />}
      <Fenetre ouverte={qrOuvert} onFermer={() => setQrOuvert(false)} titre="Mon code QR de validation"
        sousTitre="Le vendeur le scanne avec l'app mobile pour faire passer sa commande à « réglée », même sans connexion."
        pied={<>
          <Bouton variante="fantome" onClick={nouveauCode}><RefreshCw size={16} /> Nouveau code</Bouton>
          <Bouton onClick={() => window.print()}><Printer size={16} /> Imprimer le badge</Bouton>
        </>}>
        <div className="print-zone flex flex-col items-center gap-3 py-2 text-center">
          {codeQr && <QRCodeSVG value={codeQr} size={240} level="M" marginSize={2} />}
          <p className="text-lg font-bold">{s.nom}</p>
          <p className="text-sm text-muted">{s.profil} · Pokiboo</p>
        </div>
      </Fenetre>
      <EnTete titre="Mon profil" sousTitre="Vos informations et ce qui vous revient ce mois-ci." />
      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Carte className="self-start overflow-hidden">
          <div className="relative overflow-hidden bg-brand px-6 py-7 text-white">
            <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/10" />
            <div className="absolute -right-24 top-4 h-48 w-48 rounded-full bg-white/10" />
            <div className="relative flex items-center gap-4">
              <button type="button" onClick={() => entree.current?.click()} disabled={envoi} title="Changer ma photo" aria-label="Changer ma photo"
                className="group relative shrink-0 rounded-full border-4 border-white/90 bg-white">
                <Avatar nom={s.nom} photo={s.photo} className="h-16 w-16 text-xl" />
                <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-ink text-white group-hover:bg-brand-dark">
                  {envoi ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                </span>
              </button>
              <input ref={entree} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                onChange={async (e) => e.target.files?.[0] && changerPhoto(await alleger(e.target.files[0], { max: 800 }))} />
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">{s.nom}</p>
                <p className="truncate text-sm text-white/85">{s.profil}</p>
              </div>
            </div>
          </div>
          <ul className="divide-y divide-line text-sm">
            {s.telephone && <li className="flex items-center gap-3 px-5 py-3"><Phone size={18} className="text-muted" /> {s.telephone}</li>}
            {s.email && <li className="flex items-center gap-3 px-5 py-3"><Mail size={18} className="text-muted" /> <span className="truncate">{s.email}</span></li>}
            <li>
              <button type="button" onClick={() => setEdition(true)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-canvas">
                <Pencil size={18} className="text-muted" /> Modifier mes informations
              </button>
            </li>
            <li>
              <button type="button" onClick={() => entree.current?.click()} disabled={envoi} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-canvas">
                <Camera size={18} className="text-muted" /> {s.photo ? 'Changer ma photo' : 'Ajouter une photo'}
              </button>
            </li>
            {codeQr && (
              <li>
                <button type="button" onClick={() => setQrOuvert(true)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-canvas">
                  <QrCode size={18} className="text-muted" /> Mon code QR de validation
                </button>
              </li>
            )}
            {s.photo && (
              <li>
                <button type="button" onClick={() => changerPhoto(null)} disabled={envoi} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-canvas">
                  <Trash2 size={18} className="text-muted" /> Retirer ma photo
                </button>
              </li>
            )}
            <li>
              <button type="button" onClick={deconnecter} className="flex w-full items-center gap-3 px-5 py-3 text-left text-red-700 hover:bg-red-50"><LogOut size={18} /> Se déconnecter</button>
            </li>
          </ul>
        </Carte>

        <Carte className="self-start">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
            <div>
              <h2 className="font-bold">Mon mois</h2>
              <p className="text-xs text-muted">{moisLong(mois)} · toutes vos boutiques</p>
            </div>
            <Saisie type="month" value={mois} max={isoMois()} onChange={(e) => e.target.value && setMois(e.target.value)} className="w-auto" />
          </div>
          <Erreur message={erreur} onReessayer={recharger} />
          {chargement && !m ? <Chargement /> : m && (
            <>
              <ul className="divide-y divide-line">
                <Ligne icone={Banknote} libelle="Salaire de base" valeur={m.salaireBase === null || m.salaireBase === undefined ? 'Non renseigné' : fcfa(m.salaireBase)} />
                <Ligne icone={HandCoins} libelle="Ma ristourne" valeur={fcfa(m.ristourne)} pastille="bg-emerald-50 text-emerald-700" />
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-line bg-canvas/60 p-4">
                <span className="flex items-center gap-3 font-semibold"><Wallet size={20} className="text-brand" /> À recevoir pour le mois</span>
                <span className="num text-xl font-extrabold">{fcfa(m.totalAVerser)}</span>
              </div>
              {m.recu > 0 && (
                <ul className="divide-y divide-line border-t border-line text-sm">
                  {m.paiements.map((x) => (
                    <li key={x.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <span className="text-muted">Reçu le {dateHeure(x.datePaiement)} · {x.modePaiement}</span>
                      <span className="num font-semibold text-emerald-700">{fcfa(x.montant)}</span>
                    </li>
                  ))}
                  <li className="flex items-center justify-between gap-3 px-4 py-3 font-semibold">
                    <span>Reste à recevoir</span><span className="num">{fcfa(Math.max(0, m.totalAVerser - m.recu))}</span>
                  </li>
                </ul>
              )}
              <p className="px-4 pb-4 pt-2 text-xs text-muted">La ristourne est un pourcentage de ce que vous encaissez : une vente payée compte tout de suite, une vente à crédit au fur et à mesure de ses règlements. Le taux est fixé par l'administrateur de chaque boutique.</p>
            </>
          )}
        </Carte>
      </div>
      <div className="mt-6 lg:hidden"><Bouton variante="secondaire" icone={LogOut} onClick={deconnecter}>Se déconnecter</Bouton></div>
    </>
  );
}

function Ligne({ icone: Icone, libelle, valeur, pastille }) {
  return (
    <li className="flex items-center gap-4 px-4 py-3.5">
      <Icone size={20} className="text-muted" />
      <span className="flex-1">{libelle}</span>
      <span className={`num font-semibold ${pastille ? `rounded-full px-3 py-0.5 ${pastille}` : ''}`}>{valeur}</span>
    </li>
  );
}

/**
 * La personne change elle-même son nom, son e-mail et son numéro : ils valent dans tous ses business.
 * Le numéro et l'e-mail servent à se connecter : les changer demande son code PIN.
 */
function MesInformations({ s, onFermer, onEnregistre }) {
  const [nom, setNom] = useState(s.nom || '');
  const [telephone, setTelephone] = useState(s.telephone || '');
  const [email, setEmail] = useState(s.email || '');
  const [pin, setPin] = useState('');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const sansEspaces = (t) => t.replace(/\s/g, '');
  const identifiant = sansEspaces(telephone) !== sansEspaces(s.telephone || '') || email.trim() !== (s.email || '').trim();

  const valider = async (e) => {
    e.preventDefault();
    if (!nom.trim()) return setErreur('Indiquez votre nom.');
    if (!sansEspaces(telephone)) return setErreur('Indiquez votre numéro de téléphone.');
    if (identifiant && pin.length !== 4) return setErreur('Saisissez votre code PIN pour changer le numéro ou l\'e-mail.');
    setChargement(true);
    setErreur('');
    try {
      onEnregistre(await comptes.mesInformations(s.id, {
        userName: nom.trim(), userPhone: sansEspaces(telephone), userEmail: email.trim() || null, ...(identifiant ? { pin } : {}),
      }));
    } catch (err) {
      setErreur(err.message);
      setPin('');
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte onFermer={onFermer} titre="Modifier mes informations"
      sousTitre="Elles s'appliquent à tous vos business."
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton type="submit" form="form-mes-infos" chargement={chargement}>Enregistrer</Bouton>
      </>}>
      <form id="form-mes-infos" onSubmit={valider} className="space-y-4">
        <Erreur message={erreur} />
        <Champ label="Nom"><Saisie autoFocus value={nom} maxLength={80} onChange={(e) => setNom(e.target.value)} /></Champ>
        <Champ label="Numéro de téléphone" aide="C'est votre identifiant de connexion.">
          <Saisie inputMode="tel" value={telephone} onChange={(e) => setTelephone(e.target.value.replace(/[^\d+\s]/g, ''))} />
        </Champ>
        <Champ label="E-mail (facultatif)">
          <Saisie type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Champ>
        {identifiant && (
          <div className="rounded-xl bg-amber-50 p-3">
            <p className="mb-2 text-sm text-amber-900">
              Vous changez un identifiant de connexion. Confirmez avec votre code PIN.
              {sansEspaces(telephone) !== sansEspaces(s.telephone || '') && <> Vous vous connecterez ensuite avec <b>{sansEspaces(telephone)}</b>.</>}
            </p>
            <Champ label="Code PIN"><SaisiePin value={pin} onChange={(e) => setPin(e.target.value)} /></Champ>
          </div>
        )}
      </form>
    </Fenetre>
  );
}
