# They Are Here · Valbrume 0.8.1

[Ouvrir le jeu](https://mathieubal.github.io/Theyarehere/)

Jeu de défense en français, jouable à la souris ou au toucher. Le site est statique et fonctionne sans téléchargement de ressources externes. GitHub Pages utilise la racine de `main`.

## Première expédition

Défends la porte de Valbrume. La première horde compte 100 créatures et la porte dispose de 100 PC. Épuise la horde puis terrasse le Colosse avant qu’il atteigne la porte. La partie ne dépend d'aucun compte à rebours. Les ennemis passés sont comptés séparément des éliminations.

- Les Lames arrivent gratuitement dès le départ. Chaque bâtiment construit ajoute un type de troupe.
- Les troupes interceptent les ennemis et reviennent vers la porte en cas de percée. Appuie sur une unité pour appeler son groupe de renforts. Les trois charges se reconstituent à raison d'une charge toutes les huit secondes.
- Le premier départ se fait sans pouvoir. Une fois la foudre obtenue et équipée, touche la carte pour la viser ou utilise son bouton pour viser le front. Elle touche au plus six cibles, inflige six dégâts au premier rang et se recharge en 18 secondes.
- Deux conseils de guerre proposent des avantages temporaires pendant l'expédition. Le mode **Auto** utilise les renforts de Lames, le pouvoir équipé et le premier avantage de chaque conseil. Le bouton **×2** accélère la simulation.
- Un ennemi ordinaire qui franchit la porte coûte 2 PC, une brute 5. Le Colosse arrive seul après le dernier ennemi. Il avance en frappant, accélère ses ondes de choc à mi-vie et détruit la porte au premier passage. Au niveau 1, il a 825 PV et rapporte 80 or.

## Village et collection

Le village démarre avec un campement gratuit, sans monnaie, héros ou pouvoir. Les gains sont transférés après une victoire, une défaite ou une retraite. Sélectionne un bâtiment pour améliorer séparément les dégâts, les points de vie ou la cadence d'invocation de son unité. Les anciens rangs restent acquis. Avant de construire la Trésorerie, une défaite au premier niveau avec le campement initial rapporte au moins 30 or. Les quatre premières victoires de campagne ouvrent successivement la caserne, l'atelier, l'archerie et le bastion.

La **Trésorerie** coûte 30 or. Chaque élimination ordinaire a au départ 50 % de chances de rapporter 1 or. Achète séparément la probabilité (+5 points par rang, jusqu’à 100 %), la valeur (+1 or, jusqu’à 9) et la taille maximale de la horde (+25 points par rang, jusqu’à 300 %). Les boutons − et + permettent de choisir une taille déjà acquise sans repayer. Le niveau augmente aussi les effectifs de base, de 100 à 152 puis 231, jusqu’à 2 600. Une horde plus grande donne plus d’occasions de gagner de l’or avant le boss.

Chaque niveau peut être rejoué. Deux défis donnent des gemmes une seule fois par carte. Une victoire sans brèche en donne 15. Une victoire sans héros ni pouvoir équipé en donne 20. Une invocation coûte 100 gemmes, avec trois héros ou quatre pouvoirs équiprobables dans leur catégorie. Chaque catégorie a un emplacement. La première carte y est équipée automatiquement. Les copies font progresser les rangs aux seuils de 1, 3, 6, 10 copies et ainsi de suite.

## Prestige et options

Depuis le village, ouvre la roue dentée pour régler le son, le mode automatique ou accéder aux deux formes de redémarrage. Chaque redémarrage demande une confirmation.

- Le prestige rapporte une étoile par niveau de campagne franchi, ou une étoile après trois défaites au premier niveau. Il conserve les gemmes, collections, défis déjà récompensés et bonus permanents. Dépense tes étoiles pour renforcer le butin ou la résistance. Les niveaux, les bâtiments et l'or repartent à zéro avec le campement initial gratuit.
- La réinitialisation complète efface aussi les collections, les gemmes et les bonus locaux.

## Moteur et sauvegarde

- `engine.js` contient les règles, les tracés procéduraux renouvelés à chaque départ et conservés lors de la reprise, les voisinages spatiaux et la simulation à 40 pas par seconde. Chaque agent se déplace dans le repère du terrain. Les variations de largeur, la pression locale et la vitesse des voisins influencent le courant. Un champ de distances guide les créatures autour du rocher. La pression répartit la foule entre les deux rives avant la réunion au pont.
- `world.js` dessine le village et le combat sur Canvas. Le terrain et les personnages sont précalculés. Le rendu interpole les positions entre deux pas de simulation.
- `app.js`, `icons.js` et `style.css` gèrent les commandes, les menus et le son.
- La sauvegarde `theyarehere-valbrume-v3` est locale au navigateur. Une bataille reprend en pause. Au premier lancement, le jeu importe le village de la version 0.4, ses ressources, ses records et sa collection. Une ancienne bataille en cours est clôturée avec transfert de son or. La clé 0.4 reste intacte sauf en cas de réinitialisation complète. Aucun gain hors connexion.
- L'ancien prototype est conservé dans `archive/contremaree-dernier-phare.html`.

## Vérifications

Ouvrir `index.html` ou servir la racine du dépôt en HTTP. Pour les tests de simulation, utiliser Node.js récent.

```sh
node --test tests/*.test.cjs
```

Une expédition 0.6 en cours est clôturée au chargement avec son or et son village conservés. Les expéditions 0.7 reprennent sur leur carte initiale.

Le test de flux injecte 1 000 créatures par carte sur 12 cartes, sans défenseurs, avec une porte renforcée pour le test. Il mesure les premières traversées de chaque créature, la largeur occupée, les interruptions et la reprise de vitesse en aval. Il détecte aussi les sauts de position. Les mesures de débit portent sur 20 secondes en charge. La présence de défenseurs en jeu peut évidemment arrêter le front.

Le parcours tactile facultatif requiert Playwright et Chromium. Définir `CHROMIUM_PATH` pour utiliser un exécutable local.

```sh
node tests/browser.cjs
```

Les tests couvrent les premiers niveaux, les déblocages, les récompenses, les achats, les sauvegardes et cinq tailles d'écran. L'équilibrage des hauts niveaux et la fluidité sur appareil physique restent à valider.

## Version 0.8.1

Les Lames commencent à 0,22 invocation par seconde et une charge appelle une seule Lame. Les premiers rangs coûtent 30 or chacun. Une défaite avant le Colosse donne 20 or en plus du butin, pour un total minimal de 30. Au niveau 2, chaque groupe de quatre éliminations rapporte un or supplémentaire. Ce bonus augmente de un par niveau et plafonne à quatre.

Chaque rang offensif augmente la vitesse de frappe des Lames de 8 points de pourcentage, jusqu’à +100 %. Chaque rang de dégâts augmente également leur bonus contre le Colosse de 11,5 points, jusqu’à 120 %. Le niveau 1 accueille davantage de brutes.

Le bilan suit la meilleure part des PV du Colosse retirée à chaque niveau. Franchir 20, 40, 60 ou 80 % rapporte 12 or par nouveau palier une fois par niveau et par cycle de prestige. En cas de passage du Colosse, la défense rapporte 45 à 65 or selon les dégâts infligés. Une retraite conserve le butin courant sans ces primes.

Le jeu migre la partie locale vers le format 3 et conserve une copie de secours. Fermer les anciennes versions avant de commencer. Sur les navigateurs avec Web Locks, un seul onglet joue à la fois. Les autres navigateurs vérifient les données avant écriture sans verrou exclusif. Les options permettent d’exporter le fichier JSON. Si les données sont illisibles, le jeu propose la copie précédente quand elle est disponible. L’export seul ne permet pas de réimporter une partie depuis l’interface.

Tests supplémentaires avec Chromium et Playwright pour les sauvegardes, puis Node pour les simulations de progression sur 100 campagnes par profil.

```sh
node tests/storage.cjs
node tests/campaign.cjs 100
```
