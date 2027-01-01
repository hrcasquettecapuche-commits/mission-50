let missionsParTheme = [];
let completionsDuJour = [];
let datesDeCompletion = {};
let missionChronometree = null;
let timerInterval = null;
let secondesRestantes = 0;
let themeSelectionne = null;

function todayKey() {
  return new Date().toLocaleDateString("sv-SE");
}

async function chargerPageThemes() {
  const { data: { session }, error: sessionError } =
    await supabaseClient.auth.getSession();

  if (sessionError || !session) {
    alert("Ta session n'est plus active. Reconnecte-toi depuis l'accueil.");
    window.location.href = "index.html";
    return;
  }

  const { data: member, error: memberError } = await supabaseClient
    .from("family_members")
    .select("user_id, display_name, role, family_id")
    .eq("user_id", session.user.id)
    .single();

  if (memberError || !member) {
    console.error("Erreur profil familial :", memberError);
    alert("Impossible de retrouver ton profil familial.");
    return;
  }

  window.currentMember = member;
document.getElementById("navThemes")?.classList.add("active");
  await chargerMissions();
  await chargerCompletions();
  afficherThemes();
}

async function chargerMissions() {
  const { data: rows, error } = await supabaseClient
    .from("missions")
    .select("*")
    .eq("family_id", window.currentMember.family_id)
    .eq("active", true)
    .order("created_at", { ascending: true });

  if (error) {
    console.error(error);
    document.getElementById("themesList").textContent =
      "Impossible de charger les missions.";
    return;
  }

  missionsParTheme = (rows || []).map(row => ({
    id: row.id,
    name: row.title,
    points: row.points,
    type: row.mission_type,
    duration: row.duration_minutes,
    cooldown: row.cooldown_days || 0,
    repeat: row.recurrence === "date" ? "once" : row.recurrence,
    days: row.weekdays || [],
    date: row.scheduled_date,
    category: row.category || "Autres",
    missionMode: ["collective", "individual", "multiple"].includes(row.mission_mode)
      ? row.mission_mode
      : "collective",
    assignedMembers: row.assigned_members || [],
    requiredValidations: row.required_validations || 2
  }));
}

async function chargerCompletions() {
  const { data: rows, error } = await supabaseClient
    .from("mission_completions")
    .select("mission_id, points_awarded, user_id, completed_on")
    .eq("family_id", window.currentMember.family_id)
    .order("completed_on", { ascending: true });

  if (error) {
    console.error("Erreur chargement validations :", error);
    return;
  }

  completionsDuJour = [];
  datesDeCompletion = {};

  (rows || []).forEach(row => {
    const mission = missionsParTheme.find(
      m => String(m.id) === String(row.mission_id)
    );

    if (!mission) return;

    const individualKey = row.mission_id + "_" + row.user_id;

    if (!datesDeCompletion[individualKey]) {
      datesDeCompletion[individualKey] = [];
    }

    datesDeCompletion[individualKey].push(row.completed_on);

    if (mission.missionMode !== "individual") {
      if (!datesDeCompletion[row.mission_id]) {
        datesDeCompletion[row.mission_id] = [];
      }

      datesDeCompletion[row.mission_id].push(row.completed_on);
    }

    if (row.completed_on === todayKey()) {
      completionsDuJour.push({
        mission,
        userId: row.user_id,
        points: row.points_awarded
      });
    }
  });
}

function isDue(mission) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const day = today.getDay();

  if (mission.repeat === "once" && mission.date !== todayKey()) {
    return false;
  }

  if (
    mission.repeat === "weekly" &&
    !mission.days.includes(day)
  ) {
    return false;
  }

  const completionKey =
  mission.missionMode === "individual"
    ? mission.id + "_" + window.currentMember.user_id
    : mission.id;

  const dates = datesDeCompletion[completionKey] || [];

  if (dates.length && mission.cooldown > 0) {
  const referenceDate = new Date(
  (mission.missionMode === "multiple" ? dates[0] : dates[dates.length - 1]) + "T00:00:00"
);
const nextDate = new Date(referenceDate);

    nextDate.setDate(nextDate.getDate() + mission.cooldown);

    if (mission.missionMode === "multiple") {
  if (today > referenceDate && today < nextDate) return false;
} else {
  if (today < nextDate) return false;
}
  }

  return ["daily", "weekly", "once"].includes(mission.repeat);
}

function estDejaValideeParMoi(mission) {
  return completionsDuJour.some(completion =>
    String(completion.mission.id) === String(mission.id) &&
    completion.userId === window.currentMember.user_id
  );
}

