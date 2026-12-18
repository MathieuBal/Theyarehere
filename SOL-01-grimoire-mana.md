# SOL-01 — Audit grimoire et mana

Date : 2026-12-18. Base : main 0.20. Audit statique, sans exécution.

## Dépendances constatées
- engine.js : village.equippedPower (234), rang pl calculé au constructeur (462), skill initial 8 (480), validation et consommation du cooldown dans power, castGesture et chaîne de foudre (726–902), décrément et Auto (1025–1045).
- app.js : validation de sauvegarde (36), équipement Sanctuaire (469–479), HUD et disponibilité (614–655), capture du sort au début du geste (773), ordre worker cast avec path et hold mais sans identifiant explicite (817), repli local (818).
- campaign-worker.js : présent ; contrat détaillé à vérifier avant implémentation.

## Contrat proposé, non validé
Séparer collection persistante, sélection de sort et état de combat. Un ordre de lancement doit porter un identifiant de sort explicite et un tracé ; le moteur autoritaire valide propriété, rang, disponibilité, cible et coût. Ne débiter le mana qu'une fois après acceptation. Un geste annulé ou invalide ne débite rien. La sélection seule ne dépense rien. Le worker et le repli local doivent partager les mêmes règles. Préserver les anciennes batailles avec leur système historique via une version de mécanique explicite. Ne pas modifier le format de sauvegarde sans stratégie de migration et tests.

## Arbitrages à obtenir avant implémentation
Nombre de sorts accessibles, mana initial/maximal, régénération, coûts, maintien ou suppression des cooldowns, comportement Auto, déblocage et progression. Aucun barème fixé par cet audit.

## Critères d'acceptation
- Deux sorts distincts peuvent être sélectionnés et lancés selon les règles validées, sans confusion de rang ou de tracé.
- Mana insuffisant, cible invalide, annulation et ordre dupliqué ne provoquent aucun débit indu.
- Pause, vitesse, sauvegarde/reprise et worker/repli préservent l'état et les résultats.
- Les anciennes sauvegardes restent jouables ; les collections et fusions sont conservées.
- Tests moteur déterministes, parité worker/local, tests tactiles et validation mobile réelle.

## Suite
Astra : contrat transversal et implémentation après arbitrage. Sol : audit détaillé du protocole worker et des tests existants, puis ergonomie isolée sans changer les règles. Aucun changement de gameplay dans ce ticket documentaire.
