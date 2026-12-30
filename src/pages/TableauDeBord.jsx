import { useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, ChevronDown, Clock, PackageX, QrCode, Undo2 } from 'lucide-react';
import { tableauDeBord } from '../lib/services';
import { fcfa, isoJour, jour, moisLong, nombre } from '../lib/format';
import { peut } from '../lib/session';
import { aller } from '../lib/router';
import { EnTete } from '../ui/Coque';
import { Indicateur } from './Ventes';
import { Carte, Chargement, Erreur, Pastille, Saisie, Vide, useDonnees } from '../ui/kit';

const RETARD_JOURS = 7;

const decale = (jours) => { const d = new Date(); d.setDate(d.getDate() + jours); return isoJour(d); };
const PERIODES = {
  jour: { libelle: "Aujourd'hui", du: () => isoJour(), au: () => isoJour() },
  semaine: { libelle: '7 jours', du: () => decale(-6), au: () => isoJour() },
  mois: { libelle: 'Ce mois', du: () => isoJour(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), au: () => isoJour() },
  precedent: {
    libelle: 'Mois dernier',
    du: () => isoJour(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)),
    au: () => isoJour(new Date(new Date().getFullYear(), new Date().getMonth(), 0)),
  },
};

/**
 * Tableau de bord du business : ventes, encaissements, commandes non réglées, dépenses, paie,
 * activité de chaque employé et points à vérifier. Tout est calculé par le serveur.
 */
