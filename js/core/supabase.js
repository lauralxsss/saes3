// ==========================================
// 1. SUPABASE (sessions et codes)
// ==========================================
const sbClient = window.supabase
  ? window.supabase.createClient(
      "https://sdbcwpkqjnkdykplzqbl.supabase.co",
      "sb_publishable_VYHMIw6eapMDK3e_Qs-YeQ_7I2dR2Q5"
    )
  : null;

function genererCode(n = 6) {
  const car = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const tab = crypto.getRandomValues(new Uint32Array(n));
  return Array.from(tab, x => car[x % car.length]).join("");
}

async function creerSession(nom) {
  for (let essai = 0; essai < 5; essai++) {
    const code = genererCode();
    const { error } = await sbClient.from("sessions").insert({ nom, code });
    if (!error) return code;
    if (error.code !== "23505") { console.error(error); break; }
  }
  return null;
}

async function verifierCode(code) {
  const { data } = await sbClient
    .from("sessions")
    .select("id, nom, capital_initial, date_fin")
    .eq("code", code.trim().toUpperCase())
    .eq("statut", "en_cours")
    .maybeSingle();
  return data;
}

async function rejoindre(sessionId, pseudo) {
  const { error } = await sbClient.from("participants").insert({ session_id: sessionId, pseudo });
  return !error;
}
