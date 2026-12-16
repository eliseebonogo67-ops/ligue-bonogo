// Formules mathématiques, physiques et chimiques « comme en classe ».
// Écris une formule entre dollars : $\cos(x) + \ln(x)$, $\sqrt{2^5 \times 3^5}$, $\frac{a+b}{2}$, $\ce{H2SO4}$…
// Elle est dessinée par KaTeX (la même mise en forme que les manuels). Hors dollars, les écritures « à plat »
// (R1, (R1+R2)/2, Un+1, ∫₀¹ x dx, √6, H_2O…) sont reconnues automatiquement. Tout le reste du texte est
// affiché tel quel : jamais exécuté.
import { segmenterAuto } from "./formulesauto.js";

const KATEX = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/";

function chargerStyle(url) {
  return new Promise(function (ok) {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = url;
    l.onload = ok;
    l.onerror = ok;
    document.head.appendChild(l);
  });
}

function chargerScript(url) {
  return new Promise(function (ok, ko) {
    const s = document.createElement("script");
    s.src = url;
    s.onload = ok;
    s.onerror = function () {
      ko(new Error("chargement impossible"));
    };
    document.head.appendChild(s);
  });
}

async function chargerKatex() {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  if (window.katex) return window.katex;
  try {
    await Promise.all([chargerStyle(KATEX + "katex.min.css"), chargerScript(KATEX + "katex.min.js")]);
    try {
      await chargerScript(KATEX + "contrib/mhchem.min.js"); // formules chimiques \ce{…}
    } catch (e) {
      // la chimie simple fonctionnera quand même
    }
    return window.katex || null;
  } catch (e) {
    return null;
  }
}

// Hors connexion ou CDN bloqué : on continue avec l'affichage de secours (5 s d'attente au maximum)
const katex = await Promise.race([
  chargerKatex(),
  new Promise(function (ok) {
    setTimeout(function () {
      ok(null);
    }, 5000);
  })
]);

// ===== Affichage de secours et écritures simples (hors dollars) =====
const SYMBOLES = {
  times: "×", div: "÷", pm: "±", mp: "∓", leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠",
  approx: "≈", equiv: "≡", sim: "∼", pi: "π", infty: "∞", cdot: "·", rightarrow: "→", to: "→",
  leftarrow: "←", leftrightarrow: "↔", Rightarrow: "⇒", Leftarrow: "⇐", Leftrightarrow: "⇔",
  rightleftharpoons: "⇌", Delta: "Δ", delta: "δ", alpha: "α", beta: "β", gamma: "γ", Gamma: "Γ",
  theta: "θ", Theta: "Θ", lambda: "λ", mu: "μ", nu: "ν", rho: "ρ", sigma: "σ", Sigma: "Σ", tau: "τ",
  phi: "φ", varphi: "φ", Phi: "Φ", psi: "ψ", omega: "ω", Omega: "Ω", epsilon: "ε", varepsilon: "ε",
  eta: "η", kappa: "κ", xi: "ξ", chi: "χ", zeta: "ζ", in: "∈", notin: "∉", subset: "⊂", supset: "⊃",
  subseteq: "⊆", cup: "∪", cap: "∩", emptyset: "∅", forall: "∀", exists: "∃", degree: "°", circ: "°",
  ldots: "…", dots: "…", cdots: "⋯", partial: "∂", nabla: "∇", angle: "∠", perp: "⊥", parallel: "∥",
  int: "∫", sum: "∑", prod: "∏", hbar: "ħ", ell: "ℓ", because: "∵", therefore: "∴", propto: "∝",
  sin: "sin", cos: "cos", tan: "tan", cot: "cot", sec: "sec", csc: "csc", arcsin: "arcsin",
  arccos: "arccos", arctan: "arctan", sinh: "sinh", cosh: "cosh", tanh: "tanh", ln: "ln", log: "log",
  exp: "exp", lim: "lim", max: "max", min: "min", det: "det", gcd: "pgcd", left: "", right: "",
  quad: "  ", qquad: "    ", displaystyle: "", textstyle: ""
};

