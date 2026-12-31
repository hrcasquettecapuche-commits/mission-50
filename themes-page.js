
let missionsParTheme = [];

async function chargerPageThemes() {
  console.log("Chargement de la page Thèmes...");

  // 1. Récupérer la session existante
  const { data: { session }, error: sessionError } =
    await supabaseClient.auth.getSession();

  if (sessionError) {
    console.error("Erreur de session :", sessionError);
    document.getElementById("themesList").textContent =
      "Impossible de vérifier la connexion.";
    return;
  }

  if (!session) {
    console.log("Aucune session trouvée.");
    alert("Ta session n'est plus active. Reconnecte-toi depuis l'accueil.");
    window.location.href = "index.html";
    return;
  }

  // 2. Retrouver le membre de la famille
  const { data: member, error: memberError } =
    await supabaseClient
      .from("family_members")
      .select("user_id, display_name, role, family_id")
      .eq("user_id", session.user.id)
      .single();

  if (memberError || !member) {
    console.error("Erreur membre :", memberError);

    document.getElementById("themesList").textContent =
      "Impossible de retrouver ton profil familial.";

    return;
  }

  window.currentMember = member;

  console.log("Membre connecté :", member.display_name);

  // 3. Charger les missions actives de la famille
  const { data: missions, error } = await supabaseClient
    .from("missions")
    .select("id, title, points, category, mission_type, duration_minutes")
    .eq("family_id", member.family_id)
    .eq("active", true)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Erreur de chargement des missions :", error);

    document.getElementById("themesList").textContent =
      "Impossible de charger les missions.";

    return;
  }

  missionsParTheme = missions || [];

  console.log("Missions chargées :", missionsParTheme.length);

  // 4. Afficher les thèmes
  afficherThemes();
}


// AFFICHER LES 10 THÈMES
function afficherThemes() {
  const container = document.getElementById("themesList");

  if (!container) {
    console.error("Élément themesList introuvable.");
    return;
  }

  if (!window.MISSION_THEMES || !window.MISSION_THEMES.length) {
    container.textContent = "Les thèmes n'ont pas pu être chargés.";
    console.error("MISSION_THEMES introuvable.");
    return;
  }

  container.innerHTML = window.MISSION_THEMES.map(theme => {

    const nombre = missionsParTheme.filter(
      mission => (mission.category || "Autres") === theme.name
    ).length;

    return `
      <button
        type="button"
        class="theme-card"
        style="background:${theme.color}"
        onclick="ouvrirTheme('${theme.name.replace(/'/g, "\\'")}')"
      >
        <span class="theme-icon">${theme.icon}</span>

        <span class="theme-name">
          ${theme.name}
        </span>

        <span class="theme-count">
          ${nombre} mission${nombre > 1 ? "s" : ""}
        </span>
      </button>
    `;

  }).join("");
}


// OUVRIR UN THÈME
function ouvrirTheme(nom) {
  const theme = window.MISSION_THEMES.find(
    t => t.name === nom
  );

  if (!theme) return;

  const missions = missionsParTheme.filter(
    mission => (mission.category || "Autres") === nom
  );

  document.getElementById("themesOverview").classList.add("hidden");
  document.getElementById("themeDetail").classList.remove("hidden");

  document.getElementById("selectedThemeTitle").textContent =
    `${theme.icon} ${theme.name}`;

  const container = document.getElementById("themeMissionsList");

  if (!missions.length) {
    container.innerHTML =
      "<p>Aucune mission dans ce thème pour le moment.</p>";
    return;
  }

  container.innerHTML = missions.map(mission => `
    <div class="theme-mission">

      <div>
        <strong>${echapperTexte(mission.title)}</strong>

        <div class="small">
          ${mission.mission_type === "timer"
            ? `⏱️ ${mission.duration_minutes} min`
            : "☑️ À cocher"}
        </div>
      </div>

      <span class="theme-points">
        ${mission.points} pts
      </span>

    </div>
  `).join("");
}


// RETOUR À LA LISTE DES THÈMES
function backToThemes() {
  document.getElementById("themeDetail").classList.add("hidden");
  document.getElementById("themesOverview").classList.remove("hidden");
}


// SÉCURISER L'AFFICHAGE DES TITRES
function echapperTexte(texte) {
  return String(texte ?? "").replace(/[&<>"']/g, caractere => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[caractere]);
}


// DÉMARRAGE DE LA PAGE
window.addEventListener("DOMContentLoaded", chargerPageThemes);