function estMissionDisponible(mission) {
  if (
    mission.missionMode === "individual" &&
    !mission.assignedMembers.includes(window.currentMember.user_id)
  ) {
    return false;
  }

  if (mission.missionMode === "multiple") {
    const validations = completionsDuJour.filter(
      c => String(c.mission.id) === String(mission.id)
    );

    const personnes = new Set(validations.map(c => c.userId));

    if (personnes.size >= mission.requiredValidations) return false;
    if (estDejaValideeParMoi(mission)) return false;
  }

 if (mission.missionMode === "collective") {
  const dejaValidee = completionsDuJour.some(completion =>
    String(completion.mission.id) === String(mission.id)
  );

  if (dejaValidee) return false;
}

  if (mission.missionMode === "individual" && estDejaValideeParMoi(mission)) {
    return false;
  }

  return isDue(mission);
}

// Affichage des thèmes
function afficherThemes() {
  const container = document.getElementById("themesList");

  container.innerHTML = window.MISSION_THEMES.map(theme => {
    const missions = missionsParTheme.filter(
      mission => mission.category === theme.name
    );

    const total = missions.length;

    const realisees = new Set(
      completionsDuJour
        .filter(completion => completion.mission.category === theme.name)
        .map(completion => String(completion.mission.id))
    ).size;

    const progression = total > 0
      ? Math.round((realisees / total) * 100)
      : 0;

    return `
      <button
        class="theme-card"
        style="background:${theme.color}"
        onclick="ouvrirTheme('${echapperTexte(theme.name)}')"
      >
        <span class="theme-icon">${theme.icon}</span>

        <span class="theme-name">
          ${echapperTexte(theme.name)}
        </span>

        <span class="theme-count">
          ${realisees} / ${total} missions · ${progression} %
        </span>

        <span class="theme-card-progress">
  <span
    class="theme-card-progress-fill"
    style="width:${progression}%"
  ></span>
</span>
      </button>
    `;
  }).join("");
}

function ouvrirTheme(nom) {
  themeSelectionne = nom;

  const theme = window.MISSION_THEMES.find(t => t.name === nom);
  if (!theme) return;

  document.getElementById("themesOverview").classList.add("hidden");
  document.getElementById("themeDetail").classList.remove("hidden");

  document.getElementById("selectedThemeTitle").textContent =
    `${theme.icon} ${theme.name}`;

  afficherMissionsDuTheme();
}

// Affichage des missions du thème sélectionné
function afficherMissionsDuTheme() {
  const container = document.getElementById("themeMissionsList");

  const missions = missionsParTheme.filter(
    mission => mission.category === themeSelectionne
  );

  const disponibles = missions.filter(estMissionDisponible);

  const terminees = completionsDuJour.filter(
    completion => completion.mission.category === themeSelectionne
  );

  // Calcul de la progression du thème
  const totalMissions = missions.length;

  const missionsRealisees = new Set(
    terminees.map(completion => String(completion.mission.id))
  ).size;

  const progression = totalMissions > 0
    ? Math.round((missionsRealisees / totalMissions) * 100)
    : 0;

  let html = `
    <div class="theme-progress">
      <div class="theme-progress-top">
        <strong>Progression du thème</strong>
        <span>${missionsRealisees} missions réalisées sur ${totalMissions}</span>
      </div>

      <div class="theme-progress-track">
        <div class="theme-progress-fill" style="width: ${progression}%"></div>
        <span class="theme-progress-percent">${progression} %</span>
      </div>
    </div>

    <h3>À faire</h3>
  `;

  if (!disponibles.length) {
    html += "<p>Aucune mission à faire pour le moment.</p>";
  } else {
    html += disponibles.map(mission => `
      <div class="theme-mission">

        <div class="theme-mission-info">
          <strong>
            ${mission.missionMode === "collective" ? "⚡" :
              mission.missionMode === "multiple" ? "🤝" : "👤"}
            ${echapperTexte(mission.name)}
          </strong>

          <div class="small">
            ${mission.type === "timer"
              ? `⏱️ ${mission.duration} min · Chronométrée`
              : "À cocher"}
          </div>
        </div>

        <span class="theme-points">+${mission.points} pts</span>

        ${mission.type === "timer"
          ? `<button onclick="ouvrirChronometre('${mission.id}')">▶ Lancer</button>`
          : `<input
              class="mission-checkbox"
              type="checkbox"
              aria-label="Valider ${echapperTexte(mission.name)}"
              onchange="validerMission('${mission.id}', this)"
            >`
        }

      </div>
    `).join("");
  }

  html += `
    <div class="theme-completed">
      <h3>✓ Terminées aujourd'hui</h3>
  `;

  if (terminees.length) {
    html += terminees.map(completion => `
      <div class="theme-mission">
        <div>
          <strong>${echapperTexte(completion.mission.name)}</strong>
          <div class="small">
            ✓ ${completion.userId === window.currentMember.user_id
              ? "Toi"
              : "Un membre de la famille"}
          </div>
        </div>
        <span class="theme-points">+${completion.points} pts</span>
      </div>
    `).join("");
  } else {
    html += `<p class="small">Aucune mission terminée pour le moment.</p>`;
  }

  html += "</div>";

  container.innerHTML = html;
}

