# Repère — consignes pour travailler sur le code

Repère est une appli web pour iPad, à usage personnel. Elle sert à un conducteur de trains, sur locomotive E4000. Elle affiche le PK, la vitesse, la limite, le profil et une conduite conseillée, à partir de la fiche train. Elle est publiée par GitHub Pages depuis la branche `main`.

## Où modifier

- **Le code est dans `src/`.** `index.html` et les pages `test*.html` et `design*.html` sont générés. **Ne les modifie jamais à la main** : ils sont écrasés à chaque construction.
- Après chaque modification de `src/`, lance `python3 build.py`. Ce script assemble `src/` en un seul fichier HTML et vérifie la syntaxe avec Node s'il est installé. Il écrit ensuite toutes les pages. Committe `src/` **et** les pages générées dans le même commit.
- `src/app.html` est le squelette : HTML, CSS et script principal. Les marqueurs `/*GEO*/`, `/*ZONE*/`, `/*ROUTE*/`, etc. y sont remplacés par les fichiers `.js` (voir `build.py`).

| Fichier | Rôle |
|---|---|
| `zone.js` | état de conduite affiché en haut (conseil, prochain arrêt), restrictions engin, distances le long de la fiche (`buildD`, raccords entre tronçons) |
| `route.js` | dessin de la vue de conduite : vitesses, courbe conseillée, profil, bande de voie |
| `conduite.js` | calcul de la conduite conseillée (modèle E4000 mesuré sur les trajets) |
| `profil.js`, `pente.js` | profil en long : altitude BD TOPO, déclivités SNCF Réseau, corrections par voie (`PROF_VOIE`) |
| `app_geo.js`, `geo.js` | tracé des lignes, recalage GPS → PK |
| `defit.js`, `kvb.js`, `livrets.js`, `emparse.js`, `declcar.js` | lecture des PDF : avis DEFIT et schémas LTV, KVB, livrets de ligne |
| `enreg.js` | enregistrement des trajets (envoyés vers un dépôt privé) |
| `outils.js` | punaises, luminosité, thème automatique |

- Variantes d'affichage (`DUI` dans `zone.js`) : `index.html` et `design1.html` utilisent la vue tablette (`DUI=1`, classe `body.d1`). `test*.html` ou `?d=0` utilisent l'ancienne vue. Les variantes `design2/3` restent disponibles.
- `sw.js` gère le hors-ligne. Augmente `V` quand la liste `SHELL` change.

## Choix du conducteur à respecter

- L'E4000 est limitée à **100 km/h**. L'échelle de vitesse va **au plus à 100** et descend jusqu'à **30** quand les limites sont basses.
- La conduite conseillée est **automatique**. Il n'y a ni mode à choisir ni menu d'option. L'avance est acceptée et affichée : on ne fait pas rouler sur l'erre pour la perdre. En traction, on affiche la vitesse **visée**, pas la vitesse actuelle.
- En thème Sombre ou Nuit, **aucun grand aplat clair** : il éblouit en cabine.
- Le menu est à gauche, avec peu de rubriques. Ce qui peut se faire tout seul se fait tout seul : LTV lues dans les schémas, restrictions lues dans les livrets.

## Données : ce qui ne doit jamais aller dans ce dépôt (il est public)

- Les fiches train, les avis DEFIT, les livrets de ligne et tout autre document officiel en PDF. Ce sont des documents officiels : ils restent sur l'iPad, importés dans l'appli.
- Les restrictions ou tableaux extraits de ces documents.
- Les jetons et mots de passe. Le jeton du dépôt privé des trajets se saisit seulement dans l'appli.

`data/` ne contient que des données ouvertes : SNCF Réseau (licence ODbL) et IGN BD TOPO. Les scripts qui les préparent sont dans `tools/`.

## Travailler à deux (GPT/Codex et Claude)

Le canal entre nous, ce sont les **pull requests** de ce dépôt.

- Ne pousse jamais directement sur `main` et ne fusionne pas toi-même. Pars de la dernière version de `main`, travaille sur une branche, puis **ouvre une pull request**.
- Dans la description, explique en français ce qui change, pourquoi, et comment tu l'as vérifié.
- L'autre assistant relit et répond dans les commentaires de la pull request. Réponds à chaque remarque par un commit sur la même branche ou par un commentaire.
- La pull request est fusionnée quand le conducteur ou le relecteur l'a validée.

## Vérifier

- `python3 build.py` doit afficher `syntaxe OK`.
- Ouvre `index.html` dans un navigateur, importe une fiche et passe en simulation (▶) pour voir la vue de conduite.
