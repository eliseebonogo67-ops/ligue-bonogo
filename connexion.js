// Bandeau « hors connexion », écran « connexion requise » pour les parties en ligne,
// et envoi automatique des progrès faits hors connexion dès que le réseau revient.
import { ref, get } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-database.js";
import { enLigne, synchroniser, fileAttente } from "./horsligne.js";
import { authReel, db } from "./firebase.js";

// Ces pages ne fonctionnent qu'avec internet
const PAGES_EN_LIGNE = [
  "salon.html",
  "partie.html",
  "defi.html",
  "duel.html",
  "classement.html",
  "palmares.html",
  "admin.html",
  "abonnes.html"
];

// Nouvelle saison décidée par l'administrateur : le téléphone oublie ce qu'il gardait de l'ancienne
// (questions déjà vues, copie des pièces, actions en attente…) puis recharge la page une seule fois.
async function verifierSaison() {
  if (!enLigne()) return;
  try {
    const s = await Promise.race([
      get(ref(db, "config/saison")),
      new Promise(function (ok, ko) {
        setTimeout(function () {
          ko(new Error("hors ligne"));
        }, 6000);
      })
    ]);
    const n = s.exists() ? s.val() : 1;
    const vue = localStorage.getItem("ligue_saison_vue");
    if (vue === null) {
      localStorage.setItem("ligue_saison_vue", String(n));
      return;
    }
    if (Number(vue) === n) return;
    Object.keys(localStorage).forEach(function (k) {
      if (/^ligue_(historique|ratees|reuss_|file_|joueur_|duels_copie|rencontres_ok|pub)/.test(k)) {
        localStorage.removeItem(k);
      }
    });
    localStorage.setItem("ligue_saison_vue", String(n));
    window.location.reload();
  } catch (e) {
    // sans réseau : on verra la prochaine fois
  }
}

function nomPage() {
  return (window.location.pathname.split("/").pop() || "accueil.html").toLowerCase();
}

function creerBandeau() {
  const b = document.createElement("div");
  b.id = "bandeau-connexion";
  b.hidden = true;
  b.style.cssText =
    "position:fixed;top:0;left:0;right:0;z-index:9999;padding:5px 10px;text-align:center;" +
    "font:800 12px Roboto,Arial,sans-serif;color:#fff;background:#b03b4a;";
  document.body.appendChild(b);
  return b;
}

function afficherBarriere() {
  const f = document.createElement("div");
  f.style.cssText =
    "position:fixed;inset:0;z-index:10000;display:flex;flex-direction:column;align-items:center;justify-content:center;" +
    "gap:16px;padding:28px;text-align:center;color:#fff;background:#0b1250;font-family:Roboto,Arial,sans-serif;";
  const t = document.createElement("div");
  t.style.cssText = "font-size:46px;";
  t.textContent = "📶";
  const h = document.createElement("div");
  h.style.cssText = "font-size:22px;font-weight:900;";
  h.textContent = "Connexion requise";
  const p = document.createElement("div");
  p.style.cssText = "font-size:15px;line-height:1.5;color:#cfd6ff;max-width:320px;";
  p.textContent =
    "Les duels, les compétitions et les classements se jouent avec internet. L’entraînement, la boutique et tes duels passés restent disponibles sans connexion.";
  const a = document.createElement("a");
  a.href = "accueil.html";
  a.textContent = "Retour à l’accueil";
  a.style.cssText =
    "padding:14px 26px;border-radius:16px;background:linear-gradient(#ffd54a,#ffa800);color:#5a3a00;" +
    "font-weight:900;font-size:17px;text-decoration:none;";
  const r = document.createElement("a");
  r.href = window.location.href;
  r.textContent = "Réessayer";
  r.style.cssText = "color:#aab4ff;font-weight:800;font-size:15px;";
  f.appendChild(t);
  f.appendChild(h);
  f.appendChild(p);
  f.appendChild(a);
  f.appendChild(r);
  document.body.appendChild(f);
}

export function demarrerConnexion() {
  const exigee = PAGES_EN_LIGNE.indexOf(nomPage()) !== -1;
  if (exigee && navigator.onLine === false) afficherBarriere();

  const bandeau = creerBandeau();
  let message = "";
  let horsAvant = false;

  function maj() {
    const hors = !enLigne();
    if (hors) {
      bandeau.style.background = "#b03b4a";
      bandeau.textContent = exigee
        ? "📶 Connexion perdue : cette partie demande internet"
        : "📶 Hors connexion : tes progrès seront envoyés dès que tu seras connecté";
      bandeau.hidden = false;
    } else if (!message) {
      bandeau.hidden = true;
    }
    horsAvant = hors;
  }

  async function envoyer() {
    const u = authReel.currentUser;
    if (!u || !enLigne()) return;
    if (fileAttente(u.uid).length === 0) return;
    const r = await synchroniser(u.uid);
    if (r && r.fait > 0) {
      message = r.echecs.length
        ? "✓ Progrès envoyés (un achat a été refusé : solde insuffisant)"
        : "✓ Progrès envoyés";
      bandeau.style.background = "#2c9e12";
      bandeau.textContent = message;
      bandeau.hidden = false;
      setTimeout(function () {
        message = "";
        maj();
      }, 3500);
    }
  }

  window.addEventListener("online", function () {
    maj();
    setTimeout(envoyer, 1500);
  });
  window.addEventListener("offline", maj);
  setInterval(function () {
    maj();
    if (horsAvant === false) envoyer();
  }, 4000);
  maj();
  setTimeout(envoyer, 2000);
  setTimeout(verifierSaison, 1500);
}
