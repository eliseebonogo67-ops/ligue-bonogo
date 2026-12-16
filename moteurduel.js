// Moteur du duel : planning des questions, résultats, et résultat final d'un duel terminé.
// Utilisé par l'écran du duel et par « Mes duels » (pour compter les victoires de la même façon des deux côtés).
import { questionParId } from "./tirage.js";

const DUREE_CULTURE_S = 30;
const DUREE_CALCUL_S = 45;
const PAUSE_DEBUT_MS = 6000;
const TOLERANCE_MS = 1500;
const REVEAL_MS = 4000;
const AVANCE_MS = 700; // petite pause avant le résultat quand les deux joueurs ont répondu

// Maths et Physique-Chimie demandent plus de temps (calculs)
function dureeQuestionMs(q) {
  const calcul = q.matiere === "maths" || q.matiere === "pc";
  return (calcul ? DUREE_CALCUL_S : DUREE_CULTURE_S) * 1000;
}

function reponseValide(rep, p) {
  if (!rep) return null;
  if (rep.t < p.debut - TOLERANCE_MS) return null;
  if (rep.t > p.fin + TOLERANCE_MS) return null;
  return rep;
}

// Le planning dépend des réponses : si les deux joueurs ont répondu avant la fin du chrono,
// le résultat arrive tout de suite et la question suivante démarre plus tôt.
export function planning(donnees, rnd) {
  let debut = donnees.lanceLe + PAUSE_DEBUT_MS;
  return rnd.questions.map(function (q, i) {
    const fin = debut + dureeQuestionMs(q);
    const rq = (donnees.reponses && donnees.reponses["q" + i]) || {};
    const r1 = reponseValide(rq[donnees.j1], { debut: debut, fin: fin });
    const r2 = reponseValide(rq[donnees.j2], { debut: debut, fin: fin });
    let revele = fin + TOLERANCE_MS;
    if (r1 && r2) {
      revele = Math.min(revele, Math.max(debut + 500, Math.max(r1.t, r2.t) + AVANCE_MS));
    }
    const p = {
      debut: debut,
      fin: fin,
      revele: revele,
      suivante: revele + REVEAL_MS
    };
    debut = p.suivante;
    return p;
  });
}

// Chaque joueur est jugé seul : vert s'il a trouvé la bonne réponse dans le temps, rouge sinon
// (mauvaise réponse, pas de réponse, ou retour après la fin du chrono).
// Les deux joueurs peuvent donc être verts à la même question : la vitesse ne compte plus.
function resultatQuestion(q, rep1, rep2, p) {
  const r1 = reponseValide(rep1, p);
  const r2 = reponseValide(rep2, p);
  return {
    c1: r1 ? r1.c : null,
    c2: r2 ? r2.c : null,
    ok1: !!r1 && r1.c === q.bonne,
    ok2: !!r2 && r2.c === q.bonne
  };
}

export function calculer(rnd, donnees, now) {
  const plan = planning(donnees, rnd);
  const resultats = [];
  let v1 = 0;
  let v2 = 0;

  rnd.questions.forEach(function (q, i) {
    const p = plan[i];
    if (now < p.revele) {
      resultats.push(null);
      return;
    }
    const rq = (donnees.reponses && donnees.reponses["q" + i]) || {};
    const res = resultatQuestion(q, rq[donnees.j1], rq[donnees.j2], p);
    resultats.push(res);
    if (res.ok1) v1++;
    if (res.ok2) v2++;
  });

  return { plan: plan, resultats: resultats, v1: v1, v2: v2 };
}

export function tableau(v) {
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

// Résultat d'un duel terminé, recalculé à partir de ses réponses : personne ne peut tricher sur les scores
export function resultatDuelTermine(d) {
  if (!d || !d.j1 || !d.j2 || !d.qs || !d.lanceLe) return null;
  const questions = tableau(d.qs).map(function (id) {
    return questionParId(id);
  });
  if (
    questions.length !== 5 ||
    questions.some(function (q) {
      return !q;
    })
  ) {
    return null;
  }
  const calc = calculer({ id: "duel", questions: questions }, d, Infinity);
  return { j1: d.j1, j2: d.j2, v1: calc.v1, v2: calc.v2 };
}

// Clé commune aux deux adversaires : les deux téléphones écrivent et lisent au même endroit
export function cleRencontre(a, b) {
  return a < b ? a + "_" + b : b + "_" + a;
}
