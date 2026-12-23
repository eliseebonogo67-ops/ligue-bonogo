// Utiliser l'application sans connexion : copie des données du joueur sur le téléphone, file d'attente des actions
// faites hors ligne (réponses d'entraînement, achats, objets équipés), envoi automatique au retour du réseau.
import { ref, get, update, onValue } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-database.js";
import { db } from "./firebase.js";
import { appliquerFile } from "./rejeu.js";

const CLE_JOUEUR = "ligue_joueur_";
const CLE_FILE = "ligue_file_";
const CLE_REUSSITES = "ligue_reuss_";

// ===== État de la connexion =====
let connecte = null;
const debut = Date.now();
try {
  onValue(ref(db, ".info/connected"), function (snap) {
    connecte = snap.val() === true;
  });
} catch (e) {
  // sans importance
}

// En ligne = le téléphone a du réseau ET la base répond (on laisse 8 s au démarrage pour se connecter)
export function enLigne() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  if (connecte === false && Date.now() - debut > 8000) return false;
  return true;
}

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

function lire(cle, defaut) {
  try {
    const t = localStorage.getItem(cle);
    return t ? JSON.parse(t) : defaut;
  } catch (e) {
    return defaut;
  }
}

function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
  } catch (e) {
    // mémoire pleine : on continue sans copie locale
  }
}

// ===== Copie locale des données du joueur =====
export function lireCache(uid) {
  return lire(CLE_JOUEUR + uid, null);
}

export function ecrireCache(uid, v) {
  ecrire(CLE_JOUEUR + uid, v);
}

// Questions déjà réussies : connues du téléphone, même sans connexion
export function lireReussites(uid) {
  return new Set(lire(CLE_REUSSITES + uid, []));
}

export function ecrireReussites(uid, ensemble) {
  ecrire(CLE_REUSSITES + uid, Array.from(ensemble));
}

// ===== File d'attente =====
export function fileAttente(uid) {
  const f = lire(CLE_FILE + uid, []);
  return Array.isArray(f) ? f : [];
}

function ecrireFile(uid, f) {
  ecrire(CLE_FILE + uid, f);
}

export function enfiler(uid, evenement) {
  const f = fileAttente(uid);
  f.push(Object.assign({ ts: Date.now() }, evenement));
  ecrireFile(uid, f);
}

// Envoie ce qui a été fait hors connexion. Les récompenses et les achats sont recalculés avec les chiffres
// du serveur : on ne peut ni gagner deux fois la même question, ni dépasser 50 pièces par jour, ni acheter sans le solde.
let enCours = null;
export function synchroniser(uid) {
  if (enCours) return enCours;
  enCours = (async function () {
    const file = fileAttente(uid);
    if (file.length === 0) return { fait: 0, echecs: [] };
    try {
      const lectures = await avecDelai(
        Promise.all([get(ref(db, "joueurs/" + uid)), get(ref(db, "reussites/" + uid))]),
        10000
      );
      const v = lectures[0].exists() ? lectures[0].val() : {};
      const reussites = new Set(lectures[1].exists() ? Object.keys(lectures[1].val()) : []);
      const r = appliquerFile(uid, v, reussites, file);

      let precedent = 0;
      for (let k = 0; k < r.lots.length; k++) {
        await update(ref(db), r.lots[k].maj);
        const retire = r.lots[k].jusqua - precedent;
        precedent = r.lots[k].jusqua;
        ecrireFile(uid, fileAttente(uid).slice(retire));
      }

      // la copie locale redevient exactement celle du serveur
      const nouveau = Object.assign({}, v, {
        pieces: r.etat.pieces,
        xp: r.etat.xp,
        jours: r.etat.jours,
        stats: r.etat.stats,
        boutique: r.etat.boutique,
        equipe: r.etat.equipe
      });
      ecrireCache(uid, nouveau);
      const tous = new Set(reussites);
      file.forEach(function (e) {
        if (e.t === "rep" && e.juste) tous.add(e.qid);
      });
      ecrireReussites(uid, tous);
      return { fait: file.length, echecs: r.echecs };
    } catch (e) {
      return { fait: 0, echecs: [], erreur: e.code || e.message };
    }
  })();
  const fin = function () {
    enCours = null;
  };
  enCours.then(fin, fin);
  return enCours;
}

// Les données du joueur : depuis la base si on a du réseau, sinon depuis la copie du téléphone
export async function chargerJoueur(uid) {
  if (enLigne()) {
    try {
      if (fileAttente(uid).length > 0) await synchroniser(uid);
      const snap = await avecDelai(get(ref(db, "joueurs/" + uid)), 6000);
      const v = snap.exists() ? snap.val() : {};
      ecrireCache(uid, v);
      return { v: v, horsLigne: false };
    } catch (e) {
      // pas de réseau en réalité : on bascule sur la copie du téléphone
    }
  }
  const c = lireCache(uid);
  if (c) return { v: c, horsLigne: true };
  throw new Error("Première utilisation : ouvre l’application une fois avec internet.");
}
