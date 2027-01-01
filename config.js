/* =====================================================================
   PERF LAB — CONFIGURATION
   ---------------------------------------------------------------------
   Laisse vide  -> MODE LOCAL : tout marche, données stockées sur l'appareil.
   Remplis      -> MODE CLOUD : compte + sync entre tous tes appareils.

   Où trouver ces valeurs : dashboard Supabase de ton projet →
   Project Settings → API → "Project URL" et "anon public" key.
   (La clé "anon" est publique et sûre à mettre ici : la sécurité vient
    des règles RLS définies dans schema.sql.)
   ===================================================================== */
window.CONFIG = {
  // Personnalisation de l'athlète (éditeur, vestiaire, boutique, sac) : mise de côté à la demande de Moss le 01/01/2027.
  // true la remet telle quelle : carte « Ton athlète » dans Moi, éditeur #/salle/avatar, sac dans la Salle 3D.
  PERSO_ATHLETE: false,
  // Démos avec l'athlète 3D (« Voir en 3D » dans les fiches, ancienne Salle 3D) : retirées à la demande de Moss le 01/01/2027.
  // true les remet telles quelles. « Ton bol » (#/salle/bol) n'en dépend pas.
  DEMO_3D: false,

  SUPABASE_URL: "",      // ex: "https://xxxxxxxx.supabase.co"
  SUPABASE_ANON_KEY: "", // ex: "eyJhbGciOi..."

  // Programmation (module « Ta semaine ») : Supabase pour ce module seulement.
  // Les bibliothèques et le sélecteur Moss / Souad restent en mode LOCAL.
  CYCLE_SUPABASE_URL: "https://jrffuxbzuzcejgmslfvz.supabase.co",
  CYCLE_SUPABASE_ANON_KEY: "sb_publishable_lSYUp9lEvPZGxDP3vY9hbQ_ZH4lsxWR" // clé « publishable » (remplace la clé anon)
};
