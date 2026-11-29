# Contribuer à Lawh

Merci de vouloir aider ! Lawh existe pour que chacun en Mauritanie puisse apprendre une langue, gratuitement et même sans internet. Pour y arriver, l'application a besoin de personnes qui parlent les langues du pays.

**Pas besoin de savoir programmer** pour contribuer. Choisissez la façon qui vous convient.

---

## Ce dont nous avons le plus besoin

1. **Des mots en pulaar, wolof et soninké** : ces langues n'ont encore aucun mot dans l'application.
2. **Des mots en hassaniya**, et la vérification des 12 mots déjà présents.
3. **La relecture** des traductions en anglais, espagnol et mandarin.
4. **Des voix** : enregistrer la prononciation des mots, surtout en hassaniya et dans les langues nationales.
5. **La traduction de l'interface** (les boutons, les consignes) en pulaar, wolof, soninké ou hassaniya.

---

## Façon 1 : par e-mail (la plus simple)

Écrivez à **abdul13un@gmail.com** avec :

- la langue dans laquelle vous voulez aider ;
- vos mots ou vos corrections, sous forme de liste ou de tableau.

Vous pouvez partir de la liste des mots en français : elle se trouve dans le fichier [`lawh-app/contenu/mots.csv`](lawh-app/contenu/mots.csv), que GitHub affiche sous forme de tableau. Pour chaque mot, donnez simplement sa traduction.

Exemple :

| Mot en français | En pulaar |
|---|---|
| Bonjour | … |
| Merci | … |
| Chameau | … |

## Façon 2 : signaler une erreur sur GitHub

Vous avez trouvé un mot mal traduit ou un problème dans l'application ?

1. Créez un compte gratuit sur github.com.
2. Allez dans l'onglet **Issues** du projet, puis cliquez sur **New issue**.
3. Décrivez le problème : quel mot, quelle langue, et la bonne traduction.

## Façon 3 : modifier directement le fichier (pour ceux qui connaissent GitHub)

1. Faites un **fork** du projet (votre copie personnelle).
2. Modifiez `lawh-app/contenu/mots.csv`.
3. Proposez vos changements avec une **pull request**, en expliquant ce que vous avez ajouté.

---

## Les règles pour écrire les mots

Le fichier `mots.csv` contient **une ligne par mot** et **une colonne par langue** :

| Colonne | Langue | Comment l'écrire |
|---|---|---|
| `fr` | Français | Avec une majuscule au début : `Chameau` |
| `ar` | Arabe standard | En lettres arabes, **avec toutes les voyelles** (harakat) : `جَمَل` |
| `has` | Hassaniya | En lettres arabes, comme on le parle en Mauritanie |
| `has_prononciation` | Hassaniya | La prononciation en lettres latines : `ech-hâlek` |
| `ff` | Pulaar | En alphabet latin |
| `wo` | Wolof | En alphabet latin |
| `snk` | Soninké | En alphabet latin |
| `en` | Anglais | |
| `es` | Espagnol | |
| `zh` | Mandarin | En caractères simplifiés : `骆驼` |
| `zh_prononciation` | Mandarin | En pinyin avec les tons : `luòtuo` |
| `remarque` | — | Une note, par exemple « Hassaniya à faire valider » |

**Quelques règles importantes :**

- **Ne changez jamais la colonne `id`** : c'est elle qui relie toutes les traductions d'un même mot.
- **Une case vide, c'est normal** : le mot n'est pas encore traduit dans cette langue, et l'application l'ignore simplement.
- **Deux mots d'une même langue ne doivent pas avoir exactement la même traduction**, sinon le quiz aurait deux bonnes réponses.
- **Une case qui contient une virgule** doit être entourée de guillemets : `"Bien, grâce à Dieu"`.
- **Un niveau apparaît** dans une langue dès qu'il a au moins 3 mots traduits. Avec 10 mots ou plus, chaque question est différente.

---

## Licence de vos contributions

En contribuant, vous acceptez que :

- vos mots et traductions soient publiés sous licence **Creative Commons BY-SA 4.0**, comme tout le contenu de Lawh ;
- vos modifications du code soient publiées sous licence **MIT**.

Votre nom pourra être ajouté à la liste des contributeurs. Dites-nous simplement comment vous souhaitez être cité.

**Merci pour votre aide.** Chaque mot ajouté peut aider quelqu'un à reprendre le chemin de l'apprentissage.
