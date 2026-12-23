// Le catalogue des questions : chargé depuis la base, puis gardé sur le téléphone
// pour que l'entraînement fonctionne aussi sans connexion.
import { ref, get } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-database.js";
import { db } from "./firebase.js";
import { normaliserNiveau, normaliserMatiere } from "./matieres.js";

const CLE = "ligue_catalogue2";

// Séries de démonstration : elles disparaissent dès que tu as importé de vraies séries
const DEMO = {
  test_cg_01: {
    titre: "Culture générale · Démo 1",
    niveau: "bepc",
    matiere: "culture",
    ordre: 1,
    questions: [
      { q: "Quelle est la capitale du Burkina Faso ?", choix: ["Bobo-Dioulasso", "Ouagadougou", "Koudougou", "Banfora"], bonne: 1, expl: "Ouagadougou est la capitale du Burkina Faso." },
      { q: "Combien font 7 × 8 ?", choix: ["54", "56", "58", "64"], bonne: 1, expl: "7 × 8 = 56." },
      { q: "Quel fleuve traverse Niamey ?", choix: ["Le Niger", "Le Nil", "La Volta", "Le Congo"], bonne: 0, expl: "Niamey est sur le fleuve Niger." },
      { q: "Combien y a-t-il de continents ?", choix: ["5", "6", "7", "8"], bonne: 2, expl: "On compte généralement 7 continents." },
      { q: "Quel est le plus grand océan ?", choix: ["Atlantique", "Indien", "Arctique", "Pacifique"], bonne: 3, expl: "L'océan Pacifique est le plus grand." }
    ]
  },
  test_cg_02: {
    titre: "Culture générale · Démo 2",
    niveau: "bac",
    matiere: "culture",
    ordre: 2,
    questions: [
      { q: "Quelle est la monnaie du Burkina Faso ?", choix: ["Le franc CFA", "Le naira", "Le cedi", "Le dirham"], bonne: 0, expl: "Le franc CFA (XOF)." },
      { q: "Qui a écrit « Les Misérables » ?", choix: ["Zola", "Hugo", "Molière", "Balzac"], bonne: 1, expl: "Victor Hugo, en 1862." },
      { q: "Quel est le symbole chimique de l'eau ?", choix: ["CO2", "O2", "H2O", "NaCl"], bonne: 2, expl: "Deux atomes d'hydrogène, un d'oxygène." },
      { q: "En quelle année le Burkina Faso a-t-il pris ce nom ?", choix: ["1960", "1975", "1984", "1991"], bonne: 2, expl: "La Haute-Volta est devenue Burkina Faso en 1984." },
      { q: "Combien de côtés a un hexagone ?", choix: ["5", "6", "7", "8"], bonne: 1, expl: "Hexa = six." }
    ]
  }
};

function avecDelai(promesse, ms) {
  return Promise.race([
    promesse,
    new Promise(function (ok, ko) {
      setTimeout(function () {
        ko(new Error("hors ligne"));
      }, ms);
    })
  ]);
}

function lireCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CLE) || "null");
    return c && typeof c === "object" && c.sujets ? c : null;
  } catch (e) {
    return null;
  }
}

function ecrireCache(version, sujets) {
  try {
    localStorage.setItem(CLE, JSON.stringify({ version: version, sujets: sujets }));
  } catch (e) {
    // mémoire pleine : le catalogue sera simplement rechargé la prochaine fois
  }
}

function enTableau(v) {
  if (Array.isArray(v)) return v;
  if (!v || typeof v !== "object") return [];
  return Object.keys(v)
    .sort(function (a, b) {
      return Number(a) - Number(b);
    })
    .map(function (k) {
      return v[k];
    });
}

// Si le réseau manque, on utilise le catalogue gardé sur le téléphone
async function charger() {
  const cache = lireCache();
  let sujets = null;
  const hors = typeof navigator !== "undefined" && navigator.onLine === false;
  if (!hors) {
    try {
      const sv = await avecDelai(get(ref(db, "catalogue/version")), 6000);
      const version = sv.exists() ? sv.val() : 0;
      if (cache && cache.version === version) {
        sujets = cache.sujets;
      } else {
        const s = await avecDelai(get(ref(db, "sujets")), 20000);
        sujets = s.exists() ? s.val() : {};
        ecrireCache(version, sujets);
      }
    } catch (e) {
      // pas de réseau en réalité : on retombe sur la copie du téléphone
    }
  }
  if (!sujets && cache) sujets = cache.sujets;
  return sujets || {};
}

function construire(sujets) {
  return Object.keys(sujets)
    .map(function (id) {
      const s = sujets[id] || {};
      return {
        id: id,
        titre: s.titre || id,
        niveau: normaliserNiveau(s.niveau),
        matiere: normaliserMatiere(s.matiere),
        ordre: s.ordre || 0,
        questions: enTableau(s.questions)
      };
    })
    .filter(function (r) {
      return r.questions.length > 0;
    })
    .sort(function (a, b) {
      return a.ordre - b.ordre;
    });
}

function valide(q) {
  return !!q && typeof q.q === "string" && Array.isArray(q.choix) && q.choix.length >= 2 && typeof q.bonne === "number";
}

const reelles = construire(await charger());
export const ROUNDS = reelles.length > 0 ? reelles : construire(DEMO);

// Toutes les questions d'un niveau (et d'une matière) à plat. Les séries non classées n'apparaissent pas.
// index = position d'origine dans la série (utile pour les signalements et les corrections).
export function questionsPlates(niveau, matiere) {
  const res = [];
  ROUNDS.forEach(function (r) {
    if (!r.niveau || !r.matiere) return;
    if (niveau && r.niveau !== niveau) return;
    if (matiere && r.matiere !== matiere) return;
    r.questions.forEach(function (q, i) {
      if (!valide(q)) return;
      res.push(
        Object.assign({}, q, {
          id: r.id + "_" + i,
          rid: r.id,
          index: i,
          niveau: r.niveau,
          matiere: r.matiere
        })
      );
    });
  });
  return res;
}

// Les matières disponibles dans un niveau, avec le nombre de questions
export function matieresDuNiveau(niveau) {
  const compte = {};
  questionsPlates(niveau, null).forEach(function (q) {
    compte[q.matiere] = (compte[q.matiere] || 0) + 1;
  });
  return Object.keys(compte).map(function (id) {
    return { id: id, nb: compte[id] };
  });
}
