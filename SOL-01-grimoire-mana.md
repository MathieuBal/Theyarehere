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

## Deuxième passe — protocole worker (18 décembre 2026)

Constats vérifiés dans campaign-worker.js, campaign-sync.js et app.js 520–570 :
- Le worker reconstruit Battle depuis v et s ; les trames transportent tout s hors army, encodé en Float64. Un futur état mana placé dans s peut donc transiter sans changer le format des agents, sous réserve de validation et migration.
- command('cast') appelle castGesture(path,hold) sans identifiant de sort ni identifiant de requête. La réponse contient seulement type et ok ; castPending limite à un lancement en vol côté UI.
- Les réponses sont envoyées avec une trame après au moins un pas moteur ; un arrêt avant publication peut laisser le client sur un état antérieur. Le repli local termine le worker et repart de la dernière trame reçue. Ce sont des risques de cohérence, pas des bugs reproduits.
- Le chemin local appelle directement castGesture, le chemin worker passe par CampaignSync.command. Unifier la validation métier, sans dupliquer les coûts côté interface.

### Contrat de transport proposé (Astra)
Ordre versionné {type:'cast',requestId,spell,path,hold}. Réponse corrélée {type:'cast',requestId,ok,reason}. Le moteur valide et débite atomiquement ; conserver un état de déduplication borné et cohérent avec les snapshots. Une réponse et son état doivent être appliqués ensemble. Lors d'un repli, ne pas rejouer aveuglément une commande non confirmée : définir une politique explicite de reprise et tester la perte avant/après publication. Ne pas supposer qu'un identifiant seul garantit une exécution exactement une fois.

### Matrice de tests à implémenter
| Cas | Attendu |
| --- | --- |
| Sort inconnu ou non possédé | Refus sans débit |
| Changement de sélection pendant le geste | Identifiant capturé au départ conservé |
| Mana insuffisant / cible invalide | Refus sans débit |
| Ordre dupliqué | Aucun second débit dans le même état autoritaire |
| Trame et réponse | État et résultat cohérents |
| Perte worker avant/après réponse | Reprise déterministe selon politique validée |
| Pause, choix de conseil, victoire | Aucun lancement hors état autorisé |
| Ancienne sauvegarde | Ancienne mécanique conservée |
| Auto et vitesses accélérées | Régénération liée au temps simulé si cette règle est retenue |

Tests existants : inventaire incomplet ; tests/worker.test.cjs n'existe pas au chemin essayé. Aucun test exécuté. Pas de modification du moteur. Audit du transport terminé ; arbitrages gameplay et inventaire réel des tests restent ouverts.
