import { useMemo, useState } from 'react';
import { BarChart3, Building2, ChevronRight, Users } from 'lucide-react';
import { admin } from '../../lib/admin';
import { fcfa, isoJour, jour, moisLong, nombre } from '../../lib/format';
import { Carte, Chargement, Erreur, Liste, Pastille, Recherche, Saisie, Vide, useDonnees } from '../../ui/kit';
import { EnTete } from '../../ui/Coque';
import { Indicateur } from '../Ventes';

const aujourdhui = () => new Date();
const PERIODES = {
  mois: { libelle: 'Ce mois', du: () => isoJour(new Date(aujourdhui().getFullYear(), aujourdhui().getMonth(), 1)), au: () => isoJour() },
  precedent: {
    libelle: 'Mois dernier',
    du: () => isoJour(new Date(aujourdhui().getFullYear(), aujourdhui().getMonth() - 1, 1)),
    au: () => isoJour(new Date(aujourdhui().getFullYear(), aujourdhui().getMonth(), 0)),
  },
  annee: { libelle: 'Cette année', du: () => isoJour(new Date(aujourdhui().getFullYear(), 0, 1)), au: () => isoJour() },
};

/** Statuts de commande : couleur des barres et des pastilles. */
const STATUTS = [
  { cle: 'validees', libelle: 'Validées', barre: 'bg-emerald-500', ton: 'ok' },
  { cle: 'enCredit', libelle: 'En crédit', barre: 'bg-amber-400', ton: 'attention' },
  { cle: 'annulees', libelle: 'Annulées', barre: 'bg-red-400', ton: 'danger' },
];

const libellePeriode = (p) => (p.length === 7 ? moisLong(p) : jour(p));

/**
 * Statistiques de la plateforme pour le super-admin : commandes (passées, validées, en crédit, annulées)
 * par jour ou par mois, montant des ventes, ristournes et personnes actives ou désactivées par profil.
 * Globales, avec le détail par business, ou pour un business choisi.
 */
export default function Statistiques() {
  const [periode, setPeriode] = useState('mois');
  const [libre, setLibre] = useState({ du: PERIODES.mois.du(), au: isoJour() });
  const [pas, setPas] = useState('JOUR');
  const [structure, setStructure] = useState('');
  const bornes = periode === 'libre' ? libre : { du: PERIODES[periode].du(), au: PERIODES[periode].au() };
  const { donnees: s, chargement, erreur, recharger } = useDonnees(
    () => admin.statistiques({ ...bornes, pas, structure }), [bornes.du, bornes.au, pas, structure]);
  const { donnees: business } = useDonnees(admin.structures.lister, []);
  const choix = useMemo(() => (business || []).filter((b) => !b.supprimee)
    .sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')), [business]);

  const voir = (id) => {
    setStructure(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <EnTete titre="Statistiques"
        sousTitre={`${structure ? (s?.structureNom || 'Business') : 'Toute la plateforme'} · du ${jour(bornes.du)} au ${jour(bornes.au)}`}>
        <Liste value={structure} onChange={(e) => setStructure(e.target.value)} className="w-auto max-w-64" aria-label="Business">
          <option value="">Toute la plateforme</option>
          {choix.map((b) => <option key={b.id} value={b.id}>{b.nom}</option>)}
        </Liste>
      </EnTete>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-line bg-surface p-1 text-sm">
          {[...Object.entries(PERIODES), ['libre', { libelle: 'Dates' }]].map(([k, p]) => (
            <button key={k} type="button" onClick={() => setPeriode(k)} aria-pressed={periode === k}
              className={`rounded-lg px-3 py-1.5 font-medium ${periode === k ? 'bg-brand text-white' : 'text-muted hover:bg-canvas'}`}>{p.libelle}</button>
          ))}
        </div>
        {periode === 'libre' && (
          <div className="flex items-center gap-1 text-sm">
            <Saisie type="date" value={libre.du} max={libre.au} onChange={(e) => e.target.value && setLibre((x) => ({ ...x, du: e.target.value }))} className="w-auto" />
            <span className="text-muted">→</span>
            <Saisie type="date" value={libre.au} min={libre.du} max={isoJour()} onChange={(e) => e.target.value && setLibre((x) => ({ ...x, au: e.target.value }))} className="w-auto" />
          </div>
        )}
        <div className="flex rounded-xl border border-line bg-surface p-1 text-sm">
          {[['JOUR', 'Par jour'], ['MOIS', 'Par mois']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setPas(k)} aria-pressed={pas === k}
              className={`rounded-lg px-3 py-1.5 font-medium ${pas === k ? 'bg-ink text-white' : 'text-muted hover:bg-canvas'}`}>{l}</button>
          ))}
        </div>
        {structure && (
          <button type="button" onClick={() => setStructure('')} className="text-sm font-semibold text-brand-dark hover:underline">
            ← Toute la plateforme
          </button>
        )}
      </div>

      <Erreur message={erreur} onReessayer={recharger} />
      {chargement && !s ? <Chargement /> : s && (
        <div className={`space-y-6 ${chargement ? 'opacity-60' : ''}`}>
          <Totaux t={s.totaux} />
          <div className="grid gap-6 xl:grid-cols-2">
            <Commandes serie={s.serie} pas={s.pas} />
            <Ventes serie={s.serie} pas={s.pas} />
          </div>
          <Personnes u={s.utilisateurs} global={!structure} />
          <Detail serie={s.serie} pas={s.pas} />
          {s.structures && <ParBusiness lignes={s.structures} onVoir={voir} />}
        </div>
      )}
    </>
  );
}

