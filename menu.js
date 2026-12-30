
function afficherDateMenu() {
  const dateElement = document.getElementById("currentDate");

  if (dateElement) {
    dateElement.textContent = new Date().toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }
}

async function syncSharedMenu() {
  afficherDateMenu();

  const nameElement = document.getElementById("connectedName");

if (!nameElement) {
  console.log("Menu pas encore chargé : nouvelle synchronisation nécessaire.");
  return;
}

  try {
    const { data: { user }, error } =
      await supabaseClient.auth.getUser();

    if (error || !user) {
      nameElement.textContent = "Non connecté";
      return;
    }

    const { data: member, error: memberError } =
      await supabaseClient
        .from("family_members")
        .select("display_name, role, family_id, user_id")
        .eq("user_id", user.id)
        .single();

    if (memberError || !member) {
      nameElement.textContent = "Membre introuvable";
      return;
    }

    window.currentMember = member;
    nameElement.textContent = member.display_name;

  document.querySelectorAll(".admin-only").forEach(button => {
  button.classList.toggle("visible", member.role === "admin");
});

if (typeof updateActiveMenu === "function") {
  updateActiveMenu(window.currentMenuPage || "today");
} else if (typeof window.syncSharedMenu === "function") {
  window.syncSharedMenu(window.currentMenuPage || "history");
}

  } catch (error) {
    console.error("Erreur du menu :", error);
    nameElement.textContent = "Erreur de chargement";
  }
}

async function logoutMission50() {
  try {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      alert("Impossible de se déconnecter : " + error.message);
      return;
    }

    window.currentMember = null;
    window.location.href = "index.html";

  } catch (error) {
    console.error("Erreur de déconnexion :", error);
    alert("Une erreur est survenue pendant la déconnexion.");
  }
}

function initialiserMenu() {
  afficherDateMenu();

  if (typeof supabaseClient !== "undefined") {
    syncSharedMenu();
  }
}

if (document.readyState === "complete") {
  initialiserMenu();
} else {
  window.addEventListener("load", initialiserMenu);
}

window.syncSharedMenu = syncSharedMenu;
window.logoutMission50 = logoutMission50;
