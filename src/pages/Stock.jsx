import { useMemo, useState } from 'react';
import { AlertTriangle, PackagePlus, ScanBarcode } from 'lucide-react';
import { produits as apiProduits } from '../lib/services';
import { produit } from '../lib/modeles';
import { fcfa, lireNombre, nombre } from '../lib/format';
import { estGestionnaire } from '../lib/session';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import { Indicateur } from './Ventes';
import { Bouton, Carte, Chargement, Champ, Erreur, Fenetre, Pastille, Recherche, Saisie, Vide, Vignette, useDonnees } from '../ui/kit';

const niveau = (p) => (p.stock <= 0 ? 'rupture' : p.seuil > 0 && p.stock <= p.seuil ? 'bas' : 'ok');

export default function Stock({ biz }) {
  const notifier = useToast();
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(
    async () => (await apiProduits.duBusiness(biz.id)).filter((p) => p.deleted !== true).map(produit),
    [biz.id],
  );
  const [filtre, setFiltre] = useState('alertes');
  const [q, setQ] = useState('');
  const [entree, setEntree] = useState(null);
  const [scan, setScan] = useState(false);
  const gestion = estGestionnaire();

  const tous = donnees || [];
  const ruptures = tous.filter((p) => niveau(p) === 'rupture').length;
  const bas = tous.filter((p) => niveau(p) === 'bas').length;
  const valeur = tous.reduce((s, p) => s + Math.max(0, p.stock) * (p.prixAchat || p.prix), 0);

  const liste = useMemo(() => {
    const t = q.trim().toLowerCase();
    return tous
      .filter((p) => (filtre === 'tout' || niveau(p) !== 'ok') && (!t || p.nom.toLowerCase().includes(t) || p.code === q.trim()))
      .sort((a, b) => a.stock - b.stock || a.nom.localeCompare(b.nom, 'fr'));
  }, [tous, filtre, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const ajoute = (id, quantite) => {
    setDonnees((l) => l.map((p) => (p.id === id ? { ...p, stock: p.stock + quantite } : p)));
    setEntree(null);
  };

  return (
    <>
      <EnTete titre="Stock" sousTitre="Niveaux, alertes et réapprovisionnement.">
        {gestion && <Bouton variante="secondaire" icone={ScanBarcode} onClick={() => setScan(true)}>Entrée par code-barres</Bouton>}
      </EnTete>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Indicateur libelle="Ruptures" valeur={ruptures} ton={ruptures ? 'danger' : 'ok'} />
        <Indicateur libelle="Stock bas" valeur={bas} ton={bas ? 'attention' : 'ok'} />
        <Indicateur libelle="Valeur du stock" valeur={fcfa(valeur)} detail="Au prix d'achat (ou de vente s'il manque)." />
      </div>

      <Carte>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="flex gap-1.5">
            {[['alertes', `À réapprovisionner (${ruptures + bas})`], ['tout', 'Tous les produits']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setFiltre(k)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ${filtre === k ? 'bg-ink text-white' : 'text-muted hover:bg-canvas'}`}>{l}</button>
            ))}
          </div>
          <Recherche valeur={q} onChange={setQ} className="ml-auto w-full sm:w-64" />
        </div>
        <div className="p-4 pt-0"><Erreur message={erreur} onReessayer={recharger} /></div>
        {chargement && !donnees ? <Chargement /> : liste.length === 0 ? (
          <Vide icone={filtre === 'alertes' ? PackagePlus : undefined} titre={filtre === 'alertes' ? 'Aucune alerte' : 'Aucun produit'}
            texte={filtre === 'alertes' ? 'Tous vos produits sont au-dessus de leur seuil.' : ''} />
        ) : (
          <ul className="divide-y divide-line">
            {liste.map((p) => {
              const n = niveau(p);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-4 px-4 py-3">
                  <Vignette src={p.photo} className="h-11 w-11" taille={18} />
                  <div className="min-w-40 flex-1">
                    <p className="font-semibold">{p.nom}</p>
                    <p className="text-xs text-muted">{p.seuil > 0 ? `Seuil d'alerte : ${nombre(p.seuil)}` : "Pas de seuil d'alerte"}</p>
                  </div>
                  <div className="text-right">
                    <p className={`num text-lg font-extrabold ${n === 'rupture' ? 'text-red-700' : n === 'bas' ? 'text-amber-700' : ''}`}>{nombre(p.stock)}</p>
                    {n === 'rupture' ? <Pastille ton="danger"><AlertTriangle size={12} />Rupture</Pastille> : n === 'bas' ? <Pastille ton="attention">Stock bas</Pastille> : <Pastille ton="ok">OK</Pastille>}
                  </div>
                  {gestion && <Bouton variante="secondaire" petit icone={PackagePlus} onClick={() => setEntree(p)}>Entrée</Bouton>}
                </li>
              );
            })}
          </ul>
        )}
      </Carte>

      <EntreeStock produit={entree} onFermer={() => setEntree(null)} onAjoute={(q2) => { notifier(`${q2} unité(s) ajoutée(s) au stock de « ${entree.nom} ».`); ajoute(entree.id, q2); }} />
      <EntreeParCode ouverte={scan} biz={biz} produits={tous} onFermer={() => setScan(false)} onAjoute={(p, q2) => { notifier(`+${q2} · ${p.nom}`); ajoute(p.id, q2); setScan(true); }} />
    </>
  );
}