const ENSEMBLES = { R: "ℝ", N: "ℕ", Z: "ℤ", Q: "ℚ", C: "ℂ" };

let stylesPrets = false;

function injecterStyles() {
  if (stylesPrets || typeof document === "undefined") return;
  stylesPrets = true;
  const s = document.createElement("style");
  s.textContent =
    "sup,sub{line-height:0;}" +
    ".rac{white-space:nowrap;}" +
    ".rad{border-top:0.09em solid currentColor;padding:0 0.12em;margin-left:0.03em;}" +
    ".fr{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;font-size:0.92em;margin:0 0.15em;}" +
    ".fn{border-bottom:0.09em solid currentColor;padding:0 0.2em;}" +
    ".fd{padding:0 0.2em;}" +
    ".katex{font-size:1.08em;}" +
    ".katex-display{margin:0.4em 0;overflow-x:auto;overflow-y:hidden;}";
  document.head.appendChild(s);
}

function echapper(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// s[i] est une ouvrante : renvoie le contenu jusqu'à la fermante assortie
function groupe(s, i) {
  const ouvrante = s[i];
  const fermante = ouvrante === "(" ? ")" : ouvrante === "[" ? "]" : "}";
  let profondeur = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === ouvrante) profondeur++;
    else if (s[j] === fermante) {
      profondeur--;
      if (profondeur === 0) return { texte: s.slice(i + 1, j), fin: j + 1 };
    }
  }
  return { texte: s.slice(i + 1), fin: s.length };
}

// Argument d'une commande : {…} ou un seul caractère
function argument(s, i) {
  while (s[i] === " ") i++;
  if (s[i] === "{") return groupe(s, i);
  if (i < s.length) return { texte: s[i], fin: i + 1 };
  return { texte: "", fin: i };
}

function racine(contenu) {
  return '<span class="rac">√<span class="rad">' + contenu + "</span></span>";
}

function fraction(num, den) {
  return '<span class="fr"><span class="fn">' + num + '</span><span class="fd">' + den + "</span></span>";
}

function estAlnum(c) {
  return !!c && /[0-9A-Za-zÀ-ÿ]/.test(c);
}

// Formule chimique simple : H2SO4 -> H₂SO₄, -> devient une flèche
function chimie(t) {
  return echapper(t)
    .replace(/&lt;=&gt;/g, "⇌")
    .replace(/-&gt;/g, "→")
    .replace(/([A-Za-z)\]])(\d+)/g, "$1<sub>$2</sub>");
}

