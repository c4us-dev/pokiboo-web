import { useState } from 'react';
import { Check, Gem, Pencil, Plus, Trash2 } from 'lucide-react';
import { admin } from '../../lib/admin';
import { fcfa } from '../../lib/format';
import { useToast } from '../../ui/toast';
import { Bouton, Carte, Champ, Chargement, Erreur, Fenetre, Pastille, Saisie, Vide, Zone, useConfirmation, useDonnees } from '../../ui/kit';
import { EnTete } from '../../ui/Coque';

/** Options du plan, dans l'ordre d'affichage. */
const OPTIONS = [
  ['tableauDeBord', 'Tableau de bord'],
  ['miniTableauDeBord', 'Mini tableau de bord'],
  ['tableauDeBordWeb', 'Tableau de bord web'],
  ['gestionEquipe', "Gestion de l'équipe"],
  ['stockAlerte', 'Alertes de stock'],
  ['smsAlerte', 'Alertes SMS'],
  ['emailAlerte', 'Alertes e-mail'],
  ['fidelite', 'Programme de fidélité'],
  ['ia', 'Assistant IA'],
];

const avantages = (p) => String(p.avantages || '').split(',').map((a) => a.trim()).filter(Boolean);
const limite = (n, unite, illimite) => (n == null ? illimite : `${n} ${unite}`);

