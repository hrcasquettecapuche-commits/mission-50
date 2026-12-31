
let missionsParTheme = [];

async function chargerPageThemes() {
  // Vérifier la connexion
  const { data: { user }, error: authError } =
    await supabaseClient.auth.getUser();

  if (authError || !user) {
    window.location.href = "index.html";
    return;
  }

  // Retrouver le membre et sa famille
  const { data: member, error: memberError } =
    await supabaseClient
      .from("family_members")
      .select("user_id, display_name, role, family_id")
      .eq("user_id", user.id)
      .single();

  if (memberError || !member) {
    alert("Impossible de retrouver ton profil familial.");
    return;
  }

  window.currentMember = member;

  // Charger les missions actives de la famille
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

  afficherThemes();
}

function afficherThemes() {
  const container = document.getElementById("themesList");

  container.innerHTML = window.MISSION_THEMES.map(theme => {
    const nombre = missionsParTheme.filter(
      mission => (mission.category || "Autres") === theme.name
    ).length;

    return `
      <button
        class="theme-card"
        style="background:${theme.color}"
        onclick="ouvrirTheme('${theme.name.replace(/'/g, "\\'")}')"
      >
        <span class="theme-icon">${theme.icon}</span>
        <span class="theme-name">${theme.name}</span>
        <span class="theme-count">
          ${nombre} mission${nombre > 1 ? "s" : ""}
        </span>
      </button>
    `;
  }).join("");
}

function ouvrirTheme(nom) {
  const theme = window.MISSION_THEMES.find(t => t.name === nom);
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
    container.innerHTML = "<p>Aucune mission dans ce thème pour le moment.</p>";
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
      <span class="theme-points">${mission.points} pts</span>
    </div>
  `).join("");
}

function backToThemes() {
  document.getElementById("themeDetail").classList.add("hidden");
  document.getElementById("themesOverview").classList.remove("hidden");
}

function echapperTexte(texte) {
  return String(texte ?? "").replace(/[&<>"']/g, caractere => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[caractere]);
}

window.addEventListener("DOMContentLoaded", chargerPageThemes);
