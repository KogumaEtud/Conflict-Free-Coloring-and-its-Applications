# Plan d'attaque — INFO-F420 : Conflict-Free Colorings (reconstruction v2)

> Nouvelle proposal : *Interactive Visualization and Analysis of Conflict-Free Colorings
> in Geometric Graphs* (23 oct. 2026). Paper de référence : survey **Smorodinsky,
> "Conflict-Free Coloring and its Applications"** (arXiv:1005.3616v3) + Har-Peled &
> Smorodinsky 2005. Décision : **repartir de zéro**, site simple et épuré (POC).

---

## 1. Le problème, expliqué simplement

Imaginez des **antennes relais** (des points dans le plan) et des **clients** couverts par des
zones de réception (disques ou rectangles). Chaque antenne reçoit une **fréquence** = une couleur.

Le problème classique (coloration de graphe) est trop exigeant : si un client capte 5 antennes,
il faudrait 5 fréquences différentes. En réalité, il suffit d'une seule chose :

> **Condition conflict-free :** dans chaque zone de réception, il existe au moins une antenne
> dont la fréquence est *unique* dans cette zone.

Cette antenne-là passe à travers les interférences : le client l'entend distinctement. Le défi
est de colorer les points avec **le moins de couleurs possible** (le spectre est cher).

C'est un problème d'**hypergraphe** : au lieu d'arêtes à 2 sommets (graphe classique), les
« arêtes » sont des zones contenant potentiellement *beaucoup* de points à la fois.

## 2. Ce que dit le paper (les 4 idées clés à retenir)

1. **L'algorithme général (Algorithm 1, §1.3 du survey)** — il est récursif et presque naïf :
   ```
   tant qu'il reste des points :
       1. colorier *proprement* (couleurs auxiliaires) le graphe de Delaunay des points restants
       2. prendre la plus grande classe de couleurs  (un ensemble indépendant)
       3. donner à ces points la prochaine couleur finale, puis les supprimer
       4. recommencer sur les points restants
   ```
   Comme chaque itération élimine au moins 1/C des points (C = nb de couleurs auxiliaires),
   il reste après l itérations au plus n·(1−1/C)^l points ⇒ **O(log n) couleurs finales**.
   Bonus : ce n'est pas seulement conflict-free, c'est *unique-maximum* (plus fort).

