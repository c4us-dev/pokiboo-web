import { useState } from 'react';
import { stats } from '../lib/services';
import { fcfa, isoJour, isoMois, jour, moisLong } from '../lib/format';
import { EnTete } from '../ui/Coque';
import { Indicateur } from './Ventes';
import { Carte, Chargement, Erreur, Saisie, Vide, useDonnees } from '../ui/kit';

export default function TableauDeBord({ biz }) {
  const [date, setDate] = useState(isoJour());
  const [mois, setMois] = useState(isoMois());

  const jourStats = useDonnees(async () => {
    const [resume, modes] = await Promise.all([stats.resume(date, biz.id), stats.modesPaiement(date, biz.id)]);
    return { resume: resume || {}, modes: modes || {} };
  }, [date, biz.id]);

  const moisStats = useDonnees(async () => {
    const [v, d, vendeurs] = await Promise.all([
      stats.ventesDuMois(biz.id, mois),
      stats.depensesDuMois(biz.id, mois).catch(() => ({})),
      stats.parVendeur(biz.id).catch(() => []),
    ]);
    const [a, m] = mois.split('-').map(Number);
    const nbJours = new Date(a, m, 0).getDate();
    const jours = Array.from({ length: nbJours }, (_, i) => {
      const k = String(i + 1).padStart(2, '0');
      return { jour: i + 1, ventes: Number(v?.[k] ?? v?.[i + 1]) || 0, depenses: Number(d?.[k] ?? d?.[i + 1]) || 0 };
    });
    return { jours, vendeurs };
  }, [mois, biz.id]);

  const r = jourStats.donnees?.resume || {};
  const modes = Object.entries(jourStats.donnees?.modes || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const totalModes = modes.reduce((s, [, v]) => s + v, 0);
  const jours = moisStats.donnees?.jours || [];
  const totalMois = jours.reduce((s, j) => s + j.ventes, 0);
  const depMois = jours.reduce((s, j) => s + j.depenses, 0);
  const max = Math.max(1, ...jours.map((j) => Math.max(j.ventes, j.depenses)));
  const vendeurs = [...(moisStats.donnees?.vendeurs || [])].sort((a, b) => (b.totalSalesAmount || 0) - (a.totalSalesAmount || 0));
  const totalVendeurs = vendeurs.reduce((s, v) => s + (v.totalSalesAmount || 0), 0);

  return (
    <>
      <EnTete titre="Tableau de bord" sousTitre={biz.nom}>
        <label className="flex items-center gap-2 text-sm text-muted">
          Jour <Saisie type="date" value={date} max={isoJour()} onChange={(e) => e.target.value && setDate(e.target.value)} className="w-auto" />
        </label>
      </EnTete>

      <Erreur message={jourStats.erreur} onReessayer={jourStats.recharger} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Indicateur libelle={`Ventes · ${date === isoJour() ? "aujourd'hui" : jour(date)}`} valeur={fcfa(r.totalCommandes)} detail="Crédits accordés compris" />
        <Indicateur libelle="Dépenses" valeur={fcfa(r.totalDepenses)} />
        <Indicateur libelle="Bénéfice du jour" valeur={fcfa(r.benefice)} ton={(r.benefice || 0) < 0 ? 'danger' : 'ok'} detail="Ventes moins dépenses" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Carte className="p-5">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-bold">Ventes du mois</h2>
              <p className="text-sm text-muted">{moisLong(mois)} · {fcfa(totalMois)} de ventes · {fcfa(depMois)} de dépenses</p>
            </div>
            <Saisie type="month" value={mois} max={isoMois()} onChange={(e) => e.target.value && setMois(e.target.value)} className="w-auto" />
          </div>
          {moisStats.chargement && !moisStats.donnees ? <Chargement /> : totalMois === 0 && depMois === 0 ? (
            <Vide titre="Pas encore d'activité ce mois-ci" />
          ) : (
            <>
              <div className="flex h-56 items-end gap-[3px]" role="img" aria-label={`Ventes par jour, ${moisLong(mois)}`}>
                {jours.map((j) => (
                  <div key={j.jour} className="group relative flex h-full flex-1 items-end justify-center gap-px">
                    <div className="w-full max-w-3 rounded-t bg-brand transition-colors group-hover:bg-brand-dark" style={{ height: `${(j.ventes / max) * 100}%`, minHeight: j.ventes ? 2 : 0 }} />
                    <div className="w-full max-w-3 rounded-t bg-slate-300" style={{ height: `${(j.depenses / max) * 100}%`, minHeight: j.depenses ? 2 : 0 }} />
                    <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white group-hover:block">
                      <b>{j.jour}</b> · {fcfa(j.ventes)}{j.depenses > 0 && ` · dép. ${fcfa(j.depenses)}`}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-xs text-muted"><span>1</span><span>{Math.ceil(jours.length / 2)}</span><span>{jours.length}</span></div>
              <div className="mt-3 flex gap-4 text-xs text-muted">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand" />Ventes</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />Dépenses</span>
              </div>
            </>
          )}
        </Carte>

        <div className="space-y-6">
          <Carte className="p-5">
            <h2 className="mb-4 font-bold">Encaissements par mode</h2>
            {jourStats.chargement && !jourStats.donnees ? <Chargement /> : modes.length === 0 ? <p className="text-sm text-muted">Aucun encaissement ce jour.</p> : (
              <ul className="space-y-3">
                {modes.map(([m, v]) => (
                  <li key={m}>
                    <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{m === 'PENDING' ? 'À crédit' : m}</span><span className="num font-semibold">{fcfa(v)}</span></div>
                    <div className="h-2 rounded-full bg-canvas"><div className="h-2 rounded-full bg-brand" style={{ width: `${(v / totalModes) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </Carte>

          <Carte className="p-5">
            <h2 className="mb-4 font-bold">Ventes par vendeur</h2>
            {vendeurs.length === 0 ? <p className="text-sm text-muted">Pas encore de ventes.</p> : (
              <ul className="space-y-3">
                {vendeurs.map((v) => (
                  <li key={v.userId || v.userName} className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-dark">{(v.userName || '?').charAt(0).toUpperCase()}</div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{v.userName || 'Inconnu'}</p>
                      <div className="mt-1 h-1.5 rounded-full bg-canvas"><div className="h-1.5 rounded-full bg-ink" style={{ width: `${((v.totalSalesAmount || 0) / Math.max(1, totalVendeurs)) * 100}%` }} /></div>
                    </div>
                    <span className="num text-sm font-semibold">{fcfa(v.totalSalesAmount)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-muted">Depuis l'ouverture du business.</p>
          </Carte>
        </div>
      </div>
    </>
  );
}
