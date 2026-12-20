# HANDOFF — They Are Here

Dernière revue documentaire : 20 décembre 2026.
Base 0.35 · chantier 0.36 sur `astra/17-ordres`. Relire le journal en fin de fichier avant de reprendre.

## État vérifié

- La campagne intègre le grimoire, les gestes directs et la mana.
- La sauvegarde format 3 distingue les expéditions 0.20 en cours des nouvelles expéditions avec mana. Le mode d’essai historique reste indépendant.
- Les contrôles Chromium portent sur des tailles d’écran simulées. Safari sur iPhone reste à mesurer.

## Répartition
Sol : audit ciblé, documentation, corrections isolées, ergonomie mobile, lisibilité, tests de régression. Préparer le grimoire et le mana sans modifier leur économie ni le moteur avant validation du contrat.
Astra 6.3 : architecture du grimoire/mana si transversale, refonte simulation/worker, grandes hordes, équilibrage global et migrations complexes. Disponibilité non confirmée.
Mathieu : arbitrage gameplay, validation visuelle et ressenti sur appareil réel.

## File de travail
- SOL-01 — [Audit grimoire/mana](SOL-01-grimoire-mana.md) : audit statique moteur/UI/worker réalisé ; inventaire des tests et arbitrages à compléter.
- SOL-02 — Lisibilité des sorts et ergonomie tactile : changements isolés après audit. Voir journal de transmission.
- SOL-03 — Régressions sauvegarde, gestes, worker et repli Canvas : vérifier les tests existants et compléter les lacunes. Voir journal de transmission.
- ASTRA-01 — Architecture grimoire/mana et intégration transversale si nécessaire. Intégré via #5.
- ASTRA-02 — Simulation de masse et grandes hordes. Premier lot 0.22, voir le journal.
- ASTRA-03 — Équilibrage global et validation campagne. En attente.

