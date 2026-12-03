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
   - voix : la voix du téléphone qui sait la lire (null = aucune)
   - route : le voyage suivi pour apprendre cette langue (voir ROUTES plus bas) */
const LANGUES = {
  ar:  { groupe: "nationale", natif: "العربية الفصحى", dir: "rtl", voix: "ar", route: "mauritanie",
         nom: { fr: "Arabe standard", ar: "العربية الفصحى", en: "Standard Arabic", es: "Árabe estándar" } },
  has: { groupe: "nationale", natif: "الحسانية", dir: "rtl", voix: "ar", route: "mauritanie",
         nom: { fr: "Hassaniya", ar: "الحسانية", en: "Hassaniya", es: "Hasanía" } },
  ff:  { groupe: "nationale", natif: "Pulaar", dir: "ltr", voix: null, route: "fleuve",
         nom: { fr: "Pulaar", ar: "البولارية", en: "Pulaar", es: "Pulaar" } },
  wo:  { groupe: "nationale", natif: "Wolof", dir: "ltr", voix: null, route: "fleuve",
         nom: { fr: "Wolof", ar: "الولفية", en: "Wolof", es: "Wólof" } },
  snk: { groupe: "nationale", natif: "Soninké", dir: "ltr", voix: null, route: "fleuve",
         nom: { fr: "Soninké", ar: "السوننكية", en: "Soninke", es: "Soninké" } },
  fr:  { groupe: "internationale", natif: "Français", dir: "ltr", voix: "fr", route: "francophonie",
         nom: { fr: "Français", ar: "الفرنسية", en: "French", es: "Francés" } },
  en:  { groupe: "internationale", natif: "English", dir: "ltr", voix: "en", route: "anglophonie",
         nom: { fr: "Anglais", ar: "الإنجليزية", en: "English", es: "Inglés" } },
  es:  { groupe: "internationale", natif: "Español", dir: "ltr", voix: "es", route: "hispanophonie",
         nom: { fr: "Espagnol", ar: "الإسبانية", en: "Spanish", es: "Español" } },
  zh:  { groupe: "internationale", natif: "中文", dir: "ltr", voix: "zh", route: "soie",
         nom: { fr: "Chinois", ar: "الصينية", en: "Chinese", es: "Chino" } }
};

/* Les 4 étapes : une couleur, un symbole et un thème chacune, les mêmes pour toutes les langues.
   Les villes de chaque étape dépendent de la route de la langue (voir ROUTES).
   La colonne "etape" de niveaux.csv dit à quelle étape appartient chaque niveau. */
const ETAPES = [
  { num: 1, couleur: "#d9a441", encre: "#2a1708", symbole: "puits",
    theme: { fr: "Les premiers mots", ar: "الكلمات الأولى", en: "First words", es: "Primeras palabras" } },
  { num: 2, couleur: "#c8553d", encre: "#ffffff", symbole: "porte",
    theme: { fr: "La vie de tous les jours", ar: "الحياة اليومية", en: "Everyday life", es: "La vida diaria" } },
  { num: 3, couleur: "#2e7d4f", encre: "#ffffff", symbole: "palmier",
    theme: { fr: "Les gens et le temps", ar: "الناس والزمن", en: "People and time", es: "Las personas y el tiempo" } },
  { num: 4, couleur: "#1f2d6b", encre: "#ffffff", symbole: "livre",
    theme: { fr: "Agir et parler", ar: "العمل والكلام", en: "Act and speak", es: "Actuar y hablar" } }
];

/* Les routes : le voyage que l'on fait pour apprendre une langue.
   - titre : le nom du voyage, affiché en haut de la carte
   - transport : le dessin qui avance sur la carte (chameau, pirogue, avion, bateau)
   - villes : la ville de chaque étape (étape 1, 2, 3, 4), dans chaque langue d'interface
   Toutes les routes arrivent à la bibliothèque de Chinguetti. */
