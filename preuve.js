/* HabitaScan : vérification publique de la date d'un état des lieux (pages /preuve et /proof).
   L'empreinte du fichier est calculée sur l'appareil ; la fonction verifier_preuve de Supabase renvoie la première date
   d'enregistrement de ce fichier exact, ou rien. Le fichier n'est jamais envoyé. */
(function () {
  var SB = "https://oyiiaqyepihkawzkkjpi.supabase.co",
    CLE = "sb_publishable_LhDVlSvpyM-bkW-QSp0lsw_wgNIsELX";
  var zone = document.getElementById("resultat"),
    choix = document.getElementById("pdf"),
    dernier = 0;

  var EN = document.documentElement.lang.slice(0, 2) === "en",
    T = EN
      ? {
          attente: "Checking…",
          oui: ["Registered on ", " (Montréal time)"],
          ouiTexte: "This is exactly the file that was registered that day. It has not been modified since.",
          non: "No record for this file",
          nonTexte:
            "The file may have been modified, scanned, re-saved by another app, or never registered. The account may also have been deleted. Ask for the original PDF. This does not mean its content is false.",
          panne: "The check did not work",
          panneTexte: "Check your connection, then try again.",
        }
      : {
          attente: "Vérification…",
          oui: ["Enregistré le ", " (heure de Montréal)"],
          ouiTexte: "Ce fichier est exactement celui qui a été enregistré ce jour-là. Il n'a pas été modifié depuis.",
          non: "Aucun enregistrement pour ce fichier",
          nonTexte:
            "Le fichier a pu être modifié, numérisé, réenregistré par une autre application, ou n'avoir jamais été daté. Le compte a aussi pu être supprimé. Demandez le PDF d'origine. Cela ne veut pas dire que son contenu est faux.",
          panne: "La vérification n'a pas fonctionné",
          panneTexte: "Vérifiez votre connexion, puis réessayez.",
        };

  function montrer(titre, texte) {
    zone.textContent = "";
    [
      ["h3", titre],
      ["p", texte],
    ].forEach(function (x) {
      var e = document.createElement(x[0]);
      e.textContent = x[1];
      zone.appendChild(e);
    });
    zone.hidden = false;
  }
  function date(iso) {
    return new Date(iso).toLocaleString(EN ? "en-CA" : "fr-CA", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "America/Toronto",
    });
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
    montrer(T.attente, f.name);
    try {
      var r = await fetch(SB + "/rest/v1/rpc/verifier_preuve", {
        method: "POST",
        headers: { apikey: CLE, "Content-Type": "application/json" },
        body: JSON.stringify({ p_empreinte: await empreinte(f) }),
      });
      if (!r.ok) throw new Error("rpc " + r.status);
      var le = await r.json();
      if (tour !== dernier) return;
      if (le) montrer(T.oui[0] + date(le) + T.oui[1], T.ouiTexte);
      else montrer(T.non, T.nonTexte);
    } catch (e) {
      if (tour === dernier) montrer(T.panne, T.panneTexte);
    }
  };
})();