function rendre(s) {
  let i = 0;
  let out = "";
  while (i < s.length) {
    const c = s[i];

    if (c === "\\") {
      const m = /^\\([A-Za-z]+)/.exec(s.slice(i));
      if (m) {
        const nom = m[1];
        i += m[0].length;
        if (nom === "frac" || nom === "dfrac" || nom === "tfrac") {
          const a = argument(s, i);
          const b = argument(s, a.fin);
          i = b.fin;
          out += fraction(rendre(a.texte), rendre(b.texte));
        } else if (nom === "sqrt") {
          if (s[i] === "[") i = groupe(s, i).fin;
          const a = argument(s, i);
          i = a.fin;
          out += racine(rendre(a.texte));
        } else if (nom === "text" || nom === "textrm") {
          const a = argument(s, i);
          i = a.fin;
          out += echapper(a.texte);
        } else if (nom === "ce") {
          const a = argument(s, i);
          i = a.fin;
          out += chimie(a.texte);
        } else if (nom === "mathbb") {
          const a = argument(s, i);
          i = a.fin;
          out += ENSEMBLES[a.texte] || echapper(a.texte);
        } else if (nom === "mathrm" || nom === "mathit" || nom === "operatorname" || nom === "mathcal" || nom === "boldsymbol") {
          const a = argument(s, i);
          i = a.fin;
          out += rendre(a.texte);
        } else if (nom === "mathbf" || nom === "textbf") {
          const a = argument(s, i);
          i = a.fin;
          out += "<b>" + rendre(a.texte) + "</b>";
        } else if (nom === "vec" || nom === "overrightarrow") {
          const a = argument(s, i);
          i = a.fin;
          out += rendre(a.texte) + "\u20D7";
        } else if (nom === "hat" || nom === "widehat") {
          const a = argument(s, i);
          i = a.fin;
          out += rendre(a.texte) + "\u0302";
        } else if (nom === "overline" || nom === "bar") {
          const a = argument(s, i);
          i = a.fin;
          out += '<span style="text-decoration:overline">' + rendre(a.texte) + "</span>";
        } else if (nom === "underline") {
          const a = argument(s, i);
          i = a.fin;
          out += "<u>" + rendre(a.texte) + "</u>";
        } else if (Object.prototype.hasOwnProperty.call(SYMBOLES, nom)) {
          out += SYMBOLES[nom];
        } else {
          out += echapper("\\" + nom);
        }
      } else {
        // \, \; \: \! \\ \% \{ \} \_ \$ \&
        const suivant = s[i + 1];
        const speciaux = { ",": "\u2009", ";": "\u2005", ":": "\u2005", "!": "", " ": " " };
        if (suivant === "\\") {
          out += "<br>";
          i += 2;
        } else if (suivant !== undefined && Object.prototype.hasOwnProperty.call(speciaux, suivant)) {
          out += speciaux[suivant];
          i += 2;
        } else if (suivant !== undefined && "%{}_$&#".indexOf(suivant) !== -1) {
          out += echapper(suivant);
          i += 2;
        } else {
          out += "\\";
          i++;
        }
      }
      continue;
    }

    if (c === "√" || s.startsWith("sqrt(", i)) {
      let contenu;
      if (c === "√") {
        i++;
        if (s[i] === "(" || s[i] === "{") {
          const g = groupe(s, i);
          contenu = g.texte;
          i = g.fin;
        } else {
          const m = /^[0-9A-Za-z²³¹⁰⁴⁵⁶⁷⁸⁹]+(?:[.,][0-9]+)?/.exec(s.slice(i));
          contenu = m ? m[0] : "";
          i += contenu.length;
        }
      } else {
        const g = groupe(s, i + 4);
        contenu = g.texte;
        i = g.fin;
      }
      out += racine(rendre(contenu));
      continue;
    }

    if (c === "^") {
      i++;
      let texte = null;
      if (s[i] === "{" || s[i] === "(") {
        const g = groupe(s, i);
        texte = g.texte;
        i = g.fin;
      } else {
        const m = /^[+\-−]?[0-9A-Za-z]+/.exec(s.slice(i));
        if (m) {
          texte = m[0];
          i += texte.length;
        }
      }
      out += texte === null ? "^" : "<sup>" + rendre(texte) + "</sup>";
      continue;
    }

    if (c === "_") {
      const avant = s[i - 1];
      const avantAvant = s[i - 2];
      let texte = null;
      let fin = i + 1;
      if (s[i + 1] === "{" && (estAlnum(avant) || avant === ")")) {
        const g = groupe(s, i + 1);
        texte = g.texte;
        fin = g.fin;
      } else {
        const chiffres = /^[0-9]+/.exec(s.slice(i + 1));
        if (chiffres && (estAlnum(avant) || avant === ")")) {
          texte = chiffres[0];
          fin = i + 1 + texte.length;
        } else if (/^[A-Za-z]/.test(s.slice(i + 1)) && /[A-Za-z]/.test(avant || "") && !estAlnum(avantAvant)) {
          texte = s[i + 1];
          fin = i + 2;
        }
      }
      if (texte === null) {
        out += "_";
        i++;
      } else {
        out += "<sub>" + rendre(texte) + "</sub>";
        i = fin;
      }
      continue;
    }

    if (c === "\n") {
      out += "<br>";
      i++;
      continue;
    }
    out += echapper(c);
    i++;
  }
  return out;
}