2. **Pourquoi Delaunay ?** Pour les disques : toute zone contenant ≥ 2 points contient une
   arête du graphe de Delaunay. Et ce graphe est **planaire** ⇒ toujours 6-coloriable
   (dégénérescence + formule d'Euler). Donc C ≤ 6, d'où log_{6/5}(n) + 1 ≈ couleurs finales.

3. **La forme des zones change tout.** Disques ⇒ O(log n) couleurs.
   Rectangles axis-parallèles ⇒ le graphe de Delaunay correspondant peut exiger √n couleurs
   (indépendants via chaînes monotones d'Erdős–Szekeres) ⇒ O(√n) au mieux avec cette méthode.
   C'est **le cœur de la recherche empirique** demandée par la proposal : disques vs rectangles.

4. **La borne basse.** n antennes alignées avec des disques en série recréent le « hypergraphe
   des intervalles discrets » : il faut **exactement ⌊log₂ n⌋ + 1 couleurs** (Prop. 1.2).
   Ce scénario est le *witness* parfait pour vérifier que l'implémentation est proche de l'optimal.

### 2bis. Mapping : résultat du papier → élément dynamique du site

Principe directeur : **un résultat du papier = une carte vivante** (énoncé court + démo qui
recalcule les valeurs en direct), jamais un paragraphe statique recopié.

| Résultat (survey) | Élément dynamique sur le site |
|---|---|
| Déf. 1.1 — coloration conflict-free (et UM) | Sandbox : heatmap verte/rouge par zone + mise en évidence du *témoin* (le point à couleur unique) dans chaque zone |
| Prop. 1.2 — intervalles discrets : ⌊log₂ n⌋+1 | Démo autonome : curseur n, points alignés, la coloration par découpe médiane se construit pas à pas ; compteur live vs ⌊log₂ n⌋+1 |
| Déf. 1.3 + §1.3 — graphe de Delaunay, shrinkability | Overlay canvas : arêtes de Delaunay on/off ; animation « rétrécir un disque » jusqu'à ne garder que 2 points |
| Algorithm 1 + Thm 1.4 — framework UM | Replay pas à pas : à chaque itération, |V_i|, C_i, taille de la classe prunée, facteur de réduction — et la preuve du Thm 1.4 qui se « coche » au fil de l'eau |
| Thm 2.1 + Thm 2.2 — χ ≤ 4 (4CT) ⇒ log₄/₃ n | Panneau stats : couleurs utilisées vs les 2 bornes affichées (notre 6-coloration → log₆/₅ n ; la borne théorique 4CT → log₄/₃ n) |
| §2.2.2 — rectangles : chaînes monotones (Erdős–Szekeres), O(√n), Problème 2 ouvert | **Optionnel (appendice)** — le focus du projet est désormais le scénario wireless, disques uniquement (décision du 10 nov. ; voir QA.md Q4). Réintroduire uniquement si l'appendice comparatif est souhaité |
| §1.2.1 — modèle classique vs CF (motivation antennes) | Comparateur : sur la même instance, nb de couleurs du modèle naïf (toutes paires en conflit) vs CF |
| §3, §5 (k-CF, strong-CF, online, VC-dim, shallow) | **Hors scope** (proposal : ensembles statiques) — une seule carte « pour aller plus loin », texte seul |

### 2ter. Audit des livrables de la proposal vs le papier

| Livrable (proposal) | Statut | Ajustement |
|---|---|---|
| Interactive Canvas UI (points + zones disques/rectangles) | ✅ conforme | garder tel quel |
| CF-Coloring Engine « recursive decomposition via Delaunay independent sets [2] » | ⚠️ recadrer | Le moteur = **Algorithm 1 du survey** (framework de Smorodinsky [47]) avec comme boîte noire la coloration propre du graphe de Delaunay (planaire ⇒ ≤ 6 par dégénérescence). Citer Thm 1.4 (validité) et Thm 2.2 (borne). [2] Har-Peled–Smorodinsky reste la réf. pour la généralisation pseudo-disques et la borne Ω(log n) discutée dans le survey. |
| Conflict Heatmap Visualizer | ✅ | Absent du papier (c'est notre visualisation de la Déf. 1.1) — le mentionner comme tel dans le rapport |
| Tests sur distributions dégénérées | ✅ conforme | garder (le papier exige la généralité : points alignés/cocycliques) |
| Benchmarks « convergence logarithmique vs graph coloring » | ⚠️ enrichir | Tracer les 3 courbes théoriques sur le mode disques : borne basse Ω(log n) (Pach–Tóth, témoin ⌊log₂ n⌋+1), borne algorithmique log₆/₅ n + 1, borne 4CT log₄/₃ n + 1. Série rectangles → appendice optionnel (refocus wireless du 10 nov.) |
| (implicite) attribution des bornes O(log n) | ⚠️ corriger | Sur le site, créditer comme le survey : O(log n) points/disques = Even et al. [24] ; Ω(log n) = Pach–Tóth [42] ; pseudo-disques = Har-Peled–Smorodinsky [27] |

## 3. Périmètre (fixé par la proposal, puis affiné)

**Décision du 10 nov. (QA.md Q4)** : le site se concentre sur le **problème des Wireless
Networks** (survey §1.2.1) — antennes = points, plages = **disques uniquement**, réduction par
les centres (Thm 5.1(2)) : une seule coloration UM des centres w.r.t. tous les disques couvre
tout client, tout rayon.

**Dans le scope** : points statiques 2D, zones disques, coloration récursive (Algorithm 1 +
boîte noire Delaunay), vérification visuelle, tests automatiques, benchmarks n = 10 → 500.
**Optionnel (appendice)** : rectangles axis-parallèles (focus recherche n°3 de la proposal).
**Hors scope** : 3D, mouvement continu, modèle radio physique, coloration online (§5.2),
coloration optimale (NP-hard, §5), et tout le volet DECM de l'ancien projet.

## 4. Architecture cible (volontairement minimale)

Site **statique autonome** : HTML5 + Canvas + JS vanilla, zéro dépendance, zéro build.
**Décisions** : dossier séparé `Project-v2/` (à côté de `Project/`, qui reste intact comme
référence) ; **forme du site v1 conservée** — plusieurs pages, chaque page = un énoncé du
papier + un élément dynamique (pas de sandbox unique) :

```
index.html      → Déf. 1.1 : le problème + motivation antennes + carte du site
intervals.html  → Prop. 1.2 : la borne basse ⌊log₂ n⌋+1 (démo animée en Phase 2)
hypergraph.html → l'éditeur d'hypergraphe interactif  ← livrable Phase 1
algorithm1.html → Algorithm 1 + Thm 1.4/1.5 (moteur branché en Phase 2)
css/style.css   → un thème sombre, sobre, lisible (langage visuel de la v1)
js/
  hypergraph.js → modèle de données (Déf. 1.1 littérale), RNG seedé, hull, point-in-polygon
  editor.js     → éditeur canvas : outils points/boucle/gomme, rendu blobs, panneau stats
  (geometry.js, delaunay.js, coloring.js, ranges.js, tests.js : Phases 2+)
```

Règles de simplicité : pas de framework, pas de glossaire volant, pas de replay vidéo,
pas de pages bonus. Chaque fichier a un rôle unique. La pédagogie passe par le *dessin animé
du canvas* (points colorés, zones vertes/rouges, pas-à-pas), pas par des murs de texte.

## 5. Phases d'exécution

### Phase 0 — Cadrage & nettoyage (½ jour) ✅ faite (10 nov.)
- [x] Créer `Project-v2/` (dossier séparé, décidé) : l'ancien projet dans `../Project/`
      n'est ni modifié ni supprimé — il sert de référence et d'archive.
- [x] Nouveau `AiJournal.md` (exigence §3 de la proposal), squelette des pages.
- [ ] `git init` dans `Project-v2/` (à faire au prochain lancement).

### Phase 1 — Theoretical Analysis & Paper Review ← livrée le 10 nov. (sauf git init)
Objectif (proposal, Table 1, Part 1) : étudier le survey et **le transformer en site**.

- [x] Lecture ciblée du survey : §1.1–1.3 (définitions, motivation, Algorithm 1, Thm 1.4/1.5),
      §2.1 (disques, Thm 2.1/2.2), §2.2.2 (rectangles, chaînes monotones, Problème 2),
      Prop. 1.2 (borne basse). Le reste (§3–5) : survol only, hors scope.
- [x] Mapping résultat → élément dynamique (§2bis) + audit des livrables (§2ter),
      tracés dans ce plan ; le détail vivant est dans les pages elles-mêmes.
- [x] 4 pages, une par résultat, forme v1 : `index.html` (Déf. 1.1), `intervals.html`
      (Prop. 1.2), `hypergraph.html` (éditeur interactif), `algorithm1.html` (Algo 1 + Thm 1.4).
      Formules en HTML pur (<sub>/<sup>, Unicode) : zéro dépendance.
- [x] **L'éditeur d'hypergraphe est vivant** : outils points/boucle/gomme, blobs = hull
      gonflée dérivée des ensembles de sommets, stats |V|/|E|/tailles en direct,
      démo seedée + export JSON (= format d'entrée du futur moteur).
- [x] Réponses aux 2 questions de cadrage (FAQ de la page éditeur) : le plan 2D suffit
      (abstrait maintenant, géométrique ensuite) ; les tailles d'hyperarêtes ne sont PAS fixes.
- [x] Vérifications : `node --check`, tests modèle en node (dedupe, shrink, hull, pip, RNG),
      IDs du DOM croisés avec le HTML, liens internes résolus.
- [ ] Relecture croisée finale avant Phase 2 : chaque chiffre affiché doit être traçable
      vers une section du survey.

### Phase 2 — Socle géométrique + moteur (3–4 jours)
> Statut : le **runner abstrait est déjà livré** (Session 3, 10 nov. — Algorithm 1 pas à pas
> dans l'éditeur, boîte noire = coloration greedy hypergraph-propre, UM vérifié en Node).
> **Premier jalon géométrique livré** (Session 10) : simulateur pédagogique du cas disque
> (H → χ(H)) — Delaunay Bowyer–Watson + cercles vides, coloration propre du graphe planaire
> par dégénérescence (≤ 6), étape shrinkability avec disques témoins. Reste : mode disque
> complet dans l'éditeur (outils disques), boîte noire Delaunay branchée dans le runner,
> vérificateur exact tous-disques.

- [ ] `geometry.js` : prédicats (orientation, incircle), RNG seedé.
- [ ] `delaunay.js` : Bowyer–Watson robuste (alignés, cocycliques, doublons) — jitter
      déterministe + filet conservateur.
- [ ] Boîte noire Delaunay : coloration propre du graphe de Delaunay des points restants
      (dégénérescence ≤ 6) — remplace le greedy abstrait quand le mode disque est actif.
- [ ] Vérificateur conflict-free : les disques **dessinés** sont vérifiés directement
      (famille finie). Distinction importante (QA.md Q15) : la shrinkability réduit la
      **non-monochromaticité** aux disques à 2 points (= arêtes de Delaunay) — c'est ce qui
      rend la boîte noire Delaunay valable ; mais l'**unicité du maximum** n'est PAS
      préservée par sous-ensemble, donc on ne peut PAS vérifier « tous les disques » en
      ne regardant que les arêtes. Pour le mode disque, la CF tous-disques est garantie
      **par théorème** (Thm 1.4 + shrinkability), pas par un vérificateur.
- [ ] (Optionnel) Mode rectangles : chaînes monotones Erdős–Szekeres.
- [ ] Mini-tests du socle.

### Phase 3 — Outil disque sur l'éditeur (2 jours)
- [ ] Outil **disque** : tracer une vraie plage (rayon à la souris) — les hyperarêtes
      deviennent P ∩ disque (mode géométrique H_ℱ(P)), recalcul live au déplacement.
- [ ] Heatmap en direct sur les plages (vert = conflict-free, rouge = violation) — c'est
      la visualisation de la Déf. 1.1. Pas de `<select>` de forme tant qu'il n'y a qu'une
      seule famille de plages (QA.md Q3).
- [ ] Presets : uniforme, aligné (témoin Ω(log n)), clusters, grille.

### Phase 4 — Tests & benchmarks (1–2 jours)
- [ ] Suite d'assertions : propriété CF sur distributions dégénérées (aligné, clusters,
      grille, doublons, petits cas), déterminisme.
- [ ] Benchmarks : couleurs vs n (10 → 500 disques), moyenné sur plusieurs graines, courbes
      superposées : témoin ⌊log₂ n⌋+1, borne algorithmique log₆/₅ n + 1, borne 4CT log₄/₃ n + 1,
      export CSV. (Appendice rectangles optionnel.)

### Phase 5 — Rapport final & intégration (1–2 jours)
- [ ] Exécuter l'Algorithm 1 **pas à pas sur la page `algorithm1.html`** avec l'instance
      réelle de l'éditeur (état, valeurs |V_i|, C_i, classes prunées) — les pages du site
      deviennent les onglets du rapport.
- [ ] README + AI journal à jour (prompts significatifs, vérifications, décisions).
- [ ] Rapport : refléter les attributions corrigées (audit §2ter) et préciser ce qui est
      visualisation maison (heatmap) vs résultat du papier.

## 6. Jalons & calendrier

Proposal datée du 23 octobre, timeline « un mois » → **deadline ≈ 23 novembre**. Il reste
~2 semaines ; le plan tient en ~8–10 jours de travail effectif.

| Jalon | Contenu | Cible |
|---|---|---|
| M1 | Site multi-pages + éditeur d'hypergraphe (Phase 1) | ✅ fait |
| M2 | Moteur CF validé par le vérificateur indépendant + démo Prop. 1.2 | jour 5 |
| M3 | Couches géométriques (disques/rectangles) + heatmap | jour 7 |
| M4 | Benchmarks + pas-à-pas + rapport | jour 10 |

## 7. Risques connus (déjà rencontrés dans l'ancienne itération)

1. **Dégénérescences numériques** (points cocycliques/alignés) qui cassent Bowyer–Watson
   → jitter déterministe + filet conservateur (des arêtes en trop sont sans danger,
   des arêtes manquantes fausseraient la coloration).
2. **Appendice rectangles O(√n)** peut être lent au-delà de n ≈ 150 → plafonner les
   benchmarks si l'appendice est activé.
3. **Glissement de périmètre** : chaque idée « bonus » (3D, online, glossaire…) = non,
   tant que le POC n'est pas validé de bout en bout.

## 8. Critère de « fini »

Ouvrir `sandbox.html` → placer 100 points au hasard, tracer des zones, et :
- chaque zone est verte (conflict-free) ✔
- le compteur de couleurs est ≤ log_{6/5}(n) + 1 en mode disques ✔
- le preset aligné donne ≈ ⌊log₂ n⌋ + 1 couleurs (proche de l'optimal) ✔
- les tests automatiques passent ✔
- la page théorie se lit en 10 minutes par un non-spécialiste ✔