export default function Plans() {
  const notifier = useToast();
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(admin.plans.lister, []);
  const [edition, setEdition] = useState(null);
  const [enCours, setEnCours] = useState(null);

  const remplacer = (p) => setDonnees((l) => l.map((x) => (x.id === p.id ? p : x)));

  const basculer = async (p) => {
    if (p.actif && p.utilisations > 0) {
      const ok = await confirmer({
        titre: `Ne plus proposer « ${p.nom} » ?`,
        texte: `Les ${p.utilisations} business déjà sur ce plan le gardent ; il ne sera simplement plus proposé aux nouveaux business.`,
        action: 'Ne plus proposer',
      });
      if (!ok) return;
    }
    setEnCours(p.id);
    try {
      remplacer(await admin.plans.modifier(p.id, { ...corps(p), actif: !p.actif }));
      notifier(p.actif ? `Le plan ${p.nom} n'est plus proposé.` : `Le plan ${p.nom} est de nouveau proposé.`);
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnCours(null);
    }
  };

  const supprimer = async (p) => {
    const ok = await confirmer({ titre: `Supprimer le plan ${p.nom} ?`, texte: 'Cette action est définitive.', action: 'Supprimer', danger: true });
    if (!ok) return;
    setEnCours(p.id);
    try {
      await admin.plans.supprimer(p.id);
      setDonnees((l) => l.filter((x) => x.id !== p.id));
      notifier(`Plan ${p.nom} supprimé.`);
    } catch (e) {
      notifier(e.message, 'erreur');
    } finally {
      setEnCours(null);
    }
  };

  return (
    <>
      <EnTete titre="Plans d'abonnement" sousTitre="Prix, durée, limites et options de chaque plan.">
        <Bouton icone={Plus} onClick={() => setEdition({})}>Nouveau plan</Bouton>
      </EnTete>

      {chargement && !donnees ? <Chargement /> : erreur ? <Erreur message={erreur} onReessayer={recharger} /> : donnees.length === 0 ? (
        <Carte><Vide icone={Gem} titre="Aucun plan" action={<Bouton icone={Plus} onClick={() => setEdition({})}>Nouveau plan</Bouton>} /></Carte>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {donnees.map((p) => (
            <Carte key={p.id} className={`flex flex-col overflow-hidden ${p.actif ? '' : 'opacity-70'}`}>
              <div className="h-1.5" style={{ background: p.couleur || 'var(--color-brand)' }} />
              <div className="flex-1 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold tracking-tight">{p.nom}</h2>
                    <p className="num mt-1 text-2xl font-extrabold">{fcfa(p.cout)}</p>
                    <p className="text-sm text-muted">pour {p.joursSouscription ?? 0} jours{p.periodeGrace ? ` · ${p.periodeGrace} j de grâce` : ''}</p>
                  </div>
                  <Pastille ton={p.actif ? 'ok' : 'neutre'}>{p.actif ? 'Proposé' : 'Masqué'}</Pastille>
                </div>
                <ul className="mt-4 space-y-1 text-sm">
                  <li>{limite(p.nombreBusiness, 'business', 'Business illimités')}</li>
                  <li>{limite(p.categoriesParBusiness, 'catégories', 'Catégories illimitées')} par business</li>
                  <li>{limite(p.produitsParBusiness, 'produits', 'Produits illimités')} par catégorie</li>
                </ul>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {OPTIONS.filter(([cle]) => p[cle]).map(([cle, libelle]) => (
                    <span key={cle} className="inline-flex items-center gap-1 rounded-full bg-canvas px-2 py-0.5 text-xs font-medium"><Check size={12} className="text-emerald-600" />{libelle}</span>
                  ))}
                </div>
                {avantages(p).length > 0 && <p className="mt-3 text-xs text-muted">{avantages(p).join(' · ')}</p>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3">
                <span className="text-sm text-muted">{p.utilisations} business</span>
                <div className="flex items-center gap-1">
                  <Bouton petit variante="secondaire" chargement={enCours === p.id} onClick={() => basculer(p)}>{p.actif ? 'Masquer' : 'Proposer'}</Bouton>
                  <Bouton petit variante="fantome" icone={Pencil} aria-label={`Modifier ${p.nom}`} onClick={() => setEdition(p)} />
                  <Bouton petit variante="fantome" icone={Trash2} aria-label={`Supprimer ${p.nom}`} className="text-red-700"
                    disabled={p.utilisations > 0 || enCours === p.id}
                    title={p.utilisations > 0 ? 'Des business sont sur ce plan : masquez-le plutôt.' : undefined}
                    onClick={() => supprimer(p)} />
                </div>
              </div>
            </Carte>
          ))}
        </div>
      )}

      <FormPlan plan={edition} onFermer={() => setEdition(null)}
        onEnregistre={(p, nouveau) => {
          if (nouveau) setDonnees((l) => [...l, p]);
          else remplacer(p);
          setEdition(null);
          notifier(nouveau ? `Plan ${p.nom} créé.` : `Plan ${p.nom} enregistré.`);
        }} />
      {fenetreConfirmation}
    </>
  );
}

/** Corps envoyé à l'API à partir d'un plan existant (toutes les valeurs sont renvoyées). */
const corps = (p) => {
  const c = {
    nom: p.nom, prix: p.prix, cout: p.cout, joursSouscription: p.joursSouscription, periodeGrace: p.periodeGrace,
    priorite: p.priorite, couleur: p.couleur, icone: p.icone, avantages: p.avantages, nombreBusiness: p.nombreBusiness,
    categoriesParBusiness: p.categoriesParBusiness, produitsParBusiness: p.produitsParBusiness, actif: p.actif,
  };
  OPTIONS.forEach(([cle]) => { c[cle] = !!p[cle]; });
  return c;
};

const VIDE = { nom: '', prix: '', cout: '', joursSouscription: '30', periodeGrace: '0', priorite: '', couleur: '#e0590b',
  nombreBusiness: '', categoriesParBusiness: '', produitsParBusiness: '', avantages: '', icone: null, actif: true };

const enTexte = (v) => (v == null ? '' : String(v));
const enEntier = (v) => (String(v).trim() === '' ? null : Number.parseInt(v, 10));

function FormPlan({ plan, onFermer, onEnregistre }) {
  const nouveau = !plan?.id;
  const [f, setF] = useState(VIDE);
  const [ouvertPour, setOuvertPour] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');

  if (plan && ouvertPour !== plan) {
    setOuvertPour(plan);
    setErreur('');
    setF(nouveau ? VIDE : {
      ...plan,
      cout: enTexte(plan.cout), joursSouscription: enTexte(plan.joursSouscription), periodeGrace: enTexte(plan.periodeGrace),
      priorite: enTexte(plan.priorite), nombreBusiness: enTexte(plan.nombreBusiness),
      categoriesParBusiness: enTexte(plan.categoriesParBusiness), produitsParBusiness: enTexte(plan.produitsParBusiness),
      prix: plan.prix || '', couleur: plan.couleur || '#e0590b', avantages: avantages(plan).join('\n'),
    });
  }
  const maj = (cle) => (e) => setF((v) => ({ ...v, [cle]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const enregistrer = async (e) => {
    e?.preventDefault();
    if (!f.nom.trim()) return setErreur('Le nom du plan est obligatoire.');
    const nombres = ['cout', 'joursSouscription', 'periodeGrace', 'priorite', 'nombreBusiness', 'categoriesParBusiness', 'produitsParBusiness'];
    if (nombres.some((k) => String(f[k]).trim() !== '' && (Number.isNaN(Number(f[k])) || Number(f[k]) < 0))) {
      return setErreur('Les montants, durées et limites doivent être des nombres positifs.');
    }
    const donnees = corps({
      ...f,
      nom: f.nom.trim(),
      prix: f.prix.trim() || null,
      cout: String(f.cout).trim() === '' ? 0 : Number(f.cout),
      joursSouscription: enEntier(f.joursSouscription) ?? 30,
      periodeGrace: enEntier(f.periodeGrace) ?? 0,
      priorite: enEntier(f.priorite),
      nombreBusiness: enEntier(f.nombreBusiness),
      categoriesParBusiness: enEntier(f.categoriesParBusiness),
      produitsParBusiness: enEntier(f.produitsParBusiness),
      avantages: f.avantages.split(/[\n,]/).map((a) => a.trim()).filter(Boolean).join(', ') || null,
    });
    setChargement(true);
    setErreur('');
    try {
      const p = nouveau ? await admin.plans.creer(donnees) : await admin.plans.modifier(plan.id, donnees);
      onEnregistre(p, nouveau);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre large ouverte={!!plan} onFermer={onFermer} titre={nouveau ? 'Nouveau plan' : `Modifier le plan ${plan?.nom}`}
      sousTitre={!nouveau && plan?.utilisations > 0
        ? `Les ${plan.utilisations} business déjà abonnés gardent leurs règles actuelles jusqu'à leur prochain changement de plan.`
        : undefined}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton chargement={chargement} onClick={enregistrer}>{nouveau ? 'Créer le plan' : 'Enregistrer'}</Bouton>
      </>}>
      <form onSubmit={enregistrer} className="space-y-5" noValidate>
        <Erreur message={erreur} />
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <Champ label="Nom du plan"><Saisie value={f.nom} onChange={maj('nom')} placeholder="Ex. PREMIUM" maxLength={60} /></Champ>
          <Champ label="Couleur"><Saisie type="color" value={f.couleur} onChange={maj('couleur')} className="h-[42px] w-20 p-1" /></Champ>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Champ label="Prix (FCFA)"><Saisie inputMode="numeric" value={f.cout} onChange={maj('cout')} placeholder="0" /></Champ>
          <Champ label="Durée (jours)"><Saisie inputMode="numeric" value={f.joursSouscription} onChange={maj('joursSouscription')} /></Champ>
          <Champ label="Jours de grâce"><Saisie inputMode="numeric" value={f.periodeGrace} onChange={maj('periodeGrace')} /></Champ>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Champ label="Prix affiché" aide="Texte montré aux commerçants, ex. « 5 000 FCFA / mois »."><Saisie value={f.prix} onChange={maj('prix')} /></Champ>
          <Champ label="Ordre d'affichage" aide="Les plus petits nombres apparaissent en premier."><Saisie inputMode="numeric" value={f.priorite} onChange={maj('priorite')} /></Champ>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Limites <span className="font-normal text-muted">(laisser vide = illimité)</span></legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Champ label="Business"><Saisie inputMode="numeric" value={f.nombreBusiness} onChange={maj('nombreBusiness')} /></Champ>
            <Champ label="Catégories / business"><Saisie inputMode="numeric" value={f.categoriesParBusiness} onChange={maj('categoriesParBusiness')} /></Champ>
            <Champ label="Produits / catégorie"><Saisie inputMode="numeric" value={f.produitsParBusiness} onChange={maj('produitsParBusiness')} /></Champ>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Options incluses</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {OPTIONS.map(([cle, libelle]) => (
              <label key={cle} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm hover:bg-canvas">
                <input type="checkbox" checked={!!f[cle]} onChange={maj(cle)} className="h-4 w-4 accent-[var(--color-brand)]" />
                {libelle}
              </label>
            ))}
          </div>
        </fieldset>

        <Champ label="Avantages mis en avant" aide="Un par ligne. Affichés sur l'écran des abonnements de l'application.">
          <Zone value={f.avantages} onChange={maj('avantages')} rows={4} placeholder={'Ventes illimitées\nSupport prioritaire'} />
        </Champ>
      </form>
    </Fenetre>
  );
}