// Texte ordinaire : quelques balises simples sont acceptées (b, i, u, sup, sub, br), le reste est neutralisé
function rendreTexte(t) {
  return t
    .split(/(<\/?(?:sup|sub|b|i|u)>|<br\s*\/?>)/i)
    .map(function (morceau) {
      if (/^<br/i.test(morceau)) return "<br>";
      const balise = /^<(\/?)(sup|sub|b|i|u)>$/i.exec(morceau);
      if (balise) return "<" + balise[1] + balise[2].toLowerCase() + ">";
      return rendre(morceau);
    })
    .join("");
}

// Une formule entre dollars : KaTeX si disponible, sinon l'affichage de secours
function rendreFormule(latex, enBloc) {
  const l = latex.trim();
  if (katex) {
    try {
      return katex.renderToString(l, {
        throwOnError: false,
        output: "html",
        displayMode: !!enBloc,
        strict: "ignore",
        trust: false
      });
    } catch (e) {
      // on retombe sur l'affichage de secours
    }
  }
  return "<span>" + rendre(l) + "</span>";
}

// Texte ordinaire : les formules écrites « à plat » (R1, (R1+R2)/2, Un+1, ∫…) sont reconnues et mises en forme
function rendreTexteAuto(t) {
  return segmenterAuto(t)
    .map(function (p) {
      return p.math ? rendreFormule(p.s, false) : rendreTexte(p.s);
    })
    .join("");
}

const FORMULE = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/;

// Transforme un texte de question en HTML sûr
export function htmlMath(texte) {
  injecterStyles();
  const t = String(texte === undefined || texte === null ? "" : texte);
  return t
    .split(FORMULE)
    .map(function (morceau, i) {
      if (i % 2 === 0) return rendreTexteAuto(morceau);
      if (morceau.indexOf("$$") === 0) return rendreFormule(morceau.slice(2, -2), true);
      if (morceau.indexOf("$") === 0) return rendreFormule(morceau.slice(1, -1), false);
      return rendreFormule(morceau.slice(2, -2), morceau.charAt(1) === "[");
    })
    .join("");
}

// ===== Clavier de symboles (administration) =====
const GROUPES = [
  {
    nom: "Structures",
    touches: [
      { t: "√", avant: "$\\sqrt{", apres: "}$" },
      { t: "x²", avant: "$x^{2}$", apres: "" },
      { t: "xⁿ", avant: "$x^{", apres: "}$" },
      { t: "xₙ", avant: "$x_{", apres: "}$" },
      { t: "a/b", avant: "$\\frac{", apres: "}{}$" },
      { t: "|x|", avant: "$\\left|", apres: "\\right|$" },
      { t: "vecteur", avant: "$\\vec{", apres: "}$" },
      { t: "lim", avant: "$\\lim_{x \\to ", apres: "} $" },
      { t: "∫", avant: "$\\int_{", apres: "}^{} $" },
      { t: "Σ", avant: "$\\sum_{", apres: "}^{} $" }
    ]
  },
  {
    nom: "Fonctions",
    touches: [
      { t: "sin", avant: "$\\sin(", apres: ")$" },
      { t: "cos", avant: "$\\cos(", apres: ")$" },
      { t: "tan", avant: "$\\tan(", apres: ")$" },
      { t: "ln", avant: "$\\ln(", apres: ")$" },
      { t: "log", avant: "$\\log(", apres: ")$" },
      { t: "eˣ", avant: "$e^{", apres: "}$" },
      { t: "exp", avant: "$\\exp(", apres: ")$" },
      { t: "f(x)", avant: "$f(x) = ", apres: "$" }
    ]
  },
  {
    nom: "Symboles",
    touches: "π ∞ ± × ÷ · ≤ ≥ ≠ ≈ ° ′ ² ³ ½ ∈ ∉ ⊂ ∪ ∩ ∅ ℝ ℕ ℤ ℚ → ⇒ ⇔ ∀ ∃ Δ α β γ θ λ μ ω Ω ‰ ⁻¹"
      .split(" ")
      .map(function (c) {
        return { t: c, avant: c, apres: "" };
      })
  },
  {
    nom: "Physique & chimie",
    touches: [
      { t: "H₂O", avant: "$\\ce{", apres: "}$" },
      { t: "A+B→C", avant: "$\\ce{A + B -> C}$", apres: "" },
      { t: "⇌", avant: "⇌", apres: "" },
      { t: "°C", avant: "°C", apres: "" },
      { t: "m/s²", avant: "$\\mathrm{m/s^{2}}$", apres: "" },
      { t: "N·m", avant: "$\\mathrm{N\\cdot m}$", apres: "" },
      { t: "kg·m⁻³", avant: "$\\mathrm{kg\\cdot m^{-3}}$", apres: "" },
      { t: "mol/L", avant: "$\\mathrm{mol/L}$", apres: "" },
      { t: "Ω", avant: "Ω", apres: "" },
      { t: "µ", avant: "µ", apres: "" }
    ]
  }
];