const ROUTES = {
  mauritanie: {
    titre: { fr: "La route de la caravane", ar: "طريق القافلة", en: "The caravan route", es: "La ruta de la caravana" },
    transport: "chameau",
    villes: [
      { fr: "Ouadane", ar: "وادان", en: "Ouadane", es: "Uadane" },
      { fr: "Tichitt", ar: "تيشيت", en: "Tichitt", es: "Tichit" },
      { fr: "Oualata", ar: "ولاتة", en: "Oualata", es: "Ualata" },
      { fr: "Chinguetti", ar: "شنقيط", en: "Chinguetti", es: "Chinguetti" }
    ]
  },
  fleuve: {
    titre: { fr: "La route du fleuve", ar: "طريق النهر", en: "The river route", es: "La ruta del río" },
    transport: "pirogue",
    villes: [
      { fr: "Rosso", ar: "روصو", en: "Rosso", es: "Rosso" },
      { fr: "Boghé", ar: "بوكي", en: "Boghé", es: "Boghé" },
      { fr: "Kaédi", ar: "كيهيدي", en: "Kaédi", es: "Kaédi" },
      { fr: "Sélibaby", ar: "سيلبابي", en: "Sélibaby", es: "Sélibaby" }
    ]
  },
  francophonie: {
    titre: { fr: "Le voyage en français", ar: "الرحلة بالفرنسية", en: "The journey in French", es: "El viaje en francés" },
    transport: "avion",
    villes: [
      { fr: "Dakar", ar: "داكار", en: "Dakar", es: "Dakar" },
      { fr: "Abidjan", ar: "أبيدجان", en: "Abidjan", es: "Abiyán" },
      { fr: "Montréal", ar: "مونتريال", en: "Montreal", es: "Montreal" },
      { fr: "Paris", ar: "باريس", en: "Paris", es: "París" }
    ]
  },
  anglophonie: {
    titre: { fr: "Le voyage en anglais", ar: "الرحلة بالإنجليزية", en: "The journey in English", es: "El viaje en inglés" },
    transport: "avion",
    villes: [
      { fr: "Accra", ar: "أكرا", en: "Accra", es: "Acra" },
      { fr: "Lagos", ar: "لاغوس", en: "Lagos", es: "Lagos" },
      { fr: "New York", ar: "نيويورك", en: "New York", es: "Nueva York" },
      { fr: "Londres", ar: "لندن", en: "London", es: "Londres" }
    ]
  },
  hispanophonie: {
    titre: { fr: "Le voyage en espagnol", ar: "الرحلة بالإسبانية", en: "The journey in Spanish", es: "El viaje en español" },
    transport: "bateau",
    villes: [
      { fr: "Las Palmas", ar: "لاس بالماس", en: "Las Palmas", es: "Las Palmas" },
      { fr: "Séville", ar: "إشبيلية", en: "Seville", es: "Sevilla" },
      { fr: "Madrid", ar: "مدريد", en: "Madrid", es: "Madrid" },
      { fr: "Mexico", ar: "مكسيكو", en: "Mexico City", es: "Ciudad de México" }
    ]
  },
  soie: {
    titre: { fr: "La route de la soie", ar: "طريق الحرير", en: "The Silk Road", es: "La Ruta de la Seda" },
    transport: "chameau",
    villes: [
      { fr: "Kachgar", ar: "كاشغر", en: "Kashgar", es: "Kasgar" },
      { fr: "Dunhuang", ar: "دونهوانغ", en: "Dunhuang", es: "Dunhuang" },
      { fr: "Xi'an", ar: "شيان", en: "Xi'an", es: "Xi'an" },
      { fr: "Pékin", ar: "بكين", en: "Beijing", es: "Pekín" }
    ]
  }
};

/* Les règles du jeu, les mêmes partout */
const REGLES = {
  questions: 10,        // questions par niveau
  pointsParBonne: 2, pointsRevision: 1, pointsLivre: 5,    // 10 questions x 2 points = une note sur 20
  moyenne: 12,          // note à obtenir pour ouvrir le niveau suivant
  etoiles: [12, 16, 18],// 1 étoile dès 12/20, 2 dès 16/20, 3 dès 18/20
  bonusJour: 5,         // points en plus pour le premier niveau joué chaque jour
  // Traduction de documents
  docPagesMax: 5,       // pages au plus par document
  docTailleMaxMo: 4,    // poids maximum d'un PDF, en mégaoctets
  docsParJour: 5,       // documents traduits au plus par jour et par téléphone
  docTexteMax: 20000    // caractères au plus pour un fichier texte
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
  // astuces.csv est facultatif : s'il manque, l'application marche quand même, sans astuces
  const [texteMots, texteNiveaux, texteAstuces, texteHistoires, texteDialogues] = await Promise.all([
    lire("mots.csv"), lire("niveaux.csv"), lire("astuces.csv").catch(() => ""),
    lire("histoires.csv").catch(() => ""), lire("dialogues.csv").catch(() => "")]);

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
    // Ordre du parcours : par étape, puis dans l'ordre des lignes du fichier (un niveau ajouté plus tard peut ainsi prendre place dans son étape)
    .sort((a, b) => a.etape - b.etape);

  // Les astuces : une par langue apprise et par niveau, écrite dans chaque langue d'interface
  const astuces = texteAstuces ? enObjets(lireCSV(texteAstuces)).map((x) => ({ ...x, niveau: Number(x.niveau) })) : [];

  // La bibliothèque : une ligne par phrase, regroupées par histoire (ou par dialogue), dans l'ordre
  const grouper = (texte, cle) => {
    const groupes = new Map();
    (texte ? enObjets(lireCSV(texte)) : []).forEach((l) => {
      if (!l[cle]) return;
      if (!groupes.has(l[cle])) groupes.set(l[cle], { id: l[cle], etape: Number(l.etape) || 1, lignes: [] });
      groupes.get(l[cle]).lignes.push({ ...l, ordre: Number(l.ordre) });
    });
    return [...groupes.values()].map((g) => { g.lignes.sort((x, y) => x.ordre - y.ordre); return g; });
  };
  const histoires = grouper(texteHistoires, "histoire");
  const dialogues = grouper(texteDialogues, "dialogue");

  return { mots, niveaux, astuces, histoires, dialogues };
}