// Validation d'une mission
async function validerMission(id, checkbox) {
  const mission = missionsParTheme.find(
    m => String(m.id) === String(id)
  );

  if (!mission) return;

  const confirmation = confirm(
    `La tâche « ${mission.name} » a-t-elle bien été réalisée ?`
  );

  if (!confirmation) {
    checkbox.checked = false;
    return;
  }

  checkbox.disabled = true;

  try {
    const { data: result, error } = await supabaseClient.rpc(
      "complete_mission",
      { p_mission_id: mission.id }
    );

    if (error) throw error;

    if (!result || !result.success) {
      throw new Error("La validation n'a pas été confirmée.");
    }

    await chargerCompletions();
    afficherMissionsDuTheme();

    alert("Mission validée ! " + result.points + " points enregistrés.");

  } catch (error) {
    console.error("Erreur de validation :", error);
    alert("Erreur de validation : " + error.message);
    checkbox.checked = false;
    checkbox.disabled = false;
  }
}

// Chronomètre
function ouvrirChronometre(id) {
  missionChronometree = missionsParTheme.find(
    m => String(m.id) === String(id)
  );

  if (!missionChronometree) return;

  secondesRestantes = missionChronometree.duration * 60;

  document.getElementById("themesOverview").classList.add("hidden");
  document.getElementById("themeDetail").classList.add("hidden");
  document.getElementById("themeTimer").classList.remove("hidden");

  document.getElementById("themeTimerName").textContent =
    missionChronometree.name;

  document.getElementById("themeTimerButton").textContent = "Démarrer";

  actualiserChronometre();
}

function actualiserChronometre() {
  const minutes = Math.floor(secondesRestantes / 60);
  const secondes = secondesRestantes % 60;

  document.getElementById("themeClock").textContent =
    String(minutes).padStart(2, "0") + ":" +
    String(secondes).padStart(2, "0");
}

function demarrerChronometre() {
  if (timerInterval) return;

  document.getElementById("themeTimerButton").textContent = "En cours…";

  timerInterval = setInterval(() => {
    secondesRestantes--;
    actualiserChronometre();

    if (secondesRestantes <= 0) {
      arreterChronometre();

      document.getElementById("themeTimer").classList.add("hidden");
      document.getElementById("themeTimerValidation").classList.remove("hidden");
    }
  }, 1000);
}

function arreterChronometre() {
  clearInterval(timerInterval);
  timerInterval = null;
  document.getElementById("themeTimerButton").textContent = "Reprendre";
}

async function confirmerChronometre(reussi) {
  document.getElementById("themeTimerValidation").classList.add("hidden");

  if (reussi && missionChronometree) {
    await validerMissionDepuisChronometre(missionChronometree.id);
  } else {
    revenirAuTheme();
  }
}

async function validerMissionDepuisChronometre(id) {
  const mission = missionsParTheme.find(
    m => String(m.id) === String(id)
  );

  if (!mission) return;

  try {
    const { data: result, error } = await supabaseClient.rpc(
      "complete_mission",
      { p_mission_id: mission.id }
    );

    if (error) throw error;

    if (!result || !result.success) {
      throw new Error("La validation n'a pas été confirmée.");
    }

    await chargerCompletions();
    revenirAuTheme();

    alert("Mission validée ! " + result.points + " points enregistrés.");

  } catch (error) {
    console.error(error);
    alert("Erreur de validation : " + error.message);
    revenirAuTheme();
  }
}

function revenirAuTheme() {
  document.getElementById("themeTimer").classList.add("hidden");
  document.getElementById("themeTimerValidation").classList.add("hidden");
  document.getElementById("themeDetail").classList.remove("hidden");

  afficherMissionsDuTheme();
}

function backToThemes() {
  arreterChronometreSiActif();

  document.getElementById("themeDetail").classList.add("hidden");
  document.getElementById("themeTimer").classList.add("hidden");
  document.getElementById("themeTimerValidation").classList.add("hidden");
  document.getElementById("themesOverview").classList.remove("hidden");
}

function arreterChronometreSiActif() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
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

window.addEventListener("DOMContentLoaded", () => {
  window.currentMenuPage = "themesPage";
  chargerPageThemes();
});
