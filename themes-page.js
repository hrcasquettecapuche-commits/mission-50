
let missionsParTheme = [];

async function chargerPageThemes() {
  console.log("Chargement de la page Thèmes...");

  // 1. Vérifier la connexion
  const { data: { session }, error: sessionError } =
    await supabaseClient.auth.getSession();

  if (sessionError) {
    console.error("Erreur de session :", sessionError);
    alert("Erreur de connexion : " + sessionError.message);
    return;
  }

  if (!session) {
    console.error("Aucune session trouvée sur themes.html");

    document.getElementById("themesList").innerHTML =
      "<p style='color:red'>Aucune session détectée. Reconnecte-toi depuis l'accueil.</p>";

    return;
  }

  console.log("Session détectée :", session.user.id);

  // 2. Retrouver le profil familial
  const { data: member, error: memberError } =
    await supabaseClient
      .from("family_members")
      .select("user_id, display_name, role, family_id")
      .eq("user_id", session.user.id)
      .single();

  if (memberError || !member) {
    console.error("Erreur profil familial :", memberError);

    alert(
      "Erreur profil familial : " +
      (memberError?.message || "Aucun profil trouvé")
    );

    return;
  }

  console.log("Profil familial trouvé :", member);

  window.currentMember = member;

  // 3. Charger les missions actives de la famille
  const { data: missions, error } = await supabaseClient
    .from("missions")
    .select("id, title, points, category, mission_type, duration_minutes, created_at")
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

  console.log("Missions chargées :", missionsParTheme);

  afficherThemes();
}

// 4. Afficher les cartes des thèmes
function afficherThemes() {
  const container = document.getElementById("themesList");

  if (!container) {
    console.error("Élément themesList introuvable.");
    return;
  }

  if (!window.MISSION_THEMES) {
    console.error("MISSION_THEMES introuvable. Vérifie themes.js.");
    container.textContent = "Impossible de charger les thèmes.";
    return;
  }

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

// 5. Ouvrir un thème et afficher ses missions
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

      <span class="theme-points">${mission.points} pts</span>
    </div>
  `).join("");
}

// 6. Revenir à la liste des thèmes
function backToThemes() {
  document.getElementById("themeDetail").classList.add("hidden");
  document.getElementById("themesOverview").classList.remove("hidden");
}

// 7. Sécuriser l'affichage des titres
function echapperTexte(texte) {
  return String(texte ?? "").replace(/[&<>"']/g, caractere => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[caractere]);
}

// 8. Lancer le chargement
window.addEventListener("DOMContentLoaded", chargerPageThemes);
