// Reconnaît les formules écrites « à plat » dans un texte (R1, (R1+R2)/2, Un+1, ∫₀¹ x dx, cos(x), √7…)
// et les transforme en LaTeX, pour qu'elles s'affichent comme dans un manuel (indices, fractions, intégrales…).
// Le reste du texte n'est jamais modifié.

const FONCTIONS = "arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|cot|ln|log|exp|lim";
const SYMBOLES = "=+\\-×÷*/^()\\[\\]{}√∫∑∏≤≥≠≈±°∞πΔθλμωΩαβγ→⇒⇔∈∉⊂∪∩ℝℕℤℚ%²³¹⁰⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉_<>|′',;";

// Un « mot mathématique » est fait uniquement de ces morceaux
const ATOMES = [
  "\\d+(?:[.,]\\d+)?",
  "(?:" + FONCTIONS + ")(?![A-Za-z])",
  "[UVWuvw]n(?=[+\\-]\\d)",
  "(?:mm|cm|dm|km|ha)[23](?![A-Za-z0-9])",
  "[A-Z]{2,3}(?![A-Za-z])",
  "d[xytzrs](?![A-Za-z])",
  "(?<![A-Za-z])[A-Za-z](?![A-Za-z])",
  "[" + SYMBOLES + "]"
];
const MOT_MATH = new RegExp("^(?:" + ATOMES.join("|") + ")+$");
const MOT_MATH_SUITE = new RegExp("^(?:" + ATOMES.concat(["(?<![A-Za-z])[UVW]n(?![A-Za-z])"]).join("|") + ")+$");
const MOT_CHIMIE = /^(?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*)+$/;

