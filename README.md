<p align="center">
  <img src="assets/kps-pingu-logo.png" alt="Logo de KPS : Pingu dans son blason" width="140">
</p>

<h1 align="center">Le pingouin prend la page&nbsp;!</h1>

<p align="center">
  <b>Défi KPS — Kernel Panic Systems (ESIEA Paris) · Nuit de l'Info 2026</b><br>
  Un jeu de plateforme qui se joue <b>directement dans la page HTML</b> : chaque balise devient un élément de gameplay,<br>
  et <b>Pingu</b>, la mascotte de KPS, doit réparer la page avant le reboot.
</p>

<p align="center">
  <img src="docs/jeu.png" alt="Pingu, bouclier levé, sur la page du projet : mots corrompus, fragments du drapeau, HUD et barre d'aide" width="860">
</p>

---

## En bref

- **Une seule ligne** à ajouter dans n'importe quelle page : `<script src="pingu/pingu-loader.js" defer></script>`.
- **Le niveau, c'est la page** : rien n'est dessiné à l'avance. Le script lit le DOM et donne un rôle à chaque élément visible (paragraphe = plateforme, liste = échelle, bouton = trampoline, formulaire = pare-feu, `<details>` = coffre…).
- **Les balises sont détournées pour de vrai** : le coffre `<details>` s'ouvre, la case à cocher se coche, le curseur `range` monte et sa valeur change, le titre `<h1>` se fait voler ses lettres, le terminal est un vrai `<form>` dans lequel on tape des commandes.
- **La page est rendue intacte** : en quittant (Échap), le HTML est identique à l'original, attributs, propriétés, titre d'onglet et favicon compris. C'est vérifié par les tests automatisés.
- **Léger** : le chargeur pèse ~10 Ko et ne télécharge le jeu (~115 Ko, sans aucune dépendance, image ou fichier son) qu'au moment où l'on joue.

## Sommaire

