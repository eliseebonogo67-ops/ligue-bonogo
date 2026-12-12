// Score en direct au milieu du bandeau du duel : « 2 – 1 » (toi – adversaire), avec qui mène.
// Il se met à jour à chaque résultat de question, en même temps que les carreaux vert et rouge.
function installer() {
  const moi = document.getElementById("pts-moi");
  const adv = document.getElementById("pts-adv");
  const mise = document.getElementById("mise-info");
  if (!moi || !adv || !mise || !mise.parentNode) return false;

  const boite = document.createElement("div");
  boite.id = "score-direct";
  boite.style.cssText = "margin-top:6px;text-align:center;line-height:1.1;";
  const gros = document.createElement("div");
  gros.style.cssText = "font-size:38px;font-weight:900;letter-spacing:2px;";
  const etat = document.createElement("div");
  etat.style.cssText = "margin-top:4px;font-size:12px;font-weight:800;";
  boite.appendChild(gros);
  boite.appendChild(etat);
  mise.parentNode.insertBefore(boite, mise.nextSibling);

  let dernier = "";
  function maj() {
    const a = parseInt(moi.textContent, 10);
    const b = parseInt(adv.textContent, 10);
    if (isNaN(a) || isNaN(b)) {
      boite.hidden = true;
      return;
    }
    boite.hidden = false;
    const cle = a + "-" + b;
    if (cle === dernier) return;
    dernier = cle;
    gros.textContent = a + " – " + b;
    if (a > b) {
      gros.style.color = "#7be046";
      etat.style.color = "#7be046";
      etat.textContent = "Tu mènes";
    } else if (a < b) {
      gros.style.color = "#ff8a80";
      etat.style.color = "#ff8a80";
      etat.textContent = "Tu es derrière";
    } else {
      gros.style.color = "#ffd54a";
      etat.style.color = "#ffd54a";
      etat.textContent = "Égalité";
    }
  }
  setInterval(maj, 300);
  maj();
  return true;
}

export function demarrerScoreCentre() {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", installer);
  } else {
    installer();
  }
    }
