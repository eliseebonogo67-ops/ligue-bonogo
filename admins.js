// Qui est administrateur ? « proprietaire » = l'administrateur principal (il gère les autres),
// « co » = co-administrateur ajouté par lui, « » = joueur ordinaire.
import { ref, get } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-database.js";
import { db } from "./firebase.js";

export async function roleAdmin(uid) {
  try {
    const lectures = await Promise.all([get(ref(db, "admin/uid")), get(ref(db, "admins/" + uid))]);
    if (lectures[0].exists() && lectures[0].val() === uid) return "proprietaire";
    if (lectures[1].exists() && lectures[1].val() === true) return "co";
    return "";
  } catch (e) {
    return "";
  }
}
