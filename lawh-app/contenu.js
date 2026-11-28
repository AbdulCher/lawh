/*
  LAWH — LANGUES, ÉTAPES ET CHARGEMENT DU CONTENU
  -----------------------------------------------
  Les mots et les niveaux sont dans le dossier "contenu" (mots.csv, niveaux.csv),
  exportés depuis la feuille de calcul. Ce fichier les lit et les prépare.
  Plus tard, avec la base de données en ligne, seule chargerContenu() changera.
*/

/* Les langues que l'on peut apprendre.
   - groupe : "nationale" ou "internationale" (les deux cartes de l'accueil)
   - nom : le nom de la langue dans chaque langue d'interface
   - natif : son nom dans la langue elle-même
   - dir : sens d'écriture ("rtl" = de droite à gauche)
   - voix : la voix du téléphone qui sait la lire (null = aucune) */
const LANGUES = {
  ar:  { groupe: "nationale", natif: "العربية الفصحى", dir: "rtl", voix: "ar",
         nom: { fr: "Arabe standard", ar: "العربية الفصحى", en: "Standard Arabic", es: "Árabe estándar" } },
  has: { groupe: "nationale", natif: "الحسانية", dir: "rtl", voix: "ar",
         nom: { fr: "Hassaniya", ar: "الحسانية", en: "Hassaniya", es: "Hasanía" } },
  ff:  { groupe: "nationale", natif: "Pulaar", dir: "ltr", voix: null,
         nom: { fr: "Pulaar", ar: "البولارية", en: "Pulaar", es: "Pulaar" } },
  wo:  { groupe: "nationale", natif: "Wolof", dir: "ltr", voix: null,
         nom: { fr: "Wolof", ar: "الولفية", en: "Wolof", es: "Wólof" } },
  snk: { groupe: "nationale", natif: "Soninké", dir: "ltr", voix: null,
         nom: { fr: "Soninké", ar: "السوننكية", en: "Soninke", es: "Soninké" } },
  fr:  { groupe: "internationale", natif: "Français", dir: "ltr", voix: "fr",
         nom: { fr: "Français", ar: "الفرنسية", en: "French", es: "Francés" } },
  en:  { groupe: "internationale", natif: "English", dir: "ltr", voix: "en",
         nom: { fr: "Anglais", ar: "الإنجليزية", en: "English", es: "Inglés" } },
  es:  { groupe: "internationale", natif: "Español", dir: "ltr", voix: "es",
         nom: { fr: "Espagnol", ar: "الإسبانية", en: "Spanish", es: "Español" } },
  zh:  { groupe: "internationale", natif: "中文", dir: "ltr", voix: "zh",
         nom: { fr: "Mandarin", ar: "الصينية", en: "Mandarin", es: "Mandarín" } }
};

/* Les 4 étapes de la route de la caravane : une couleur, un symbole et une ville chacune.
   La colonne "etape" de niveaux.csv dit à quelle étape appartient chaque niveau. */
const ETAPES = [
  { num: 1, couleur: "#d9a441", encre: "#2a1708", symbole: "puits",
    ville: { fr: "Ouadane", ar: "وادان", en: "Ouadane", es: "Uadane" },
    theme: { fr: "Les premiers mots", ar: "الكلمات الأولى", en: "First words", es: "Primeras palabras" } },
  { num: 2, couleur: "#c8553d", encre: "#ffffff", symbole: "porte",
    ville: { fr: "Tichitt", ar: "تيشيت", en: "Tichitt", es: "Tichit" },
    theme: { fr: "La vie de tous les jours", ar: "الحياة اليومية", en: "Everyday life", es: "La vida diaria" } },
  { num: 3, couleur: "#2e7d4f", encre: "#ffffff", symbole: "palmier",
    ville: { fr: "Oualata", ar: "ولاتة", en: "Oualata", es: "Ualata" },
    theme: { fr: "Les gens et le temps", ar: "الناس والزمن", en: "People and time", es: "Las personas y el tiempo" } },
  { num: 4, couleur: "#1f2d6b", encre: "#ffffff", symbole: "livre",
    ville: { fr: "Chinguetti", ar: "شنقيط", en: "Chinguetti", es: "Chinguetti" },
    theme: { fr: "Agir et parler", ar: "العمل والكلام", en: "Act and speak", es: "Actuar y hablar" } }
];

/* Les règles du jeu, les mêmes partout */
const REGLES = {
  questions: 10,        // questions par niveau
  pointsParBonne: 2,    // 10 questions x 2 points = une note sur 20
  moyenne: 12,          // note à obtenir pour ouvrir le niveau suivant
  etoiles: [12, 16, 18],// 1 étoile dès 12/20, 2 dès 16/20, 3 dès 18/20
  bonusJour: 5          // points en plus pour le premier niveau joué chaque jour
};

/* Lit un texte au format CSV et renvoie un tableau de lignes (tableaux de cellules).
   On lit caractère par caractère, car une cellule entre guillemets
   peut contenir des virgules (comme "Bien, grâce à Dieu"). */
function lireCSV(texte) {
  texte = texte.replace(/^﻿/, "");
  const premiereLigne = texte.split("\n")[0];
  const sep = (premiereLigne.split(";").length > premiereLigne.split(",").length) ? ";" : ",";
  const lignes = [];
  let ligne = [], cellule = "", entreGuillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (entreGuillemets) {
      if (c === '"' && texte[i + 1] === '"') { cellule += '"'; i++; }
      else if (c === '"') entreGuillemets = false;
      else cellule += c;
    } else if (c === '"') entreGuillemets = true;
    else if (c === sep) { ligne.push(cellule); cellule = ""; }
    else if (c === "\n") { ligne.push(cellule); lignes.push(ligne); ligne = []; cellule = ""; }
    else if (c !== "\r") cellule += c;
  }
  if (cellule !== "" || ligne.length) { ligne.push(cellule); lignes.push(ligne); }
  return lignes.filter((l) => l.some((x) => x.trim() !== ""));
}

/* Transforme les lignes en objets grâce à la ligne d'en-tête. */
function enObjets(lignes) {
  const entetes = lignes[0].map((h) => h.trim());
  return lignes.slice(1).map((l) => {
    const objet = {};
    entetes.forEach((h, i) => { objet[h] = (l[i] || "").trim(); });
    return objet;
  });
}

/* Va chercher les deux fichiers en même temps, puis les prépare. */
async function chargerContenu() {
  const lire = (f) => fetch("contenu/" + f).then((r) => { if (!r.ok) throw new Error(f); return r.text(); });
  const [texteMots, texteNiveaux] = await Promise.all([lire("mots.csv"), lire("niveaux.csv")]);

  const mots = enObjets(lireCSV(texteMots))
    .filter((m) => m.id)
    .map((m) => ({ ...m, niveau: Number(m.niveau) }));

  const niveaux = enObjets(lireCSV(texteNiveaux))
    .map((n) => ({
      ...n,
      niveau: Number(n.niveau),
      etape: Number(n.etape) || 1,
      facile: /^(oui|vrai|true|1)$/i.test(n.facile)
    }))
    .sort((a, b) => a.niveau - b.niveau);

  return { mots, niveaux };
}
