# They Are Here — La Brèche

Idle RPG de guerre d'usure, format portrait. Prototype autonome, sans dépendance externe.

## Jouer
Ouvrir `index.html` dans un navigateur. Pour GitHub Pages : branche `main`, dossier `/ (root)`. Le jeu ne nécessite ni serveur applicatif ni compilation.

## Boucle Idle 0.2
- Deux colonnes de créatures convergent vers la porte ; soldats et héros remontent automatiquement le courant.
- Une horde finie par niveau : 750, 1110, 1643, 2431… (+48 % par niveau, arrondi, plafond technique 100 000).
- Même carte pour les niveaux de cette version. Pas de temps limite ni de score de vitesse.
- La porte commence à 100 PC. Les ennemis qui l'atteignent sont neutralisés au prix de PC. Le bilan distingue ces brèches des éliminations de l'armée.
- Victoire si la horde est épuisée et la porte tient ; échec si elle tombe. Or et améliorations conservés dans les deux cas. Porte réparée à chaque nouveau niveau ou tentative.
- Améliorations de cadence et dégâts, à coût croissant. Doctrine au choix pour 160 or : Piquiers ou Alchimistes.
- Auto + facultatif pour acheter les améliorations, avec réserve d'or pour la doctrine. Onde facultative.
- Sauvegarde locale de la partie et de la progression (localStorage), sans compte ni gains hors ligne ; reprise au rechargement si le stockage est autorisé.

## Validation et limites
Simulation du moteur JS avec DOM/Canvas simulés : victoire sur les deux premiers niveaux avec chaque doctrine et achats de test ; défaite au premier niveau sans amélioration ; sauvegarde/reprise testées sur la base de cette version. Le rythme et l'équilibrage restent provisoires ; aucune validation visuelle dans un navigateur ni sur Safari/iPhone pour cette mise à jour. Pas de prestige, boutique, collection, nouvelles cartes ou progression hors ligne pour l'instant.

## Archive
`archive/contremaree-dernier-phare.html` : ancienne proposition d'extraction, distincte du projet idle.
