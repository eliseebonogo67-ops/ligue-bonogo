// Présence : chaque joueur connecté s'inscrit dans « presence » ; l'inscription disparaît toute seule
// quand il ferme l'application ou perd la connexion. L'administrateur compte les inscrits en direct.
import { ref, set, onValue, onDisconnect, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-database.js";
import { db, authReel } from "./firebase.js";

export function demarrerPresence() {
  const u = authReel.currentUser;
  if (!u) return;
  const page =
    (window.location.pathname.split("/").pop() || "accueil")
      .replace(/\.html$/i, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 30) || "accueil";
  const maPresence = ref(db, "presence/" + u.uid);

  onValue(ref(db, ".info/connected"), function (snap) {
    if (snap.val() !== true) return;
    onDisconnect(maPresence)
      .remove()
      .then(function () {
        return set(maPresence, { t: serverTimestamp(), p: page });
      })
      .catch(function () {
        // la présence n'est pas indispensable au jeu
      });
  });
      }
