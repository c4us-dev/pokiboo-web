import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Barcode, FolderPlus, MoreHorizontal, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { categories as apiCategories, produits as apiProduits } from '../lib/services';
import { categorie, produit } from '../lib/modeles';
import { fcfa, lireNombre, nombre } from '../lib/format';
import { EnTete } from '../ui/Coque';
import { useToast } from '../ui/toast';
import { Bouton, Carte, Chargement, Champ, ChoixPhoto, Erreur, Fenetre, Liste, Pastille, Recherche, Saisie, Vide, Vignette, Zone, useConfirmation, useDonnees } from '../ui/kit';

export default function Catalogue({ biz }) {
  const notifier = useToast();
  const [confirmer, fenetreConfirmation] = useConfirmation();
  const { donnees, chargement, erreur, recharger } = useDonnees(async () => {
    const [cats, prods] = await Promise.all([apiCategories.duBusiness(biz.id), apiProduits.duBusiness(biz.id)]);
    return {
      categories: cats.filter((c) => c.deleted !== true).map(categorie).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
      produits: prods.filter((p) => p.deleted !== true).map(produit).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    };
  }, [biz.id]);
  const [catActive, setCatActive] = useState('');
  const [q, setQ] = useState('');
  const [editionCat, setEditionCat] = useState(null); // {} = nouvelle
  const [editionProd, setEditionProd] = useState(null);

  const cats = useMemo(() => donnees?.categories || [], [donnees]);
  const prods = useMemo(() => donnees?.produits || [], [donnees]);
  const compte = useMemo(() => prods.reduce((m, p) => ({ ...m, [p.categorieId]: (m[p.categorieId] || 0) + 1 }), {}), [prods]);
  const visibles = prods.filter((p) => (!catActive || p.categorieId === catActive)
    && (!q.trim() || p.nom.toLowerCase().includes(q.trim().toLowerCase()) || p.code === q.trim()));
  const nomCat = (id) => cats.find((c) => c.id === id)?.nom || '—';

  const action = async (promesse, message) => {
    try {
      await promesse;
      notifier(message);
      recharger();
    } catch (e) {
      notifier(e.message, 'erreur');
    }
  };

  const supprimerCat = async (c) => {
    if (compte[c.id]) return notifier(`Videz d'abord la catégorie « ${c.nom} » (${compte[c.id]} produit(s)).`, 'erreur');
    if (await confirmer({ titre: `Supprimer « ${c.nom} » ?`, texte: 'La catégorie disparaîtra du catalogue et de la caisse.', action: 'Supprimer', danger: true })) {
      if (catActive === c.id) setCatActive('');
      action(apiCategories.supprimer(c.id), 'Catégorie supprimée.');
    }
  };

  const supprimerProd = async (p) => {
    if (await confirmer({ titre: `Supprimer « ${p.nom} » ?`, texte: 'Le produit disparaîtra du catalogue et de la caisse. Les ventes passées restent enregistrées.', action: 'Supprimer', danger: true })) {
      action(apiProduits.supprimer(p.id), 'Produit supprimé.');
    }
  };

  return (
    <>
      <EnTete titre="Catalogue" sousTitre={`${cats.length} catégorie(s) · ${prods.length} produit(s)`}>
        <Bouton variante="secondaire" icone={FolderPlus} onClick={() => setEditionCat({})}>Catégorie</Bouton>
        <Bouton icone={Plus} disabled={!cats.length} title={cats.length ? '' : "Créez d'abord une catégorie"} onClick={() => setEditionProd({ categorieId: catActive || cats[0]?.id })}>Produit</Bouton>
      </EnTete>
      <Erreur message={erreur} onReessayer={recharger} />

      {chargement && !donnees ? <Chargement /> : cats.length === 0 ? (
        <Carte><Vide icone={Tags} titre="Votre catalogue est vide" texte="Commencez par créer une catégorie (ex. Boissons, Alimentation), puis ajoutez vos produits."
          action={<Bouton icone={FolderPlus} onClick={() => setEditionCat({})}>Créer une catégorie</Bouton>} /></Carte>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <Carte className="h-fit p-2">
            <button type="button" onClick={() => setCatActive('')}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm ${!catActive ? 'bg-brand-soft font-semibold text-brand-dark' : 'hover:bg-canvas'}`}>
              Tous les produits <span className="text-muted">{prods.length}</span>
            </button>
            {cats.map((c) => (
              <div key={c.id} className={`group flex items-center gap-2 rounded-xl pr-1 ${catActive === c.id ? 'bg-brand-soft' : 'hover:bg-canvas'}`}>
                <button type="button" onClick={() => setCatActive(c.id)} className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-left text-sm">
                  <Vignette src={c.photo} icone={Tags} className="h-8 w-8" taille={14} />
                  <span className={`flex-1 truncate ${catActive === c.id ? 'font-semibold text-brand-dark' : ''} ${c.actif ? '' : 'text-muted line-through'}`}>{c.nom}</span>
                  <span className="text-muted">{compte[c.id] || 0}</span>
                </button>
                <MenuActions actions={[
                  ['Modifier', () => setEditionCat(c)],
                  [c.actif ? 'Masquer de la caisse' : 'Afficher en caisse', () => action(apiCategories.activer(c.id, !c.actif), c.actif ? 'Catégorie masquée.' : 'Catégorie affichée.')],
                  ['Supprimer', () => supprimerCat(c), true],
                ]} />
              </div>
            ))}
          </Carte>

          <Carte>
            <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
              <p className="font-bold">{catActive ? nomCat(catActive) : 'Tous les produits'}</p>
              <Recherche valeur={q} onChange={setQ} placeholder="Rechercher…" className="ml-auto w-full sm:w-64" />
            </div>
            {visibles.length === 0 ? (
              <Vide titre="Aucun produit" texte={q ? 'Aucun produit ne correspond.' : 'Ajoutez votre premier produit dans cette catégorie.'}
                action={!q && <Bouton icone={Plus} onClick={() => setEditionProd({ categorieId: catActive || cats[0]?.id })}>Ajouter un produit</Bouton>} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                      <th className="px-4 py-3 font-semibold">Produit</th>
                      <th className="px-4 py-3 text-right font-semibold">Prix</th>
                      <th className="px-4 py-3 text-right font-semibold">Marge</th>
                      <th className="px-4 py-3 text-right font-semibold">Stock</th>
                      <th className="px-4 py-3 font-semibold">Statut</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {visibles.map((p) => {
                      const marge = p.prixAchat > 0 ? p.prix - p.prixAchat : null;
                      return (
                        <tr key={p.id} className="hover:bg-canvas/60">
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-3">
                              <Vignette src={p.photo} className="h-10 w-10" taille={16} />
                              <div className="min-w-0">
                                <p className="truncate font-semibold">{p.nom}</p>
                                <p className="truncate text-xs text-muted">{!catActive && `${nomCat(p.categorieId)} · `}{p.code || 'Sans code-barres'}</p>
                              </div>
                            </div>
                          </td>
                          <td className="num whitespace-nowrap px-4 py-2.5 text-right font-semibold">{fcfa(p.prix)}</td>
                          <td className={`num whitespace-nowrap px-4 py-2.5 text-right ${marge === null ? 'text-muted' : marge < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                            {marge === null ? '—' : fcfa(marge)}
                          </td>
                          <td className="num whitespace-nowrap px-4 py-2.5 text-right">
                            <span className={p.stock <= 0 ? 'font-semibold text-red-700' : p.seuil > 0 && p.stock <= p.seuil ? 'font-semibold text-amber-700' : ''}>{nombre(p.stock)}</span>
                          </td>
                          <td className="px-4 py-2.5">{p.actif ? <Pastille ton="ok">En vente</Pastille> : <Pastille>Masqué</Pastille>}</td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="flex justify-end gap-1">
                              <button type="button" aria-label={`Modifier ${p.nom}`} onClick={() => setEditionProd(p)} className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-ink"><Pencil size={16} /></button>
                              <MenuActions actions={[
                                [p.actif ? 'Masquer de la caisse' : 'Remettre en vente', () => action(apiProduits.activer(p.id, !p.actif), p.actif ? 'Produit masqué.' : 'Produit remis en vente.')],
                                ['Supprimer', () => supprimerProd(p), true],
                              ]} />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Carte>
        </div>
      )}

      <FormCategorie cat={editionCat} biz={biz} onFermer={() => setEditionCat(null)} onEnregistre={() => { setEditionCat(null); recharger(); }} />
      <FormProduit prod={editionProd} cats={cats} prods={prods} biz={biz} onFermer={() => setEditionProd(null)} onEnregistre={() => { setEditionProd(null); recharger(); }} />
      {fenetreConfirmation}
    </>
  );
}

/**
 * Menu « … » d'une ligne. Affiché par-dessus la page (position fixe, hors du tableau) : dans le tableau
 * à défilement horizontal, il était coupé sous la dernière ligne. S'ouvre vers le haut si la place manque.
 */
function MenuActions({ actions }) {
  const [position, setPosition] = useState(null);
  const bouton = useRef(null);
  const ouvert = position !== null;
  const fermer = () => setPosition(null);

  const basculer = () => {
    if (ouvert) return fermer();
    const r = bouton.current.getBoundingClientRect();
    const hauteur = actions.length * 40 + 12;
    const versLeHaut = r.bottom + hauteur + 8 > window.innerHeight && r.top > hauteur + 8;
    setPosition({ droite: Math.max(8, window.innerWidth - r.right), ...(versLeHaut ? { bas: window.innerHeight - r.top + 4 } : { haut: r.bottom + 4 }) });
  };

  // La page défile ou la fenêtre change de taille : le menu, placé à l'écran, se referme
  useEffect(() => {
    if (!ouvert) return undefined;
    window.addEventListener('scroll', fermer, true);
    window.addEventListener('resize', fermer);
    return () => {
      window.removeEventListener('scroll', fermer, true);
      window.removeEventListener('resize', fermer);
    };
  }, [ouvert]);

  return (
    <div className="relative">
      <button ref={bouton} type="button" aria-label="Plus d'actions" aria-expanded={ouvert} onClick={basculer} onBlur={() => setTimeout(fermer, 150)}
        className="rounded-lg p-2 text-muted hover:bg-white hover:text-ink">
        <MoreHorizontal size={16} />
      </button>
      {ouvert && createPortal(
        <div role="menu" style={{ position: 'fixed', right: position.droite, top: position.haut, bottom: position.bas }}
          className="z-50 w-52 rounded-xl border border-line bg-white py-1 text-left shadow-lg">
          {actions.map(([libelle, fn, danger]) => (
            <button key={libelle} type="button" role="menuitem" onMouseDown={(e) => e.preventDefault()} onClick={() => { fermer(); fn(); }}
              className={`block w-full px-4 py-2 text-left text-sm hover:bg-canvas ${danger ? 'text-red-700' : ''}`}>{libelle}</button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

/** Limite de l'offre atteinte : le message du serveur dit ce qui bloque, quoi faire et qui contacter. */
const messageLimite = (e) => e.message;

function FormCategorie({ cat, biz, onFermer, onEnregistre }) {
  const notifier = useToast();
  const nouvelle = cat && !cat.id;
  const [nom, setNom] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const [pour, setPour] = useState(null);
  if (cat !== pour) {
    setPour(cat);
    setNom(cat?.nom || '');
    setDescription(cat?.description || '');
    setPhoto(null);
    setErreur('');
  }
  if (!cat) return null;

  const valider = async (e) => {
    e.preventDefault();
    if (nom.trim().length < 2) return setErreur('Indiquez le nom de la catégorie.');
    setChargement(true);
    setErreur('');
    try {
      const corps = { nameCat: nom.trim(), description: description.trim(), codeStructure: biz.id };
      const r = nouvelle ? await apiCategories.creer(corps) : await apiCategories.modifier(cat.id, corps);
      if (photo) await apiCategories.photo(String(r?.id ?? cat.id), photo).catch(() => notifier("La photo n'a pas pu être envoyée.", 'erreur'));
      notifier(nouvelle ? 'Catégorie créée.' : 'Catégorie modifiée.');
      onEnregistre();
    } catch (err) {
      setErreur(messageLimite(err));
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte onFermer={onFermer} titre={nouvelle ? 'Nouvelle catégorie' : 'Modifier la catégorie'}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton type="submit" form="form-cat" chargement={chargement}>Enregistrer</Bouton>
      </>}>
      <form id="form-cat" onSubmit={valider} className="space-y-4">
        <Erreur message={erreur} />
        <ChoixPhoto fichier={photo} urlActuelle={cat.photo} onChange={setPhoto} />
        <Champ label="Nom"><Saisie value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. Boissons" /></Champ>
        <Champ label="Description (facultatif)"><Zone value={description} onChange={(e) => setDescription(e.target.value)} /></Champ>
      </form>
    </Fenetre>
  );
}

const codeAleatoire = () => `200${Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('')}`;

function FormProduit({ prod, cats, prods, biz, onFermer, onEnregistre }) {
  const notifier = useToast();
  const nouveau = prod && !prod.id;
  const [f, setF] = useState({});
  const [photo, setPhoto] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const [erreurs, setErreurs] = useState({});
  const [pour, setPour] = useState(null);
  if (prod !== pour) {
    setPour(prod);
    setF({
      nom: prod?.nom || '',
      description: prod?.description || '',
      categorieId: prod?.categorieId || cats[0]?.id || '',
      prix: prod?.prix ? String(prod.prix) : '',
      prixAchat: prod?.prixAchat ? String(prod.prixAchat) : '',
      stock: prod?.id ? String(prod.stock) : '',
      seuil: prod?.seuil ? String(prod.seuil) : '',
      code: prod?.code || '',
    });
    setPhoto(null);
    setErreur('');
    setErreurs({});
  }
  if (!prod) return null;
  const maj = (k, filtre) => (e) => setF({ ...f, [k]: filtre ? e.target.value.replace(/[^\d\s,.]/g, '') : e.target.value });
  const prix = lireNombre(f.prix);
  const achat = lireNombre(f.prixAchat);
  const marge = prix !== null && achat ? prix - achat : null;

  const valider = async (e) => {
    e.preventDefault();
    const err = {};
    const nom = f.nom.trim();
    if (nom.length < 2) err.nom = 'Indiquez le nom du produit.';
    else if (prods.some((p) => p.id !== prod.id && p.categorieId === f.categorieId && p.nom.toLowerCase() === nom.toLowerCase())) err.nom = 'Un produit porte déjà ce nom dans cette catégorie.';
    if (!f.categorieId) err.categorieId = 'Choisissez une catégorie.';
    if (prix === null || prix <= 0) err.prix = 'Indiquez un prix de vente.';
    if (f.code.trim() && prods.some((p) => p.id !== prod.id && p.code === f.code.trim())) err.code = 'Ce code-barres est déjà utilisé par un autre produit.';
    setErreurs(err);
    if (Object.keys(err).length) return;

    setChargement(true);
    setErreur('');
    const corps = {
      productName: nom,
      productDescription: f.description.trim(),
      // Vide → null : le serveur refuse deux codes-barres identiques, même vides, dans un business.
      productQrCode: f.code.trim() || null,
      productPrice: prix,
      prixAchat: achat ?? 0,
      categoryId: f.categorieId,
      productQte: lireNombre(f.stock) ?? 0,
      stockAlert: lireNombre(f.seuil) ?? 0,
      codeStructure: biz.id,
    };
    try {
      const r = nouveau ? await apiProduits.creer(corps) : await apiProduits.modifier(prod.id, { ...corps, favoris: prod.brut.favoris ?? false });
      if (photo) await apiProduits.photo(String(r?.id ?? prod.id), photo).catch(() => notifier("La photo n'a pas pu être envoyée.", 'erreur'));
      notifier(nouveau ? 'Produit ajouté.' : 'Produit modifié.');
      onEnregistre();
    } catch (err2) {
      setErreur(messageLimite(err2));
    } finally {
      setChargement(false);
    }
  };

  return (
    <Fenetre ouverte large onFermer={onFermer} titre={nouveau ? 'Nouveau produit' : 'Modifier le produit'}
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Annuler</Bouton>
        <Bouton type="submit" form="form-prod" chargement={chargement}>Enregistrer</Bouton>
      </>}>
      <form id="form-prod" onSubmit={valider} className="space-y-5" noValidate>
        <Erreur message={erreur} />
        <ChoixPhoto fichier={photo} urlActuelle={prod.photo} onChange={setPhoto} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Champ label="Nom" erreur={erreurs.nom} className="sm:col-span-2"><Saisie value={f.nom} onChange={maj('nom')} placeholder="Ex. Coca-Cola 33 cl" /></Champ>
          <Champ label="Catégorie" erreur={erreurs.categorieId}>
            <Liste value={f.categorieId} onChange={maj('categorieId')}>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </Liste>
          </Champ>
          <Champ label="Code-barres" erreur={erreurs.code} aide="Scannez-le avec un lecteur, ou générez-en un.">
            <div className="flex gap-2">
              <Saisie value={f.code} onChange={maj('code')} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
              <Bouton variante="secondaire" icone={Barcode} title="Générer un code" onClick={() => setF({ ...f, code: codeAleatoire() })} />
            </div>
          </Champ>
        </div>

        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-semibold">Prix</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ label="Prix de vente (FCFA)" erreur={erreurs.prix}><Saisie inputMode="decimal" value={f.prix} onChange={maj('prix', true)} /></Champ>
            <Champ label="Prix d'achat (FCFA)" aide="Facultatif, pour suivre votre marge."><Saisie inputMode="decimal" value={f.prixAchat} onChange={maj('prixAchat', true)} /></Champ>
          </div>
          {marge !== null && (
            <p className={`mt-3 text-sm font-medium ${marge < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
              {marge < 0 ? `Vente à perte : ${fcfa(-marge)} par unité` : `Marge : ${fcfa(marge)} par unité (+${Math.round((marge / achat) * 100)} %)`}
            </p>
          )}
        </fieldset>

        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-semibold">Stock</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ label={nouveau ? 'Quantité initiale' : 'Quantité en stock'} aide={nouveau ? '' : 'Pour une livraison, utilisez plutôt « Entrée de stock ».'}>
              <Saisie inputMode="decimal" value={f.stock} onChange={maj('stock', true)} placeholder="0" />
            </Champ>
            <Champ label="Seuil d'alerte" aide="Alerte quand le stock descend à ce niveau."><Saisie inputMode="decimal" value={f.seuil} onChange={maj('seuil', true)} placeholder="0" /></Champ>
          </div>
        </fieldset>

        <Champ label="Description (facultatif)"><Zone value={f.description} onChange={maj('description')} /></Champ>
        {!nouveau && (
          <p className="flex items-center gap-1.5 text-xs text-muted"><Trash2 size={12} /> Pour supprimer ce produit, utilisez le menu « … » dans la liste.</p>
        )}
      </form>
    </Fenetre>
  );
}
