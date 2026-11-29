# Lawh — اللَّوْح

**Apprendre les langues de la Mauritanie et du monde, mot après mot.**
Une application gratuite, qui fonctionne sans internet, pour lutter contre la déscolarisation en Mauritanie.

> *تعلّم اللغات، كلمةً بعد كلمة* · *Learn languages, word by word* · *Aprender idiomas, palabra a palabra*

Le *lawh* est la tablette en bois sur laquelle on apprend à lire et à écrire dans les mahadras mauritaniennes. L'application reprend cette idée : chaque mot s'écrit sur la tablette, et l'élève avance pas à pas, comme une caravane, d'oasis en oasis.

---

## Pour qui ?

Pour les élèves, les jeunes et les adultes qui savent lire et qui veulent apprendre, améliorer ou maîtriser une langue :

- un francophone qui veut apprendre le hassaniya ou l'arabe ;
- un arabophone qui veut apprendre le français ou l'anglais ;
- toute personne qui veut découvrir une langue internationale.

## Les langues

| Langue | Groupe | État |
|---|---|---|
| Arabe standard (fuṣḥā) | Nationale | 114 mots, 9 niveaux |
| Hassaniya | Nationale | 12 mots, à faire valider par des locuteurs |
| Pulaar | Nationale | **Contributeurs recherchés** |
| Wolof | Nationale | **Contributeurs recherchés** |
| Soninké | Nationale | **Contributeurs recherchés** |
| Français | Internationale | 114 mots, 9 niveaux |
| Anglais | Internationale | 114 mots, 9 niveaux, à faire relire |
| Espagnol | Internationale | 114 mots, 9 niveaux, à faire relire |
| Mandarin (avec pinyin) | Internationale | 114 mots, 9 niveaux, à faire relire |

L'interface de l'application existe en **français, arabe, anglais et espagnol**.

**Vous parlez le hassaniya, le pulaar, le wolof ou le soninké ?** Votre aide est précieuse : lisez [CONTRIBUER.md](CONTRIBUER.md).

## Fonctionnalités

- **La route de la caravane** : 4 étapes (Ouadane, Tichitt, Oualata, Chinguetti), chacune avec sa couleur et son symbole, et 9 niveaux de difficulté croissante.
- **Des quiz à 3 choix** : 10 questions par niveau, une note sur 20, et il faut **12/20** pour ouvrir le niveau suivant.
- **Des étoiles, des points, une série de jours** et un objectif quotidien, pour garder la motivation.
- **« Revoir mes erreurs »** : les mots ratés reviennent jusqu'à ce qu'ils soient bien sus.
- **Une attestation à chaque étape**, à télécharger et à partager.
- **La bibliothèque de Chinguetti** : un espace avancé qui s'ouvre à la fin du parcours (en préparation).
- **Un traducteur** : avec un dictionnaire intégré sans internet, et une traduction par intelligence artificielle quand internet est disponible.
- **La prononciation** : par la voix du téléphone, et en lettres latines pour le hassaniya et le mandarin.
- **Fonctionne hors connexion** après la première ouverture, et pèse moins de 150 Ko.

## Lancer l'application sur son ordinateur

L'application est écrite en **HTML, CSS et JavaScript**, sans aucune bibliothèque à installer. Il suffit d'un petit serveur web local :

```bash
cd lawh-app
python3 -m http.server 8000
```

Puis ouvrez **http://localhost:8000** dans votre navigateur.

Sur Windows, remplacez `python3` par `py`. Avec VS Code, vous pouvez aussi utiliser l'extension **Live Server**.

## Organisation du projet

```
lawh-app/                     L'application
├── index.html                La page
├── style.css                 L'apparence
├── i18n.js                   Les textes de l'interface (fr, ar, en, es)
├── contenu.js                Les langues, les étapes, les règles du jeu, la lecture des CSV
├── app.js                    Tous les écrans : accueil, route, quiz, résultat, traducteur…
├── config.js                 L'adresse du serveur de traduction
├── sw.js                     Le fonctionnement sans internet
├── manifest.webmanifest      Les informations pour installer l'app sur un téléphone
├── contenu/
│   ├── mots.csv              Tous les mots : une ligne par mot, une colonne par langue
│   └── niveaux.csv           Les niveaux et leur étape
└── icons/                    Les icônes de l'application

serveur-traduction/
└── worker.js                 Le petit serveur (Cloudflare Worker) pour la traduction par IA
```

### Le contenu

Les mots sont rangés **par idée** : une ligne par mot, une colonne par langue.

| id | niveau | catégorie | fr | ar | has | en | es | zh | ff | wo | snk |
|---|---|---|---|---|---|---|---|---|---|---|---|
| chameau | 3 | nature | Chameau | جَمَل | | Camel | Camello | 骆驼 | | | |

Avec ce seul tableau, toutes les combinaisons de langues fonctionnent. Un niveau apparaît dans une langue dès qu'il contient au moins 3 mots traduits.

## Contribuer

Toutes les aides sont les bienvenues : ajouter des mots, corriger une traduction, enregistrer des voix, améliorer le code, ou simplement faire connaître l'application.

Lisez le guide : **[CONTRIBUER.md](CONTRIBUER.md)**.

## Licence

- **Le code** est sous licence [MIT](LICENSE) : vous pouvez le réutiliser et le modifier librement, en gardant la mention de l'auteur.
- **Le contenu** (les mots et les traductions du dossier `lawh-app/contenu/`) est sous licence [Creative Commons BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr) : vous pouvez le réutiliser en citant Lawh, et vous devez partager vos améliorations sous la même licence.

## Contact

AbdulCher · abdul13un@gmail.com
