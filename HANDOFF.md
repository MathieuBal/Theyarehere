# HANDOFF — They Are Here

Dernière revue documentaire : 18 décembre 2026.
Base observée : main, assets v=0200 (0.20). Ce fichier est le point de passage commun entre Sol et Astra 6.3, indépendamment de leur disponibilité.

## État vérifié
- engine.js : simulation à 40 Hz, bestiaire spécialisé (Berserker, Protecteur, Incendiaire, Nécromancien, Porte-étendard), gestes et sorts.
- app.js : sauvegarde locale format 3, worker de campagne sous conditions à partir du niveau 7, repli local, un pouvoir équipé avec recharge.
- index.html : assets v=0200.
- Le grimoire et le mana sont des travaux à instruire, pas des fonctionnalités confirmées.
- Aucun test exécuté lors de cette revue documentaire.

## Répartition
Sol : audit ciblé, documentation, corrections isolées, ergonomie mobile, lisibilité, tests de régression. Préparer le grimoire et le mana sans modifier leur économie ni le moteur avant validation du contrat.
Astra 6.3 : architecture du grimoire/mana si transversale, refonte simulation/worker, grandes hordes, équilibrage global et migrations complexes. Disponibilité non confirmée.
Mathieu : arbitrage gameplay, validation visuelle et ressenti sur appareil réel.

## File de travail
- SOL-01 — [Audit grimoire/mana](SOL-01-grimoire-mana.md) : audit statique moteur/UI/worker réalisé ; inventaire des tests et arbitrages à compléter.
- SOL-02 — Lisibilité des sorts et ergonomie tactile : changements isolés après audit. À faire.
- SOL-03 — Régressions sauvegarde, gestes, worker et repli Canvas : vérifier les tests existants et compléter les lacunes. À faire.
- ASTRA-01 — Architecture grimoire/mana et intégration transversale si nécessaire. En attente du contrat.
- ASTRA-02 — Simulation de masse, performances et grandes hordes. En attente.
- ASTRA-03 — Équilibrage global et validation campagne. En attente.

## Protocole commun
1. Relire ce fichier, README et le code actuel ; vérifier le dernier commit et les branches avant de commencer.
2. Choisir un ticket, annoncer le périmètre et inscrire le modèle, la branche et le SHA de départ. Un seul responsable par ticket ; ne pas modifier simultanément les mêmes fichiers.
3. Isoler les changements sur une branche dédiée, préserver les sauvegardes et le jeu principal. Aucun camp d'entraînement parallèle. Ne pas écraser le travail d'un autre modèle.
4. Exécuter les tests pertinents (node --test tests/*.test.cjs ; tests navigateur selon disponibilité). Distinguer tests exécutés, résultats et tests non exécutés. Ne pas annoncer une validation mobile sans mesure réelle.
5. Avant transmission, renseigner le journal ci-dessous, le SHA final, les fichiers touchés, les risques et la prochaine action. Mettre à jour README pour tout changement joueur. Intégrer après validation ; ne pas fusionner automatiquement un gros chantier.
6. Si Astra est indisponible, Sol poursuit les tickets indépendants ; ne pas entreprendre une refonte par défaut. À la reprise, Astra lit le journal et vérifie les changements depuis le SHA transmis.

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