## Protocole commun
1. Relire ce fichier, README et le code actuel ; vérifier le dernier commit et les branches avant de commencer.
2. Choisir un ticket, annoncer le périmètre et inscrire le modèle, la branche et le SHA de départ. Un seul responsable par ticket ; ne pas modifier simultanément les mêmes fichiers.
3. Isoler les changements sur une branche dédiée, préserver les sauvegardes et le jeu principal. Aucun camp d'entraînement parallèle. Ne pas écraser le travail d'un autre modèle.
4. Exécuter les tests pertinents (node --test tests/*.test.cjs ; tests navigateur selon disponibilité). Distinguer tests exécutés, résultats et tests non exécutés. Ne pas annoncer une validation mobile sans mesure réelle.
5. Avant transmission, renseigner le journal ci-dessous, le SHA final, les fichiers touchés, les risques et la prochaine action. Mettre à jour README pour tout changement joueur. Mathieu autorise Astra à fusionner le travail de Sol après revue et validation, sans nouvelle confirmation. Vérifier les changements, les tests pertinents et le SHA exact de la branche avant fusion. En cas de chevauchement, vérifier le résultat combiné, documenter où les changements sont intégrés et conserver les branches sources. Vérifier ensuite les contrôles de main et le déploiement.
6. Si Astra est indisponible, Sol poursuit les tickets indépendants ; ne pas entreprendre une refonte par défaut. À la reprise, Astra lit le journal et vérifie les changements depuis le SHA transmis.

### 2026-12-18 — SOL-06 intégré et ASTRA-02 · deuxième lot

- PR #7 fusionnée à ab3414e. Contrôles Node et navigateur réussis. L’arbre d’accessibilité Chromium donne le mana actuel et maximal, y compris pendant une commande. Aucun test audio VoiceOver.
- Branche `astra/02-contacts-3000`, base `ab3414ee7c6b6755b6fe756ee31586ac6e6619de`, code `4e0f7220aa4e5595ed080512316a1949e98c4e1f`. Moteur, options, cache HTML et worker, tests front, browser et horde-bench.
- Le tampon Float64 de voisinage est temporaire, hors sauvegarde. Même ordre de traitement des paires et même physique. L’option 3 000 au niveau 14 complète les préférences 900, 1 200 et 1 800. Garder la valeur 1800 distincte de MAX_HORDE.
- 136 tests Node réussis. Comparaison ponctuelle avec 0.22 sur quatre scénarios, états identiques. Chromium tactile simulé réussi. En HTTP avec worker et Canvas 2D, 3 000 atteints puis reprise après rechargement. Les trois graines du banc atteignent le plafond à 29,30–29,35 s simulées.
- Le test de voisinage à 3 000 passe de 4,73 à 3,48 ms en médiane sur la machine de développement. Aucun relevé matériel iPhone. Rester à 900 par défaut. Suite ASTRA-03, comparer progression et difficulté à armée égale selon la densité. Sol peut poursuivre ses travaux indépendants.

### 2026-12-18 — ASTRA-03 · premier lot d’équilibrage

- Branche `astra/03-equilibre`, base `81ea8481891f0e8af06ed0603b0980347d85703c`, code `600b665e8cd0c7c2f008b8b7d9e9d2c8306aaab5`. SOL-07, tests de quota #10 validés et intégrés séparément sur main.
- engine.js, app.js, campaign-worker.js, index.html et tests/front.test.cjs. supportVersion active le choc et les bonus des nouvelles parties. Ne pas recalculer la puissance d’une bataille ancienne avec le niveau maximal du village. Le défi sans pouvoir lit les lancements effectifs du grimoire.
- 140 tests Node et tests/browser.cjs réussis. tests/strategy.cjs compare les mêmes cartes avec des armées fixes. Au niveau 6 sur douze graines, 512 éliminations en auto et 564 en balayant, zéro victoire dans les deux cas. Un parcours simulé avec achats a atteint le niveau 7 en 26 combats contre 30 précédemment. Ce parcours isolé ne prédit pas la durée réelle.
- Au niveau 14, trois cartes à 3 000 ont tenu en moyenne 57,3 s sur une fenêtre de 60 s. Une grande densité modifie la difficulté. Conserver 900 par défaut. Suite possible pour Sol, lisibilité du signal de choc sur téléphone. Pour Astra, comparer d’autres compositions et les hauts rangs des sorts. Aucun test physique iPhone.

## ASTRA-17 · 20 décembre 2026

- Code `f03187bc5f6feb2a0092b5f08b2a4981f0c10dc4` · ressources 0360. Plan de défense dans les options et en pause. Le moteur normalise les préférences facultatives de `v.defense`. Les sauvegardes sans plan conservent Lames, Relève et Ferveur. Le grimoire reste manuel.
- 171 tests Node réussis. Parcours mobile Chromium et tactile réussis. En HTTP avec Worker au N7, contrôle de Cuirasse puis pause, changement du second ordre, rechargement et choix manuel de Réserves. Safari physique reste à vérifier.
- `node tests/defense-bench.cjs` simule le N1 en Auto sans geste, avec 20 séries par combinaison et six essais maximum. Achat après défaite jusqu’à épuisement du budget. Avec les achats au moindre coût, Relève et Ferveur donnent 2,85 essais en moyenne contre 2,55 pour Cuirasse et Réserves. Les 320 séries aboutissent à une victoire. Échantillon limité au N1, prix inchangés. Comparer les étages suivants avant de modifier les bonus.

## ASTRA-16 · 19 décembre 2026

Codex, base 5d7e320, code 0622cd6 sur `astra/16-reperes`. engine.js centralise les objectifs, la zone de parade, le risque à protections constantes et la cadence des charges. Seul settle verse les primes. previousKills est facultatif sur les résultats. app.js, world.js, index.html et style.css séparent la barre de porte et le terrain et raccourcissent la pause. Cache 0350 aligné avec campaign-worker.js. README et tests/browser.cjs, tests/objectives.test.cjs actualisés.

167 tests Node, navigation Chromium en cinq formats et essais tactiles en deux formats réussis. Essai HTTP avec Worker et Canvas 2D au niveau 7, trois vues et reprise en pause. Niveau 1 sur les graines 1 à 20, sans geste ni renfort manuel, premier avantage à chaque choix, résultats moyens avant et après identiques. Éliminations moyennes sans achat 41,05, avec dégâts 45,75, PV 49,45, cadence 53,15. Une seule amélioration des Lames par série. Ces simulations ne mesurent pas la difficulté ressentie. Safari sur iPhone et WebGL réel à confirmer.

Références de conception consultées pour ce lot
- [Suivi des objectifs, Xbox Accessibility Guideline 109](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/109)
- [Aide contextuelle, Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/include-contextual-in-game-helpguidancetips/)
- [Commandes tactiles, Apple WWDC24](https://developer.apple.com/videos/play/wwdc2024/10085/)
- [Lisibilité des intentions adverses, entretien avec les auteurs de Slay the Spire](https://arstechnica.com/video/watch/war-stories-slay-the-spire-war-stories/)

## ASTRA-15 · 19 décembre 2026

Codex, base c6e8699, code 374b3b1 sur `astra/15-reprise`. Dans app.js, seul un échec initial de disponibilité du verrou entraîne une nouvelle tentative toutes les 1,5 s dans un onglet visible. Le nouvel onglet lit la dernière sauvegarde après acquisition exclusive. Les erreurs de quota et les données corrompues restent traitées séparément. Versions 0341 dans index.html, app.js et campaign-worker.js. README actualisé.

161 tests Node, navigation Chromium et contrôles tactiles réussis. tests/browser.cjs vérifie la reprise en pause et le solde d’or après fermeture du premier onglet. Essai local HTTP supplémentaire avec trois onglets et deux transferts successifs réussi. À vérifier sur Safari avec mise en veille iOS.

## ASTRA-14 · 19 décembre 2026

Codex, base 3dddeee, code 1ccd331 sur `astra/14-metiers`. Dans world.js, delivery et fishing utilisent l’horloge du village. Le chat passe au panier toutes les quarante secondes, y compris si le panorama est reconstruit. Les livraisons ne changent aucune ressource. README, tests/village.test.cjs, versions 0340 dans index.html, app.js et campaign-worker.js.

161 tests Node réussis. Chromium 138, navigation cinq formats, gestes deux formats. Neuf instantanés du quai et de l’étal contrôlés. Safari physique reste à vérifier.

## ASTRA-13 · 19 décembre 2026

Codex, base a4c9f0d (PR #22 intégrée), code 8ea5c396 sur `astra/13-cadrage`. world.js et app.js partagent les coordonnées du spectacle. Le bouton Scène, dans la barre de promenade de style.css, recentre uniquement sur demande. Les travaux et retours de combat gardent la priorité. Cache 0331 dans index.html, app.js et campaign-worker.js. README actualisé.

159 tests Node réussis dont tests/village.test.cjs. Chromium 138, tests/browser.cjs sur cinq formats et tests/touch-browser.cjs sur deux formats réussis. Capture contrôlée en 320 × 568. Reste à vérifier le défilement natif sur iOS.

## ASTRA-12 · 18 décembre 2026

Reprise Codex sur `astra/12-place`, base 718b07e, code 55d068278fc07a1013fb016d2718735087413ef4. Dans world.js, le cycle de neuf scènes dure 180 secondes et reste indépendant des saisons. Les voiliers entrent et sortent en fondu individuel. Les ballons traversent tout le cadre. Les versions des ressources sont alignées dans index.html, app.js et campaign-worker.js. README mis à jour.

158 tests Node réussis. Chromium 138, cinq formats dans tests/browser.cjs avec contrôle du cycle et des légendes, deux formats dans tests/touch-browser.cjs. Vérification visuelle de deux phases des trois spectacles. À vérifier sur Safari physique, notamment la lisibilité des personnages au format réduit.

## ASTRA-11 · 18 décembre 2026

Base `4d7a578`, ressources `0320`. La fête utilise uniquement l’horloge du village. Quatre événements collectifs rejoignent les bateaux et les montgolfières. Les travaux ont la priorité sur la légende sans couper le spectacle. Les améliorations réancrent la ligne achetée. Le grimoire accepte les tracés dans un cadre agrandissable.

158 tests Node, navigation Chromium en cinq formats et `node tests/touch-browser.cjs` validés localement. Le dernier test simule des contacts en 320 × 568 et 740 × 360. Reste à confirmer sur Safari iOS physique.

## ASTRA-10 · 18 décembre 2026

Base `7a90bda`, code `5ff4210`, ressources `0310`. Profil admin local séparé de la partie v3 et de sa copie de secours. Les soldes infinis ne sont jamais sérialisés. Ne pas publier le code d’accès. Les lanternes volantes ont été retirées. Les éclairages fixes, les patrouilles, les voiliers et les montgolfières restent actifs.

Validation locale effectuée sur 157 tests Node et cinq formats dans Chromium. Pour le parcours admin, servir le dépôt sur 127.0.0.1 au port 8412 et lancer `node tests/admin-browser.cjs` avec `ADMIN_PIN` dans l’environnement et Playwright installé. Ce test contrôle le refus d’un code erroné, les achats, le worker au niveau 14, la sortie et le rechargement.

## ASTRA-09 · Refonte visuelle avant fusion

Astra, même branche, code 4b3774a7d074dd0d5f538086b9259a3851da1b8c. La première version pixel art du chantier n’a pas été déployée. Le village utilise désormais un canevas 1440 × 792 et des coordonnées logiques 480 × 264. Conserver les emprises fixes et les itinéraires indépendants des achats. Ne pas recadrer le panorama de fond au changement de chantier. Le temps du village est local et le pas est borné à 80 ms. Le combat ne change pas.

Tests de séparation et de continuité dans tests/village.test.cjs. 156 tests Node et cinq formats Chromium. Contrôles de retour au cadrage, achat et navigation. Inspection visuelle du village complet de jour, de nuit et en hiver. Safari et consommation GPU sur téléphone restent à mesurer.

## ASTRA-09 · 18 décembre 2026

Astra, branche `astra/09-saisons`, base e7132aa, code c19761c3566ccf3f2b38b677c400dbefa24828c9. Décors saisonniers, pêcheur, boulanger et événements dans world.js. Repères de construction et retour au cadrage dans app.js et style.css. Cache actualisé dans index.html, app.js et campaign-worker.js. Réutilisation des fiches d’achat, aucun changement des prix ou du format de sauvegarde. La promenade et son cadrage restent locaux à la session.

154 tests Node et tests/browser.cjs sur cinq formats Chromium. Vérifications de la navigation, du clavier, des emplacements verrouillés, des achats militaires et économiques, de la priorité des scènes et des quatre saisons. Inspection du rendu en 390 × 844 simulé. Reste à vérifier sur iPhone réel, en particulier le défilement horizontal au départ d’un repère.

## ASTRA-08 · 18 décembre 2026

Astra, branche `astra/08-vie-village`, base 1db4ab5, code a633dad6b814d6a9ad9e6320caa84be54f846eb2. Horloge locale et raccordement aux achats et résultats dans app.js. Rendu des chantiers, du cortège, des réparations et du marché dans world.js. Cache actualisé dans index.html, app.js et campaign-worker.js. Couverture dans tests/browser.cjs.

Les événements restent hors sauvegarde et ne bloquent ni achat ni départ. Une scène remplace la précédente. Le temps est suspendu dans les autres onglets du village et derrière les menus, sauf en promenade. 154 tests Node et cinq formats Chromium validés. Contrôles de l’achat, du retour de bataille, de la conservation des gains et de la réduction des animations. Vérification visuelle simulée en 390 × 844. Reste à tester sur Safari en conditions réelles. La mesure de difficulté des niveaux 7 et 8 reste ouverte.

## ASTRA-07 · 18 décembre 2026

Astra, branche `astra/07-village`, base 5358c9a, code 5089bf47c6f0b888b31fa2e3131b9be119d1d2a9. Panorama et routines dans world.js, promenade et cache du héros dans app.js, présentation dans index.html et style.css, versions du cache dans index.html, app.js et campaign-worker.js. Aucun changement de simulation ou de format de sauvegarde. La promenade recopie le même canevas. Le rendu du village s’arrête en combat.

154 tests Node et tests/browser.cjs sur cinq formats Chromium. Contrôles de navigation, défilement, animation, rendu des quartiers, jour et nuit, invariance du village. Vérification visuelle en 390 × 844 simulé. Reste à contrôler sur Safari tactile. Pour la campagne, deux essais actifs avec primes ont passé le niveau 8 en une tentative chacun, contre une et trois sans primes. Étendre cet échantillon avant de retoucher les boss.

## ASTRA-06 · 18 décembre 2026

Base e97391b, code 69fbdc4. Les nouvelles batailles des fronts 3, 4 et 7 utilisent `front.contract`. Ne pas ajouter ce marqueur aux anciennes sauvegardes. Le compteur `records[n].claimed.contract` conserve les éliminations cumulées après prestige. Le total de fin inclut déjà `front.bounty`. Les plafonds et mesures figurent dans le README.

154 tests Node et cinq formats Chromium validés. Rechargement du bilan, raccourci de construction et achat vérifiés à 320 × 568. Cinq parcours appariés jusqu’à la première victoire au niveau 7. Les niveaux 5 et 6 passent avec une armée achetée naturellement. Prolonger la mesure depuis ce village au niveau 8 et comparer plusieurs choix de formation avant de toucher aux héros. Safari reste à vérifier sur appareil.

## ASTRA-05 · 18 décembre 2026

Base 5ed4327 avec #13 et #14. Code 48a033f sur `astra/05-signal`. Les anciens combats gardent leur sélection à la fin du signal. Conserver l’absence de `tactics.rallies` et de `savedTime` à la reprise de ces parties. Les nouveaux combats à partir du niveau 4 figent les cibles au début du signal et accordent jusqu’à six secondes de rappel si le héros est absent au moment de l’interruption.

151 tests Node, cinq formats Chromium et essai tactile local avec le worker en 390 × 844. Le tap interrompt le signal et les six secondes gagnées persistent après rechargement. Comparateur reproductible dans le README. Les armées de référence des niveaux 5 et 6 échouent sur les huit cartes pour les trois héros avec les deux stratégies testées entre 0.25 et 0.26. Revoir les rangs réalistes en sortie de village avant toute modification des statistiques des héros. Vérifier la lisibilité des liens sous Safari avec une forte densité.

## ASTRA-04 · 18 décembre 2026

Base ef0e21b avec les PR Sol #10 et #11 intégrées. Code b2b7593 sur `astra/04-hero-magic`. Les nouvelles expéditions avec grimoire ajoutent `front.magic`. Conserver son absence dans les combats déjà engagés. Les quatre contres et les trois interventions sont détaillés dans le README. Les coûts et plafonds de cibles des sorts restent inchangés.

148 tests Node et cinq formats Chromium validés. Essai tactile Chromium 390 × 844 avec worker et Canvas au niveau 8, ouverture du grimoire, V de Rempart et frappe de Cendre conservée après rechargement. À vérifier sur Safari iPhone en horde dense. Prochaine mesure proposée sur les mêmes vagues avec chaque héros pour comparer les pertes à la porte et la fréquence des interventions.

## Journal de transmission
### 2026-12-18 — Initialisation documentaire
- Responsable : Sol.
- Périmètre : README et HANDOFF uniquement.
- Code inspecté : index.html, app.js, engine.js.
- Tests : non exécutés ; aucun changement gameplay.
- Prochaine action : SOL-01.
- SHA de référence : consulter le commit de création de ce fichier et le commit README associé.

### Modèle de prochaine entrée
- Date / modèle / ticket / statut :
- Branche / SHA départ / SHA final :
- Changements et fichiers :
- Tests exécutés / résultats / non exécutés :
- Risques, décisions et blocages :
- Prochaine action / responsable :

### 2026-12-18 — SOL-01, première passe
- Audit statique des dépendances moteur/UI ; contrat proposé dans SOL-01-grimoire-mana.md.
- Aucun test exécuté, aucun changement gameplay.
- Suite : vérifier le protocole worker et les tests existants ; arbitrer les règles de mana avant implémentation.

### 2026-12-18 — SOL-01, deuxième passe
- Transport worker inspecté : snapshots, commandes, réponses, repli local.
- Contrat de lancement corrélé et matrice de tests ajoutés au dossier SOL-01.
- Aucun test exécuté ; aucun code gameplay modifié.
- Suite Sol : inventaire des tests, puis SOL-02 sur ergonomie indépendante. Astra : implémentation du contrat après arbitrage.

### 2026-12-18 — SOL-02, retour visuel du lancement
- Branche sol/02-spell-feedback ; départ 67c4661de36cf1e182d64c20bccbc427eefc6607 ; commit 82700d38aaae9305de6710d83680a08dead685b5.
- app.js : bouton de sort désactivé pendant confirmation worker, libellé En cours…, aria-busy et indication contextuelle. Aucun changement de règles.
- Non fusionné ; tests non exécutés. Vérifier sur navigateur le lancement accepté/refusé, le repli local et les interactions tactiles ; vérifier aussi la syntaxe JS avant intégration.
- SOL-01 inventaire tests toujours incomplet. SOL-02 en validation.

### 2026-12-18 — Inventaire tests et revue SOL-02
- Inventaire vérifié : campaign-sync.test.cjs, flow, front, game, gesture, gpu, powers, standard, stress, tactics (10 suites .test.cjs) ; browser.cjs et gpu-browser.cjs pour navigateur, storage.cjs pour sauvegarde, autres scripts de simulation.
- campaign-sync.test.cjs couvre déjà snapshot avec sort et 900 ennemis, parité worker/local sur renfort, récompense unique. Les tests de corrélation des sorts et de mana restent à écrire.
- SOL-02 : PR brouillon https://github.com/MathieuBal/Theyarehere/pull/1 ; non fusionnée. Aucun test exécuté dans cette intervention.

### 2026-12-18 — SOL-03, CI
- Aucun dossier .github/workflows trouvé sur main (404). Workflow ajouté sur sol/03-ci, départ 63b193d6e6a53517deacd46f3bfed31e4116772c, commit 97ab4becd375ecbf4606943dbdc64432fdd5bb36.
- PR brouillon : https://github.com/MathieuBal/Theyarehere/pull/2. Node 22, syntaxe JS/CJS, suites node:test, permissions lecture seule. Aucun changement gameplay.
- Résultats CI à vérifier avant fusion ; navigateur et mobile non couverts. Ensuite intégrer CI puis mettre à jour la branche SOL-02 pour bénéficier des checks.

### 2026-12-18 — SOL-03, CI validée et intégrée
- Deux runs réussis sur sol/03-ci ; run 50277369583 : syntaxe et suites Node confirmées réussies.
- PR #2 fusionnée par squash dans main : 93029e20f2c8ec58c4e669dbc81e859389fda2f8. Aucun changement gameplay.
- SOL-03 infrastructure terminée ; SOL-02 PR #1 reste à valider avec CI et navigateur. Ne pas confondre résultats CI sur SOL-03 et validation de SOL-02.

### 2026-12-18 — SOL-02, validation relancée
- Revue statique : rafraîchir hud() immédiatement après castPending=true pour afficher l'attente sans dépendre de la prochaine trame. Commit 04c23d1abc88a42cc58439e076f62901aaee3807.
- Workflow CI identique à main ajouté sur la branche SOL-02 : 82ff2948ab77dff2946e24bbf4520d4500564d44. PR #1 reste brouillon ; attendre résultats et validation navigateur. Aucun changement gameplay public.

### 2026-12-18 — SOL-02 CI verte / SOL-04 HUD compact
- SOL-02 : deux runs réussis sur 82ff2948ab77dff2946e24bbf4520d4500564d44 (50278491682, 50278487966). Validation navigateur encore requise ; PR #1 non fusionnée.
- SOL-04 : branche sol/04-mobile-hud, PR https://github.com/MathieuBal/Theyarehere/pull/3 ; CSS seulement, retour à la ligne du sort et réserve compacte sous 365px. Vérifier 320/375/390px et paysage, lisibilité et absence de débordement. Aucun test visuel exécuté ; non fusionné.

### 2026-12-18 — SOL-05, CI navigateur
- SOL-04 : trois runs Node réussis (50281736763, 50281730744, 50281719053). Pas de validation visuelle.
- SOL-05 : workflow browser.yml sur sol/05-browser-ci, PR https://github.com/MathieuBal/Theyarehere/pull/4 ; Playwright 1.58.2, Chromium, script browser.cjs existant. Premier run à vérifier. Pas de Safari ni appareil réel. PR #1 et #3 restent non fusionnées.

### 2026-12-18 — SOL-05, correction environnement
- Runs 50281965963 et 50281956580 en échec ; job 155090257668 confirme incompatibilité Playwright avec ubuntu26.04-x64 à l'installation Chromium. Tests navigateur non exécutés.
- Workflow corrigé sur sol/05-browser-ci : runner ubuntu-24.04 explicite. Attendre nouveau run avant fusion. Tests Node du ticket réussis.

### 2026-12-18 — SOL-04, couverture HUD équipé
- Ajout dans tests/browser.cjs sur sol/04-mobile-hud (48acb47f4b1b6b7a1ec4f98b67abd50cae887288) : vérifie débordement des commandes et libellé de sort équipé sur 320/375/390px et paysage 844x390 ; restaure viewport avant geste.
- SOL-05 : deux runs Node verts après correction Ubuntu, runs navigateur 50282345611 et 50282339745 en cours au moment de la revue. Aucun test navigateur confirmé pour SOL-04. PR #3 et #4 non fusionnées.

### 2026-12-18 — SOL-05 intégré, validation UI lancée
- Deux runs Chromium et deux Node réussis sur 6a16d3d3927dc3a0724ad3f74a534ed809443eda. PR #4 fusionnée dans main : 801075e7c4210c2ddde1e4b19cca2f077205ea66.
- Workflow navigateur identique ajouté à SOL-02 (3d3936812bff0297791b83e0aee10fc349786b3b) et SOL-04 (3ed04d441442b6ebd0a94ea9025b5580c514be4f). Attendre résultats spécifiques avant fusion des PR #1 et #3. Safari et appareil réel non validés.

### 2026-12-18 — ASTRA-01 · Codex · revue

- Départ `main` à `01fe3a2af33bf20f15112b37dda7b9419778c010`. Branche `astra/01-grimoire-mana`, code `55c714c2f2af352c8ed701e00237cf1858f6c810`.
- Moteur et affichage dans engine.js, app.js, world.js, index.html et style.css. Transport dans campaign-sync.js et campaign-worker.js. Tests dans tests/grimoire.test.cjs, tests/campaign-sync.test.cjs et tests/browser.cjs.
- La demande de Mathieu remplace la sélection de sort par la reconnaissance au relâchement. Le moteur revalide le signe, la cible, la carte et la réserve. Le même ordre versionné est utilisé localement et dans le worker. Le dernier numéro traité est sauvegardé. Après perte du worker, reprise de la dernière trame publiée sans rejouer les ordres restés sans confirmation.
- Chaque doublon progresse vers le rang suivant. Plafond XIII. Les sorts restent manuels en auto. Aucun coût de mana pour les frappes ordinaires. Voir README pour les coûts de départ.
- Attention, la sauvegarde retire la propriété transitoire flow. Utiliser regen pour l’amélioration permanente. Test de rechargement ajouté.
- Reprise des contrôles Sol #1 et #3 sur cette branche avec adaptation au grimoire. Les branches Sol restent intactes. Éviter de réintroduire l’ancien test qui exige un sort équipé dans les nouvelles parties.
- Tests locaux réussis avec 132 tests Node et tests/browser.cjs sur Chromium 138, dont tutoriel, geste tactile, affichage compact, reprise et achats. Les tests de laboratoire de la vallée longue ne font pas partie de cette suite.
- Suite pour Sol et Mathieu, revoir la sensation des quatre tracés et les coûts sur appareil réel. Safari et équilibre à haut rang restent à vérifier. Examiner les contrôles GitHub avant intégration. ASTRA-02 et ASTRA-03 restent séparés.


### 2026-12-18 — Intégration de SOL-02, SOL-04 et ASTRA-01

- La PR #5 a été fusionnée dans `main` au commit `dba909f088ed928bdda593f4fe842feabb837e06`. Les contrôles Node et Chromium des PR #1, #3 et #5 ont réussi avant intégration.
- Les PR #1 et #3 ont été fermées après comparaison de leurs changements avec #5. Les contrôles du HUD utilisent désormais manaText pour les nouvelles parties. Les branches de Sol sont conservées.
- La validation sur iPhone et l’équilibrage aux rangs élevés restent ouverts.

### 2026-12-18 — ASTRA-02 · Codex · grandes hordes

- Base `97a4c69c9b20d0ae8571d731d8c79ccd12a61996`, branche `astra/02-hordes`, code `8a5bda021906fce396379d0c4a6647f93392ea91`.
- app.js, engine.js, index.html et campaign-worker.js passent en 0.22. Le réglage wide conserve false et true pour 900 et 1 200 et accepte 1800 comme troisième option au niveau 14. La capacité de reprise dépend de la bataille sauvegardée. Aucun changement de monnaie ni du grimoire.
- campaign-sync.js conserve le format de 25 doubles et l’ordre des unités. Les accès directs accélèrent le traitement. Si un champ est ajouté, maintenir ensemble encode, decode, width et les tests.
- 134 tests Node réussis dont tests/front.test.cjs et tests/campaign-sync.test.cjs. tests/browser.cjs réussi sur Chromium. Test HTTP séparé en Canvas 2D avec worker, pause, rechargement et reprise de 1 803 combattants. tests/shaders.py réussi sous GLES 3.
- tests/horde-bench.cjs atteint naturellement le plafond sur trois cartes au niveau 14. Le temps local cumulé des médianes d’encodage et décodage à 1 800 passe de 1,395 à 0,112 ms hors rendu, transport et attente. Aucun chiffre de FPS sur téléphone.
- Sol peut vérifier la lisibilité et la stabilité sur appareil réel. Conserver les changements de Sol en cours. Pour la suite, profiler les voisinages denses et comparer la difficulté à réglage égal avant toute hausse par défaut.

### 2026-12-18 — SOL-06, accessibilité grimoire
- Branche sol/06-grimoire-accessibility, PR https://github.com/MathieuBal/Theyarehere/pull/7 ; app.js uniquement : nom accessible du bouton grimoire avec mana courant/max et attente ; nettoyage des attributs ARIA à la reconstruction du HUD. Aucun changement moteur. CI et lecteur d’écran à vérifier avant fusion.

### 2026-12-18 — SOL-07, sécurité sauvegarde
- SOL-06 PR #7 déjà fusionnée, quatre runs Node/Chromium réussis ; lecteur d’écran non vérifié.
- SOL-07 branche sol/07-save-safety, PR https://github.com/MathieuBal/Theyarehere/pull/8 : sauvegarde fresh écrit principal puis backup avant suppression anciennes clés ; évite destruction préalable des copies si écriture principale échoue. Échec partiel entre écritures reste possible. Ajouter test injection quota avant fusion. Format inchangé.

### 2026-12-18 — SOL-07, injection erreurs stockage
- PR #8 intégrée. PR #10 sol/07-save-fault-tests : injection QuotaExceededError sur principal puis secondaire, vérification des copies et rechargement. Assertion de reprise alignée sur crowdCap (Astra a porté le scénario à 3000). Aucun changement moteur. CI du nouveau commit à vérifier avant fusion.

### 2026-12-18 — SOL-08, focus menus
- SOL-07 PR #10 : Node vert sur dernier SHA, Chromium en cours. Non fusionnée.
- SOL-08 branche sol/08-modal-focus, PR https://github.com/MathieuBal/Theyarehere/pull/11 : app.js, focus premier bouton actif et retour au déclencheur visible à fermeture, conservation à travers sous-menus. Tests clavier et CI à vérifier. Aucun changement gameplay.

### 2026-12-18 — SOL-07 validé, SOL-08 test clavier
- PR #10 et #11 fusionnées, quatre runs Node/Chromium verts chacune sur leur SHA final.
- SOL-08 complément branche sol/08-keyboard-tests, PR https://github.com/MathieuBal/Theyarehere/pull/13 : test Enter/Escape et restauration focus options dans tests/browser.cjs. CI à vérifier. Aucun changement gameplay.
