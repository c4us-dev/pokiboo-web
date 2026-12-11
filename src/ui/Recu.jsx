import { Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { fcfa, nombre, dateHeure } from '../lib/format';
import { STATUTS } from '../lib/modeles';
import { Bouton, Fenetre } from './kit';

/** Reçu d'une vente, imprimable sur une imprimante de tickets (80 mm) ou en A4. */
export default function Recu({ vente, biz, onFermer }) {
  if (!vente) return null;
  const statut = STATUTS[vente.statut];
  return (
    <Fenetre ouverte onFermer={onFermer} titre="Reçu"
      pied={<>
        <Bouton variante="secondaire" onClick={onFermer}>Fermer</Bouton>
        <Bouton icone={Printer} onClick={() => window.print()}>Imprimer</Bouton>
      </>}>
      <div className="print-zone mx-auto max-w-xs font-mono text-[13px] leading-relaxed text-ink">
        <div className="text-center">
          <p className="text-base font-bold">{biz?.nom}</p>
          {biz?.ville && <p>{biz.ville}</p>}
          {biz?.brut?.phone1Structure && <p>Tél. {biz.brut.phone1Structure}</p>}
          <p className="mt-1 font-bold">REÇU DE VENTE</p>
        </div>
        <div className="my-3 border-t border-dashed border-ink/40" />
        <p>N° {vente.id}</p>
        <p>{dateHeure(vente.date)}</p>
        {vente.vendeur && <p>Vendeur : {vente.vendeur}</p>}
        {(vente.client || vente.telephone) && <p>Client : {[vente.client, vente.telephone].filter(Boolean).join(' · ')}</p>}
        <div className="my-3 border-t border-dashed border-ink/40" />
        {vente.lignes.map((l, i) => (
          <div key={i} className="mb-1">
            <p>{l.nom}</p>
            <p className="flex justify-between"><span>{l.quantite} × {fcfa(l.prix)}</span><span>{fcfa(l.quantite * l.prix)}</span></p>
          </div>
        ))}
        <div className="my-3 border-t border-dashed border-ink/40" />
        <p className="flex justify-between text-base font-bold"><span>TOTAL</span><span>{fcfa(vente.total)}</span></p>
        {vente.credit > 0 && <>
          <p className="flex justify-between"><span>Payé</span><span>{fcfa(vente.paye)}</span></p>
          <p className="flex justify-between font-bold"><span>Reste dû</span><span>{fcfa(vente.credit)}</span></p>
        </>}
        <p className="mt-1">Paiement : {vente.statut === 'PENDING' ? 'À crédit' : vente.mode}</p>
        {vente.points > 0 && vente.statut !== 'CANCELLED' && <p>Points fidélité gagnés : {nombre(vente.points)}</p>}
        {statut && vente.statut === 'CANCELLED' && <p className="font-bold">VENTE ANNULÉE</p>}
        <div className="my-3 flex justify-center">
          {/* Même contenu que le reçu mobile : le numéro de la vente */}
          <QRCodeSVG value={String(vente.id)} size={96} level="M" />
        </div>
        <div className="my-3 border-t border-dashed border-ink/40" />
        <p className="text-center">Merci de votre visite !</p>
        <p className="text-center text-[11px]">Pokiboo · Une solution C4US</p>
      </div>
    </Fenetre>
  );
}
