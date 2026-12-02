/*
 * Cumulus://Headquarters launcher — greets a signed-in person by name.
 * CSP-safe: no inline handlers, only the Cumulus://ID event from the drop-in button.
 */
function greet(profile) {
  const g = document.getElementById("greeting");
  if (!g) return;
  if (profile && (profile.name || profile.username || profile.email)) {
    const who = profile.name || profile.username || profile.email;
    g.textContent = `Welcome back, ${who}. Pick an app to get started.`;
  } else {
    g.textContent = "Your documents, spreadsheets and presentations — with Drive, on one Cumulus://ID.";
  }
}

window.addEventListener("cumulus-id", (e) => greet(e.detail));
if (window.CumulusID?.profile?.()) greet(window.CumulusID.profile());
