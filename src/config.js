/* Configuration : Supabase (clé publiable), liens officiels, seuils de prix. */

const SUPABASE_URL = "https://oyiiaqyepihkawzkkjpi.supabase.co";

const SUPABASE_KEY = "sb_publishable_LhDVlSvpyM-bkW-QSp0lsw_wgNIsELX";

export const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

/* Site d'Installo (marque sœur) : adresse Vercel tant que installo.ca n'est pas en ligne.
   Remplaçable sans redéployer par la ligne « lien_installo » de parametres_texte (https seulement). */
export const INSTALLO_DEFAUT = "https://installo-qc.vercel.app";

/* Seuils à valider avec les tests sur de vraies annonces. */
export const BAS = 0.75,
  HAUT = 1.4;
