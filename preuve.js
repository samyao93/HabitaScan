/* HabitaScan : vérification publique de la date d'un état des lieux (page /preuve).
   L'empreinte du fichier est calculée sur l'appareil ; la fonction verifier_preuve de Supabase renvoie la première date
   d'enregistrement de ce fichier exact, ou rien. Le fichier n'est jamais envoyé. */
(function () {
  var SB = "https://oyiiaqyepihkawzkkjpi.supabase.co",
    CLE = "sb_publishable_LhDVlSvpyM-bkW-QSp0lsw_wgNIsELX";
  var zone = document.getElementById("resultat"),
    choix = document.getElementById("pdf"),
    dernier = 0;

  function montrer(titre, texte, anglais) {
    zone.textContent = "";
    [
      ["h3", titre],
      ["p", texte],
      ["p", anglais, "en"],
    ].forEach(function (x) {
      if (!x[1]) return;
      var e = document.createElement(x[0]);
      e.textContent = x[1];
      if (x[2]) e.lang = x[2];
      zone.appendChild(e);
    });
    zone.hidden = false;
  }
  function date(iso, langue) {
    return new Date(iso).toLocaleString(langue, { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" });
  }
  async function empreinte(f) {
    var h = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
    return Array.from(new Uint8Array(h), function (o) {
      return o.toString(16).padStart(2, "0");
    }).join("");
  }
  choix.onchange = async function () {
    var f = choix.files[0],
      tour = ++dernier;
    if (!f) return;
    montrer("Vérification…", f.name);
    try {
      var r = await fetch(SB + "/rest/v1/rpc/verifier_preuve", {
        method: "POST",
        headers: { apikey: CLE, "Content-Type": "application/json" },
        body: JSON.stringify({ p_empreinte: await empreinte(f) }),
      });
      if (!r.ok) throw new Error("rpc " + r.status);
      var le = await r.json();
      if (tour !== dernier) return;
      if (le)
        montrer(
          "Enregistré le " + date(le, "fr-CA") + " (heure de Montréal)",
          "Ce fichier est exactement celui qui a été enregistré ce jour-là. Il n'a pas été modifié depuis.",
          "Registered on " + date(le, "en-CA") + " (Montréal time). This exact file has not changed since.",
        );
      else
        montrer(
          "Aucun enregistrement pour ce fichier",
          "Le fichier a pu être modifié, numérisé, réenregistré par une autre application, ou n'avoir jamais été daté. Le compte a aussi pu être supprimé. Demandez le PDF d'origine. Cela ne veut pas dire que son contenu est faux.",
          "No record for this exact file. It may have been modified, scanned, re-saved, or never registered. Ask for the original PDF. This does not mean its content is false.",
        );
    } catch (e) {
      if (tour === dernier)
        montrer(
          "La vérification n'a pas fonctionné",
          "Vérifiez votre connexion, puis réessayez.",
          "Something went wrong. Please try again.",
        );
    }
  };
})();