function estMotMath(mot, debutDePhrase, suivant) {
  if (MOT_MATH.test(mot)) return true;
  // (Un), 2Un, Un) : un terme de suite collé à autre chose
  if (mot.length > 2 && MOT_MATH_SUITE.test(mot)) return true;
  // formule chimique avec chiffres : H2SO4, Fe2O3, CO2
  if (/\d/.test(mot) && /^[A-Z(]/.test(mot) && MOT_CHIMIE.test(mot)) return true;
  // terme de suite sans indice chiffré : « Un », « Vn » (jamais en début de phrase : c'est l'article « Un »)
  // sauf s'il est suivi d'un signe (« Un = … » ne peut pas être l'article)
  if (/^[UVW]n$/.test(mot) && (!debutDePhrase || /^[=+\-×÷*<>≤≥]/.test(suivant || ""))) return true;
  return false;
}

function aDeclencheur(r) {
  return (
    /[A-Za-z][0-9]{1,2}(?![0-9A-Za-z])/.test(r) ||
    r.indexOf("^") !== -1 ||
    /[√∫∑∏₀-₉]/.test(r) ||
    new RegExp("\\b(?:" + FONCTIONS + ")\\b\\s*[(A-Za-z0-9]").test(r) ||
    /(?<![A-Za-z0-9}])\([^()]+\)\s*\/\s*[\w(]/.test(r) ||
    /(?<![\d\/.,])\d+\s*\/\s*\d+(?![\d\/])/.test(r) ||
    /\b[UVWuvw]n\b/.test(r) ||
    /(?<![A-Za-z])[A-Z]\s*\/\s*[A-Z](?![A-Za-z])/.test(r) ||
    /(?<![A-Za-z0-9.,\/])\d+(?:[.,]\d+)?\s*\/\s*[xyznt](?![A-Za-z])/.test(r) ||
    /(?<![A-Za-z0-9.,\/])(?:\d+|[A-Za-z])\s*\/\s*\(/.test(r) ||
    /\b(?:mm|cm|dm|km|ha)[23]\b/.test(r)
  );
}

const SUB = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9", "₊": "+", "₋": "-" };
const SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-" };

function chiffres(s, table) {
  return s
    .split("")
    .map(function (c) {
      return table[c] !== undefined ? table[c] : c;
    })
    .join("");
}

// Transforme une expression écrite à plat en LaTeX
export function plainToLatex(brut) {
  let t = brut;
  t = t.replace(/%/g, "\\%");
  t = t.replace(/<=/g, "\\leq ").replace(/>=/g, "\\geq ").replace(/!=/g, "\\neq ").replace(/->/g, "\\to ");
  t = t.replace(new RegExp("(?<!\\\\)\\b(" + FONCTIONS + ")\\b", "g"), "\\$1");

  // racines
  t = t.replace(/√\s*\(([^()]*)\)/g, "\\sqrt{$1}");
  t = t.replace(/√\s*(\d+(?:[.,]\d+)?|[A-Za-z]\d*)/g, "\\sqrt{$1}");

  // unités au carré / au cube (5 m2, 12 cm3)
  t = t.replace(/(\d)\s*(mm|cm|dm|km|ha|m)([23])(?![A-Za-z0-9])/g, "$1\\,\\mathrm{$2}^{$3}");
  t = t.replace(/(?<![A-Za-z\\])(mm|cm|dm|km|ha)([23])(?![A-Za-z0-9])/g, "\\mathrm{$1}^{$2}");

  // fractions : (R1+R2)/2, (x+1)/(x-1), 3/4, 1/√x, 1/x, 1/(x+1), R1/R2
  t = t.replace(
    /(?<![A-Za-z0-9}])\(([^()]+)\)\s*\/\s*(\([^()]+\)|[A-Za-z]\d*|\d+(?:[.,]\d+)?)/g,
    function (m, a, b) {
      return "\\frac{" + a + "}{" + b.replace(/^\(|\)$/g, "") + "}";
    }
  );
  t = t.replace(/(?<![\d\/.,])(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)(?![\d\/])/g, "\\frac{$1}{$2}");
  t = t.replace(/(?<![A-Za-z0-9.,\/])(\d+(?:[.,]\d+)?|[A-Za-z])\s*\/\s*(\\sqrt\{[^{}]*\})/g, "\\frac{$1}{$2}");
  t = t.replace(/(?<![A-Za-z0-9.,\/])(\d+(?:[.,]\d+)?)\s*\/\s*([xyznt])(?![A-Za-z])/g, "\\frac{$1}{$2}");
  t = t.replace(/(?<![A-Za-z0-9.,\/])(\d+(?:[.,]\d+)?|[A-Za-z])\s*\/\s*\(([^()]+)\)/g, "\\frac{$1}{$2}");
  t = t.replace(/\b([A-Za-z]\d+)\s*\/\s*([A-Za-z]\d+)\b/g, "\\frac{$1}{$2}");
  t = t.replace(/(?<![A-Za-z])([A-Z])\s*\/\s*([A-Z])(?![A-Za-z])/g, "\\frac{$1}{$2}");

  // suites : Un+1, Un-1, Un, u(n+1)
  t = t.replace(/(?<![A-Za-z])([UVWuvw])n([+\-]\d+)(?![0-9])/g, "$1_{n$2}");
  t = t.replace(/(?<![A-Za-z])([UVWuvw])\(n([+\-]\d+)?\)/g, "$1_{n$2}");
  t = t.replace(/(?<![A-Za-z])([UVW])n(?![A-Za-z_])/g, "$1_{n}");

  // intégrales et sommes
  t = t.replace(/∫\s*([₀-₉₊₋]+)\s*([⁰¹²³⁴-⁹⁺⁻]+)/g, function (m, bas, haut) {
    return "\\int_{" + chiffres(bas, SUB) + "}^{" + chiffres(haut, SUP) + "}";
  });
  t = t.replace(/∫\s*[(\[]\s*(-?[^;,→\)\]]+?)\s*(?:→|->|;|,)\s*([^)\]]+?)\s*[)\]]/g, "\\int_{$1}^{$2}");
  t = t.replace(/∫/g, "\\int ");
  t = t.replace(/[∑Σ]/g, "\\sum ").replace(/∏/g, "\\prod ");
  t = t.replace(/\\(int|sum|prod)\s+(?=[_^])/g, "\\$1");

  // limites : lim x→0, lim x→+∞
  t = t.replace(/\\lim\s+([A-Za-z])\s*(?:→|\\to)\s*([^\s]+)/g, "\\lim_{$1 \\to $2}");

  // exposants et indices
  t = t.replace(/\^\(([^()]*)\)/g, "^{$1}");
  t = t.replace(/\^(?!\{)(-?[A-Za-z0-9]+)/g, "^{$1}");
  t = t.replace(/[⁰¹²³⁴-⁹⁺⁻]+/g, function (m) {
    return "^{" + chiffres(m, SUP) + "}";
  });
  t = t.replace(/_(?!\{)([A-Za-z0-9]+)/g, "_{$1}");
  t = t.replace(/[₀-₉₊₋]+/g, function (m) {
    return "_{" + chiffres(m, SUB) + "}";
  });
  t = t.replace(/(?<![\\])([A-Za-z])(\d{1,2})(?![\d])/g, "$1_{$2}");

  // petit espace avant dx, dt… dans une intégrale
  if (t.indexOf("\\int") !== -1) {
    t = t.replace(/(\S)\s+d([xyzt])(?![A-Za-z])/g, "$1\\,d$2");
  }

  t = t.replace(/\*/g, "\\times ").replace(/°/g, "^\\circ ");
  return t;
}

// « ∫ de 0 à 1 de 1/√x dx » : une seule intégrale, avec ses bornes en haut et en bas
const INTEGRALE_FRANCAISE = /∫\s*(?:de\s+)?(\S+)\s+à\s+(\S+)\s+(?:de\s+)?(.+?)\s+d([xyzt])(?![A-Za-z])/;

// Découpe un texte en morceaux : texte ordinaire ou formule (déjà en LaTeX)
export function segmenterAuto(texte) {
  const brutTexte = String(texte);
  const mi = INTEGRALE_FRANCAISE.exec(brutTexte);
  if (mi) {
    const avant = brutTexte.slice(0, mi.index);
    const apres = brutTexte.slice(mi.index + mi[0].length);
    const latex =
      "\\int_{" + plainToLatex(mi[1]) + "}^{" + plainToLatex(mi[2]) + "} " + plainToLatex(mi[3]) + "\\,d" + mi[4];
    return segmenterAuto(avant).concat([{ math: true, s: latex }], segmenterAuto(apres));
  }
  const jetons = brutTexte.split(/(\s+)/);
  const sortie = [];
  let run = null;
  let sepEnAttente = "";
  let motPrecedent = "";
  let premier = true;

  function texteBrut(s) {
    if (!s) return;
    const d = sortie[sortie.length - 1];
    if (d && !d.math) d.s += s;
    else sortie.push({ math: false, s: s });
  }
  function fermer() {
    if (!run) return;
    const brut = run.join("");
    if (aDeclencheur(brut)) sortie.push({ math: true, s: plainToLatex(brut) });
    else texteBrut(brut);
    run = null;
  }

  // mot suivant (pour savoir si « Un » est suivi d'un signe =, + …)
  function motSuivant(k) {
    for (let n = k + 1; n < jetons.length; n++) {
      if (jetons[n] !== "" && !/^\s+$/.test(jetons[n])) return jetons[n];
    }
    return "";
  }

  jetons.forEach(function (j, k) {
    if (j === "") return;
    if (/^\s+$/.test(j)) {
      if (run && j.indexOf("\n") === -1) {
        sepEnAttente = j;
      } else {
        fermer();
        texteBrut(sepEnAttente + j);
        sepEnAttente = "";
      }
      return;
    }

    const m = /^(.*?)([,;:.?!]*)$/.exec(j);
    const coeur = m[1];
    const ponct = m[2];
    const debutDePhrase = premier || /[.!?:]$/.test(motPrecedent);
    premier = false;
    motPrecedent = j;

    if (coeur !== "" && estMotMath(coeur, debutDePhrase, motSuivant(k))) {
      if (run) run.push(sepEnAttente, coeur);
      else run = [coeur];
      sepEnAttente = "";
      if (ponct) {
        fermer();
        texteBrut(ponct);
      }
      return;
    }
    fermer();
    texteBrut(sepEnAttente + j);
    sepEnAttente = "";
  });
  fermer();
  texteBrut(sepEnAttente);
  return sortie;
    }