function Totaux({ t }) {
  const part = (n) => (t.commandes ? ` · ${Math.round((n / t.commandes) * 100)} %` : '');
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Indicateur libelle="Commandes passées" valeur={nombre(t.commandes)}
        detail={`${nombre(t.validees)} validées · ${nombre(t.enCredit)} en crédit · ${nombre(t.annulees)} annulées`} />
      <Indicateur libelle="Montant des ventes" valeur={fcfa(t.montantVentes)}
        detail={`${fcfa(t.encaisse)} encaissés · ${fcfa(t.credit)} encore à crédit`} />
      <Indicateur libelle="Ristournes totales à payer" valeur={fcfa(t.ristournes)} ton={t.ristournes > 0 ? 'attention' : undefined}
        detail="Dues aux vendeurs sur les ventes de la période" />
      <Indicateur libelle="Validées" valeur={nombre(t.validees)} ton="ok" detail={`Réglées entièrement${part(t.validees)}`} />
      <Indicateur libelle="En crédit" valeur={nombre(t.enCredit)} ton="attention" detail={`Reste à payer${part(t.enCredit)}`} />
      <Indicateur libelle="Annulées" valeur={nombre(t.annulees)} ton={t.annulees ? 'danger' : undefined} detail={`Non comptées dans les montants${part(t.annulees)}`} />
    </div>
  );
}

/** Barres empilées : commandes validées, en crédit et annulées par jour ou par mois. */
function Commandes({ serie, pas }) {
  const max = Math.max(1, ...serie.map((p) => p.valeurs.commandes));
  const vide = serie.every((p) => !p.valeurs.commandes);
  return (
    <Carte className="p-5">
      <h2 className="font-bold">Commandes {pas === 'MOIS' ? 'par mois' : 'par jour'}</h2>
      <p className="mb-5 text-sm text-muted">Validées, en crédit et annulées</p>
      {vide ? <Vide icone={BarChart3} titre="Aucune commande sur la période" /> : (
        <>
          <Barres serie={serie} label="Commandes sur la période" info={(p) => (
            <><b>{libellePeriode(p.periode)}</b> · {nombre(p.valeurs.commandes)} commande{p.valeurs.commandes > 1 ? 's' : ''}
              {STATUTS.map((st) => p.valeurs[st.cle] > 0 && <span key={st.cle}> · {nombre(p.valeurs[st.cle])} {st.libelle.toLowerCase()}</span>)}</>
          )}>
            {(p) => (
              <div className="flex w-full max-w-5 flex-col-reverse overflow-hidden rounded-t" style={{ height: `${(p.valeurs.commandes / max) * 100}%`, minHeight: p.valeurs.commandes ? 3 : 0 }}>
                {STATUTS.map((st) => <div key={st.cle} className={st.barre} style={{ flexGrow: p.valeurs[st.cle] }} />)}
              </div>
            )}
          </Barres>
          <Legende elements={STATUTS.map((st) => [st.barre, st.libelle])} />
        </>
      )}
    </Carte>
  );
}

