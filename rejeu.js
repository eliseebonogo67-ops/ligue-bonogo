// Rejeu des actions faites sans connexion (réponses d'entraînement, achats, choix d'objets)
// quand le réseau revient. Toutes les règles de récompense sont rejouées ici : une question ne rapporte
// qu'une fois, 50 pièces par jour au maximum, et un achat n'est accepté que si le solde le permet.

export const PLAFOND_JOUR = 50;
export const GRATUITS = { animal_etudiant: 1, theme_nuit: 1, titre_recrue: 1, cadre_aucun: 1 };

function copie(o) {
  return JSON.parse(JSON.stringify(o || {}));
}

// Une réponse faite hors connexion ne compte que si sa date est plausible (aujourd'hui ou les jours précédents proches)
function dateAcceptable(jour, maintenant) {
  if (typeof jour !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(jour)) return false;
  const t = Date.parse(jour + "T00:00:00Z");
  if (isNaN(t)) return false;
  return Math.abs(maintenant - t) <= 9 * 86400000;
}

// etat : { pieces, xp, jours, stats, boutique, equipe } tels qu'ils sont sur le serveur
// reussites : Set des questions déjà réussies sur le serveur
// file : les actions en attente, dans l'ordre
// Renvoie des « lots » d'écriture (la base limite ce qu'on peut modifier en une fois) et l'état final.
export function appliquerFile(uid, etatDepart, reussites, file, maintenant) {
  const horloge = typeof maintenant === "number" ? maintenant : Date.now();
  const base = "joueurs/" + uid + "/";
  const etat = {
    pieces: (etatDepart && etatDepart.pieces) || 0,
    xp: (etatDepart && etatDepart.xp) || 0,
    jours: copie(etatDepart && etatDepart.jours),
    stats: copie(etatDepart && etatDepart.stats),
    boutique: copie(etatDepart && etatDepart.boutique),
    equipe: copie(etatDepart && etatDepart.equipe)
  };
  const deja = new Set(reussites);
  const lots = [];
  const echecs = [];
  let maj = {};
  let xpLot = 0;
  let nb = 0;

  file.forEach(function (e, i) {
    if (e.t === "rep") {
      if (!dateAcceptable(e.jour, horloge)) {
        nb++;
        return;
      }
      const st = etat.stats[e.jour] || {};
      const bonnes = (st.bonnes || 0) + (e.juste ? 1 : 0);
      const repondues = (st.repondues || 0) + 1;
      const serie = Math.max(st.serie || 0, e.serie || 0);
      etat.stats[e.jour] = { bonnes: bonnes, repondues: repondues, serie: serie };
      maj[base + "stats/" + e.jour + "/repondues"] = repondues;
      if (e.juste) maj[base + "stats/" + e.jour + "/bonnes"] = bonnes;
      maj[base + "stats/" + e.jour + "/serie"] = serie;

      if (e.juste && !deja.has(e.qid)) {
        deja.add(e.qid);
        maj["reussites/" + uid + "/" + e.qid] = true;
        // 1re bonne réponse d'une série : pas de pièce ; dès la 2e bonne réponse d'affilée : 1 pièce chacune
        const g = (e.serie || 0) >= 2 ? 1 : 0;
        const gagne = etat.jours[e.jour] || 0;
        const credite = Math.min(g, Math.max(0, PLAFOND_JOUR - gagne));
        etat.xp += 2;
        xpLot += 2;
        maj[base + "xp"] = etat.xp;
        if (credite > 0) {
          etat.pieces += credite;
          etat.jours[e.jour] = gagne + credite;
          maj[base + "pieces"] = etat.pieces;
          maj[base + "jours/" + e.jour] = etat.jours[e.jour];
        }
      }
    } else if (e.t === "achat") {
      if (!etat.boutique[e.id]) {
        if (etat.pieces >= e.prix) {
          etat.pieces -= e.prix;
          etat.boutique[e.id] = true;
          maj[base + "pieces"] = etat.pieces;
          maj[base + "boutique/" + e.id] = true;
        } else {
          echecs.push(e.id);
        }
      }
    } else if (e.t === "eq") {
      if (GRATUITS[e.id] || etat.boutique[e.id]) {
        etat.equipe[e.cat] = e.id;
        maj[base + "equipe/" + e.cat] = e.id;
      }
    }

    nb++;
    if (nb >= 40 || xpLot >= 140) {
      lots.push({ maj: maj, jusqua: i + 1 });
      maj = {};
      xpLot = 0;
      nb = 0;
    }
  });
  if (nb > 0) lots.push({ maj: maj, jusqua: file.length });

  return { lots: lots, etat: etat, echecs: echecs };
}
