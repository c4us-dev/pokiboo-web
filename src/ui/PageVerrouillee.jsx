import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { business } from '../lib/services';
import { jour } from '../lib/format';
import { NOM_OPTION, OPTION_DE_PAGE, optionsOffre } from '../lib/offre';
import { Carte, Vide } from './kit';

const CONTACT = 'Contactez Pokiboo : support@c4uslabs.io ou WhatsApp +226 61 61 61 34.';

/** Page que l'offre du business n'ouvre pas : abonnement expiré, ou option absente de l'offre. */
export default function PageVerrouillee({ raison, chemin, biz }) {
  const option = OPTION_DE_PAGE[chemin];
  const offre = useOffreQuiInclut(raison === 'offre' ? option : null);

  if (raison === 'expire') {
    return (
      <Carte>
        <Vide icone={Lock} titre="Abonnement expiré"
          texte={`L'abonnement de ${biz.nom} a pris fin${biz.finAcces ? ` le ${jour(biz.finAcces)}` : ''}. Le catalogue et le stock restent accessibles, mais plus les ventes ni leur consultation. ${CONTACT}`} />
      </Carte>
    );
  }
  return (
    <Carte>
      <Vide icone={Lock} titre={offre ? `Disponible avec l'offre ${offre}` : 'Non inclus dans votre offre'}
        texte={`${NOM_OPTION[option] || 'Cette fonctionnalité'} ne fait pas partie de l'offre ${biz.plan || 'actuelle'} de ${biz.nom}. ${CONTACT}`} />
    </Carte>
  );
}

// Offres sans priorité (brouillons) en dernier
const rang = (p) => (p.priorite == null ? Infinity : Number(p.priorite));

/** Première offre active (par priorité, puis la moins chère) qui inclut l'option. */
function useOffreQuiInclut(option) {
  const [nom, setNom] = useState('');
  useEffect(() => {
    if (!option) return undefined;
    let actif = true;
    business.plans().then((plans) => {
      const ok = plans
        .filter((p) => p.isActive !== false && p.active !== false && optionsOffre(p)[option])
        .sort((a, b) => rang(a) - rang(b) || (Number(a.cout) || 0) - (Number(b.cout) || 0));
      if (actif) setNom(ok[0]?.name || '');
    }).catch(() => {});
    return () => {
      actif = false;
    };
  }, [option]);
  return nom;
}
