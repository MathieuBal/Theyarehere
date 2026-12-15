# They Are Here — Village / Idle 0.4

Idle RPG de guerre d'usure en portrait, autonome, sans dépendance. Pour GitHub Pages : branche main, dossier / (root).

## Boucle principale
- Départ : 0 or, 0 gemme, aucun héros, aucun pouvoir et aucune unité sur le terrain. Le campement initial gratuit autorise les premières invocations.
- En combat, activer les invocations gratuites et automatiques. Aucune dépense d'or pendant la bataille.
- Chaque niveau contient une horde finie (750 au niveau 1, puis +48 %). Le résultat dépend de la horde restante et des 100 PC de la base, pas du temps.
- Retour au village après victoire ou défaite : l'or gagné est transféré. Améliorer les bâtiments existants ou économiser.
- Une victoire débloque la construction du bâtiment du palier suivant, à payer en or. Campement, caserne, atelier alchimique, archerie, bastion.
- Les expéditions précédentes sont rejouables.

## Collection indépendante
Chaque niveau a deux défis à récompense unique : victoire sans brèche (60 gemmes), victoire sans héros ni pouvoir équipé (40 gemmes).
Tirage d'un héros ou d'un pouvoir contre 40 gemmes, trois résultats équiprobables par catégorie, aucune monnaie réelle. Les doublons sont cumulés : une copie pour le niveau 1, trois copies totales pour le niveau 2, six pour le niveau 3. Un héros et un pouvoir équipables. Trois héros et trois pouvoirs avec des effets distincts.

## Sauvegarde et tests
Sauvegarde locale dans le navigateur, nouvelle clé de sauvegarde (l'ancien prototype reste séparé). Pas de gains hors connexion. Simulations JavaScript avec DOM et Canvas simulés : deux séries de tests ont donné deux défaites puis une victoire au niveau 1, avec achat d'améliorations entre les combats. Tests fonctionnels de déblocage, sauvegarde, récompenses uniques, tirage et équipement. Équilibrage provisoire et rendu/tactile sur navigateur mobile non vérifiés pour cette version.

## Archive
archive/contremaree-dernier-phare.html : ancienne proposition d'extraction, conservée séparément.