export default function TableauDeBord({ biz }) {
  const [periode, setPeriode] = useState('mois');
  const [libre, setLibre] = useState({ du: PERIODES.mois.du(), au: isoJour() });
  const bornes = periode === 'libre' ? libre : { du: PERIODES[periode].du(), au: PERIODES[periode].au() };
  const { donnees: t, chargement, erreur, recharger } = useDonnees(() => tableauDeBord(biz.id, bornes.du, bornes.au), [biz.id, bornes.du, bornes.au]);
  const voitPaie = peut('PAIE');

  return (
    <>
      <EnTete titre="Tableau de bord" sousTitre={`${biz.nom} · ${bornes.du === bornes.au ? jour(bornes.du) : `du ${jour(bornes.du)} au ${jour(bornes.au)}`}`}>
        <div className="flex flex-wrap items-center gap-2">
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
        </div>
      </EnTete>

      <Erreur message={erreur} onReessayer={recharger} />
      {chargement && !t ? <Chargement /> : t && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Indicateur libelle="Ventes" valeur={fcfa(t.ventes)} detail={`${nombre(t.nombreVentes)} vente${t.nombreVentes > 1 ? 's' : ''} · panier moyen ${fcfa(t.panierMoyen)}`} />
            <Indicateur libelle="Encaissé" valeur={fcfa(t.encaisse)} ton="ok" detail={t.nonRegle > 0 ? `${fcfa(t.nonRegle)} non réglés sur la période` : 'Tout est réglé'} />
            <Indicateur libelle="Dépenses" valeur={fcfa(t.depenses + t.salairesVerses)}
              detail={t.salairesVerses > 0 ? `dont ${fcfa(t.salairesVerses)} de salaires versés` : 'Aucun salaire versé sur la période'} />
            <Indicateur libelle="Bénéfice" valeur={fcfa(t.benefice)} ton={t.benefice < 0 ? 'danger' : 'ok'} detail="Encaissé − dépenses − salaires versés" />
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <Evolution t={t} />
            <div className="space-y-6">
              {voitPaie && <PaieDuMois t={t} />}
              <Modes modes={t.modes} />
            </div>
          </div>

          <Equipe t={t} voitPaie={voitPaie} />

          <div className="grid gap-6 lg:grid-cols-2">
            <NonReglees t={t} />
            <div className="space-y-6">
              <AVerifier v={t.aVerifier} />
              <TopProduits produits={t.topProduits} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Evolution({ t }) {
  const max = Math.max(1, ...t.evolution.map((j) => Math.max(j.ventes, j.depenses)));
  const parMois = t.evolution[0]?.date.length === 7;
  const libelle = (d) => (parMois ? moisLong(d) : jour(d));
  const vide = t.evolution.every((j) => !j.ventes && !j.depenses);
  return (
    <Carte className="p-5">
      <h2 className="font-bold">Évolution</h2>
      <p className="mb-5 text-sm text-muted">Ventes et dépenses (salaires compris) {parMois ? 'par mois' : 'par jour'}</p>
      {vide ? <Vide icone={BarChart3} titre="Pas d'activité sur la période" /> : (
        <>
          <div className="flex h-56 items-end gap-[3px]" role="img" aria-label="Ventes et dépenses sur la période">
            {t.evolution.map((j) => (
              <div key={j.date} className="group relative flex h-full flex-1 items-end justify-center gap-px">
                <div className="w-full max-w-4 rounded-t bg-brand group-hover:bg-brand-dark" style={{ height: `${(j.ventes / max) * 100}%`, minHeight: j.ventes ? 2 : 0 }} />
                <div className="w-full max-w-4 rounded-t bg-slate-300" style={{ height: `${(j.depenses / max) * 100}%`, minHeight: j.depenses ? 2 : 0 }} />
                <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white group-hover:block">
                  <b>{libelle(j.date)}</b> · ventes {fcfa(j.ventes)}{j.depenses > 0 && ` · dépenses ${fcfa(j.depenses)}`}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted">
            <span>{libelle(t.evolution[0].date)}</span><span>{libelle(t.evolution[t.evolution.length - 1].date)}</span>
          </div>
          <div className="mt-3 flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand" />Ventes</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />Dépenses</span>
          </div>
        </>
      )}
    </Carte>
  );
}

function PaieDuMois({ t }) {
  const verse = Math.max(0, t.paieDue - t.paieReste);
  const part = t.paieDue > 0 ? Math.min(100, (verse / t.paieDue) * 100) : 100;
  return (
    <Carte className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold">Paie · {moisLong(t.moisPaie)}</h2>
        <button type="button" onClick={() => aller('/paie')} className="text-sm font-semibold text-brand-dark hover:underline">Ouvrir</button>
      </div>
      <p className="num text-2xl font-extrabold">{fcfa(t.paieReste)} <span className="text-sm font-medium text-muted">à payer</span></p>
      <div className="my-3 h-2 rounded-full bg-canvas"><div className="h-2 rounded-full bg-emerald-600" style={{ width: `${part}%` }} /></div>
      <p className="text-sm text-muted">{fcfa(verse)} versés sur {fcfa(t.paieDue)} dus (salaires + ristournes)</p>
    </Carte>
  );
}

function Modes({ modes }) {
  const liste = Object.entries(modes || {});
  const total = liste.reduce((s, [, v]) => s + v, 0);
  return (
    <Carte className="p-5">
      <h2 className="mb-4 font-bold">Encaissements par mode</h2>
      {liste.length === 0 ? <p className="text-sm text-muted">Aucun encaissement sur la période.</p> : (
        <ul className="space-y-3">
          {liste.map(([m, v]) => (
            <li key={m}>
              <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{m}</span><span className="num font-semibold">{fcfa(v)}</span></div>
              <div className="h-2 rounded-full bg-canvas"><div className="h-2 rounded-full bg-brand" style={{ width: `${(v / total) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  );
}

function Equipe({ t, voitPaie }) {
  const actifs = t.equipe.filter((m) => m.nombreVentes > 0 || m.encaisse > 0 || m.nonReglees > 0 || (voitPaie && m.paieDue > 0));
  return (
    <Repliable cle="equipe" titre="Équipe" nombre={actifs.length}
      sousTitre={`Ventes et ristournes de la période ; commandes non réglées à ce jour${voitPaie ? ` ; paie de ${moisLong(t.moisPaie)}` : ''}`}>
      {actifs.length === 0 ? <p className="p-4 text-sm text-muted">Pas d'activité de l'équipe sur la période.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-canvas text-left text-xs text-muted">
              <tr>
                <th className="px-4 py-2 font-semibold">Employé</th>
                <th className="px-4 py-2 text-right font-semibold">Ventes</th>
                <th className="px-4 py-2 text-right font-semibold">Ristourne</th>
                <th className="px-4 py-2 text-right font-semibold">Encaissé</th>
                <th className="px-4 py-2 text-right font-semibold" title="Commandes réglées avec le code QR d'un caissier">Validées par QR</th>
                <th className="px-4 py-2 text-right font-semibold">Non réglées</th>
                {voitPaie && <th className="px-4 py-2 text-right font-semibold">Paie : reste</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {actifs.map((m) => (
                <tr key={m.userId}>
                  <td className="px-4 py-2.5"><p className="font-medium">{m.userName}</p><p className="text-xs text-muted">{m.profil}</p></td>
                  <td className="num px-4 py-2.5 text-right"><p className="font-semibold">{fcfa(m.montantVentes)}</p><p className="text-xs text-muted">{m.nombreVentes} vente{m.nombreVentes > 1 ? 's' : ''}</p></td>
                  <td className="num px-4 py-2.5 text-right text-emerald-700">{fcfa(m.ristourne)}</td>
                  <td className="num px-4 py-2.5 text-right">{fcfa(m.encaisse)}</td>
                  <td className="num px-4 py-2.5 text-right">{m.validesParQr || '—'}</td>
                  <td className="num px-4 py-2.5 text-right">{m.nonReglees ? <span className="text-amber-700">{m.nonReglees} · {fcfa(m.montantNonRegle)}</span> : '—'}</td>
                  {voitPaie && <td className="num px-4 py-2.5 text-right">{m.paieDue > 0 ? (m.paieReste > 0 ? fcfa(m.paieReste) : <Pastille ton="ok">Payé</Pastille>) : '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Repliable>
  );
}

function NonReglees({ t }) {
  return (
    <Repliable cle="nonReglees" titre="Commandes non réglées" nombre={t.nonReglees.length} className="self-start"
      sousTitre={`${fcfa(t.totalNonRegle)} à recouvrer au total, les plus anciennes d'abord`}>
      {peut('VENTES_HISTORIQUE') && t.nonReglees.length > 0 && (
        <div className="flex justify-end px-4 pt-2">
          <button type="button" onClick={() => aller('/ventes')} className="text-sm font-semibold text-brand-dark hover:underline">Voir les ventes</button>
        </div>
      )}
      {t.nonReglees.length === 0 ? <p className="p-4 text-sm text-muted">Aucune commande en attente de paiement.</p> : (
        <ul className="divide-y divide-line">
          {t.nonReglees.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <Clock size={16} className={c.jours > RETARD_JOURS ? 'text-red-600' : 'text-muted'} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{c.client}</p>
                <p className="text-xs text-muted">{c.vendeur || '—'} · {jour(c.date)}</p>
              </div>
              {c.jours > RETARD_JOURS ? <Pastille ton="danger">{c.jours} jours</Pastille> : <span className="text-xs text-muted">{c.jours} j</span>}
              <span className="num font-semibold">{fcfa(c.reste)}</span>
            </li>
          ))}
        </ul>
      )}
    </Repliable>
  );
}

function AVerifier({ v }) {
  const lignes = [
    v.qrSignales > 0 && { icone: QrCode, ton: 'text-red-600', texte: `${v.qrSignales} commande${v.qrSignales > 1 ? 's' : ''} validée${v.qrSignales > 1 ? 's' : ''} avec un code QR refusé`, lien: '/ventes' },
    v.annulees > 0 && { icone: Undo2, ton: 'text-amber-600', texte: `${v.annulees} vente${v.annulees > 1 ? 's' : ''} annulée${v.annulees > 1 ? 's' : ''} (${fcfa(v.montantAnnule)})`, lien: '/ventes' },
    ...v.stockBas.map((p) => ({ icone: PackageX, ton: 'text-amber-600', texte: `${p.nom} : ${nombre(p.quantite)} en stock (seuil ${nombre(p.seuil)})`, lien: '/stock' })),
  ].filter(Boolean);
  return (
    <Repliable cle="aVerifier" titre={<><AlertTriangle size={18} className="text-amber-600" /> À vérifier</>} nombre={lignes.length} alerte>
      {lignes.length === 0 ? <p className="p-4 text-sm text-muted">Rien à signaler.</p> : (
        <ul className="space-y-2 p-3 text-sm">
          {lignes.map((l, i) => {
            const Icone = l.icone;
            return (
              <li key={i}>
                <button type="button" onClick={() => aller(l.lien)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left hover:bg-canvas">
                  <Icone size={16} className={l.ton} /> {l.texte}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Repliable>
  );
}

function TopProduits({ produits }) {
  const max = useMemo(() => Math.max(1, ...produits.map((p) => p.montant)), [produits]);
  return (
    <Repliable cle="produits" titre="Produits les plus vendus" nombre={produits.length}>
      {produits.length === 0 ? <p className="p-4 text-sm text-muted">Pas de vente sur la période.</p> : (
        <ul className="space-y-3 p-4">
          {produits.map((p) => (
            <li key={p.nom}>
              <div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate font-medium">{p.nom}</span><span className="num shrink-0 text-muted">{nombre(p.quantite)} · <b className="text-ink">{fcfa(p.montant)}</b></span></div>
              <div className="h-1.5 rounded-full bg-canvas"><div className="h-1.5 rounded-full bg-ink" style={{ width: `${(p.montant / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </Repliable>
  );
}

/** Sections dépliées, gardées pour la session du navigateur. */
const CLE_OUVERTES = 'pokiboo_tdb_ouvertes';
const lireOuvertes = () => { try { return JSON.parse(sessionStorage.getItem(CLE_OUVERTES)) || []; } catch { return []; } };

/** Carte repliable, fermée par défaut : titre, compteur (rouge si `alerte` et non nul) et flèche. */
function Repliable({ cle, titre, sousTitre, nombre: n, alerte = false, className = '', children }) {
  const [ouverte, setOuverte] = useState(() => lireOuvertes().includes(cle));
  const basculer = () => {
    const suivant = !ouverte;
    setOuverte(suivant);
    const autres = lireOuvertes().filter((c) => c !== cle);
    sessionStorage.setItem(CLE_OUVERTES, JSON.stringify(suivant ? [...autres, cle] : autres));
  };
  const rouge = alerte && n > 0;
  return (
    <Carte className={`overflow-hidden ${className}`}>
      <button type="button" onClick={basculer} aria-expanded={ouverte}
        className={`flex w-full items-center gap-3 p-4 text-left hover:bg-canvas ${ouverte ? 'border-b border-line' : ''}`}>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-bold">{titre}</h2>
          {sousTitre && <p className="text-xs text-muted">{sousTitre}</p>}
        </div>
        <span className={`num rounded-full px-2.5 py-0.5 text-xs font-bold ${rouge ? 'bg-red-50 text-red-700' : 'bg-canvas text-muted'}`}>{n}</span>
        <ChevronDown size={18} className={`shrink-0 text-muted transition-transform ${ouverte ? 'rotate-180' : ''}`} />
      </button>
      {ouverte && children}
    </Carte>
  );
}