1. [L'histoire](#lhistoire)
2. [Jouer](#jouer)
3. [Intégrer Pingu dans la page du défi principal](#intégrer-pingu-dans-la-page-du-défi-principal)
4. [Les balises détournées](#les-balises-détournées)
5. [Commandes](#commandes)
6. [Ce qui rend le projet original](#ce-qui-rend-le-projet-original)
7. [Configuration et API](#configuration-et-api)
8. [Développement](#développement)
9. [Mettre le projet en ligne sur GitHub](#mettre-le-projet-en-ligne-sur-github)
10. [Crédits et licence](#crédits-et-licence)

## L'histoire

**Kernel panic !** Un bug vient de faire planter la page : l'écran affiche un faux `dmesg` et la page tremble.

| Acte | Ce qui se passe |
|---|---|
| **1 · Kernel panic** | De **vrais mots de la page** s'échappent de leur phrase (ils laissent un trou rayé derrière eux) et patrouillent sur les plateformes. Le **drapeau KPS** est découpé en 5 fragments cachés dans le DOM. |
| **2 · La chasse** | Pingu sort de son blason avec le **bouclier KPS**. Il récupère les fragments, dont un au fond d'un coffre `<details>`, et chaque mot vaincu **retourne en volant dans sa phrase**. |
| **3 · kernel_panic.exe** | Le drapeau complet réveille le boss : il **vole le `<h1>` de la page lettre par lettre**, garde le terminal et lance ses lettres sur Pingu. Une fois vaincu, les lettres rentrent dans le titre. |
| **Fin · reboot** | Pingu rejoint le terminal, tape `sudo reboot --flag KPS{p1ngu_pr3nd_l4_p4g3_!}` et soumet le `<form>`. La page est rebootée, Pingu retourne dans son blason, comme sur le logo. |

## Jouer

Ouvrez `index.html` (ou la version en ligne, voir [GitHub Pages](#mettre-le-projet-en-ligne-sur-github)), puis au choix :

| Déclencheur | Exemple |
|---|---|
| Le petit Pingu en bas à droite | un clic |
| N'importe quel élément avec `data-pingu-start` | `<button data-pingu-start>Jouer</button>` |
| Visite guidée pour le jury | `<button data-pingu-start="tour">Visite guidée</button>` ou `index.html?pingu=tour` |
| Paramètre d'URL | `index.html?pingu` |
| Code Konami | ↑ ↑ ↓ ↓ ← → ← → B A |
| Console du navigateur | `PinguKPS.start()` |
| Bookmarklet « Pingu partout » | à glisser dans les favoris depuis la section « Intégrer » de la page |

La **visite guidée** téléporte Pingu sur chaque type de balise, la met en évidence avec la vision DOM et explique son détournement (Espace / → : suivant, ← : précédent, Échap : jouer). C'est la façon la plus rapide de découvrir tout le projet.

<p align="center">
  <img src="docs/vision.png" alt="Vision DOM : chaque élément de la page est étiqueté avec sa balise et son rôle dans le jeu" width="860">
</p>

## Intégrer Pingu dans la page du défi principal

> **À faire avant le rendu** : le défi demande un jeu jouable **sur la page HTML du défi principal**. Copiez le dossier `pingu/` à côté de cette page et ajoutez la ligne ci-dessous. Rien d'autre à modifier.

```html
<script src="pingu/pingu-loader.js" defer></script>
```

Seuls quatre fichiers sont utilisés en production : `pingu-loader.js`, `pingu-base.css`, `pingu.css` et `pingu.js` (le dossier `pingu/src/` contient les sources et peut être omis). Le chargeur retrouve ses fichiers à partir de sa propre adresse : la page peut se trouver n'importe où.

Options facultatives, à déclarer **avant** le chargeur :

```html
<script>
  window.PinguKPSConfig = {
    credits: ['Équipe Les Pingouins'],  // affiché sur l'écran de victoire
    enemies: 8,                         // nombre de mots corrompus
  };
</script>
<script src="pingu/pingu-loader.js" defer></script>
```

Quelques attributs permettent d'ajuster le niveau sans écrire de JavaScript :

| Attribut | Effet |
|---|---|
| `data-pingu="none"` | Pingu ignore cet élément et tout son contenu (barre de navigation fixe, bannière…). |
| `data-pingu="ladder"` (ou `platform`, `spring`, `ice`, `wall`, `brick`, `hazard`, `portal`, `firewall`, `chest`, `switch`, `lift`, `checkpoint`) | Impose un rôle à un élément. |
| `data-pingu-words="off"` | Aucun mot n'est arraché à ce bloc de texte. |
| `data-pingu-start` / `data-pingu-start="tour"` | Fait de l'élément un bouton « Jouer » / « Visite guidée ». |

Compatibilité : la page peut défiler dans la fenêtre **ou dans un conteneur** (`<div>` en `overflow: auto`, fréquent dans les applications) ; sur une page gérée par un framework (React, Next, Vue, Angular, Svelte, Astro), Pingu ne touche pas aux nœuds texte et utilise des « mots fantômes ».

## Les balises détournées

| Élément HTML | Devient | Mécanique |
|---|---|---|
| `<p>`, `<section>`, `<article>`, `<header>`, `<blockquote>`, `<figure>`, `<label>`, `<h4>`–`<h6>`, `<div>` avec du texte… | plateforme | traversable par-dessous, solide par-dessus ; ↓ + Espace pour descendre |
| `<h1>`, `<h2>`, `<h3>` | checkpoint | sauvegarde la progression (drapeau vert), **R** pour y revenir ; le `<h1>` est volé par le boss |
| `<ul>`, `<ol>`, `<menu>` | échelle | ↑ / ↓ pour grimper, chaque `<li>` est un barreau |
| `<button>`, `<input type="submit">`, `[role="button"]` | trampoline | rebond géant, le bouton s'écrase sous Pingu |
| `<input>`, `<textarea>`, `<select>` | glace | Pingu glisse ; ↓ en courant = glissade sur le ventre |
| `<a href="#ancre">` | portail | ↑ ou **E** téléporte Pingu vers la cible du lien |
| `<img>`, `<svg>`, `<video>`, `<canvas>`, `<iframe>`, `<picture>` | mur | solide de tous les côtés |
| `<td>`, `<th>` | brique | cassable par un coup de tête, un plongeon ou une boule de neige |
| `<hr>`, `<del>` | laser | clignote ; fait mal quand il est allumé |
| `<form>`, `<fieldset>` | pare-feu | recharge le **bouclier KPS** de Pingu |
| `<details>` + `<summary>` | coffre | **E** l'ouvre pour de vrai (attribut `open`) ; un fragment est caché dedans |
| `<input type="checkbox">`, `<input type="radio">` | interrupteur | se coche pour de vrai et coupe les lasers pendant 8 s |
| `<input type="range">` | ascenseur | monte et descend ; sa **valeur suit l'altitude** |
| texte surligné à la souris | pont de glace | plateforme éphémère qui fond au bout de 7 s |
| mots du texte | ennemis | arrachés à leur phrase, ils y retournent une fois vaincus |
| `<h1>` | boss | `kernel_panic.exe` vole ses lettres et les lance sur Pingu |
| `<form>` (créé par le jeu) | terminal | on y tape des commandes ; Pingu y soumet le drapeau |
| `<dialog>`, `<meter>`, `<progress>`, `<output>` | interface | cinématiques, énergie du bouclier, vie du boss, statut |
| `<title>`, favicon | onglet | « 💥 Kernel panic · ⚑ 2/5 », favicon Pingu, puis restaurés |

<p align="center">
  <img src="docs/boss.png" alt="Le boss kernel_panic.exe a volé les lettres du titre et garde le terminal" width="860">
</p>

## Commandes

| Clavier | Manette | Action |
|---|---|---|
| ← → (ou Q D, A D) | stick / croix | se dandiner |
| Espace (×2) | A | sauter, puis battre des ailes |
| ↑ / ↓ | stick / croix | grimper, emprunter un lien · glisser sur le ventre, plonger en l'air |
| X · ↑ + X | X / B | boule de neige, droit devant ou vers le haut |
| C (maintenir) | LB / RB / gâchettes | bouclier KPS : bloque tout, se recharge sur les `<form>` |
| E / Entrée | Y | ouvrir un coffre, emprunter un lien, taper au terminal |
| souris | | surligner du texte crée un pont de glace |
| V | Select | vision DOM : affiche le rôle de chaque balise |
| P | Start | pause |
| R · M · Échap | | revenir au checkpoint · couper le son · quitter |

Sur écran tactile, des boutons apparaissent automatiquement. Au terminal, essayez `help`, `ls`, `cat flag.txt`, `neofetch`, `whoami`, `pingusay bonjour`, `history` ou `sudo rm -rf /`.

## Ce qui rend le projet original

- **Aucun niveau dessiné** : le jeu fonctionne sur *n'importe quelle* page, y compris celle du défi principal, et chaque page donne un niveau différent.
- **Des détournements qui utilisent la vraie sémantique HTML** : `<details>` s'ouvre, `checkbox` se coche, `range` change de valeur, `<form>` reçoit un vrai `submit`, `<dialog>` affiche les cinématiques, `<progress>` et `<meter>` servent de jauges.
- **Le texte devient vivant** : de vrais mots quittent leur phrase et y retournent ; le boss vole les lettres du titre de la page.
- **Respect total de la page hôte** : restauration exacte à la sortie, aucune dépendance, aucune requête réseau externe, chargement paresseux, page gérée par un framework laissée intacte.
- **Pingu fidèle au logo** : redessiné en SVG à partir du logo officiel (trait dégradé bleu → violet → rouge, yeux fermés, bec, blason qui devient le bouclier) et animé en CSS.
- **Pensé pour le jury** : visite guidée de 16 étapes, vision DOM, chronomètre et temps intermédiaires, record local, bouton « Copier mon score ».
- **Accessibilité** : vraies boîtes `<dialog>` modales, bulles annoncées (`aria-live`), commandes clavier, manette et tactiles, `prefers-reduced-motion` respecté, pause automatique quand l'onglet est masqué.
- **Ambiance** : musique chiptune originale et effets sonores générés en WebAudio, écran de kernel panic, titre d'onglet et favicon détournés pendant la partie, easter egg dans la console.

## Configuration et API

Toutes les options passent par `window.PinguKPSConfig` (avant le chargeur) ou par `PinguKPS.start({ config: { … } })`.

| Option | Défaut | Rôle |
|---|---|---|
| `launcher` | `true` | affiche le petit Pingu en bas à droite |
| `launcherTip` | `true` | bulle d'accueil (une seule fois par visiteur) |
| `music` | `true` | musique chiptune |
| `credits` | `''` | nom(s) affiché(s) sur l'écran de victoire |
| `player` | `''` | pseudo du joueur |
| `enemies` | `6` | nombre de mots corrompus |
| `maxHp` | `3` | cœurs de Pingu |
| `stealWords` | auto | arracher les mots au texte (désactivé d'office sur une page de framework) |
| `boss`, `bossHp` | `true`, `12` | boss final et sa vie |
| `bridges` | `true` | ponts de glace en surlignant du texte |
| `lasersOffTime` | `8` | durée (s) de coupure des lasers par un interrupteur |
| `tabTitle` | `true` | détourner le titre d'onglet et le favicon pendant la partie |
| `scroller` | `''` | sélecteur CSS du conteneur qui défile, si la détection automatique ne suffit pas |
| `fragments` | `['p1ngu', …]` | morceaux du drapeau |
| `console` | `true` | message de Pingu dans la console du navigateur |
| `base` | auto | dossier des fichiers du jeu, si le chargeur ne peut pas le deviner |

```js
PinguKPS.start();                                  // lancer (charge le jeu si besoin)
PinguKPS.start({ tour: true });                    // visite guidée
PinguKPS.start({ config: { maxHp: 5, player: 'Ada' } });
PinguKPS.stop();                                   // quitter et restaurer la page
```

## Développement

Prérequis : [Node.js](https://nodejs.org) 20 ou plus récent (uniquement pour les outils : le jeu lui-même n'a besoin de rien).

```bash
npm install          # outils de test (Playwright)
npm run serve        # http://localhost:8765/
npm run build        # pingu/src/** → pingu/pingu-loader.js et pingu/pingu.js
npm run check        # vérifie que les fichiers construits sont à jour (CI)
npm test             # tests de bout en bout
npm run screenshots  # régénère les captures de docs/
```

Sans navigateur Playwright installé, les tests peuvent utiliser Edge ou Chrome déjà présents : `PW_CHANNEL=msedge npm test` (sous PowerShell : `$env:PW_CHANNEL='msedge'; npm test`). Sinon : `npx playwright install chromium`.

Les tests jouent une partie complète en accéléré (fragments, coffre, boss, terminal, victoire) et vérifient que la page est rendue **identique** ; ils couvrent aussi le chargement paresseux, le bouclier, le terminal, la visite guidée, le clavier, une page qui défile dans un conteneur et une page de framework.

```
├── index.html               page du projet (elle-même un niveau de démonstration)
├── assets/                  logo KPS, style et script de la page du projet
├── pingu/
│   ├── pingu-loader.js      ← le seul fichier à inclure (généré)
│   ├── pingu-base.css       sprite de Pingu et lanceur
│   ├── pingu.css            interface du jeu
│   ├── pingu.js             le jeu, chargé à la demande (généré)
│   └── src/
│       ├── loader.js        chargeur, déclencheurs, dessin SVG de Pingu
│       └── game/            01-core … 10-game : physique, monde, joueur, ennemis, boss, interface…
├── scripts/                 build, serveur local, captures d'écran
├── tests/                   tests Playwright et pages de test
└── .github/workflows/       CI (build + tests) et déploiement GitHub Pages
```

Les fichiers `pingu/pingu-loader.js` et `pingu/pingu.js` sont générés : modifiez `pingu/src/`, puis `npm run build`.

## Mettre le projet en ligne sur GitHub

```bash
git remote add origin https://github.com/<votre-compte>/pingouin-prend-la-page.git
git push -u origin main
```

Puis, sur GitHub : **Settings → Pages → Source : GitHub Actions**. Le site est publié à chaque push sur `main` à l'adresse `https://<votre-compte>.github.io/pingouin-prend-la-page/`. La CI (onglet **Actions**) reconstruit le jeu et lance les tests à chaque push.

## Crédits et licence

Projet réalisé pour le défi « Le pingouin prend la page ! » proposé par **KPS — Kernel Panic Systems** (ESIEA Paris) lors de la **Nuit de l'Info 2026**.

Code sous licence [MIT](LICENSE). **Pingu** et le logo de KPS sont la propriété de KPS et ne sont pas couverts par cette licence.
