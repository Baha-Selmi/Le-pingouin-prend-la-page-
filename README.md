# Le pingouin prend la page !

**Jouer en ligne : https://le-pingouin-prend-la-page.vercel.app/**
(rien à installer : la page s'ouvre dans le navigateur, le jeu se lance depuis la page principale).

**Pingu, la mascotte de KPS, transforme la page HTML que vous lisez en jeu de plateforme en pixel art.** Les paragraphes sont des plateformes, les boutons des trampolines, les listes des échelles, les liens des téléporteurs… Le niveau, c'est la page. Et la campagne compte **3 pages, 3 niveaux, 3 boss**.

Défi **« Le pingouin prend la page ! »** de **KPS — Kernel Panic Systems**, Nuit de l'Info 2026. L'histoire se passe en **2046**, dans un monde néon dessiné en pixels.

![La page du projet : Néo-Paris en 2046, en pixel art](docs/page.png)

## En bref

- **Un jeu simple, pour toute la famille** : trouver des lettres, sauter sur le boss quand il vient de plonger, sauvegarder la page dans le Nuage. Pas de game over.
- **Une campagne de 3 pages** : Néo-Paris → la galerie du Nuage → le Noyau. Score, cœurs et chrono passent d'une page à l'autre, avec une transition en pixels.
- **3 boss de plus en plus coriaces** : GLITCH, SPAM-BOT et NULL. Tous clignotent avant d'attaquer et ne sont vulnérables qu'après leur plongeon.
- **De quoi rejouer** : 3 étoiles par niveau, des médailles au chrono, 8 succès, une disquette secrète par page.
- **Une démo pas à pas** : le joueur essaie chaque geste lui-même, sur les vraies balises de la page.
- **Une seule ligne à ajouter** dans n'importe quelle page : `<script src="pingu/pingu.js" defer></script>`.
- **La page est rendue intacte** en quittant (testé automatiquement, sur les 3 niveaux).
- **Tout est dessiné par le code** : Pingu, les trois décors, les boss, la police pixel. Aucune dépendance, aucun fichier son.

## L'histoire

*An 2046.* Les pages du Web ne dorment plus sur des disquettes : elles flottent dans le **Nuage**. Cette nuit, trois intrus s'y sont glissés. Pingu chausse ses **bottes à réaction** :

| Niveau | Page | Lettres | Boss | Ce qui change |
|---|---|---|---|---|
| 1 · **Néo-Paris** | `index.html` | P I N G U | **GLITCH**, virus pixelisé (3 PV) | la ville néon au crépuscule |
| 2 · **La galerie du Nuage** | `galerie.html` | K P S | **SPAM-BOT** (4 PV) : tirs en éventail, **pop-ups** qui tombent (en chute ils font mal, posés ce sont des plateformes) | le musée des réussites du Web, de 2006 à 2046, sur une île flottante |
| 3 · **Le Noyau** | `noyau.html` | 2 0 4 6 | **NULL** (5 PV) : **efface des blocs** de la page (ils clignotent d'abord), **phase 2** à mi-vie | l'aube de 2046 : soleil rayé, grille en perspective |

Dans chaque niveau :

1. **Trouver les lettres** cachées dans la page (l'une dort dans un coffre `<details>`).
2. **Battre le boss**, qui a piraté le titre `<h1>` : il clignote avant d'attaquer, plonge sur Pingu, puis reste **étourdi** un instant. C'est là qu'il faut lui sauter sur la tête.
3. **Sauvegarder la page dans le Nuage**, à la borne tout en bas : un vrai `<form>` avec une `<progress>`, soumis pour de bon. La borne **téléporte** ensuite Pingu au niveau suivant.

En chemin, on saute sur les **mots échappés** pour les renvoyer dans leur phrase. On mange des **poissons** pour regagner des cœurs. Si Pingu a la tête qui tourne, il repart du **dernier drapeau** avec tous ses cœurs.

| Démo pas à pas | En jeu, avec la vision DOM (touche V) | GLITCH et la borne Nuage |
|---|---|---|
| ![Démo](docs/demo.png) | ![En jeu](docs/jeu.png) | ![Boss](docs/boss.png) |

| Niveau 2 : la galerie du Nuage | SPAM-BOT et ses pop-ups | Niveau 3 : le Noyau | Fin de la campagne |
|---|---|---|---|
| ![Galerie](docs/galerie.png) | ![SPAM-BOT](docs/spam.png) | ![Noyau](docs/noyau.png) | ![Fin](docs/finale.png) |

## La campagne

- **Passage de niveau** : à la borne Nuage, un bilan s'affiche (étoiles, médaille, succès), puis **« Niveau suivant ▶ »** couvre l'écran de pixels en diagonale, Pingu s'envole, et la page suivante s'ouvre avec `?pingu=suite`. Le score, les cœurs et le chrono voyagent dans `sessionStorage`.
- **Transitions entre les pages** : les navigateurs récents animent aussi le changement de page (`@view-transition`) : la barre du haut reste en place, la nouvelle page s'ouvre en iris. Ailleurs, les pixels se retirent à l'arrivée.
- **3 étoiles par niveau** = 3 missions bonus : remettre tous les mots échappés, ne jamais tomber, trouver la **disquette rétro** cachée (presque invisible de loin, elle scintille quand Pingu s'approche).
- **Médaille au chrono** : or, argent ou bronze selon un temps de référence par niveau.
- **8 succès** gardés dans le navigateur : Équilibriste, Correcteur, Archéologue du Web, Casse-briques, Intouchable, Médaille d'or, Perfection, Sauveur de 2046.
- **Écran de fin** : la ville défile en parallaxe au lever du soleil, Pingu danse, avec le récapitulatif des 3 niveaux.
- Chaque page reste aussi **jouable seule** (bouton « Jouer » sur chaque page, liens directs dans la barre du haut).

## Jouer

Ouvrez la page, puis cliquez sur **▶ Jouer** ou sur **Démo pas à pas**. Vous pouvez aussi cliquer sur le petit Pingu en bas à droite, ou taper le code Konami (↑ ↑ ↓ ↓ ← → ← → B A).

Liens directs : [`?pingu`](https://le-pingouin-prend-la-page.vercel.app/?pingu) lance la partie, [`?pingu=demo`](https://le-pingouin-prend-la-page.vercel.app/?pingu=demo) lance la démo, [`galerie.html?pingu`](https://le-pingouin-prend-la-page.vercel.app/galerie.html?pingu) et [`noyau.html?pingu`](https://le-pingouin-prend-la-page.vercel.app/noyau.html?pingu) lancent directement les niveaux 2 et 3.

| Touche | Action |
|---|---|
| ← → (ou Q D / A D) | marcher |
| Espace, deux fois | sauter, puis turbo des bottes à réaction |
| ↑ | grimper à une échelle, prendre un téléporteur |
| ↓ | descendre d'une plateforme ; en courant, glisser ; en l'air, plonger |
| souris | surligner du texte crée un pont de glace |
| V · P · M · R · Échap | vision DOM · pause · son · dernier drapeau · quitter |

Une manette est reconnue automatiquement. Sur téléphone, des boutons tactiles apparaissent.

## La démo pas à pas

Elle est proposée en premier à la première visite et dure environ deux minutes. Chaque étape place Pingu près d'une **vraie balise de la page** et l'entoure. Elle attend ensuite que le **joueur réussisse le geste lui-même** : marcher, voler, rebondir sur un bouton, grimper une liste, glisser sur un champ, prendre un lien, casser une case de tableau, renvoyer un mot, manger un poisson, faire un pont de glace.

Une étape dont la balise n'existe pas sur la page est sautée. **Entrée** (ou le bouton « Passer ») passe une étape. À la fin, la vraie partie commence.

## Les balises détournées

| Élément HTML | Devient | Mécanique |
|---|---|---|
| `<p>`, `<section>`, `<article>`, `<div>` avec du texte, `<figure>`, `<form>`… | plateforme | traversable par-dessous, ↓ pour en descendre |
| `<h1>`, `<h2>`, `<h3>` | drapeau | Pingu y repart quand il a la tête qui tourne |
| `<ul>`, `<ol>` | échelle | ↑ / ↓ pour grimper |
| `<button>` | trampoline | le bouton s'écrase sous Pingu |
| `<input>`, `<select>`, `<textarea>` | glace | ça glisse |
| `<a href="#…">` | téléporteur | ↑ dessus : direction la cible du lien |
| `<img>`, `<svg>`, `<video>` | mur | solide |
| `<td>`, `<th>` | brique | coup de tête ou plongeon pour la casser |
| `<details>` | coffre | s'ouvre pour de vrai (attribut `open`) |
| `checkbox`, `radio` | case bonus | se coche pour de vrai, pluie de poissons |
| `range` | ascenseur | monte et descend, sa valeur suit l'altitude |
| `<mark>` | **bouclier** | 6 secondes d'invincibilité ; les mots échappés touchés rentrent chez eux |
| `<blockquote>` | **nuage rebondissant** | renvoie Pingu en l'air |
| `<hr>` | **pont laser** | un séparateur sur lequel on marche |
| bandeau défilant (`data-pingu="conveyor"`) | **tapis roulant** | emporte Pingu vers la gauche |
| texte surligné | pont de glace | plateforme éphémère créée à la souris |
| mots du texte | mots échappés | arrachés à leur phrase, ils y retournent |
| `<h1>` | le boss | GLITCH, SPAM-BOT ou NULL pirate le titre lettre par lettre |
| `<form>` + `<progress>` | borne Nuage | fin du niveau, soumise pour de bon, puis téléportation |
| `<dialog>`, `<output>` | interface | histoire, HUD, annonces lues par les lecteurs d'écran |

Pendant la partie, le titre de l'onglet et le favicon deviennent aussi des éléments du jeu (`🐧 PI___ · Pingu`, puis `👾 SPAM-BOT ♥♥♥♥`).

## Le style « 2046 »

- **Pingu en pixel art** : une grille de 17 × 22 pixels, dessinée dans `pingu/pingu.js`. Le trait reprend le dégradé diagonal du logo KPS (bleu → violet → rouge) en 5 teintes. Bottes à réaction dorées qui crachent des flammes au double saut.
- **La police « Pingu Pixel »** (`pingu/pixel-2046.ttf`) : des lettres de 5 × 7 pixels, accents français compris, générées par `scripts/pixel-font.js`.
- **Trois décors, une seule palette** (générés par `scripts/art-2046.js`, toujours identiques grâce à un hasard à graine fixe) :
  - `assets/ville-2046.svg` : la ville néon au crépuscule (niveau 1) ;
  - `assets/nuage-2046.svg` : un musée sur une île flottante, une planète à anneau, une mer de nuages (niveau 2) ;
  - `assets/noyau-2046.svg` : le soleil rayé de l'aube, la tour du Noyau, une grille magenta en perspective (niveau 3).
- **L'interface** : cadres aux coins crantés, animations qui avancent pixel par pixel, écran de démarrage **PINGU-OS v20.46**, boss dessinés en pixels (13 × 11).

## Intégrer Pingu dans la page du défi principal

Copiez le dossier `pingu/` à côté de la page et ajoutez **une seule ligne** :

```html
<script src="pingu/pingu.js" defer></script>
```

Le chargeur pèse quelques kilo-octets. Le jeu (`pingu/game/*.js`) et la police ne sont téléchargés qu'au moment de jouer. Il n'y a pas d'étape de compilation : les fichiers sont servis tels quels.

Options facultatives, à déclarer **avant** le chargeur :

```html
<script>
  window.PinguKPSConfig = {
    credits: ['Notre équipe'],   // affiché sur l'écran de victoire
    bossType: 'spam',            // GLITCH, SPAM-BOT ou NULL
    // pour faire de la page un niveau d'une campagne :
    level: { n: 1, of: 3, name: 'Néo-Paris', next: 'galerie.html', nextName: 'La galerie du Nuage', par: 180 },
  };
</script>
```

| Option | Défaut | Rôle |
|---|---|---|
| `enemies` | `5` | nombre de mots échappés |
| `maxHp` | `3` | cœurs de Pingu (5 = mode Banquise, boss ralentis) |
| `letters` | `'PINGU'` | lettres à retrouver |
| `boss`, `bossType`, `bossHp` | `true`, `'glitch'`, `0` | le boss (`'glitch'`, `'spam'`, `'null'`) ; `0` PV = selon le boss |
| `secrets` | `1` | disquettes rétro cachées |
| `level` | `null` | `{ n, of, name, title, story, next, nextName, first, par }` : la page devient un niveau de campagne |
| `fish` | `10` | poissons posés dans la page |
| `music` | `true` | musique 8 bits (WebAudio) |
| `player`, `credits` | `''` | pseudo et crédits de l'écran de victoire |
| `stealWords` | auto | arracher les mots au texte (désactivé d'office sur une page React, Vue, Angular…) |
| `bridges`, `tabTitle` | `true` | ponts de glace ; titre d'onglet et favicon détournés |
| `scroller` | `''` | sélecteur du conteneur qui défile, si la détection automatique ne suffit pas |
| `launcher`, `launcherTip`, `console` | `true` | petit Pingu en bas à droite, sa bulle d'accueil, message dans la console |

Attributs HTML :

| Attribut | Effet |
|---|---|
| `data-pingu="none"` | Pingu ignore cet élément (barre fixe, bannière…) |
| `data-pingu="ladder"` (ou `platform`, `spring`, `ice`, `portal`, `wall`, `brick`, `chest`, `switch`, `lift`, `checkpoint`, `shield`, `cloud`, `laser`, `conveyor`) | impose un rôle |
| `data-pingu-speed="120"` | vitesse d'un tapis roulant (px/s) |
| `data-pingu-secret` | la disquette secrète se cache sur cet élément |
| `data-pingu-words="off"` | aucun mot n'est arraché à ce bloc |
| `data-pingu-start` / `data-pingu-start="demo"` | bouton « Jouer » / « Démo » |

```js
PinguKPS.start();                     // jouer (charge le jeu si besoin)
PinguKPS.start({ demo: true });       // démo pas à pas
PinguKPS.stop();                      // quitter : la page retrouve son état d'origine
```

La page peut défiler dans la fenêtre **ou dans un conteneur** (`overflow: auto`). Sur une page gérée par un framework, Pingu ne touche pas aux nœuds texte.

## Mise en ligne

Le site est hébergé sur **Vercel** : https://le-pingouin-prend-la-page.vercel.app/

La configuration est dans `vercel.json` : la commande de build copie les fichiers du site dans `public/`, qui est le dossier publié. Seuls `index.html`, `galerie.html`, `noyau.html`, `assets/`, `pingu/` et `docs/` sont publiés. Chaque push sur `main` redéploie le site. Les tests tournent aussi à chaque push (`.github/workflows/ci.yml`).

## Développement

Il faut [Node.js](https://nodejs.org) 20 ou plus, uniquement pour les outils : le jeu n'a besoin de rien.

```bash
npm install          # Playwright, pour les tests
npm run serve        # http://localhost:8765/
npm test             # tests de bout en bout
npm run screenshots  # régénère les captures de docs/
npm run art          # régénère la police pixel, les trois décors et l'image de Pingu
```

Si Playwright n'a pas son propre navigateur, utilisez Edge ou Chrome : `PW_CHANNEL=msedge npm test` (PowerShell : `$env:PW_CHANNEL='msedge'; npm test`).

Les 15 tests couvrent :

- une partie complète en accéléré : lettres, coffre, boss, sauvegarde, puis une page **identique** à l'originale ;
- la campagne : la borne Nuage téléporte au niveau 2, avec le même score et le chrono qui continue ;
- les boss : SPAM-BOT et ses pop-ups qui deviennent des plateformes ; NULL qui efface des blocs, qui reviennent, page restaurée en quittant ; le boss protégé tant qu'il n'a pas plongé ;
- les nouvelles balises : bouclier `<mark>`, disquette secrète, tapis roulant ;
- la démo jouée au clavier, le refus de sauvegarde sans les lettres, l'absence de game over ;
- le chargement paresseux, une page qui défile dans un conteneur et une page de framework.

```
├── index.html          niveau 1 · Néo-Paris (c'est aussi la page du projet)
├── galerie.html        niveau 2 · la galerie du Nuage, le musée des réussites du Web
├── noyau.html          niveau 3 · le Noyau, l'aube de 2046
├── assets/             logo KPS, les 3 décors et Pingu en pixels (SVG), style et script des pages
├── pingu/
│   ├── pingu.js        ← le seul fichier à inclure : chargeur, lanceur, Pingu, transition en pixels
│   ├── pingu.css       Pingu, lanceur et interface du jeu (style 2046)
│   ├── pixel-2046.ttf  police pixel « Pingu Pixel »
│   └── game/           le jeu, chargé à la demande : core, input, view, world, player,
│                       life, enemies (mots + 3 boss), items, ui, game (campagne, boucle, démo)
├── scripts/            serveur local, captures d'écran, police pixel, dessins des décors
├── tests/              tests Playwright et pages de test
├── vercel.json         configuration de l'hébergement Vercel
└── .github/workflows/  tests automatiques (CI)
```

## Crédits et licence

Projet réalisé par l'équipe **EPI_HUNTERS** (étudiants de l'EPI) pour le défi « Le pingouin prend la page ! » proposé par **KPS — Kernel Panic Systems** lors de la **Nuit de l'Info 2026**.

Code sous licence [MIT](LICENSE). **Pingu** et le logo de KPS sont la propriété de KPS et ne sont pas couverts par cette licence.