function Ventes({ serie, pas }) {
  const max = Math.max(1, ...serie.map((p) => p.valeurs.montantVentes));
  const vide = serie.every((p) => !p.valeurs.montantVentes);
  return (
    <Carte className="p-5">
      <h2 className="font-bold">Montant des ventes {pas === 'MOIS' ? 'par mois' : 'par jour'}</h2>
      <p className="mb-5 text-sm text-muted">Encaissé et encore à crédit, hors commandes annulées</p>
      {vide ? <Vide icone={BarChart3} titre="Aucune vente sur la période" /> : (
        <>
          <Barres serie={serie} label="Montant des ventes sur la période" info={(p) => (
            <><b>{libellePeriode(p.periode)}</b> · {fcfa(p.valeurs.montantVentes)}{p.valeurs.credit > 0 && ` dont ${fcfa(p.valeurs.credit)} à crédit`}</>
          )}>
            {(p) => (
              <div className="flex w-full max-w-5 flex-col-reverse overflow-hidden rounded-t" style={{ height: `${(p.valeurs.montantVentes / max) * 100}%`, minHeight: p.valeurs.montantVentes ? 3 : 0 }}>
                <div className="bg-brand" style={{ flexGrow: p.valeurs.encaisse }} />
                <div className="bg-amber-300" style={{ flexGrow: p.valeurs.credit }} />
              </div>
            )}
          </Barres>
          <Legende elements={[['bg-brand', 'Encaissé'], ['bg-amber-300', 'À crédit']]} />
        </>
      )}
    </Carte>
  );
}

