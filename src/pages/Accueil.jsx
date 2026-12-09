/** Cadre des pages publiques (connexion, inscription) : panneau de marque + formulaire. */
export default function CadrePublic({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand to-brand-dark p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <img src="/pokiboo.png" alt="" className="h-11 w-11 rounded-xl bg-white/10" />
          <span className="text-2xl font-extrabold tracking-tight">Pokiboo</span>
        </div>
        <div>
          <h2 className="max-w-md text-4xl font-extrabold leading-tight">Caisse, stock et ventes de votre boutique, au même endroit.</h2>
          <ul className="mt-8 space-y-3 text-white/90">
            <li>✓ Encaissez en quelques clics, espèces ou mobile money</li>
            <li>✓ Suivez le stock et recevez les alertes de rupture</li>
            <li>✓ Retrouvez vos ventes, crédits et dépenses du jour</li>
            <li>✓ Les mêmes données que sur l'application mobile</li>
          </ul>
        </div>
        <p className="text-sm text-white/75">Une solution C4US</p>
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-white/10" />
      </section>
      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img src="/pokiboo.png" alt="" className="h-10 w-10 rounded-xl" />
            <span className="text-xl font-extrabold tracking-tight">Pokiboo</span>
          </div>
          {children}
        </div>
      </section>
    </div>
  );
}
