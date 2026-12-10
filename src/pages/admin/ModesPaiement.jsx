import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { admin } from '../../lib/admin';
import { useToast } from '../../ui/toast';
import { Bouton, Carte, Champ, Chargement, Erreur, Fenetre, Pastille, Saisie, Vide, useConfirmation, useDonnees } from '../../ui/kit';
import { EnTete } from '../../ui/Coque';
import LogoPaiement, { urlLogo } from '../../ui/LogoPaiement';

const parOrdre = (a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'fr');

export default function ModesPaiement() {
  const service = admin.modesPaiement;
  const notifier = useToast();
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(service.lister, []);
  const [edition, setEdition] = useState(null); // {} pour un ajout, le mode pour une modification
  const [enCours, setEnCours] = useState(null);

  const modes = [...(donnees || [])].sort(parOrdre);
  const actifs = modes.filter((m) => m.actif).length;
  const remplacer = (m) => setDonnees((l) => l.map((x) => (x.id === m.id ? m : x)));
  const corps = (m, autres = {}) => ({ nom: m.nom, actif: m.actif, ordre: m.ordre, ...autres });

  const basculer = async (m) => {
    if (m.actif && actifs === 1) return notifier('Gardez au moins un mode de paiement proposé.', 'erreur');
    setEnCours(m.id);
    try {
      remplacer(await service.modifier(m.id, corps(m, { actif: !m.actif })));
      notifier(m.actif ? `« ${m.nom} » n'est plus proposé aux business.` : `« ${m.nom} » est de nouveau proposé.`);
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnCours(null);
    }
  };

  // Échange la position avec le voisin (les ordres sont renumérotés pour éviter les doublons)
  const deplacer = async (index, sens) => {
    const liste = modes.map((m, i) => ({ ...m, ordre: i + 1 }));
    const j = index + sens;
    [liste[index], liste[j]] = [liste[j], liste[index]];
    const aEnregistrer = liste.map((m, i) => ({ ...m, ordre: i + 1 })).filter((m) => modes.find((x) => x.id === m.id).ordre !== m.ordre);
    setEnCours(modes[index].id);
    try {
      const r = await Promise.all(aEnregistrer.map((m) => service.modifier(m.id, corps(m))));
      setDonnees((l) => l.map((x) => r.find((y) => y.id === x.id) || x));
    } catch (e) {
      notifier(e.message, 'erreur');
      recharger();
    } finally {
      setEnCours(null);
    }
  };

  const supprimer = async (m) => {
    const ok = await confirmer({
      titre: `Supprimer « ${m.nom} » ?`,
      texte: "Les ventes déjà enregistrées avec ce mode gardent son nom. Cette action est définitive.",
      action: 'Supprimer', danger: true,
    });
    if (!ok) return;
    setEnCours(m.id);
    try {
      await service.supprimer(m.id);
      setDonnees((l) => l.filter((x) => x.id !== m.id));
      notifier(`Mode de paiement supprimé : ${m.nom}.`);
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnCours(null);
    }
  };

  return (
    <>
      <EnTete titre="Modes de paiement"
        sousTitre="Proposés à tous les business. Chaque business choisit ensuite, dans ses réglages, ceux qu'il accepte.">
        <Bouton icone={Plus} onClick={() => setEdition({})}>Nouveau mode</Bouton>
      </EnTete>

      {chargement && !donnees ? <Chargement /> : erreur ? <Erreur message={erreur} onReessayer={recharger} /> : (
        <Carte>
          <div className="border-b border-line p-4 text-sm text-muted">
            {actifs} proposé{actifs > 1 ? 's' : ''} sur {modes.length}, dans l'ordre affiché à la caisse.
            Un business qui n'a fait aucun choix accepte tous les modes proposés.
          </div>
          {modes.length === 0 ? (
            <Vide icone={Wallet} titre="Aucun mode de paiement" action={<Bouton icone={Plus} onClick={() => setEdition({})}>Nouveau mode</Bouton>} />
          ) : (
            <ul className="divide-y divide-line">
              {modes.map((m, i) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="flex flex-col">
                    <button type="button" aria-label={`Monter ${m.nom}`} disabled={i === 0 || !!enCours} onClick={() => deplacer(i, -1)}
                      className="rounded p-0.5 text-muted hover:bg-canvas hover:text-ink disabled:opacity-30"><ArrowUp size={16} /></button>
                    <button type="button" aria-label={`Descendre ${m.nom}`} disabled={i === modes.length - 1 || !!enCours} onClick={() => deplacer(i, 1)}
                      className="rounded p-0.5 text-muted hover:bg-canvas hover:text-ink disabled:opacity-30"><ArrowDown size={16} /></button>
                  </div>
                  <LogoPaiement mode={m} className="h-12 w-16" />
                  <div className="min-w-0 flex-1">
                    <p className={`font-semibold ${m.actif ? 'text-ink' : 'text-muted line-through decoration-1'}`}>{m.nom}</p>
                    {m.business > 0 && <p className="text-xs text-muted">Choisi par {m.business} business</p>}
                  </div>
                  <Pastille ton={m.actif ? 'ok' : 'neutre'}>{m.actif ? 'Proposé' : 'Masqué'}</Pastille>
                  <div className="flex items-center gap-1">
                    <Bouton petit variante="secondaire" chargement={enCours === m.id} onClick={() => basculer(m)}>
                      {m.actif ? 'Masquer' : 'Proposer'}
                    </Bouton>
                    <Bouton petit variante="fantome" icone={Pencil} aria-label={`Modifier ${m.nom}`} onClick={() => setEdition(m)} />
                    <Bouton petit variante="fantome" icone={Trash2} aria-label={`Supprimer ${m.nom}`} disabled={m.business > 0 || enCours === m.id}
                      title={m.business > 0 ? 'Choisi par des business : masquez-le plutôt.' : undefined}
                      onClick={() => supprimer(m)} className="text-red-700" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Carte>
      )}

      <FormMode element={edition} onFermer={() => setEdition(null)}
        onEnregistre={(m, nouveau) => {
          setDonnees((l) => (nouveau ? [...l, m] : l.map((x) => (x.id === m.id ? m : x))));
          setEdition(null);
          notifier(`${nouveau ? 'Mode de paiement ajouté' : 'Mode de paiement enregistré'} : ${m.nom}.`);
        }} />
      {fenetreConfirmation}
    </>
  );
}

function FormMode({ element, onFermer, onEnregistre }) {
  const service = admin.modesPaiement;
  const nouveau = !element?.id;
  const [nom, setNom] = useState('');
  const [fichier, setFichier] = useState(null);
  const [retirer, setRetirer] = useState(false);
  const [ouvertPour, setOuvertPour] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');

  if (element && ouvertPour !== element) {
    setOuvertPour(element);
    setNom(element.nom || '');
    setFichier(null);
    setRetirer(false);
    setErreur('');
  }

  const enregistrer = async (e) => {
    e?.preventDefault();
    if (!nom.trim()) return setErreur('Le nom est obligatoire.');
    setChargement(true);
    setErreur('');
    let m = null;
    try {
      m = nouveau
        ? await service.creer({ nom: nom.trim(), actif: true })
        : await service.modifier(element.id, { nom: nom.trim(), actif: element.actif, ordre: element.ordre });
      if (fichier) m = await service.logo(m.id, fichier);
      else if (retirer && m.logoUrl) m = await service.retirerLogo(m.id);
      onEnregistre(m, nouveau);
    } catch (err) {
      // Le mode a pu être créé avant l'échec du logo : on le garde et on le signale
      if (m && nouveau) {
        onEnregistre(m, true);
        return;
      }
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  const logoActuel = retirer ? null : element?.logoUrl;
  return (
    <Fenetre ouverte={!!element} onFermer={onFermer} titre={nouveau ? 'Nouveau mode de paiement' : `Modifier « ${element?.nom} »`}
      sousTitre={!nouveau ? 'Un nouveau nom s’applique aux prochaines ventes ; les ventes passées gardent l’ancien.' : undefined}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton chargement={chargement} onClick={enregistrer}>{nouveau ? 'Ajouter' : 'Enregistrer'}</Bouton>
      </>}>
      <form onSubmit={enregistrer} className="space-y-4" noValidate>
        <Erreur message={erreur} />
        <Champ label="Nom" aide="Tel qu'il apparaîtra à la caisse et sur les reçus.">
          <Saisie value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. Telecel Money" maxLength={60} />
        </Champ>
        <Champ label="Logo">
          <ChoixLogo fichier={fichier} urlActuelle={urlLogo(logoActuel)} onChange={(f) => { setFichier(f); setRetirer(false); }}
            onRetirer={logoActuel || fichier ? () => { setFichier(null); setRetirer(true); } : null}
            onErreur={setErreur} />
        </Champ>
      </form>
    </Fenetre>
  );
}

function ChoixLogo({ fichier, urlActuelle, onChange, onRetirer, onErreur }) {
  const [apercu, setApercu] = useState(null);
  useEffect(() => {
    if (!fichier) return setApercu(null);
    const url = URL.createObjectURL(fichier);
    setApercu(url);
    return () => URL.revokeObjectURL(url);
  }, [fichier]);
  const image = apercu || urlActuelle;
  return (
    <div className="flex items-center gap-3">
      <label className="flex flex-1 cursor-pointer items-center gap-4 rounded-xl border border-dashed border-line p-3 hover:border-brand hover:bg-brand-soft/40">
        {image ? <img src={image} alt="" className="h-16 w-20 rounded-xl border border-line bg-white object-contain p-1" /> : (
          <span className="flex h-16 w-20 items-center justify-center rounded-xl bg-brand-soft text-brand"><ImagePlus size={24} /></span>
        )}
        <span className="text-sm">
          <span className="block font-semibold text-ink">{image ? 'Changer le logo' : 'Ajouter un logo'}</span>
          <span className="text-muted">PNG ou JPEG, 2 Mo maximum</span>
        </span>
        <input type="file" accept="image/png,image/jpeg" className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            if (!['image/png', 'image/jpeg'].includes(f.type)) return onErreur('Format non accepté : PNG ou JPEG uniquement.');
            if (f.size > 2 * 1024 * 1024) return onErreur('Logo trop lourd (2 Mo maximum).');
            onErreur('');
            onChange(f);
          }} />
      </label>
      {onRetirer && <Bouton petit variante="fantome" icone={Trash2} aria-label="Retirer le logo" onClick={onRetirer} className="text-red-700" />}
    </div>
  );
}
