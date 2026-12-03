/* Lawh — la logique de l'application.
   Fichiers utilisés : i18n.js (textes de l'interface, fonction t),
   contenu.js (LANGUES, ETAPES, REGLES, chargerContenu), config.js (serveur de traduction).

   Principe : tout l'écran est dessiné par une fonction "ecran…()" qui renvoie du HTML.
   Quand quelque chose change, on appelle afficher() pour redessiner.
   Les boutons portent un attribut data-act="…" : un seul écouteur de clics décide quoi faire. */
(function () {
  "use strict";
  const CFG = (typeof LAWH_CONFIG !== "undefined") ? LAWH_CONFIG : {};
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const melanger = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const CODES = Object.keys(LANGUES);

  /* ================= 1. LA MÉMOIRE DU TÉLÉPHONE ================= */
  const lire = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) || defaut; } catch (e) { return defaut; } };
  const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch (e) {} };

  // Le profil de l'élève : sa langue, son prénom, ses points, sa série, ses attestations, ses boîtes de révision
  const PROFIL_VIDE = { langue: null, prenom: "", points: 0, serie: { n: 0, dernier: null }, jour: { date: null, fait: 0 }, attestations: [], boites: null, apprend: null };
  let profil = Object.assign({}, PROFIL_VIDE, lire("lawh-profil", {}));
  // Les meilleures notes, par paire de langues : notes["fr>en"] = { 1: 18, 2: 14 }
  let notes = lire("lawh-notes", {});
  const sauver = () => { ecrire("lawh-profil", profil); ecrire("lawh-notes", notes); };

  /* ================= 2. LE CONTENU ================= */
  let MOTS = [], NIVEAUX = [], ASTUCES = [], HISTOIRES = [], DIALOGUES = [];
  const parle = () => profil.langue;                       // la langue de l'élève (= langue de l'interface)
  const cle = (a) => parle() + ">" + a;                     // clé d'une paire de langues
  const nomL = (code) => LANGUES[code].nom[LANGUE_UI] || LANGUES[code].nom.fr;
  // Le nom d'une langue au milieu d'une phrase : en français et en espagnol, il prend une minuscule (« en chinois »)
  const nomDans = (code) => (["fr", "es"].includes(LANGUE_UI) ? nomL(code).toLowerCase() : nomL(code));
  const estRtl = (code) => LANGUES[code].dir === "rtl";
  const dirL = (code) => LANGUES[code].dir; // "ltr" ou "rtl", pour l'attribut dir des textes
  const classeL = (code) => (estRtl(code) ? "ar" : code === "zh" ? "zh" : "");
  const pron = (m, code) => m[code + "_prononciation"] || "";
  // La route d'une langue, et ce qui en dépend : la ville de chaque étape, le titre du voyage, le véhicule
  const route = (a) => ROUTES[LANGUES[a].route];
  const ville = (e, a = profil.apprend) => { const v = route(a).villes[e.num - 1]; return v[LANGUE_UI] || v.fr; };
  const titreRoute = (a) => route(a).titre[LANGUE_UI] || route(a).titre.fr;
  const vehicule = (a) => ICONES[route(a).transport];
  const theme = (e) => e.theme[LANGUE_UI] || e.theme.fr;
  const titreNiveau = (n) => n["titre_" + LANGUE_UI] || n.titre_fr;

  // Un mot est utilisable s'il existe dans la langue de l'élève ET dans la langue apprise
  const utilisable = (m, a) => m[parle()] && m[a];
  const motsDuNiveau = (n, a) => MOTS.filter((m) => m.niveau === n.niveau && utilisable(m, a));
  // Un niveau est jouable s'il a au moins 3 mots (il faut 3 choix de réponse)
  const jouables = (a) => NIVEAUX.filter((n) => motsDuNiveau(n, a).length >= 3);
  const disponible = (a) => a !== parle() && jouables(a).length > 0;
  const noteDe = (a, n) => (notes[cle(a)] || {})[n.niveau];
  const reussi = (a, n) => (noteDe(a, n) ?? -1) >= REGLES.moyenne;
  // Un niveau est ouvert si c'est le premier, ou si le précédent est réussi
  const ouvert = (a, n) => { const l = jouables(a), i = l.indexOf(n); return i === 0 || (i > 0 && reussi(a, l[i - 1])); };
  const nbEtoiles = (note) => REGLES.etoiles.filter((s) => note >= s).length;
  const pourcentage = (a) => { const l = jouables(a); return l.length ? Math.round(100 * l.filter((n) => reussi(a, n)).length / l.length) : 0; };
  const niveauxEtape = (a, e) => jouables(a).filter((n) => n.etape === e.num);
  const etapeFinie = (a, e) => { const l = niveauxEtape(a, e); return l.length > 0 && l.every((n) => reussi(a, n)); };
  const routeFinie = (a) => ETAPES.every((e) => etapeFinie(a, e));
  const niveauActuel = (a) => jouables(a).find((n) => ouvert(a, n) && !reussi(a, n));

  /* ================= 3. POINTS, SÉRIE ET OBJECTIF DU JOUR ================= */
  const jourTexte = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const aujourdhui = () => jourTexte(new Date());
  const hier = () => { const d = new Date(); d.setDate(d.getDate() - 1); return jourTexte(d); };
  const serie = () => ([aujourdhui(), hier()].includes(profil.serie.dernier) ? profil.serie.n : 0);
  const objectifFait = () => profil.jour.date === aujourdhui() && profil.jour.fait >= 1;

  // Un niveau ou une révision terminés aujourd'hui : objectif du jour et série de jours. Renvoie le bonus du jour.
  function compterJournee() {
    let bonus = 0;
    if (profil.jour.date !== aujourdhui()) { bonus = REGLES.bonusJour; profil.jour = { date: aujourdhui(), fait: 0 }; }
    profil.jour.fait++;
    if (profil.serie.dernier !== aujourdhui()) {
      profil.serie = { n: profil.serie.dernier === hier() ? profil.serie.n + 1 : 1, dernier: aujourdhui() };
    }
    return bonus;
  }

  // Appelée à la fin de chaque niveau : met à jour la note, les points, la série
  function enregistrerPartie(a, n, note) {
    const ancienne = noteDe(a, n);
    notes[cle(a)] = notes[cle(a)] || {};
    notes[cle(a)][n.niveau] = Math.max(ancienne ?? 0, note);
    const gain = Math.max(0, note - (ancienne ?? 0));        // on ne gagne que ce qu'on améliore
    const bonus = compterJournee();
    profil.points += gain + bonus;
    // Attestation : si l'étape de ce niveau vient d'être terminée
    const e = ETAPES.find((x) => x.num === n.etape);
    let nouvelle = null;
    if (e && etapeFinie(a, e) && !profil.attestations.some((x) => x.apprend === a && x.parle === parle() && x.etape === e.num)) {
      nouvelle = { parle: parle(), apprend: a, etape: e.num, date: aujourdhui() };
      profil.attestations.push(nouvelle);
    }
    sauver();
    return { gain, bonus, nouvelle };
  }

  /* ================= 3 bis. LA RÉVISION ESPACÉE : LES 5 BOÎTES =================
     Chaque mot appris est rangé dans une boîte, pour chaque paire de langues :
       boîte 1 → revient le lendemain, 2 → dans 3 jours, 3 → dans 1 semaine, 4 → dans 1 mois, 5 → maîtrisé.
     - Les niveaux font ENTRER les mots (en boîte 1).
     - La révision du jour les fait MONTER : bonne réponse = boîte suivante.
     - Une mauvaise réponse, n'importe où, renvoie le mot en boîte 1, à revoir dès aujourd'hui.
     profil.boites["fr>en"] = { "12": { b: 2, quand: "2026-12-03" }, ... }  (quand = date du prochain passage) */
  const INTERVALLES = [1, 3, 7, 30];   // en jours, pour les boîtes 1 à 4
  const MAITRISE = 5;                  // la 5e boîte : le mot est maîtrisé
  const dansJours = (j) => { const d = new Date(); d.setDate(d.getDate() + j); return jourTexte(d); };
  const boites = (a) => { profil.boites = profil.boites || {}; return (profil.boites[cle(a)] = profil.boites[cle(a)] || {}); };
  // Les mots à revoir aujourd'hui : les plus fragiles (petite boîte) d'abord
  const aRevoir = (a) => { const b = boites(a), auj = aujourdhui();
    return MOTS.filter((m) => b[m.id] && b[m.id].b < MAITRISE && b[m.id].quand <= auj && utilisable(m, a))
      .sort((x, y) => b[x.id].b - b[y.id].b || (b[x.id].quand < b[y.id].quand ? -1 : 1)); };
  // Combien de mots dans chaque boîte : [boîte 1, 2, 3, 4, maîtrisés]
  const repartition = (a) => { const b = boites(a), r = [0, 0, 0, 0, 0]; MOTS.forEach((m) => { if (b[m.id] && utilisable(m, a)) r[b[m.id].b - 1]++; }); return r; };
  const maitrises = (a) => repartition(a)[MAITRISE - 1];

  // Après chaque réponse : ranger le mot dans la bonne boîte
  function noterReponse(a, id, bon, revision) {
    const b = boites(a), x = b[id];
    if (!bon) { b[id] = { b: 1, quand: aujourdhui() }; return; }                // raté : retour en boîte 1
    if (!x) { b[id] = { b: 1, quand: dansJours(INTERVALLES[0]) }; return; }  // nouveau mot : boîte 1, à demain
    if (!revision || x.b >= MAITRISE || x.quand > aujourdhui()) return;      // seule la révision fait monter
    const n = x.b + 1;
    b[id] = { b: n, quand: n >= MAITRISE ? null : dansJours(INTERVALLES[n - 1]) };
  }

  // Une seule fois, pour les élèves qui ont joué avant cette version :
  // les mots des niveaux déjà joués entrent en boîte 1 (à demain), les anciennes erreurs sont à revoir aujourd'hui.
  function creerBoites() {
    if (profil.boites) return;
    profil.boites = {};
    Object.keys(notes).forEach((paire) => {
      const [p, a] = paire.split(">"), b = (profil.boites[paire] = {});
      MOTS.forEach((m) => { if (notes[paire][m.niveau] != null && m[p] && m[a]) b[m.id] = { b: 1, quand: dansJours(1) }; });
    });
    Object.keys(profil.erreurs || {}).forEach((paire) => {
      const b = (profil.boites[paire] = profil.boites[paire] || {});
      profil.erreurs[paire].forEach((id) => { b[id] = { b: 1, quand: aujourdhui() }; });
    });
    delete profil.erreurs;
    sauver();
  }

  /* ================= 4. LA VOIX DU TÉLÉPHONE ================= */
  const synth = window.speechSynthesis;
  const voix = {};
  function chargerVoix() {
    if (!synth) return;
    const toutes = synth.getVoices();
    ["fr", "ar", "en", "es", "zh"].forEach((l) => { voix[l] = toutes.find((v) => v.lang.toLowerCase().startsWith(l)) || null; });
  }
  if (synth) { chargerVoix(); synth.onvoiceschanged = chargerVoix; }
  // Le bouton haut-parleur est toujours proposé pour les langues qui ont une voix prévue
  const peutParler = (code) => !!(synth && LANGUES[code].voix);
  const CODE_VOIX = { fr: "fr-FR", ar: "ar-SA", en: "en-US", es: "es-ES", zh: "zh-CN" };
  function parler(texte, code, vitesse) {
    if (!peutParler(code)) return;
    const v = voix[LANGUES[code].voix];
    // Les voix sont chargées, mais aucune pour cette langue : on explique comment l'installer
    if (!v && synth.getVoices().length) { aideVoix(code); return; }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(texte);
    if (v) u.voice = v;
    u.lang = v ? v.lang : CODE_VOIX[LANGUES[code].voix];
    u.rate = vitesse || 0.8;
    u.onerror = () => aideVoix(code);
    synth.speak(u);
  }
  // Un petit message en bas de l'écran, qui disparaît après 6 secondes
  function aideVoix(code) {
    let bulle = $("bulle");
    if (!bulle) {
      bulle = document.createElement("div");
      bulle.id = "bulle"; bulle.className = "bulle"; bulle.setAttribute("role", "status");
      document.body.appendChild(bulle);
    }
    bulle.textContent = t("voixManquante", { l: nomL(code) });
    bulle.classList.add("visible");
    clearTimeout(aideVoix.minuteur);
    aideVoix.minuteur = setTimeout(() => bulle.classList.remove("visible"), 6000);
  }

  /* ================= 5. PETITS DESSINS (icônes) ================= */
  const ICONES = {
    retour: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>',
    fermer: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    etoile: '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z"/></svg>',
    flamme: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="#f2b705"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z"/></svg>',
    cadenas: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    ok: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12l5 5L20 7"/></svg>',
    haut_parleur: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
    revoir: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/></svg>',
    partage: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1.4-4A8 8 0 1 1 8 18.6z"/></svg>',
    ampoule: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f2b705" stroke-width="2.2" stroke-linecap="round" style="flex:none;margin-top:2px"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg>',
    maison: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#2a1708" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21h16M5 21V9l7-5 7 5v12M9 21v-6h6v6"/></svg>',
    // Les symboles des étapes
    puits: (c) => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"><path d="M5 10h14M7 10v9h10v-9M9 10V6h6v4M12 3v3"/></svg>`,
    porte: (c) => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"><path d="M4 20h16M6 20v-8a6 6 0 0 1 12 0v8M10 20v-5a2 2 0 0 1 4 0v5"/></svg>`,
    palmier: (c) => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"><path d="M12 21V10M12 10c-3-4-7-4-9-2M12 10c3-4 7-4 9-2M12 10c-1-4-4-6-7-6M12 10c1-4 4-6 7-6"/></svg>`,
    bulles: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3 5h12v8H8l-4 3v-3H3z"/><path d="M17 9h4v8h-1v3l-4-3h-5v-2"/></svg>',
    livre: (c) => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"><path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6zM12 6v14.5"/></svg>`,
    pirogue: '<svg aria-hidden="true" width="62" height="48" viewBox="0 0 62 48"><path d="M4 30h54c-3 7-9 10-16 10H20C13 40 7 37 4 30z" fill="#7a4a1c"/><path d="M9 30l3-3h38l3 3" fill="#a0622a"/><circle cx="28" cy="13" r="4" fill="#7a4a1c"/><path d="M28 17v10M24 21h8M42 6l-9 30" stroke="#7a4a1c" stroke-width="2.6" stroke-linecap="round"/><path d="M2 45c6-3 10 3 16 0s10 3 16 0 10 3 16 0 8 2 10 1" stroke="#2b6cb0" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
    avion: '<svg aria-hidden="true" width="62" height="48" viewBox="0 0 62 48"><path d="M4 30l8-2 6 4 10-3-8-14 6-2 14 12 12-4c3-1 6 0 6 2s-2 3-5 4L15 38c-3 1-5 0-6-2z" fill="#1f2d6b"/><path d="M41 25l-4 1" stroke="#f2b705" stroke-width="2.4" stroke-linecap="round"/><path d="M6 44h18M30 44h8" stroke="#8fa3d8" stroke-width="2.4" stroke-linecap="round"/></svg>',
    bateau: '<svg aria-hidden="true" width="62" height="48" viewBox="0 0 62 48"><path d="M8 32h46l-6 9H14z" fill="#7a4a1c"/><path d="M30 4v27" stroke="#5a3a1a" stroke-width="2.6" stroke-linecap="round"/><path d="M32 6l16 22H32z" fill="#fffaf0" stroke="#5a3a1a" stroke-width="1.6" stroke-linejoin="round"/><path d="M28 10L16 28h12z" fill="#f2b705"/><path d="M2 45c6-3 10 3 16 0s10 3 16 0 10 3 16 0 8 2 10 1" stroke="#2b6cb0" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
    chameau: '<svg aria-hidden="true" width="62" height="48" viewBox="0 0 62 48"><path d="M8 30c0-8 6-12 12-12 3-6 9-6 12 0 4-4 10-2 11 3l6-9c2-3 6-2 6 1v4l-5 2-6 11c-1 3-3 4-6 4H14c-4 0-6-2-6-4z" fill="#7a4a1c"/><path d="M14 34v12M22 34v12M38 34v12M44 34v12" stroke="#7a4a1c" stroke-width="3.2" stroke-linecap="round"/><path d="M18 20c4-2 10-2 14 0" stroke="#f2b705" stroke-width="3" fill="none" stroke-linecap="round"/></svg>'
  };
  const symbole = (e, couleur) => ICONES[e.symbole](couleur || (e.num === 1 ? "#8a5a12" : e.couleur));
  const etoilesTexte = (k) => "★".repeat(k) + "☆".repeat(3 - k);
  const boutonVoix = (texte, code) => peutParler(code) ? `<button class="spk" data-act="dire" data-t="${esc(texte)}" data-l="${code}" aria-label="${esc(t("ecouter"))}">${ICONES.haut_parleur}</button>` : "";

  /* ================= 6. LES ÉCRANS ================= */
  let vue = "accueil";   // l'écran affiché
  let mode = "comprendre";
  let Q = null;          // la partie en cours (quiz)
  let R = null;          // le dernier résultat
  let avance = null;     // un niveau vient d'être réussi : le véhicule doit avancer sur la route { a, de }
  let V = null;          // le voyage vers l'étape suivante : { a, de (étape finie), vers (étape suivante ou null = bibliothèque) }
  const reduit = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const vibrer = (motif) => { try { if (navigator.vibrate) navigator.vibrate(motif); } catch (e) {} };
  let choixUI = profil.langue || "fr";

  // --- 6.1 Bienvenue : « Quelle langue parlez-vous ? » ---
  function ecranBienvenue() {
    const noms = { fr: "Français", ar: "العربية", en: "English", es: "Español" };
    return `<div class="bienvenue">
      <svg class="dunes" aria-hidden="true" viewBox="0 0 390 220" preserveAspectRatio="none"><path d="M0 130 Q 90 70 190 120 T 390 100 V220 H0Z" fill="#2b3a80"/><path d="M0 170 Q 120 120 230 165 T 390 155 V220 H0Z" fill="#c48f4e"/><path d="M0 195 Q 140 165 260 192 T 390 188 V220 H0Z" fill="#e6c48d"/></svg>
      <div class="haut">
        <svg aria-hidden="true" width="58" height="70" viewBox="0 0 46 56"><rect x="16" y="0" width="14" height="10" rx="4" fill="#c48f4e"/><path d="M3 22 Q3 6 23 6 Q43 6 43 22 V52 Q43 55 40 55 H6 Q3 55 3 52Z" fill="#e6c48d"/><path d="M12 28 H34 M14 36 H32 M17 44 H29" stroke="#2a1708" stroke-width="2.4" stroke-linecap="round"/></svg>
        <div class="marque">Lawh <span>اللَّوْح</span></div>
        <h1>Quelle langue parlez-vous ?</h1>
        <p class="multi ar" style="font-size:19px">ما هي اللغة التي تتكلمها؟</p>
        <p class="multi">Which language do you speak? · ¿Qué idioma hablas?</p>
      </div>
      <div class="choix-ui" role="group">
        ${LANGUES_INTERFACE.map((c) => `<button data-act="choixUI" data-c="${c}" aria-pressed="${choixUI === c}"${c === "ar" ? ' class="ar"' : ""}><span class="rond">${choixUI === c ? ICONES.ok : ""}</span><span>${noms[c]}</span></button>`).join("")}
      </div>
      <label>${esc(t("prenomLabel"))}<input id="prenom" maxlength="40" autocomplete="given-name" placeholder="${esc(t("prenomPh"))}" value="${esc(profil.prenom)}"></label>
      <div class="bientot"><span class="badge">${esc(t("bientot"))}</span><span>Pulaar · Wolof · Soninké · Hassaniya</span></div>
      <div class="bas"><button class="btn gold large" data-act="commencer">${esc(t("continuer"))}</button><p>${esc(t("changerPlusTard"))}</p></div>
    </div>`;
  }

  // --- 6.2 Accueil : les deux cartes de langues ---
  function carteLangue(code) {
    if (code === parle()) return `<div class="langue moi"><b>${esc(nomL(code))}</b><small>${esc(t("votreLangue"))}</small></div>`;
    if (!disponible(code)) return `<div class="langue vide"><b>${esc(nomL(code))}</b><small>${esc(t("bientot"))}</small></div>`;
    const p = pourcentage(code), actif = code === profil.apprend;
    return `<button class="langue${actif ? " active" : ""}" data-act="apprendre" data-c="${code}"><b>${esc(nomL(code))}</b><small class="${classeL(code)}">${p > 0 ? esc(t("pourcent", { p })) : esc(LANGUES[code].natif)}</small></button>`;
  }
  // La carte « Révision du jour » : les mots à revoir et la répartition dans les 5 boîtes
  const COULEURS_BOITES = ["#c8553d", "#e07b39", "#d9a441", "#7fa86a", "#2e7d4f"];
  function carteRevision(a) {
    const r = repartition(a), total = r.reduce((x, y) => x + y, 0);
    if (!total) return "";                          // aucun mot appris : pas encore de révision
    const n = aRevoir(a).length;
    const barre = r.map((k, i) => k ? `<i style="flex:${k};background:${COULEURS_BOITES[i]}"></i>` : "").join("");
    const legende = r.map((k, i) => `<span><i style="background:${COULEURS_BOITES[i]}"></i>${i === 4 ? "★" : i + 1} · ${k}</span>`).join("");
    return `<button class="revision${n ? "" : " fait"}" data-act="revoir"${n ? "" : " disabled"}>
        <span class="ligne-rev"><span class="rond">${n ? ICONES.revoir : ICONES.ok}</span>
          <span class="txt"><small>${esc(t("revisionTitre"))} · ${esc(nomL(a))}</small><br>
          <b>${esc(n ? t(n === 1 ? "motARevoir" : "motsARevoir", { n }) : t("rienARevoir"))}</b></span>
          ${n ? `<span class="badge">${esc(t("reviser"))}</span>` : ""}</span>
        <span class="boites" role="img" aria-label="${esc(t("maitrises", { n: r[4] }))}">${barre}</span>
        <span class="legende">${legende}</span>
        <small class="maitrise">${ICONES.etoile}${esc(t(r[4] === 1 || (r[4] === 0 && LANGUE_UI === "fr") ? "maitrise1" : "maitrises", { n: r[4] }))}</small>
      </button>`;
  }
  function ecranAccueil() {
    const a = profil.apprend && disponible(profil.apprend) ? profil.apprend : null;
    const n = a && niveauActuel(a), e = n && ETAPES.find((x) => x.num === n.etape);
    const groupe = (g) => CODES.filter((c) => LANGUES[c].groupe === g).map(carteLangue).join("");
    return `<header class="entete"><div class="ligne">
        <div class="titres"><div class="petit">${esc(t("bonjour"))}</div><div class="grand">${esc(profil.prenom || t("apprenant"))}</div></div>
        <span class="pill clair">${ICONES.flamme}${esc(t("jours", { n: serie() }))}</span>
        <span class="pill or">${ICONES.etoile}${esc(t("pts", { n: profil.points }))}</span>
      </div></header>
      <div class="corps">
        ${a ? `<button class="reprendre" data-act="route" data-c="${a}">
          <span class="rond" style="background:${e ? e.couleur : "var(--indigo)"};color:${e ? e.encre : "#fff"}">${e ? symbole(e, e.encre) : ICONES.etoile}</span>
          <span class="txt"><small style="color:var(--mute)">${esc(t("reprendre"))} · ${esc(nomL(a))}</small><br>
          <b>${n ? esc(t("etapeNiveau", { e: e.num, ville: ville(e, a), n: jouables(a).indexOf(n) + 1 })) : esc(titreRoute(a))}</b>
          <span class="barre" style="display:block"><i style="width:${pourcentage(a)}%;background:${e ? e.couleur : "var(--gold)"}"></i></span></span>
        </button>${carteRevision(a)}` : ""}
        <section class="groupe nat">
          <svg class="deco" aria-hidden="true" width="110" height="70" viewBox="0 0 120 70"><path d="M60 10 a 26 26 0 1 0 22 40 a 21 21 0 1 1 -22 -40z" fill="#f2b705"/><path d="M88 14l2.5 5.5 6 .6-4.5 4 1.3 5.9-5.3-3-5.3 3 1.3-5.9-4.5-4 6-.6z" fill="#f2b705"/></svg>
          <h2>${esc(t("natTitre"))}</h2><p>${esc(t("natSous"))}</p>
          <div class="grille">${groupe("nationale")}</div>
        </section>
        <section class="groupe int">
          <svg class="deco" aria-hidden="true" width="90" height="90" viewBox="0 0 90 90"><circle cx="45" cy="45" r="34" fill="none" stroke="#fff" stroke-width="3"/><path d="M11 45h68M45 11c-12 12-12 56 0 68M45 11c12 12 12 56 0 68" fill="none" stroke="#fff" stroke-width="3"/></svg>
          <h2>${esc(t("intTitre"))}</h2><p>${esc(t("intSous"))}</p>
          <div class="grille">${groupe("internationale")}</div>
        </section>
      </div>`;
  }

  // --- 6.3 La route de la caravane ---
  const POS = [70, 220, 145];   // positions horizontales des niveaux, en zigzag (sur une largeur de 390)
  const pc = (x) => (x / 390 * 100).toFixed(2) + "%"; // converties en % pour s'adapter à tous les écrans
  function cheminEtape(a, e, rangDepart) {
    const niv = niveauxEtape(a, e);
    if (!niv.length) return `<p class="note-bas" style="padding:10px 4px 16px">${esc(t("etapeVide"))}</p>`;
    const H = 90, haut = 18 + niv.length * H;
    const centres = niv.map((n, i) => ({ x: POS[(rangDepart + i) % 3] + 32, y: 18 + i * H + 32 }));
    let d = "";
    centres.forEach((c, i) => { if (i) { const p = centres[i - 1]; d += `M${p.x} ${p.y} C ${p.x} ${(p.y + c.y) / 2}, ${c.x} ${(p.y + c.y) / 2}, ${c.x} ${c.y} `; } });
    const actuel = niveauActuel(a);
    const finie = etapeFinie(a, e);
    const noeuds = niv.map((n, i) => {
      const x = POS[(rangDepart + i) % 3], y = 18 + i * H, note = noteDe(a, n), ouv = ouvert(a, n);
      const gauche = x > 180, lab = gauche ? `left:${pc(x - 160)}` : `left:${pc(x + 78)}`;
      const rang = jouables(a).indexOf(n) + 1;
      let rond, etiquette;
      if (n === actuel) {
        rond = `<button class="noeud actuel" data-act="jouer" data-n="${n.niveau}" style="left:${pc(x - 4)};top:${y - 4}px;border-color:${e.couleur};color:${e.couleur}" aria-label="${esc(titreNiveau(n))}">${rang}</button>
                <span class="vehicule" style="left:${pc(gauche ? x + 78 : Math.max(0, x - 64))};top:${y + 14}px">${vehicule(a)}</span>`;
        etiquette = `<div class="etiquette${gauche ? " gauche" : ""}" style="${lab};top:${y - 2}px"><b>${esc(titreNiveau(n))}</b>
          <button class="btn gold" data-act="jouer" data-n="${n.niveau}" style="min-height:44px;margin-top:4px;padding:0 14px;font-size:14px">${esc(t("jouer"))}</button>
          ${note != null ? `<div class="note" style="color:${e.num === 1 ? "#8a5a12" : e.couleur}">${note}/20</div>` : ""}</div>`;
      } else if (ouv) {
        rond = `<button class="noeud" data-act="jouer" data-n="${n.niveau}" style="left:${pc(x)};top:${y}px;background:${e.couleur};color:${e.encre}" aria-label="${esc(titreNiveau(n))} ${note ?? ""}/20">${rang}</button>`;
        etiquette = `<div class="etiquette${gauche ? " gauche" : ""}" style="${lab};top:${y + 10}px"><b>${esc(titreNiveau(n))}</b><span class="note" style="color:${e.num === 1 ? "#8a5a12" : e.couleur}">${etoilesTexte(nbEtoiles(note ?? 0))} · ${note ?? 0}/20</span></div>`;
      } else {
        rond = `<div class="noeud ferme" role="img" aria-label="${esc(titreNiveau(n))}" style="left:${pc(x)};top:${y}px">${ICONES.cadenas}</div>`;
        etiquette = `<div class="etiquette${gauche ? " gauche" : ""}" style="${lab};top:${y + 20}px;color:#6f6758">${esc(titreNiveau(n))}</div>`;
      }
      return rond + etiquette;
    }).join("");
    return `<div class="chemin" style="height:${haut}px"><svg class="trace" width="100%" height="${haut}" viewBox="0 0 390 ${haut}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${finie || niv.some((n) => ouvert(a, n)) ? "#c9a96a" : "#d9ccb0"}" stroke-width="5" stroke-dasharray="2 12" stroke-linecap="round"/></svg>
      <div style="position:relative;width:100%;height:${haut}px">${noeuds}</div></div>`;
  }
  function ecranRoute() {
    const a = profil.apprend;
    let rang = 0;
    const etapes = ETAPES.map((e) => {
      const niv = niveauxEtape(a, e), finie = etapeFinie(a, e), enCours = !finie && niv.some((n) => ouvert(a, n));
      const statut = !niv.length ? `<span class="statut">${esc(t("bientot"))}</span>`
        : finie ? `<button class="statut" data-act="attest" data-e="${e.num}" style="background:var(--card);color:var(--ink)">${ICONES.ok}${esc(t("attestation"))}</button>`
        : enCours ? `<span class="statut">${esc(t("enCours"))}</span>` : `<span style="display:grid">${ICONES.cadenas}</span>`;
      const html = `<section class="etape${!niv.length ? " vide" : (!finie && !enCours ? " verrou" : "")}" style="background:${e.couleur};color:${e.encre}">
          <span class="symb">${symbole(e)}</span>
          <span class="txt"><b>${esc(t("etapeN", { n: e.num, ville: ville(e, a) }))}</b><small>${esc(theme(e))}</small></span>${statut}
        </section>${cheminEtape(a, e, rang)}`;
      rang += niv.length;
      return html;
    }).join("");
    const fini = routeFinie(a);
    return `<header class="entete">
        <div class="ligne">
          <button class="icone" data-act="nav" data-v="accueil" aria-label="${esc(t("retour"))}">${ICONES.retour}</button>
          <div class="titres"><div class="petit">${esc(nomL(parle()))} → ${esc(nomL(a))}</div><div class="grand">${esc(titreRoute(a))}</div></div>
          <span class="pill or">${ICONES.etoile}${profil.points}</span>
        </div>
        <div class="objectif">${ICONES.flamme}<span>${esc(t("serieObjectif", { n: serie() }))}</span><span class="badge">${objectifFait() ? "1 / 1" : "0 / 1"}</span></div>
      </header>
      <div class="corps">
        <div class="modes" role="group">
          <button data-act="mode" data-m="comprendre" aria-pressed="${mode === "comprendre"}">${esc(t("modeComprendre"))} · ${esc(nomL(a))} → ${esc(nomL(parle()))}</button>
          <button data-act="mode" data-m="traduire" aria-pressed="${mode === "traduire"}">${esc(t("modeTraduire"))} · ${esc(nomL(parle()))} → ${esc(nomL(a))}</button>
        </div>
        ${carteRevision(a)}
        ${etapes}
        <section class="arrivee">
          <div class="ligne"><span class="carre">${ICONES.maison}</span><div><div style="font-size:12px;color:var(--wood1)">${esc(t("arrivee"))}</div><div style="font-size:17px;font-weight:700">${esc(t("biblio"))}</div></div></div>
          <p>${esc(t("biblioTexte"))}</p>
          <button class="btn ${fini ? "gold" : "ghost clair"}" data-act="biblio">${esc(t(fini ? "entrer" : "voirBiblio"))}</button>
        </section>
      </div>`;
  }

  // --- 6.3 ter Le véhicule avance sur la route (après la première réussite d'un niveau) ---
  let finirAnimation = null;   // pour passer l'animation en touchant l'écran
  function animerRoute() {
    const A = avance; avance = null;
    const actuel = document.querySelector(".noeud.actuel"); if (!actuel) return;
    actuel.scrollIntoView({ block: "center" });
    if (reduit()) return;
    const depart = A.de != null && document.querySelector(`.noeud[data-n="${A.de}"]`);
    // Nouvelle étape (le niveau précédent est dans un autre chemin) : le nouveau rond s'ouvre simplement
    if (!depart || depart.parentElement !== actuel.parentElement) { actuel.classList.add("ouverture"); vibrer(30); return; }
    const boite = actuel.parentElement, veh = boite.querySelector(".vehicule");
    const centre = (el) => ({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2 });
    const p0 = centre(depart), p3 = centre(actuel), ym = (p0.y + p3.y) / 2;
    // La même courbe que le chemin en pointillés (courbe de Bézier)
    const point = (u) => { const v = 1 - u;
      return { x: v * v * v * p0.x + 3 * v * v * u * p0.x + 3 * v * u * u * p3.x + u * u * u * p3.x,
               y: v * v * v * p0.y + 3 * v * v * u * ym + 3 * v * u * u * ym + u * u * u * p3.y }; };
    // Une trace dorée qui se dessine derrière le véhicule
    const svg = boite.parentElement.querySelector("svg.trace"), k = 390 / boite.offsetWidth;
    const trace = document.createElementNS("http://www.w3.org/2000/svg", "path");
    trace.setAttribute("d", `M${p0.x * k} ${p0.y} C ${p0.x * k} ${ym}, ${p3.x * k} ${ym}, ${p3.x * k} ${p3.y}`);
    trace.setAttribute("fill", "none"); trace.setAttribute("stroke", "#f2b705"); trace.setAttribute("stroke-width", "6"); trace.setAttribute("stroke-linecap", "round");
    svg.appendChild(trace);
    const long = trace.getTotalLength(); trace.style.strokeDasharray = long; trace.style.strokeDashoffset = long;
    // Le véhicule qui voyage (le vrai reste caché jusqu'à l'arrivée)
    const voy = document.createElement("span");
    voy.className = "voyageur"; voy.innerHTML = vehicule(A.a);
    if (p3.x < p0.x) voy.classList.add("gauche");
    boite.appendChild(voy); if (veh) veh.style.opacity = "0";
    actuel.classList.add("attente"); depart.classList.add("fini-pop");
    const DUREE = 1700, ATTENTE = 450;
    let debut = null, fini = false;
    const placer = (u) => { const q = point(u); voy.style.left = q.x + "px"; voy.style.top = q.y + "px";
      voy.style.setProperty("--penche", (Math.sin(u * Math.PI * 6) * 6).toFixed(1) + "deg"); trace.style.strokeDashoffset = long * (1 - u); };
    placer(0);
    const arriver = () => {
      if (fini) return; fini = true; finirAnimation = null;
      placer(1); voy.remove(); if (veh) { veh.style.opacity = ""; veh.classList.add("arrive"); }
      actuel.classList.remove("attente"); actuel.classList.add("ouverture"); vibrer(40);
    };
    const pas = (temps) => {
      if (fini) return;
      if (debut === null) debut = temps + ATTENTE;
      const u = Math.min(1, Math.max(0, (temps - debut) / DUREE)), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      placer(e);
      if (u < 1) requestAnimationFrame(pas); else arriver();
    };
    finirAnimation = arriver;
    requestAnimationFrame(pas);
  }

  // --- 6.3 quater Le voyage vers l'étape suivante : un écran animé de quelques secondes ---
  // Un décor par route. Chaque couche est un dessin répété deux fois, qui glisse puis s'arrête à l'arrivée.
  const DECORS = {
    mauritanie: { ciel: "#f4b860,#fbe3b4", soleil: "#fff1c9", loin: ["#e0a55a", "M0 80 Q50 45 100 70 T200 62 T300 74 T400 80 V120 H0Z"], pres: ["#c98a3d", "M0 70 Q70 30 140 62 T280 58 T400 70 V120 H0Z"] },
    soie: { ciel: "#e9c98f,#fbeccd", soleil: "#fff6dc", loin: ["#8c7b6e", "M0 100 L50 45 L95 85 L160 25 L230 90 L290 40 L350 88 L400 100 V120 H0Z", "#fff", "M160 25 L148 42 L172 42Z M50 45 L42 56 L58 56Z M290 40 L280 53 L300 53Z"], pres: ["#d6a764", "M0 75 Q80 40 160 70 T320 66 T400 75 V120 H0Z"] },
    fleuve: { ciel: "#8fcbe3,#e4f3ef", soleil: "#fff8d8", loin: ["#5e9e5a", "M0 70 Q40 55 80 66 T160 62 T240 68 T320 60 T400 70 V120 H0Z", "#3f7a3e", "M60 66 v-26 M60 40 q-12 -2 -18 6 M60 40 q12 -2 18 6 M60 40 q-4 -10 -14 -12 M60 40 q4 -10 14 -12 M260 66 v-30 M260 36 q-12 -2 -18 6 M260 36 q12 -2 18 6 M260 36 q-4 -10 -14 -12 M260 36 q4 -10 14 -12"], pres: ["#3a7fb0", "M0 40 H400 V120 H0Z", "#ffffff99", "M20 70 q15 -6 30 0 M120 90 q15 -6 30 0 M220 64 q15 -6 30 0 M320 86 q15 -6 30 0"] },
    avion: { ciel: "#5ea9dc,#cfe9f7", soleil: "#fff6cf", loin: ["#ffffffcc", "M30 60 a18 14 0 0 1 30 -8 a16 12 0 0 1 28 8 Z M230 40 a22 16 0 0 1 36 -8 a18 14 0 0 1 32 8 Z"], pres: ["#ffffff", "M0 120 V95 a30 22 0 0 1 50 -14 a34 26 0 0 1 60 6 a28 20 0 0 1 50 4 a36 26 0 0 1 64 -4 a30 22 0 0 1 56 6 a34 24 0 0 1 60 2 a30 22 0 0 1 60 0 V120Z"] },
    mer: { ciel: "#86c7e6,#e3f3fa", soleil: "#fff6cf", loin: ["#6b9a8a", "M0 78 Q60 62 120 74 T240 70 T400 78 V120 H0Z"], pres: ["#2b6f9e", "M0 50 Q25 40 50 50 T100 50 T150 50 T200 50 T250 50 T300 50 T350 50 T400 50 V120 H0Z", "#ffffff88", "M30 76 q12 -5 24 0 M130 96 q12 -5 24 0 M230 72 q12 -5 24 0 M330 92 q12 -5 24 0"] },
  };
  const decorDe = (a) => { const r = LANGUES[a].route, tr = route(a).transport;
    return DECORS[r] ? r : tr === "avion" ? "avion" : tr === "bateau" ? "mer" : tr === "pirogue" ? "fleuve" : "mauritanie"; };
  function couche(c, cls) {
    const dessin = `<svg viewBox="0 0 400 120" preserveAspectRatio="none"><path d="${c[1]}" fill="${c[0]}"/>${c[2] ? `<path d="${c[3]}" fill="${/M\d+ \d+ [vq]/.test(c[3]) ? "none" : c[2]}" stroke="${c[2]}" stroke-width="3" stroke-linecap="round"/>` : ""}</svg>`;
    return `<div class="couche ${cls}">${dessin}${dessin}</div>`;
  }
  function ecranVoyage() {
    const d = DECORS[decorDe(V.a)], [c1, c2] = d.ciel.split(",");
    const dest = V.vers, couleur = dest ? dest.couleur : "#7a4a1c";
    const titre = dest ? ville(dest, V.a) : t("biblio");
    const etoiles = Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 37 + 11) % 100}%;animation-delay:${2.7 + (i % 5) * 0.12}s;background:${i % 3 ? "#f2b705" : "#fffaf0"}"></i>`).join("");
    return `<div class="voyage decor-${decorDe(V.a)}" data-act="passerVoyage">
        <div class="scene" style="background:linear-gradient(${c1},${c2})">
          <span class="soleil" style="background:${d.soleil}"></span>
          ${couche(d.loin, "loin")}${couche(d.pres, "pres")}
          <span class="dest" style="background:${couleur};color:${dest ? dest.encre : "#fff"}">${dest ? symbole(dest, dest.encre) : ICONES.livre("#fff")}</span>
          <span class="vehicule-scene">${vehicule(V.a)}</span>
          <div class="pluie" aria-hidden="true">${etoiles}</div>
          <small class="passer">${esc(t("toucherPasser"))}</small>
        </div>
        <div class="textes">
          <small class="fait">${ICONES.ok}${esc(t("etapeFinie", { n: V.de.num }))}</small>
          <h1>${esc(titre)}</h1>
          <p>${esc(dest ? t("bienvenueEtape", { n: dest.num, theme: theme(dest) }) : t("arriveeBiblio"))}</p>
          <p class="etagere-ouverte">${ICONES.livre("#7a4a1c")}${esc(t("etagereOuverte", { n: V.de.num }))}</p>
          <button class="btn gold large" data-act="finVoyage">${esc(dest ? t("commencerEtape", { n: dest.num }) : t("entrer"))}</button>
        </div>
      </div>`;
  }
  function lancerVoyage() {
    if (reduit()) return;
    const minuteur = setTimeout(() => vibrer([60, 40, 90]), 2700);
    finirAnimation = () => {
      finirAnimation = null; clearTimeout(minuteur);
      const scene = document.querySelector(".voyage"); if (!scene) return;
      scene.getAnimations({ subtree: true }).forEach((x) => { try { x.finish(); } catch (e) {} });
      scene.classList.add("termine");
    };
    // L'animation se termine seule après 3,5 secondes
    setTimeout(() => { if (finirAnimation && vue === "voyage") { finirAnimation = null; const s = document.querySelector(".voyage"); if (s) s.classList.add("termine"); } }, 3600);
  }

  // --- 6.3 bis Découvrir les mots d'un niveau, avant les exercices ---
  let D = null;   // la découverte en cours : { a, n, mots, i } (i = le mot affiché)
  const exemple = (m, code) => m["exemple_" + code] || "";
  // L'astuce à montrer sur la carte d'un mot : celle liée à ce mot,
  // ou, sur la première carte, une astuce du niveau qui n'est liée à aucun mot présent
  function astuceDe(a, n, m) {
    const liste = ASTUCES.filter((x) => x.langue === a && x.niveau === n.niveau);
    const liee = liste.find((x) => x.mot === m.id);
    if (liee) return liee[LANGUE_UI] || liee.fr;
    const libre = D.i === 0 && liste.find((x) => !x.mot || !D.mots.some((y) => y.id === x.mot));
    return libre ? (libre[LANGUE_UI] || libre.fr) : "";
  }
  // Un niveau déjà découvert (pour cette paire de langues) passe directement aux exercices
  const decouvert = (a, n) => ((profil.decouverts || {})[cle(a)] || []).includes(n.niveau);
  function marquerDecouvert(a, n) {
    profil.decouverts = profil.decouverts || {};
    const liste = (profil.decouverts[cle(a)] = profil.decouverts[cle(a)] || []);
    if (!liste.includes(n.niveau)) liste.push(n.niveau);
    sauver();
  }
  function decouvrir(a, n) { D = { a, n, mots: motsDuNiveau(n, a), i: 0 }; vue = "decouverte"; afficher(); }

  function ecranDecouverte() {
    const a = D.a, p = parle(), m = D.mots[D.i], e = ETAPES.find((x) => x.num === D.n.etape);
    const ex = exemple(m, a), exTrad = exemple(m, p), exPr = m["exemple_" + a + "_prononciation"] || "", astuce = astuceDe(a, D.n, m);
    const dernier = D.i === D.mots.length - 1;
    return `<div class="corps" style="padding-top:calc(14px + env(safe-area-inset-top))">
      <div class="qhead">
        <button class="icone" style="background:var(--card);color:var(--ink);border:1px solid var(--line)" data-act="route" data-c="${a}" aria-label="${esc(t("retour"))}">${ICONES.fermer}</button>
        <div style="flex:1"><small style="color:var(--mute)">${esc(t("etapeN", { n: e.num, ville: ville(e, a) }))} · ${esc(titreNiveau(D.n))}</small><br><strong>${esc(t("nouveauxMots"))}</strong></div>
        <span dir="ltr">${D.i + 1} / ${D.mots.length}</span>
      </div>
      <div class="segments" aria-hidden="true">${D.mots.map((x, k) => `<i style="background:${k <= D.i ? e.couleur : "var(--line)"}"></i>`).join("")}</div>
      <div class="lawh">
        <p class="ask">${esc(t("nouveauMot"))}</p>
        <p class="mot ${classeL(a)}${estRtl(a) ? "" : " ltr"}" dir="${dirL(a)}">${esc(m[a])}</p>
        ${pron(m, a) ? `<p class="pr" dir="ltr">${esc(pron(m, a))}</p>` : ""}
        ${boutonVoix(m[a], a)}
        <p class="traduction ${classeL(p)}" dir="${dirL(p)}">${esc(m[p])}</p>
      </div>
      ${ex ? `<section class="exemple"><div style="flex:1"><small>${esc(t("exemple"))}</small>
          <div class="ex-phrase ${classeL(a)}" dir="${dirL(a)}">${esc(ex)}</div>
          ${exPr ? `<div class="ex-pr" dir="ltr">${esc(exPr)}</div>` : ""}
          ${exTrad ? `<div class="ex-trad ${classeL(p)}" dir="${dirL(p)}">${esc(exTrad)}</div>` : ""}
        </div>${boutonVoix(ex, a)}</section>` : ""}
      ${astuce ? `<section class="astuce">${ICONES.ampoule}<div><b>${esc(t("astuce"))}</b><div>${esc(astuce)}</div></div></section>` : ""}
      <div class="deux">
        <button class="btn ghost" data-act="decPrec"${D.i === 0 ? " disabled" : ""}>${esc(t("precedent"))}</button>
        <button class="btn gold" data-act="${dernier ? "decFin" : "decSuiv"}">${esc(dernier ? t("commencerExos") : t("motSuivant"))}</button>
      </div>
    </div>`;
  }

  // --- 6.4 Le quiz ---
  // Les deux mauvaises réponses : faciles (autres thèmes) ou difficiles (même thème, même niveau)
  function mauvaisesReponses(a, m, n, lr) {
    // Jamais deux bonnes réponses : on écarte les mots qui ont la même traduction que la bonne réponse,
    // dans une langue ou dans l'autre (ex. pulaar « O diangui » = il a lu ET il a appris)
    const p = parle(), meme = (x, l) => simplifier(x[l] || "", l) === simplifier(m[l] || "", l);
    const autres = MOTS.filter((x) => x !== m && utilisable(x, a) && !meme(x, a) && !meme(x, p));
    const groupes = n && n.facile
      ? [autres.filter((x) => x["catégorie"] !== m["catégorie"]), autres]
      : [autres.filter((x) => x["catégorie"] === m["catégorie"]), autres.filter((x) => x.niveau === m.niveau), autres];
    const choisis = [];
    for (const g of groupes) for (const x of melanger(g)) if (choisis.length < 2 && !choisis.some((c) => c[lr] === x[lr])) choisis.push(x);
    return choisis;
  }
  const langQ = (a) => (mode === "comprendre" ? a : parle());
  const langR = (a) => (mode === "comprendre" ? parle() : a);

  /* Les 5 types d'exercices. Les 10 questions d'un niveau vont du plus facile au plus difficile :
     choisir → écouter → relier les paires → écrire avec des lettres → reconstruire une phrase */
  const PLAN = ["choix", "choix", "ecoute", "choix", "paires", "ecoute", "lettres", "lettres", "phrase", "phrase"];
  // La révision mélange des mots de plusieurs niveaux : pas de paires ni de phrases, mais choisir, écouter et écrire
  const PLAN_REVISION = ["choix", "ecoute", "lettres", "choix", "lettres", "ecoute", "choix", "lettres", "ecoute", "choix"];

  // Découper un mot en « lettres » visibles : une lettre arabe garde ses voyelles, un caractère chinois reste entier
  const lettresDe = (s) => (window.Intl && Intl.Segmenter
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s), (x) => x.segment)
    : (s.match(/\P{M}\p{M}*/gu) || []));
  // Découper une phrase en étiquettes : par mots, ou par caractères pour le chinois (qui n'a pas d'espaces)
  const sansPonct = (s) => s.replace(/[.,!?¿¡،؟。，！？；;:«»"]/g, " ").replace(/\s+/g, " ").trim();
  const etiquettesDe = (s, code) => (code === "zh" ? lettresDe(sansPonct(s).replace(/\s/g, "")) : sansPonct(s).split(" "));
  const recoller = (liste, code) => liste.join(code === "zh" ? "" : " ");

  // La phrase à reconstruire : le mot lui-même s'il est déjà une phrase, sinon sa phrase d'exemple
  function phraseDe(m, a) {
    const p = parle();
    if (etiquettesDe(m[a], a).length >= 3) return { cible: m[a], aide: m[p] };
    if (exemple(m, a) && exemple(m, p)) return { cible: exemple(m, a), aide: exemple(m, p) };
    return null;
  }
  // Ce type d'exercice est-il possible pour ce mot ?
  function possible(type, m, a, liste) {
    if (type === "ecoute") return peutParler(a);
    if (type === "paires") return liste.length >= 4;
    if (type === "lettres") { const l = lettresDe(m[a]); return !/\s/.test(m[a]) && l.length >= 2 && l.length <= 10; }
    if (type === "phrase") { const ph = phraseDe(m, a); if (!ph) return false; const n = etiquettesDe(ph.cible, a).length; return n >= 3 && n <= 9; }
    return true;
  }
  // Mélanger jusqu'à obtenir un ordre différent de l'original (sinon l'exercice serait déjà résolu)
  function melangerDifferent(liste) {
    let m = melanger(liste);
    for (let essai = 0; essai < 10 && m.join("") === liste.join(""); essai++) m = melanger(liste);
    return m;
  }

  // Préparer une question d'un type donné
  function creerQuestion(type, m, a, n, liste) {
    const p = parle(), q = { type, m, fini: false };
    if (type === "choix" || type === "ecoute") {
      q.lq = type === "ecoute" ? a : langQ(a);        // la langue de la question
      q.lr = type === "ecoute" ? p : langR(a);        // la langue des réponses
      q.choix = melanger([m].concat(mauvaisesReponses(a, m, n, q.lr)));
    } else if (type === "paires") {
      const groupe = [m];
      for (const x of melanger(liste)) if (groupe.length < 5 && !groupe.some((g) => g[a] === x[a] || g[p] === x[p])) groupe.push(x);
      Object.assign(q, { groupe, gauche: melanger(groupe), droite: melanger(groupe), faits: [], sel: null, erreurs: 0, faux: false });
    } else if (type === "lettres") {
      q.cible = lettresDe(m[a]); q.tuiles = melangerDifferent(q.cible); q.saisie = [];
    } else if (type === "phrase") {
      const ph = phraseDe(m, a);
      q.aide = ph.aide; q.cible = etiquettesDe(ph.cible, a); q.saisie = [];
      // Deux étiquettes « pièges » prises dans d'autres phrases de la même langue
      const autres = MOTS.filter((x) => x !== m && utilisable(x, a)).flatMap((x) => etiquettesDe(exemple(x, a) || x[a], a));
      const pieges = melanger([...new Set(autres)].filter((w) => !q.cible.includes(w))).slice(0, 2);
      q.tuiles = melangerDifferent(q.cible.concat(pieges));
    }
    return q;
  }

  // Toujours 10 questions : si un niveau a moins de 10 mots, certains reviennent
  function demarrer(a, n, liste, revision) {
    let mots = melanger(liste);
    while (mots.length < REGLES.questions && !revision) mots = mots.concat(melanger(liste));
    mots = mots.slice(0, REGLES.questions);
    // Les mots qui ont une phrase vont à la fin, là où sont les exercices de phrase
    mots = mots.filter((m) => !possible("phrase", m, a, liste)).concat(mots.filter((m) => possible("phrase", m, a, liste)));
    const questions = mots.map((m, i) => {
      let type = (revision ? PLAN_REVISION[i] : PLAN[i]) || "choix";
      if (type === "phrase" && !possible("phrase", m, a, liste)) type = "lettres";
      if (!possible(type, m, a, liste)) type = "choix";
      return creerQuestion(type, m, a, n, liste);
    });
    Q = { a, n, liste, revision, i: 0, bonnes: 0, questions };
    vue = "quiz"; afficher();
  }

  // --- Ce qui s'affiche pour chaque type d'exercice ---
  const TYPES = { choix: "typeChoix", ecoute: "typeEcouter", paires: "typePaires", lettres: "typeLettres", phrase: "typePhrase" };
  function ecranQuiz() {
    const q = Q.questions[Q.i], a = Q.a, p = parle(), e = Q.n && ETAPES.find((x) => x.num === Q.n.etape);
    let corps = "";
    if (q.type === "choix") corps = exoChoix(q);
    if (q.type === "ecoute") corps = `<h2 class="consigne">${esc(t("exEcouter"))}</h2>
      <div class="zone-son">
        <button class="gros-son" style="background:${e ? e.couleur : "var(--indigo)"}" data-act="dire" data-t="${esc(q.m[a])}" data-l="${a}" aria-label="${esc(t("ecouter"))}">${ICONES.haut_parleur}</button>
        <button class="lien-discret" style="border:0;background:none" data-act="direLent">${esc(t("exLent"))}</button>
      </div>${options(q)}
      ${q.fini ? "" : `<button class="lien-discret" style="border:0;background:none" data-act="sansSon">${esc(t("exPasEcouter"))}</button>`}`;
    if (q.type === "paires") {
      const bouton = (x, i, cote) => {
        const fait = q.faits.includes(x), sel = q.sel && q.sel.cote === cote && q.sel.i === i, code = cote === "g" ? a : p;
        return `<button class="paire${fait ? " fait" : ""}${sel ? " sel" : ""} ${classeL(code)}" dir="${dirL(code)}" data-act="paire" data-cote="${cote}" data-i="${i}"${fait || q.fini ? " disabled" : ""}>${esc(x[code])}</button>`;
      };
      corps = `<h2 class="consigne">${esc(t("exPaires"))}</h2>
        <div class="paires"><div>${q.gauche.map((x, i) => bouton(x, i, "g")).join("")}</div><div>${q.droite.map((x, i) => bouton(x, i, "d")).join("")}</div></div>
        <p class="note-bas" style="text-align:center">${esc(t("pairesCompteur", { n: q.faits.length, t: q.groupe.length }))}${q.faux ? ` · <span style="color:var(--red)">${esc(t("pairesFaux"))}</span>` : ""}</p>`;
    }
    if (q.type === "lettres") {
      const plein = q.saisie.length === q.cible.length;
      corps = `<h2 class="consigne">${esc(t("exLettres", { l: nomDans(a) }))}</h2>
        <div class="lawh petit"><p class="mot ${classeL(p)}${estRtl(p) ? "" : " ltr"}" dir="${dirL(p)}">${esc(q.m[p])}</p></div>
        <div class="cases" dir="${dirL(a)}">${q.cible.map((_, k) => `<span class="case ${classeL(a)}${q.saisie[k] !== undefined ? " pleine" : ""}">${q.saisie[k] !== undefined ? esc(q.tuiles[q.saisie[k]]) : ""}</span>`).join("")}</div>
        ${q.fini ? "" : `<div class="tuiles" dir="${dirL(a)}">${q.tuiles.map((l, i) => `<button class="tuile ${classeL(a)}" data-act="tuile" data-i="${i}"${q.saisie.includes(i) ? " disabled" : ""}>${esc(l)}</button>`).join("")}</div>
        <div class="deux"><button class="btn ghost" data-act="effacerTuile"${q.saisie.length ? "" : " disabled"}>${esc(t("effacerLettre"))}</button><button class="btn gold" data-act="verifier"${plein ? "" : " disabled"}>${esc(t("verifier"))}</button></div>`}`;
    }
    if (q.type === "phrase") {
      corps = `<h2 class="consigne">${esc(t("exPhrase", { l: nomDans(a) }))}</h2>
        <div class="bulle-phrase ${classeL(p)}" dir="${dirL(p)}">${esc(q.aide)}</div>
        <div class="zone-phrase" dir="${dirL(a)}">${q.saisie.map((i, k) => `<button class="tuile mot-tuile ${classeL(a)}" data-act="retirerTuile" data-k="${k}"${q.fini ? " disabled" : ""}>${esc(q.tuiles[i])}</button>`).join("")}</div>
        ${q.fini ? "" : `<div class="tuiles" dir="${dirL(a)}">${q.tuiles.map((w, i) => `<button class="tuile mot-tuile ${classeL(a)}" data-act="tuile" data-i="${i}"${q.saisie.includes(i) ? " disabled" : ""}>${esc(w)}</button>`).join("")}</div>
        <button class="btn gold large" data-act="verifier"${q.saisie.length ? "" : " disabled"}>${esc(t("verifier"))}</button>`}`;
    }
    return `<div class="corps" style="padding-top:calc(14px + env(safe-area-inset-top))">
      <div class="qhead">
        <button class="icone" style="background:var(--card);color:var(--ink);border:1px solid var(--line)" data-act="route" data-c="${a}" aria-label="${esc(t("retour"))}">${ICONES.fermer}</button>
        <strong style="flex:1">${esc(Q.revision ? t("revisionTitre") : titreNiveau(Q.n))}</strong>
        <span dir="ltr">${Q.i + 1} / ${Q.questions.length}</span>
        <div class="qbar" style="flex-basis:100%" aria-hidden="true"><i style="width:${Q.i / Q.questions.length * 100}%;${e ? "background:" + e.couleur : ""}"></i></div>
      </div>
      <span class="type-exo">${esc(t(TYPES[q.type]))}</span>
      ${corps}
      <div class="fb" id="fb" aria-live="polite">${q.fini ? retour(q) : ""}</div>
    </div>`;
  }
  // Le choix parmi 3 (l'exercice d'origine)
  function exoChoix(q) {
    return `<div class="lawh">
        <p class="ask">${esc(mode === "comprendre" ? t("queVeutDire") : t("commentDit", { l: nomDans(Q.a) }))}</p>
        <p class="mot ${classeL(q.lq)}${estRtl(q.lq) ? "" : " ltr"}" dir="${dirL(q.lq)}">${esc(q.m[q.lq])}</p>
        ${pron(q.m, q.lq) ? `<p class="pr" dir="ltr">${esc(pron(q.m, q.lq))}</p>` : ""}
        ${boutonVoix(q.m[q.lq], q.lq)}
      </div>${options(q)}`;
  }
  // Les 3 boutons de réponse (choisir et écouter)
  function options(q) {
    return `<div class="opts">${q.choix.map((o, k) => {
      const etat = !q.fini ? "" : o === q.m ? " ok" : k === q.reponse ? " ko" : "";
      return `<button class="opt${estRtl(q.lr) ? " rtl" : ""}${etat}" data-act="repondre" data-o="${k}"${q.fini ? " disabled" : ""}><span class="k">${"ABC"[k]}</span><span class="t ${classeL(q.lr)}" dir="${dirL(q.lr)}">${esc(o[q.lr])}${pron(o, q.lr) ? `<small>${esc(pron(o, q.lr))}</small>` : ""}</span></button>`;
    }).join("")}</div>`;
  }
  // Le message après la réponse, avec la bonne réponse et le haut-parleur
  function retour(q) {
    const a = Q.a, bravo = t("bravo");
    let bonne = "", aEcouter = q.m[a];
    if (q.type === "choix") bonne = q.m[q.lr];
    if (q.type === "ecoute") bonne = q.m[q.lr];
    if (q.type === "lettres") bonne = q.m[a];
    if (q.type === "phrase") { bonne = recoller(q.cible, a); aEcouter = bonne; }
    const msg = q.bon ? bravo[q.m.id.length % bravo.length] : (q.type === "paires" ? t("pairesRate") : t("faux", { r: bonne }));
    const dernier = Q.i + 1 >= Q.questions.length;
    return `<span style="color:${q.bon ? "var(--green)" : "var(--red)"}">${esc(msg)}</span>${q.type === "paires" ? "" : boutonVoix(aEcouter, a)}<button class="btn gold" data-act="suivant" id="suivant">${esc(dernier ? t("voirNote") : t("suivant"))}</button>`;
  }

  // --- Les réponses ---
  function finir(bon, motsRates) {
    const q = Q.questions[Q.i];
    q.fini = true; q.bon = bon;
    if (bon) Q.bonnes++;
    // Ranger chaque mot de la question dans sa boîte (les paires contiennent 5 mots)
    const rates = motsRates || (bon ? [] : [q.m]);
    (q.type === "paires" ? q.groupe : [q.m]).forEach((x) => noterReponse(Q.a, x.id, !rates.includes(x), Q.revision));
    sauver();
    if (navigator.vibrate && !bon) navigator.vibrate(120);
    afficher(true);
    if ($("suivant")) $("suivant").focus();
  }
  function repondre(k) {
    const q = Q.questions[Q.i]; if (q.fini) return;
    q.reponse = k; finir(q.choix[k] === q.m);
  }
  function toucherPaire(cote, i) {
    const q = Q.questions[Q.i]; if (q.fini) return;
    const x = (cote === "g" ? q.gauche : q.droite)[i];
    if (cote === "g") parler(x[Q.a], Q.a);          // le mot appris est prononcé quand on le touche
    q.faux = false;
    if (!q.sel || q.sel.cote === cote) { q.sel = { cote, i }; afficher(true); return; }
    const autre = (q.sel.cote === "g" ? q.gauche : q.droite)[q.sel.i];
    if (autre === x) q.faits.push(x);
    else { q.erreurs++; q.faux = true; q.rates = (q.rates || []).concat(cote === "g" ? x : autre); }
    q.sel = null;
    if (q.faits.length === q.groupe.length) return finir(q.erreurs <= 1, q.rates || []);
    afficher(true);
  }
  function verifier() {
    const q = Q.questions[Q.i]; if (q.fini) return;
    const tape = q.saisie.map((i) => q.tuiles[i]);
    const egal = (x, y) => recoller(x, Q.a).toLowerCase() === recoller(y, Q.a).toLowerCase();
    finir(egal(tape, q.cible));
  }
  function suivant() {
    Q.i++;
    if (Q.i < Q.questions.length) { afficher(); return; }
    if (Q.revision) {
      const gain = Q.bonnes * REGLES.pointsRevision, bonus = compterJournee();
      profil.points += gain + bonus; sauver();
      R = { revision: true, a: Q.a, bonnes: Q.bonnes, total: Q.questions.length, gain, bonus };
      vue = "resultat"; afficher(); return;
    }
    const note = Q.bonnes * REGLES.pointsParBonne;
    const avant = jouables(Q.a), dejaReussi = reussi(Q.a, Q.n);
    // Première réussite de ce niveau : le véhicule avancera sur la route
    avance = !dejaReussi && note >= REGLES.moyenne ? { a: Q.a, de: Q.n.niveau } : null;
    const res = enregistrerPartie(Q.a, Q.n, note);
    R = Object.assign({ a: Q.a, n: Q.n, note, bonnes: Q.bonnes, suivantNiv: avant[avant.indexOf(Q.n) + 1] || null }, res);
    vue = "resultat"; afficher();
  }

  // --- 6.5 Le résultat ---
  function ecranResultat() {
    if (R.revision) {
      return `<div class="corps" style="padding-top:calc(30px + env(safe-area-inset-top));text-align:center">
        <h1 class="titre-page">${esc(t("revisionTitre"))}</h1>
        <p class="lead">${esc(t("revisionFin", { ok: R.bonnes, n: R.total }))}</p>
        <div class="stats"><div><b>+${R.gain}</b><span>${esc(t("points"))}</span></div><div><b>+${R.bonus}</b><span>${esc(t("bonusJour"))}</span></div><div><b>${profil.points}</b><span>${esc(t("total"))}</span></div></div>
        ${carteRevision(R.a)}
        <button class="btn gold large" data-act="route" data-c="${R.a}">${esc(t("retourRoute"))}</button></div>`;
    }
    const e = ETAPES.find((x) => x.num === R.n.etape), ok = R.note >= REGLES.moyenne, k = nbEtoiles(R.note);
    const suiv = R.suivantNiv, eSuiv = suiv && ETAPES.find((x) => x.num === suiv.etape);
    let principal;
    if (!ok) principal = `<button class="btn gold large" data-act="jouer" data-n="${R.n.niveau}">${esc(t("reessayer"))}</button>`;
    // Étape terminée pour la première fois : le voyage vers la ville suivante (ou la bibliothèque)
    else if (!suiv) principal = routeFinie(R.a) ? `<button class="btn gold large" data-act="${R.nouvelle ? "voyage" : "biblio"}">${esc(t("entrer"))}</button>` : `<button class="btn gold large" data-act="route" data-c="${R.a}">${esc(t("retourRoute"))}</button>`;
    else if (eSuiv.num !== e.num) principal = `<button class="btn gold large" data-act="${R.nouvelle ? "voyage" : "jouer"}" data-n="${suiv.niveau}">${esc(t("continuerVers", { ville: ville(eSuiv, R.a) }))}</button>`;
    // Niveau réussi pour la première fois : on retourne voir le véhicule avancer sur la route
    else principal = `<button class="btn gold large" data-act="${avance ? "route" : "jouer"}" data-c="${R.a}" data-n="${suiv.niveau}">${esc(t("niveauSuivant"))}</button>`;
    const nbRev = aRevoir(R.a).length;
    return `<div class="res-haut" style="background:${e.couleur};color:${e.encre}">
        ${ok ? `<svg class="confetti" aria-hidden="true" viewBox="0 0 390 300" preserveAspectRatio="none"><rect x="40" y="40" width="10" height="5" rx="2" fill="#f2b705"/><rect x="320" y="60" width="10" height="5" rx="2" fill="#fffaf0"/><circle cx="80" cy="150" r="4" fill="#fffaf0"/><circle cx="300" cy="170" r="5" fill="#f2b705"/><rect x="345" y="130" width="10" height="5" rx="2" fill="#f2b705"/><rect x="25" y="205" width="10" height="5" rx="2" fill="#fffaf0"/></svg>` : ""}
        <div class="ligne"><span style="font-size:13px;opacity:.85">${esc(t("etapeN", { n: e.num, ville: ville(e, R.a) }))} · ${esc(titreNiveau(R.n))}</span>
          <button class="icone" style="background:#ffffff26;color:inherit" data-act="route" data-c="${R.a}" aria-label="${esc(t("retourRoute"))}">${ICONES.fermer}</button></div>
        <div class="centre">
          <div class="etoiles" aria-label="${k}/3">${"★".repeat(k)}<span class="vide">${"★".repeat(3 - k)}</span></div>
          <div class="note-rond"><b>${R.note}</b><span>${esc(t("sur20"))}</span></div>
          <h1>${esc(ok ? t("moyenneOk") : t("moyenneKo"))}</h1>
          <p>${esc(t("detailNote", { b: R.bonnes, m: REGLES.moyenne }))}</p>
        </div>
      </div>
      <div class="corps">
        <div class="stats"><div><b style="color:${e.num === 1 ? "#8a5a12" : e.couleur}">+${R.gain}</b><span>${esc(t("points"))}</span></div><div><b style="color:${e.num === 1 ? "#8a5a12" : e.couleur}">+${R.bonus}</b><span>${esc(t("bonusJour"))}</span></div><div><b>${profil.points}</b><span>${esc(t("total"))}</span></div></div>
        ${R.nouvelle ? `<button class="carte-attest" data-act="attest" data-e="${e.num}">
            <svg aria-hidden="true" width="52" height="60" viewBox="0 0 52 60"><rect x="2" y="2" width="48" height="40" rx="6" fill="${e.couleur}"/><rect x="8" y="9" width="36" height="4" rx="2" fill="#fffaf0"/><rect x="12" y="17" width="28" height="3" rx="1.5" fill="#fffaf0aa"/><rect x="12" y="24" width="22" height="3" rx="1.5" fill="#fffaf0aa"/><circle cx="26" cy="44" r="10" fill="#f2b705"/><path d="M20 52l-3 8 9-4 9 4-3-8" fill="#d9a441"/></svg>
            <span style="flex:1"><small style="font-weight:600;color:var(--mute)">${esc(t("etapeFinie", { n: e.num }))}</small><br><b>${esc(t("attestPrete", { ville: ville(e, R.a) }))}</b><br><small style="color:var(--mute)">${esc(t("voirAttest"))} →</small></span>
          </button>` : ""}
        ${principal}
        <div class="deux">
          <button class="btn ghost" data-act="revoir"${nbRev ? "" : " disabled"}>${ICONES.revoir}${esc(t("reviserN", { n: nbRev }))}</button>
          <button class="btn wa" data-act="partager">${ICONES.partage}${esc(t("partager"))}</button>
        </div>
        <button class="lien-discret" style="border:0;background:none" data-act="revoirMots" data-n="${R.n.niveau}">${esc(t("revoirMots"))}</button>
        <button class="lien-discret" style="border:0;background:none" data-act="route" data-c="${R.a}">${esc(t("retourRoute"))}</button>
      </div>`;
  }

  // --- 6.6 L'attestation : une image dessinée avec <canvas> ---
  let attestation = null, retourAttest = "route";
  function dessinerAttestation(x) {
    // L'attestation d'ambassadeur : dorée, avec une étoile au lieu du numéro d'étape
    const e = x.etape === "amb" ? { num: "★", couleur: "#c8961a", encre: "#ffffff" } : ETAPES.find((s) => s.num === x.etape);
    const c = document.createElement("canvas"); c.width = 1200; c.height = 850;
    const g = c.getContext("2d");
    const police = (taille, gras) => `${gras ? "700 " : ""}${taille}px "Noto Naskh Arabic", system-ui, sans-serif`;
    g.fillStyle = "#f2e7cf"; g.fillRect(0, 0, 1200, 850);
    g.strokeStyle = e.couleur; g.lineWidth = 28; g.strokeRect(14, 14, 1172, 822);
    g.strokeStyle = "#f2b705"; g.lineWidth = 4; g.strokeRect(46, 46, 1108, 758);
    g.fillStyle = e.couleur; g.beginPath(); g.arc(600, 150, 62, 0, Math.PI * 2); g.fill();
    g.fillStyle = e.encre; g.font = police(64, true); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(e.num), 600, 154);
    g.direction = LANGUE_UI === "ar" ? "rtl" : "ltr";
    g.fillStyle = "#1f2d6b"; g.font = police(54, true); g.fillText(t(x.etape === "amb" ? "attestAmbTitre" : "attestTitre"), 600, 285);
    g.fillStyle = "#1a1d38"; g.font = police(76, true); g.fillText(profil.prenom || t("apprenant"), 600, 400);
    g.fillStyle = "#3a3550"; g.font = police(38);
    if (x.etape === "amb") { g.fillText(t("attestAmbCorps"), 600, 490); g.fillText(t("ambassadeurDe", { langue: nomDans(x.apprend) }), 600, 545); }
    else { g.fillText(t("attestCorps", { n: e.num, ville: ville(e, x.apprend) }), 600, 490); g.fillText(t("attestLangue", { langue: nomL(x.apprend) }), 600, 545); }
    g.font = police(30); g.fillStyle = "#5f5a6e"; g.fillText(t("attestDate", { date: x.date.split("-").reverse().join("/") }), 600, 610);
    g.fillStyle = "#1f2d6b"; g.font = police(40, true); g.fillText("Lawh · اللَّوْح", 600, 720);
    g.font = police(24); g.fillStyle = "#5f5a6e"; g.fillText(t("sousTitre"), 600, 765);
    return c;
  }
  function ecranAttestation() {
    const c = dessinerAttestation(attestation);
    const url = c.toDataURL("image/png");
    const nom = `lawh-attestation-etape${attestation.etape}-${attestation.apprend}.png`;
    return `<div class="corps" style="padding-top:calc(14px + env(safe-area-inset-top))">
      <div class="qhead"><button class="icone" style="background:var(--card);color:var(--ink);border:1px solid var(--line)" data-act="fermerAttest" aria-label="${esc(t("retour"))}">${ICONES.retour}</button><strong>${esc(t("attestation"))}</strong></div>
      <img class="attest-img" src="${url}" alt="${esc(t("attestTitre"))}">
      <a class="btn gold large" href="${url}" download="${nom}">${esc(t("telecharger"))}</a>
      <button class="btn wa large" data-act="partagerAttest">${ICONES.partage}${esc(t("partager"))}</button>
    </div>`;
  }

  // --- 6.7 La bibliothèque de Chinguetti (l'Espace avancé) ---
  /* La bibliothèque de Chinguetti.
     Chaque étape terminée ouvre une étagère : une histoire à lire et un dialogue à jouer.
     À la fin du voyage, l'espace Ambassadeur s'ouvre.
     Les progrès sont gardés dans profil.biblio["fr>en"] = { h1: { score: 3 }, d1: { fait: true } } */
  const remplir = (s) => String(s || "").replace(/\{prenom\}/g, profil.prenom || "Ahmed");
  const lig = (l, code) => remplir(l[code]);
  const pronL = (l, code) => (code === "zh" ? remplir(l.zh_prononciation) : "");
  // Un livre est lisible si toutes ses lignes existent dans les deux langues
  const lisible = (g, a) => g.lignes.every((l) => l[parle()] && l[a]);
  const titreDe = (g) => g.lignes.find((l) => l.type === "titre");
  const progres = (a) => { profil.biblio = profil.biblio || {}; return (profil.biblio[cle(a)] = profil.biblio[cle(a)] || {}); };
  const etagereOuverte = (a, e) => etapeFinie(a, e);
  const biblioOuverte = (a) => ETAPES.some((e) => etagereOuverte(a, e));

  // Une récompense : la première réussite d'un livre ou d'un dialogue rapporte des points
  function recompenser(a, id, info) {
    const p = progres(a), premiere = !p[id] || (info.score != null && !(p[id].score >= 2) && info.score >= 2);
    p[id] = Object.assign({}, p[id], info, info.score != null ? { score: Math.max(info.score, (p[id] || {}).score || 0) } : {});
    let gain = 0;
    if (premiere && (info.score == null || info.score >= 2)) { gain = REGLES.pointsLivre; gain += compterJournee(); profil.points += gain; }
    sauver();
    return gain;
  }

  function ecranBiblio() {
    const a = profil.apprend, fini = routeFinie(a), p = progres(a);
    const carte = (g, genre, e) => {
      const icone = genre === "h" ? ICONES.livre("#fff") : ICONES.bulles;
      if (!g || !lisible(g, a)) return `<div class="biblio-carte vide"><span class="carre">${icone}</span><span class="txt"><b>${esc(t(genre === "h" ? "uneHistoire" : "unDialogue"))}</b><small>${esc(t("bientot"))}</small></span></div>`;
      const ti = titreDe(g), ouvert = etagereOuverte(a, e), etat = p[g.id];
      const fait = etat && (genre === "d" ? etat.fait : etat.score >= 2);
      if (!ouvert) return `<div class="biblio-carte ferme"><span class="carre">${ICONES.cadenas}</span><span class="txt"><b>${esc(t(genre === "h" ? "uneHistoire" : "unDialogue"))}</b><small>${esc(t("finirEtape", { n: e.num }))}</small></span></div>`;
      return `<button class="biblio-carte" data-act="${genre === "h" ? "lireHistoire" : "jouerDialogue"}" data-id="${g.id}">
          <span class="carre" style="background:${e.couleur};color:${e.encre}">${genre === "h" ? ICONES.livre(e.encre) : ICONES.bulles}</span>
          <span class="txt"><small>${esc(t(genre === "h" ? "uneHistoire" : "unDialogue"))}</small><b class="${classeL(a)}" dir="${dirL(a)}">${esc(lig(ti, a))}</b><small>${esc(lig(ti, parle()))}</small></span>
          <span class="badge${fait ? " fait" : ""}">${fait ? "★" : esc(t(genre === "h" ? "lire" : "jouerD"))}</span></button>`;
    };
    const etageres = ETAPES.map((e) => `<section class="etagere">
        <h2 style="border-color:${e.couleur}"><span class="pastille" style="background:${e.couleur}"></span>${esc(t("etagereN", { n: e.num, ville: ville(e, a) }))}${etagereOuverte(a, e) ? "" : ICONES.cadenas}</h2>
        ${carte(HISTOIRES.find((g) => g.etape === e.num), "h", e)}
        ${carte(DIALOGUES.find((g) => g.etape === e.num), "d", e)}
      </section>`).join("");
    return `<header class="entete" style="background:var(--woodink)"><div class="ligne">
        <button class="icone" data-act="route" data-c="${a}" aria-label="${esc(t("retour"))}">${ICONES.retour}</button>
        <div class="titres"><div class="petit">${esc(nomL(a))}</div><div class="grand">${esc(t("biblio"))}</div></div></div></header>
      <div class="corps">
        <h1 class="titre-page">${esc(t(fini ? "biblioBienvenue" : "biblioEtageres"))}</h1>
        <p class="lead">${esc(t(fini ? "biblioIntroFin" : "biblioIntroEtageres"))}</p>
        ${etageres}
        <section class="etagere">
          <h2 style="border-color:var(--gold)"><span class="pastille" style="background:var(--gold)"></span>${esc(t("ambassadeur"))}${fini ? "" : ICONES.cadenas}</h2>
          ${fini ? `<div class="ambassadeur">
              <div class="amb-haut"><span class="medaille">${ICONES.etoile}</span><div><small>${esc(t("vousEtes"))}</small><b>${esc(t("ambassadeurDe", { langue: nomDans(a) }))}</b></div></div>
              <button class="btn gold" data-act="attestAmb">${esc(t("monAttestAmb"))}</button>
              <button class="btn wa" data-act="inviter">${ICONES.partage}${esc(t("inviterAmi"))}</button>
              <button class="btn ghost" data-act="nav" data-v="proposer">${esc(t("proposerMot"))}</button>
            </div>` : `<div class="biblio-carte ferme"><span class="carre">${ICONES.etoile}</span><span class="txt"><small>${esc(t("ambassadeurBloque"))}</small></span></div>`}
          <div class="biblio-carte vide"><span class="carre">${ICONES.bulles}</span><span class="txt"><b>${esc(t("tuteur"))}</b><small>${esc(t("bientot"))}</small></span></div>
        </section>
      </div>`;
  }

  // --- Lire une histoire ---
  let LH = null;   // { g, a, vues: phrases dont la traduction est affichée, mot: le mot touché, phase, q, bonnes, reponse, gain }
  // Le petit dictionnaire des mots appris : pour toucher un mot et voir sa traduction
  const normaliser = (s) => String(s).toLowerCase().replace(/[.,!?¿¡،؟。，！？；;:«»"“”'’()]/g, "").replace(/[ً-ْ]/g, "").trim();
  // Des petits mots qui ressemblent à un mot appris mais n'ont pas le même sens dans une phrase
  // (« un » article ≠ le nombre 1 ; 是 « être » ≠ « oui » ; en espagnol « quiero » = j'aime, « por la mañana » = le matin)
  const FAUX_AMIS = { fr: ["un"], zh: ["是"], es: ["quiero", "mañana"] };
  function traductionMot(motTouche, a) {
    const n = normaliser(motTouche); if (!n || (FAUX_AMIS[a] || []).includes(n)) return null;
    const p = parle(), avec = MOTS.filter((x) => x[a] && x[p]);
    if (a !== "ar") { const m = avec.find((x) => normaliser(x[a]) === n); return m ? m[p] : null; }
    // En arabe : on garde les voyelles (كُتُب « livres » ≠ كَتَبَ « il a écrit »), sauf la voyelle finale qui change avec la grammaire
    const arabe = (x) => String(x).replace(/[.,!?،؟«»"():]/g, "").replace(/\u0640/g, "").trim().replace(/[\u064B-\u0652]+$/, "");
    const mot = arabe(motTouche);
    // Le mot peut être collé à « et » (وَ), « avec/dans » (بِ) ou à l'article (الـ)
    const formes = [mot];
    ["وَال", "بِال", "لِل", "وَ", "بِ"].forEach((x) => { if (mot.startsWith(x) && mot.length > x.length + 2) formes.push(mot.slice(x.length)); });
    const sansAl = (x) => x.replace(/^ال/, "");
    const m = avec.find((x) => formes.includes(arabe(x[a])))                                   // d'abord la forme exacte
      || avec.find((x) => formes.some((f) => sansAl(f) === sansAl(arabe(x[a]))));               // puis sans l'article
    return m ? m[p] : null;
  }
  // Découper une phrase en mots qu'on peut toucher (le chinois se découpe par mots grâce à Intl.Segmenter)
  function motsDe(texte, code) {
    if (window.Intl && Intl.Segmenter) {
      return Array.from(new Intl.Segmenter(code, { granularity: "word" }).segment(texte), (x) => ({ t: x.segment, mot: x.isWordLike }));
    }
    return texte.split(/(\s+)/).map((x) => ({ t: x, mot: /\S/.test(x) }));
  }
  function ecranHistoire() {
    const { g, a } = LH, p = parle(), ti = titreDe(g), e = ETAPES.find((x) => x.num === g.etape);
    const tete = `<div class="qhead"><button class="icone" style="background:var(--card);color:var(--ink);border:1px solid var(--line)" data-act="nav" data-v="biblio" aria-label="${esc(t("retour"))}">${ICONES.retour}</button>
        <strong style="flex:1">${esc(lig(ti, p))}</strong></div>`;
    const phrases = g.lignes.filter((l) => l.type === "phrase");
    if (LH.phase === "lire") {
      const blocs = phrases.map((l, k) => {
        const mots = motsDe(lig(l, a), a).map((x, j) => x.mot && traductionMot(x.t, a)
          ? `<button class="mot-connu${LH.mot && LH.mot.k === k && LH.mot.j === j ? " actif" : ""}" data-act="motHistoire" data-k="${k}" data-j="${j}">${esc(x.t)}</button>` : esc(x.t)).join("");
        const motVu = LH.mot && LH.mot.k === k ? `<div class="mot-trad">${esc(LH.mot.texte)} → <b>${esc(LH.mot.trad)}</b></div>` : "";
        return `<div class="phrase-h">
            <div class="ligne-h"><p class="${classeL(a)}" dir="${dirL(a)}">${mots}</p>${boutonVoix(lig(l, a), a)}</div>
            ${pronL(l, a) ? `<div class="pron">${esc(pronL(l, a))}</div>` : ""}${motVu}
            ${LH.vues.has(k) ? `<div class="trad" dir="${dirL(p)}">${esc(lig(l, p))}</div>` : `<button class="lien-trad" data-act="tradPhrase" data-k="${k}">${esc(t("voirTraduction"))}</button>`}
          </div>`;
      }).join("");
      return `<div class="corps" style="padding-top:calc(14px + env(safe-area-inset-top))">${tete}
          <article class="histoire" style="border-color:${e.couleur}">
            <h1 class="${classeL(a)}" dir="${dirL(a)}">${esc(lig(ti, a))}</h1>
            <p class="astuce-lecture">${esc(t("astuceLecture"))}</p>
            ${blocs}
          </article>
          <button class="btn gold large" data-act="questionsHistoire">${esc(t("repondreQuestions"))}</button>
        </div>`;
    }
    const questions = questionsDe(g);
    if (LH.phase === "questions") {
      const Qh = questions[LH.q];
      const opts = LH.options.map((l, k) => {
        let cls = "opt" + (estRtl(a) ? " rtl" : "");
        if (LH.reponse != null) cls += l === Qh.bonne ? " ok" : k === LH.reponse ? " ko" : "";
        return `<button class="${cls}" data-act="repHistoire" data-k="${k}"${LH.reponse != null ? " disabled" : ""}><span class="k">${"ABC"[k]}</span><span class="t ${classeL(a)}" dir="${dirL(a)}">${esc(lig(l, a))}${pronL(l, a) ? `<small>${esc(pronL(l, a))}</small>` : ""}</span></button>`;
      }).join("");
      const fin = LH.q + 1 >= questions.length;
      return `<div class="corps" style="padding-top:calc(14px + env(safe-area-inset-top))">${tete}
          <div class="type-exo">${esc(t("questionN", { n: LH.q + 1, total: questions.length }))}</div>
          <div class="lawh"><div class="mot ${classeL(a)}" dir="${dirL(a)}" style="font-size:24px">${esc(lig(Qh.question, a))}</div>
            <div class="trad-q" dir="${dirL(p)}">${esc(lig(Qh.question, p))}</div></div>
          <div class="opts">${opts}</div>
          ${LH.reponse != null ? `<div class="fb"><span style="color:${LH.options[LH.reponse] === Qh.bonne ? "var(--green)" : "var(--red)"}">${esc(LH.options[LH.reponse] === Qh.bonne ? t("bienJoue") : t("faux", { r: lig(Qh.bonne, a) }))}</span>
            <button class="btn gold" data-act="suiteHistoire" id="suivant">${esc(fin ? t("voirNote") : t("suivant"))}</button></div>` : ""}
        </div>`;
    }
    // Fin de la lecture
    const reussi = LH.bonnes >= 2;
    return `<div class="corps" style="padding-top:calc(30px + env(safe-area-inset-top));text-align:center">
        <div class="medaille-fin" style="background:${reussi ? e.couleur : "var(--lock)"};color:${reussi ? e.encre : "var(--lockink)"}">${ICONES.livre(reussi ? e.encre : "#6f6758")}</div>
        <h1 class="titre-page">${esc(reussi ? t("livreLu") : t("livreRate"))}</h1>
        <p class="lead">${esc(t("bonnesSur", { b: LH.bonnes, n: questions.length }))}${LH.gain ? " · +" + LH.gain + " " + t("points") : ""}</p>
        ${reussi ? "" : `<button class="btn gold large" data-act="lireHistoire" data-id="${g.id}">${esc(t("relire"))}</button>`}
        <button class="btn ${reussi ? "gold large" : "ghost"}" data-act="nav" data-v="biblio">${esc(t("retourBiblio"))}</button>
      </div>`;
  }
  // Les questions d'une histoire : chaque « question » est suivie de sa bonne réponse et de ses mauvaises réponses
  function questionsDe(g) {
    const liste = [];
    g.lignes.forEach((l) => {
      if (l.type === "question") liste.push({ question: l, bonne: null, faux: [] });
      else if (l.type === "bonne" && liste.length) liste[liste.length - 1].bonne = l;
      else if (l.type === "faux" && liste.length) liste[liste.length - 1].faux.push(l);
    });
    return liste.filter((x) => x.bonne);
  }
  function preparerQuestion() { const Qh = questionsDe(LH.g)[LH.q]; LH.options = melanger([Qh.bonne].concat(Qh.faux)); LH.reponse = null; }

  // --- Jouer un dialogue : l'élève joue le rôle B et choisit sa réplique parmi 3 ---
  let DG = null;   // { g, a, i: la ligne suivante, choix: les 3 répliques proposées, faux: répliques déjà essayées, erreurs, vues, gain }
  const repliques = (g) => g.lignes.filter((l) => l.type === "A" || l.type === "B");
  function avancerDialogue() {
    const lignes = repliques(DG.g);
    // Les répliques de l'autre personnage s'affichent et se disent toutes seules
    while (DG.i < lignes.length && lignes[DG.i].type === "A") { DG.dites.push(DG.i); setTimeout(((txt) => () => parler(txt, DG.a))(lig(lignes[DG.i], DG.a)), 250); DG.i++; }
    if (DG.i >= lignes.length) { DG.fini = true; DG.gain = recompenser(DG.a, DG.g.id, { fait: true }); return; }
    // Les 2 mauvaises réponses : d'autres répliques de l'élève, dans ce dialogue ou dans un autre
    const bonne = lignes[DG.i];
    const autres = repliques(DG.g).filter((l) => l.type === "B" && lig(l, DG.a) !== lig(bonne, DG.a));
    const ailleurs = DIALOGUES.filter((x) => x !== DG.g).flatMap((x) => repliques(x)).filter((l) => l.type === "B" && l[DG.a]);
    const pieges = melanger(autres).concat(melanger(ailleurs)).filter((l, k, tout) => tout.findIndex((y) => lig(y, DG.a) === lig(l, DG.a)) === k).slice(0, 2);
    DG.choix = melanger([bonne].concat(pieges)); DG.faux = [];
  }
  function ecranDialogue() {
    const { g, a } = DG, p = parle(), lignes = repliques(g), ti = titreDe(g), e = ETAPES.find((x) => x.num === g.etape);
    const sit = g.lignes.find((l) => l.type === "situation"), role = g.lignes.find((l) => l.type === "role");
    const bulles = DG.dites.map((k) => {
      const l = lignes[k], moi = l.type === "B";
      return `<div class="bulle-dg ${moi ? "moi" : "autre"}">
          <small>${esc(moi ? t("vousRole") : lig(role, p))}</small>
          <div class="ligne-h"><p class="${classeL(a)}" dir="${dirL(a)}">${esc(lig(l, a))}</p>${boutonVoix(lig(l, a), a)}</div>
          ${pronL(l, a) ? `<div class="pron">${esc(pronL(l, a))}</div>` : ""}
          ${DG.vues.has(k) ? `<div class="trad" dir="${dirL(p)}">${esc(lig(l, p))}</div>` : `<button class="lien-trad" data-act="tradDialogue" data-k="${k}">${esc(t("voirTraduction"))}</button>`}
        </div>`;
    }).join("");
    const bas = DG.fini
      ? `<div class="fin-dialogue"><b>${esc(t("dialogueFini"))}</b><span>${esc(DG.erreurs ? t("dialogueErreurs", { n: DG.erreurs }) : t("dialogueParfait"))}${DG.gain ? " · +" + DG.gain + " " + t("points") : ""}</span>
          <div class="deux"><button class="btn ghost" data-act="jouerDialogue" data-id="${g.id}">${esc(t("rejouer"))}</button><button class="btn gold" data-act="nav" data-v="biblio">${esc(t("retourBiblio"))}</button></div></div>`
      : `<div class="choix-dg"><div class="type-exo">${esc(t("aVousDeRepondre"))}</div>
          <div class="opts">${DG.choix.map((l, k) => `<button class="opt${estRtl(a) ? " rtl" : ""}${DG.faux.includes(k) ? " ko" : ""}" data-act="repDialogue" data-k="${k}"${DG.faux.includes(k) ? " disabled" : ""}><span class="k">${"ABC"[k]}</span><span class="t ${classeL(a)}" dir="${dirL(a)}">${esc(lig(l, a))}${pronL(l, a) ? `<small>${esc(pronL(l, a))}</small>` : ""}</span></button>`).join("")}</div></div>`;
    return `<div class="corps" style="padding-top:calc(14px + env(safe-area-inset-top))">
        <div class="qhead"><button class="icone" style="background:var(--card);color:var(--ink);border:1px solid var(--line)" data-act="nav" data-v="biblio" aria-label="${esc(t("retour"))}">${ICONES.retour}</button>
          <strong style="flex:1">${esc(lig(ti, p))}</strong></div>
        <div class="situation" style="border-color:${e.couleur}">${esc(lig(sit, p))}</div>
        <div class="fil-dg">${bulles}</div>
        ${bas}
      </div>`;
  }

  // --- Ambassadeur : proposer un mot dans une langue nationale ---
  function ecranProposer() {
    const nat = CODES.filter((c) => LANGUES[c].groupe === "nationale" && c !== "ar");
    return `<div class="corps" style="padding-top:calc(14px + env(safe-area-inset-top))">
        <div class="qhead"><button class="icone" style="background:var(--card);color:var(--ink);border:1px solid var(--line)" data-act="nav" data-v="biblio" aria-label="${esc(t("retour"))}">${ICONES.retour}</button><strong>${esc(t("proposerMot"))}</strong></div>
        <p class="lead">${esc(t("proposerLead"))}</p>
        <section class="boite form-prop">
          <label>${esc(t("propLangue"))}<select id="propLangue">${nat.map((c) => `<option value="${c}">${esc(nomL(c))}</option>`).join("")}</select></label>
          <label>${esc(t("propMot", { langue: nomL(parle()) }))}<input id="propMot" maxlength="80"></label>
          <label>${esc(t("propTraduction"))}<input id="propTrad" maxlength="80"></label>
          <label>${esc(t("propExemple"))}<input id="propEx" maxlength="200"></label>
          <button class="btn gold large" data-act="envoyerMot">${esc(t("envoyer"))}</button>
          <p class="note-bas" id="propMsg"></p>
        </section>
      </div>`;
  }
  function envoyerMot() {
    const v = (id) => ($(id).value || "").trim();
    if (!v("propMot") || !v("propTrad")) { $("propMsg").textContent = t("propIncomplet"); return; }
    const texte = `Lawh · ${t("proposerMot")}\n${nomL(v("propLangue"))}\n${nomL(parle())} : ${v("propMot")}\n${nomL(v("propLangue"))} : ${v("propTrad")}${v("propEx") ? "\n" + t("propExemple") + " : " + v("propEx") : ""}\n— ${profil.prenom || t("apprenant")}`;
    if (CFG.CONTACT_WHATSAPP) window.open(`https://wa.me/${CFG.CONTACT_WHATSAPP}?text=${encodeURIComponent(texte)}`, "_blank");
    else if (CFG.CONTACT_EMAIL) location.href = `mailto:${CFG.CONTACT_EMAIL}?subject=${encodeURIComponent("Lawh · " + t("proposerMot"))}&body=${encodeURIComponent(texte)}`;
    else partager(texte);
    ["propMot", "propTrad", "propEx"].forEach((id) => { $(id).value = ""; });
    $("propMsg").textContent = t("propMerci");
  }

  // --- 6.8 Mon parcours (profil et réglages) ---
  let confirmerEffacement = false;
  function ecranParcours() {
    const noms = { fr: "Français", ar: "العربية", en: "English", es: "Español" };
    return `<header class="entete"><div class="ligne"><div class="titres"><div class="grand">${esc(t("parcoursTitre"))}</div><div class="petit">${esc(profil.prenom || t("apprenant"))}</div></div></div></header>
      <div class="corps">
        <div class="stats"><div><b>${profil.points}</b><span>${esc(t("statPoints"))}</span></div><div><b>${serie()}</b><span>${esc(t("statSerie"))}</span></div><div><b>${profil.attestations.length}</b><span>${esc(t("statAttest"))}</span></div></div>
        <section class="boite"><h2>${esc(t("mesAttest"))}</h2>
          ${profil.attestations.length ? `<div class="liste-attest">${profil.attestations.map((x, i) => { const e = ETAPES.find((s) => s.num === x.etape); return `<button data-act="voirAttest" data-i="${i}"><span class="pastille" style="background:${e.couleur}"></span><span style="flex:1"><b>${esc(t("etapeN", { n: e.num, ville: ville(e, x.apprend) }))}</b><br><small>${esc(nomL(x.apprend))} · ${esc(x.date.split("-").reverse().join("/"))}</small></span></button>`; }).join("")}</div>` : `<p class="note-bas">${esc(t("aucuneAttest"))}</p>`}
        </section>
        <section class="boite"><h2>${esc(t("langueApp"))}</h2>
          <div class="chips-ui">${LANGUES_INTERFACE.map((c) => `<button data-act="changerUI" data-c="${c}" aria-pressed="${profil.langue === c}"${c === "ar" ? ' class="ar"' : ""}>${noms[c]}</button>`).join("")}</div>
        </section>
        <section class="boite"><h2>${esc(t("prenom"))}</h2>
          <input id="prenom2" maxlength="40" value="${esc(profil.prenom)}" aria-label="${esc(t("prenom"))}">
          <button class="btn" data-act="sauverPrenom" id="btnPrenom">${esc(t("enregistrer"))}</button>
        </section>
        <button class="btn ghost" data-act="effacer" style="color:var(--red)">${esc(confirmerEffacement ? t("confirmerEffacer") : t("effacer"))}</button>
        <a class="lien-discret" href="politique-confidentialite.html">${esc(t("confidentialite"))}</a>
      </div>`;
  }

  // --- 6.9 Traduire ---
  let trDe = null, trVers = null, dernierTexte = "", sortie = { texte: "", code: "fr", badge: "", vide: true };
  function ecranTraduire() {
    trDe = trDe || parle(); trVers = trVers || (profil.apprend && profil.apprend !== trDe ? profil.apprend : CODES.find((c) => c !== trDe));
    const options = (sel) => CODES.map((c) => `<option value="${c}"${c === sel ? " selected" : ""}>${esc(nomL(c))}</option>`).join("");
    const exemples = MOTS.filter((m) => m[trDe] && m.niveau >= 8).slice(0, 3);
    return `<header class="entete"><div class="ligne"><div class="titres"><div class="grand">${esc(t("traduireTitre"))}</div><div class="petit">${esc(navigator.onLine ? t("enLigne") : t("horsLigne"))}</div></div></div></header>
      <div class="corps">
        <p class="lead">${esc(t("traduireLead"))}</p>
        <div class="dirs">
          <label class="sel">${esc(t("de"))}<select id="trDe">${options(trDe)}</select></label>
          <button class="btn ghost" data-act="inverser" aria-label="⇄" style="min-width:48px">⇄</button>
          <label class="sel">${esc(t("vers"))}<select id="trVers">${options(trVers)}</select></label>
        </div>
        <textarea id="src" class="${classeL(trDe)}" dir="${LANGUES[trDe].dir}" aria-label="${esc(t("traduireTitre"))}">${esc(dernierTexte)}</textarea>
        <div class="chips">${exemples.map((m) => `<button class="chip ${classeL(trDe)}" data-act="exemple">${esc(m[trDe])}</button>`).join("")}</div>
        <div class="deux"><button class="btn gold" data-act="traduire" id="go">${esc(t("btnTraduire"))}</button><button class="btn ghost" data-act="copier" id="copier">${esc(t("copier"))}</button></div>
        ${peutParler(trVers) ? `<button class="btn ghost" data-act="ecouterTrad">${ICONES.haut_parleur}${esc(t("ecouter"))}</button>` : ""}
        <div class="out${sortie.vide ? " vide" : ""}${!sortie.vide && estRtl(sortie.code) ? " rtl" : ""} ${sortie.vide ? "" : classeL(sortie.code)}" id="out" aria-live="polite">${esc(sortie.vide ? (sortie.texte || t("traductionIci")) : sortie.texte)}</div>
        ${sortie.badge ? `<p class="note-bas">${esc(sortie.badge)}</p>` : ""}
        <p class="note-bas">${esc(t("noteTrad"))}</p>
        ${zoneDocument()}
      </div>`;
  }

  // --- 6.10 Traduire un document (PDF, photo ou fichier texte) ---
  let doc = null;     // le document choisi : { nom, format, media, data, texte, apercu, pages }
  let docEtat = { message: "", erreur: false, enCours: false };
  let docSortie = ""; // la traduction reçue
  function zoneDocument() {
    return `<section class="boite">
      <h2>${esc(t("docTitre"))}</h2>
      <p class="note-bas">${esc(t("docLead", { max: REGLES.docPagesMax }))}</p>
      <div class="deux">
        <label class="btn ghost">${esc(t("docChoisir"))}<input type="file" id="docFichier" accept="application/pdf,image/*,.txt,text/plain" hidden></label>
        <label class="btn ghost">${esc(t("docPhoto"))}<input type="file" id="docPhoto" accept="image/*" capture="environment" hidden></label>
      </div>
      ${doc ? `<div class="doc-choisi">
          ${doc.apercu ? `<img src="${doc.apercu}" alt="">` : `<span class="doc-icone">${doc.format === "pdf" ? "PDF" : "TXT"}</span>`}
          <span class="txt"><b>${esc(doc.nom)}</b>${doc.pages ? `<small>${esc(t("docPages", { n: doc.pages }))}</small>` : ""}</span>
          <button class="btn ghost" data-act="docRetirer">${esc(t("docRetirer"))}</button>
        </div>
        <p class="note-bas">${esc(t("vers"))} : <b>${esc(nomL(trVers))}</b></p>
        <button class="btn gold large" data-act="docTraduire"${docEtat.enCours ? " disabled" : ""}>${esc(t("docTraduire"))}</button>` : ""}
      ${docEtat.message ? `<p class="${docEtat.erreur ? "err-doc" : "note-bas"}" aria-live="polite">${esc(docEtat.message)}</p>` : ""}
      ${docSortie ? `<div class="out ${estRtl(trVers) ? "rtl " : ""}${classeL(trVers)}">${esc(docSortie)}</div>
        <p class="note-bas">${esc(t("docAvert"))}</p>
        <div class="deux"><button class="btn ghost" data-act="docCopier">${esc(t("copier"))}</button><button class="btn ghost" data-act="docTelecharger">${esc(t("docTelecharger"))}</button></div>
        <button class="btn wa" data-act="docPartager">${ICONES.partage}${esc(t("partager"))}</button>` : ""}
    </section>`;
  }

  // Lire un fichier sous forme de « data URL » (texte qui contient le fichier en base64)
  const lireDataURL = (f) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(f); });

  // Réduire une photo à 1568 pixels de côté au plus, en JPEG : plus rapide à envoyer, moins de données mobiles
  async function compresserImage(f) {
    const url = await lireDataURL(f);
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const r = Math.min(1, 1568 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  }

  // Compter les pages d'un PDF : on cherche les mots « /Type /Page » dans le fichier (0 si on ne trouve pas)
  function compterPages(octets) {
    let s = "";
    for (let i = 0; i < octets.length; i += 8192) s += String.fromCharCode.apply(null, octets.subarray(i, i + 8192));
    return (s.match(/\/Type\s*\/Page(?!s)/g) || []).length;
  }

  // Préparer le document choisi par l'élève
  async function choisirDocument(f) {
    doc = null; docSortie = ""; docEtat = { message: "", erreur: false, enCours: false };
    const nom = f.name || "photo.jpg";
    try {
      if (f.type.startsWith("image/")) {
        const url = await compresserImage(f);
        doc = { nom, format: "image", media: "image/jpeg", data: url.split(",")[1], apercu: url };
      } else if (f.type === "application/pdf" || /\.pdf$/i.test(nom)) {
        if (f.size > REGLES.docTailleMaxMo * 1024 * 1024) throw t("docTropGros", { max: REGLES.docTailleMaxMo });
        const pages = compterPages(new Uint8Array(await f.arrayBuffer()));
        if (pages > REGLES.docPagesMax) throw t("docTropPages", { n: pages, max: REGLES.docPagesMax });
        doc = { nom, format: "pdf", media: "application/pdf", data: (await lireDataURL(f)).split(",")[1], pages };
      } else if (f.type === "text/plain" || /\.txt$/i.test(nom)) {
        doc = { nom, format: "texte", texte: (await f.text()).slice(0, REGLES.docTexteMax) };
      } else {
        throw /\.docx?$/i.test(nom) ? t("docWord") : t("docFormat");
      }
    } catch (e) {
      docEtat = { message: typeof e === "string" ? e : t("docFormat"), erreur: true, enCours: false };
    }
    afficher(true);
  }

  // Le nombre de documents traduits aujourd'hui sur ce téléphone
  const docsAujourdhui = () => { const q = lire("lawh-docs", {}); return q.date === aujourdhui() ? q.n : 0; };
  const compterDocument = () => ecrire("lawh-docs", { date: aujourdhui(), n: docsAujourdhui() + 1 });
  const messageDoc = (m) => { docEtat = { message: m, erreur: true, enCours: false }; afficher(true); };

  // Envoyer le document au serveur de traduction
  async function traduireDocument() {
    if (!doc) return;
    if (!CFG.TRANSLATE_URL) return messageDoc(t("docServeur"));
    if (!navigator.onLine) return messageDoc(t("docInternet"));
    if (docsAujourdhui() >= REGLES.docsParJour) return messageDoc(t("docQuota", { max: REGLES.docsParJour }));
    docEtat = { message: t("docEnCours"), erreur: false, enCours: true }; docSortie = ""; afficher(true);
    const ctrl = new AbortController(), minuteur = setTimeout(() => ctrl.abort(), 120000);
    try {
      const corps = { type: "document", format: doc.format, vers: trVers };
      if (doc.format === "texte") corps.texte = doc.texte; else { corps.media = doc.media; corps.data = doc.data; }
      const r = await fetch(CFG.TRANSLATE_URL, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal, body: JSON.stringify(corps) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.traduction) throw new Error(j.erreur || "erreur");
      compterDocument();
      if (j.traduction.trim() === "AUCUN_TEXTE") docEtat = { message: t("docAucunTexte"), erreur: true, enCours: false };
      else { docSortie = j.traduction; docEtat = { message: "", erreur: false, enCours: false }; }
    } catch (e) {
      docEtat = { message: t("echec"), erreur: true, enCours: false };
    } finally { clearTimeout(minuteur); }
    afficher(true);
  }

  // Télécharger la traduction dans un fichier .txt
  function telechargerTexte(texte, nomFichier) {
    const url = URL.createObjectURL(new Blob([texte], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = nomFichier;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const nomTraduction = () => (doc ? doc.nom.replace(/\.[^.]+$/, "") : "document") + "-" + trVers + ".txt";
  // Dictionnaire hors ligne : pour chaque langue, texte simplifié -> mot
  const simplifier = (s, code) => (estRtl(code)
    ? s.replace(/[ً-ْٰـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    : s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’]/g, "'")
  ).replace(/[؟?!¡¿.,،؛;:"«»()？，。！]/g, " ").replace(/\s+/g, " ").trim();
  const index = {};
  function construireIndex() {
    CODES.forEach((l) => {
      index[l] = new Map();
      MOTS.forEach((m) => {
        if (!m[l]) return;
        const sans = m[l].replace(/\([^)]*\)/g, "");
        [m[l], sans].concat(sans.split("/")).forEach((v) => { const k = simplifier(v, l); if (k && !index[l].has(k)) index[l].set(k, m); });
      });
    });
  }
  function horsLigne(txt) {
    const exact = index[trDe].get(simplifier(txt, trDe));
    if (exact) return exact[trVers] ? { texte: exact[trVers] + (pron(exact, trVers) ? "\n(" + pron(exact, trVers) + ")" : ""), exact: true } : null;
    const trouves = [], inconnus = [];
    simplifier(txt, trDe).split(" ").forEach((w) => { const m = index[trDe].get(w); if (m && m[trVers]) trouves.push(w + " → " + m[trVers]); else inconnus.push(w); });
    return trouves.length ? { texte: trouves.join("\n"), exact: false, inconnus } : null;
  }
  async function enLigne(txt) {
    const ctrl = new AbortController(), minuteur = setTimeout(() => ctrl.abort(), 25000);
    try {
      const r = await fetch(CFG.TRANSLATE_URL, { method: "POST", headers: { "Content-Type": "application/json" }, signal: ctrl.signal, body: JSON.stringify({ texte: txt, de: trDe, vers: trVers }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.traduction) throw new Error(j.erreur || "erreur");
      return j.traduction;
    } finally { clearTimeout(minuteur); }
  }
  async function traduire() {
    const txt = ($("src").value || "").trim(); dernierTexte = $("src").value; if (!txt) return;
    const off = horsLigne(txt);
    if (off && off.exact) { sortie = { texte: off.texte, code: trVers, badge: t("sourceDico"), vide: false }; return afficher(); }
    if (CFG.TRANSLATE_URL && navigator.onLine) {
      sortie = { texte: t("traductionEnCours"), vide: true, badge: "" }; afficher(); $("go").disabled = true;
      try {
        const r = await enLigne(txt);
        const prudence = ["has", "ff", "wo", "snk"].includes(trVers);
        sortie = { texte: r, code: trVers, badge: prudence ? t("sourceIAPrudence") : t("sourceIA"), vide: false }; return afficher();
      } catch (e) { /* on continue avec le dictionnaire */ }
    }
    if (off) sortie = { texte: off.texte, code: "fr", vide: false, badge: t("motsTrouves") + " " + (off.inconnus.length ? t("inconnus", { m: off.inconnus.join(", ") }) + " " : "") + t("connectez") };
    else sortie = { texte: navigator.onLine && CFG.TRANSLATE_URL ? t("echec") : t("pasDansDico"), vide: true, badge: "" };
    afficher();
  }

  /* ================= 7. AFFICHER ET RÉAGIR AUX CLICS ================= */
  // garderPosition = true : on redessine sans remonter en haut de l'écran
  function afficher(garderPosition) {
    LANGUE_UI = profil.langue || choixUI;
    document.documentElement.lang = LANGUE_UI;
    document.documentElement.dir = LANGUE_UI === "ar" ? "rtl" : "ltr";
    if (!profil.langue) vue = "bienvenue";
    const ecrans = { bienvenue: ecranBienvenue, accueil: ecranAccueil, route: ecranRoute, voyage: ecranVoyage, histoire: ecranHistoire, dialogue: ecranDialogue, proposer: ecranProposer, decouverte: ecranDecouverte, quiz: ecranQuiz, resultat: ecranResultat, attestation: ecranAttestation, biblio: ecranBiblio, parcours: ecranParcours, traduire: ecranTraduire };
    $("app").innerHTML = ecrans[vue]();
    // La barre du bas : visible partout sauf pendant le quiz et à la bienvenue
    $("nav").classList.toggle("hide", ["bienvenue", "decouverte", "quiz", "voyage", "histoire", "dialogue"].includes(vue));
    ["accueil", "traduire", "parcours"].forEach((v) => {
      $("nav-l-" + v).textContent = t(v === "accueil" ? "navApprendre" : v === "traduire" ? "navTraduire" : "navParcours");
      const actif = v === vue || (v === "accueil" && ["route", "resultat", "attestation", "biblio", "voyage", "histoire", "dialogue", "proposer"].includes(vue));
      if (actif) $("nav-" + v).setAttribute("aria-current", "page"); else $("nav-" + v).removeAttribute("aria-current");
    });
    if (vue === "traduire") {
      $("trDe").onchange = () => { trDe = $("trDe").value; if (trDe === trVers) trVers = CODES.find((c) => c !== trDe); dernierTexte = $("src").value; afficher(); };
      $("trVers").onchange = () => { trVers = $("trVers").value; if (trDe === trVers) trDe = CODES.find((c) => c !== trVers); dernierTexte = $("src").value; afficher(); };
    }
    if (!garderPosition) window.scrollTo(0, 0);
    finirAnimation = null;
    // Les animations de récompense
    if (vue === "route" && avance && avance.a === profil.apprend) animerRoute(); else if (vue === "route") avance = null;
    if (vue === "voyage") lancerVoyage();
    // Exercice « écouter » : on fait entendre le mot dès que la question s'affiche
    if (vue === "quiz" && !garderPosition) { const q = Q.questions[Q.i]; if (q.type === "ecoute" && !q.fini) setTimeout(() => parler(q.m[Q.a], Q.a), 300); }
  }

  async function partager(texte, fichier) {
    try {
      if (fichier && navigator.canShare && navigator.canShare({ files: [fichier] })) return await navigator.share({ files: [fichier], text: texte });
      if (navigator.share) return await navigator.share({ text: texte });
    } catch (e) { if (e && e.name === "AbortError") return; }
    window.open("https://wa.me/?text=" + encodeURIComponent(texte), "_blank");
  }

  document.addEventListener("click", (ev) => {
    // Pendant une animation, un toucher la termine tout de suite.
    // Sur l'écran de voyage, ce toucher sert seulement à passer ; sur la route, l'action du bouton se fait aussi.
    if (finirAnimation && !ev.target.closest("[data-act=finVoyage]")) { const voyage = vue === "voyage"; finirAnimation(); if (voyage) return; }
    const b = ev.target.closest("[data-act]"); if (!b) return;
    const act = b.dataset.act;
    if (act === "passerVoyage") return;
    if (act === "voyage") {
      const e = ETAPES.find((x) => x.num === R.n.etape), suiv = R.suivantNiv;
      V = { a: R.a, de: e, vers: suiv ? ETAPES.find((x) => x.num === suiv.etape) : null };
      vue = "voyage"; afficher(); return;
    }
    if (act === "finVoyage") { if (V.vers) { profil.apprend = V.a; vue = "route"; } else vue = "biblio"; afficher(); return; }
    if (act === "choixUI") { choixUI = b.dataset.c; LANGUE_UI = choixUI; const p = $("prenom").value; profil.prenom = p; afficher(); return; }
    if (act === "commencer") { profil.prenom = $("prenom").value.trim(); profil.langue = choixUI; if (profil.apprend === profil.langue) profil.apprend = null; sauver(); vue = "accueil"; afficher(); return; }
    if (act === "nav") { vue = b.dataset.v; confirmerEffacement = false; afficher(); return; }
    if (act === "apprendre" || act === "route") { profil.apprend = b.dataset.c; sauver(); vue = "route"; afficher(); return; }
    if (act === "mode") { mode = b.dataset.m; afficher(); return; }
    if (act === "jouer") {
      const a = profil.apprend, n = NIVEAUX.find((x) => x.niveau === +b.dataset.n);
      // Première fois : on découvre d'abord les mots. Ensuite : directement les exercices.
      if (!decouvert(a, n)) decouvrir(a, n); else demarrer(a, n, motsDuNiveau(n, a), false);
      return;
    }
    if (act === "revoirMots") { decouvrir(profil.apprend, NIVEAUX.find((x) => x.niveau === +b.dataset.n)); return; }
    if (act === "decPrec") { D.i--; afficher(); return; }
    if (act === "decSuiv") { D.i++; afficher(); return; }
    if (act === "decFin") { marquerDecouvert(D.a, D.n); demarrer(D.a, D.n, motsDuNiveau(D.n, D.a), false); return; }
    if (act === "revoir") { const a = profil.apprend, l = aRevoir(a).slice(0, REGLES.questions); if (l.length) demarrer(a, null, l, true); return; }
    if (act === "repondre") { repondre(+b.dataset.o); return; }
    if (act === "paire") { toucherPaire(b.dataset.cote, +b.dataset.i); return; }
    if (act === "tuile") { Q.questions[Q.i].saisie.push(+b.dataset.i); afficher(true); return; }
    if (act === "effacerTuile") { Q.questions[Q.i].saisie.pop(); afficher(true); return; }
    if (act === "retirerTuile") { Q.questions[Q.i].saisie.splice(+b.dataset.k, 1); afficher(true); return; }
    if (act === "verifier") { verifier(); return; }
    if (act === "direLent") { const q = Q.questions[Q.i]; parler(q.m[Q.a], Q.a, 0.5); return; }
    if (act === "sansSon") { const q = Q.questions[Q.i]; Q.questions[Q.i] = creerQuestion("choix", q.m, Q.a, Q.n, Q.liste); afficher(true); return; }
    if (act === "suivant") { suivant(); return; }
    if (act === "dire") { parler(b.dataset.t, b.dataset.l); return; }
    if (act === "partager") { partager(t("partageTexte", { note: R.note, langue: nomL(R.a) })); return; }
    if (act === "attest") { attestation = profil.attestations.find((x) => x.apprend === profil.apprend && x.parle === parle() && x.etape === +b.dataset.e); if (attestation) { retourAttest = vue; vue = "attestation"; afficher(); } return; }
    if (act === "voirAttest") { attestation = profil.attestations[+b.dataset.i]; retourAttest = vue; vue = "attestation"; afficher(); return; }
    if (act === "fermerAttest") { vue = retourAttest; afficher(); return; }
    if (act === "partagerAttest") {
      const e = ETAPES.find((s) => s.num === attestation.etape);
      dessinerAttestation(attestation).toBlob((blob) => partager(t("attestPrete", { ville: ville(e, attestation.apprend) }) + " · Lawh", blob ? new File([blob], "lawh-attestation.png", { type: "image/png" }) : null));
      return;
    }
    if (act === "biblio") { vue = "biblio"; afficher(); return; }
    if (act === "lireHistoire") { LH = { g: HISTOIRES.find((x) => x.id === b.dataset.id), a: profil.apprend, vues: new Set(), mot: null, phase: "lire", q: 0, bonnes: 0 }; vue = "histoire"; afficher(); return; }
    if (act === "tradPhrase") { LH.vues.add(+b.dataset.k); afficher(true); return; }
    if (act === "motHistoire") {
      const k = +b.dataset.k, j = +b.dataset.j, l = LH.g.lignes.filter((x) => x.type === "phrase")[k], m = motsDe(lig(l, LH.a), LH.a)[j];
      LH.mot = { k, j, texte: m.t, trad: traductionMot(m.t, LH.a) }; parler(m.t, LH.a); afficher(true); return;
    }
    if (act === "questionsHistoire") { LH.phase = "questions"; LH.q = 0; LH.bonnes = 0; preparerQuestion(); afficher(); return; }
    if (act === "repHistoire") {
      const Qh = questionsDe(LH.g)[LH.q]; LH.reponse = +b.dataset.k;
      if (LH.options[LH.reponse] === Qh.bonne) LH.bonnes++; else vibrer(120);
      afficher(true); if ($("suivant")) $("suivant").focus(); return;
    }
    if (act === "suiteHistoire") {
      LH.q++;
      if (LH.q < questionsDe(LH.g).length) { preparerQuestion(); afficher(); return; }
      LH.phase = "fin"; LH.gain = recompenser(LH.a, LH.g.id, { score: LH.bonnes }); afficher(); return;
    }
    if (act === "jouerDialogue") { DG = { g: DIALOGUES.find((x) => x.id === b.dataset.id), a: profil.apprend, i: 0, dites: [], vues: new Set(), erreurs: 0, fini: false, gain: 0 }; avancerDialogue(); vue = "dialogue"; afficher(); return; }
    if (act === "tradDialogue") { DG.vues.add(+b.dataset.k); afficher(true); return; }
    if (act === "repDialogue") {
      const k = +b.dataset.k, bonne = repliques(DG.g)[DG.i];
      if (DG.choix[k] !== bonne) { DG.faux.push(k); DG.erreurs++; vibrer(120); afficher(true); return; }
      parler(lig(bonne, DG.a), DG.a); DG.dites.push(DG.i); DG.i++; avancerDialogue(); afficher(true);
      window.scrollTo({ top: document.body.scrollHeight, behavior: reduit() ? "auto" : "smooth" }); return;
    }
    if (act === "attestAmb") { attestation = { etape: "amb", apprend: profil.apprend, parle: parle(), date: aujourdhui() }; retourAttest = vue; vue = "attestation"; afficher(); return; }
    if (act === "inviter") { partager(t("inviterTexte", { langue: nomDans(profil.apprend), url: location.origin + location.pathname })); return; }
    if (act === "envoyerMot") { envoyerMot(); return; }
    if (act === "changerUI") { profil.langue = b.dataset.c; if (profil.apprend === profil.langue) profil.apprend = null; trDe = trVers = null; sauver(); afficher(); return; }
    if (act === "sauverPrenom") { profil.prenom = $("prenom2").value.trim(); sauver(); b.textContent = t("enregistre"); return; }
    if (act === "effacer") {
      if (!confirmerEffacement) { confirmerEffacement = true; afficher(); return; }
      const langue = profil.langue, prenom = profil.prenom;
      profil = Object.assign({}, PROFIL_VIDE, { langue, prenom, serie: { n: 0, dernier: null }, jour: { date: null, fait: 0 }, attestations: [], boites: {} });
      notes = {}; confirmerEffacement = false; sauver(); vue = "accueil"; afficher(); return;
    }
    if (act === "inverser") { [trDe, trVers] = [trVers, trDe]; dernierTexte = sortie.vide ? $("src").value : sortie.texte.split("\n")[0]; sortie = { texte: "", vide: true, badge: "" }; afficher(); return; }
    if (act === "exemple") { $("src").value = b.textContent; traduire(); return; }
    if (act === "traduire") { traduire(); return; }
    if (act === "copier") { if (!sortie.vide) navigator.clipboard.writeText(sortie.texte).then(() => { b.textContent = t("copie"); }).catch(() => {}); return; }
    if (act === "ecouterTrad") { if (!sortie.vide) parler(sortie.texte.split("\n")[0], trVers); return; }
    // Les actions du document
    if (act === "docRetirer") { garderTexte(); doc = null; docSortie = ""; docEtat = { message: "", erreur: false, enCours: false }; afficher(true); return; }
    if (act === "docTraduire") { garderTexte(); traduireDocument(); return; }
    if (act === "docCopier") { navigator.clipboard.writeText(docSortie).then(() => { b.textContent = t("copie"); }).catch(() => {}); return; }
    if (act === "docTelecharger") { telechargerTexte(docSortie, nomTraduction()); return; }
    if (act === "docPartager") { partager(docSortie.slice(0, 3000), new File([docSortie], nomTraduction(), { type: "text/plain" })); return; }
  });

  // Quand l'élève a choisi un fichier ou pris une photo
  const garderTexte = () => { if ($("src")) dernierTexte = $("src").value; };
  document.addEventListener("change", (ev) => {
    if ((ev.target.id === "docFichier" || ev.target.id === "docPhoto") && ev.target.files[0]) { garderTexte(); choisirDocument(ev.target.files[0]); }
  });

  window.addEventListener("online", () => { if (vue === "traduire") afficher(true); });
  window.addEventListener("offline", () => { if (vue === "traduire") afficher(true); });

  /* ================= 8. DÉMARRAGE ================= */
  LANGUE_UI = profil.langue || "fr";
  chargerContenu()
    .then((c) => {
      MOTS = c.mots; NIVEAUX = c.niveaux; ASTUCES = c.astuces; HISTOIRES = c.histoires; DIALOGUES = c.dialogues; construireIndex();
      if (profil.langue) creerBoites();
      if (profil.apprend && !LANGUES[profil.apprend]) profil.apprend = null;
      vue = profil.langue ? "accueil" : "bienvenue";
      afficher();
    })
    .catch(() => { $("app").innerHTML = `<p class="err">${esc(t("erreurChargement"))}</p>`; });
  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
})();
