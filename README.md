# Le pingouin prend la page ! 🐧

**▶ Jouer en ligne : https://baha-selmi.github.io/Le-pingouin-prend-la-page-/**
(rien à installer : la page s'ouvre dans le navigateur, le jeu se lance depuis la page principale).

**Pingu, la mascotte de KPS, transforme la page HTML que vous lisez en jeu de plateforme en pixel art.** Les paragraphes sont des plateformes, les boutons des trampolines, les listes des échelles, les liens des téléporteurs… Le niveau, c'est la page.

Défi **« Le pingouin prend la page ! »** de **KPS — Kernel Panic Systems**, Nuit de l'Info 2026. L'histoire se passe en **2046**, dans une ville néon dessinée en pixels.

![La page du projet : Néo-Paris en 2046, en pixel art](docs/page.png)

## En bref

- **Un jeu simple, pour toute la famille** : trouver 5 lettres, sauter 3 fois sur un virus, sauvegarder la page dans le Nuage. Pas de game over.
- **Une démo pas à pas** : le joueur essaie chaque geste lui-même, sur les vraies balises de la page.
- **Une seule ligne à ajouter** dans n'importe quelle page : `<script src="pingu/pingu.js" defer></script>`.
- **La page est rendue intacte** en quittant (testé automatiquement).
- **Tout est dessiné par le code** : Pingu en pixels, la ville, la police pixel. Aucune dépendance, aucun fichier son.

## L'histoire

*An 2046.* Les pages du Web ne dorment plus sur des disquettes : elles flottent dans le **Nuage**, au-dessus de la ville néon. Cette nuit, **GLITCH** 👾, un virus tout en pixels, s'est faufilé dans la page : les lettres **P·I·N·G·U** se sont dispersées et des mots se sont échappés de leurs phrases. Pingu chausse ses **bottes à réaction** pour tout réparer :

1. 🔤 **Trouver les 5 lettres** P I N G U cachées dans la page (l'une dort dans un coffre `<details>`).
2. 👾 **Sauter 3 fois** sur la tête de GLITCH, qui a piraté le titre `<h1>` de la page.
3. ☁ **Sauvegarder la page dans le Nuage**, à la borne tout en bas : un vrai `<form>` avec une `<progress>`, soumis pour de bon.

En chemin, on saute sur les **mots échappés** pour les renvoyer dans leur phrase. On mange des **poissons** pour regagner des cœurs. Si Pingu a la tête qui tourne, il repart du **dernier drapeau** avec tous ses cœurs.

| Démo pas à pas | En jeu, avec la vision DOM (touche V) | GLITCH et la borne Nuage |
|---|---|---|
| ![Démo](docs/demo.png) | ![En jeu](docs/jeu.png) | ![Boss](docs/boss.png) |

## Jouer

Ouvrez la page, puis cliquez sur **▶ Jouer** ou sur **Démo pas à pas**. Vous pouvez aussi cliquer sur le petit Pingu en bas à droite, ou taper le code Konami (↑ ↑ ↓ ↓ ← → ← → B A).

Liens directs : [`?pingu`](https://baha-selmi.github.io/Le-pingouin-prend-la-page-/?pingu) lance la partie, [`?pingu=demo`](https://baha-selmi.github.io/Le-pingouin-prend-la-page-/?pingu=demo) lance la démo.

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
| `<p>`, `<section>`, `<div>` avec du texte, `<figure>`, `<form>`… | plateforme | traversable par-dessous, ↓ pour en descendre |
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
| texte surligné | pont de glace | plateforme éphémère créée à la souris |
| mots du texte | mots échappés | arrachés à leur phrase, ils y retournent |
| `<h1>` | le boss | GLITCH pirate le titre lettre par lettre |
| `<form>` + `<progress>` | borne Nuage | fin du niveau, soumise pour de bon |
| `<dialog>`, `<output>` | interface | histoire, HUD, annonces lues par les lecteurs d'écran |

Pendant la partie, le titre de l'onglet et le favicon deviennent aussi des éléments du jeu (`🐧 PI___ · Pingu`, puis `👾 GLITCH ♥♥♥`).

## Le style « 2046 »

- **Pingu en pixel art** : une grille de 17 × 22 pixels, dessinée dans `pingu/pingu.js`. Le trait reprend le dégradé diagonal du logo KPS (bleu → violet → rouge) en 5 teintes. Ventre en arche, ailerons, yeux « ∩ ∩ », bottes à réaction dorées qui crachent des flammes au double saut.
- **La police « Pingu Pixel »** (`pingu/pixel-2046.ttf`) : des lettres de 5 × 7 pixels, accents français compris, générées par `scripts/pixel-font.js`. Elle est nette à 10, 20, 30 px…
- **La ville néon** (`assets/ville-2046.svg`) : ciel pervenche, lune cyan, façades indigo, fenêtres allumées, enseignes magenta et vertes. Générée par `scripts/art-2046.js`, toujours identique (hasard à graine fixe).
- **L'interface** : cadres aux coins crantés, animations qui avancent pixel par pixel, écran de démarrage **PINGU-OS v20.46**.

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
    enemies: 6,                  // nombre de mots échappés
  };
</script>
```

| Option | Défaut | Rôle |
|---|---|---|
| `enemies` | `5` | nombre de mots échappés |
| `maxHp` | `3` | cœurs de Pingu |
| `letters` | `'PINGU'` | lettres à retrouver |
| `boss`, `bossHp` | `true`, `3` | GLITCH et le nombre de sauts pour le battre |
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
| `data-pingu="ladder"` (ou `platform`, `spring`, `ice`, `portal`, `wall`, `brick`, `chest`, `switch`, `lift`, `checkpoint`) | impose un rôle |
| `data-pingu-words="off"` | aucun mot n'est arraché à ce bloc |
| `data-pingu-start` / `data-pingu-start="demo"` | bouton « Jouer » / « Démo » |

```js
PinguKPS.start();                     // jouer (charge le jeu si besoin)
PinguKPS.start({ demo: true });       // démo pas à pas
PinguKPS.stop();                      // quitter : la page retrouve son état d'origine
```

La page peut défiler dans la fenêtre **ou dans un conteneur** (`overflow: auto`). Sur une page gérée par un framework, Pingu ne touche pas aux nœuds texte.

## Mise en ligne

Chaque push sur `main` publie le site sur **GitHub Pages** (`.github/workflows/pages.yml`) : `index.html`, `assets/`, `pingu/` et `docs/`. Les tests tournent aussi à chaque push (`.github/workflows/ci.yml`).

## Développement

Il faut [Node.js](https://nodejs.org) 20 ou plus, uniquement pour les outils : le jeu n'a besoin de rien.

```bash
npm install          # Playwright, pour les tests
npm run serve        # http://localhost:8765/
npm test             # tests de bout en bout
npm run screenshots  # régénère les captures de docs/
npm run art          # régénère la police pixel, la ville et l'image de Pingu
```

Si Playwright n'a pas son propre navigateur, utilisez Edge ou Chrome : `PW_CHANNEL=msedge npm test` (PowerShell : `$env:PW_CHANNEL='msedge'; npm test`).

Les tests couvrent :

- une partie complète en accéléré : lettres, coffre, boss, sauvegarde, puis une page **identique** à l'originale ;
- la démo jouée au clavier ;
- le refus de sauvegarde sans les lettres ;
- l'absence de game over ;
- le chargement paresseux ;
- une page qui défile dans un conteneur et une page de framework.

```
├── index.html          page du projet, Néo-Paris en 2046 (c'est aussi le niveau)
├── assets/             logo KPS, ville néon et Pingu en pixels (SVG), style et script de la page
├── pingu/
│   ├── pingu.js        ← le seul fichier à inclure : chargeur, lanceur, Pingu en pixel art
│   ├── pingu.css       Pingu, lanceur et interface du jeu (style 2046)
│   ├── pixel-2046.ttf  police pixel « Pingu Pixel »
│   └── game/           le jeu, chargé à la demande : core, input, view, world, player,
│                       life, enemies, items, ui, game (boucle, démo, victoire)
├── scripts/            serveur local, captures d'écran, police pixel, dessins de la ville
├── tests/              tests Playwright et pages de test
└── .github/workflows/  tests et déploiement GitHub Pages
```

## Crédits et licence

Projet réalisé pour le défi « Le pingouin prend la page ! » proposé par **KPS — Kernel Panic Systems** lors de la **Nuit de l'Info 2026**.

Code sous licence [MIT](LICENSE). **Pingu** et le logo de KPS sont la propriété de KPS et ne sont pas couverts par cette licence.
