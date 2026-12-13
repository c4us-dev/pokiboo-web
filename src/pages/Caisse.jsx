import { useEffect, useMemo, useRef, useState } from 'react';
import { Banknote, Clock, Minus, Plus, ScanBarcode, ShoppingCart, Trash2, X } from 'lucide-react';
import { categories as apiCategories, collecteClient, produits as apiProduits, ventes } from '../lib/services';
import { categorie, produit, vente as lireVente } from '../lib/modeles';
import { estEspeces, useModesPaiement } from '../lib/modesPaiement';
import LogoPaiement from '../ui/LogoPaiement';
import { fcfa } from '../lib/format';
import { session, peut } from '../lib/session';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import Recu from '../ui/Recu';
import { Bouton, Carte, Champ, Erreur, Fenetre, Recherche, Saisie, Squelette, Vide, Vignette, useDonnees } from '../ui/kit';

const clePanier = (id) => `pokiboo_panier_${id}`;

export default function Caisse({ biz }) {
  const notifier = useToast();
  const { donnees, chargement, erreur, recharger, setDonnees } = useDonnees(async () => {
    const [cats, prods] = await Promise.all([apiCategories.duBusiness(biz.id), apiProduits.duBusiness(biz.id)]);
    const categories = cats.map(categorie).filter((c) => c.actif && c.brut.deleted !== true);
    // Un produit d'une catégorie masquée est masqué aussi
    const masquees = new Set(cats.map(categorie).filter((c) => !c.actif || c.brut.deleted === true).map((c) => c.id));
    return {
      categories,
      produits: prods.map(produit).filter((p) => p.actif && p.brut.deleted !== true && !masquees.has(p.categorieId)),
    };
  }, [biz.id]);

  const [filtre, setFiltre] = useState('');
  const [cat, setCat] = useState('');
  const [panier, setPanier] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(clePanier(biz.id))) || [];
    } catch {
      return [];
    }
  });
  const [paiement, setPaiement] = useState(null);
  const [recu, setRecu] = useState(null);
  const [panierMobile, setPanierMobile] = useState(false);
  const recherche = useRef(null);

  useEffect(() => localStorage.setItem(clePanier(biz.id), JSON.stringify(panier)), [panier, biz.id]);

  const produits = useMemo(() => donnees?.produits || [], [donnees]);
  const visibles = useMemo(() => {
    const q = filtre.trim().toLowerCase();
    return produits
      .filter((p) => (!cat || p.categorieId === cat) && (!q || p.nom.toLowerCase().includes(q) || p.code.toLowerCase() === q))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  }, [produits, filtre, cat]);

  const total = panier.reduce((s, l) => s + l.prix * l.quantite, 0);
  const articles = panier.reduce((s, l) => s + l.quantite, 0);

  const ajouter = (p) => {
    const dejaDansPanier = panier.find((l) => l.id === p.id)?.quantite || 0;
    if (dejaDansPanier + 1 > p.stock) notifier(`Stock insuffisant pour « ${p.nom} » (${p.stock} restant).`, 'erreur');
    setPanier((l) => {
      const ligne = l.find((x) => x.id === p.id);
      if (ligne) return l.map((x) => (x.id === p.id ? { ...x, quantite: x.quantite + 1 } : x));
      return [...l, { id: p.id, nom: p.nom, prix: p.prix, photo: p.photo, quantite: 1 }];
    });
  };
  const changer = (id, delta) => setPanier((l) => l.map((x) => (x.id === id ? { ...x, quantite: x.quantite + delta } : x)).filter((x) => x.quantite > 0));
  const fixer = (id, q) => setPanier((l) => l.map((x) => (x.id === id ? { ...x, quantite: Math.max(1, q || 1) } : x)));

  // Lecteur de code-barres USB : il « tape » le code puis Entrée dans la recherche
  const valider = (e) => {
    e.preventDefault();
    const q = filtre.trim().toLowerCase();
    if (!q) return;
    const exact = produits.find((p) => p.code && p.code.toLowerCase() === q);
    const cible = exact || (visibles.length === 1 ? visibles[0] : null);
    if (cible) {
      ajouter(cible);
      setFiltre('');
    } else if (exact === undefined && /^\d{6,}$/.test(q)) {
      notifier('Aucun produit avec ce code-barres.', 'erreur');
    }
  };

  const vendu = (v) => {
    setPanier([]);
    setPaiement(null);
    setPanierMobile(false);
    setRecu(v);
    // Le serveur a déduit le stock : on met à jour l'affichage sans tout recharger
    setDonnees((d) => d && {
      ...d,
      produits: d.produits.map((p) => {
        const l = v.lignes.find((x) => x.id === p.id);
        return l ? { ...p, stock: p.stock - l.quantite } : p;
      }),
    });
    recherche.current?.focus();
  };

  const contenuPanier = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <p className="font-bold">Panier {articles > 0 && <span className="text-muted">· {articles} article{articles > 1 ? 's' : ''}</span>}</p>
        {panier.length > 0 && <button type="button" onClick={() => setPanier([])} className="text-sm font-medium text-muted hover:text-red-600">Vider</button>}
      </div>
      <div className="flex-1 overflow-y-auto">
        {panier.length === 0 ? (
          <Vide icone={ShoppingCart} titre="Panier vide" texte="Cliquez sur un produit ou scannez un code-barres." />
        ) : (
          <ul className="divide-y divide-line">
            {panier.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                <Vignette src={l.photo} alt="" className="h-12 w-12 shrink-0" taille={18} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{l.nom}</p>
                  <p className="num text-xs text-muted">{fcfa(l.prix)} l'unité</p>
                  <p className="num text-sm font-extrabold">{fcfa(l.prix * l.quantite)}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label={l.quantite > 1 ? 'Retirer un' : `Retirer ${l.nom}`} onClick={() => changer(l.id, -1)}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand hover:bg-brand/15">
                    {l.quantite > 1 ? <Minus size={16} /> : <Trash2 size={16} />}
                  </button>
                  <input aria-label="Quantité" value={l.quantite} inputMode="numeric" onChange={(e) => fixer(l.id, parseInt(e.target.value.replace(/\D/g, ''), 10))}
                    className="num w-10 bg-transparent text-center text-base font-extrabold focus:outline-none" />
                  <button type="button" aria-label="Ajouter un" onClick={() => changer(l.id, 1)}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-dark">
                    <Plus size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="border-t border-line p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-sm font-semibold text-muted">Total</span>
          <span className="num text-3xl font-extrabold">{fcfa(total)}</span>
        </div>
        <div className="flex gap-2">
          {/* COMMANDER : droit « Vente à crédit » (non réglée) ; PAYER : droit « Encaisser » */}
          {peut('VENTE_CREDIT') && (
            <BoutonVente icone={Clock} titre="COMMANDER" aide="Payer plus tard" plein={!peut('CAISSE')}
              disabled={!panier.length} onClick={() => setPaiement('commander')} />
          )}
          {peut('CAISSE') && (
            <BoutonVente icone={Banknote} titre="PAYER" aide="Payé maintenant" plein
              disabled={!panier.length} onClick={() => setPaiement('payer')} />
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <EnTete titre="Caisse" sousTitre={biz.nom}>
        <Bouton variante="secondaire" petit onClick={recharger}>Actualiser</Bouton>
      </EnTete>
      <Erreur message={erreur} onReessayer={recharger} />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <section className="min-w-0">
          <form onSubmit={valider} className="mb-4 flex gap-2">
            <Recherche ref={recherche} valeur={filtre} onChange={setFiltre} autoFocus className="flex-1" placeholder="Rechercher un produit ou scanner un code-barres…" />
            <span className="hidden items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs text-muted sm:flex"><ScanBarcode size={16} /> Lecteur prêt</span>
          </form>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {[{ id: '', nom: 'Tout' }, ...(donnees?.categories || [])].map((c) => (
              <button key={c.id || 'tout'} type="button" onClick={() => setCat(c.id)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${cat === c.id ? 'bg-ink text-white' : 'border border-line bg-white text-muted hover:text-ink'}`}>
                {c.nom}
              </button>
            ))}
          </div>

          {chargement && !donnees ? (
            <div aria-busy="true" aria-label="Ouverture de la caisse" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => <Squelette key={i} className="aspect-[4/5] rounded-2xl" />)}
            </div>
          ) : visibles.length === 0 ? (
            <Carte><Vide titre={produits.length ? 'Aucun produit trouvé' : 'Aucun produit en vente'}
              texte={produits.length ? 'Essayez un autre mot ou une autre catégorie.' : 'Ajoutez vos produits dans le Catalogue.'}
              action={!produits.length && <a href="#/catalogue" className="font-semibold text-brand">Ouvrir le catalogue →</a>} /></Carte>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {visibles.map((p) => {
                const rupture = p.stock <= 0;
                const bas = !rupture && p.seuil > 0 && p.stock <= p.seuil;
                return (
                  <button key={p.id} type="button" onClick={() => ajouter(p)}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white text-left transition hover:border-brand hover:shadow-md active:scale-[0.98]">
                    <Vignette src={p.photo} alt="" className="aspect-[4/3] w-full rounded-none" taille={28}
                      sizes="(min-width: 1280px) 220px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" />
                    <div className="flex flex-1 flex-col p-3">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug">{p.nom}</p>
                      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-0.5 pt-2">
                        <p className="num font-extrabold text-brand-dark">{fcfa(p.prix)}</p>
                        <span className={`whitespace-nowrap text-xs font-medium ${rupture ? 'text-red-600' : bas ? 'text-amber-700' : 'text-muted'}`}>
                          {rupture ? 'Rupture' : `${p.stock} en stock`}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="hidden xl:block">
          <Carte className="sticky top-6 h-[calc(100vh-8rem)] overflow-hidden">{contenuPanier}</Carte>
        </aside>
      </div>

      {/* Panier sur petit écran */}
      {articles > 0 && !panierMobile && (
        <button type="button" onClick={() => setPanierMobile(true)}
          className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full bg-brand px-6 py-3.5 font-semibold text-white shadow-xl xl:hidden">
          <ShoppingCart size={18} /> Panier · {articles} · <span className="num">{fcfa(total)}</span>
        </button>
      )}
      {panierMobile && (
        <div className="fixed inset-0 z-40 xl:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setPanierMobile(false)} />
          <div className="absolute inset-x-0 bottom-0 h-[85vh] rounded-t-2xl bg-white">
            <button type="button" aria-label="Fermer le panier" onClick={() => setPanierMobile(false)} className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-muted hover:bg-canvas"><X size={18} /></button>
            {contenuPanier}
          </div>
        </div>
      )}

      <Paiement type={paiement} onFermer={() => setPaiement(null)} biz={biz} panier={panier} total={total} onVendu={vendu} />
      <Recu vente={recu} biz={biz} onFermer={() => setRecu(null)} />
    </>
  );
}

/** type « payer » : payé maintenant (droit Encaisser) ; « commander » : commande non réglée (Vente à crédit). */
function Paiement({ type, onFermer, biz, panier, total, onVendu }) {
  const ouverte = !!type;
  const notifier = useToast();
  const { acceptes: modesBusiness } = useModesPaiement(biz.id);
  // Encaisser : modes payés comptant ; Vente à crédit : commande non réglée
  const acceptes = useMemo(() => (peut('CAISSE') ? modesBusiness : []), [modesBusiness]);
  const [mode, setMode] = useState('');
  const [client, setClient] = useState('');
  const [telephone, setTelephone] = useState('');
  // Réglage de l'admin : nom et numéro demandés à chaque vente, sinon rien
  const { donnees: collecte } = useDonnees(() => collecteClient.lire(biz.id), [biz.id]);
  const [recu, setRecu] = useState('');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const credit = type === 'commander';
  const montantRecu = Number(String(recu).replace(/\s/g, '')) || 0;

  useEffect(() => {
    if (ouverte) {
      setErreur('');
      setRecu('');
    }
  }, [ouverte]);

  // Mode choisi par défaut : le premier accepté (ou à nouveau le premier si le choix n'est plus accepté)
  useEffect(() => {
    if (!acceptes.some((m) => m.nom === mode)) setMode(acceptes[0]?.nom || '');
  }, [acceptes, mode]);

  const valider = async (e) => {
    e.preventDefault();
    if (collecte) {
      if (!client.trim()) return setErreur('Indiquez le nom du client.');
      if (telephone.replace(/\D/g, '').length < 8) return setErreur('Indiquez le numéro du client (8 chiffres au moins).');
    }
    setChargement(true);
    setErreur('');
    const s = session.get();
    const commande = {
      id: `CMD-${Date.now()}-${biz.id}`,
      customerName: collecte ? client.trim() : '',
      customerNum: collecte ? telephone.trim() : '',
      totalAmount: total,
      // Le serveur reconnaît une vente à crédit à son mode de paiement « PENDING »
      paymentMethod: credit ? 'PENDING' : mode,
      codeStructure: biz.id,
      status: credit ? 'PENDING' : 'COMPLETED',
      userId: s.id,
      userName: s.nom,
      items: panier.map((l) => ({ productId: l.id, productName: l.nom, quantity: l.quantite, unitPrice: l.prix })),
      orderDate: new Date().toISOString(),
    };
    try {
      const enregistree = await ventes.creer(commande);
      const v = lireVente(enregistree || { ...commande, totalAmount: credit ? 0 : total, totalCredit: credit ? total : 0 });
      v.lignes = panier.map((l) => ({ id: l.id, nom: l.nom, quantite: l.quantite, prix: l.prix }));
      notifier(credit ? `Vente à crédit enregistrée : ${fcfa(total)}` : `Vente encaissée : ${fcfa(total)}`);
      setClient('');
      setTelephone('');
      setMode('Espèces');
      onVendu(v);
    } catch (err) {
      setErreur(err.message || "La vente n'a pas pu être enregistrée.");
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte={ouverte} onFermer={onFermer} titre={credit ? 'Commander · payer plus tard' : 'Payer maintenant'} sousTitre={`Total : ${fcfa(total)}`}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Retour</Bouton>
        <Bouton type="submit" form="form-paiement" chargement={chargement}>{credit ? 'Enregistrer la commande' : 'Valider le paiement'}</Bouton>
      </>}>
      <form id="form-paiement" onSubmit={valider} className="space-y-4">
        <Erreur message={erreur} />
        {credit && (
          <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            La commande sera enregistrée « Non réglée ». Elle sera encaissée plus tard par le caissier.
          </p>
        )}
        {!credit && <fieldset>
          <legend className="mb-2 text-sm font-semibold">Mode de paiement</legend>
          <div className="grid grid-cols-2 gap-2">
            {acceptes.map((m) => (
              <label key={m.id} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                mode === m.nom ? 'border-brand bg-brand-soft text-brand-dark' : 'border-line hover:bg-canvas'}`}>
                <input type="radio" name="mode" className="sr-only" checked={mode === m.nom} onChange={() => setMode(m.nom)} />
                <LogoPaiement mode={m} className="h-7 w-9" taille={14} />
                <span className="min-w-0 truncate">{m.nom}</span>
              </label>
            ))}
          </div>
        </fieldset>}
        {!credit && estEspeces(mode) && (
          <Champ label="Montant reçu (facultatif)" aide={montantRecu > 0 ? (montantRecu >= total ? `Monnaie à rendre : ${fcfa(montantRecu - total)}` : `Il manque ${fcfa(total - montantRecu)}`) : 'Pour calculer la monnaie à rendre.'}>
            <Saisie inputMode="numeric" value={recu} onChange={(e) => setRecu(e.target.value.replace(/[^\d\s]/g, ''))} placeholder={String(total)} />
          </Champ>
        )}
        {collecte && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ label="Nom du client"><Saisie value={client} onChange={(e) => setClient(e.target.value)} /></Champ>
            <Champ label="Numéro du client"><Saisie type="tel" inputMode="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="70 00 00 00" /></Champ>
          </div>
        )}
      </form>
    </Fenetre>
  );
}

function BoutonVente({ icone: Icone, titre, aide, plein, disabled, onClick }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-2.5 rounded-2xl px-3 py-3 transition disabled:opacity-40 ${
        plein ? 'bg-brand text-white hover:bg-brand-dark' : 'border-2 border-brand text-brand hover:bg-brand-soft'}`}>
      <Icone size={22} />
      <span className="text-left leading-tight">
        <span className="block text-base font-extrabold tracking-wide">{titre}</span>
        <span className="block text-xs font-medium opacity-90">{aide}</span>
      </span>
    </button>
  );
}