function inserer(champ, avant, apres) {
  if (!champ) return;
  const d = champ.selectionStart;
  const f = champ.selectionEnd;
  const v = champ.value;
  const sel = v.slice(d, f);
  champ.value = v.slice(0, d) + avant + sel + apres + v.slice(f);
  const pos = d + avant.length + sel.length;
  champ.focus();
  try {
    champ.setSelectionRange(pos, pos);
  } catch (e) {
    // sans importance
  }
  champ.dispatchEvent(new Event("input", { bubbles: true }));
}

// Installe un petit clavier de symboles : il écrit dans le dernier champ touché de la zone « zoneChamps »
export function installerClavierSymboles(conteneur, zoneChamps) {
  let dernier = null;
  document.addEventListener("focusin", function (e) {
    const c = e.target;
    if (zoneChamps.contains(c) && (c.tagName === "TEXTAREA" || (c.tagName === "INPUT" && c.type === "text"))) {
      dernier = c;
    }
  });

  const details = document.createElement("details");
  details.style.cssText = "margin:0 0 14px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,0.07);";
  const resume = document.createElement("summary");
  resume.textContent = "🔣 Clavier de symboles (touche un champ, puis un symbole)";
  resume.style.cssText = "font-weight:800;font-size:14px;color:#ffd54a;cursor:pointer;";
  details.appendChild(resume);

  GROUPES.forEach(function (g) {
    const titre = document.createElement("div");
    titre.textContent = g.nom;
    titre.style.cssText = "margin:10px 0 4px;font-size:12px;font-weight:800;color:#aab4ff;";
    details.appendChild(titre);
    const rangee = document.createElement("div");
    rangee.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;";
    g.touches.forEach(function (k) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = k.t;
      b.style.cssText =
        "min-width:40px;padding:8px 10px;border-radius:10px;border:2px solid #4a58c0;" +
        "background:rgba(255,255,255,0.08);color:#fff;font-family:inherit;font-size:15px;font-weight:800;cursor:pointer;";
      // on garde le champ sélectionné : le bouton ne lui prend pas le focus
      b.addEventListener("mousedown", function (e) {
        e.preventDefault();
      });
      b.addEventListener("click", function () {
        if (!dernier) {
          resume.textContent = "🔣 Touche d’abord un champ (question, choix ou explication), puis un symbole";
          return;
        }
        inserer(dernier, k.avant, k.apres);
      });
      rangee.appendChild(b);
    });
    details.appendChild(rangee);
  });

  const aide = document.createElement("div");
  aide.style.cssText = "margin-top:10px;font-size:12px;color:#cfd6ff;line-height:1.5;";
  aide.textContent =
    "Les formules s'écrivent entre dollars, par exemple $\\cos(x)$ ou $\\sqrt{7}$. Les symboles simples (π, °, ≤…) se placent directement dans le texte. L'aperçu en dessous montre le résultat.";
  details.appendChild(aide);
  conteneur.appendChild(details);
      }