function Barres({ serie, label, info, children }) {
  return (
    <>
      <div className="flex h-56 items-end gap-[2px]" role="img" aria-label={label}>
        {serie.map((p) => (
          <div key={p.periode} className="group relative flex h-full flex-1 items-end justify-center">
            {children(p)}
            <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white group-hover:block">
              {info(p)}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted">
        <span>{libellePeriode(serie[0].periode)}</span><span>{libellePeriode(serie[serie.length - 1].periode)}</span>
      </div>
    </>
  );
}

const Legende = ({ elements }) => (
  <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
    {elements.map(([c, l]) => <span key={l} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-sm ${c}`} />{l}</span>)}
  </div>
);

/** Tableau jour par jour (ou mois par mois), les périodes sans commande repliées. */
function Detail({ serie, pas }) {
  const [tout, setTout] = useState(false);
  const lignes = [...serie].reverse().filter((p) => tout || p.valeurs.commandes > 0);
  return (
    <Carte className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 p-5 pb-3">
        <div>
          <h2 className="font-bold">Détail {pas === 'MOIS' ? 'par mois' : 'par jour'}</h2>
          <p className="text-sm text-muted">Le plus récent en premier</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={tout} onChange={(e) => setTout(e.target.checked)} className="accent-brand" />
          Afficher les {pas === 'MOIS' ? 'mois' : 'jours'} sans commande
        </label>
      </div>
      {lignes.length === 0 ? <div className="p-5 pt-0"><Vide icone={BarChart3} titre="Aucune commande sur la période" /></div> : (
        <div className="max-h-[28rem] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-canvas text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-2 font-semibold">{pas === 'MOIS' ? 'Mois' : 'Jour'}</th>
                <th className="px-3 py-2 text-right font-semibold">Commandes</th>
                <th className="px-3 py-2 text-right font-semibold">Validées</th>
                <th className="px-3 py-2 text-right font-semibold">Crédit</th>
                <th className="px-3 py-2 text-right font-semibold">Annulées</th>
                <th className="px-3 py-2 text-right font-semibold">Ventes</th>
                <th className="px-5 py-2 text-right font-semibold">Ristournes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lignes.map((p) => (
                <tr key={p.periode} className="num">
                  <td className="whitespace-nowrap px-5 py-2 font-medium">{libellePeriode(p.periode)}</td>
                  <td className="px-3 py-2 text-right font-semibold">{nombre(p.valeurs.commandes)}</td>
                  <td className="px-3 py-2 text-right text-emerald-700">{nombre(p.valeurs.validees)}</td>
                  <td className="px-3 py-2 text-right text-amber-700">{nombre(p.valeurs.enCredit)}</td>
                  <td className="px-3 py-2 text-right text-red-700">{nombre(p.valeurs.annulees)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">{fcfa(p.valeurs.montantVentes)}</td>
                  <td className="whitespace-nowrap px-5 py-2 text-right">{fcfa(p.valeurs.ristournes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Carte>
  );
}

function Personnes({ u, global }) {
  return (
    <Carte className="p-5">
      <h2 className="flex items-center gap-2 font-bold"><Users size={18} />Utilisateurs</h2>
      <p className="mb-4 text-sm text-muted">
        {global ? 'Comptes de la plateforme, à ce jour. Une personne présente dans plusieurs business compte dans chacun de ses profils.'
          : 'Membres de ce business, à ce jour.'}
      </p>
      <div className="grid gap-5 md:grid-cols-[260px_minmax(0,1fr)]">
      <div className="grid grid-cols-2 content-start gap-3">
        <div className="rounded-xl bg-emerald-50 p-3"><p className="text-xs text-emerald-800">Actifs</p><p className="num text-xl font-extrabold text-emerald-700">{nombre(u.actifs)}</p></div>
        <div className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">Désactivés</p><p className="num text-xl font-extrabold text-ink">{nombre(u.desactives)}</p></div>
      </div>
      {u.parProfil.length === 0 ? <p className="text-sm text-muted">Aucun utilisateur.</p> : (
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-muted">
            <tr><th className="py-1.5 font-semibold">Type d'utilisateur</th><th className="py-1.5 text-right font-semibold">Actifs</th><th className="py-1.5 text-right font-semibold">Désactivés</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {u.parProfil.map((l) => (
              <tr key={l.profil} className="num">
                <td className="py-2 font-medium">{l.profil}</td>
                <td className="py-2 text-right text-emerald-700">{nombre(l.actifs)}</td>
                <td className={`py-2 text-right ${l.desactives ? 'text-ink' : 'text-muted'}`}>{nombre(l.desactives)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      </div>
    </Carte>
  );
}

function ParBusiness({ lignes, onVoir }) {
  const [q, setQ] = useState('');
  const [masquerVides, setMasquerVides] = useState(false);
  const visibles = lignes.filter((l) => (!masquerVides || l.valeurs.commandes > 0)
    && (!q.trim() || String(l.nom || '').toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <Carte className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3">
        <div>
          <h2 className="flex items-center gap-2 font-bold"><Building2 size={18} />Par business</h2>
          <p className="text-sm text-muted">{nombre(lignes.length)} business · cliquez sur une ligne pour voir ses statistiques</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={masquerVides} onChange={(e) => setMasquerVides(e.target.checked)} className="accent-brand" />
            Seulement ceux qui ont vendu
          </label>
          <Recherche valeur={q} onChange={setQ} placeholder="Rechercher un business…" className="w-56" />
        </div>
      </div>
      {visibles.length === 0 ? <div className="p-5 pt-0"><Vide icone={Building2} titre="Aucun business" /></div> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-canvas text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-2 font-semibold">Business</th>
                <th className="px-3 py-2 text-right font-semibold">Commandes</th>
                <th className="px-3 py-2 text-right font-semibold">Validées</th>
                <th className="px-3 py-2 text-right font-semibold">Crédit</th>
                <th className="px-3 py-2 text-right font-semibold">Annulées</th>
                <th className="px-3 py-2 text-right font-semibold">Ventes</th>
                <th className="px-3 py-2 text-right font-semibold">Ristournes</th>
                <th className="px-3 py-2 text-right font-semibold">Membres</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visibles.map((l) => (
                <tr key={l.id} onClick={() => onVoir(l.id)} className="num cursor-pointer hover:bg-canvas">
                  <td className="px-5 py-2.5">
                    <span className="font-semibold">{l.nom || '—'}</span>
                    {l.suspendue && <span className="ml-2"><Pastille ton="danger">Suspendu</Pastille></span>}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold">{nombre(l.valeurs.commandes)}</td>
                  <td className="px-3 py-2.5 text-right text-emerald-700">{nombre(l.valeurs.validees)}</td>
                  <td className="px-3 py-2.5 text-right text-amber-700">{nombre(l.valeurs.enCredit)}</td>
                  <td className="px-3 py-2.5 text-right text-red-700">{nombre(l.valeurs.annulees)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">{fcfa(l.valeurs.montantVentes)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">{fcfa(l.valeurs.ristournes)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    {nombre(l.membresActifs)}{l.membresDesactives > 0 && <span className="text-muted"> (+{nombre(l.membresDesactives)} désactivé{l.membresDesactives > 1 ? 's' : ''})</span>}
                  </td>
                  <td className="pr-4 text-muted"><ChevronRight size={16} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Carte>
  );
}
