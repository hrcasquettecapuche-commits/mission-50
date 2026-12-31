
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

// Charger le menu partagé dans la page
async function chargerMenu() {
  const container = document.getElementById("sharedMenu");

  if (!container) {
    console.error("Emplacement sharedMenu introuvable.");
    return;
  }

  try {
    const response = await fetch("menu.html");

    if (!response.ok) {
      throw new Error("Impossible de charger menu.html : " + response.status);
    }

    container.innerHTML = await response.text();

    afficherDateMenu();

    await syncSharedMenu();

  } catch (error) {
    console.error("Erreur de chargement du menu :", error);
  }
}

// Synchroniser le menu avec le membre connecté
async function syncSharedMenu() {
  afficherDateMenu();

  const nameElement = document.getElementById("connectedName");

  if (!nameElement) {
    console.log("Élément connectedName introuvable.");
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
      console.error("Erreur profil familial :", memberError);
      nameElement.textContent = "Membre introuvable";
      return;
    }

    window.currentMember = member;

    nameElement.textContent = member.display_name;

    // Afficher les boutons réservés à l'administratrice
    document.querySelectorAll(".admin-only").forEach(button => {
      button.classList.toggle("visible", member.role === "admin");
    });

    // Mettre en évidence la page actuelle
    if (typeof updateActiveMenu === "function") {
      updateActiveMenu(window.currentMenuPage || "today");
    }

  } catch (error) {
    console.error("Erreur du menu :", error);
    nameElement.textContent = "Erreur de chargement";
  }
}

// Déconnexion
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

// Initialisation du menu
async function initialiserMenu() {
  await chargerMenu();
}

// Attendre que la page soit prête
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialiserMenu);
} else {
  initialiserMenu();
}

// Fonctions accessibles depuis les autres fichiers
window.syncSharedMenu = syncSharedMenu;
window.logoutMission50 = logoutMission50;
