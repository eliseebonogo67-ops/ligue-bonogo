// Service worker : permet d'ouvrir l'application sans connexion.
// Les fichiers du site sont toujours pris sur internet d'abord (donc toujours à jour) ;
// la copie du téléphone ne sert que lorsqu'il n'y a pas de réseau.
const CACHE = "ligue-v1";
const EXTERNES = ["www.gstatic.com", "cdnjs.cloudflare.com", "fonts.googleapis.com", "fonts.gstatic.com"];

const FICHIERS = [
  "accueil.html", "entrainement.html", "salon.html", "partie.html", "defi.html", "duel.html", "duels.html",
  "boutique.html", "profil.html", "classement.html", "palmares.html", "compte.html", "abonnement.html",
  "confidentialite.html", "conditions.html", "suppression.html",
  "theme.css",
  "firebase.js", "sons.js", "horloge.js", "outils.js", "matieres.js", "rounds.js", "tirage.js", "formules.js",
  "formulesauto.js", "profil.js", "progression.js", "abonnement.js", "presence.js", "connexion.js", "horsligne.js",
  "rejeu.js", "moteurduel.js", "duel.js", "script.js", "signalement.js", "salon.js", "partie.js", "partiemoteur.js",
  "cycles.js",
  "av_edison.png", "av_darwin.png", "av_diop.png", "av_galilee.png", "av_newton.png", "av_einstein.png",
  "av_hampate.png", "av_curie.png", "av_imhotep.png", "av_sankara.png"
];

const EXTERNES_A_GARDER = [
  "https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js",
  "https://www.gstatic.com/firebasejs/13.0.0/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/13.0.0/firebase-database.js",
  "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/contrib/mhchem.min.js"
];

function avecDelai(promesse, ms) {
  return Promise.race([
    promesse,
    new Promise(function (ok, ko) {
      setTimeout(function () {
        ko(new Error("délai dépassé"));
      }, ms);
    })
  ]);
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    (async function () {
      const cache = await caches.open(CACHE);
      const base = self.registration.scope;
      const urls = FICHIERS.map(function (f) {
        return base + f;
      }).concat(EXTERNES_A_GARDER);
      await Promise.all(
        urls.map(async function (u) {
          try {
            const rep = await fetch(u, { cache: "reload" });
            if (rep && rep.ok) {
              const url = new URL(u);
              const cle = url.origin === self.location.origin ? url.origin + url.pathname : u;
              await cache.put(cle, rep);
            }
          } catch (e) {
            // un fichier absent ne doit pas empêcher l'installation
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    (async function () {
      const noms = await caches.keys();
      await Promise.all(
        noms
          .filter(function (n) {
            return n !== CACHE;
          })
          .map(function (n) {
            return caches.delete(n);
          })
      );
      await self.clients.claim();
    })()
  );
});

async function reseauDabord(req, url) {
  const cle = url.origin + url.pathname;
  const cache = await caches.open(CACHE);
  try {
    const rep = await avecDelai(fetch(req), 8000);
    if (rep && rep.ok) cache.put(cle, rep.clone());
    return rep;
  } catch (e) {
    const memo = await cache.match(cle);
    if (memo) return memo;
    return new Response("Hors connexion", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}

async function cacheDabord(req) {
  const cache = await caches.open(CACHE);
  const memo = await cache.match(req.url);
  if (memo) return memo;
  try {
    const rep = await fetch(req);
    if (rep && rep.ok) cache.put(req.url, rep.clone());
    return rep;
  } catch (e) {
    return new Response("", { status: 504 });
  }
}

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.endsWith("/sw.js")) return;
  const memeOrigine = url.origin === self.location.origin;
  const externe = EXTERNES.indexOf(url.hostname) !== -1;
  // Firebase (base de données, comptes) n'est jamais intercepté
  if (!memeOrigine && !externe) return;
  event.respondWith(memeOrigine ? reseauDabord(req, url) : cacheDabord(req));
});