function EntreeStock({ produit: p, onFermer, onAjoute }) {
  const [quantite, setQuantite] = useState('');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  if (!p) return null;

  const valider = async (e) => {
    e.preventDefault();
    const q = lireNombre(quantite);
    if (!q || q <= 0) return setErreur('Indiquez la quantité reçue.');
    setChargement(true);
    setErreur('');
    try {
      // Même appel que l'écran d'alertes de l'app mobile : une déduction négative ajoute au stock
      await apiProduits.ajusterStock(p.id, -q);
      setQuantite('');
      onAjoute(q);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte onFermer={onFermer} titre="Entrée de stock" sousTitre={`${p.nom} · stock actuel ${nombre(p.stock)}`}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton type="submit" form="form-entree" chargement={chargement}>Ajouter au stock</Bouton>
      </>}>
      <form id="form-entree" onSubmit={valider} className="space-y-4">
        <Erreur message={erreur} />
        <Champ label="Quantité reçue" aide={lireNombre(quantite) > 0 ? `Nouveau stock : ${nombre(p.stock + lireNombre(quantite))}` : ''}>
          <Saisie autoFocus inputMode="decimal" value={quantite} onChange={(e) => setQuantite(e.target.value.replace(/[^\d,.]/g, ''))} />
        </Champ>
      </form>
    </Fenetre>
  );
}

function EntreeParCode({ ouverte, biz, produits, onFermer, onAjoute }) {
  const [code, setCode] = useState('');
  const [quantite, setQuantite] = useState('1');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const trouve = produits.find((p) => p.code && p.code === code.trim());

  const valider = async (e) => {
    e.preventDefault();
    const q = lireNombre(quantite);
    if (!code.trim()) return;
    if (!trouve) return setErreur('Aucun produit avec ce code-barres. Ajoutez-le dans le Catalogue.');
    if (!q || q <= 0) return setErreur('Indiquez une quantité.');
    setChargement(true);
    setErreur('');
    try {
      await apiProduits.entreeStock(trouve.code, biz.id, q);
      setCode('');
      setQuantite('1');
      onAjoute(trouve, q);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={ouverte} onFermer={() => { setCode(''); setErreur(''); onFermer(); }} titre="Entrée par code-barres"
      sousTitre="Scannez chaque article reçu : le lecteur valide automatiquement.">
      <form onSubmit={valider} className="space-y-4">
        <Erreur message={erreur} />
        <div className="grid grid-cols-[1fr_100px] gap-3">
          <Champ label="Code-barres"><Saisie autoFocus value={code} onChange={(e) => { setCode(e.target.value); setErreur(''); }} /></Champ>
          <Champ label="Quantité"><Saisie inputMode="decimal" value={quantite} onChange={(e) => setQuantite(e.target.value.replace(/[^\d,.]/g, ''))} /></Champ>
        </div>
        {trouve && <p className="rounded-xl bg-canvas px-3 py-2 text-sm"><b>{trouve.nom}</b> · stock actuel {nombre(trouve.stock)}</p>}
        <Bouton type="submit" chargement={chargement} className="w-full">Ajouter</Bouton>
      </form>
    </Fenetre>
  );
}
