// Accueil — page d'accueil sur mesure (custom app Spicetify)
// Deux onglets (Musique / Podcasts), un sous-menu chacun, et les titres likés en un clic.
// Données : requête GraphQL « home » de Spotify, filtrée par section ; bibliothèque via LibraryAPI.

const { React } = Spicetify;
const { useState, useEffect, useMemo, useRef, useLayoutEffect } = React;
const h = React.createElement;

// ---------- langue ----------
// tr() et pas t() : Spicetify emballe la custom app dans un module webpack (e, t, n) où t est
// l'objet des exports ; une fonction t au premier niveau l'écraserait et la page ne s'afficherait plus.
// Français si Spotify est en français, anglais sinon ; accueil:lang ("fr" | "en") force une langue.
// Les textes sont écrits en français dans le code ; tr() renvoie la traduction anglaise (EN) si besoin,
// et le texte tel quel s'il n'est pas traduit.
const LANG = (() => {
  try { const forced = Spicetify.LocalStorage.get("accueil:lang"); if (forced === "fr" || forced === "en") return forced; } catch {}
  return String(Spicetify.Locale?.getLocale?.() || navigator.language || "en").toLowerCase().startsWith("fr") ? "fr" : "en";
})();
const LOCALE = LANG === "fr" ? "fr-FR" : "en-US";
const EN = {
  "Affichage": "Display",
  "Automatismes": "Automations",
  "Stats d'écoute": "Listening stats",
  "Langue": "Language",
  "Nombre d'écoutes sur les cartes": "Play counts on cards",
  "Le compteur sur les pochettes de playlists et d'albums, et dans leur sous-titre.": "The counter on playlist and album covers, and in their subtitle.",
  "Panneau de gauche": "Left sidebar",
  "La bibliothèque de Spotify à gauche. Désactivé : tu navigues depuis l'accueil.": "Spotify's library on the left. Off: you navigate from the home page.",
  "Saisons automatiques": "Automatic seasons",
  "Crée et épingle la playlist de la nouvelle saison, et range la précédente dans SAISONS (si ce dossier existe).": "Creates and pins the new season's playlist, and files the previous one into SAISONS (if that folder exists).",
  "Avis de mise à jour": "Update notice",
  "Au démarrage de Spotify puis toutes les 6 h, regarde si une nouvelle version du thème est sortie (lit seulement version.json sur GitHub).": "When Spotify starts, then every 6 hours, checks whether a new version of the theme is out (only reads version.json on GitHub).",
  "Noter mes écoutes": "Record my plays",
  "Chaque titre écouté est noté sur cet ordinateur pour la page Stats. Désactivé : plus rien n'est noté, le déjà noté reste.": "Every track you play is recorded on this computer for the Stats page. Off: nothing more is recorded, what's already there stays.",
  "Importer l'historique étendu": "Import extended history",
  "Demande-le à Spotify (Compte → Confidentialité → « Historique de streaming étendu »), puis importe les fichiers Streaming_History_Audio_*.json reçus. Seuls titres, artistes, albums, dates et durées sont gardés.": "Request it from Spotify (Account → Privacy → \"Extended streaming history\"), then import the Streaming_History_Audio_*.json files you receive. Only titles, artists, albums, dates and durations are kept.",
  "Effacer les stats": "Clear stats",
  "Toutes les écoutes notées ici et importées, sur cet ordinateur.": "Every play recorded here and imported, on this computer.",
  "Effacer les {n} écoutes de tes stats ? C'est définitif.": "Delete the {n} plays from your stats? This can't be undone.",
  "Stats effacées": "Stats cleared",
  "Effacer": "Clear",
  "Comme Spotify": "Same as Spotify",
  "De l'accueil, des stats et des menus du thème. L'interface se recharge.": "For the home page, stats and the theme's menus. The interface reloads.",
  "Écoutes notées sur cet ordinateur depuis le {date}.": "Plays recorded on this computer since {date}.",
  "{n} écoutes importées de ton historique Spotify.": "{n} plays imported from your Spotify history.",
  "Pour remonter plus loin, importe ton historique Spotify depuis Paramètres.": "To go further back, import your Spotify history from Settings.",
  "← Accueil": "← Home",
  "{d} % par rapport à hier": "{d}% vs yesterday",
  "{d} % par rapport aux 7 jours d'avant": "{d}% vs the previous 7 days",
  "{d} % par rapport aux 30 jours d'avant": "{d}% vs the previous 30 days",
  "4 semaines": "4 weeks",
  "6 mois": "6 months",
  "1 an": "1 year",
  "Selon Spotify": "According to Spotify",
  "Le classement que Spotify calcule pour toi, sur tous tes appareils (l'ordre seulement, sans nombre d'écoutes).": "The ranking Spotify computes for you, across all your devices (order only, no play counts).",
  "Voir le top 50": "Show top 50",
  "réponse vide": "empty response",
  "Titres": "Tracks",
  "{n} écoutes": "{n} plays",
  "{n} écoute": "{n} play",
  "{n} jours": "{n} days",
  "{n} jour": "{n} day",
  "30 jours": "30 days",
  "7 jours": "7 days",
  "Activité": "Activity",
  "Artistes jamais écoutés avant cette période.": "Artists you had never played before this period.",
  "Autre": "Other",
  "Cette année": "This year",
  "Chaque titre écouté est noté à partir d'aujourd'hui, sur cet ordinateur. Reviens après quelques morceaux, ou importe ton historique Spotify pour remonter plus loin.": "Every track you play is recorded from today on, on this computer. Come back after a few songs, or import your Spotify history to go further back.",
  "D'après tes dossiers de style : rien de classé sur cette période.": "Based on your style folders: nothing classified in this period.",
  "{pct} % de l'écoute classée, d'après les artistes de tes dossiers de style.": "{pct}% of listening classified, based on the artists in your style folders.",
  "D'où tu écoutes": "Where you listen from",
  "Depuis toujours": "All time",
  "En boucle": "On repeat",
  "Habitudes": "Habits",
  "Heure de pointe": "Peak hour",
  "Import impossible : ": "Import failed: ",
  "Import retiré.": "Import removed.",
  "Importer…": "Import…",
  "Jours consécutifs avec au moins une écoute, jusqu'à aujourd'hui.": "Consecutive days with at least one play, up to today.",
  "Import… fichier {i} sur {n}": "Importing… file {i} of {n}",
  "Les plus passés": "Most skipped",
  "Les écoutes sont notées sur cet ordinateur à partir de maintenant.": "Plays are recorded on this computer from now on.",
  "Part des titres lancés puis passés avant 30 secondes.": "Share of tracks started and skipped within 30 seconds.",
  "Playlists, albums et radios d'où viennent tes écoutes (notées ici seulement).": "Playlists, albums and radios your plays come from (recorded here only).",
  "Plus longue séance": "Longest session",
  "Podcasts": "Podcasts",
  "Radio": "Radio",
  "Recherche": "Search",
  "Retirer l'import": "Remove import",
  "Retirer les {n} écoutes importées ? Celles notées ici restent.": "Remove the {n} imported plays? Those recorded here stay.",
  "Rien sur cette période.": "Nothing in this period.",
  "Rien à importer : ces fichiers ne contiennent pas d'écoutes Spotify, ou elles sont déjà là.": "Nothing to import: these files contain no Spotify plays, or they're already here.",
  "Selon l'heure": "By hour",
  "Selon le jour": "By day",
  "Spotify ne publie pas ce chiffre : estimation courante de ce qu'une écoute de plus de 30 s rapporte aux ayants droit.": "Spotify doesn't publish this figure: a common estimate of what a play over 30 s pays rights holders.",
  "Stats indisponibles : ": "Stats unavailable: ",
  "Styles": "Styles",
  "Tes stats démarrent maintenant": "Your stats start now",
  "Top albums": "Top albums",
  "Top artistes": "Top artists",
  "Top titres": "Top tracks",
  "artistes": "artists",
  "avant 30 s d'écoute": "within 30 s",
  "d'affilée": "day streak",
  "d'écoute": "listened",
  "estimation : ~0,004 $ par écoute": "estimate: ~$0.004 per play",
  "l'extension accueil-core.js n'est pas chargée": "the accueil-core.js extension isn't loaded",
  "nouveaux artistes": "new artists",
  "par jour en moyenne": "per day on average",
  "pas encore d'historique avant": "no earlier history yet",
  "passé {n} fois": "skipped {n} times",
  "record : {n} j": "best: {n} d",
  "reversés aux artistes": "paid to artists",
  "titres différents": "unique tracks",
  "titres passés": "skipped",
  "{n} fois le {date}": "{n} times on {date}",
  "{n} titres découverts": "{n} tracks discovered",
  "{n} écoutes importées, du {from} au {to}.": "{n} plays imported, from {from} to {to}.",
  "{n} écoutes importées.": "{n} plays imported.",
  "écoutes": "plays",
  "Musique": "Music",
  "Podcasts & livres": "Podcasts & books",
  "Mes playlists": "My playlists",
  "Mes albums": "My albums",
  "Plus tard": "Later",
  "Mix pour moi": "Mixes for me",
  "Nouveautés": "New releases",
  "Découvrir": "Discover",
  "Nouveaux épisodes": "New episodes",
  "Reprendre": "Resume",
  "Mes podcasts": "My shows",
  "Livres audio": "Audiobooks",
  "Derniers épisodes de tes émissions": "Latest episodes from your shows",
  "À reprendre": "Pick up where you left off",
  "Mes livres audio": "My audiobooks",
  "Aucun livre audio dans ta bibliothèque : en voici quelques-uns pour toi.": "No audiobooks in your library yet — here are a few for you.",
  "Playlists des autres": "Other people's playlists",
  "Playlists Spotify": "Spotify playlists",
  "Aucune playlist": "No playlists",
  "Importer d'autres fichiers": "Import more files",
  "Remonter plus loin : importer ton historique Spotify": "Go further back: import your Spotify history",
  "Artiste": "Artist",
  "Livre audio": "Audiobook",
  "Émission": "Show",
  "Dossier": "Folder",
  "Toi": "You",
  "Ta playlist": "Your playlist",
  "Épisode": "Episode",
  "Saison en cours": "Current season",
  "Tes titres de toujours": "Your all-time favorites",
  "Tes épisodes": "Your episodes",
  "Épisodes enregistrés": "Saved episodes",
  "Titres likés": "Liked Songs",
  "Lecture ou aléatoire": "Play or shuffle",
  "Lecture aléatoire": "Shuffle",
  "Lire": "Play",
  "Lire ": "Play ",
  "Lâcher pour ajouter": "Drop to add",
  "Lâcher pour liker": "Drop to like",
  "Titres likés — glisser pour réorganiser": "Liked Songs — drag to reorder",
  "Retirer de l'accueil": "Unpin from home",
  "Épingle une playlist": "Pin a playlist or album",
  "Clic droit → Épingler sur l'accueil": "Right-click → Pin to home",
  "Glisse une pochette ici": "Drag a cover here",
  "Lâcher pour épingler": "Drop to pin",
  "Annuler": "Undo",
  "Remis en place": "Back where they were",
  "Impossible de tout remettre en place": "Couldn't put everything back",
  "Retiré de {name}": "Taken out of {name} again",
  "Impossible de le retirer": "Couldn't take it out again",
  "Maintiens ici pour les ouvrir": "Hold here to open them",
  "Lâcher pour remplacer": "Drop to swap",
  "Déjà épinglé": "Already pinned",
  "{a} remplace {b}": "{a} pinned in place of {b}",
  "Clic droit sur une playlist, un album, un artiste ou un dossier → « Épingler sur l'accueil »": "Right-click a playlist, album, artist or folder → “Pin to home”",
  "Clic droit sur une émission ou un livre audio → « Épingler sur l'accueil » pour le retrouver ici.": "Right-click a show or audiobook → “Pin to home” to keep it here.",
  "Tout": "All",
  "Titres": "Tracks",
  "Artistes": "Artists",
  "Écouté": "Played",
  "Retirer de « Plus tard »": "Remove from Later",
  "Rien pour l'instant. Clic droit sur un titre, un album, une playlist ou un artiste → « Écouter plus tard ».": "Nothing yet. Right-click a track, album, playlist or artist → “Listen later”.",
  "Plus écoutées": "Most played",
  "Récentes": "Recent",
  "Pas écoutés depuis longtemps": "Not played lately",
  "En cours": "Left halfway",
  "Ceux que tu as laissés en route, le dernier d'abord ; ouvre-en un pour reprendre": "The ones you stopped partway through, the latest first; open one to continue",
  "Rien en cours. Ce que tu écoutes dans l'ordre et laisses en route se retrouve ici.": "Nothing left halfway. What you play in order and stop partway through shows up here.",
  "Ceux que tu n'as pas écoutés depuis le plus longtemps d'abord": "The ones you haven't played for longest first",
  "Plus écoutés": "Most played",
  "Récents": "Recent",
  "Ajoutés": "Added",
  "Sortie ↓": "Release ↓",
  "Sortie ↑": "Release ↑",
  "Date de sortie, les plus récents d'abord": "Release date, newest first",
  "Date de sortie, les plus anciens d'abord": "Release date, oldest first",
  "Anciennes": "Oldest",
  "Ranger": "Tidy up",
  "Par écoute récente, en attendant le nombre d'écoutes": "By recent plays, until play counts build up",
  "Discographie complète": "Full discography",
  "Dans ta bibliothèque": "In your library",
  "✓ dans ta bibliothèque": "✓ in your library",
  "page de l'artiste": "artist page",
  "← Retour": "← Back",
  "Albums": "Albums",
  "Singles": "Singles",
  "Compilations": "Compilations",
  "Compilation": "Compilation",
  "discographie introuvable": "discography not found",
  "Suggestions de rangement": "Tidy up",
  "Actualiser": "Refresh",
  "Fermer": "Close",
  "Mal rangées": "Misfiled",
  "En vrac": "Loose",
  "Pas écoutées depuis plus d'un an": "Not played in over a year",
  "Archiver": "Archive",
  "Ignorer": "Dismiss",
  "Tout {style}": "All {style}",
  "Autres": "Others",
  "Sous-dossiers à créer": "Subfolders to create",
  "À ranger dans un sous-dossier": "To put in a folder you have",
  "À la racine de {from}, proche du sous-dossier {sub}": "At the top level of {from}, close to the {sub} subfolder",
  "dans {label} · {n} playlists": "in {label} · {n} playlists",
  "Créer le sous-dossier": "Create subfolder",
  "Nom du sous-dossier": "Subfolder name",
  "Nom du dossier": "Folder name",
  "Créer le dossier": "Create folder",
  "Dossiers à créer": "Folders to create",
  "Dossier « {name} » créé ({n} playlists)": "Folder \"{name}\" created ({n} playlists)",
  "{n} playlists aux mêmes artistes": "{n} playlists that share artists",
  "En vrac ; partage des artistes avec le dossier {sub}": "Loose; shares artists with the {sub} folder",
  "Nouveau dossier": "New folder",
  "Nouveau sous-dossier": "New subfolder",
  "Remettre dans la proposition": "Put back in the suggestion",
  "Retirer de la proposition": "Remove from the suggestion",
  "dossier non créé": "folder not created",
  "Spotify a refusé le déplacement": "Spotify refused the move",
  "Sous-dossier « {name} » créé, mais {n} playlists n'ont pas pu y être déplacées": "Subfolder \"{name}\" created, but {n} playlists couldn't be moved into it",
  "Sous-dossier « {name} » créé dans {label} ({n} playlists)": "Subfolder \"{name}\" created in {label} ({n} playlists)",
  "Playlists mal rangées, en vrac ou en sommeil, sous-dossiers à créer": "Suggests folders for your playlists, and finds the ones you no longer play",
  "Rien à ranger : ta bibliothèque est en ordre.": "Nothing to tidy: your library is in order.",
  "Analyse impossible : ": "Analysis failed: ",
  "Rangement impossible : ": "Couldn't move: ",
  "Rien à afficher ici pour le moment.": "Nothing to show here yet.",
  "Aucun album enregistré. Aime un album pour le retrouver ici.": "No saved albums yet. Save one and it shows up here.",
  "Rien dans ce style ici.": "Nothing in this style here.",
  "Rien dans cette ambiance ici.": "Nothing with this mood here.",
  "Styles": "Styles",
  "Ambiances": "Moods",
  "Filtrer par styles ou par ambiances": "Filter by styles or moods",
  "Trier": "Sort",
  "En sortir un au hasard": "Pull one at random",
  "Moins": "Less",
  "D'après les dossiers de ta bibliothèque": "Based on your library's folders",
  "D'après les caractéristiques audio de Spotify : énergie, valence (joyeux ↔ triste), dansabilité…": "Based on Spotify's audio features: energy, valence (happy ↔ sad), danceability…",
  "Analyse des ambiances de ta bibliothèque… {done}/{total} playlists (une fois par semaine)": "Analyzing your library's moods… {done}/{total} playlists (once a week)",
  "Ambiances indisponibles : {error}": "Moods unavailable: {error}",
  "Lecture des ambiances…": "Reading moods…",
  "aucun titre dans cette ambiance": "no track with this mood",
  "aucun titre analysable": "no track could be analyzed",
  "Dansant": "Danceable",
  "Festif": "Upbeat",
  "Intense": "Intense",
  "Feel good": "Feel good",
  "Chill": "Chill",
  "Doux / Mélancolique": "Soft / Melancholic",
  "Acoustique": "Acoustic",
  "Concentration": "Focus",
  "Variée": "Varied",
  "Mixte": "Mixed",
  "Lecture impossible : ": "Can't play: ",
  "Aujourd'hui": "Today",
  "Hier": "Yesterday",
  "Titre": "Track",
  "Ajout impossible : ": "Couldn't add: ",
  "Astuce : range tes playlists dans des dossiers (Électro, Rap, Jazz…) pour filtrer et lancer par style.": "Tip: sort your playlists into folders (Electronic, Rap, Jazz…) to filter and play by style.",
  "Impossible de charger ça pour l'instant.": "Couldn't load this just now.",
  "Réessayer": "Retry",
  "Chargement…": "Loading…",
  "Réduire": "Show less",
  "Il y a {n} j": "{n} d ago",
  "{n} titres": "{n} tracks",
  "Déjà dans {name}": "Already in {name}",
  "{n} titre ajouté à {name}": "{n} track added to {name}",
  "{n} titres ajoutés à {name}": "{n} tracks added to {name}",
  "{n} titre ajouté aux titres likés": "{n} track added to Liked Songs",
  "{n} titres ajoutés aux titres likés": "{n} tracks added to Liked Songs",
  " · {n} écoute": " · {n} play",
  " · {n} écoutes": " · {n} plays",
  "Rangée dans {from}, mais {pct} de ses artistes ({known} reconnus sur {total}) relèvent de {to}": "Filed in {from}, but {pct} of its artists ({known} of {total} recognized) belong to {to}",
  "À la racine ; {pct} de ses artistes ({known} reconnus sur {total}) relèvent de {to}": "At the root; {pct} of its artists ({known} of {total} recognized) belong to {to}",
  "Dernière écoute : {date}": "Last played: {date}",
  "Écoutes comptées depuis le {since}, tous appareils (une écoute = un lancement), puis par écoute récente": "Plays counted since {since}, all devices (one play = one start), then by recent plays",
  "{n} titre": "{n} track",
  "{name} — glisser pour réorganiser": "{name} — drag to reorder",
  "Tout afficher ({n})": "Show all ({n})",
  "Afficher plus ({n} restants)": "Show more ({n} left)",
  "Analyse des styles de ta bibliothèque… {done}/{total} playlists (une seule fois)": "Analyzing your library's styles… {done}/{total} playlists (one time only)",
  "Lancer tout {style} en aléatoire": "Shuffle all of {style}",
  "« {name} » rangée dans {label}": "“{name}” moved to {label}",
  "Déplacer vers {label}": "Move to {label}",
  "Analyse de ta bibliothèque… {done}/{total} playlists": "Analyzing your library… {done}/{total} playlists",
  "« {name} » archivée dans {folder}": "“{name}” archived in {folder}",
  "Spotify ne garde pas de date d'écoute pour {n} playlist : celles qui dorment ne peuvent pas toutes être repérées.": "Spotify keeps no play date for {n} playlist, so dormant ones can't all be spotted.",
  "Spotify ne garde pas de date d'écoute pour {n} playlists : celles qui dorment ne peuvent pas toutes être repérées.": "Spotify keeps no play date for {n} playlists, so dormant ones can't all be spotted.",
  "Lecture des dates de sortie… {done}/{total} (une seule fois)": "Reading release dates… {done}/{total} (one time only)",
  "▶ Lire les titres ({n})": "▶ Play tracks ({n})",
  "Retirer les écoutés ({n})": "Remove played ({n})",
  "{n} sorties · ": "{n} releases · ",
  "Spotify a changé une partie de ses API internes.": "Spotify changed some of its internal APIs.",
  " Certaines fonctions peuvent ne plus marcher ({list}). Mets à jour le thème depuis ": " Some features may stop working ({list}). Update the theme from ",
  ", ou attends une mise à jour de Spicetify.": ", or wait for a Spicetify update.",
  "Seuls les titres peuvent être likés": "Only tracks can be liked",
  "Déjà dans les titres likés": "Already in Liked Songs",
  "Déjà liké": "Already liked",
  "Tous": "All",
  "Nouvelle version du thème : {latest}": "New theme version: {latest}",
  " (installée : {current}). ": " (installed: {current}). ",
  "Récupère la dernière version sur ": "Get the latest version on ",
  " et relance le script d'installation. ": " and run the install script again. ",
  "Paramètres": "Settings",
  "Séparer les playlists par propriétaire": "Split playlists by owner",
  "Mes playlists en trois colonnes : les tiennes, celles des autres, celles de Spotify. Désactivé : une seule grille.": "My playlists in three columns: yours, other people's, Spotify's. Off: a single grid.",
  "Toutes les playlists": "All playlists",
  "Chercher": "Search",
  "Tout à plat": "All",
  "Dossiers": "Folders",
  "Tout, sans dossiers": "Everything in one grid, no folders",
  "Rangé par dossier": "Sorted by folder",
  "Hors dossier": "Not in a folder",
  "Dans aucun dossier": "Playlists that are in no folder",
  "Un album va avec le dossier où ses artistes sont le plus": "An album goes with the folder its artists are in most",
  "À la racine de {name}": "Straight in {name}",
  "1 sous-dossier": "1 folder inside",
  "{n} sous-dossiers": "{n} folders inside",
  "Retour à {name}": "Back to {name}",
  "{n} playlists": "{n} playlists",
  "{n} playlist": "{n} playlist",
  "{n} albums": "{n} albums",
  "{n} album": "{n} album",
  "Tout afficher ({n})": "Show all {n}",
  "Montrer tout": "Show everything",
  "Lâcher pour ranger ici": "Drop to put it here",
  "Déjà dans {name}.": "Already in {name}.",
  "Rien dans ce dossier.": "Nothing in this folder.",
  "Podcasts & livres audio": "Podcasts & audiobooks",
  "Ambiance · aléatoire": "Mood · shuffled",
  "Un instant…": "One moment…",
  "Lancer {name} en aléatoire": "Shuffle {name}",
  "Épingler en haut": "Pin to the top",
  "Retirer du haut": "Unpin from the top",
  "Rien ne correspond à « {q} ».": "Nothing matches “{q}”."
};
function tr(fr, vars) {
  let text = LANG === "en" && EN[fr] !== undefined ? EN[fr] : fr;
  if (vars) text = text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return text;
}

const PLAYS_KEY = "accueil:plays"; // alimenté par l'extension accueil-core.js
const CACHE_MS = 5 * 60 * 1000;
const cache = {};

// ---------- styles ----------
// Référence : des dossiers de premier niveau de la bibliothèque, un dossier = un style. Chaque artiste
// prend le style du dossier où il apparaît le plus ; le reste (albums, mix, nouveautés…) est classé
// par vote de ses artistes. Les sous-dossiers d'un style donnent des sous-filtres. Une playlist
// mixte (deux styles nets, aucun majoritaire) a un second style : elle apparaît sous les deux filtres.
// Dossiers de style et leurs noms d'affichage. Si la bibliothèque en contient au moins un, seuls
// ceux-là comptent (les autres dossiers — humeurs, partages… — sont ignorés) ; sinon, chaque dossier
// de premier niveau est un style, sous son propre nom (capitales adoucies).
const STYLE_LABELS = {
  "ELECTRO": "Électro",
  "HIP-HOP / RAP": "Hip-hop / Rap",
  "JAZZ / BLUES": "Jazz / Blues",
  "SOUL / FUNK": "Soul / Funk",
  "INDIE / TRIP-HOP": "Indie / Trip-hop",
  "CLASSIQUE": "Classique",
};
const IGNORED_FOLDERS = new Set(["SAISONS"]); // rangement des saisons (accueil-core.js), pas un style
const MIXED = "Mixte";
const styleLabel = (name) =>
  STYLE_LABELS[name] ||
  (name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s/&-])(\p{L})/gu, (m, sep, c) => sep + c.toUpperCase()) : name);
const hasPlaylist = (f) => (f.items || []).some((i) => i.type === "playlist" || (i.type === "folder" && hasPlaylist(i)));
// Dossiers de style dans l'ordre de la bibliothèque : [{ label, folder }]
function styleFoldersOf(tree) {
  const folders = tree.items.filter((i) => i.type === "folder" && !IGNORED_FOLDERS.has(i.name) && hasPlaylist(i));
  const listed = folders.filter((f) => STYLE_LABELS[f.name]);
  return (listed.length ? listed : folders).map((folder) => ({ label: styleLabel(folder.name), folder }));
}
const STYLE_KEY = "accueil:styles";
const STYLE_TTL = 7 * 86400000;
let styleIndexPromise = null;
let styleProgress = null; // { done, total } pendant la construction de l'index
const styleListeners = new Set();
const notifyStyles = () => styleListeners.forEach((f) => f());

const warn = (where, e) => console.warn("[accueil]", where, e);

function lsGet(key) {
  try { return JSON.parse(Spicetify.LocalStorage.get(key) || "null"); } catch { return null; }
}
function lsSet(key, value) {
  try { Spicetify.LocalStorage.set(key, JSON.stringify(value)); } catch {}
}

// ---------- paramètres ----------
// Réglages de l'accueil (panneau Paramètres), gardés dans accueil:settings. Pour en ajouter un :
// une valeur par défaut dans SETTINGS_DEFAULTS et une ligne dans SETTINGS. Ceux marqués « core »
// sont lus par l'extension accueil-core.js (accueilSetting), avec les mêmes valeurs par défaut.
const SETTINGS_KEY = "accueil:settings";
// chipAxis : sélecteur Styles | Ambiances des barres de chips (pas dans le panneau, il se règle sur place).
// nibify: splitPlaylists off until chosen (src/lib/views.ts TWOD_DEFAULTS, the same)
const SETTINGS_DEFAULTS = { splitPlaylists: false, showPlays: true, showSidebar: false, seasons: true, updateCheck: true, recordPlays: true, chipAxis: "styles" };
const SETTINGS = [
  { section: "Affichage", items: [
    { key: "splitPlaylists", label: "Séparer les playlists par propriétaire", desc: "Mes playlists en trois colonnes : les tiennes, celles des autres, celles de Spotify. Désactivé : une seule grille." },
    { key: "showPlays", label: "Nombre d'écoutes sur les cartes", desc: "Le compteur sur les pochettes de playlists et d'albums, et dans leur sous-titre." },
    { key: "showSidebar", label: "Panneau de gauche", desc: "La bibliothèque de Spotify à gauche. Désactivé : tu navigues depuis l'accueil." }, // core
  ] },
  { section: "Automatismes", items: [
    { key: "seasons", label: "Saisons automatiques", desc: "Crée et épingle la playlist de la nouvelle saison, et range la précédente dans SAISONS (si ce dossier existe)." }, // core
    { key: "updateCheck", label: "Avis de mise à jour", desc: "Au démarrage de Spotify puis toutes les 6 h, regarde si une nouvelle version du thème est sortie (lit seulement version.json sur GitHub)." }, // core
  ] },
];
const readSettings = () => ({ ...SETTINGS_DEFAULTS, ...(lsGet(SETTINGS_KEY) || {}) });
// [réglages, set(patch)] ; tous les composants qui l'utilisent suivent le changement.
function useSettings() {
  const [settings, setSettings] = useState(readSettings);
  useEffect(() => {
    const refresh = () => setSettings(readSettings());
    window.addEventListener("accueil:settings", refresh);
    return () => window.removeEventListener("accueil:settings", refresh);
  }, []);
  const set = (patch) => {
    lsSet(SETTINGS_KEY, { ...readSettings(), ...patch });
    window.dispatchEvent(new Event("accueil:settings"));
  };
  return [settings, set];
}

async function pool(items, size, fn) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      try { await fn(item); } catch {}
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
}

async function trackArtists(uri, limit) {
  const r = await Spicetify.Platform.PlaylistAPI.getContents(uri, { limit });
  return (r.items || []).flatMap((t) => (t.artists || []).map((a) => a.uri)).filter(Boolean);
}

// Second style d'une playlist mixte : les deux premiers styles de ses artistes pèsent chacun au moins
// 30 %, aucun ne dépasse 55 %, sur au moins 10 artistes reconnus. tally : { style: nb d'artistes }.
function secondStyle(tally, known, own) {
  if (known < 10) return null;
  const [a, b] = Object.entries(tally).sort((x, y) => y[1] - x[1]);
  if (!b || a[1] / known >= 0.55 || b[1] / known < 0.3) return null;
  const other = a[0] !== own ? a[0] : b[0];
  return other !== own ? other : null;
}

async function buildStyleIndex() {
  const folders = styleFoldersOf(await Spicetify.Platform.RootlistAPI.getContents({}));
  const styles = folders.map((f) => f.label);
  const playlists = {}, subs = {}, also = {};
  // sub : sous-dossier de premier niveau dans le dossier de style (les niveaux plus profonds y comptent)
  const walk = (items, style, sub) => {
    for (const i of items) {
      if (i.type === "folder") walk(i.items || [], style, sub || i.name);
      else if (i.type === "playlist") { playlists[i.uri] = style; if (sub) subs[i.uri] = sub; }
    }
  };
  for (const { label, folder } of folders) walk(folder.items || [], label, null);

  const votes = {}; // artiste → { style: nb de titres }, pour le style des artistes
  const pvotes = {}; // artiste → { style: nb de playlists }, pour repérer les playlists mixtes
  const artistsOf = {};
  const uris = Object.keys(playlists);
  styleProgress = { done: 0, total: uris.length };
  notifyStyles();
  const artistNames = {};
  await pool(uris, 6, async (uri) => {
    const style = playlists[uri];
    try {
      const r = await Spicetify.Platform.PlaylistAPI.getContents(uri, { limit: 150 });
      const list = [];
      for (const t of r.items || []) for (const a of t.artists || []) if (a.uri) { list.push(a.uri); artistNames[a.uri] = a.name; }
      for (const a of list) {
        const v = (votes[a] ||= {});
        v[style] = (v[style] || 0) + 1;
      }
      artistsOf[uri] = [...new Set(list)];
      for (const a of artistsOf[uri]) { const v = (pvotes[a] ||= {}); v[style] = (v[style] || 0) + 1; }
    } finally {
      styleProgress.done += 1;
      if (styleProgress.done % 8 === 0) notifyStyles();
    }
  });

  const artists = {};
  for (const [a, v] of Object.entries(votes)) {
    const best = Object.entries(v).sort((x, y) => y[1] - x[1])[0][0];
    artists[a] = styles.indexOf(best);
  }
  // Style de chaque artiste compté sans la playlist examinée (sinon il voterait toujours pour son dossier).
  for (const [uri, own] of Object.entries(playlists)) {
    const tally = {};
    let known = 0;
    for (const a of artistsOf[uri] || []) {
      const v = { ...pvotes[a], [own]: pvotes[a][own] - 1 };
      const best = Object.entries(v).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1])[0];
      if (!best) continue;
      known += 1;
      tally[best[0]] = (tally[best[0]] || 0) + 1;
    }
    const other = secondStyle(tally, known, own);
    if (other) also[uri] = other;
  }
  // Style par nom d'artiste (en minuscules) : pour l'historique importé, qui ne donne que les noms.
  const byName = {};
  for (const [a, st] of Object.entries(artists)) if (artistNames[a]) byName[artistNames[a].toLowerCase()] = st;
  const idx = { v: 4, at: Date.now(), styles, playlists, subs, also, artists, byName, items: {} };
  lsSet(STYLE_KEY, idx);
  styleProgress = null;
  notifyStyles();
  return idx;
}

function getStyleIndex() {
  if (!styleIndexPromise) {
    const cached = lsGet(STYLE_KEY);
    // v4 : styles par nom d'artiste, pour les stats (index plus ancien : à reconstruire)
    styleIndexPromise = cached?.v === 4 && Date.now() - cached.at < STYLE_TTL ? Promise.resolve(cached) : buildStyleIndex();
    styleIndexPromise.catch(() => { styleIndexPromise = null; styleProgress = null; notifyStyles(); });
  }
  return styleIndexPromise;
}

// { style, also } : style majoritaire des artistes (Mixte sans majorité), et second style si mixte
function voteStyle(artistUris, idx) {
  const count = {};
  let known = 0;
  for (const a of artistUris) {
    const s = idx.artists[a];
    if (s === undefined) continue;
    known += 1;
    count[idx.styles[s]] = (count[idx.styles[s]] || 0) + 1;
  }
  if (!known || (artistUris.length > 3 && known < 3)) return { style: MIXED };
  const [best, n] = Object.entries(count).sort((x, y) => y[1] - x[1])[0];
  const also = secondStyle(count, known, best);
  return { style: (also || n / known >= 0.4) ? best : MIXED, also };
}

let styleSaveTimer;
async function styleOf(card, idx) {
  if (idx.playlists[card.uri]) return idx.playlists[card.uri];
  if (idx.items[card.uri]) return idx.items[card.uri];
  let style = MIXED, also = null;
  if (card.uri.startsWith("spotify:artist:")) style = idx.artists[card.uri] !== undefined ? idx.styles[idx.artists[card.uri]] : MIXED;
  else if (card.artistUris?.length) ({ style, also } = voteStyle(card.artistUris, idx));
  else if (card.uri.startsWith("spotify:playlist:")) ({ style, also } = voteStyle(await trackArtists(card.uri, 60), idx));
  idx.items[card.uri] = style;
  if (also) idx.also[card.uri] = also;
  // nibify: every few seconds while it goes on, not only at the end: closing Spotify halfway lost all of it
  styleSaveTimer ??= setTimeout(() => { styleSaveTimer = null; lsSet(STYLE_KEY, idx); }, 3000);
  return style;
}

// ---------- ambiances ----------
// D'après les caractéristiques audio de Spotify : l'endpoint interne audio-attributes (celui de l'app ;
// l'API publique les refuse aux applis tierces depuis 2024). Chaque titre reçoit une ambiance selon
// son énergie, sa valence (joyeux ↔ triste), sa dansabilité, son côté acoustique ou instrumental. Un
// élément (playlist, album, artiste) prend celles qui couvrent au moins 35 % de ses titres (deux au
// plus, la première pouvant se contenter de 25 %), sinon « Variée ». Les seuils sont relatifs à la
// bibliothèque — « énergique » veut dire énergique pour toi — et refaits chaque semaine avec l'index.
const MOODS = ["Dansant", "Festif", "Intense", "Feel good", "Chill", "Doux / Mélancolique", "Acoustique", "Concentration"];
const VARIED = "Variée";
const MOOD_KEY = "accueil:moods";
const MOOD_V = 3; // (3: Focus is calm)
const MOOD_TTL = 7 * 86400000;
let moodIndexPromise = null;
let moodProgress = null; // { done, total } pendant la construction de l'index
let moodError = null; // message si Spotify ne fournit plus les caractéristiques audio
const moodListeners = new Set();
const notifyMoods = () => moodListeners.forEach((f) => f());

// nibify: what was read of each song is kept while Spotify runs (the same songs come up in many playlists), and a busy
// Spotify (429) is waited for rather than given up on
const nibFeatures = new Map();
// (only what the moods are decided by: the addresses and the rest were half of it, for thousands of songs)
const NIB_FEATURES = ["uri", "energy", "valence", "danceability", "tempo", "loudness", "acousticness", "instrumentalness", "speechiness", "mode"];
async function audioFeatures(trackUris) {
  const wanted = [...new Set(trackUris.filter((u) => u?.startsWith("spotify:track:")))];
  for (const x of await readAudioFeatures(wanted.filter((u) => !nibFeatures.has(u)))) {
    const kept = Object.fromEntries(NIB_FEATURES.map((k) => [k, x[k]]));
    nibFeatures.set(x.uri || `spotify:track:${x.id}`, kept);
  }
  return wanted.map((u) => nibFeatures.get(u)).filter(Boolean);
}
async function readAudioFeatures(trackUris) {
  const ids = [...new Set(trackUris.filter((u) => u?.startsWith("spotify:track:")).map((u) => u.split(":")[2]))];
  const token = Spicetify.Platform.AuthorizationAPI.getState().token.accessToken;
  const out = [];
  for (let i = 0; i < ids.length; i += 30) { // 30 titres par requête au plus
    const ask = () => fetch(`https://spclient.wg.spotify.com/audio-attributes/v1/audio-features?ids=${ids.slice(i, i + 30).join(",")}`,
      { headers: { Authorization: `Bearer ${token}` } });
    let r = await ask();
    for (let n = 0; r.status === 429 && n < 3; n++) {
      await new Promise((ok) => setTimeout(ok, 1000 * Math.min(10, Number(r.headers.get("Retry-After")) || 2 ** n)));
      r = await ask();
    }
    if (!r.ok) throw Object.assign(new Error(`caractéristiques audio : HTTP ${r.status}`), { audio: true });
    out.push(...((await r.json()).audio_features || []).filter(Boolean));
  }
  return out;
}

// Titres d'un élément, pour en lire l'ambiance : 60 premiers d'une playlist, tout l'album, top 10 d'un artiste.
// nibify: of a long playlist, 90 songs spread over all of it, not the first 60 (often the oldest); `all`: every song, to play.
const MOOD_SONGS = 90;
const nibSpread = (list, n) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]));
async function moodTracks(uri, all = false) {
  const [, kind, id] = uri.split(":");
  const fromGids = (list) => list.map((t) => t.gid && "spotify:track:" + Spicetify.URI.hexToId(t.gid)).filter(Boolean);
  if (kind === "playlist") {
    const songs = ((await Spicetify.Platform.PlaylistAPI.getContents(uri, { limit: 500 })).items || []).map((i) => i.uri).filter((u) => u?.startsWith("spotify:track:"));
    return all ? songs : nibSpread(songs, MOOD_SONGS);
  }
  if (kind === "album") return fromGids(((await albumMeta(uri)).disc || []).flatMap((d) => d.track || []));
  if (kind === "artist") {
    const tops = (await spMeta("artist", id)).top_track || [];
    return fromGids((tops.find((t) => t.country === "FR") || tops[0])?.track || []);
  }
  return [];
}

// nibify: how moods are decided. Before, a song fell into one mood by a few hard cut-offs (a hair over a line was another
// mood) and a playlist took its most common one, so nearly everything came out as the library's commonest. Now:
// - A song is described by all that tells: energy with loudness, mood (valence), danceability, tempo, acousticness,
//   instrumentalness, speech, major or minor; each as Spotify measures it, and a little by where it stands in your library (more of
//   that, and heavy rock was Chill to someone with much of it).
// - Each mood is a point among those, with what matters to it weighing more, and a song belongs to each by how near it
//   lies: 60 % this, 25 % that.
// - An album or playlist adds its songs up, and what counts is what it has more of than your library as a whole does.
// - A playlist's own name counts too, when it says it ("Gym", "Sad songs", "Study").
const RANKED = ["energy", "valence", "danceability", "tempo", "loudness"];
const MOOD_POINTS = {
  // [energy, valence, danceability, tempo, acoustic, instrumental, speech] and how much each matters; minor: a song in a
  // minor key belongs a little more (or less) to it
  "Dansant": { at: [0.68, 0.55, 0.88, 0.6, 0.08, 0.15, 0.08], by: [1.6, 0.4, 4, 0.5, 0.8, 0.1, 0.1], minor: 1 },
  "Festif": { at: [0.85, 0.85, 0.72, 0.65, 0.08, 0, 0.1], by: [2.4, 3, 1.4, 0.3, 0.7, 0.6, 0.1], minor: 0.9 },
  "Intense": { at: [0.94, 0.28, 0.35, 0.65, 0.03, 0.15, 0.1], by: [3.4, 2, 1.2, 0.4, 1, 0.1, 0.1], minor: 1.1 },
  "Feel good": { at: [0.55, 0.85, 0.58, 0.5, 0.3, 0, 0.05], by: [2.2, 3.4, 0.7, 0.2, 0.3, 0.6, 0.2], minor: 0.85 },
  "Chill": { at: [0.36, 0.48, 0.6, 0.35, 0.35, 0.15, 0.05], by: [2.6, 1.4, 1.4, 0.5, 0.6, 0.2, 0.2], minor: 1 },
  "Doux / Mélancolique": { at: [0.24, 0.13, 0.3, 0.35, 0.5, 0.05, 0.04], by: [2.2, 3.4, 1, 0.3, 0.3, 0.7, 0.2], minor: 1.15 },
  "Acoustique": { at: [0.25, 0.45, 0.42, 0.4, 0.95, 0.03, 0.04], by: [1.6, 0.5, 0.4, 0.1, 4, 1, 0.2], minor: 0.95 },
  "Concentration": { at: [0.3, 0.35, 0.42, 0.4, 0.5, 0.92, 0.03], by: [1.4, 0.3, 0.3, 0.1, 0.1, 4.5, 0.8], minor: 1 },
};
const MOOD_WORDS = [
  ["Dansant", /\b(danc\w*|dans\w*|disco|club\w*|house|techno|rave|groov\w*|funk\w*|edm)\b/],
  ["Festif", /\b(part(y|ies)|fest\w*|fiesta|vors|pregame|apero|hype|bangers?|summer|sommer|ete)\b/],
  ["Intense", /\b(gym|workout|trening|train\w*|run(ning)?|lope\w*|beast|rage|metal|hard\w*|punk|heavy|phonk|pump)\b/],
  ["Feel good", /\b(happy|glad\w*|feel ?good|good vibes|sunny|sunshine|sol\w*|smile|joy\w*|upbeat)\b/],
  ["Chill", /\b(chill\w*|relax\w*|rolig\w*|lo-?fi|lounge|vibe[sy]?|easy|sunday|sondag|late night|night drive|mellow)\b/],
  ["Doux / Mélancolique", /\b(sad\w*|trist\w*|melanchol\w*|melankol\w*|cry\w*|heartbr\w*|break ?up|lonely|blue|rain\w*|regn\w*|soft)\b/],
  ["Acoustique", /\b(acoustic\w*|akustisk|acoustique|unplugged|folk|campfire|piano|coffee ?(house|shop)?)\b/],
  ["Concentration", /\b(focus\w*|fokus|study\w*|studie\w*|lekser|concentrat\w*|konsentr\w*|deep work|work|jobb\w*|ambient|sleep\w*|sove?|sovn|instrumentals?)\b/],
];
const moodWords = (name) => { const t = nibFold(name); return MOOD_WORDS.filter(([, re]) => re.test(t)).map(([m]) => m); };
// where `v` stands among the library's songs, 0 to 1 (`steps`: 21 of its values, from least to most)
function moodRank(v, steps) {
  if (v <= steps[0]) return 0;
  for (let i = 1; i < steps.length; i++) if (v < steps[i]) return (i - 1 + (v - steps[i - 1]) / (steps[i] - steps[i - 1] || 1)) / (steps.length - 1);
  return 1;
}
// Focus is quiet as well as without a voice, by Spotify's own measure and not by where it stands in your library: loud
// guitars that bury the singing (Siamese Dream), fusion and battle music are measured as nearly without a voice too.
// 0 to 1, half way at 0.52 energy and at 0.45 instrumental
const quietly = (x, most) => 1 / (1 + Math.exp(((x.energy ?? 0.5) - most) * 20));
const calmly = (x) => quietly(x, 0.52) / (1 + Math.exp((0.45 - (x.instrumentalness ?? 0)) * 12));
// how much a song is of each mood: { mood: share }, adding up to 1
function trackMoods(x, steps) {
  const rank = (k) => moodRank(x[k] ?? steps[k][10], steps[k]);
  const mix = (k) => (x[k] ?? 0.5) * 0.9 + rank(k) * 0.1;
  const at = [mix("energy") * 0.9 + rank("loudness") * 0.1, mix("valence"), mix("danceability"), rank("tempo"), x.acousticness ?? 0.3, x.instrumentalness ?? 0, x.speechiness ?? 0.05];
  const out = {};
  let sum = 0;
  for (const [mood, p] of Object.entries(MOOD_POINTS)) {
    let far = 0, weight = 0;
    p.by.forEach((w, i) => { far += w * (at[i] - p.at[i]) ** 2; weight += w; });
    out[mood] = Math.exp((-26 * far) / weight) * (x.mode === 0 ? p.minor : 1) * (mood === "Concentration" ? calmly(x) : mood === "Chill" ? quietly(x, 0.68) : 1);
    sum += out[mood];
  }
  for (const m of Object.keys(out)) out[m] = sum ? out[m] / sum : 1 / MOODS.length;
  return out;
}
const moodShares = (features, steps) => {
  const sum = Object.fromEntries(MOODS.map((m) => [m, 0]));
  for (const x of features) for (const [m, n] of Object.entries(trackMoods(x, steps))) sum[m] += n / features.length;
  return sum;
};
// The moods of an album, a playlist or an artist, from its songs and its name: one or two, [VARIED] when nothing stands
// out, or null (too few songs to tell; an album may well be a single).
function moodsOf(features, idx, card) {
  if (features.length < (card.uri.startsWith("spotify:album:") ? 1 : 3)) return null;
  const share = moodShares(features, idx.steps);
  const named = card.uri.startsWith("spotify:playlist:") ? moodWords(card.name) : [];
  // (to work to, most of it has to be: a few quiet ones between the loud don't make it so)
  if (!named.includes("Concentration") && features.filter((x) => calmly(x) > 0.5).length < features.length * 0.55) share["Concentration"] = 0;
  const score = MOODS.map((m) => [m, share[m] * Math.min(3, share[m] / Math.max(0.03, idx.usual[m])) ** 0.7]);
  const sum = score.reduce((n, [, v]) => n + v, 0) || 1;
  const ranked = score.map(([m, v]) => [m, v / sum + (named.includes(m) ? 0.22 : 0)]).sort((a, b) => b[1] - a[1]);
  if (ranked[0][1] < 0.2) return [VARIED];
  return ranked.filter(([, v], i) => i === 0 || (i === 1 && v >= 0.2 && v >= ranked[0][1] * 0.6)).map(([m]) => m);
}

async function buildMoodIndex() {
  const lists = await fetchPlaylists();
  moodProgress = { done: 0, total: lists.length };
  notifyMoods();
  const feats = {};
  let audioError = null;
  await pool(lists, 6, async ({ uri }) => {
    try { feats[uri] = await audioFeatures(await moodTracks(uri)); }
    catch (e) { if (e.audio) audioError = e; else warn("ambiances", e); }
    finally {
      moodProgress.done += 1;
      if (moodProgress.done % 8 === 0) notifyMoods();
    }
  });
  if (audioError && !Object.keys(feats).length) throw audioError; // l'endpoint ne répond plus du tout
  // (each song once, however many playlists it's in)
  const all = [...new Set(Object.values(feats).flat())];
  if (!all.length) throw new Error(tr("aucun titre analysable"));
  const steps = {};
  for (const k of RANKED) {
    const s = all.map((x) => x[k]).filter((v) => typeof v === "number").sort((a, b) => a - b);
    steps[k] = Array.from({ length: 21 }, (_, i) => s[Math.round((i / 20) * (s.length - 1))] ?? 0);
  }
  const idx = { v: MOOD_V, at: Date.now(), steps, usual: moodShares(all, steps), items: {} };
  for (const p of lists) { const m = feats[p.uri] && moodsOf(feats[p.uri], idx, p); if (m) idx.items[p.uri] = m; }
  lsSet(MOOD_KEY, idx);
  moodProgress = null;
  notifyMoods();
  return idx;
}

function getMoodIndex() {
  if (!moodIndexPromise) {
    const cached = lsGet(MOOD_KEY);
    moodIndexPromise = cached?.v === MOOD_V && Date.now() - cached.at < MOOD_TTL ? Promise.resolve(cached) : buildMoodIndex();
    moodIndexPromise.catch((e) => {
      moodIndexPromise = null;
      moodProgress = null;
      moodError = errMsg(e);
      warn("ambiances", e);
      // Visible aussi dans le bandeau des API manquantes de l'accueil.
      const core = window.AccueilCore;
      if (e.audio && core && !core.missing?.includes("ambiances")) { core.missing = [...(core.missing || []), "ambiances"]; window.dispatchEvent(new Event("accueil:health")); }
      notifyMoods();
    });
  }
  return moodIndexPromise;
}

let moodSaveTimer;
async function moodOf(card, idx) {
  if (card.uri in idx.items) return idx.items[card.uri];
  if (!/^spotify:(playlist|album|artist):/.test(card.uri)) return null;
  const m = moodsOf(await audioFeatures(await moodTracks(card.uri)), idx, card);
  idx.items[card.uri] = m;
  // nibify: every few seconds while it goes on, not only at the end: closing Spotify halfway lost all of it
  moodSaveTimer ??= setTimeout(() => { moodSaveTimer = null; lsSet(MOOD_KEY, idx); }, 3000);
  return m;
}

const byMood = (mood, moods) => (c) => mood === "all" || !!moods[c.uri]?.includes(mood);

// nibify: full screen asks what moods a few songs, albums and playlists are of (src/lib/vibe.ts). Only once the library's own
// moods have been read: that takes a while, and is never begun from there.
async function nibMoods(of) {
  const kept = moodIndexPromise ? null : lsGet(MOOD_KEY);
  if (!moodIndexPromise && kept?.v !== MOOD_V) return {};
  const idx = moodIndexPromise || Date.now() - kept.at < MOOD_TTL ? await getMoodIndex() : kept;
  const out = {};
  await pool(of, 2, async (c) => {
    try { out[c.uri] = c.uri.startsWith("spotify:track:") ? moodsOf(await audioFeatures([c.uri]), idx, { uri: "spotify:album:", name: "" }) : await moodOf(c, idx); }
    catch (e) { warn("ambiances", e); }
  });
  return out;
}
window.addEventListener("nibify:moods", (e) => {
  e.preventDefault();
  nibMoods(e.detail.of).then(e.detail.answer, () => e.detail.answer({}));
});

// Sections de l'accueil Spotify → sous-menus, d'après leur titre, qui dépend de la langue de Spotify
// (règles en anglais et en français). L'ordre compte : première règle qui matche. Un onglet
// « fallback » récupère les sections qu'aucune règle ne reconnaît (autre langue, nouveau type de
// section), sauf celles de SKIP_SECTIONS : rien ne disparaît.
const SKIP_SECTIONS = /^(Recents|Récents|Récemment|Jump back in|Reprends|Shorts)|Vid[ée]os?\b|HomeShorts/i;
const NEW_SECTIONS = /New releases|new music|Release Radar|Nouveaut|Sorties|Radar des sorties/i;
const MUSIC_TABS = [
  { id: "playlists", label: tr("Mes playlists") },
  { id: "albums", label: tr("Mes albums") },
  { id: "later", label: tr("Plus tard") },
  { id: "mix", label: tr("Mix pour moi"), match: /^(Made [Ff]or|Your top mixes|Recommended [Ss]tations|Daily Mix|Conçu pour|Créé pour|Tes mix|Vos mix|Mix préférés|Radios? recommandées)/i },
  // Nouveautés et découvertes dans un même onglet, les nouveautés d'abord (first).
  { id: "discover", label: tr("Découvrir"), fallback: true, first: NEW_SECTIONS,
    match: new RegExp(NEW_SECTIONS.source + "|More like|For fans of|Based on your|Picked for you|Recommended|Playlists de|Discover|Similar|Plus du genre|Dans le style|Pour les fans|Sur la base|Choisi pour|Recommandé|Découv|Similaire", "i") },
];
const PODCAST_TABS = [
  { id: "episodes", label: tr("Nouveaux épisodes"), match: /^(New episode|Nouvel épisode|Nouveaux épisodes)/i, merge: tr("Derniers épisodes de tes émissions") },
  { id: "resume", label: tr("Reprendre"), match: /^(Catch up|Remettez-vous à jour|Rattrape|À rattraper|Reprendre)/i, merge: tr("À reprendre") },
  { id: "shows", label: tr("Mes podcasts"), match: /^(Your shows|Vos émissions|Tes émissions)/i },
  { id: "books", label: tr("Livres audio") },
  { id: "discover", label: tr("Découvrir"), fallback: true, match: /(might like|Similar to|Popular with|pourriez aimer|pourraient vous plaire|pourrait te plaire|Similaire à|Populaire chez)/i },
];
// Sections de la facette livres audio : toutes rangées sous « Livres audio » de l'onglet Podcasts.
const AUDIOBOOK_TABS = [{ id: "books", label: tr("Livres audio"), fallback: true }];

const TITLES = [
  [/^Made For .+/, "Conçu pour toi"],
  [/^Made for you$/, "Pour toi"],
  [/^Your top mixes$/, "Tes mix préférés"],
  [/^Recommended Stations$/, "Radios recommandées"],
  [/^New releases for you$/, "Nouvelles sorties pour toi"],
  [/^Top picks in new music$/, "Sélection de nouveautés"],
  [/^More like (.+)$/, "Dans le style de $1"],
  [/^For fans of (.+)$/, "Pour les fans de $1"],
  [/^Based on your recent listening$/, "D'après tes écoutes récentes"],
  [/^Picked for you$/, "Choisi pour toi"],
  [/^Recommended for today$/, "Recommandé pour aujourd'hui"],
  [/^Your shows$/, "Tes émissions"],
  [/^Episodes you might like$/, "Épisodes qui pourraient te plaire"],
  [/^Shows you might like$/, "Émissions qui pourraient te plaire"],
  [/^Similar to your interests$/, "Proche de tes centres d'intérêt"],
  [/^Popular with listeners of (.+)$/, "Populaire chez les auditeurs de $1"],
];
// En anglais, les titres anglais de Spotify restent tels quels.
const frTitle = (title) => {
  if (LANG !== "fr") return title;
  for (const [re, fr] of TITLES) if (re.test(title)) return title.replace(re, fr);
  return title;
};

// ---------- données ----------

function findSources(o, depth = 0) {
  if (!o || typeof o !== "object" || depth > 7) return null;
  if (Array.isArray(o.sources) && o.sources[0]?.url) return o.sources;
  const preferred = ["images", "coverArt", "visuals", "avatarImage", "squareCoverImage"];
  const keys = [...preferred.filter((k) => k in o), ...Object.keys(o).filter((k) => !preferred.includes(k) && k !== "ownerV2")];
  for (const k of keys) {
    const r = findSources(o[k], depth + 1);
    if (r) return r;
  }
  return null;
}

function pickImage(sources) {
  if (!sources?.length) return null;
  const sized = sources.filter((s) => s.width);
  if (!sized.length) return sources[0].url;
  return sized.reduce((best, s) => (Math.abs(s.width - 300) < Math.abs(best.width - 300) ? s : best)).url;
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const days = Math.round((Date.now() - d) / 86400000);
  if (days <= 0) return tr("Aujourd'hui");
  if (days === 1) return tr("Hier");
  if (days < 7) return tr("Il y a {n} j", { n: days });
  return d.toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
}

function toCard(data) {
  if (!data?.uri || !data.name) return null;
  const type = data.__typename;
  const img = pickImage(findSources(data));
  switch (type) {
    case "Playlist":
      return { uri: data.uri, name: data.name, img, sub: data.ownerV2?.data?.name || "Playlist" };
    case "Album":
      return { uri: data.uri, name: data.name, img, sub: (data.artists?.items || []).map((a) => a.profile?.name).filter(Boolean).join(", ") || "Album", artistUris: (data.artists?.items || []).map((a) => a.uri).filter(Boolean) };
    case "Artist":
      return { uri: data.uri, name: data.profile?.name || data.name, img, sub: tr("Artiste"), round: true };
    case "Episode": {
      const show = data.podcastV2?.data?.name;
      const date = formatDate(data.releaseDate?.isoString);
      return { uri: data.uri, name: data.name, img, sub: [date, show].filter(Boolean).join(" · "), date: data.releaseDate?.isoString };
    }
    case "Podcast":
      return { uri: data.uri, name: data.name, img, sub: data.publisher?.name || "Podcast" };
    case "Audiobook":
      return { uri: data.uri, name: data.name, img, sub: (data.authorsV2 || data.authors || []).map((a) => a.name).filter(Boolean).join(", ") || tr("Livre audio") };
    default:
      return null;
  }
}

const NIB_HOME_MS = 60 * 60 * 1000;
function fetchHome(facet) {
  const hit = cache[facet];
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
  // nibify: older than that, but not an hour old: what there was shows at once and a new one is fetched for the next time
  // you come (put in when it's there, not swapped under the pointer; one at a time)
  if (hit?.read && Date.now() - hit.at < NIB_HOME_MS) {
    if (!(Date.now() - hit.asked < NIB_SLOW)) {
      hit.asked = Date.now();
      const next = requestHome(facet);
      next.then((s) => { if (s.length && cache[facet] === hit) cache[facet] = { at: Date.now(), promise: next, read: true }; }, () => {});
    }
    return hit.promise;
  }
  const promise = requestHome(facet);
  const kept = cache[facet] = { at: Date.now(), promise };
  // nibify: an empty answer isn't kept for five minutes, nor one that never comes
  const drop = () => { if (cache[facet] === kept) delete cache[facet]; };
  const never = setTimeout(drop, NIB_SLOW);
  promise.then((s) => { clearTimeout(never); kept.read = true; if (!s.length) drop(); }, () => { clearTimeout(never); drop(); });
  return promise;
}

async function requestHome(facet) {
  const G = Spicetify.GraphQL;
  const res = await G.Request(G.Definitions.home, {
    homeEndUserIntegration: "INTEGRATION_DESKTOP",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    sp_t: "",
    facet,
    sectionItemsLimit: 20,
    includeEpisodeContentRatingsV2: false,
  });
  const sections = (res?.data?.home?.sectionContainer?.sections?.items || [])
    .map((s) => ({
      title: s.data?.title?.transformedLabel || "",
      items: (s.sectionItems?.items || []).map((i) => toCard(i.content?.data)).filter(Boolean),
    }))
    .filter((s) => s.title && s.items.length);
  return sections;
}

// Regroupe les sections d'un sous-menu : fusionne les titres identiques, dédoublonne les éléments.
function sectionsFor(tab, allTabs, sections) {
  const owner = (title) => {
    if (SKIP_SECTIONS.test(title)) return null;
    return allTabs.find((t) => t.match && t.match.test(title)) || allTabs.find((t) => t.fallback) || null;
  };
  const mine = sections.filter((s) => owner(s.title) === tab);
  const groups = new Map();
  for (const s of mine) {
    const title = tab.merge || frTitle(s.title);
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push(...s.items);
  }
  const out = [...groups].map(([title, items]) => {
    const seen = new Set();
    let unique = items.filter((i) => !seen.has(i.uri) && seen.add(i.uri));
    if (tab.merge && unique.some((i) => i.date)) unique = unique.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    return { title, items: unique };
  });
  // Sections à mettre en tête (tri stable : l'ordre de Spotify est gardé dans chaque groupe).
  return tab.first ? out.sort((a, b) => tab.first.test(b.title) - tab.first.test(a.title)) : out;
}

function readPlays() {
  try { return JSON.parse(Spicetify.LocalStorage.get(PLAYS_KEY) || "{}"); } catch { return {}; }
}

// nibify: all of a list in the library: its first page says how many there are, the rest are asked for all at once (it
// was one page after another). A page that comes back short (Spotify may give fewer than asked) is read on from there.
const NIB_PAGE = 200;
async function nibAllPages(read) {
  const from = async (offset, end) => {
    const out = [];
    let total = end;
    while (offset < end) {
      const r = await read(offset, NIB_PAGE);
      const items = r.items || [];
      out.push(...items);
      offset += items.length;
      total = r.totalLength;
      if (!items.length || offset >= total) break;
    }
    return { out, offset, total };
  };
  const first = await from(0, 1);
  const rest = [];
  if (first.offset) for (let at = first.offset; at < first.total; at += NIB_PAGE) rest.push(from(at, Math.min(at + NIB_PAGE, first.total)));
  const seen = new Set();
  // (each once: one that moved up as they were read would be in two pages)
  return [first, ...(await Promise.all(rest))].flatMap((p) => p.out).filter((i) => !seen.has(i.uri) && seen.add(i.uri));
}

async function fetchPlaylists() {
  const L = Spicetify.Platform.LibraryAPI;
  const all = await nibAllPages((offset, limit) => L.getContents({ filters: ["2"], sortOrder: L.getRecentsSortOrderId?.() ?? "6", flattenTree: true, limit, offset }));
  return all
    .filter((i) => i.type === "playlist")
    .map((i) => ({
      uri: i.uri,
      name: i.name,
      img: nibImage(i.images),
      baseSub: i.isOwnedBySelf ? tr("Toi") : i.owner?.name || i.madeForName || "Playlist",
      takes: !!(i.isOwnedBySelf || i.isCollaborative || i.canAdd), // nibify: songs can be put in it (a shared one of someone else's too)
      group: i.isOwnedBySelf ? "self" : i.owner?.uri === "spotify:user:spotify" ? "spotify" : "others",
      lastPlayedAt: i.lastPlayedAt || "",
    }));
}

async function fetchAlbums() {
  const L = Spicetify.Platform.LibraryAPI;
  const all = await nibAllPages((offset, limit) => L.getContents({ filters: ["0"], sortOrder: L.getRecentsSortOrderId?.() ?? "6", limit, offset }));
  return all
    .filter((i) => i.type === "album")
    .map((i) => {
      const artist = (i.artists || []).map((a) => a.name).join(", ");
      return { uri: i.uri, name: i.name, img: nibImage(i.images), baseSub: artist, artist, artistUris: (i.artists || []).map((a) => a.uri), lastPlayedAt: i.lastPlayedAt || "", addedAt: i.addedAt || "" };
    });
}

// Dates de sortie : absentes de la bibliothèque, lues dans les métadonnées de chaque album
// (spclient metadata/4), puis gardées en cache local : elles ne changent pas.
const DATES_KEY = "accueil:albumDates";
const albumDates = lsGet(DATES_KEY) || {};
let datesSaveTimer;

async function spMeta(kind, id) {
  const token = Spicetify.Platform.AuthorizationAPI.getState().token.accessToken;
  const r = await fetch(`https://spclient.wg.spotify.com/metadata/4/${kind}/${Spicetify.URI.idToHex(id)}?market=from_token`,
    { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (!r.ok) throw new Error(`métadonnées ${kind} : HTTP ${r.status}`);
  return r.json();
}

// nibify: an album's page, read for its date or for its songs' moods, says both; the dates are kept every few seconds on
// the way, not only once the last is read ("one time only" was one time more each time Spotify was closed halfway).
// (Asked for by both at once, it's looked up once.)
let dateSaveTimer = null;
const albumAsked = new Map();
function albumMeta(uri) {
  if (!albumAsked.has(uri)) albumAsked.set(uri, readAlbumMeta(uri).finally(() => albumAsked.delete(uri)));
  return albumAsked.get(uri);
}
async function readAlbumMeta(uri) {
  const meta = await spMeta("album", uri.split(":")[2]);
  if (!(uri in albumDates)) {
    const d = meta.date || {};
    albumDates[uri] = d.year ? `${d.year}-${String(d.month || 1).padStart(2, "0")}-${String(d.day || 1).padStart(2, "0")}` : "";
    dateSaveTimer ??= setTimeout(() => { dateSaveTimer = null; lsSet(DATES_KEY, albumDates); }, 3000);
  }
  return meta;
}

function useAlbumDates(albums, enabled) {
  const [, rerender] = useState(0);
  const [progress, setProgress] = useState(null);
  useEffect(() => {
    if (!enabled || !albums?.length) return;
    const missing = albums.filter((a) => !(a.uri in albumDates));
    if (!missing.length) return;
    let alive = true, done = 0;
    setProgress({ done, total: missing.length });
    pool(missing, 6, async (a) => {
      if (!alive) return;
      try { if (!(a.uri in albumDates)) await albumMeta(a.uri); } catch (e) { warn("date de sortie", e); }
      done += 1;
      if (alive && done % 12 === 0) { setProgress({ done, total: missing.length }); rerender((x) => x + 1); }
    }).then(() => {
      if (alive) { setProgress(null); rerender((x) => x + 1); }
    });
    return () => { alive = false; };
  }, [albums, enabled]);
  return progress;
}

// ---------- actions ----------

// nibify: Spotify's shuffle, on (or off) by the time this is done. Asked for and played in the same breath, the record
// began in its own order: Spotify hadn't got round to it, and Player.setShuffle gives nothing to wait for.
async function nibShuffle(on) {
  const P = Spicetify.Player;
  if (P.getShuffle?.() === on) return;
  await (typeof P.origin?.setShuffle === "function" ? P.origin.setShuffle(on) : P.setShuffle(on));
  for (let i = 0; i < 30 && P.getShuffle?.() !== on; i++) await nibWait(50);
}
const nibWait = (ms) => new Promise((r) => setTimeout(r, ms));

async function play(uri, shuffle) {
  try {
    if (shuffle !== undefined) await nibShuffle(shuffle);
    await Spicetify.Player.playUri(uri);
  } catch (e) {
    Spicetify.showNotification?.(tr("Lecture impossible : ") + (e?.message || e), true);
  }
}

function openUri(uri) {
  const path = Spicetify.URI.fromString(uri)?.toURLPath?.(true);
  if (path) Spicetify.Platform.History.push(path);
}

const likedUri = () => `spotify:user:${Spicetify.Platform.username}:collection`;
const notify = (msg, isError) => Spicetify.showNotification?.(msg, isError);
const errMsg = (e) => e?.message || String(e);
const titles = (n) => (n > 1 ? tr("{n} titres", { n }) : tr("Titre"));

// ---------- glisser-déposer ----------
// Spotify met les URI des titres glissés dans text/x-spotify-tracks (plusieurs si sélection
// multiple) ; text/uri-list (liens open.spotify.com) en secours.
const DRAG_TYPES = ["text/x-spotify-tracks", "text/uri-list"];
const toUri = (s) => {
  const m = s.match(/open\.spotify\.com\/(track|episode)\/([A-Za-z0-9]+)/);
  return m ? `spotify:${m[1]}:${m[2]}` : s.trim();
};
function draggedUris(dt) {
  const raw = dt.getData("text/x-spotify-tracks") || dt.getData("text/uri-list") || "";
  return [...new Set(raw.split(/[\s,]+/).map(toUri).filter((u) => /^spotify:(track|episode):/.test(u)))];
}

// nibify: the album, playlist, artist, show or folder being dragged, if that's what it is (a card, a row of Spotify's
// library, a sleeve's record), to pin at the top (PinnedHeroes). Read as the drag starts, whoever started it: during a
// drag the browser tells only what kinds of data it holds.
let nibLifted = null;
const nibUriOf = (s) => {
  const link = s.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album|artist|show)\/([A-Za-z0-9]+)/);
  return link ? `spotify:${link[1]}:${link[2]}` : s.match(/spotify:(?:playlist|album|artist|show):[A-Za-z0-9]+|spotify:user:[^\s:]+:folder:[A-Za-z0-9]+|accueil:mood:[^\s:]+/)?.[0] ?? null;
};
function nibLift(dt) {
  if (!dt || dt.types.includes("application/x-accueil-pin") || draggedUris(dt).length) return null;
  // (its address, else its text, else the one thing all of it names: the rest can name what it's in or who made it)
  for (const kinds of [["text/uri-list"], ["text/plain"], [...dt.types]]) {
    const uris = new Set();
    for (const t of kinds) for (const part of String(dt.getData(t)).split(/[\s,]+/)) { const u = nibUriOf(part); if (u) uris.add(u); }
    if (uris.size === 1) return [...uris][0];
  }
  return null;
}
// (how the last drag went, for nibify's report: src/lib/devreport.ts)
const nibDrag = (window.nibDrag = { });
// (while songs or an album are dragged, the playlists they can't go in step back: CSS, .nib-adding)
let nibAddingSoon = 0;
function nibAdding() {
  clearTimeout(nibAddingSoon);
  nibAddingSoon = setTimeout(() => {
    document.body.classList.add("nib-adding");
    window.dispatchEvent(new CustomEvent("nibify:adding", { detail: true }));
    // (the mouse moves by itself again only when the drag is over, whatever became of what was dragged)
    window.addEventListener("pointermove", nibOver, { capture: true, once: true });
  }, 60);
}
function nibAdded() {
  clearTimeout(nibAddingSoon);
  if (!document.body.classList.contains("nib-adding")) return;
  document.body.classList.remove("nib-adding");
  window.dispatchEvent(new CustomEvent("nibify:adding", { detail: false }));
}
// (an album let go nowhere after its tab changed: what it was dragged from is gone, and says nothing)
function nibOver() {
  nibAdded();
  if (nibLifted) { nibLifted = null; window.dispatchEvent(new Event("nibify:lifted")); }
}
function nibStarted(e) {
  if (nibLifted) return;
  const card = e.target?.closest?.(":is(.acc-card, .acc-tile)[data-uri]");
  const read = nibLift(e.dataTransfer);
  nibLifted = (read && card && nibUriOf(card.dataset.uri)) || read;
  nibDrag.read = nibLifted ? nibLifted.split(":").at(-2) : "nothing to pin in it";
  if (nibLifted ? nibLifted.startsWith("spotify:album:") : e.dataTransfer && draggedUris(e.dataTransfer).length) nibAdding();
  // (a moment later: a drag whose page changes as it starts is given up by the browser)
  if (nibLifted) setTimeout(() => window.dispatchEvent(new Event("nibify:lifted")));
}
window.addEventListener("dragstart", (e) => {
  nibLifted = null;
  for (const k of Object.keys(nibDrag)) delete nibDrag[k];
  nibDrag.from = e.target?.className?.toString().split(" ")[0] || e.target?.tagName;
  // (Spotify's own drag code may keep the event to itself: then it's read as soon as that code is done, while the
  // browser still lets it be read)
  for (const stop of ["stopPropagation", "stopImmediatePropagation"]) e[stop] = () => { Event.prototype[stop].call(e); nibDrag.kept = true; queueMicrotask(() => nibStarted(e)); };
}, true);
window.addEventListener("dragstart", nibStarted);
for (const end of ["dragend", "drop"]) window.addEventListener(end, (e) => {
  if (end === "drop") nibDrag.letGo = e.target?.closest?.(".nib-pins, .acc-heroes") ? "among the pins" : `on ${e.target?.className?.toString().split(" ")[0] || e.target?.tagName}`;
  nibAdded();
  if (!nibLifted) return; setTimeout(() => { nibLifted = null; window.dispatchEvent(new Event("nibify:lifted")); });
}, true);

// Props de cible de dépôt + état « survolé ». accept(uris) reçoit les titres lâchés.
function useDrop(accept, takesAlbums) {
  const [over, setOver] = useState(false);
  // nibify: an album's songs go in too (addToPlaylist reads them); another cover or a folder doesn't, and says so by not lighting up
  const ok = (e) => (nibLifted ? takesAlbums && nibLifted.startsWith("spotify:album:") : DRAG_TYPES.some((t) => e.dataTransfer.types.includes(t)));
  return [over, {
    onDragOver: (e) => { nibDrag.cover = ok(e) ? "took it" : `didn't take ${[...e.dataTransfer.types].join()}`; if (!ok(e)) return; e.preventDefault(); if (!over) setOver(true); },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); },
    onDrop: (e) => {
      if (!ok(e)) return;
      e.preventDefault();
      setOver(false);
      const uris = nibLifted ? [nibLifted] : draggedUris(e.dataTransfer);
      nibDrag.songs = uris.length;
      if (uris.length) accept(uris);
    },
  }];
}

// nibify: an album's songs, in order
async function nibAlbumSongs(uri) {
  const G = Spicetify.GraphQL;
  const songs = [];
  for (let offset = 0; ; offset += 50) {
    const a = (await G.Request(G.Definitions.getAlbum, { uri, locale: "", offset, limit: 50 }))?.data?.albumUnion;
    const page = a?.tracksV2 ?? a?.tracks;
    songs.push(...(page?.items || []).map((i) => i.track?.uri).filter(Boolean));
    if (!page?.items?.length || offset + 50 >= (page.totalCount || 0)) {
      // (none at all: Spotify couldn't say, or it would be told as "already in" the playlist)
      if (!songs.length) throw new Error(tr("réponse vide"));
      return songs;
    }
  }
}

// Ajoute en fin de playlist, sans doublons.
async function addToPlaylist(pl, uris) {
  const P = Spicetify.Platform.PlaylistAPI;
  try {
    uris = (await Promise.all(uris.map((u) => (u.startsWith("spotify:album:") ? nibAlbumSongs(u) : [u])))).flat();
    const was = await P.getContents(pl.uri);
    const have = new Set((was.items || []).map((i) => i.uri));
    const fresh = uris.filter((u) => !have.has(u));
    if (!fresh.length) return notify(tr("Déjà dans {name}", { name: pl.name }));
    await P.add(pl.uri, fresh, { after: "end" });
    const text = tr(fresh.length > 1 ? "{n} titres ajoutés à {name}" : "{n} titre ajouté à {name}", { n: fresh.length, name: pl.name });
    // nibify: with Undo beside it (src/lib/undo.ts), when it can be undone and Nibify is there to say so
    const from = was.totalLength;
    nibDrag.undo = typeof P.remove !== "function" ? "no remove" : typeof from === "number" ? "offered" : "no length";
    if (typeof from === "number" && typeof P.remove === "function" && !window.dispatchEvent(new CustomEvent("nibify:added", { cancelable: true, detail: {
      uri: pl.uri, uris: fresh, from, text, undo: tr("Annuler"), undone: tr("Retiré de {name}", { name: pl.name }), sorry: tr("Impossible de le retirer"),
    } }))) return;
    notify(text);
  } catch (e) {
    notify(tr("Ajout impossible : ") + errMsg(e), true);
  }
}

async function likeTracks(uris) {
  const L = Spicetify.Platform.LibraryAPI;
  const tracks = uris.filter((u) => u.startsWith("spotify:track:"));
  if (!tracks.length) return notify(tr("Seuls les titres peuvent être likés"), true);
  try {
    const liked = await L.contains(...tracks);
    const fresh = tracks.filter((u, i) => !liked[i]);
    if (!fresh.length) return notify(tr(tracks.length > 1 ? "Déjà dans les titres likés" : "Déjà liké"));
    await L.add({ uris: fresh });
    notify(tr(fresh.length > 1 ? "{n} titres ajoutés aux titres likés" : "{n} titre ajouté aux titres likés", { n: fresh.length }));
  } catch (e) {
    notify("Like impossible : " + errMsg(e), true);
  }
}

// ---------- santé ----------
// API internes manquantes (vérifiées par accueil-core.js) : une mise à jour de Spotify les a
// renommées ou retirées, certaines fonctions ne marchent plus.
function HealthBanner() {
  const [missing, setMissing] = useState(() => window.AccueilCore?.missing || []);
  useEffect(() => {
    const refresh = () => setMissing(window.AccueilCore?.missing || []);
    window.addEventListener("accueil:health", refresh);
    return () => window.removeEventListener("accueil:health", refresh);
  }, []);
  if (!missing.length) return null;
  return h("div", { className: "acc-alert" },
    h("strong", null, tr("Spotify a changé une partie de ses API internes.")),
    tr(" Certaines fonctions peuvent ne plus marcher ({list}). Mets à jour le thème depuis ", { list: missing.join(", ") }),
    h("a", { href: "https://github.com/Simon-Gaspar/spicetify-compact" }, "github.com/Simon-Gaspar/spicetify-compact"),
    tr(", ou attends une mise à jour de Spicetify."));
}

// Avis de mise à jour (vérifié par l'extension) : masquable pour la version annoncée.
function UpdateBanner() {
  const read = () => window.AccueilCore?.update || null;
  const [update, setUpdate] = useState(read);
  const [hidden, setHidden] = useState(() => lsGet("accueil:update-dismissed"));
  useEffect(() => {
    const refresh = () => setUpdate(read());
    window.addEventListener("accueil:update", refresh);
    return () => window.removeEventListener("accueil:update", refresh);
  }, []);
  if (!update?.available || hidden === update.latest.version) return null;
  const dismiss = () => { lsSet("accueil:update-dismissed", update.latest.version); setHidden(update.latest.version); };
  const notes = update.latest.notes?.[LANG] || update.latest.notes?.en || "";
  return h("div", { className: "acc-alert acc-update" },
    h("strong", null, tr("Nouvelle version du thème : {latest}", { latest: update.latest.version })),
    tr(" (installée : {current}). ", { current: update.current }),
    notes && h("span", null, notes + " "),
    tr("Récupère la dernière version sur "),
    h("a", { href: LANG === "fr" ? "https://github.com/Simon-Gaspar/spicetify-compact/blob/main/README.fr.md#mettre-à-jour" : "https://github.com/Simon-Gaspar/spicetify-compact#update" }, "GitHub"),
    tr(" et relance le script d'installation. "),
    h("button", { className: "acc-link", onClick: dismiss }, tr("Plus tard")));
}

// ---------- composants ----------

const PlayIcon = () => h("svg", { viewBox: "0 0 24 24", width: 20, height: 20, fill: "currentColor" }, h("path", { d: "M7 4.5v15l13-7.5z" }));
const ShuffleIcon = () =>
  h("svg", { viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" },
    h("path", { d: "M3 6h3.5c2 0 3.2 1 4.3 2.7l2.4 3.6c1.1 1.7 2.3 2.7 4.3 2.7H21M3 18h3.5c1.4 0 2.4-.5 3.2-1.4M13.3 7.4C14.1 6.5 15.1 6 16.5 6H21M18 3l3 3-3 3M18 15l3 3-3 3" }));

// Clic droit : vrai menu contextuel de Spotify autour des cartes de la page, celui de la
// bibliothèque native (trouvé par l'extension, window.AccueilCore.findItemMenu). En secours, les
// menus exposés par Spicetify (sans « PlaylistMenu », qui n'est pas un menu contextuel).
const FALLBACK_MENUS = { album: "AlbumMenu", artist: "ArtistMenu", track: "TrackMenu", show: "PodcastShowMenu" };
function withMenu(uri, el, extra = {}) {
  const RC = Spicetify.ReactComponent;
  const type = uri?.split(":")[1];
  if (!RC?.RightClickMenu || !type) return el;
  // nibify: which menu is decided as it opens, not once as the card is drawn: Spotify loads the code for its menus
  // only when something first needs it (a search, say), so a menu not there at first can be there by the right-click
  if (type === "playlist") {
    // a playlist: Spotify's own right-click on its row in Your Library first, when Spotify has that row drawn (hidden,
    // but there)
    el = React.cloneElement(el, { onContextMenuCapture: (e) => nativeRightClick(uri, e) });
  }
  return h(RC.RightClickMenu, { trigger: "right-click", menu: h(MenuGuard, { kind: type }, h(ItemMenu, { type, uri, extra })) }, el);
}

// nibify: Spotify's menu for one item, chosen as it opens: the native dispatcher; else Spicetify's own menu for the
// kind (album, artist, song); for a playlist, Spotify's own playlist menu (Spicetify's PlaylistMenu is the
// add-to-playlist button, no menu at all). Inside MenuGuard: a menu that can't draw is no menu rather than a crash.
function ItemMenu({ type, uri, extra }) {
  const chosen = useRef(null);
  const RC = Spicetify.ReactComponent;
  // (a song in a playlist open in Nibify: Spotify's song menu itself, told which playlist and row, so "Remove from
  // this playlist" is there)
  if (extra.contextUri && RC.TrackMenu && !badMenus.has("song")) {
    window.nibMenuUsed = "Spotify's song menu";
    // (one that can't draw gives way to the next kind at once, not to nothing)
    return h(MenuGuard, { kind: "song", or: () => h(ItemMenu, { type, uri, extra }) }, h(RC.TrackMenu, { uri, ...extra }));
  }
  const failed = badMenus.has("song") ? ", its song menu failed" : extra.contextUri && !RC.TrackMenu ? ", no song menu" : "";
  // (an album, an artist and a song have another menu to fall back on: not waited for long. Chosen once, as it opens:
  // found later, it doesn't take the place of the one that's open)
  chosen.current ??= { menu: window.AccueilCore?.findItemMenu?.(RC[FALLBACK_MENUS[type]] ? 40 : Infinity) };
  const dispatcher = !badMenus.has("dispatcher") && chosen.current.menu;
  window.nibMenuUsed = (dispatcher ? "the library's" : "Spicetify's") + failed;
  if (dispatcher) return h(MenuGuard, { kind: "dispatcher" }, h(dispatcher, { item: { type, uri, isPlayable: true, ...extra } }));
  if (RC[FALLBACK_MENUS[type]]) return h(RC[FALLBACK_MENUS[type]], { uri });
  const own = type === "playlist" && !badMenus.has("playlist") && window.AccueilCore?.findTypeMenu?.("playlist");
  return own ? h(own, { uri }) : null;
}

// nibify: Spotify's own row for `uri` in Your Library, right-clicked where `e` was: Spotify's own menu, as Spotify opens it
function nativeRightClick(uri, e) {
  const row = [...document.querySelectorAll(`[aria-labelledby*="listrow-title-${CSS.escape(uri)}"]`)].find((r) => !r.closest(".Root__main-view"));
  if (!row) return false;
  e.preventDefault();
  e.stopPropagation();
  row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, button: 2 }));
  return true;
}

// nibify: a menu that throws as it draws shows nothing (and isn't tried again) instead of taking the page down
const badMenus = new Set();
class MenuGuard extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.warn(`[accueil] menu ${this.props.kind} :`, error); }
  render() {
    if (!this.state.failed) return this.props.children;
    badMenus.add(this.props.kind);
    return this.props.or?.() ?? null;
  }
}

// nibify: Spotify's menu for Nibify's own rows (the album and playlist drop-downs, src/lib/menu.ts). Nibify asks
// with the window event nibify:menu { uri, x, y, song? (a song in a playlist: what Spotify's song menu is told) }; this puts a 1px spot there, inside compact's React (where
// Spotify's menus find what they need), wrapped as compact wraps its cards, and right-clicks it.
function NibifyMenuHost() {
  const [at, setAt] = useState(null);
  const spot = useRef(null);
  useEffect(() => {
    const ask = (e) => setAt({ ...e.detail, n: Math.random() });
    // (an item of Nibify's own was chosen in it)
    const close = () => setAt(null);
    window.addEventListener("nibify:menu", ask);
    window.addEventListener("nibify:menu-close", close);
    return () => {
      window.removeEventListener("nibify:menu", ask);
      window.removeEventListener("nibify:menu-close", close);
    };
  }, []);
  useEffect(() => {
    if (!at || !spot.current) return;
    spot.current.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, button: 2 }));
  }, [at]);
  return h("span", { "data-nib-menu-host": "" },
    at && withMenu(at.uri, h("span", { key: at.n, ref: spot, style: { position: "fixed", left: at.x, top: at.y, width: 1, height: 1, pointerEvents: "none" } }), at.song));
}

// nibify: a cover loads the smallest of Spotify's copies that's sharp at the size it's shown (an album's, an artist's
// and a mosaic's sizes are in their address), not the 640px one for every tile; one that fails falls back to the whole
// picture. As src/lib/imageUrl.ts coverSizes: keep the two alike.
function nibSizes(url) {
  const album = /^(https:\/\/i\.scdn\.co\/image\/ab67616d0000)(?:b273|1e02|4851)([0-9a-f]+)$/i.exec(url || "");
  if (album) return `${album[1]}4851${album[2]} 64w, ${album[1]}1e02${album[2]} 300w, ${album[1]}b273${album[2]} 640w`;
  const artist = /^(https:\/\/i\.scdn\.co\/image\/ab6761610000)(?:e5eb|5174|f178)([0-9a-f]+)$/i.exec(url || "");
  if (artist) return `${artist[1]}f178${artist[2]} 160w, ${artist[1]}5174${artist[2]} 320w, ${artist[1]}e5eb${artist[2]} 640w`;
  const mosaic = /^https:\/\/mosaic\.scdn\.co\/(?:60|300|640)\/([0-9a-f]+)$/i.exec(url || "");
  if (mosaic) return [60, 300, 640].map((w) => `https://mosaic.scdn.co/${w}/${mosaic[1]} ${w}w`).join(", ");
  return null;
}
// nibify: a cover you uploaded yourself doesn't say its sizes in its address, but Spotify lists them with a name each
// (standard, large): noted here as one is picked, by the address the rest goes by
const nibNamed = new Map();
const nibHttps = (url) => String(url).replace(/^spotify:image:/, "https://i.scdn.co/image/");
function nibImage(images) {
  const url = images?.[0]?.url || null;
  if (!url || nibNamed.has(url) || nibSizes(nibHttps(url))) return url;
  const named = (...names) => names.map((n) => images.find((i) => i.label === n)?.url).find(Boolean);
  const [standard, large] = [named("standard"), named("large", "xlarge")];
  if (standard && large && standard !== large) nibNamed.set(url, `${nibHttps(standard)} 300w, ${nibHttps(large)} 640w`);
  return url;
}
function nibCover(url) {
  const https = String(url).replace(/^spotify:image:/, "https://i.scdn.co/image/").replace(/^spotify:mosaic:(.*)$/, (_, ids) => "https://mosaic.scdn.co/640/" + ids.split(":").join(""));
  const sizes = nibSizes(https) ?? nibNamed.get(url);
  if (!sizes) return { src: url, loading: "lazy", decoding: "async" };
  // (loading first: "auto" sizes need it)
  return { loading: "lazy", decoding: "async", sizes: "auto, 300px", srcSet: sizes, src: https, onError: (e) => { const i = e.currentTarget; if (i.srcset) { i.removeAttribute("srcset"); i.removeAttribute("sizes"); } } };
}

function Card({ card }) {
  // nibify: the card says which album it is (data-uri: Nibify tilts it and marks the playing one, #8), and can be
  // reached and opened from the keyboard.
  const open = () => openUri(card.uri);
  return withMenu(card.uri, h("div", { className: "acc-card", onClick: open, title: card.name, "data-uri": card.uri, tabIndex: 0,
      onKeyDown: (e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(); } } },
    h("div", { className: "acc-cover" + (card.round ? " is-round" : "") },
      card.img ? h("img", { ...nibCover(card.img), alt: "", draggable: false }) : h("div", { className: "acc-ph" }),
      h("button", { className: "acc-play", "aria-label": tr("Lire ") + card.name, onClick: (e) => { e.stopPropagation(); play(card.uri); } }, h(PlayIcon))),
    h("div", { className: "acc-name" }, card.name),
    card.sub && h("div", { className: "acc-sub" }, card.sub)));
}

// nibify: (a card is drawn anew only when it changes: a grid that grows had every one drawn again)
const CardKept = React.memo(Card);
// nibify: many covers back at once (a search emptied in a big library) come in batches: what's in sight straight away, the
// rest a few at a time behind it, so nothing stands still for them.
const NIB_BATCH = 120;
/** how many covers are drawn at first: a batch, or as many as reach down to the place you're coming back to */
const nibFirst = () => {
  let top = 0;
  try { top = JSON.parse(sessionStorage.getItem(NIB_PLACE))?.top || 0; } catch {}
  return NIB_BATCH * (top ? Math.ceil((top + window.innerHeight) / 600) : 1);
};
function useNibBatches(items) {
  // (a big library's first time too)
  const [n, setN] = useState(() => (items.length > nibFirst() * 1.5 ? nibFirst() : Infinity));
  const [was, setWas] = useState(items.length);
  if (was !== items.length) {
    setWas(items.length);
    if (items.length > was + NIB_BATCH) setN(Math.max(was, NIB_BATCH));
  }
  useEffect(() => {
    if (n === Infinity) return;
    const next = setTimeout(() => setN(n + NIB_BATCH < items.length ? n + NIB_BATCH : Infinity), 30);
    return () => clearTimeout(next);
  }, [n, items.length]);
  return n < items.length ? items.slice(0, n) : items;
}

function Grid({ items, box }) {
  const now = useNibBatches(items);
  return h("div", { className: "acc-grid", ref: box }, now.map((c) => h(CardKept, { key: c.uri, card: c })));
}

// nibify: a section shows whole rows, about as many covers as its limit (12 always, with 14 to a row, left a hole though
// there were more; with 9, three on a row of their own). The columns are read before the first paint, then as the grid
// changes size, when reading them costs nothing.
let nibColumns = 0;
function useNibRows(limit, count) {
  const box = useRef(null);
  const [columns, setColumns] = useState(nibColumns);
  useLayoutEffect(() => {
    const el = box.current;
    if (!limit || !el || count <= 1) return;
    const read = () => {
      // (one of them open under its row: left as they are, or its cover could go and close it; closing it reads again)
      if (el.querySelector(":scope > .nib-drop")) return;
      const n = getComputedStyle(el).gridTemplateColumns.split(" ").length;
      if (el.offsetParent && n) setColumns((nibColumns = n));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [limit, count > 1]);
  return [box, columns ? Math.max(1, Math.round(limit / columns)) * columns : limit];
}
function Section({ title, items, limit: about }) {
  const [open, setOpen] = useState(false);
  const [box, limit] = useNibRows(about, items.length);
  const shown = open || !limit ? items : items.slice(0, limit);
  return h("section", { className: "acc-section" },
    h("div", { className: "acc-section-head" },
      h("h2", null, title),
      limit && items.length > limit && h("button", { className: "acc-link", onClick: () => setOpen(!open) }, open ? tr("Réduire") : tr("Tout afficher ({n})", { n: items.length }))),
    h(Grid, { items: shown, box }));
}

// nibify: what can't be read is asked for again by itself, a few times and when the network is back; it stayed at
// "Retry" until pressed. An answer that never comes counts as failed after a while (the covers' places would wait for
// ever), but is taken all the same if it comes after all.
const NIB_SLOW = 20000;
const NIB_AGAIN = [4000, 12000, 40000];
// `kept` (your playlists, your albums): what was read last shows at once, and is read again behind it; only when
// something has changed since is the page drawn again.
const nibKeptLists = { playlists: {}, albums: {}, audiobooks: {} };
function useAsync(fn, deps, kept) {
  const [state, setState] = useState(() => (kept?.data ? { data: kept.data } : { loading: true }));
  const retry = useRef(null);
  useEffect(() => {
    let alive = true, done = false, asked = 0, tries = 0, timer = null;
    const failed = (error) => {
      clearTimeout(timer);
      warn("chargement", error);
      if (!kept?.data) setState({ error });
      if (tries < NIB_AGAIN.length) timer = setTimeout(ask, NIB_AGAIN[tries++], true);
    };
    const ask = (quietly) => {
      const mine = ++asked;
      clearTimeout(timer);
      if (!quietly) setState((s) => ({ ...s, loading: true, error: null }));
      timer = setTimeout(() => failed(new Error("no answer")), NIB_SLOW);
      Promise.resolve().then(fn).then(
        (data) => {
          if (!alive || done) return;
          done = true;
          clearTimeout(timer);
          if (kept) {
            const text = JSON.stringify(data);
            if (kept.data && kept.text === text) return;
            Object.assign(kept, { data, text });
          }
          setState({ data });
        },
        (error) => { if (alive && !done && mine === asked) failed(error); });
    };
    const online = () => { if (!done) { tries = 0; ask(true); } };
    retry.current = () => { done = false; tries = 0; ask(false); };
    ask(!!kept?.data);
    window.addEventListener("online", online);
    return () => { alive = false; clearTimeout(timer); window.removeEventListener("online", online); };
  }, deps);
  return { ...state, retry: () => retry.current?.() };
}

// nibify: what a page shows while it's read: its covers' places as empty sleeves, each with a record looking out, a
// wave going through them, and the page fading in over their places once it's there. No words that jump. Only opacity
// and position move, so the graphics card does it; and nothing shows for the first moment, so a page that's there at
// once doesn't blink. `kind`: "tiles" (My playlists), "cards" (the other grids), "artist" (a discography), "plain" (Stats).
function NibWaiting({ kind = "cards" }) {
  const place = (i) => h("span", { key: i, className: "nib-wait-place", style: { "--i": i, "--nib-tilt": `${((i * 37) % 9) / 2 - 2}deg` } }, h("i"), h("b"));
  return h("section", { className: `acc-section nib-wait is-${kind}`, role: "status", "aria-label": tr("Chargement…") },
    kind === "artist" && h("div", { className: "acc-disco-head" }, h("span", { className: "acc-disco-avatar" }), h("div", null, h("u"), h("u"))),
    h("div", { className: "nib-wait-bar" }, [70, 96, 84, 110, 76].map((w, i) => h("u", { key: i, style: { width: w } }))),
    kind === "plain"
      ? h("div", { className: "nib-wait-plain" }, [0, 1, 2, 3].map((i) => h("u", { key: i, style: { "--i": i * 3 } })))
      : h("div", { className: kind === "tiles" ? "acc-tiles" : "acc-grid" }, Array.from({ length: kind === "tiles" ? 51 : 28 }, (_, i) => place(i))));
}

function Status({ state, wait, children }) {
  // (it waited: the page fades in over the sleeves' places, once)
  const waited = useRef(false);
  if (state.error) return h("div", { className: "acc-empty", title: String(state.error.message || state.error) }, tr("Impossible de charger ça pour l'instant."), " ", h("button", { className: "acc-link", onClick: state.retry }, tr("Réessayer")));
  if (state.loading && !state.data) { waited.current = true; return h(NibWaiting, { kind: wait }); }
  return waited.current
    ? h("div", { className: "nib-came", onAnimationEnd: (e) => e.target === e.currentTarget && e.currentTarget.classList.remove("nib-came") }, children())
    : children();
}

function usePlays() {
  const [plays, setPlays] = useState(readPlays);
  useEffect(() => {
    // (told after every song: nibify: nothing to draw again when none of them has changed)
    const refresh = () => setPlays((was) => { const now = readPlays(); return JSON.stringify(now) === JSON.stringify(was) ? was : now; });
    window.addEventListener("accueil:plays", refresh);
    return () => window.removeEventListener("accueil:plays", refresh);
  }, []);
  return plays;
}

const playsLabel = (n) => (n && readSettings().showPlays ? tr(n > 1 ? " · {n} écoutes" : " · {n} écoute", { n }) : "");
// nibify: one whose count is the same is the same card as before, so only those that changed are drawn again
const nibCounted = new WeakMap();
const withPlays = (items, plays) => items.map((c) => {
  const n = plays[c.uri]?.n || 0, sub = c.baseSub + playsLabel(n), was = nibCounted.get(c);
  if (was?.n === n && was.sub === sub) return was;
  const card = { ...c, n, sub };
  nibCounted.set(c, card);
  return card;
});

// nibify: what's found out about each item shows as it comes, every second at most. (It waited for a pause between two
// answers: with hundreds of albums there is none, and nothing showed until the last.) Left, it stops asking; it went on
// to the end, beside a second round when you came back.
function nibAsTheyCome(items, read, show) {
  let alive = true, timer = null, wait = 150, found = {};
  const flush = () => {
    clearTimeout(timer);
    timer = null;
    const now = found;
    found = {};
    if (alive && Object.keys(now).length) show((m) => ({ ...m, ...now }));
  };
  pool(items, 4, async (c) => {
    if (!alive) return;
    const is = await read(c);
    found[c.uri] = is;
    if (!timer) { timer = setTimeout(flush, wait); wait = 1000; }
  }).then(flush);
  return () => { alive = false; clearTimeout(timer); };
}

function useStyles(items) {
  const [idx, setIdx] = useState(null);
  const [styles, setStyles] = useState({});
  const [, rerender] = useState(0);
  useEffect(() => {
    const onChange = () => rerender((x) => x + 1);
    styleListeners.add(onChange);
    getStyleIndex().then(setIdx, () => {});
    return () => styleListeners.delete(onChange);
  }, []);
  useEffect(() => {
    if (!idx || !items?.length) return;
    return nibAsTheyCome(items, (c) => styleOf(c, idx), setStyles);
  }, [idx, items]);
  return { styles, also: idx?.also || {}, subs: idx?.subs || {}, progress: styleProgress, names: idx?.styles || [] };
}

// Comme useStyles, pour les ambiances ; ne lance rien tant que le sélecteur est sur « Styles ».
function useMoods(items, enabled) {
  const [idx, setIdx] = useState(null);
  const [moods, setMoods] = useState({});
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const onChange = () => rerender((x) => x + 1);
    moodListeners.add(onChange);
    getMoodIndex().then(setIdx, () => {});
    return () => moodListeners.delete(onChange);
  }, [enabled]);
  useEffect(() => {
    if (!enabled || !idx || !items?.length) return;
    return nibAsTheyCome(items, (c) => moodOf(c, idx), setMoods);
  }, [enabled, idx, items]);
  return { moods, progress: enabled ? moodProgress : null, error: enabled && !idx ? moodError : null };
}

// nibify: folders and moods look alike and work alike: a row of pockets, each with the covers that are in it looking out,
// what it's called, how many it holds and the names of the first. Pressed, only what's in it shows; pressed again, all.
// ▶ shuffles it, the pin keeps it at the top, and it can be dragged there; a playlist dropped on a folder goes into it.
// (They were small grey chips, "Styles" and "Moods", that said nothing of what was in them.)
const PinIcon = () => h("svg", { viewBox: "0 0 24 24", width: 15, height: 15, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v5" }));
const nibGlyph = (d, more) => h("svg", { viewBox: "0 0 24 24", width: 16, height: 16, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }, h("path", { d }), more);
// (each mood: its sign, and the hue its pocket is tinted with)
const MOOD_LOOK = {
  "Dansant": [320, "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"],
  "Festif": [28, "M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"],
  "Intense": [4, "M13 3L5 14h6l-1 7 8-11h-6z"],
  "Feel good": [46, "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"],
  "Chill": [190, "M3 9c3-3 6-3 9 0s6 3 9 0M3 15c3-3 6-3 9 0s6 3 9 0"],
  "Doux / Mélancolique": [225, "M12 3.500s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z"],
  "Acoustique": [95, "M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19l8-8"],
  "Concentration": [262, "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
};
const MoodSign = ({ mood }) => nibGlyph(MOOD_LOOK[mood]?.[1] ?? "M6 12h.01M12 12h.01M18 12h.01");
const FolderSign = () => nibGlyph("M3.500 18.500v-12h6l2 2.500h9v9.500z");
const moodPin = (mood) => "accueil:mood:" + encodeURIComponent(mood);
const moodOfPin = (uri) => (String(uri).startsWith("accueil:mood:") ? decodeURIComponent(uri.slice(13)) : null);
// (a folder named with a picture of a folder needn't show two)
const nibPlainName = (name) => name.replace(/^\s*(?:📁|📂|🗂️?)\s*/u, "") || name;
const nibCount = (n, what) => (what ? tr(`{n} ${what}${n === 1 ? "" : "s"}`, { n }) : String(n));

function usePinned(uri) {
  const read = () => !!uri && !!window.AccueilCore?.readPins?.()?.includes(uri);
  const [on, set] = useState(read);
  useEffect(() => {
    const again = () => set(read());
    again();
    window.addEventListener("accueil:pins", again);
    return () => window.removeEventListener("accueil:pins", again);
  }, [uri]);
  return on;
}

function Pocket({ label, title, sign, hue, items, what, on, onPick, onPlay, pin, take, inside = 0, back }) {
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const pinned = usePinned(pin);
  const covers = [];
  for (const c of items) { if (c.img && !covers.includes(c.img)) covers.push(c.img); if (covers.length === 3) break; }
  const start = async () => {
    setBusy(true);
    try { await onPlay(); } catch (e) { notify(tr("Lecture impossible : ") + errMsg(e), true); }
    setBusy(false);
  };
  const drag = pin ? { draggable: true, onDragStart: (e) => { e.dataTransfer.setData("text/plain", pin); e.dataTransfer.effectAllowed = "copyMove"; } } : {};
  const takes = () => take && nibLifted?.startsWith("spotify:playlist:");
  const drop = take ? {
    onDragOver: (e) => { if (!takes()) return; e.preventDefault(); if (!over) setOver(true); },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); },
    onDrop: (e) => { if (!takes()) return; e.preventDefault(); setOver(false); take(nibLifted); },
  } : {};
  // (what's in it, by name, as it's pointed at)
  const holds = items.slice(0, 8).map((c) => c.name).join(", ") + (items.length > 8 ? "…" : "");
  return h("div", { className: "nib-pocket" + (on ? " is-on" : "") + (back ? " is-open" : "") + (over ? " is-drop" : "") + (hue === undefined ? "" : " has-hue") + (pin || onPlay ? " has-tools" : ""), style: hue === undefined ? undefined : { "--nib-hue": hue }, ...drag, ...drop },
    h("button", { type: "button", className: "nib-pocket-main", "aria-pressed": on, "aria-label": label + ", " + nibCount(items.length, what), title: (over ? tr("Lâcher pour ranger ici") : back || (on ? tr("Montrer tout") : title)) + (inside && !back ? " · " + nibInside(inside) : "") + "\n" + holds, onClick: onPick },
      h("span", { className: "nib-pocket-art", "aria-hidden": true }, covers.map((img, i) => h("img", { ...nibCover(img), key: i, sizes: "26px", alt: "", draggable: false }))),
      h("span", { className: "nib-pocket-sign" }, sign),
      h("b", null, label),
      h("small", null, items.length),
      inside > 0 && !back && h("span", { className: "nib-pocket-in", "aria-hidden": true }, h(ChevronIcon))),
    h("span", { className: "nib-pocket-tools" },
      pin && h("button", { type: "button", className: "nib-pocket-pin", "aria-pressed": pinned, title: tr(pinned ? "Retirer du haut" : "Épingler en haut"), "aria-label": tr(pinned ? "Retirer du haut" : "Épingler en haut") + " : " + label,
        onClick: () => (pinned ? window.AccueilCore?.unpinUri?.(pin) : window.AccueilCore?.pinUri?.(pin)) }, h(PinIcon)),
      onPlay && h("button", { type: "button", className: "nib-pocket-play" + (busy ? " is-busy" : ""), disabled: busy, title: tr("Lancer {name} en aléatoire", { name: label }), "aria-label": tr("Lancer {name} en aléatoire", { name: label }), onClick: start }, h(PlayIcon))));
}

const nibInside = (n) => (n === 1 ? tr("1 sous-dossier") : tr("{n} sous-dossiers", { n }));
// (one line of them, as many as there's room for; the rest when asked, or when something is dragged over "+n")
function Shelf({ label, children }) {
  const [all, setAll] = useState(false);
  const [fit, setFit] = useState(Infinity);
  const [lead, setLead] = useState(null);
  const row = useRef(null);
  const n = children.length;
  const picked = children.findIndex((c) => c.props.on);
  React.useLayoutEffect(() => {
    const el = row.current;
    if (!el || all) return;
    const measure = () => {
      const top = Math.min(...[...el.children].map((c) => c.offsetTop));
      setFit([...el.children].filter((c) => c.offsetTop < top + 20).length);
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [all, n, lead]);
  // (what's folded away can't be tabbed to; set by hand: React 18 leaves out an `inert` that's true, 19 one that's "")
  React.useLayoutEffect(() => { [...(row.current?.children ?? [])].forEach((c, i) => { c.inert = !all && i >= fit; }); });
  // (the picked one is in sight, even if its place is further on)
  useEffect(() => { if (!all && lead === null && picked >= fit) setLead(picked); }, [all, picked, fit]);
  useEffect(() => { if (picked !== lead) setLead(null); }, [picked]);
  const order = lead === null || !children[lead] ? children : [children[lead], ...children.filter((c, i) => i !== lead)];
  const more = n - fit;
  return h("div", { className: "nib-shelf" + (all ? " is-all" : ""), role: "group", "aria-label": label },
    h("div", { className: "nib-shelf-row", ref: row }, order.map((c) => h("span", { key: c.key, className: "nib-shelf-one" }, c))),
    (all || more > 0) && h("button", { type: "button", className: "nib-shelf-more", "aria-expanded": all, title: all ? undefined : tr("Tout afficher ({n})", { n }), onDragEnter: () => setAll(true), onClick: () => { setAll(!all); setLead(null); } }, all ? tr("Réduire") : "+" + more, h(ChevronIcon)));
}

function MoodShelf({ items, what, moods, progress, error, value, onChange }) {
  if (progress) return h("div", { className: "acc-hint nib-shelf-hint" }, tr("Analyse des ambiances de ta bibliothèque… {done}/{total} playlists (une fois par semaine)", progress));
  if (error) return h("div", { className: "acc-hint nib-shelf-hint" }, tr("Ambiances indisponibles : {error}", { error }));
  const options = [...MOODS, VARIED].map((m) => [m, items.filter(byMood(m, moods))]).filter(([, list]) => list.length);
  if (!options.length) return h("div", { className: "acc-hint nib-shelf-hint" }, tr("Lecture des ambiances…"));
  return h(Shelf, { label: tr("Ambiances") }, options.map(([m, list]) => h(Pocket, { key: m, label: tr(m), what, items: list, on: value === m, hue: MOOD_LOOK[m]?.[0], sign: h(MoodSign, { mood: m }), pin: m === VARIED ? null : moodPin(m),
    onPick: () => onChange(value === m ? "all" : m), onPlay: () => playMood(m, list) })));
}

// nibify: everything flat, by folder, or by mood: kept (chipAxis), the same in every tab.
const AXES = [
  { id: "flat", label: tr("Tout à plat"), title: tr("Tout, sans dossiers"), sign: () => nibGlyph("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z") },
  { id: "styles", label: tr("Dossiers"), title: tr("Rangé par dossier"), sign: FolderSign },
  { id: "moods", label: tr("Ambiances"), title: tr("D'après les caractéristiques audio de Spotify : énergie, valence (joyeux ↔ triste), dansabilité…"), sign: () => nibGlyph(MOOD_LOOK["Chill"][1]) },
];
function AxisSwitch({ axis, onChange }) {
  return h("div", { className: "acc-axis", role: "group", "aria-label": tr("Filtrer par styles ou par ambiances") },
    AXES.map((a) => h("button", { key: a.id, className: "acc-axis-opt" + (axis === a.id ? " is-on" : ""), title: a.title, "aria-pressed": axis === a.id, onClick: () => onChange(a.id) }, h(a.sign), a.label)));
}

const ChevronIcon = () => h("svg", { viewBox: "0 0 16 16", width: 12, height: 12, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M4 6l4 4 4-4" }));
const CheckIcon = () => h("svg", { viewBox: "0 0 16 16", width: 14, height: 14, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M3 8.5l3.2 3L13 5" }));

// Menu déroulant « Libellé ⌄ » ; se ferme au clic ailleurs ou sur Échap.
function Dropdown({ label, options, value, onChange, className = "", title }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  // nibify: the arrow keys, from the chosen one on; Home and End; Escape and a choice go back to the button (it was
  // lost with the menu before); Tab leaves and closes.
  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const btn = ref.current.querySelector(".acc-dd-btn");
    const opts = [...ref.current.querySelectorAll(".acc-dd-opt")];
    const at = opts.indexOf(document.activeElement);
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key === "Tab") return void (open && setTimeout(() => { if (!ref.current?.contains(document.activeElement)) setOpen(false); }));
    if (e.key === "Escape") { if (open) { e.preventDefault(); e.stopPropagation(); btn.focus(); setOpen(false); } return; }
    if (!step && !(open && (e.key === "Home" || e.key === "End"))) return;
    e.preventDefault();
    e.stopPropagation();
    if (!open) return void setOpen("keys");
    const to = e.key === "Home" ? 0 : e.key === "End" ? opts.length - 1 : at < 0 ? Math.max(0, opts.findIndex((o) => o.getAttribute("aria-selected") === "true")) : (at + step + opts.length) % opts.length;
    opts[to]?.focus();
  };
  useEffect(() => { if (open === "keys") (ref.current.querySelector(".acc-dd-opt[aria-selected=true]") || ref.current.querySelector(".acc-dd-opt"))?.focus(); }, [open]);
  return h("div", { className: "acc-dd " + className, ref, onKeyDown },
    h("button", { className: "acc-dd-btn", title, "aria-haspopup": "listbox", "aria-expanded": !!open, onClick: (e) => setOpen(open ? false : e.detail ? true : "keys") }, label, h(ChevronIcon)),
    open && h("div", { className: "acc-dd-menu", role: "listbox" },
      options.map((o) => h("button", { key: o.id, role: "option", "aria-selected": o.id === value, className: "acc-dd-opt" + (o.id === value ? " is-on" : ""), title: o.title,
        onClick: (e) => { if (!e.detail) ref.current.querySelector(".acc-dd-btn").focus(); onChange(o.id); setOpen(false); } }, o.label, o.id === value && h(CheckIcon)))));
}

// Tri des barres d'outils : un menu au lieu d'une rangée de boutons.
function SortMenu({ options, value, onChange }) {
  const cur = options.find((o) => o.id === value) || options[0];
  return h(Dropdown, { className: "is-sort", options, value, onChange, label: cur.label, title: cur.title || tr("Trier") });
}

// nibify: a search on My playlists and My albums, beside the sort, and both kept. The sort is kept in Spotify's
// storage (a choice, so it outlasts a restart); the search while Spotify runs, since Spotify draws the view afresh
// on the way back from an album or a playlist. Search matches the name, the artist and the owner, whatever the
// case or accents, every word somewhere.
function useNibSort(list, options, first) {
  const key = "nibify:accueil-sort:" + list;
  const [sort, set] = useState(() => { const v = lsGet(key); return options.some((o) => o.id === v) ? v : first; });
  return [sort, (v) => { if (!options.find((o) => o.id === v)?.brief) lsSet(key, v); set(v); }];
}
// (the search, kept while Spotify runs; the style or mood chip picked, kept in Spotify's storage like the sort)
function useNibKept(key, first, lasting = false) {
  key = "nibify:accueil-" + key;
  const read = () => { if (lasting) return lsGet(key) ?? first; try { return sessionStorage.getItem(key) ?? first; } catch { return first; } };
  const [v, set] = useState(read);
  return [v, (x) => { if (lasting) lsSet(key, x); else try { sessionStorage.setItem(key, x); } catch {} set(x); }];
}
const useNibSearch = (list) => useNibKept("search:" + list, "");
// (the letter shows first; the covers follow it in bits that the next letter can break off, so a big library doesn't
// hold up the typing)
const useNibLater = React.useDeferredValue || ((v) => v);
// (a name is found the way you'd type it, as in Nibify's src/lib/finds.ts, where it's explained: orsted finds Ørsted)
const NIB_LETTERS = { ø: "o", æ: "ae", œ: "oe", ß: "ss", đ: "d", ð: "d", ł: "l", þ: "th", ı: "i" };
const nibFold = (t) => (t || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[øæœßđðłþı]/g, (c) => NIB_LETTERS[c]);
const nibBare = (t) => t.replace(/[^\p{L}\p{N}\s]/gu, "");
const nibTexts = new Map(); // (kept: at every letter typed, every album's was worked out again)
const nibText = (raw) => {
  let t = nibTexts.get(raw);
  if (t === undefined) {
    const p = nibFold(raw), b = nibBare(p);
    t = b === p ? p : b + "\n" + p;
    if (nibTexts.size > 20000) nibTexts.clear();
    nibTexts.set(raw, t);
  }
  return t;
};
const bySearch = (q) => {
  const words = nibFold(q).split(/\s+/).map((w) => nibBare(w) || w).filter(Boolean);
  if (!words.length) return () => true;
  return (c) => { const hay = nibText([c.name, c.artist, c.baseSub].filter(Boolean).join(" ")); return words.every((w) => hay.includes(w)); };
};
const SearchIcon = () => h("svg", { viewBox: "0 0 16 16", width: 14, height: 14, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" }, h("circle", { cx: 7, cy: 7, r: 4.5 }), h("path", { d: "M10.5 10.5L14 14" }));
function SearchBox({ value, onChange }) {
  return h("label", { className: "acc-search" + (value ? " is-on" : "") },
    h(SearchIcon),
    h("input", { type: "search", value, placeholder: tr("Chercher"), "aria-label": tr("Chercher"), spellCheck: false,
      onChange: (e) => onChange(e.target.value),
      onKeyDown: (e) => { if (e.key === "Escape" && value) { e.stopPropagation(); onChange(""); } } }));
}
// nibify: "Pull one at random", for when you can't decide: one of those shown (style, mood and search counted), not one
// of the last it picked. Its cover is brought into view and pressed, so it opens as covers do (Settings, Album opens).
const nibPicked = [];
function nibPick(items) {
  const open = document.querySelector(".nib-drop") && document.querySelector('.acc-page [data-uri][aria-expanded="true"]');
  const old = new Set(nibPicked.slice(-Math.min(30, Math.floor(items.length / 2))));
  const isOpen = (c) => open && open.dataset.uri === c.uri;
  const fresh = items.filter((c) => !old.has(c.uri) && !isOpen(c));
  const from = fresh.length ? fresh : items.filter((c) => !isOpen(c));
  const one = from[Math.floor(Math.random() * from.length)];
  if (one) nibPicked.push(one.uri);
  if (nibPicked.length > 200) nibPicked.splice(0, 100);
  return one;
}
const nibCardOf = (uri) => [...document.querySelectorAll(".acc-page .acc-card[data-uri], .acc-page .acc-tile[data-uri]")].find((c) => c.dataset.uri === uri);
function nibPull(uri) {
  const card = nibCardOf(uri);
  if (!card) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const box = card.getBoundingClientRect();
  const near = Math.abs(box.top) < innerHeight * 2;
  // (one you can see already stays where it is)
  if (box.top < 90 || box.bottom > innerHeight - 110) card.scrollIntoView({ block: "center", behavior: near && !still ? "smooth" : "instant" });
  // (pressed once it lies still, half a second at most)
  let last = NaN, tries = 0;
  const look = () => {
    if (!card.isConnected) return;
    const { top } = card.getBoundingClientRect();
    if (Math.abs(top - last) > 0.5 && ++tries < 40) { last = top; return setTimeout(look, 32); }
    card.click();
  };
  setTimeout(look, 32);
}
const DiceIcon = () =>
  h("svg", { viewBox: "0 0 24 24", width: 16, height: 16, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinejoin: "round", "aria-hidden": true },
    h("rect", { x: 4, y: 4, width: 16, height: 16, rx: 3.5 }),
    [[8.6, 8.6], [15.4, 8.6], [12, 12], [8.6, 15.4], [15.4, 15.4]].map(([cx, cy]) => h("circle", { key: cx + "-" + cy, cx, cy, r: 1.35, fill: "currentColor", stroke: "none" })));

function SearchAndSort({ search, setSearch, options, sort, setSort, onPick }) {
  return h("div", { className: "acc-toolbar-end" },
    onPick && h("button", { type: "button", className: "acc-pick", title: tr("En sortir un au hasard"), "aria-label": tr("En sortir un au hasard"), onClick: onPick }, h(DiceIcon)),
    h(SearchBox, { value: search, onChange: setSearch }), h(SortMenu, { options, value: sort, onChange: setSort }));
}

// [axe, setAxe] ; resetFilter remet le filtre de l'onglet à « Tous » à chaque changement d'axe,
// y compris venu d'un autre onglet.
function useChipAxis(resetFilter) {
  const [settings, set] = useSettings();
  const axis = ["flat", "moods"].includes(settings.chipAxis) ? settings.chipAxis : "styles";
  // nibify: not as the view is drawn, only when the axis changes, so a chip kept from before stays picked
  const seen = useRef(axis);
  useEffect(() => { if (seen.current !== axis) { seen.current = axis; resetFilter(); } }, [axis]);
  return [axis, (a) => set({ chipAxis: a })];
}
// Dossiers de style de la bibliothèque, par libellé (« Électro » → dossier ELECTRO)
let styleFoldersPromise = null;
const getStyleFolders = () =>
  (styleFoldersPromise ||= Spicetify.Platform.RootlistAPI.getContents({}).then((t) =>
    Object.fromEntries(styleFoldersOf(t).map(({ label, folder }) => [label, folder]))));

// nibify: your folders as they are in Spotify now, each with the playlists in it (`own`: straight in it, `uris`: those in
// folders within it too), the folders within it, however deep, and the one it's in (`up`). Read from Spotify's own list,
// which it has at hand: nothing to work out, and never a week old.
const nibFolder = (folder, up) => {
  const f = { uri: folder.uri, name: nibPlainName(up ? folder.name : styleLabel(folder.name)), folder, up, own: [], subs: [] };
  for (const i of folder.items || []) {
    if (i.type === "playlist") f.own.push(i.uri);
    else if (i.type === "folder" && hasPlaylist(i)) f.subs.push(nibFolder(i, f));
  }
  f.uris = [...f.own, ...f.subs.flatMap((s) => s.uris)];
  return f;
};
const nibFolders = (tree) => (tree.items || []).filter((i) => i.type === "folder" && hasPlaylist(i)).map((i) => nibFolder(i, null));
const nibFolderAt = (folders, uri) => { for (const f of folders || []) { const at = f.uri === uri ? f : nibFolderAt(f.subs, uri); if (at) return at; } return null; };
const nibAbove = (f) => (f.up ? [...nibAbove(f.up), f.up] : []);
const nibLook = (folders) => folders.map((f) => [f.uri, f.name, f.own, nibLook(f.subs)]);
let nibFoldersRead = null;
function useNibFolders(data) {
  const [folders, set] = useState(nibFoldersRead);
  useEffect(() => {
    let alive = true, soon = 0;
    const R = Spicetify.Platform.RootlistAPI;
    const read = () => R.getContents({}).then((tree) => {
      const now = nibFolders(tree);
      const same = nibFoldersRead && JSON.stringify(nibLook(now)) === JSON.stringify(nibLook(nibFoldersRead));
      if (!same) nibFoldersRead = now;
      if (alive) set(nibFoldersRead);
    }, (e) => { warn("dossiers", e); if (alive) set((was) => was ?? []); });
    const again = () => { clearTimeout(soon); soon = setTimeout(read, 150); };
    read();
    const told = R.getEvents?.();
    told?.addListener?.("update", again);
    window.addEventListener("nibify:folders", again);
    return () => { alive = false; clearTimeout(soon); told?.removeListener?.("update", again); window.removeEventListener("nibify:folders", again); };
  }, [data]);
  return folders;
}
const NIB_LOOSE = "\u0000loose";

// (a playlist dropped on a folder: moved into it, said with Undo beside it, as Tidy up does)
async function nibFile(uri, f) {
  if (f.own.includes(uri)) return notify(tr("Déjà dans {name}.", { name: f.name }));
  const told = () => window.dispatchEvent(new Event("nibify:folders"));
  try {
    const name = nibKeptLists.playlists.data?.find((p) => p.uri === uri)?.name ?? "Playlist";
    const said = await nibMoving([uri]);
    await moveToFolder(uri, f.uri);
    restyle(uri, styleLabel((nibAbove(f)[0] ?? f).folder.name), f.up ? (nibAbove(f)[1] ?? f).folder.name : undefined);
    told();
    said(tr("« {name} » rangée dans {label}", { name, label: f.name }), told);
  } catch (e) { notify(tr("Rangement impossible : ") + errMsg(e), true); }
}

// The tabs' albums and sections by folder: decided by their artists (voteStyle).
function StyleShelf({ items, what, styles, names, progress, value, onChange }) {
  const [folders, setFolders] = useState({});
  useEffect(() => { getStyleFolders().then(setFolders, (e) => warn("dossiers de style", e)); }, []);
  if (progress) return h("div", { className: "acc-hint nib-shelf-hint" }, tr("Analyse des styles de ta bibliothèque… {done}/{total} playlists (une seule fois)", progress));
  if (!names.length) return h("div", { className: "acc-hint nib-shelf-hint" }, tr("Astuce : range tes playlists dans des dossiers (Électro, Rap, Jazz…) pour filtrer et lancer par style."));
  const options = [...names, MIXED].map((st) => [st, items.filter((c) => (styles[c.uri] ?? MIXED) === st)]).filter(([, list]) => list.length);
  return h(Shelf, { label: tr("Dossiers") }, options.map(([st, list]) => h(Pocket, { key: st, label: nibPlainName(tr(st)), title: tr("Un album va avec le dossier où ses artistes sont le plus"), what, items: list, on: value === st, sign: h(FolderSign), pin: folders[st]?.uri,
    onPick: () => onChange(value === st ? "all" : st), onPlay: folders[st] && (() => playFolder(folders[st])) })));
}

// nibify: what's in each folder, under the folder's name: its head folds it away (kept), and ▶ shuffles it. The first few
// are drawn at once, the rest a moment after each other, so a big library doesn't hold the page up.
function Groups({ groups, action, children }) {
  const [folded, setFolded] = useState(() => new Set(lsGet("nibify:accueil-folded") || []));
  const [up, setUp] = useState(2);
  useEffect(() => {
    if (up >= groups.length) return;
    const next = setTimeout(() => setUp(up + 1), 40);
    return () => clearTimeout(next);
  }, [up, groups.length]);
  const fold = (id) => { const next = new Set(folded); next.has(id) ? next.delete(id) : next.add(id); setFolded(next); lsSet("nibify:accueil-folded", [...next]); };
  return groups.slice(0, up).map((g, i) => {
    const shut = folded.has(g.id);
    return h("section", { key: g.id, className: "nib-group" + (shut ? " is-shut" : "") },
      h("div", { className: "acc-col-head" },
        h("h2", null, h("button", { type: "button", className: "nib-group-fold", "aria-expanded": !shut, onClick: () => fold(g.id) }, h(ChevronIcon), g.path && h("span", { className: "nib-group-path" }, g.path), g.label)),
        h("span", { className: "acc-count" }, g.items.length),
        g.inside && h("button", { type: "button", className: "nib-group-in", onClick: g.inside.open }, nibInside(g.inside.n), h(ChevronIcon)),
        g.folder && h("button", { type: "button", className: "nib-group-play", title: tr("Lancer {name} en aléatoire", { name: g.label }), "aria-label": tr("Lancer {name} en aléatoire", { name: g.label }), onClick: () => playFolder(g.folder).catch((e) => notify(tr("Lecture impossible : ") + errMsg(e), true)) }, h(PlayIcon)),
        i === 0 && action),
      !shut && children(g));
  });
}

// nibify: an opened folder, group by group: each folder in it, however deep, with what's straight in it (named by the way to
// it), and last what's straight in the opened one
function nibGroupsIn(open, pick) {
  if (!open.subs.length) return [{ id: open.uri + ":open", label: open.name, folder: open.folder, items: pick(open.own) }];
  const walk = (f, path) => [{ id: f.uri + ":in", label: f.name, path, folder: f.folder, items: pick(f.own) }, ...f.subs.flatMap((s) => walk(s, path + f.name + " › "))];
  return [...open.subs.flatMap((s) => walk(s, "")), { id: open.uri + ":rest", label: tr("À la racine de {name}", { name: open.name }), items: pick(open.own) }];
}

function Toolbar({ children }) {
  return h("div", { className: "acc-toolbar" }, children);
}

const byRecent = (a, b) => b.lastPlayedAt.localeCompare(a.lastPlayedAt);
const byName = (a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" });
// nibify: "Not played lately", the ones left longest first, each with the month it was last played (Spotify's own date, on
// any device). Those Spotify gives no date for come last: never played, or not known.
const NIB_LEFT = { id: "left", label: tr("Pas écoutés depuis longtemps"), title: tr("Ceux que tu n'as pas écoutés depuis le plus longtemps d'abord") };
const nibMonth = new Intl.DateTimeFormat(LOCALE, { month: "short", year: "numeric" });
const nibLeft = (list) => list
  .map((c) => { const at = Date.parse(c.lastPlayedAt); return { ...c, when: at > 0 ? nibMonth.format(at) : "" }; })
  .sort((a, b) => (!a.when) - (!b.when) || a.lastPlayedAt.localeCompare(b.lastPlayedAt) || byName(a, b));

// nibify: only the ones you stopped partway through, from the places Nibify keeps (src/lib/leftOff.ts), whose drop-down
// has Continue. Not those hardly begun or played to their end. It's a look, not a choice to keep: the next time the page
// is opened it's in the order it had before, or your records would seem gone.
const NIB_HALF = { id: "half", brief: true, label: tr("En cours"), title: tr("Ceux que tu as laissés en route, le dernier d'abord ; ouvre-en un pour reprendre") };
const NIB_EDGE = 30000, NIB_ENDED = 12000;
function nibPlaces() {
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  return { ...read("nibify:left-off"), ...read("nibify:left-off-now") };
}
const nibHalf = (list, places = nibPlaces()) => list
  .filter((c) => { const p = places[c.uri]; return p?.at > 0 && (p.ms >= NIB_EDGE || p.moved) && !(p.left < NIB_ENDED); })
  .map((c) => { const p = places[c.uri]; return p.name ? { ...c, sub: p.name + " · " + c.sub } : c; })
  .sort((a, b) => places[b.uri].at - places[a.uri].at);
const nibNoHalf = () => h("div", { className: "acc-empty" }, tr("Rien en cours. Ce que tu écoutes dans l'ordre et laisses en route se retrouve ici."));

function Sorts({ options, value, onChange }) {
  return h("div", { className: "acc-sorts" },
    options.map((o) => h("button", { key: o.id, className: "acc-sort" + (value === o.id ? " is-on" : ""), title: o.title, onClick: () => onChange(o.id) }, o.label)));
}

const PLAYLIST_SORTS = [
  { id: "top", label: tr("Plus écoutées") },
  { id: "recent", label: tr("Récentes") },
  NIB_LEFT,
  NIB_HALF,
  { id: "az", label: "A → Z" },
];
const COLUMNS = [
  { id: "self", label: tr("Mes playlists") },
  { id: "others", label: tr("Playlists des autres") },
  { id: "spotify", label: tr("Playlists Spotify") },
];

// Vignette compacte pour les colonnes de playlists : grille dense, nom sous la pochette.
// Les playlists à soi acceptent qu'on y dépose des titres.
function Tile({ card, showOwner }) {
  const tip = card.name + (showOwner && card.baseSub ? ` — ${card.baseSub}` : "") + playsLabel(card.n);
  const [over, drop] = useDrop((uris) => addToPlaylist(card, uris), true);
  // nibify: as Card, the tile says which playlist it is (data-uri: Nibify opens its drop-down, tilts it, marks it
  // playing) and can be reached and opened from the keyboard.
  const open = () => openUri(card.uri);
  return withMenu(card.uri, h("div", { className: "acc-tile" + (over ? " is-drop" : ""), onClick: open, title: tip, "data-uri": card.uri, tabIndex: 0,
      onKeyDown: (e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(); } }, "data-takes": card.takes ? "" : undefined, ...(card.takes ? drop : {}) },
    h("div", { className: "acc-tile-img" },
      card.img ? h("img", { ...nibCover(card.img), alt: "", draggable: false }) : null,
      card.when ? h("span", { className: "acc-tile-n" }, card.when) : card.n > 0 && readSettings().showPlays && h("span", { className: "acc-tile-n" }, card.n),
      h("button", { className: "acc-tile-play", "aria-label": tr("Lire ") + card.name, onClick: (e) => { e.stopPropagation(); play(card.uri); } }, h(PlayIcon))),
    h("div", { className: "acc-tile-name" }, card.name)));
}

// id "all" : une seule grille (paramètre splitPlaylists désactivé), propriétaire en infobulle
// pour les playlists qui ne sont pas à soi.
// Toutes les playlists d'un coup : les pochettes ne se chargent qu'en arrivant à l'écran (lazy).
// nibify: a tile is drawn again only when its playlist changed (as CardKept), not all of them at each letter searched for
const TileKept = React.memo(Tile);
function Tiles({ items, all }) {
  const now = useNibBatches(items);
  return h("div", { className: "acc-tiles" }, now.map((c) => h(TileKept, { key: c.uri, card: c, plays: readSettings().showPlays, showOwner: all && c.group !== "self" })));
}
function Column({ id, label, items, action }) {
  return h("div", { className: "acc-col" },
    h("div", { className: "acc-col-head" }, h("h2", null, label), h("span", { className: "acc-count" }, items.length), action),
    items.length
      ? h(Tiles, { items, all: id === "others" || id === "all" })
      : h("div", { className: "acc-sub" }, tr("Aucune playlist")));
}

// ---------- suggestions de rangement ----------
// Cinq cas, chacun avec une action d'un clic et « Ignorer » :
// - playlist d'un dossier de style dont les artistes relèvent surtout d'un autre style ;
// - playlist en vrac à la racine dont le style est net (hors épinglées et saisons) ;
// - sous-dossier à créer dans un style : groupe de playlists qui partagent leurs artistes ;
// - playlist à la racine d'un style, proche d'un de ses sous-dossiers existants ;
// - playlist pas écoutée depuis plus d'un an (quand Spotify connaît la date), à archiver.
// Le style d'un artiste est compté sans la playlist examinée : sinon un artiste présent seulement
// là « voterait » toujours pour son dossier actuel. Résultat gardé une semaine (accueil:tidy).
const TIDY_KEY = "accueil:tidy";
const TIDY_V = 3; // v2 : sous-dossiers ; v3 (nibify) : dossiers proposés pour les playlists en vrac
const TIDY_IGNORED = "accueil:tidy-ignored";
const TIDY_TTL = 7 * 86400000;
const ARCHIVE_FOLDER = "ARCHIVES";
const SEASON_NAME = /^(hiver|printemps|été|automne)\s*['‘’`´]\s*\d{2}$/i;

// Sous-dossiers : regroupement hiérarchique (moyenne des similarités) des playlists d'un style, d'après
// leurs artistes. Un artiste présent dans peu de playlists pèse plus (idf) ; ceux qui ne sont que dans
// une seule ne relient rien et sont ignorés. Les sous-dossiers existants sont des groupes figés : ils
// peuvent attirer des playlists de la racine, pas fusionner entre eux. Un nouveau groupe n'est proposé
// qu'à partir de REFINE_MIN playlists, dans un dossier qui en a au moins REFINE_FOLDER à sa racine.
const REFINE_SIM = 0.08;
const REFINE_MIN = 3;
const REFINE_FOLDER = 12;
const NAME_STOP = new Set(("the of and de du des la le les et en a à my by for to is this that best top new mix mixes playlist playlists " +
  "music musique musica sound sounds radio essentials classics classic vibes songs tracks hits volume vol").split(" "));

function refineFolders(folders, where, artistsOf, artistNames) {
  const uris = Object.keys(where);
  const df = {};
  for (const u of uris) for (const a of artistsOf[u] || []) df[a] = (df[a] || 0) + 1;
  const vec = (u) => {
    const v = new Map();
    for (const a of artistsOf[u] || []) if (df[a] > 1) v.set(a, Math.log(uris.length / df[a]));
    return v;
  };
  const norm = (v) => Math.sqrt([...v.values()].reduce((s, w) => s + w * w, 0));
  const newSubs = [], joins = [];
  for (const { label, folder } of folders) {
    const root = uris.filter((u) => where[u].label === label && !where[u].sub);
    const subUris = {};
    for (const f of (folder.items || []).filter((i) => i.type === "folder")) subUris[f.name] = f.uri;
    const hasSubs = Object.keys(subUris).length > 0;
    if (root.length < (hasSubs ? 1 : REFINE_FOLDER)) continue;
    const members = uris.filter((u) => where[u].label === label);
    // nibify: how alike two groups are is added up as they join, in numbers; it was added up anew for every pair at
    // every step, which froze Spotify for seconds with hundreds of playlists
    const V = members.map(vec), N = V.map(norm), at = new Map(members.map((u, i) => [u, i]));
    const bySub = {};
    for (const u of members) if (where[u].sub) (bySub[where[u].sub] ||= []).push(u);
    let clusters = [
      ...Object.entries(bySub).map(([sub, us]) => ({ us, sub, fixed: true })),
      ...root.map((u) => ({ us: [u] })),
    ];
    // (only playlists that share an artist are held together: from each artist to the playlists it's in)
    const sims = members.map(() => new Float64Array(members.length));
    const heard = new Map();
    V.forEach((v, x) => v.forEach((w, a) => { const l = heard.get(a); if (l) l.push(x); else heard.set(a, [x]); }));
    for (const [a, l] of heard) {
      const w = V[l[0]].get(a);
      for (const x of l) { const row = sims[x]; for (const y of l) if (x !== y) row[y] += w * w; }
    }
    sims.forEach((row, x) => { for (let y = 0; y < row.length; y++) if (row[y]) row[y] /= N[x] * N[y]; });
    const sums = clusters.map((A) => clusters.map((B) => {
      let t = 0;
      for (const a of A.us) for (const b of B.us) t += sims[at.get(a)][at.get(b)];
      return t;
    }));
    // (each group remembers the one after it that it's most like, and looks again only when that one has changed)
    const size = clusters.map((c) => c.us.length), near = clusters.map(() => -1), much = clusters.map(() => -1);
    const like = (i, j) => (clusters[i].fixed && clusters[j].fixed ? -1 : sums[i][j] / (size[i] * size[j]));
    const look = (i) => {
      near[i] = much[i] = -1;
      for (let j = i + 1; j < clusters.length; j++) if (clusters[j]) { const s = like(i, j); if (s > much[i]) { much[i] = s; near[i] = j; } }
    };
    clusters.forEach((_, i) => look(i));
    for (;;) {
      let bi = -1, best = -1;
      for (let i = 0; i < clusters.length; i++) if (clusters[i] && much[i] > best) { best = much[i]; bi = i; }
      if (best < REFINE_SIM) break;
      const bj = near[bi], A = clusters[bi], B = clusters[bj];
      clusters[bi] = { us: A.us.concat(B.us), sub: A.sub || B.sub, fixed: A.fixed || B.fixed };
      clusters[bj] = null;
      size[bi] += size[bj];
      for (let k = 0; k < sums.length; k++) if (clusters[k]) sums[bi][k] = sums[k][bi] = sums[bi][k] + sums[bj][k];
      for (let i = 0; i < bj; i++) {
        if (!clusters[i]) continue;
        if (i === bi || near[i] === bi || near[i] === bj) look(i);
        else if (i < bi) { const s = like(i, bi); if (s > much[i] || (s === much[i] && bi < near[i])) { much[i] = s; near[i] = bi; } }
      }
    }
    clusters = clusters.filter(Boolean);
    const used = new Set(Object.keys(subUris).map((n) => n.toLowerCase()));
    for (const c of clusters) {
      const loose = c.us.filter((u) => !where[u].sub);
      if (c.fixed) {
        for (const u of loose) joins.push({ uri: u, name: where[u].name, from: label, sub: c.sub, toFolder: subUris[c.sub] });
      } else if (c.us.length >= REFINE_MIN) {
        const name = subName(c.us, label, where, artistsOf, artistNames, df, uris.length, used);
        used.add(name.toLowerCase());
        newSubs.push({ id: "sub:" + [...c.us].sort()[0], label, folderUri: folder.uri, name, members: c.us.map((u) => ({ uri: u, name: where[u].name })) });
      }
    }
  }
  return { newSubs: newSubs.sort((a, b) => b.members.length - a.members.length), joins };
}

// Nom proposé : les mots communs aux titres des playlists (« Jazz Rap », « Dark Jazz »), dans l'ordre et
// la casse d'un de ces titres ; sinon les deux artistes les plus propres au groupe. Jamais un nom déjà
// pris dans le dossier, ni un mot seul du nom du style (« Rap » dans Hip-hop / Rap).
function subName(us, label, where, artistsOf, artistNames, df, total, used) {
  const styleWords = new Set(label.toLowerCase().split(/[^\p{L}0-9]+/u));
  const count = {};
  for (const u of us) {
    const words = new Set((where[u].name.toLowerCase().match(/[\p{L}0-9]{2,}/gu) || []).filter((w) => !NAME_STOP.has(w) && !/^\d+$/.test(w)));
    for (const w of words) count[w] = (count[w] || 0) + 1;
  }
  const words = Object.entries(count).filter(([, n]) => n >= Math.max(2, Math.ceil(us.length * 0.4))).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([w]) => w);
  if (words.length && !(words.length === 1 && styleWords.has(words[0]))) {
    const title = us.map((u) => where[u].name).find((n) => words.every((w) => n.toLowerCase().includes(w))) || "";
    const at = (w) => title.toLowerCase().indexOf(w);
    const name = words.sort((a, b) => at(a) - at(b)).map((w) => {
      const orig = at(w) >= 0 ? title.substr(at(w), w.length) : w;
      return orig === orig.toLowerCase() ? orig.charAt(0).toUpperCase() + orig.slice(1) : orig;
    }).join(" ");
    if (!used.has(name.toLowerCase())) return name;
  }
  const score = {};
  for (const u of us) for (const a of artistsOf[u] || []) if (df[a] > 1) score[a] = (score[a] || 0) + Math.log(total / df[a]);
  const top = Object.entries(score).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([a]) => artistNames[a]).filter(Boolean);
  let name = top.join(", ") || tr(label ? "Nouveau sous-dossier" : "Nouveau dossier");
  for (let i = 2; used.has(name.toLowerCase()); i++) name = `${top.join(", ") || tr(label ? "Nouveau sous-dossier" : "Nouveau dossier")} ${i}`;
  return name;
}

async function analyzeLibrary(onProgress) {
  const P = Spicetify.Platform;
  const tree = await P.RootlistAPI.getContents({});
  const folders = styleFoldersOf(tree);
  const where = {};
  const walk = (items, label, sub) => {
    for (const i of items) {
      if (i.type === "folder") walk(i.items || [], label, sub || i.name);
      else if (i.type === "playlist") where[i.uri] = { label, sub, name: i.name };
    }
  };
  for (const { label, folder } of folders) walk(folder.items || [], label, null);

  const pins = new Set(window.AccueilCore?.readPins?.() || []);
  const loose = tree.items.filter((i) => i.type === "playlist" && !pins.has(i.uri) && !SEASON_NAME.test((i.name || "").trim()));
  const uris = [...Object.keys(where), ...loose.map((i) => i.uri)];
  const artistsOf = {}, artistNames = {};
  let done = 0;
  onProgress?.({ done, total: uris.length });
  await pool(uris, 6, async (uri) => {
    try {
      const r = await P.PlaylistAPI.getContents(uri, { limit: 150 });
      const set = new Set();
      for (const t of r.items || []) for (const a of t.artists || []) if (a.uri) { set.add(a.uri); artistNames[a.uri] = a.name; }
      artistsOf[uri] = [...set];
    } catch { artistsOf[uri] = []; }
    done += 1;
    if (done % 10 === 0) onProgress?.({ done, total: uris.length });
  });

  const votes = {};
  for (const [uri, { label }] of Object.entries(where)) for (const a of artistsOf[uri]) { const v = (votes[a] ||= {}); v[label] = (v[label] || 0) + 1; }
  const judge = (uri, own) => {
    const tally = {};
    let known = 0;
    for (const a of artistsOf[uri]) {
      const v = { ...(votes[a] || {}) };
      if (own) v[own] = (v[own] || 0) - 1;
      const best = Object.entries(v).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1])[0];
      if (!best) continue;
      known += 1;
      tally[best[0]] = (tally[best[0]] || 0) + 1;
    }
    const [top, n] = Object.entries(tally).sort((x, y) => y[1] - x[1])[0] || [];
    const total = artistsOf[uri].length;
    return { top, share: known ? n / known : 0, ownShare: own && known ? (tally[own] || 0) / known : 0, known, total, reliable: known >= 8 && known / (total || 1) >= 0.25 };
  };

  const folderOf = Object.fromEntries(folders.map((f) => [f.label, f.folder.uri]));
  const misplaced = [];
  for (const [uri, { label, name }] of Object.entries(where)) {
    const j = judge(uri, label);
    if (j.reliable && j.top !== label && j.share >= 0.6 && j.ownShare < 0.25)
      misplaced.push({ uri, name, from: label, to: j.top, toFolder: folderOf[j.top], share: j.share, known: j.known, total: j.total });
  }
  const toFile = [];
  for (const i of loose) {
    const j = judge(i.uri, null);
    if (j.reliable && j.share >= 0.6) toFile.push({ uri: i.uri, name: i.name, to: j.top, toFolder: folderOf[j.top], share: j.share, known: j.known, total: j.total });
  }

  // nibify: the loose ones that fit no style folder: those that share artists go into a new folder together, or into a
  // folder there already is. With no folders at all there was nothing to compare with, and it always said all was tidy.
  const shelf = { label: "", folder: { uri: null, items: tree.items.filter((i) => i.type === "folder" && !IGNORED_FOLDERS.has(i.name) && i.name !== ARCHIVE_FOLDER) } };
  const filed = new Set(toFile.map((x) => x.uri));
  const onShelf = {};
  for (const i of loose) if (!filed.has(i.uri)) onShelf[i.uri] = { label: "", sub: null, name: i.name };
  for (const [uri, w] of Object.entries(where)) {
    const f = folders.find((x) => x.label === w.label);
    if (f) onShelf[uri] = { label: "", sub: f.folder.name, name: w.name };
  }
  const shelved = refineFolders([shelf], onShelf, artistsOf, artistNames);

  // (nibify: without the play dates, what's asleep isn't told; the rest still is)
  const lib = await P.LibraryAPI.getContents({ filters: ["2"], flattenTree: true, limit: 1000 }).catch(() => ({ items: [] }));
  const skip = new Set();
  (function mark(items, inside) {
    for (const i of items) {
      const archival = inside || (i.type === "folder" && (i.name === "SAISONS" || i.name === ARCHIVE_FOLDER));
      if (i.type === "playlist" && archival) skip.add(i.uri);
      if (i.items) mark(i.items, archival);
    }
  })(tree.items, false);
  const yearAgo = Date.now() - 365 * 86400000;
  const playlists = (lib.items || []).filter((i) => i.type === "playlist");
  const dormant = playlists
    .filter((i) => i.lastPlayedAt && Date.parse(i.lastPlayedAt) < yearAgo && !skip.has(i.uri) && !pins.has(i.uri))
    .map((i) => ({ uri: i.uri, name: i.name, last: i.lastPlayedAt }));
  const images = Object.fromEntries(playlists.map((i) => [i.uri, nibImage(i.images)]));
  // Les playlists qu'on propose de changer de style restent hors des sous-dossiers de leur dossier actuel.
  const moving = new Set(misplaced.map((x) => x.uri));
  const { newSubs, joins } = refineFolders(folders, Object.fromEntries(Object.entries(where).filter(([u]) => !moving.has(u))), artistsOf, artistNames);
  newSubs.unshift(...shelved.newSubs);
  for (const x of shelved.joins) joins.push({ ...x, to: styleLabel(x.sub), sub: null, near: x.sub });
  for (const list of [misplaced, toFile, dormant, joins]) for (const x of list) x.img = images[x.uri] || null;
  for (const p of newSubs) for (const m of p.members) m.img = images[m.uri] || null;
  return {
    misplaced: misplaced.sort((a, b) => b.share - a.share),
    toFile,
    newSubs,
    joins,
    dormant,
    undated: playlists.filter((i) => !i.lastPlayedAt).length,
  };
}

// Mise à jour de l'index des styles après un déplacement (sinon il attendrait sa reconstruction hebdo).
function restyle(uri, label, sub) {
  styleFoldersPromise = null;
  const idx = lsGet(STYLE_KEY);
  if (!idx?.playlists) return;
  if (label) idx.playlists[uri] = label; else delete idx.playlists[uri];
  if (idx.subs) { if (sub) idx.subs[uri] = sub; else delete idx.subs[uri]; }
  lsSet(STYLE_KEY, idx);
  styleIndexPromise = null;
}

// nibify: before playlists are moved into a folder, where they were is taken down (src/lib/putBack.ts), with what the
// tidying had noted; afterwards it's said with Undo beside it. Without Nibify, said as before.
async function nibMoving(uris) {
  const asked = { uris };
  window.dispatchEvent(new CustomEvent("nibify:moving", { detail: asked }));
  const places = await asked.back?.catch(() => null);
  const styles = lsGet(STYLE_KEY), tidy = lsGet(TIDY_KEY);
  return (text, after) => {
    if (!places || window.dispatchEvent(new CustomEvent("nibify:undo", { cancelable: true, detail: {
      what: "tidying " + uris.length, text, undo: tr("Annuler"), undone: tr("Remis en place"), sorry: tr("Impossible de tout remettre en place"),
      back: async () => {
        try { await places(); } finally { styleFoldersPromise = styleIndexPromise = null; lsSet(STYLE_KEY, styles); }
        lsSet(TIDY_KEY, tidy);
        after?.();
      },
    } }))) notify(text);
  };
}

// Proposition de sous-dossier : nom modifiable, playlists à retirer d'un clic avant de créer.
function RefineProposal({ p, onCreated, onUndone, onIgnore }) {
  const [name, setName] = useState(p.name);
  const [off, setOff] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  // nibify: a big one shows its first playlists, and all when asked: it filled the page, the next suggestions far below
  const [all, setAll] = useState(false);
  const list = useRef(null);
  const big = p.members.length > 30;
  const kept = p.members.filter((m) => !off.has(m.uri));
  const create = async () => {
    const title = name.trim();
    setBusy(true);
    try {
      const R = Spicetify.Platform.RootlistAPI;
      const { uri } = await R.createFolder(title, p.folderUri ? { after: { uri: p.folderUri } } : { after: "end" });
      if (!uri) throw new Error(tr("dossier non créé"));
      const said = await nibMoving(kept.map((m) => m.uri));
      const moved = new Set(await moveAll(kept.map((m) => m.uri), uri));
      const ok = kept.filter((m) => moved.has(m.uri));
      if (p.folderUri) for (const m of ok) restyle(m.uri, p.label, title);
      else { styleFoldersPromise = styleIndexPromise = null; lsSet(STYLE_KEY, null); } // (nibify: a new folder is a new style)
      if (ok.length < kept.length) notify(tr("Sous-dossier « {name} » créé, mais {n} playlists n'ont pas pu y être déplacées", { name: title, n: kept.length - ok.length }), true);
      // (undone, the playlists go back; the folder stays, empty: taking one out could take what's in it along)
      else if (!p.folderUri) said(tr("Dossier « {name} » créé ({n} playlists)", { name: title, n: ok.length }), () => onUndone(ok));
      else said(tr("Sous-dossier « {name} » créé dans {label} ({n} playlists)", { name: title, label: p.label, n: ok.length }), () => onUndone(ok));
      onCreated(ok);
    } catch (e) { notify(tr("Rangement impossible : ") + errMsg(e), true); setBusy(false); }
  };
  const toggle = (uri) => { const next = new Set(off); next.has(uri) ? next.delete(uri) : next.add(uri); setOff(next); };
  return h("div", { className: "acc-refine" },
    h("div", { className: "acc-refine-head" },
      h("input", { className: "acc-refine-name", value: name, maxLength: 80, "aria-label": tr(p.folderUri ? "Nom du sous-dossier" : "Nom du dossier"), onChange: (e) => setName(e.target.value), onKeyDown: (e) => e.stopPropagation() }),
      h("span", { className: "acc-sub acc-refine-where" }, p.folderUri ? tr("dans {label} · {n} playlists", { label: p.label, n: kept.length }) : tr("{n} playlists aux mêmes artistes", { n: kept.length })),
      h("button", { className: "acc-chip is-small", disabled: busy || !name.trim() || kept.length < 2, onClick: create }, busy ? "…" : tr(p.folderUri ? "Créer le sous-dossier" : "Créer le dossier")),
      h("button", { className: "acc-sort", onClick: onIgnore }, tr("Ignorer"))),
    h("div", { className: "acc-refine-list", ref: list },
      (big && !all ? p.members.slice(0, 24) : p.members).map((m) => h("button", { key: m.uri, className: "acc-refine-pl" + (off.has(m.uri) ? " is-off" : ""), title: off.has(m.uri) ? tr("Remettre dans la proposition") : tr("Retirer de la proposition"), onClick: () => toggle(m.uri) },
        m.img ? h("img", { ...nibCover(m.img), alt: "" }) : h("span", { className: "acc-refine-noimg" }),
        h("span", null, m.name))),
      big && h("button", { className: "acc-link acc-refine-all", "aria-expanded": all, onClick: () => { setAll(!all); if (all) setTimeout(() => list.current?.parentElement.scrollIntoView({ block: "nearest" })); } }, all ? tr("Réduire") : tr("Tout afficher ({n})", { n: p.members.length }))));
}

// RootlistAPI.move ne lève rien en cas d'échec (il émet seulement un événement) et refuse plusieurs
// éléments à la fois (« Given row id does not exist ») : une playlist à la fois, puis vérification.
// À l'envers pour garder l'ordre (chaque déplacement place en tête du dossier). Renvoie les déplacées.
async function moveAll(uris, folderUri) {
  const R = Spicetify.Platform.RootlistAPI;
  for (const uri of [...uris].reverse()) await R.move([{ uri }], { after: { uri: folderUri } });
  const find = (items) => { for (const i of items || []) { if (i.uri === folderUri) return i; const f = find(i.items); if (f) return f; } };
  const inside = new Set();
  (function walk(items) { for (const i of items || []) { inside.add(i.uri); walk(i.items); } })(find((await R.getContents({})).items)?.items);
  return uris.filter((u) => inside.has(u));
}

async function moveToFolder(uri, folderUri) {
  if (!(await moveAll([uri], folderUri)).length) throw new Error(tr("Spotify a refusé le déplacement"));
}

async function archiveFolderUri() {
  const R = Spicetify.Platform.RootlistAPI;
  const find = async () => (await R.getContents({})).items.find((i) => i.type === "folder" && i.name === ARCHIVE_FOLDER)?.uri;
  return (await find()) || (await R.createFolder(ARCHIVE_FOLDER, { after: "end" })).uri || (await find());
}

function TidyPanel({ onClose }) {
  const [data, setData] = useState(() => {
    const c = lsGet(TIDY_KEY);
    return c?.v === TIDY_V && Date.now() - c.at < TIDY_TTL ? c.data : null;
  });
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [ignored, setIgnored] = useState(() => new Set(lsGet(TIDY_IGNORED) || []));
  const [done, setDone] = useState(() => new Set());
  const run = () => {
    setError(null);
    setProgress({ done: 0, total: 0 });
    analyzeLibrary(setProgress).then((d) => { lsSet(TIDY_KEY, { v: TIDY_V, at: Date.now(), data: d }); setData(d); setProgress(null); },
      (e) => { setError(errMsg(e)); setProgress(null); });
  };
  useEffect(() => { if (!data) run(); }, []);
  const ignore = (uri) => { const next = new Set(ignored).add(uri); setIgnored(next); lsSet(TIDY_IGNORED, [...next]); };
  // Ce qui est fait sort aussi de l'analyse gardée en cache, sinon ça reviendrait à la réouverture.
  const finish = (keys) => {
    setDone((d) => { const next = new Set(d); for (const k of keys) next.add(k); return next; });
    const c = lsGet(TIDY_KEY);
    if (!c?.data) return;
    const gone = new Set(keys);
    for (const k of ["misplaced", "toFile", "dormant", "joins"]) c.data[k] = (c.data[k] || []).filter((x) => !gone.has(x.uri));
    c.data.newSubs = (c.data.newSubs || []).filter((p) => !gone.has(p.id)).map((p) => ({ ...p, members: p.members.filter((m) => !gone.has(m.uri)) }));
    lsSet(TIDY_KEY, c);
  };
  // nibify: put back where they were, they're suggested again
  const undone = (keys) => setDone((d) => new Set([...d].filter((k) => !keys.includes(k))));
  const act = async (item, fn, msg) => {
    try { const said = await nibMoving([item.uri]); await fn(); finish([item.uri]); said(msg, () => undone([item.uri])); } catch (e) { notify(tr("Rangement impossible : ") + errMsg(e), true); }
  };
  const visible = (list) => (list || []).filter((x) => !ignored.has(x.uri) && !done.has(x.uri));
  const pct = (x) => `${Math.round(x.share * 100)} %`;

  const row = (x, reason, action) => h("div", { key: x.uri, className: "acc-tidy-row" },
    h("div", { className: "acc-tidy-img", onClick: () => openUri(x.uri) }, x.img && h("img", { ...nibCover(x.img), alt: "" })),
    h("div", { className: "acc-tidy-text" },
      h("a", { className: "acc-tidy-name", onClick: () => openUri(x.uri) }, x.name),
      h("div", { className: "acc-sub" }, reason)),
    action,
    h("button", { className: "acc-sort", onClick: () => ignore(x.uri) }, tr("Ignorer")));
  const move = (x, label) => x.toFolder && h("button", { className: "acc-chip is-small", onClick: () => act(x, async () => { await moveToFolder(x.uri, x.toFolder); restyle(x.uri, x.to || x.from, x.sub); }, tr("« {name} » rangée dans {label}", { name: x.name, label })) }, tr("Déplacer vers {label}", { label }));
  const group = (title, items, render) => items.length > 0 && h("div", { className: "acc-tidy-group" }, h("h3", null, `${title} · ${items.length}`), items.map(render));

  let body;
  if (error) body = h("div", { className: "acc-sub" }, tr("Analyse impossible : ") + error);
  else if (progress) body = h("div", { className: "acc-hint nib-tidying", role: "status" }, h("i", { style: { transform: `scaleX(${progress.total ? progress.done / progress.total : 0})` } }), tr("Analyse de ta bibliothèque… {done}/{total} playlists", { done: progress.done, total: progress.total || "…" }));
  else if (data) {
    const misplaced = visible(data.misplaced), toFile = visible(data.toFile), dormant = visible(data.dormant);
    const newSubs = (data.newSubs || []).filter((p) => !ignored.has(p.id) && !done.has(p.id));
    const joins = visible(data.joins);
    body = h(React.Fragment, null,
      !misplaced.length && !toFile.length && !dormant.length && !newSubs.length && !joins.length && h("div", { className: "acc-sub" }, tr("Rien à ranger : ta bibliothèque est en ordre.")),
      group(tr("Mal rangées"), misplaced, (x) => row(x, tr("Rangée dans {from}, mais {pct} de ses artistes ({known} reconnus sur {total}) relèvent de {to}", { from: x.from, pct: pct(x), known: x.known, total: x.total, to: x.to }), move(x, x.to))),
      group(tr("En vrac"), toFile, (x) => row(x, tr("À la racine ; {pct} de ses artistes ({known} reconnus sur {total}) relèvent de {to}", { pct: pct(x), known: x.known, total: x.total, to: x.to }), move(x, x.to))),
      [true, false].map((top) => group(tr(top ? "Dossiers à créer" : "Sous-dossiers à créer"), newSubs.filter((p) => !p.folderUri === top), (p) => h(RefineProposal, { key: p.id, p,
        onCreated: (moved) => finish([p.id, ...moved.map((m) => m.uri)]),
        onUndone: (moved) => undone([p.id, ...moved.map((m) => m.uri)]),
        onIgnore: () => ignore(p.id) }))),
      group(tr("À ranger dans un sous-dossier"), joins, (x) => row(x, x.near ? tr("En vrac ; partage des artistes avec le dossier {sub}", { sub: x.near }) : tr("À la racine de {from}, proche du sous-dossier {sub}", { from: x.from, sub: x.sub }), move(x, x.near || x.sub))),
      group(tr("Pas écoutées depuis plus d'un an"), dormant, (x) => row(x, tr("Dernière écoute : {date}", { date: new Date(x.last).toLocaleDateString(LOCALE, { month: "long", year: "numeric" }) }),
        h("button", { className: "acc-chip is-small", onClick: () => act(x, async () => { await moveToFolder(x.uri, await archiveFolderUri()); restyle(x.uri, null); }, tr("« {name} » archivée dans {folder}", { name: x.name, folder: ARCHIVE_FOLDER })) }, tr("Archiver")))),
      data.undated > 0 && h("div", { className: "acc-hint acc-tidy-note" }, tr(data.undated > 1 ? "Spotify ne garde pas de date d'écoute pour {n} playlists : celles qui dorment ne peuvent pas toutes être repérées." : "Spotify ne garde pas de date d'écoute pour {n} playlist : celles qui dorment ne peuvent pas toutes être repérées.", { n: data.undated })));
  }

  return h("div", { className: "acc-tidy" },
    h("div", { className: "acc-tidy-head" },
      h("h2", null, tr("Suggestions de rangement")),
      h("div", { className: "acc-sorts" },
        !progress && h("button", { className: "acc-sort", onClick: run }, tr("Actualiser")),
        h("button", { className: "acc-sort", onClick: onClose }, tr("Fermer")))),
    body);
}

function MyPlaylists() {
  const state = useAsync(fetchPlaylists, [], nibKeptLists.playlists);
  const [sort, setSort] = useNibSort("playlists", PLAYLIST_SORTS, "top");
  const [search, setSearch] = useNibSearch("playlists");
  const [style, setStyle] = useNibKept("style:playlists", "all", true);
  const [tidy, setTidy] = useState(false);
  const [settings] = useSettings();
  const columns = settings.splitPlaylists ? COLUMNS : [{ id: "all", label: tr("Toutes les playlists") }];
  const plays = usePlays();
  const [axis, setAxis] = useChipAxis(() => setStyle("all"));
  const folders = useNibFolders(state.data);
  const mood = useMoods(state.data, axis === "moods");
  const sorted = useMemo(() => {
    const list = withPlays(state.data || [], plays);
    if (sort === "az") return list.sort(byName);
    if (sort === "recent") return list.sort(byRecent);
    if (sort === "left") return nibLeft(list);
    if (sort === "half") return nibHalf(list);
    return list.sort((a, b) => b.n - a.n || byRecent(a, b));
  }, [state.data, sort, plays]);
  const looked = useNibLater(search);
  // (Left halfway is a short list of its own, wherever they lie)
  const byFolder = axis === "styles" && folders?.length > 0 && sort !== "half";
  const mine = useMemo(() => {
    if (!byFolder) return null;
    const at = new Map(sorted.map((c, i) => [c.uri, i]));
    const pick = (uris) => [...new Set(uris)].filter((u) => at.has(u)).map((u) => at.get(u)).sort((a, b) => a - b).map((i) => sorted[i]);
    const filed = new Set(folders.flatMap((f) => f.uris));
    return { pick, loose: sorted.filter((c) => !filed.has(c.uri)) };
  }, [byFolder, folders, sorted]);
  // (one opened that has folders in it: those are the pockets now, after its own, which leads back up; one that has none is
  // lit among the others beside it)
  const open = mine && nibFolderAt(folders, style);
  const into = open?.subs.length ? open : open?.up;
  const loose = mine && style === NIB_LOOSE;
  const groups = mine && (open ? nibGroupsIn(open, mine.pick) : loose ? [{ id: NIB_LOOSE + ":open", label: tr("Hors dossier"), items: mine.loose }]
    : [...folders.map((f) => ({ id: f.uri, label: f.name, folder: f.folder, items: mine.pick(f.uris), inside: f.subs.length > 0 && { n: f.subs.length, open: () => setStyle(f.uri) } })), { id: NIB_LOOSE, label: tr("Hors dossier"), items: mine.loose }])
    .map((g) => ({ ...g, items: g.items.filter(bySearch(looked)) })).filter((g) => g.items.length);
  const pocket = (f, back) => h(Pocket, { key: f.uri, label: f.name, title: f.name, what: "playlist", items: mine.pick(f.uris), on: open === f, sign: back ? nibGlyph("M15 5l-7 7 7 7") : h(FolderSign), inside: f.subs.length, back,
    pin: f.uri, take: (uri) => nibFile(uri, f), onPick: () => setStyle(open === f ? f.up?.uri ?? "all" : f.uri), onPlay: () => playFolder(f.folder) });
  const pockets = mine && (into ? [
    ...nibAbove(into).map((f) => h("button", { type: "button", key: "up:" + f.uri, className: "nib-crumb", onClick: () => setStyle(f.uri), title: tr("Retour à {name}", { name: f.name }) }, h("b", null, f.name), h(ChevronIcon))),
    pocket(into, tr("Retour à {name}", { name: into.up?.name ?? tr("Dossiers") })), ...into.subs.map((f) => pocket(f))]
    : [...folders.map((f) => pocket(f)), mine.loose.length > 0 && h(Pocket, { key: NIB_LOOSE, label: tr("Hors dossier"), title: tr("Dans aucun dossier"), what: "playlist", items: mine.loose, on: loose, sign: nibGlyph("M5 7h14M5 12h14M5 17h9"), onPick: () => setStyle(loose ? "all" : NIB_LOOSE) })].filter(Boolean));
  const shown = groups ? groups.flatMap((g) => g.items) : sorted.filter(axis === "moods" ? byMood(style, mood.moods) : () => true).filter(bySearch(looked));
  const tidyUp = h("button", { className: "acc-col-action" + (tidy ? " is-on" : ""), title: tr("Playlists mal rangées, en vrac ou en sommeil, sous-dossiers à créer"), onClick: () => setTidy(!tidy) }, h(WandIcon), tr("Ranger"));
  const since = plays._since ? new Date(plays._since).toLocaleDateString(LOCALE) : null;
  const sorts = PLAYLIST_SORTS.map((o) => (o.id === "top" ? { ...o, title: since ? tr("Écoutes comptées depuis le {since}, tous appareils (une écoute = un lancement), puis par écoute récente", { since }) : tr("Par écoute récente, en attendant le nombre d'écoutes") } : o));

  return h(Status, { state, wait: "tiles" }, () =>
    h("section", { className: "acc-section" },
      h(Toolbar, null,
        h(AxisSwitch, { axis, onChange: setAxis }),
        h(SearchAndSort, { search, setSearch, options: sorts, sort, setSort, onPick: shown.length > 1 && (() => { const one = nibPick(shown); if (one) nibPull(one.uri); }) })),
      axis === "moods" && h(MoodShelf, { items: sorted, what: "playlist", ...mood, value: style, onChange: setStyle }),
      mine && h(Shelf, { key: into?.uri ?? "all", label: into ? into.name : tr("Dossiers") }, pockets),
      axis === "styles" && folders && !folders.length && h("div", { className: "acc-hint nib-shelf-hint" }, tr("Astuce : range tes playlists dans des dossiers (Électro, Rap, Jazz…) pour filtrer et lancer par style.")),
      tidy && h(TidyPanel, { onClose: () => setTidy(false) }),
      sort === "half" && !sorted.length ? nibNoHalf()
        : looked.trim() && !shown.length ? h("div", { className: "acc-empty" }, tr("Rien ne correspond à « {q} ».", { q: looked.trim() })) :
      groups ? h("div", { className: "nib-groups", key: sort + style }, h(Groups, { groups, action: tidyUp }, (g) => h(Tiles, { items: g.items, all: true }))) :
      h("div", { className: "acc-cols" },
        columns.map((c) => h(Column, { key: c.id + sort + style, id: c.id, label: c.id === "all" && sort === "half" ? NIB_HALF.label : c.id === "all" && axis === "moods" && style !== "all" ? tr(style) : c.label, items: c.id === "all" ? shown : shown.filter((p) => p.group === c.id),
          action: (c.id === "self" || c.id === "all") && tidyUp })))));
}

const ALBUM_SORTS = [
  { id: "top", label: tr("Plus écoutés") },
  { id: "recent", label: tr("Récents") },
  NIB_LEFT,
  NIB_HALF,
  { id: "added", label: tr("Ajoutés") },
  { id: "az", label: "A → Z" },
  { id: "artist", label: tr("Artiste") },
  { id: "release", label: tr("Sortie ↓"), title: tr("Date de sortie, les plus récents d'abord") },
  { id: "release-asc", label: tr("Sortie ↑"), title: tr("Date de sortie, les plus anciens d'abord") },
];

function MyAlbums() {
  const state = useAsync(fetchAlbums, [], nibKeptLists.albums);
  const [sort, setSort] = useNibSort("albums", ALBUM_SORTS, "recent");
  const [search, setSearch] = useNibSearch("albums");
  const [style, setStyle] = useNibKept("style:albums", "all", true);
  const [pull, setPull] = useState(null); // nibify: the one pulled at random
  const plays = usePlays();
  const [axis, setAxis] = useChipAxis(() => setStyle("all"));
  const { styles, progress, names } = useStyles(axis === "styles" ? state.data : null);
  const mood = useMoods(state.data, axis === "moods");
  const byRelease = sort.startsWith("release");
  const datesProgress = useAlbumDates(state.data, byRelease);
  const sorted = useMemo(() => {
    let list = withPlays(state.data || [], plays);
    if (byRelease) {
      list = list.map((a) => ({ ...a, date: albumDates[a.uri] || "", sub: (albumDates[a.uri] ? albumDates[a.uri].slice(0, 4) + " · " : "") + a.sub }));
      const dir = sort === "release" ? -1 : 1;
      return list.sort((a, b) => (!a.date) - (!b.date) || dir * a.date.localeCompare(b.date) || byName(a, b));
    }
    if (sort === "top") return list.sort((a, b) => b.n - a.n || byRecent(a, b));
    if (sort === "added") return list.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    if (sort === "half") return nibHalf(list);
    if (sort === "left") return nibLeft(list).map((a) => (a.when ? { ...a, sub: a.when + " · " + a.sub } : a));
    if (sort === "az") return list.sort(byName);
    if (sort === "artist") return list.sort((a, b) => a.artist.localeCompare(b.artist, "fr", { sensitivity: "base" }) || byName(a, b));
    return list.sort(byRecent);
  }, [state.data, sort, plays, datesProgress]);
  const looked = useNibLater(search);
  const folderOf = (c) => styles[c.uri] ?? MIXED;
  const byFolder = axis === "styles" && names.length > 0 && !progress && sort !== "half";
  const groups = byFolder && [...names, MIXED].filter((st) => ![...names, MIXED].includes(style) || st === style)
    .map((st) => ({ id: "albums:" + st, label: nibPlainName(tr(st)), items: sorted.filter((c) => folderOf(c) === st).filter(bySearch(looked)) })).filter((g) => g.items.length);
  const shown = groups ? groups.flatMap((g) => g.items) : sorted.filter(axis === "moods" ? byMood(style, mood.moods) : () => true).filter(bySearch(looked));
  return h(Status, { state }, () =>
    h("section", { className: "acc-section" },
      h(Toolbar, null,
        h(AxisSwitch, { axis, onChange: setAxis }),
        h(SearchAndSort, { search, setSearch, options: ALBUM_SORTS, sort, setSort, onPick: shown.length > 1 && (() => setPull(nibPick(shown))) })),
      axis === "moods" ? h(MoodShelf, { items: sorted, what: "album", ...mood, value: style, onChange: setStyle })
        : axis === "styles" && sorted.length > 0 && sort !== "half" && h(StyleShelf, { items: sorted, what: "album", styles, names, progress, value: style, onChange: setStyle }),
      datesProgress && h("div", { className: "acc-hint acc-note" }, tr("Lecture des dates de sortie… {done}/{total} (une seule fois)", datesProgress)),
      sort === "half" && !sorted.length ? nibNoHalf()
        : looked.trim() && !shown.length ? h("div", { className: "acc-empty" }, tr("Rien ne correspond à « {q} ».", { q: looked.trim() }))
        // nibify: said, not left blank
        : !shown.length ? h("div", { className: "acc-empty" }, tr(!sorted.length ? "Aucun album enregistré. Aime un album pour le retrouver ici." : axis === "moods" ? "Rien dans cette ambiance ici." : "Rien dans ce style ici."))
        : groups ? h("div", { className: "nib-groups", key: sort + style }, h(Groups, { groups }, (g) => h(SectionlessGrid, { items: g.items, pull })))
        : h(SectionlessGrid, { key: sort + style, items: shown, list: "albums", pull })));
}

// nibify: a tab picked anew starts at the top, so with its first covers only (hundreds were drawn again at once)
const nibShort = (list) => { try { sessionStorage.removeItem("nibify:accueil-more:" + list); } catch {} };

function SectionlessGrid({ items, list, pull }) {
  // nibify: how many are shown ("Show more" pressed), kept while Spotify runs, so the cover you opened is there again
  // on the way back and the view can scroll back to it
  const [kept, setKept] = useNibKept("more:" + (list || "other"), "48");
  const [n, setLocal] = useState(() => (list ? Math.max(48, Number(kept) || 48) : 48));
  const setN = (v) => { setLocal(v); if (list) setKept(String(v)); };
  // nibify: one pulled at random, perhaps further down than is shown: shown as far as that, then opened
  const pulled = useRef(null);
  useEffect(() => {
    if (!pull || pulled.current === pull) return;
    const at = items.findIndex((c) => c.uri === pull.uri);
    if (at >= n) return setN(Math.ceil((at + 1 - 48) / 96) * 96 + 48);
    pulled.current = pull;
    if (at >= 0) nibPull(pull.uri);
  }, [pull, n]);
  // nibify: more of them are loaded than you've seen (nibify's twod/more.ts loads ahead), and on the way back all were
  // drawn at once: left, only as many are kept as reach down to where you were, and the rest load again after
  const box = useRef(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!list || !el) return;
    return () => {
      const cards = el.querySelectorAll(":scope > .acc-card");
      if (cards.length <= 48 || !el.offsetParent || el.querySelector(":scope > .nib-drop")) return;
      const down = window.innerHeight + 400;
      let a = 0, b = cards.length; // (the first one below that)
      while (a < b) { const m = (a + b) >> 1; if (cards[m].getBoundingClientRect().top < down) a = m + 1; else b = m; }
      try { sessionStorage.setItem("nibify:accueil-more:" + list, String(Math.max(48, Math.ceil(a / 48) * 48))); } catch {}
    };
  }, []);
  return h(React.Fragment, null,
    h(Grid, { items: items.slice(0, n), box }),
    items.length > n && h("div", { className: "acc-more" }, h("button", { className: "acc-chip", onClick: () => setN(n + 96) }, tr("Afficher plus ({n} restants)", { n: items.length - n }))));
}

function HomeSections({ facet, tab, tabs }) {
  const state = useAsync(() => fetchHome(facet), [facet]);
  const sections = useMemo(() => (state.data ? sectionsFor(tab, tabs, state.data) : []), [state.data]);
  return h(Status, { state }, () =>
    !sections.length
      ? h("div", { className: "acc-empty" }, tr("Rien à afficher ici pour le moment."))
      : facet === "music-chip"
        ? h(StyledSections, { sections, limit: tab.merge ? 24 : 12, list: tab.id })
        : h(React.Fragment, null, sections.map((s) => h(Section, { key: s.title, title: s.title, items: s.items, limit: tab.merge ? 24 : 12 }))));
}

function StyledSections({ sections, limit, list }) {
  const all = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const { styles, progress, names } = useStyles(all);
  const [style, setStyle] = useNibKept("style:" + list, "all", true);
  const [axis, setAxis] = useChipAxis(() => setStyle("all"));
  const mood = useMoods(all, axis === "moods");
  const keep = axis === "moods" ? byMood(style, mood.moods) : (c) => axis === "flat" || ![...names, MIXED].includes(style) || (styles[c.uri] ?? MIXED) === style;
  const filtered = sections.map((s) => ({ ...s, items: s.items.filter(keep) })).filter((s) => s.items.length);
  return h(React.Fragment, null,
    h(Toolbar, null, h(AxisSwitch, { axis, onChange: setAxis })),
    axis === "moods" ? h(MoodShelf, { items: all, ...mood, value: style, onChange: setStyle }) : axis === "styles" && h(StyleShelf, { items: all, styles, names, progress, value: style, onChange: setStyle }),
    filtered.length ? filtered.map((s) => h(Section, { key: s.title + axis + style, title: s.title, items: s.items, limit }))
      : h("div", { className: "acc-empty" }, tr(axis === "moods" ? "Rien dans cette ambiance ici." : "Rien dans ce style ici.")));
}

function LikedHero({ reorder, drag }) {
  const [over, drop] = useDrop(likeTracks);
  const { handlers, cls } = pinDrag(LIKED_PIN, reorder, drag, drop);
  return h("div", { className: "acc-liked" + (over ? " is-drop" : "") + cls, onClick: () => Spicetify.Platform.History.push("/collection/tracks"), title: tr("Titres likés — glisser pour réorganiser"), ...handlers },
    h("div", { className: "acc-liked-art" }, h("svg", { viewBox: "0 0 24 24", width: 28, height: 28, fill: "#fff" }, h("path", { d: "M12 21s-7.5-4.6-9.6-9.2C.8 8.3 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.5.8-1.3 2.3-2.5 4.4-2.5 3.6 0 5.8 3.8 4.2 7.3C19.5 16.4 12 21 12 21z" }))),
    h("div", { className: "acc-liked-text" },
      h("div", { className: "acc-liked-title" }, tr("Titres likés")),
      h("div", { className: "acc-sub" }, over ? tr("Lâcher pour liker") : tr("Lecture ou aléatoire"))),
    h("button", { className: "acc-round is-ghost", title: tr("Lecture aléatoire"), onClick: (e) => { e.stopPropagation(); play(likedUri(), true); } }, h(ShuffleIcon)),
    h("button", { className: "acc-round", title: tr("Lire"), onClick: (e) => { e.stopPropagation(); play(likedUri(), false); } }, h(PlayIcon)));
}

// Lance tout un dossier de style en aléatoire. Le lecteur ne sait pas lire un dossier par son
// URI seule : on lui fournit la liste des titres, avec le dossier comme contexte.
async function playFolder(folder) {
  const P = Spicetify.Platform;
  const lists = [];
  (function walk(items) {
    for (const i of items) {
      if (i.type === "playlist") lists.push(i.uri);
      if (i.items) walk(i.items);
    }
  })(folder.items || []);
  const uris = new Set();
  await pool(lists, 6, async (uri) => {
    const r = await P.PlaylistAPI.getContents(uri, { limit: 300 });
    for (const t of r.items || []) if (t.uri?.startsWith("spotify:track:")) uris.add(t.uri);
  });
  await playShuffled(folder.uri, [...uris], "dossier vide");
}

// Lit une liste de titres mélangée, avec contextUri comme contexte de lecture (1000 titres au plus).
async function playShuffled(contextUri, uris, emptyMsg) {
  const list = [...uris];
  if (!list.length) throw new Error(emptyMsg);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  // nibify: with Spotify's own shuffle on, as the button says, and looked at after: did it take the list?
  await nibShuffle(true).catch((e) => warn("aléatoire", e));
  const songs = list.slice(0, 1000);
  await Spicetify.Platform.PlayerAPI.play({ uri: contextUri, pages: [{ items: songs.map((uri) => ({ uri, type: "track" })) }] }, { featureIdentifier: "accueil" }, {});
  const ours = new Set(songs);
  const now = () => { const d = Spicetify.Player.data || {}; return { from: d.context?.uri ?? d.context_uri, song: (d.item || d.track)?.uri }; };
  const took = () => { const n = now(); return n.from === contextUri || ours.has(n.song); };
  for (let i = 0; i < 30 && !took(); i++) await nibWait(100);
  const ok = took();
  window.nibLastMix = { asked: contextUri, songs: songs.length, got: now(), ok, shuffle: Spicetify.Player.getShuffle?.() };
  if (ok) return;
  // (it didn't: the first one, and as many as a queue holds well after it; nothing in the queue if that doesn't play
  // either: a lock of nibify's holds the music)
  const before = now().song;
  await Spicetify.Player.playUri(songs[0]);
  for (let i = 0; i < 20 && now().song === before; i++) await nibWait(100);
  if (now().song !== before) await Spicetify.Platform.PlayerAPI.addToQueue(songs.slice(1, 80).map((uri) => ({ uri })));
}

// nibify: a mood's ▶ shuffles the songs of every album and playlist in it (it played only the songs that had the mood
// themselves, from 40 of them at most), each getting its share: a playlist of 500 doesn't drown an album of 10.
const MOST_SONGS = 1000;
function nibFairly(lists) {
  const mixed = lists.map((l) => nibShuffled(l));
  const picked = new Set();
  for (let i = 0; picked.size < MOST_SONGS && mixed.some((l) => i < l.length); i++)
    for (const l of mixed) if (i < l.length && picked.size < MOST_SONGS) picked.add(l[i]);
  return [...picked];
}
function nibShuffled(items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
// nibify: what the mix plays from. It was the address of the first playlist in it, and Spotify, which knows that one,
// played it and not the songs given. A folder's address, as a style's ▶ has, but of a folder that isn't there: Spotify has
// nothing of its own to play for it, so it takes the songs. (The same for a mood each time, 16 hexadecimal digits.)
function nibMixUri(mood) {
  let a = 2166136261, b = 5381;
  for (const c of mood) { a = Math.imul(a ^ c.codePointAt(0), 16777619); b = (Math.imul(b, 33) + c.codePointAt(0)) | 0; }
  const hex = (n) => (n >>> 0).toString(16).padStart(8, "0");
  return `spotify:user:${encodeURIComponent(Spicetify.Platform.username || "nibify")}:folder:${hex(a)}${hex(b)}`;
}
async function playMood(mood, cards) {
  const sources = cards.filter((c) => /^spotify:(playlist|album|artist):/.test(c.uri));
  const lists = [];
  await pool(sources, 8, async (c) => { lists.push(await moodTracks(c.uri, true)); });
  await playShuffled(nibMixUri(mood), nibFairly(lists), tr("aucun titre dans cette ambiance"));
}

// ---------- plus tard ----------
// Liste tenue par l'extension accueil-core.js (menu clic droit « Écouter plus tard »).
const LATER_KINDS = [
  { id: "all", label: tr("Tout") },
  { id: "track", label: tr("Titres") },
  { id: "album", label: tr("Albums") },
  { id: "playlist", label: "Playlists" },
  { id: "artist", label: tr("Artistes") },
];

function useLater() {
  const read = () => window.AccueilCore?.readLater?.() || lsGet("accueil:later") || [];
  const [list, setList] = useState(read);
  useEffect(() => {
    const refresh = () => setList(read());
    window.addEventListener("accueil:later", refresh);
    return () => window.removeEventListener("accueil:later", refresh);
  }, []);
  return list;
}

async function playTracks(uris) {
  if (!uris.length) return;
  try {
    await Spicetify.Player.playUri(uris[0]);
    if (uris.length > 1) await Spicetify.Platform.PlayerAPI.addToQueue(uris.slice(1).map((uri) => ({ uri })));
  } catch (e) { notify(tr("Lecture impossible : ") + errMsg(e), true); }
}

function LaterCard({ item }) {
  const remove = (e) => { e.stopPropagation(); window.AccueilCore?.removeLater?.([item.uri]); };
  return withMenu(item.uri, h("div", { className: "acc-card" + (item.played ? " is-played" : ""), onClick: () => openUri(item.uri), title: item.name },
    h("div", { className: "acc-cover" + (item.round ? " is-round" : "") },
      item.img ? h("img", { ...nibCover(item.img), alt: "", draggable: false }) : h("div", { className: "acc-ph" }),
      item.played && h("span", { className: "acc-badge" }, tr("Écouté")),
      h("button", { className: "acc-remove", title: tr("Retirer de « Plus tard »"), onClick: remove }, "×"),
      h("button", { className: "acc-play", "aria-label": tr("Lire ") + item.name, onClick: (e) => { e.stopPropagation(); play(item.uri); } }, h(PlayIcon))),
    h("div", { className: "acc-name" }, item.name),
    h("div", { className: "acc-sub" }, [LATER_KINDS.find((k) => k.id === item.kind)?.label.replace(/s$/, ""), item.sub].filter(Boolean).join(" · "))));
}

function Later() {
  const list = useLater();
  const [kind, setKind] = useState("all");
  const shown = list.filter((i) => kind === "all" || i.kind === kind);
  const tracks = shown.filter((i) => i.kind === "track" && !i.played).map((i) => i.uri);
  const played = list.filter((i) => i.played).map((i) => i.uri);
  if (!list.length) return h("div", { className: "acc-empty" }, tr("Rien pour l'instant. Clic droit sur un titre, un album, une playlist ou un artiste → « Écouter plus tard »."));
  return h("section", { className: "acc-section" },
    h(Toolbar, null,
      h("div", { className: "acc-styles" },
        LATER_KINDS.map((k) => {
          const n = k.id === "all" ? list.length : list.filter((i) => i.kind === k.id).length;
          return n > 0 && h("button", { key: k.id, className: "acc-schip" + (kind === k.id ? " is-on" : ""), onClick: () => setKind(k.id) }, k.label, h("span", { className: "acc-chip-n" }, n));
        })),
      h("div", { className: "acc-sorts" },
        tracks.length > 0 && h("button", { className: "acc-sort", onClick: () => playTracks(tracks) }, tr("▶ Lire les titres ({n})", { n: tracks.length })),
        played.length > 0 && h("button", { className: "acc-sort", onClick: () => window.AccueilCore?.removeLater?.(played) }, tr("Retirer les écoutés ({n})", { n: played.length })))),
    h("div", { className: "acc-grid" }, shown.map((i) => h(LaterCard, { key: i.uri, item: i }))));
}

// ---------- discographie ----------
// Page /accueil/discographie/<id>, ouverte depuis le menu clic droit « Discographie complète ».
const RELEASE_TYPES = { ALBUM: tr("Albums"), EP: LANG === "fr" ? "EP" : "EPs", SINGLE: tr("Singles"), COMPILATION: tr("Compilations") };
const RELEASE_ONE = { ALBUM: "Album", EP: "EP", SINGLE: "Single", COMPILATION: tr("Compilation") };

// Définition GraphQL chargée par Spotify seulement après sa propre page discographie : on garde
// son identifiant pour s'en passer (comme TOP_QUERY).
const DISCO_QUERY = { name: "queryArtistDiscographyAll", operation: "query", sha256Hash: "5e07d323febb57b4a56a42abbf781490e58764aa45feb6e3dc0591564fc56599", value: null };
// nibify: read all at once rather than one after the other (the pages after the first, the artist, what's in your
// library), and kept ten minutes.
const nibDiscos = new Map();
function nibDisco(id) {
  const known = nibDiscos.get(id);
  if (known && Date.now() - known.at < 600000) return known.data;
  const data = readDiscography(id);
  nibDiscos.delete(id);
  nibDiscos.set(id, { at: Date.now(), data });
  if (nibDiscos.size > 12) nibDiscos.delete(nibDiscos.keys().next().value);
  data.catch(() => { if (nibDiscos.get(id)?.data === data) nibDiscos.delete(id); });
  return data;
}
async function readDiscography(id) {
  const G = Spicetify.GraphQL;
  const uri = `spotify:artist:${id}`;
  const page = async (offset) => {
    const r = await G.Request(G.Definitions.queryArtistDiscographyAll || DISCO_QUERY, { uri, offset, limit: 50, order: "DATE_DESC" });
    const all = r?.data?.artistUnion?.discography?.all;
    if (!all) throw new Error(tr("discographie introuvable"));
    return all;
  };
  const profile = (async () => G.Request(G.Definitions.queryArtistOverview, { uri, locale: "", includePrerelease: false }))().then(
    (o) => ({ name: o?.data?.artistUnion?.profile?.name || "", avatar: pickImage(o?.data?.artistUnion?.visuals?.avatarImage?.sources) }),
  ).catch((e) => { warn("discographie : profil", e); return { name: "", avatar: null }; });
  const first = await page(0);
  const rest = [];
  for (let offset = 50; offset < (first.totalCount || 0); offset += 50) rest.push(page(offset));
  const releases = [];
  for (const all of [first, ...(await Promise.all(rest))]) {
    for (const it of all.items || []) {
      const rel = it.releases?.items?.[0];
      if (!rel) continue;
      releases.push({
        uri: `spotify:album:${rel.id}`,
        name: rel.name,
        img: pickImage(rel.coverArt?.sources),
        type: rel.type,
        date: rel.date?.isoString?.slice(0, 10) || String(rel.date?.year || ""),
        tracks: rel.tracks?.totalCount || 0,
      });
    }
  }
  return { uri, ...(await profile), releases };
}
async function fetchDiscography(id) {
  const d = await nibDisco(id);
  // (what's in your library is asked each time: it may have changed since)
  let saved = [];
  try { saved = await Spicetify.Platform.LibraryAPI.contains(...d.releases.map((r) => r.uri)); } catch (e) { warn("discographie : bibliothèque", e); }
  return { ...d, releases: d.releases.map((r, i) => ({ ...r, saved: !!saved[i] })) };
}

const DISCO_SORTS = [
  { id: "new", label: tr("Récentes") },
  { id: "old", label: tr("Anciennes") },
  { id: "az", label: "A → Z" },
];

// nibify: the top of the page is nibify's own, as its drop-down's and sleeve's (src/twod/artistTop.ts): the banner, the
// popular songs, the top albums. Put in a place React leaves empty; nobody answering, the page's own heading shows.
function useNibArtistTop(uri) {
  const host = useRef(null);
  const [theirs, setTheirs] = useState(true);
  useLayoutEffect(() => {
    const detail = { host: host.current, uri };
    const taken = !window.dispatchEvent(new CustomEvent("nibify:artist-top", { cancelable: true, detail }));
    setTheirs(taken);
    return () => detail.stop?.();
  }, [uri]);
  return [h("div", { ref: host, key: "nib-top", className: "nib-artist-top" }), theirs];
}

function Discography({ id }) {
  const [nibTop, nibTheirs] = useNibArtistTop(`spotify:artist:${id}`);
  const state = useAsync(() => fetchDiscography(id), [id]);
  const [type, setType] = useState("all");
  const [sort, setSort] = useState("new");
  const [search, setSearch] = useState(""); // nibify: a search, as My albums has, once there's something to look through
  return h("section", { className: "acc-section" }, nibTop, h(Status, { state, wait: nibTheirs ? "cards" : "artist" }, () => {
    const d = state.data;
    const count = (t) => d.releases.filter((r) => (t === "saved" ? r.saved : r.type === t)).length;
    const keep = (r) => type === "all" || (type === "saved" ? r.saved : r.type === type);
    const found = nibFold(search).split(/\s+/).filter(Boolean);
    const says = (r) => { const hay = nibFold(r.name + " " + r.date.slice(0, 4)); return found.every((w) => hay.includes(w)); };
    const list = d.releases.filter((r) => keep(r) && says(r)).sort((a, b) =>
      sort === "az" ? byName(a, b) : (sort === "old" ? 1 : -1) * a.date.localeCompare(b.date));
    // (nibify: each card made once, so picking a kind or typing draws only what's new)
    const cards = list.map((r) => (r.card ||= { ...r, sub: [r.date.slice(0, 4), RELEASE_ONE[r.type] || "", r.tracks ? tr(r.tracks > 1 ? "{n} titres" : "{n} titre", { n: r.tracks }) : "", r.saved ? tr("✓ dans ta bibliothèque") : ""].filter(Boolean).join(" · ") }));
    const chip = (t, label, n) => n > 0 && h("button", { key: t, className: "acc-schip" + (type === t ? " is-on" : ""), onClick: () => setType(t) }, label, h("span", { className: "acc-chip-n" }, n));
    return h(React.Fragment, null,
      nibTheirs ? h("div", { className: "acc-disco-head is-empty" }) : h("div", { className: "acc-disco-head" },
        d.avatar && h("img", { ...nibCover(d.avatar), className: "acc-disco-avatar", alt: "" }),
        h("div", null,
          h("div", { className: "acc-disco-kicker" }, tr("Discographie complète")),
          h("h1", { className: "acc-disco-name" }, d.name || tr("Artiste")),
          h("div", { className: "acc-sub" }, tr("{n} sorties · ", { n: d.releases.length }), h("a", { className: "acc-link", onClick: () => openUri(d.uri) }, tr("page de l'artiste"))))),
      h(Toolbar, null,
        h("div", { className: "acc-styles" },
          chip("all", tr("Tout"), d.releases.length),
          Object.entries(RELEASE_TYPES).map(([t, label]) => chip(t, label, count(t))),
          chip("saved", tr("Dans ta bibliothèque"), count("saved"))),
        d.releases.length > 12 ? h(SearchAndSort, { search, setSearch, options: DISCO_SORTS, sort, setSort }) : h(SortMenu, { options: DISCO_SORTS, value: sort, onChange: setSort })),
      cards.length || !found.length ? h(Grid, { items: cards }) : h("div", { className: "acc-empty" }, tr("Rien ne correspond à « {q} ».", { q: search.trim() })));
  }));
}

function usePath() {
  const H = Spicetify.Platform.History;
  const [path, setPath] = useState(H.location.pathname);
  useEffect(() => H.listen((arg) => setPath((arg?.location ?? arg).pathname)), []);
  return path;
}


// ---------- épinglés ----------
// Le haut de l'accueil affiche les éléments épinglés au clic droit (« Épingler sur l'accueil »),
// dans l'ordre d'épinglage : rien de propre à une bibliothèque dans le code, chacun a les siens.
// Liste tenue par l'extension accueil-core.js (au premier lancement : épingles de la bibliothèque).
// Onglet Musique : playlists, albums, dossiers, artistes ; onglet Podcasts : épisodes, émissions.
const PIN_GROUPS = { "your-episodes": "podcasts", show: "podcasts", episode: "podcasts", audiobook: "podcasts" };
const pinGroup = (item) => PIN_GROUPS[item.type] || "music"; // Titres likés (type "liked") : musique
const TOP_RE = /all[- ]time top songs|de tous les temps/i;

function usePins() {
  const read = () => window.AccueilCore?.readPins?.() ?? lsGet("accueil:pins") ?? [];
  const [uris, setUris] = useState(read);
  const [meta, setMeta] = useState(null);
  useEffect(() => {
    const refresh = () => setUris(read());
    window.addEventListener("accueil:pins", refresh);
    return () => window.removeEventListener("accueil:pins", refresh);
  }, []);
  // Nom, image, type : depuis la bibliothèque, sinon via les métadonnées (élément non sauvegardé).
  useEffect(() => {
    let alive = true;
    (async () => {
      const r = await Spicetify.Platform.LibraryAPI.getContents({ flattenTree: true, limit: 1000 }).catch(() => ({ items: [] }));
      const byUri = new Map((r.items || []).map((i) => [i.uri, i]));
      const out = {};
      for (const uri of uris) {
        if (uri === LIKED_PIN) continue;
        if (moodOfPin(uri)) { out[uri] = { uri, name: tr(moodOfPin(uri)), type: "mood" }; continue; }
        let it = byUri.get(uri);
        if (!it) {
          try {
            const d = await window.AccueilCore.describe(uri);
            it = { uri, name: d.name, images: d.img ? [{ url: d.img }] : [], type: d.kind, owner: { name: d.sub }, artists: d.kind === "album" ? [{ name: d.sub }] : undefined };
          } catch (e) { warn("épingle", e); continue; }
        }
        out[uri] = it;
      }
      if (alive) setMeta(out);
    })();
    return () => { alive = false; };
  }, [uris.join("|")]);
  const order = uris.includes(LIKED_PIN) ? uris : [...uris, LIKED_PIN];
  return meta && order.map((u) => (u === LIKED_PIN ? { uri: LIKED_PIN, type: "liked" } : meta[u])).filter(Boolean);
}

function pinLabel(item) {
  const core = window.AccueilCore;
  if (TOP_RE.test(item.name || "")) return ["All-Time Top", tr("Tes titres de toujours")];
  if (core && core.normName(item.name || "") === core.normName(core.currentSeason())) return [item.name, tr("Saison en cours")];
  switch (item.type) {
    case "your-episodes": return [tr("Tes épisodes"), tr("Épisodes enregistrés")];
    case "folder": return [nibPlainName(item.name), tr("Dossier")];
    case "mood": return [item.name, tr("Ambiance · aléatoire")];
    case "album": return [item.name, (item.artists || []).map((a) => a.name).join(", ") || "Album"];
    case "artist": return [item.name, tr("Artiste")];
    case "show": return [item.name, tr("Émission")];
    default: return [item.name, item.isOwnedBySelf ? tr("Ta playlist") : item.owner?.name || "Playlist"];
  }
}

// nibify: a mood kept at the top: all that has it now, of your playlists and albums, shuffled
async function nibPlayMood(mood) {
  const idx = await getMoodIndex();
  const [lists, albums] = await Promise.all([nibKeptLists.playlists.data ?? fetchPlaylists(), nibKeptLists.albums.data ?? fetchAlbums()]);
  const cards = [...lists, ...albums], moods = {};
  const all = pool(cards, 6, async (c) => { moods[c.uri] = await moodOf(c, idx); });
  // (new ones are still being listened to: with something to play it doesn't wait for the last of them)
  await Promise.race([all, new Promise((done) => setTimeout(done, 1500))]);
  if (!cards.some(byMood(mood, moods))) await all;
  await playMood(mood, cards.filter(byMood(mood, moods)));
}

async function playPinned(item) {
  if (item.type !== "folder") return play(item.uri);
  try {
    const find = (items) => { for (const i of items) { if (i.uri === item.uri) return i; const f = i.items && find(i.items); if (f) return f; } return null; };
    const folder = find((await Spicetify.Platform.RootlistAPI.getContents({})).items);
    if (folder) await playFolder(folder);
  } catch (e) { notify(tr("Lecture impossible : ") + errMsg(e), true); }
}

// Réorganisation des épingles par glisser-déposer, avec un type de glisser propre (distinct des
// titres Spotify qu'on dépose sur une carte pour les ajouter à la playlist).
const PIN_DRAG = "application/x-accueil-pin";
const isPinDrag = (e) => e.dataTransfer.types.includes(PIN_DRAG);

// Titres likés : pseudo-épingle, rangée avec les autres (à la fin tant qu'on ne l'a pas déplacée).
const LIKED_PIN = "accueil:liked";

// Props de glisser-déposer d'une carte épinglée : réorganisation (type PIN_DRAG) et, si `drop` est
// fourni, dépôt de titres Spotify sur la carte.
function pinDrag(uri, reorder, drag, drop) {
  const handlers = {
    draggable: true,
    onDragStart: (e) => { e.dataTransfer.setData(PIN_DRAG, uri); e.dataTransfer.effectAllowed = "move"; reorder.start(uri); },
    onDragEnd: () => reorder.end(),
    onDragOver: (e) => {
      if (isPinDrag(e)) {
        e.preventDefault();
        const r = e.currentTarget.getBoundingClientRect();
        reorder.over(uri, e.clientX < r.left + r.width / 2 ? "before" : "after");
      } else drop?.onDragOver(e);
    },
    onDragLeave: (e) => drop?.onDragLeave(e),
    onDrop: (e) => { if (isPinDrag(e)) { e.preventDefault(); reorder.drop(); } else drop?.onDrop(e); },
  };
  const cls = (drag?.uri === uri ? " is-dragging" : "") + (drag?.target === uri && drag.uri !== uri ? ` is-drop-${drag.side}` : "");
  return { handlers, cls };
}

// nibify: a cover dropped among the pins is pinned there, as its right-click does. With both places taken, dropped on
// one, or nearest it, it takes that one's place (said beforehand, on it). A saved pin that can't be found any more
// (deleted, or no longer shared) shows nowhere, so it holds no place either.
function nibPin(uri, target, found) {
  const core = window.AccueilCore;
  const pins = core?.readPins?.() || [];
  if (!core || pins.includes(uri)) return core && notify(tr("Déjà épinglé"));
  if (!target) {
    const music = pins.filter((u) => u !== LIKED_PIN && !/^spotify:(show|episode):/.test(u) && !found.some((i) => i.uri === u && pinGroup(i) !== "music"));
    const gone = music.filter((u) => !found.some((i) => i.uri === u)).slice(0, Math.max(0, music.length - PIN_SLOTS + 1));
    if (gone.length) core.setPins(pins.filter((u) => !gone.includes(u)));
    return core.pinUri(uri);
  }
  core.setPins(pins.map((u) => (u === target.uri ? uri : u)));
  (moodOfPin(uri) ? Promise.resolve({ name: tr(moodOfPin(uri)) }) : core.describe(uri)).then((d) => {
    const text = tr("{a} remplace {b}", { a: d.name, b: target.name });
    if (!core.pinsUndo?.(pins, text)) notify(text);
  }, () => {});
}

function PinHero({ item, reorder, drag, swap }) {
  const [title, sub] = pinLabel(item);
  const droppable = item.type === "playlist" && item.isOwnedBySelf;
  const [over, drop] = useDrop((uris) => addToPlaylist({ uri: item.uri, name: item.name }, uris));
  const img = nibImage(item.images);
  const isSeason = sub === tr("Saison en cours");
  const mood = moodOfPin(item.uri);
  const [busy, setBusy] = useState(false);
  const shuffle = async () => {
    if (busy) return;
    setBusy(true);
    try { await nibPlayMood(mood); } catch (e) { notify(tr("Lecture impossible : ") + errMsg(e), true); }
    setBusy(false);
  };
  const open = () => (mood ? shuffle() : item.type === "your-episodes" ? Spicetify.Platform.History.push("/collection/your-episodes") : openUri(item.uri));
  const { handlers, cls: dragCls } = pinDrag(item.uri, reorder, drag, droppable ? drop : null);
  const cls = "acc-liked" + (over || swap ? " is-drop" : "") + dragCls + (mood ? " is-mood" : "");
  const card = h("div", { className: cls, "data-pin": item.uri, onClick: open, title: mood ? tr("Lancer {name} en aléatoire", { name: item.name }) : tr("{name} — glisser pour réorganiser", { name: item.name }), style: mood ? { "--nib-hue": MOOD_LOOK[mood]?.[0] ?? 0 } : undefined, ...handlers },
    h("div", { className: "acc-liked-art" + (isSeason ? " is-season" : "") }, mood ? h(MoodSign, { mood }) : img ? h("img", { ...nibCover(img), alt: "" }) : item.type === "folder" ? h(FolderSign) : null),
    h("div", { className: "acc-liked-text" },
      h("div", { className: "acc-liked-title" }, title),
      h("div", { className: "acc-sub" }, swap ? tr("Lâcher pour remplacer") : over ? tr("Lâcher pour ajouter") : busy ? tr("Un instant…") : sub)),
    h("button", { className: "acc-pin-x", title: tr("Retirer de l'accueil"), onClick: (e) => { e.stopPropagation(); window.AccueilCore?.unpinUri?.(item.uri); } }, "×"),
    h("button", { className: "acc-round" + (busy ? " is-busy" : ""), title: mood ? tr("Lancer {name} en aléatoire", { name: item.name }) : tr("Lire"), onClick: (e) => { e.stopPropagation(); mood ? shuffle() : playPinned(item); } }, h(mood ? ShuffleIcon : PlayIcon)));
  // (Spotify has no menu for a mood)
  return mood ? card : withMenu(item.uri, card);
}

// nibify: four of your own beside Liked Songs, and one free place shown at a time
const PIN_SLOTS = 4;

// Emplacement libre : carte en pointillé qui explique comment épingler.
function PinSlot({ ready, over }) {
  return h("div", { className: "acc-slot" + (ready ? " is-ready" : "") + (over ? " is-drop" : ""), title: tr("Clic droit sur une playlist, un album, un artiste ou un dossier → « Épingler sur l'accueil »") },
    h("div", { className: "acc-slot-plus" }, "+"),
    h("div", { className: "acc-liked-text" },
      h("div", { className: "acc-liked-title" }, tr("Épingle une playlist")),
      h("div", { className: "acc-sub" }, over ? tr("Lâcher pour épingler") : tr("Glisse une pochette ici"))));
}

function PinnedHeroes({ main }) {
  const pinned = usePins();
  // Musique : PIN_SLOTS épingles au plus à côté de Titres likés.
  let kept = 0;
  const shown = (pinned || []).filter((i) => pinGroup(i) === main && (main !== "music" || i.type === "liked" || ++kept <= PIN_SLOTS));
  const [drag, setDrag] = useState(null); // { uri, target, side }
  const reorder = {
    start: (uri) => setDrag({ uri }),
    over: (target, side) => setDrag((d) => (d && (d.target !== target || d.side !== side) ? { ...d, target, side } : d)),
    end: () => setDrag(null),
    drop: () => {
      const core = window.AccueilCore;
      if (drag?.target && drag.target !== drag.uri && core?.setPins) {
        const saved = core.readPins() || [];
        const list = (saved.includes(LIKED_PIN) ? saved : [...saved, LIKED_PIN]).filter((u) => u !== drag.uri);
        let i = list.indexOf(drag.target);
        i = i < 0 ? list.length : i + (drag.side === "after" ? 1 : 0);
        list.splice(i, 0, drag.uri);
        core.setPins(list);
      }
      setDrag(null);
    },
  };
  // nibify: a cover held over the pins (nibLifted): where it would go, "" for a free place, a pin's uri to swap with it
  const [lifted, setLifted] = useState(null);
  const [spot, setSpot] = useState(null);
  // (the pins scrolled away or under another page: the same places over the top of the view while a cover is held)
  const heroes = useRef(null);
  const [tray, setTray] = useState(null);
  useEffect(() => {
    const read = () => {
      const r = nibLifted && heroes.current?.getBoundingClientRect();
      // (what's there but the places themselves, still up from before)
      const at = r && document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find((el) => !el.closest(".nib-pins"));
      const view = r && !(at && heroes.current.contains(at)) && document.querySelector(".Root__main-view")?.getBoundingClientRect();
      if (nibLifted) nibDrag.places = view ? "over the view" : "at the top";
      setTray(view ? { left: view.left + view.width / 2, top: view.top + 16, maxWidth: view.width - 32 } : null);
      setLifted(nibLifted);
      setSpot(null);
    };
    window.addEventListener("nibify:lifted", read);
    return () => window.removeEventListener("nibify:lifted", read);
  }, []);
  // Musique : les places libres s'affichent en pointillé, pour montrer qu'on choisit ce qui va là.
  const free = main === "music" && pinned ? Math.max(0, PIN_SLOTS - shown.filter((i) => i.type !== "liked").length) : 0;
  const slots = Array.from({ length: Math.min(1, free) }, (_, k) => h(PinSlot, { key: "slot" + k, ready: !!lifted, over: spot === "" && k === 0 }));
  const spotAt = (e) => {
    if (free || main !== "music") return "";
    const far = (el) => { const r = el.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - e.clientX); };
    return [...e.currentTarget.querySelectorAll("[data-pin]")].sort((a, b) => far(a) - far(b))[0]?.dataset.pin ?? "";
  };
  // (React passes what happens in the tray on to the pins too: each minds only its own)
  const here = (e) => nibLifted && e.currentTarget.contains(e.target);
  const pinDrop = {
    onDragOverCapture: (e) => {
      if (!here(e)) return;
      e.preventDefault();
      e.stopPropagation();
      nibDrag.over = true;
      setSpot(spotAt(e));
    },
    onDragLeave: (e) => { if (here(e) && !e.currentTarget.contains(e.relatedTarget)) setSpot(null); },
    onDropCapture: (e) => {
      if (!here(e)) return;
      e.preventDefault();
      e.stopPropagation();
      const at = spotAt(e);
      nibPin(nibLifted, at ? shown.find((i) => i.uri === at) : null, pinned || []);
      setSpot(null);
    },
  };
  const cards = shown.map((i) => (i.type === "liked" ? h(LikedHero, { key: i.uri, reorder, drag }) : h(PinHero, { key: i.uri, item: i, reorder, drag, swap: !!spot && spot === i.uri })));
  const likedAt = shown.findIndex((i) => i.type === "liked");
  if (likedAt >= 0) cards.splice(likedAt, 0, ...slots); else cards.push(...slots);
  const portal = Spicetify.ReactDOM?.createPortal;
  return h("div", { className: "acc-heroes", ref: heroes, ...pinDrop },
    cards,
    tray && portal?.(h("div", { className: "nib-pins", style: tray, ...pinDrop }, cards), document.body),
    main === "podcasts" && pinned && !shown.length && h("div", { className: "acc-pin-hint" }, tr("Clic droit sur une émission ou un livre audio → « Épingler sur l'accueil » pour le retrouver ici.")),
    !pinned && main === "music" && h(LikedHero, { reorder, drag }));
}

async function fetchAudiobooks() {
  const all = await nibAllPages((offset, limit) => Spicetify.Platform.LibraryAPI.getContents({ filters: ["4"], limit, offset }));
  return all.filter((i) => i.type === "audiobook").map((i) => ({
    uri: i.uri, name: i.name, img: nibImage(i.images),
    sub: (i.authors || []).map((a) => a.name).join(", ") || tr("Livre audio"),
  }));
}

// Onglet Podcasts → Livres audio : les tiens, puis les suggestions de Spotify.
function Audiobooks() {
  const mine = useAsync(fetchAudiobooks, [], nibKeptLists.audiobooks);
  const home = useAsync(() => fetchHome("audiobooks-chip"), []);
  const suggested = useMemo(() => (home.data ? sectionsFor(AUDIOBOOK_TABS[0], AUDIOBOOK_TABS, home.data) : []), [home.data]);
  return h(React.Fragment, null,
    h(Status, { state: mine }, () => mine.data.length
      ? h(Section, { title: tr("Mes livres audio"), items: mine.data, limit: 12 })
      : h("div", { className: "acc-hint acc-note" }, tr("Aucun livre audio dans ta bibliothèque : en voici quelques-uns pour toi."))),
    h(Status, { state: home }, () => suggested.map((sec) => h(Section, { key: sec.title, title: sec.title, items: sec.items, limit: 12 }))));
}

// ---------- stats ----------
// Écoutes notées par l'extension (accueil-core.js, section 10) dans IndexedDB depuis l'installation,
// plus l'historique importé depuis Spotify. Tout est calculé ici, à la volée, sur cet ordinateur.
// Une écoute compte à partir de 30 s (seuil de Spotify) ; en dessous, le titre est « passé ».
// Artistes : l'artiste principal de chaque titre, comparé par son nom (l'historique importé ne
// donne que les noms).
const STATS_PERIODS = [
  { id: "today", label: tr("Aujourd'hui") },
  { id: "week", label: tr("7 jours") },
  { id: "month", label: tr("30 jours") },
  { id: "year", label: tr("Cette année") },
  { id: "all", label: tr("Depuis toujours") },
];
const DAY = 86400000;
const PAY_PER_STREAM = 0.004; // estimation courante (en dollars) de ce que Spotify reverse par écoute
const SESSION_GAP = 20 * 60000;
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const artistKey = (r) => lower(r.an?.[0] || "");
const albumKey = (r) => (r.aln ? `${lower(r.aln)}|${artistKey(r)}` : "");
const nameKey = (r) => `${artistKey(r)}|${(r.n || "").toLowerCase()}`;

const fmtNum = (n) => n.toLocaleString(LOCALE);
function fmtDur(ms) {
  const min = Math.round(ms / 60000);
  if (ms < 60000) return `${Math.round(ms / 1000)} s`;
  const hours = Math.floor(min / 60), m = min % 60;
  if (!hours) return LANG === "fr" ? `${m} min` : `${m}m`;
  if (hours >= 100) return `${fmtNum(hours)} h`;
  return LANG === "fr" ? `${hours} h ${String(m).padStart(2, "0")}` : `${hours}h ${m}m`;
}
const fmtDay = (t, opts = { day: "numeric", month: "long" }) => new Date(t).toLocaleDateString(LOCALE, opts);

function periodRange(id, first) {
  const now = Date.now(), today = startOfDay(now);
  if (id === "today") return { from: today, prev: today - DAY };
  if (id === "week") return { from: today - 6 * DAY, prev: today - 13 * DAY };
  if (id === "month") return { from: today - 29 * DAY, prev: today - 59 * DAY };
  if (id === "year") return { from: new Date(new Date().getFullYear(), 0, 1).getTime() };
  return { from: first ? startOfDay(first) : today };
}

// Lues une fois par session (des centaines de milliers avec un historique importé), puis tenues à jour.
let statsRecords = null;
function useStatsRecords() {
  const [records, setRecords] = useState(statsRecords);
  const [error, setError] = useState(null);
  useEffect(() => {
    const core = window.AccueilCore;
    if (!core?.statsAll) { setError(tr("l'extension accueil-core.js n'est pas chargée")); return; }
    let alive = true;
    const load = () => core.statsAll().then((r) => { statsRecords = r; if (alive) setRecords(r); }, (e) => alive && setError(errMsg(e)));
    if (!statsRecords) load();
    // Une écoute de plus : ajoutée telle quelle ; un import ou une suppression : tout est relu.
    const onChange = (e) => {
      const added = e.detail || [];
      if (added.length === 1 && added[0].src === "live") {
        if (statsRecords) statsRecords = [...statsRecords, added[0]];
        if (alive) setRecords(statsRecords);
      } else load();
    };
    window.addEventListener("accueil:stats", onChange);
    return () => { alive = false; window.removeEventListener("accueil:stats", onChange); };
  }, []);
  return { records, error };
}

function topOf(map, n = 10) {
  return [...map.values()].sort((a, b) => b.plays - a.plays || b.ms - a.ms).slice(0, n);
}
function bump(map, key, r, extra) {
  if (key === "" || key == null) return;
  const e = map.get(key) || { key, plays: 0, ms: 0, rec: r, ...extra };
  e.plays += 1;
  e.ms += r.ms;
  if (r.src === "live" || !e.rec.img) e.rec = r; // de préférence une écoute notée ici (image, uri d'artiste)
  map.set(key, e);
}

// nibify: the same few names and quarter hours come back in every play of a long history, so each is worked out once.
// (A quarter: every time zone, and every change of the clocks, falls on one.)
const lowered = new Map();
const lower = (s) => { let l = lowered.get(s); if (l === undefined) lowered.set(s, (l = s.toLowerCase())); return l; };
const quarters = new Map();
function clockOf(t) {
  const q = Math.floor(t / 900000);
  let c = quarters.get(q);
  if (!c) {
    const d = new Date(q * 900000);
    quarters.set(q, (c = { day: Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY, hour: d.getHours(), weekday: (d.getDay() + 6) % 7 })); // lundi d'abord
  }
  return c;
}

// nibify: what doesn't hang on the period, once for each history. Tracks and artists get a number here: looking up their
// long names for every play, in each period anew, was most of the wait.
const pasts = new WeakMap();
function pastOf(all) {
  let past = pasts.get(all);
  if (past) return past;
  let first = Infinity;
  const trackNo = new Map(), nameNo = new Map(), artistNo = new Map([["", -1]]);
  const track = new Int32Array(all.length), artist = new Int32Array(all.length), day = new Int32Array(all.length);
  const firstTrack = [], firstArtist = [], days = new Set();
  all.forEach((r, i) => {
    if (r.t < first) first = r.t;
    if (r.ty !== "track" || r.s) return;
    let u = trackNo.get(r.u);
    if (u === undefined) { trackNo.set(r.u, (u = trackNo.size)); firstTrack.push(r.t); }
    else if (r.t < firstTrack[u]) firstTrack[u] = r.t;
    const name = r.an?.[0] || "";
    let a = nameNo.get(name);
    if (a === undefined) {
      const key = artistKey(r);
      a = artistNo.get(key);
      if (a === undefined) { artistNo.set(key, (a = artistNo.size - 1)); firstArtist.push(r.t); }
      nameNo.set(name, a);
    }
    if (a >= 0 && r.t < firstArtist[a]) firstArtist[a] = r.t;
    track[i] = u;
    artist[i] = a;
    days.add((day[i] = clockOf(r.t).day));
  });
  let record = 0, run = 0, last = null;
  for (const d of [...days].sort((a, b) => a - b)) {
    run = last != null && d - last === 1 ? run + 1 : 1;
    record = Math.max(record, run);
    last = d;
  }
  pasts.set(all, (past = { first: first === Infinity ? null : first, track, artist, day, firstTrack, firstArtist, days, record }));
  return past;
}

// (the lists go by names again: a number may mean another song after an import)
const named = (list, keyOf) => list.map((e) => ({ ...e, key: keyOf(e.rec) }));

function computeStats(all, periodId, idx) {
  const past = pastOf(all), { first, days, record } = past;
  const { from, prev } = periodRange(periodId, first);
  const to = Date.now();
  const hasBefore = first != null && first < from;

  const cur = [], before = [], playedAt = []; // (playedAt: where in the history the plays stand)
  all.forEach((r, i) => {
    if (r.t >= from && r.t <= to) { cur.push(r); if (r.ty === "track" && !r.s) playedAt.push(i); }
    else if (prev != null && r.t >= prev && r.t < from) before.push(r);
  });

  const music = cur.filter((r) => r.ty === "track");
  const plays = music.filter((r) => !r.s);
  const ms = music.reduce((s, r) => s + r.ms, 0);
  const prevMs = before.filter((r) => r.ty === "track").reduce((s, r) => s + r.ms, 0);
  const podcastMs = cur.filter((r) => r.ty === "episode").reduce((s, r) => s + r.ms, 0);

  const tracks = new Map(), artists = new Map(), albums = new Map(), contexts = new Map(), loops = new Map(), skipped = new Map();
  const inDay = new Map(); // (how often a track was heard in a day)
  const hours = new Array(24).fill(0), weekdays = new Array(7).fill(0);
  const albumNos = new Map();
  const albumNo = (name) => {
    let n = albumNos.get(name);
    if (n === undefined) {
      const low = lower(name);
      n = low === name ? albumNos.size + 1 : albumNo(low);
      albumNos.set(name, n);
    }
    return n;
  };
  for (const i of playedAt) {
    const r = all[i], u = past.track[i];
    bump(tracks, u, r);
    if (past.artist[i] >= 0) bump(artists, past.artist[i], r, { name: r.an[0] });
    if (r.aln) bump(albums, albumNo(r.aln) * 1048576 + past.artist[i], r);
    if (r.c && r.c !== r.al) bump(contexts, r.c, r);
    const n = u * 8192 + (past.day[i] % 8192);
    inDay.set(n, (inDay.get(n) || 0) + 1);
    const mid = clockOf(r.t - r.ms / 2);
    hours[mid.hour] += r.ms;
    weekdays[mid.weekday] += r.ms;
  }
  // nibify: only the songs heard three times in a day are kept count of, not every song of every day.
  for (const i of playedAt) {
    const n = past.track[i] * 8192 + (past.day[i] % 8192);
    if (inDay.get(n) >= 3) bump(loops, `${past.day[i]}|${all[i].u}`, all[i], { day: all[i].t });
  }
  for (const r of music) if (r.s) bump(skipped, r.u, r);

  // Activité : par heure aujourd'hui, par jour sur 7 et 30 jours, par mois sur l'année, par mois ou
  // par an depuis le début.
  let buckets;
  if (periodId === "today") buckets = Array.from({ length: 24 }, (_, i) => ({ from: from + i * 3600000, label: `${i} h` }));
  else if (periodId === "week" || periodId === "month") {
    const n = periodId === "week" ? 7 : 30;
    buckets = Array.from({ length: n }, (_, i) => { const t = startOfDay(from + i * DAY + DAY / 2); return { from: t, label: fmtDay(t, n === 7 ? { weekday: "short", day: "numeric" } : { day: "numeric", month: "short" }) }; });
  } else {
    const start = new Date(from), end = new Date();
    const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1;
    if (months <= 36) buckets = Array.from({ length: months }, (_, i) => { const t = new Date(start.getFullYear(), start.getMonth() + i, 1).getTime(); return { from: t, label: fmtDay(t, { month: "short", year: months > 12 ? "2-digit" : undefined }) }; });
    else buckets = Array.from({ length: end.getFullYear() - start.getFullYear() + 1 }, (_, i) => { const y = start.getFullYear() + i; return { from: new Date(y, 0, 1).getTime(), label: String(y) }; });
  }
  for (const b of buckets) b.ms = 0;
  for (const r of music) {
    let i = buckets.length - 1;
    while (i > 0 && buckets[i].from > r.t) i--;
    buckets[i].ms += r.ms;
  }

  // Séances : écoutes séparées de moins de 20 min.
  let best = null, session = null;
  // nibify: in order, a day at a time: sorting years of plays in one go took a tenth of a second.
  const byDay = [];
  for (const r of cur) (byDay[Math.floor(r.t / DAY) - Math.floor(from / DAY)] ||= []).push(r);
  for (const day of byDay) for (const r of day?.sort((a, b) => a.t - b.t) || []) {
    const start = r.t - r.ms;
    if (!session || start - session.end > SESSION_GAP) session = { start, end: r.t, ms: 0 };
    session.end = r.t;
    session.ms += r.ms;
    if (!best || session.ms > best.ms) best = session;
  }

  // Série : jours consécutifs avec au moins une écoute, jusqu'à aujourd'hui (ou hier, si rien encore).
  let streak = 0;
  const today = clockOf(to).day;
  for (let d = days.has(today) ? today : today - 1; days.has(d); d--) streak++;

  // Styles : d'après le dossier de la playlist écoutée, sinon l'artiste (par son uri, ou son nom pour
  // l'historique importé). Les artistes absents de tes dossiers ne sont pas comptés.
  let styles = null;
  if (idx) {
    const byStyle = new Map();
    let classified = 0;
    for (const r of plays) {
      const si = idx.artists[r.a?.[0]] ?? idx.byName?.[artistKey(r)];
      const st = idx.playlists[r.c] || (si !== undefined ? idx.styles[si] : null);
      if (!st) continue;
      classified += r.ms;
      byStyle.set(st, (byStyle.get(st) || 0) + r.ms);
    }
    styles = { total: classified, list: [...byStyle].map(([name, v]) => ({ name, ms: v })).sort((a, b) => b.ms - a.ms) };
  }

  const spanDays = Math.max(1, Math.ceil((to - from) / DAY));
  const newArtists = [...artists.keys()].filter((a) => past.firstArtist[a] >= from).length;
  const newTracks = [...tracks.keys()].filter((u) => past.firstTrack[u] >= from).length;
  return {
    from, first, hasBefore, ms, prevMs: prev != null && hasBefore ? prevMs : null, podcastMs,
    plays: plays.length, artists: artists.size, unique: tracks.size,
    skipRate: music.length ? (music.length - plays.length) / music.length : 0,
    paid: plays.length * PAY_PER_STREAM, avgDay: ms / spanDays, spanDays,
    newArtists, newTracks, streak, record, session: best,
    peakHour: hours.some(Boolean) ? hours.indexOf(Math.max(...hours)) : null, hours, weekdays, buckets,
    topTracks: named(topOf(tracks), (r) => r.u), topArtists: named(topOf(artists), artistKey), topAlbums: named(topOf(albums), albumKey), topContexts: topOf(contexts, 8),
    loops: topOf(loops, 5), skipped: topOf(skipped, 5).filter((s) => s.plays >= 2),
    styles,
  };
}

// Images : celles notées avec l'écoute, sinon les métadonnées de Spotify (gardées en cache local).
const ART_KEY = "accueil:stats-art";
const artCache = lsGet(ART_KEY) || {};
let artSaveTimer;
const artJobs = {};
function resolveArt(key, fn) {
  if (key in artCache) return Promise.resolve(artCache[key]);
  return (artJobs[key] ||= fn().catch(() => null).then((url) => {
    artCache[key] = url || null;
    clearTimeout(artSaveTimer);
    artSaveTimer = setTimeout(() => lsSet(ART_KEY, artCache), 2000);
    return url || null;
  }));
}
const describeUri = (uri) => window.AccueilCore.describe(uri).then((d) => d.img);
async function artistUriOf(r) {
  if (r.a?.[0]) return r.a[0];
  if (!r.u.startsWith("spotify:track:")) return null;
  const gid = (await spMeta("track", r.u.split(":")[2])).artist?.[0]?.gid;
  return gid ? `spotify:artist:${Spicetify.URI.hexToId(gid)}` : null;
}
function useArt(kind, r) {
  const key = kind === "artist" ? `artist:${artistKey(r)}` : kind === "context" ? r.c : r.u;
  const known = kind === "track" || kind === "album" ? r.img : null;
  const [url, setUrl] = useState(known || artCache[key] || null);
  useEffect(() => {
    if (known || artCache[key] !== undefined) return;
    let alive = true;
    const job = kind === "artist" ? async () => { const u = await artistUriOf(r); return u ? describeUri(u) : null; }
      : kind === "context" ? () => describeUri(r.c)
      : r.u.startsWith("spotify:") ? () => describeUri(r.u) : async () => null;
    resolveArt(key, job).then((u) => alive && setUrl(u));
    return () => { alive = false; };
  }, [key]);
  return url;
}

// Nom d'un contexte d'écoute (playlist, album, artiste, titres likés…), via la bibliothèque ou Spotify.
const contextNames = {};
const contextFallback = (uri) => (/station|radio/.test(uri) ? tr("Radio") : /:search/.test(uri) ? tr("Recherche") : tr("Autre"));
function useContextName(uri, label) {
  const [name, setName] = useState(uri ? contextNames[uri] || null : null);
  useEffect(() => {
    if (!uri || contextNames[uri]) return;
    const fallback = label || contextFallback(uri);
    let alive = true;
    const done = (n) => { contextNames[uri] = n; if (alive) setName(n); };
    if (/:collection$/.test(uri) || uri.includes(":collection:")) done(tr("Titres likés"));
    else if (window.AccueilCore?.describe && /^spotify:(playlist|album|artist|track):/.test(uri)) window.AccueilCore.describe(uri).then((d) => done(d.name), () => done(fallback));
    else done(fallback);
    return () => { alive = false; };
  }, [uri]);
  return uri ? name || "…" : null;
}

const playable = (uri) => /^spotify:(track|album|artist|playlist|episode|show):/.test(uri || "");
function StatRow({ i, kind, e, count }) {
  const r = e.rec;
  const img = useArt(kind, r);
  const ctxName = useContextName(kind === "context" ? r.c : null, r.cn);
  const artistUri = kind === "artist" ? r.a?.[0] : null;
  const uri = kind === "track" ? r.u : kind === "album" ? r.al : kind === "artist" ? artistUri : r.c;
  const title = kind === "track" ? r.n : kind === "album" ? r.aln : kind === "artist" ? e.name : ctxName;
  const sub = kind === "track" || kind === "album" ? r.an?.join(", ") : tr(e.plays > 1 ? "{n} écoutes" : "{n} écoute", { n: fmtNum(e.plays) });
  const right = count ? [count(e)]
    : kind === "track" || kind === "album" ? [tr(e.plays > 1 ? "{n} écoutes" : "{n} écoute", { n: fmtNum(e.plays) }), fmtDur(e.ms)]
    : [fmtDur(e.ms)];
  const open = () => { if (playable(uri)) openUri(uri); };
  // nibify: data-drags, what it's dragged as (src/twod/drag.ts), here and in SpotifyTopRow
  const row = h("div", { className: "acc-srow" + (playable(uri) ? " is-link" : ""), "data-drags": playable(uri) ? uri : undefined, onClick: open },
    h("span", { className: "acc-srow-rank" + (i < 3 ? " is-top" : "") }, i + 1),
    h("div", { className: "acc-srow-img" + (kind === "artist" ? " is-round" : "") },
      img && h("img", { ...nibCover(img), alt: "", draggable: false }),
      playable(uri) && kind !== "artist" && h("button", { className: "acc-srow-play", "aria-label": tr("Lire ") + title, onClick: (ev) => { ev.stopPropagation(); play(uri); } }, h(PlayIcon))),
    h("div", { className: "acc-srow-text" },
      h("div", { className: "acc-srow-title" }, title || "—"),
      h("div", { className: "acc-sub" }, sub)),
    h("div", { className: "acc-srow-right" }, right.map((x, j) => h("div", { key: j, className: j ? "acc-sub" : "" }, x))));
  return playable(uri) ? withMenu(uri, row) : row;
}

const NoteIcon = () => h("svg", { viewBox: "0 0 24 24", width: 18, height: 18, fill: "currentColor" }, h("path", { d: "M12 3v10.55A4 4 0 1 0 14 17V7h4V3z" }));
const PersonIcon = () => h("svg", { viewBox: "0 0 24 24", width: 18, height: 18, fill: "currentColor" }, h("circle", { cx: 12, cy: 8, r: 4 }), h("path", { d: "M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" }));
const DiscIcon = () => h("svg", { viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor", strokeWidth: 2 }, h("circle", { cx: 12, cy: 12, r: 9 }), h("circle", { cx: 12, cy: 12, r: 2.5 }));
const ListIcon = () => h("svg", { viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" }, h("path", { d: "M4 6h16M4 12h16M4 18h10" }));

function TopList({ title, icon, kind, items, empty, count }) {
  return h("div", { className: "acc-scard acc-stop" },
    h("h2", { className: "acc-stop-head" }, h(icon), title),
    items.length ? items.map((e, i) => h(StatRow, { key: e.key, i, kind, e, count })) : h("div", { className: "acc-sub acc-stop-empty" }, empty || tr("Rien sur cette période.")));
}

function Bars({ buckets, labelEvery = 1 }) {
  const max = Math.max(1, ...buckets.map((b) => b.ms));
  return h("div", { className: "acc-bars" },
    buckets.map((b, i) => h("div", { key: i, className: "acc-bar", title: `${b.label} · ${fmtDur(b.ms)}` },
      h("div", { className: "acc-bar-fill", style: { height: `${Math.max(b.ms ? 3 : 0, (b.ms / max) * 100)}%` } }),
      h("div", { className: "acc-bar-label" }, i % labelEvery === 0 ? b.label : ""))));
}

function StatCard({ value, label, note, color, title }) {
  return h("div", { className: "acc-scard acc-snum", title },
    h("div", { className: "acc-snum-value", style: color ? { color } : null }, value),
    h("div", { className: "acc-snum-label" }, label),
    note && h("div", { className: "acc-sub acc-snum-note" }, note));
}

const WEEKDAYS = () => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(LOCALE, { weekday: "short" }));

// nibify: a period's figures are kept a few minutes, so going back to one doesn't count years of plays again.
const FIGURES_MS = 5 * 60000;
function figuresOf(records, period, idx) {
  const done = (pastOf(records).done ||= {}), had = done[period];
  if (had && had.idx === idx && Date.now() - had.at < FIGURES_MS && startOfDay(had.at) === startOfDay(Date.now())) return had.s;
  const s = computeStats(records, period, idx);
  done[period] = { idx, s, at: Date.now() };
  return s;
}
// nibify: the period pressed lights up at once; the counting comes after that is drawn.
function useAfterPaint(value) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (value === shown) return;
    let timer;
    const frame = requestAnimationFrame(() => { timer = setTimeout(() => setShown(value)); });
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [value, shown]);
  return shown;
}

function StatsView({ period: asked }) {
  const period = useAfterPaint(asked);
  const { records, error } = useStatsRecords();
  const [idx, setIdx] = useState(null);
  useEffect(() => { getStyleIndex().then(setIdx, () => {}); }, []);
  const s = useMemo(() => (records ? figuresOf(records, period, idx) : null), [records, period, idx]);
  if (error) return h("div", { className: "acc-empty" }, tr("Stats indisponibles : ") + error);
  if (!s) return h(NibWaiting, { kind: "plain" });
  if (!records.length) return h("section", { className: "acc-section" },
    h("div", { className: "acc-scard acc-stats-intro" },
      h("h2", null, tr("Tes stats démarrent maintenant")),
      h("p", { className: "acc-sub" }, tr("Chaque titre écouté est noté à partir d'aujourd'hui, sur cet ordinateur. Reviens après quelques morceaux, ou importe ton historique Spotify pour remonter plus loin."))),
    h(SpotifyTops),
    h(StatsHint, { records }));

  const delta = s.prevMs ? Math.round(((s.ms - s.prevMs) / s.prevMs) * 100) : null;
  const deltaText = delta != null && tr({ today: "{d} % par rapport à hier", week: "{d} % par rapport aux 7 jours d'avant", month: "{d} % par rapport aux 30 jours d'avant" }[period], { d: (delta > 0 ? "+" : delta < 0 ? "−" : "") + Math.abs(delta) });
  const hourBuckets = s.hours.map((ms, i) => ({ ms, label: `${i} h` }));
  const dayBuckets = s.weekdays.map((ms, i) => ({ ms, label: WEEKDAYS()[i] }));
  const styleTotal = s.styles?.total || 0;

  return h("section", { className: "acc-section acc-stats" },
    h("div", { className: "acc-stats-top" },
      h("div", { className: "acc-shero" },
        h("div", { className: "acc-shero-value" }, fmtDur(s.ms)),
        h("div", { className: "acc-shero-label" }, tr("d'écoute"),
          deltaText && h("span", { className: "acc-shero-delta" + (delta < 0 ? " is-down" : "") }, deltaText)),
        h("div", { className: "acc-shero-row" },
          [[fmtNum(s.plays), tr("écoutes")], [fmtNum(s.artists), tr("artistes")], [fmtNum(s.unique), tr("titres différents")],
            period !== "today" && [fmtDur(s.avgDay), tr("par jour en moyenne")]].filter(Boolean).map(([v, l]) =>
            h("div", { key: l, className: "acc-shero-stat" }, h("div", { className: "acc-shero-num" }, v), h("div", { className: "acc-shero-small" }, l))))),
      h("div", { className: "acc-snums" },
        h(StatCard, { value: s.paid.toLocaleString(LOCALE, { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: s.paid < 1 ? 3 : 2 }), label: tr("reversés aux artistes"), color: "var(--acc-green)",
          note: tr("estimation : ~0,004 $ par écoute"), title: tr("Spotify ne publie pas ce chiffre : estimation courante de ce qu'une écoute de plus de 30 s rapporte aux ayants droit.") }),
        h(StatCard, { value: tr(s.streak > 1 ? "{n} jours" : "{n} jour", { n: s.streak }), label: tr("d'affilée"), color: "#ffa42b",
          note: tr("record : {n} j", { n: s.record }), title: tr("Jours consécutifs avec au moins une écoute, jusqu'à aujourd'hui.") }),
        h(StatCard, { value: s.hasBefore ? fmtNum(s.newArtists) : "—", label: tr("nouveaux artistes"), color: "#b49bff",
          note: s.hasBefore ? tr("{n} titres découverts", { n: fmtNum(s.newTracks) }) : tr("pas encore d'historique avant"), title: tr("Artistes jamais écoutés avant cette période.") }),
        h(StatCard, { value: `${Math.round(s.skipRate * 100)} %`, label: tr("titres passés"), color: "#f15e6c",
          note: tr("avant 30 s d'écoute"), title: tr("Part des titres lancés puis passés avant 30 secondes.") }))),

    s.buckets.length > 1 && h("div", { className: "acc-scard acc-sactivity" },
      h("h2", { className: "acc-stop-head" }, tr("Activité")),
      h(Bars, { buckets: s.buckets, labelEvery: s.buckets.length > 14 ? Math.ceil(s.buckets.length / 10) : 1 })),

    h("div", { className: "acc-scols" },
      h(TopList, { title: tr("Top titres"), icon: NoteIcon, kind: "track", items: s.topTracks }),
      h(TopList, { title: tr("Top artistes"), icon: PersonIcon, kind: "artist", items: s.topArtists }),
      h(TopList, { title: tr("Top albums"), icon: DiscIcon, kind: "album", items: s.topAlbums })),

    h(SpotifyTops),

    h("div", { className: "acc-scols" },
      h(TopList, { title: tr("D'où tu écoutes"), icon: ListIcon, kind: "context", items: s.topContexts, empty: tr("Playlists, albums et radios d'où viennent tes écoutes (notées ici seulement).") }),
      h("div", { className: "acc-scard" },
        h("h2", { className: "acc-stop-head" }, tr("Styles")),
        styleTotal ? s.styles.list.map((st) => h("div", { key: st.name, className: "acc-sstyle" },
          h("div", { className: "acc-sstyle-head" }, h("span", null, tr(st.name)), h("span", { className: "acc-sub" }, `${Math.round((st.ms / styleTotal) * 100)} % · ${fmtDur(st.ms)}`)),
          h("div", { className: "acc-sstyle-track" }, h("div", { className: "acc-sstyle-fill", style: { width: `${(st.ms / s.styles.list[0].ms) * 100}%` } }))))
          : h("div", { className: "acc-sub acc-stop-empty" }, tr("D'après tes dossiers de style : rien de classé sur cette période.")),
        styleTotal > 0 && h("div", { className: "acc-sub acc-snote" }, tr("{pct} % de l'écoute classée, d'après les artistes de tes dossiers de style.", { pct: Math.round((styleTotal / s.ms) * 100) }))),
      h("div", { className: "acc-scard" },
        h("h2", { className: "acc-stop-head" }, tr("Habitudes")),
        h("div", { className: "acc-sfacts" },
          [
            s.peakHour != null && [tr("Heure de pointe"), `${s.peakHour} h – ${(s.peakHour + 1) % 24} h`],
            s.session && [tr("Plus longue séance"), `${fmtDur(s.session.ms)} · ${fmtDay(s.session.start, { weekday: "short", day: "numeric", month: "short" })}`],
            s.podcastMs > 0 && [tr("Podcasts"), fmtDur(s.podcastMs)],
          ].filter(Boolean).map(([l, v]) => h("div", { key: l, className: "acc-sfact" }, h("span", { className: "acc-sub" }, l), h("span", null, v)))),
        h("div", { className: "acc-shabit-label acc-sub" }, tr("Selon l'heure")),
        h(Bars, { buckets: hourBuckets, labelEvery: 6 }),
        period !== "today" && h("div", { className: "acc-shabit-label acc-sub" }, tr("Selon le jour")),
        period !== "today" && h(Bars, { buckets: dayBuckets }))),

    (s.loops.length > 0 || s.skipped.length > 0) && h("div", { className: "acc-scols is-two" },
      s.loops.length > 0 && h(TopList, { title: tr("En boucle"), icon: NoteIcon, kind: "track", items: s.loops,
        count: (l) => tr("{n} fois le {date}", { n: l.plays, date: fmtDay(l.day, { day: "numeric", month: "short" }) }) }),
      s.skipped.length > 0 && h(TopList, { title: tr("Les plus passés"), icon: NoteIcon, kind: "track", items: s.skipped,
        count: (e) => tr("passé {n} fois", { n: e.plays }) })),

    h(StatsHint, { records }));
}

// Rappel en bas de page : d'où viennent les chiffres ; l'import est dans Paramètres.
function StatsHint({ records }) {
  let since = Infinity, imported = 0;
  for (const r of records) { if (r.src === "live" && r.t < since) since = r.t; if (r.src === "import") imported++; }
  // nibify: the import is right here, not only named: the settings it's in are behind Nibify's own (2D → Everything else)
  const [open, setOpen] = useState(false);
  return h(React.Fragment, null, h("div", { className: "acc-hint acc-shint" },
    since < Infinity ? tr("Écoutes notées sur cet ordinateur depuis le {date}.", { date: fmtDay(since, { day: "numeric", month: "long", year: "numeric" }) }) : tr("Les écoutes sont notées sur cet ordinateur à partir de maintenant."),
    " ", imported ? tr("{n} écoutes importées de ton historique Spotify.", { n: fmtNum(imported) }) : "",
    " ", h("button", { className: "acc-link", "aria-expanded": open, onClick: () => setOpen(!open) }, tr(imported ? "Importer d'autres fichiers" : "Remonter plus loin : importer ton historique Spotify"))),
    open && h("div", { className: "acc-scard nib-simport" }, h(StatsImport)));
}

// Classements de Spotify (opération GraphQL userTopContent de la page profil) : top artistes et titres
// par « affinité » sur 4 semaines, 6 mois ou environ un an, tous appareils. Pas de nombre d'écoutes :
// Spotify ne donne que l'ordre. Disponibles dès l'installation, sans historique.
const TOP_RANGES = [
  { id: "SHORT_TERM", label: tr("4 semaines") },
  { id: "MEDIUM_TERM", label: tr("6 mois") },
  { id: "LONG_TERM", label: tr("1 an") },
];
const TOP_QUERY = { name: "userTopContent", operation: "query", sha256Hash: "49ee15704de4a7fdeac65a02db20604aa11e46f02e809c55d9a89f6db9754356", value: null };
const topCache = {};
function fetchSpotifyTops(range) {
  // nibify: kept an hour (it was for as long as Spotify was open), and one that never comes isn't waited for again
  const kept = topCache[range];
  if (kept && Date.now() - kept.at < (kept.read ? NIB_HOME_MS : NIB_SLOW)) return kept.promise;
  const mine = topCache[range] = { at: Date.now(), read: false };
  mine.promise = (async () => {
    const G = Spicetify.GraphQL;
    const input = { offset: 0, limit: 50, sortBy: "AFFINITY", timeRange: range };
    const r = await G.Request(G.Definitions.userTopContent || TOP_QUERY, { includeTopArtists: true, topArtistsInput: input, includeTopTracks: true, topTracksInput: input });
    const me = r?.data?.me?.profile || r?.data?.me;
    if (!me?.topArtists && !me?.topTracks) throw new Error(r?.errors?.[0]?.message || tr("réponse vide"));
    const src = (sources) => [...(sources || [])].sort((a, b) => Math.abs((a.width || 300) - 300) - Math.abs((b.width || 300) - 300))[0]?.url || null;
    return {
      artists: (me.topArtists?.items || []).map((i) => i.data).filter((d) => d?.uri).map((d) => ({ uri: d.uri, name: d.profile?.name, img: src(d.visuals?.avatarImage?.sources) })),
      tracks: (me.topTracks?.items || []).map((i) => i.data).filter((d) => d?.uri).map((d) => ({ uri: d.uri, name: d.name, sub: (d.artists?.items || []).map((a) => a.profile?.name).join(", "), img: src(d.albumOfTrack?.coverArt?.sources) })),
    };
  })();
  mine.promise.then(() => { mine.read = true; }, () => { if (topCache[range] === mine) delete topCache[range]; });
  return mine.promise;
}

function SpotifyTopRow({ i, item, round }) {
  return withMenu(item.uri, h("div", { className: "acc-srow is-link", "data-drags": item.uri, onClick: () => openUri(item.uri) },
    h("span", { className: "acc-srow-rank" + (i < 3 ? " is-top" : "") }, i + 1),
    h("div", { className: "acc-srow-img" + (round ? " is-round" : "") },
      item.img && h("img", { ...nibCover(item.img), alt: "", draggable: false }),
      !round && h("button", { className: "acc-srow-play", "aria-label": tr("Lire ") + item.name, onClick: (ev) => { ev.stopPropagation(); play(item.uri); } }, h(PlayIcon))),
    h("div", { className: "acc-srow-text" },
      h("div", { className: "acc-srow-title" }, item.name),
      item.sub && h("div", { className: "acc-sub" }, item.sub))));
}

function SpotifyTops() {
  const [range, setRange] = useState("SHORT_TERM");
  const [more, setMore] = useState(false);
  const state = useAsync(() => fetchSpotifyTops(range), [range]);
  const n = more ? 50 : 10;
  const col = (title, icon, list, round) => h("div", { className: "acc-stop" },
    h("h2", { className: "acc-stop-head" }, h(icon), title),
    list.slice(0, n).map((item, i) => h(SpotifyTopRow, { key: item.uri, i, item, round })));
  return h("div", { className: "acc-scard acc-sptops" },
    h("div", { className: "acc-sptops-head" },
      h("div", null,
        h("h2", { className: "acc-stop-head" }, tr("Selon Spotify")),
        h("div", { className: "acc-sub" }, tr("Le classement que Spotify calcule pour toi, sur tous tes appareils (l'ordre seulement, sans nombre d'écoutes)."))),
      h(Sorts, { options: TOP_RANGES, value: range, onChange: (r) => { setRange(r); setMore(false); } })),
    h(Status, { state }, () => h(React.Fragment, null,
      h("div", { className: "acc-scols is-two" },
        col(tr("Artistes"), PersonIcon, state.data.artists, true),
        col(tr("Titres"), NoteIcon, state.data.tracks, false)),
      !more && (state.data.artists.length > 10 || state.data.tracks.length > 10) && h("button", { className: "acc-link acc-sptops-more", onClick: () => setMore(true) }, tr("Voir le top 50")))));
}

// Import de l'historique Spotify (Compte → Confidentialité → télécharger tes données) :
// historique étendu (Streaming_History_Audio_*.json : uri, durée, passé) ou données de compte
// (StreamingHistory_music_*.json : noms seulement, l'année écoulée). Les écoutes déjà notées ici
// (même titre à 90 s près) ne sont pas doublées ; réimporter les mêmes fichiers ne double rien.
function liveIndex(records) {
  const live = new Map();
  for (const r of records) if (r.src === "live") for (const k of [r.u, nameKey(r)]) (live.get(k) || live.set(k, []).get(k)).push(r.t);
  return live;
}
function parseHistory(entries, live) {
  const dup = (keys, t) => keys.some((k) => (live.get(k) || []).some((x) => Math.abs(x - t) < 90000));
  const out = [];
  for (const e of entries) {
    if (!e || typeof e !== "object") continue;
    let rec;
    if (e.ts) { // historique étendu
      const ep = !e.spotify_track_uri && !!e.spotify_episode_uri;
      const u = e.spotify_track_uri || e.spotify_episode_uri;
      const t = Date.parse(e.ts), ms = Number(e.ms_played) || 0;
      if (!u || !t || ms < 1500) continue;
      rec = { t, ms, u, ty: ep ? "episode" : "track", n: (ep ? e.episode_name : e.master_metadata_track_name) || "",
        an: [(ep ? e.episode_show_name : e.master_metadata_album_artist_name) || ""].filter(Boolean),
        aln: (ep ? e.episode_show_name : e.master_metadata_album_album_name) || "",
        s: ms < 30000 && e.reason_end !== "trackdone" };
    } else if (e.endTime) { // données de compte : pas d'uri, heure UTC à la minute
      const t = Date.parse(e.endTime.replace(" ", "T") + ":00Z"), ms = Number(e.msPlayed) || 0;
      const ep = !!e.podcastName;
      const n = ep ? e.episodeName : e.trackName, artist = ep ? e.podcastName : e.artistName;
      if (!t || !n || ms < 1500) continue;
      rec = { t, ms, u: `name:${artist}:${n}`, ty: ep ? "episode" : "track", n, an: [artist].filter(Boolean), aln: "", s: ms < 30000 };
    } else continue;
    rec = { k: `${rec.u}@${Math.floor(rec.t / 1000)}`, src: "import", ...rec };
    if (!dup([rec.u, nameKey(rec)], rec.t)) out.push(rec);
  }
  return out;
}

function StatsImport() {
  const { records } = useStatsRecords();
  const [state, setState] = useState(null);
  if (!records) return h("div", { className: "acc-sub" }, tr("Chargement…"));
  const imported = records.filter((r) => r.src === "import");
  const onFiles = async (files) => {
    if (!files.length) return;
    // Fichier par fichier (un historique complet pèse des centaines de Mo) ; un seul signal à la fin.
    try {
      const live = liveIndex(records);
      const keys = new Set(); // un même passage peut figurer dans deux fichiers
      let lo = Infinity, hi = 0;
      for (const [i, f] of files.entries()) {
        setState({ busy: true, msg: tr("Import… fichier {i} sur {n}", { i: i + 1, n: files.length }) });
        const data = JSON.parse(await f.text());
        const recs = Array.isArray(data) ? parseHistory(data, live) : [];
        for (const r of recs) { keys.add(r.k); if (r.t < lo) lo = r.t; if (r.t > hi) hi = r.t; }
        await window.AccueilCore.statsAdd(recs, true);
      }
      await window.AccueilCore.statsAdd([]);
      const count = keys.size;
      if (!count) { setState({ msg: tr("Rien à importer : ces fichiers ne contiennent pas d'écoutes Spotify, ou elles sont déjà là.") }); return; }
      setState({ msg: tr("{n} écoutes importées, du {from} au {to}.", { n: fmtNum(count), from: fmtDay(lo, { day: "numeric", month: "short", year: "numeric" }), to: fmtDay(hi, { day: "numeric", month: "short", year: "numeric" }) }) });
    } catch (e) { setState({ msg: tr("Import impossible : ") + errMsg(e) }); }
  };
  return h("div", { className: "acc-setting acc-simport" },
    h("div", { className: "acc-setting-text" },
      h("div", { className: "acc-setting-label" }, tr("Importer l'historique étendu")),
      h("div", { className: "acc-sub" },
        tr("Demande-le à Spotify (Compte → Confidentialité → « Historique de streaming étendu »), puis importe les fichiers Streaming_History_Audio_*.json reçus. Seuls titres, artistes, albums, dates et durées sont gardés."),
        imported.length > 0 && " " + tr("{n} écoutes importées.", { n: fmtNum(imported.length) })),
      state?.msg && h("div", { className: "acc-simport-msg" }, state.msg)),
    h("div", { className: "acc-simport-actions" },
      h("label", { className: "acc-chip is-small" + (state?.busy ? " is-busy" : "") }, tr("Importer…"),
        h("input", { type: "file", accept: ".json,application/json", multiple: true, hidden: true, disabled: !!state?.busy, onChange: (e) => { onFiles([...e.target.files]); e.target.value = ""; } })),
      imported.length > 0 && h("button", { className: "acc-sort", onClick: async () => {
        if (!window.confirm(tr("Retirer les {n} écoutes importées ? Celles notées ici restent.", { n: fmtNum(imported.length) }))) return;
        await window.AccueilCore.statsRemove(imported.map((r) => r.k));
        setState({ msg: tr("Import retiré.") });
      } }, tr("Retirer l'import"))));
}

function StatsClear() {
  const { records } = useStatsRecords();
  return h("div", { className: "acc-setting" },
    h("div", { className: "acc-setting-text" },
      h("div", { className: "acc-setting-label" }, tr("Effacer les stats")),
      h("div", { className: "acc-sub" }, tr("Toutes les écoutes notées ici et importées, sur cet ordinateur."))),
    h("button", { className: "acc-sort", disabled: !records?.length, onClick: async () => {
      if (!window.confirm(tr("Effacer les {n} écoutes de tes stats ? C'est définitif.", { n: fmtNum(records.length) }))) return;
      await window.AccueilCore.statsRemove(records.map((r) => r.k));
      notify(tr("Stats effacées"));
    } }, tr("Effacer")));
}

const MAIN_TABS = [
  { id: "music", label: tr("Musique"), tabs: MUSIC_TABS, facet: "music-chip" },
  { id: "podcasts", label: tr("Podcasts & livres"), tabs: PODCAST_TABS, facet: "podcasts-chip" },
];

function Switch({ on, label, onChange }) {
  return h("button", { role: "switch", "aria-checked": on, "aria-label": label, className: "acc-switch" + (on ? " is-on" : ""), onClick: () => onChange(!on) },
    h("span", { className: "acc-switch-knob" }));
}

// Langue : accueil:lang, lue au chargement de la page (LANG) ; la changer recharge l'interface.
const LANG_CHOICES = [{ id: "auto", label: tr("Comme Spotify") }, { id: "fr", label: "Français" }, { id: "en", label: "English" }];
function LanguageSetting() {
  let forced = null;
  try { forced = Spicetify.LocalStorage.get("accueil:lang"); } catch {}
  const value = forced === "fr" || forced === "en" ? forced : "auto";
  const choose = (id) => {
    if (id === value) return;
    Spicetify.LocalStorage.set("accueil:lang", id === "auto" ? "" : id);
    setTimeout(() => location.reload(), 150);
  };
  return h("div", { className: "acc-setting" },
    h("div", { className: "acc-setting-text" },
      h("div", { className: "acc-setting-label" }, tr("Langue")),
      h("div", { className: "acc-sub" }, tr("De l'accueil, des stats et des menus du thème. L'interface se recharge."))),
    h(Sorts, { options: LANG_CHOICES, value, onChange: choose }));
}

function SettingRow({ o, settings, set }) {
  return h("div", { className: "acc-setting" },
    h("div", { className: "acc-setting-text" },
      h("div", { className: "acc-setting-label" }, tr(o.label)),
      h("div", { className: "acc-sub" }, tr(o.desc))),
    h(Switch, { on: !!settings[o.key], label: tr(o.label), onChange: (v) => set({ [o.key]: v }) }));
}

function SettingsPanel({ onClose }) {
  const [settings, set] = useSettings();
  const group = (title, children) => h("div", { key: title, className: "acc-settings-group" }, h("h3", null, tr(title)), children);
  return h("div", { className: "acc-tidy acc-settings" },
    h("div", { className: "acc-tidy-head" },
      h("h2", null, tr("Paramètres")),
      h("button", { className: "acc-sort", onClick: onClose }, tr("Fermer"))),
    SETTINGS.map(({ section, items }) => group(section, items.map((o) => h(SettingRow, { key: o.key, o, settings, set })))),
    group("Stats d'écoute", [
      h(SettingRow, { key: "recordPlays", o: { key: "recordPlays", label: "Noter mes écoutes", desc: "Chaque titre écouté est noté sur cet ordinateur pour la page Stats. Désactivé : plus rien n'est noté, le déjà noté reste." }, settings, set }),
      h(StatsImport, { key: "import" }),
      h(StatsClear, { key: "clear" }),
    ]),
    group("Langue", h(LanguageSetting)));
}

const ChartIcon = () =>
  h("svg", { viewBox: "0 0 24 24", width: 16, height: 16, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" },
    h("path", { d: "M5 20V11M12 20V4M19 20v-6" }));
const WandIcon = () =>
  h("svg", { viewBox: "0 0 24 24", width: 14, height: 14, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" },
    h("path", { d: "M4 20L15 9M14 4v2M19 9h2M17.5 5.5l1.5-1.5M18 14v2M9 4v1" }));
const SettingsIcon = () =>
  h("svg", { viewBox: "0 0 24 24", width: 16, height: 16, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" },
    h("path", { d: "M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" }),
    h("circle", { cx: 15, cy: 6, r: 2 }), h("circle", { cx: 9, cy: 12, r: 2 }), h("circle", { cx: 17, cy: 18, r: 2 }));

// nibify: the tab you were on, kept while Spotify runs. Spotify draws the view afresh each time you come back to it
// (from an album, a playlist, the sleeve), which put you back on My playlists.
// (also in sessionStorage, should Spotify load the app's code again)
const nibTabs = (() => {
  const first = { main: "music", sub: { music: "playlists", podcasts: "episodes" }, period: "week" };
  try {
    const kept = { ...first, ...JSON.parse(sessionStorage.getItem("nibify:accueil-tabs") || "{}") };
    // (only tabs that still exist)
    const ok = MAIN_TABS.every((m) => m.tabs.some((t) => t.id === kept.sub?.[m.id])) && MAIN_TABS.some((m) => m.id === kept.main);
    return ok ? kept : first;
  } catch { return first; }
})();

// nibify: the library's Albums row opens the view on My albums (#15): asked once, in sessionStorage
// (nibify:accueil-open) for a view about to be drawn, or by the window event nibify:accueil-open for one already open
function nibAsked() {
  let asked = null;
  try { asked = sessionStorage.getItem("nibify:accueil-open"); sessionStorage.removeItem("nibify:accueil-open"); } catch {}
  const music = MAIN_TABS.find((m) => m.id === "music");
  if (!asked || !music.tabs.some((t) => t.id === asked)) return false;
  Object.assign(nibTabs, { main: "music", sub: { ...nibTabs.sub, music: asked } });
  return true;
}

// nibify: runs `read` on the latest scroll, right after the browser has laid the page out for that frame (when it tells of
// sizes), when where it is scrolled is known. Asked any other time while the page changes (a record opening), the
// browser lays it all out just to answer.
function nibOnScroll(read) {
  let last = null;
  const scrolled = (e) => {
    const waiting = last;
    last = e;
    if (!waiting) laid.observe(document.body);
  };
  const laid = new ResizeObserver(() => {
    laid.disconnect();
    const now = last;
    last = null;
    if (now) read(now);
  });
  document.addEventListener("scroll", scrolled, { capture: true, passive: true });
  return () => { laid.disconnect(); document.removeEventListener("scroll", scrolled, { capture: true }); };
}

// nibify: an artist's discography and Stats lie over the 2D view, which stays as it is behind them, only not shown:
// going back shows it again just as you left it (scrolled there, its drop-down open, no cover loaded again), where it
// was drawn anew before. `away`: the page over it, or null. Returns the view's props.
function nibKeep(away) {
  const view = useRef(null);
  const seen = useRef(false);
  const left = useRef(null);
  if (!away) seen.current = true;
  useEffect(() => {
    // (where it's scrolled, noted as it scrolls: by the time the page changes, Spotify may have put it back at the top)
    const note = (e) => {
      if (view.current?.isConnected && view.current.offsetParent !== null && e.target?.contains?.(view.current)) left.current = { el: e.target, top: e.target.scrollTop };
    };
    return nibOnScroll(note);
  }, []);
  const was = useRef(away);
  const back = useRef(false);
  if (was.current && !away) back.current = true;
  useLayoutEffect(() => {
    if (was.current === away) return;
    was.current = away;
    const at = left.current;
    if (!at?.el.isConnected) return;
    if (away) { at.el.scrollTop = 0; return; }
    const put = () => { if (at.el.isConnected) at.el.scrollTop = at.top; };
    put();
    // (and again once Spotify has done its own scrolling)
    const next = requestAnimationFrame(put);
    return () => cancelAnimationFrame(next);
  }, [away]);
  return { shown: seen.current, left, props: { ref: view, className: "nib-home-kept" + (back.current ? " nib-back" : ""), style: away ? { display: "none" } : undefined } };
}

// nibify: back from one of Spotify's own pages (an album, an artist) you stand where you were. The view is drawn anew
// then, its covers a moment later, too late for Spotify's own scrolling. Only on the way back (the same entry in
// Spotify's history), never over your own scrolling, and given up after a few seconds.
const NIB_PLACE = "nibify:accueil-place";
function useNibPlace(view, tab) {
  const on = useRef(tab);
  on.current = tab;
  // (before it's drawn: it showed at the top for a moment first)
  useLayoutEffect(() => {
    const H = Spicetify.Platform.History;
    let place = null;
    const note = (e) => {
      if (e.target?.contains?.(view.current) && view.current.offsetParent !== null && H.location.pathname === "/accueil") place = { tab: on.current, top: e.target.scrollTop, key: H.location.key };
    };
    const unheard = nibOnScroll(note);
    let had = null;
    try { had = JSON.parse(sessionStorage.getItem(NIB_PLACE)); sessionStorage.removeItem(NIB_PLACE); } catch {}
    const back = had && had.tab === tab && had.top > 0 && (had.key ? had.key === H.location.key : H.action === "POP");
    const own = ["wheel", "pointerdown", "keydown", "touchstart"];
    let frame, held = 0;
    const until = performance.now() + 4000;
    const stop = () => { cancelAnimationFrame(frame); own.forEach((n) => window.removeEventListener(n, stop, { capture: true })); };
    const put = () => {
      let el = view.current?.parentElement;
      while (el && !/auto|scroll/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
      if (el && el.scrollHeight - el.clientHeight >= had.top - 1) {
        // (there for a few frames, since Spotify scrolls to the top or its own place in the first of them)
        if (Math.abs(el.scrollTop - had.top) > 1) el.scrollTop = had.top;
        held++;
      }
      if (held > 4 || performance.now() > until) stop(); else frame = requestAnimationFrame(put);
    };
    if (back) { own.forEach((n) => window.addEventListener(n, stop, { capture: true, passive: true })); put(); }
    return () => {
      stop();
      unheard();
      if (place) try { sessionStorage.setItem(NIB_PLACE, JSON.stringify(place)); } catch {}
    };
  }, []);
}

// nibify: songs or an album dragged in another tab: held over « My playlists » for a moment, it opens, so they can be
// dropped on one; let go, you're back in the tab you came from. The tabs scrolled out of sight, a place to hold them
// over shows at the foot of the view. `open` and `back` change the tab; `away`: it's another tab than My playlists.
const NIB_HOLD = 450;
function useNibHold({ away, open, back }) {
  const nav = useRef(null);
  const now = useRef({});
  now.current = { away, open, back };
  const [held, setHeld] = useState(false);
  const [foot, setFoot] = useState(null);
  const timer = useRef(0);
  const sprung = useRef(false);
  const top = useRef(0);
  const holding = useRef(false);
  const leave = () => { clearTimeout(timer.current); holding.current = false; setHeld(false); };
  // changes the tab, scrolled to `to` once it's tall enough; how far down it was
  const go = (change, to) => {
    let el = nav.current?.parentElement;
    while (el && !/auto|scroll/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    const was = el?.scrollTop ?? 0;
    // (nibify's drop-down in the tab goes with it, and comes back with it: src/twod/drop.ts)
    const tell = (detail) => window.dispatchEvent(new CustomEvent("nibify:spring", { detail }));
    const back = to === null;
    if (back) to = top.current; else tell("out");
    change();
    const until = performance.now() + 1500;
    const put = () => {
      if (!el) return;
      if (el.scrollHeight - el.clientHeight >= to - 1) el.scrollTop = to;
      else if (performance.now() < until) requestAnimationFrame(put);
    };
    // (told once the tab has changed: a playlist can be in both)
    requestAnimationFrame(() => { if (back) tell("back"); put(); if (!back && nibLifted) window.dispatchEvent(new Event("nibify:lifted")); });
    return was;
  };
  useEffect(() => {
    let after = 0;
    // (you go on here, pressing or scrolling something: you stay. Undo aside)
    const busy = (e) => {
      if (e.target?.closest?.(".nib-undo")) return;
      sprung.current = false;
      wait(false);
    };
    const wait = (on) => {
      clearTimeout(after);
      for (const n of ["pointerdown", "wheel"]) window[on ? "addEventListener" : "removeEventListener"](n, busy, { capture: true, passive: true });
      if (on) after = setTimeout(() => { wait(false); if (sprung.current) go(now.current.back, null); sprung.current = false; }, 900);
    };
    const read = (e) => {
      wait(false);
      leave();
      setFoot(null);
      if (!e.detail) {
        // (a moment, to see it land)
        if (sprung.current) wait(true);
        return;
      }
      if (!now.current.away || !nav.current) return;
      const r = nav.current.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const view = !(at && nav.current.contains(at)) && document.querySelector(".Root__main-view")?.getBoundingClientRect();
      if (view) setFoot({ left: view.left + view.width / 2, bottom: window.innerHeight - view.bottom + 24 });
    };
    window.addEventListener("nibify:adding", read);
    return () => { wait(false); clearTimeout(timer.current); window.removeEventListener("nibify:adding", read); };
  }, []);
  const begin = () => {
    if (holding.current || !document.body.classList.contains("nib-adding")) return;
    holding.current = true;
    clearTimeout(timer.current);
    setHeld(true);
    timer.current = setTimeout(() => { leave(); setFoot(null); sprung.current = true; top.current = go(now.current.open, 0); }, NIB_HOLD);
  };
  const hold = away ? {
    onDragEnter: begin,
    // (brought here so fast that it wasn't known yet what's dragged)
    onDragOver: begin,
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) leave(); },
  } : {};
  const place = foot && away && Spicetify.ReactDOM?.createPortal?.(
    h("div", { className: "nib-to-lists" + (held ? " is-held" : ""), style: foot, ...hold }, tr("Mes playlists"), h("small", null, tr("Maintiens ici pour les ouvrir"))), document.body);
  return { nav, held, hold, place, stay: () => { sprung.current = false; } };
}

// nibify: podcasts and audiobooks have an address of their own, /accueil/podcasts, opened by their button in Spotify's top
// bar (src/podcasts.ts); the big Music and Podcasts tabs are gone. Under a page lying over the view it stays which it was.
const NIB_PODCASTS = "/accueil/podcasts";
function useNibMain(path) {
  const was = useRef("music");
  if (path === "/accueil") was.current = "music";
  else if (path.startsWith(NIB_PODCASTS)) was.current = "podcasts";
  return was.current;
}

function AccueilApp() {
  nibAsked();
  const path = usePath();
  const main = useNibMain(path);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sub, setSub] = useState(nibTabs.sub);
  const [period, setPeriod] = useState(nibTabs.period);
  useEffect(() => {
    const ask = () => { if (nibAsked()) setSub(nibTabs.sub); };
    window.addEventListener("nibify:accueil-open", ask);
    return () => window.removeEventListener("nibify:accueil-open", ask);
  }, []);
  useEffect(() => {
    Object.assign(nibTabs, { main, sub, period });
    try { sessionStorage.setItem("nibify:accueil-tabs", JSON.stringify(nibTabs)); } catch {}
  }, [main, sub, period]);
  const mainTab = MAIN_TABS.find((m) => m.id === main);
  const tabs = mainTab.tabs;
  const tab = tabs.find((t) => t.id === sub[main]);
  useEffect(() => { fetchHome("music-chip").catch(() => {}); }, []);
  const later = useLater();
  const from = useRef(null);
  const spring = useNibHold({
    away: main !== "music" || tab.id !== "playlists" || path !== "/accueil",
    open: () => {
      // (from a page over the tabs, a discography or Stats: out of it, and into it again afterwards)
      const page = path === "/accueil" ? null : path;
      from.current = { sub, page, left: kept.left.current };
      setSub({ ...sub, music: "playlists" });
      if (page) Spicetify.Platform.History.push("/accueil");
    },
    back: () => {
      if (!from.current) return;
      setSub(from.current.sub);
      if (from.current.page && Spicetify.Platform.History.location.pathname === "/accueil") {
        Spicetify.Platform.History.goBack();
        // (the tabs under it are where they were too, once it lies over them again)
        const { left } = from.current;
        setTimeout(() => { if (left) kept.left.current = left; }, 300);
      }
    },
  });

  const disco = path.match(/^\/accueil\/discographie\/([A-Za-z0-9]+)/);
  // nibify: the page over the 2D view, if any; the view itself is kept behind it (nibKeep)
  const statsOpen = path.startsWith("/accueil/stats");
  const kept = nibKeep(disco ? disco[1] : statsOpen ? "stats" : null);
  useNibPlace(kept.props.ref, main + "/" + sub[main]);
  let over = null;
  if (disco) {
    over = h(React.Fragment, { key: "disco" },
      h("button", { className: "acc-link acc-back", onClick: () => Spicetify.Platform.History.goBack() }, tr("← Retour")),
      h(Discography, { key: disco[1], id: disco[1] }));
  }

  // Page Stats (/accueil/stats), ouverte par le bouton à côté de Paramètres.
  if (statsOpen) {
    over = h(React.Fragment, { key: "stats" },
      h("button", { className: "acc-link acc-back", onClick: () => Spicetify.Platform.History.push("/accueil") }, tr("← Accueil")),
      h("header", { className: "acc-header" }, h("h1", { className: "acc-page-title" }, tr("Stats"))),
      h("nav", { className: "acc-subnav" },
        STATS_PERIODS.map((t) => h("button", { key: t.id, className: "acc-chip" + (t.id === period ? " is-on" : ""), onClick: () => setPeriod(t.id) }, t.label)),
        h("span", { className: "acc-subnav-end" },
          h("button", { className: "acc-icon-btn" + (settingsOpen ? " is-on" : ""), title: tr("Paramètres"), "aria-label": tr("Paramètres"), onClick: () => setSettingsOpen(!settingsOpen) }, h(SettingsIcon)))),
      settingsOpen && h(SettingsPanel, { onClose: () => setSettingsOpen(false) }),
      h(StatsView, { period }));
  }

  let body;
  if (main === "music" && tab.id === "playlists") body = h(MyPlaylists);
  else if (main === "music" && tab.id === "later") body = h(Later);
  else if (main === "music" && tab.id === "albums") body = h(MyAlbums);
  else if (main === "podcasts" && tab.id === "books") body = h(Audiobooks);
  else body = h(HomeSections, { key: main + tab.id, facet: mainTab.facet, tab, tabs });

  return h("div", { className: "acc-page" },
    h("style", null, CSS),
    h(NibifyMenuHost),
    over,
    kept.shown && h("div", { key: "home", ...kept.props },
    h(HealthBanner),
    h(UpdateBanner),
    spring.place,
    // nibify: the tabs, the pins and Stats on one line (the pins stood above, beside the big Music and Podcasts)
    h("div", { className: "acc-subnav is-tabs", ref: spring.nav },
      h("nav", { className: "nib-tabs", "aria-label": tr(main === "music" ? "Musique" : "Podcasts & livres audio") },
        // « Plus tard » n'apparaît que si la liste contient quelque chose (ou si on est dessus).
        tabs.filter((t) => t.id !== "later" || later.length > 0 || t.id === tab.id).map((t) => h("button", { key: t.id, className: "acc-subtab" + (t.id === tab.id ? " is-on" : "") + (main === "music" && t.id === "playlists" && t.id !== tab.id ? " nib-hold" + (spring.held ? " is-held" : "") : ""),
            ...(main === "music" && t.id === "playlists" ? spring.hold : {}), onClick: () => { spring.stay(); if (t.id !== tab.id) nibShort(t.id); setSub({ ...sub, [main]: t.id }); } },
          t.label, t.id === "later" && later.length > 0 && h("span", { className: "acc-chip-n" }, later.length)))),
      h(PinnedHeroes, { main }),
      h("span", { className: "acc-subnav-end" },
        h("button", { className: "acc-icon-btn", title: tr("Stats"), "aria-label": tr("Stats"), onClick: () => Spicetify.Platform.History.push("/accueil/stats") }, h(ChartIcon)),
        h("button", { className: "acc-icon-btn" + (settingsOpen ? " is-on" : ""), title: tr("Paramètres"), "aria-label": tr("Paramètres"), onClick: () => setSettingsOpen(!settingsOpen) }, h(SettingsIcon)))),
    settingsOpen && !over && h(SettingsPanel, { onClose: () => setSettingsOpen(false) }),
    body));
}

function render() {
  return h(AccueilApp);
}

const CSS = `
/* En-tête collant de Spotify (bande colorée qui apparaît au défilement, vide sur cette page) :
   masqué tant que l'accueil est affiché — ce CSS disparaît avec la page. */
header[data-testid="topbar"] { display: none !important; }
.acc-page { --acc-green: #1ed760; --acc-text: #fff; --acc-sub: #b3b3b3; --acc-chip: color-mix(in srgb, var(--nib-ink, #fff) 7%, transparent); --acc-chip-hover: color-mix(in srgb, var(--nib-ink, #fff) 12%, transparent);
  padding: 24px clamp(16px, 2vw, 40px) 48px; color: var(--acc-text); }
/* Onglets à gauche, cartes épinglées à droite sur la même ligne ; les cartes rétrécissent, puis
   passent à la ligne entre elles (toujours à droite). Sous les onglets seulement en fenêtre étroite. */
.acc-header { display: flex; align-items: center; justify-content: space-between; gap: 24px; margin-bottom: 20px; }
@media (max-width: 1000px) { .acc-header { flex-wrap: wrap; } .acc-heroes { justify-content: flex-start; } }
.acc-main-tabs { display: flex; gap: 28px; flex: none; white-space: nowrap; }
.acc-main-tab { background: none; border: 0; padding: 4px 0; color: var(--acc-sub); font-size: 2rem; font-weight: 700; letter-spacing: -.02em; cursor: pointer; border-bottom: 3px solid transparent; }
.acc-main-tab:hover { color: var(--acc-text); }
.acc-main-tab.is-on { color: var(--acc-text); border-bottom-color: var(--acc-green); }
.acc-liked { display: flex; align-items: center; gap: 14px; padding: 8px 10px 8px 8px; flex: 0 1 300px; min-width: 0; border-radius: 8px; background: var(--acc-chip); cursor: pointer; }
.acc-liked:hover { background: var(--acc-chip-hover); }
/* nibify: a row as tall as the box, whatever the picture: a cover that picks its own size (nibCover) counts as 150 px tall until told */
.acc-liked-art { width: 56px; height: 56px; flex: none; border-radius: 4px; overflow: hidden; display: grid; grid-template: 100% / 100%; place-items: center; background: linear-gradient(135deg, #450af5, #c4efd9); }
.acc-liked-text { flex: 1; min-width: 0; overflow: hidden; }
.acc-liked-text .acc-sub { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; }
.acc-liked-title { font-weight: 700; font-size: 1rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.acc-liked-text .acc-sub { -webkit-line-clamp: 1; }
.acc-round { width: 44px; height: 44px; flex: none; border-radius: 50%; border: 0; display: grid; place-items: center; background: var(--acc-green); color: #000; cursor: pointer; transition: transform .1s; }
.acc-round:hover { transform: scale(1.06); }
.acc-round.is-ghost { background: transparent; color: var(--acc-sub); }
.acc-round.is-ghost:hover { color: var(--acc-text); }
.acc-subnav { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 28px; }
/* Sous-onglets de l'accueil : texte souligné, pour les distinguer des chips de filtre. */
.acc-subnav.is-tabs { gap: 4px 24px; margin-bottom: 18px; border-bottom: 1px solid color-mix(in srgb, var(--nib-ink, #fff) 8%, transparent); }
.acc-subtab { display: inline-flex; align-items: baseline; gap: 6px; margin-bottom: -1px; padding: 10px 0; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--acc-sub); font: inherit; font-size: .9375rem; font-weight: 700; cursor: pointer; }
.acc-subtab:hover { color: var(--acc-text); }
.acc-subtab.is-on { color: var(--acc-text); border-bottom-color: var(--acc-green); }
.acc-subtab .acc-chip-n { margin-left: 0; font-weight: 400; }
.acc-subnav-end { margin-left: auto; display: flex; gap: 2px; }
.acc-icon-btn { width: 32px; height: 32px; border: 0; border-radius: 50%; display: grid; place-items: center; background: none; color: var(--acc-sub); cursor: pointer; }
.acc-icon-btn:hover { background: var(--acc-chip); color: var(--acc-text); }
.acc-icon-btn.is-on { color: var(--acc-text); background: var(--acc-chip-hover); }
.acc-page-title { font-size: 2rem; font-weight: 700; letter-spacing: -.02em; margin: 0; }
.acc-settings-group { margin-top: 18px; }
.acc-settings-group h3 { font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--acc-sub); margin: 0 0 4px 8px; }
.acc-shint { margin-top: 4px; }
/* ---------- stats ---------- */
.acc-stats { display: flex; flex-direction: column; gap: 20px; }
.acc-scard { padding: 18px 20px; border-radius: 10px; background: color-mix(in srgb, var(--nib-ink, #fff) 5%, transparent); border: 1px solid color-mix(in srgb, var(--nib-ink, #fff) 6%, transparent); min-width: 0; }
.acc-stats-top { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 20px; }
@media (max-width: 1100px) { .acc-stats-top { grid-template-columns: minmax(0, 1fr); } }
.acc-shero { padding: 24px 26px; border-radius: 10px; background: color-mix(in srgb, var(--nib-ink, #fff) 5%, transparent); border: 1px solid color-mix(in srgb, var(--nib-ink, #fff) 6%, transparent); display: flex; flex-direction: column; justify-content: space-between; gap: 22px; }
.acc-shero-value { font-size: clamp(2.6rem, 5vw, 4rem); font-weight: 800; letter-spacing: -.03em; line-height: 1; }
.acc-shero-label { margin-top: 10px; font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: var(--acc-sub); display: flex; flex-wrap: wrap; align-items: baseline; gap: 12px; }
.acc-shero-delta { text-transform: none; letter-spacing: 0; font-size: .8125rem; font-weight: 600; color: var(--acc-green); }
.acc-shero-delta.is-down { color: #f15e6c; }
.acc-shero-row { display: flex; flex-wrap: wrap; gap: 14px 36px; padding-top: 16px; border-top: 1px solid color-mix(in srgb, var(--nib-ink, #fff) 8%, transparent); }
.acc-shero-num { font-size: 1.5rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.acc-shero-small { font-size: .75rem; text-transform: uppercase; letter-spacing: .06em; color: var(--acc-sub); }
.acc-snums { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.acc-snum { display: flex; flex-direction: column; justify-content: center; }
.acc-snum-value { font-size: 1.9rem; font-weight: 800; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.acc-snum-label { font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; margin-top: 4px; }
.acc-snum-note { font-size: .75rem; margin-top: 2px; }
.acc-scols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.acc-scols.is-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.acc-scols.is-two > :only-child { grid-column: 1 / -1; }
@media (max-width: 1100px) { .acc-scols, .acc-scols.is-two { grid-template-columns: minmax(0, 1fr); } }
.acc-stop-head { display: flex; align-items: center; gap: 10px; font-size: 1.125rem; font-weight: 700; margin: 0 0 12px; }
.acc-stop-head svg { color: var(--acc-sub); }
.acc-stop-empty { padding: 6px 0; }
.acc-srow { display: flex; align-items: center; gap: 12px; padding: 6px 8px; margin: 0 -8px; border-radius: 6px; }
.acc-srow.is-link { cursor: pointer; }
.acc-srow:hover { background: var(--acc-chip); }
.acc-srow-rank { width: 18px; flex: none; text-align: center; font-weight: 700; color: var(--acc-sub); font-variant-numeric: tabular-nums; }
.acc-srow-rank.is-top { color: var(--acc-green); }
.acc-srow-img { position: relative; width: 44px; height: 44px; flex: none; border-radius: 4px; overflow: hidden; background: #282828; }
.acc-srow-img.is-round { border-radius: 50%; }
.acc-srow-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.acc-srow-play { position: absolute; inset: 0; border: 0; display: grid; place-items: center; background: rgba(0,0,0,.55); color: #fff; opacity: 0; cursor: pointer; }
.acc-srow:hover .acc-srow-play { opacity: 1; }
.acc-srow-play svg { width: 16px; height: 16px; }
.acc-srow-text { flex: 1; min-width: 0; }
.acc-srow-title { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.acc-srow-text .acc-sub { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.acc-srow-right { flex: none; text-align: right; font-size: .8125rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.acc-bars { display: flex; align-items: flex-end; gap: 3px; height: 120px; }
.acc-bar { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; }
.acc-bar-fill { border-radius: 3px 3px 0 0; background: var(--acc-green); opacity: .85; min-height: 0; }
.acc-bar:hover .acc-bar-fill { opacity: 1; }
.acc-bar-label { height: 16px; margin-top: 4px; font-size: .6875rem; color: var(--acc-sub); white-space: nowrap; overflow: visible; }
.acc-scard .acc-bars { height: 90px; }
.acc-sactivity .acc-bars { height: 140px; }
.acc-sstyle { margin-bottom: 12px; }
.acc-sstyle-head { display: flex; justify-content: space-between; gap: 10px; font-weight: 600; margin-bottom: 5px; font-size: .875rem; }
.acc-sstyle-track { height: 6px; border-radius: 3px; background: var(--acc-chip); overflow: hidden; }
.acc-sstyle-fill { height: 100%; border-radius: 3px; background: var(--acc-green); }
.acc-snote { margin-top: 6px; font-size: .75rem; }
.acc-sfacts { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
.acc-sfact { display: flex; justify-content: space-between; gap: 10px; font-size: .875rem; font-weight: 600; }
.acc-shabit-label { font-size: .75rem; text-transform: uppercase; letter-spacing: .06em; margin: 10px 0 6px; }
.acc-shabit-label ~ .acc-shabit-label { margin-top: 32px; }
.acc-simport-msg { margin-top: 6px; font-weight: 600; font-size: .875rem; }
.acc-simport-actions { display: flex; align-items: center; gap: 10px; flex: none; }
.acc-simport label.acc-chip { cursor: pointer; }
.acc-simport label.is-busy { opacity: .5; pointer-events: none; }
.acc-stats-intro h2 { margin: 0 0 6px; font-size: 1.25rem; }
.acc-stats-intro p { margin: 0; max-width: 720px; line-height: 1.5; }
.acc-stats-intro, .acc-stats-intro ~ .acc-scard { margin-bottom: 20px; }
.acc-sptops-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin-bottom: 14px; }
.acc-sptops-head .acc-stop-head { margin-bottom: 4px; }
.acc-sptops .acc-scols { gap: 28px; }
.acc-sptops-more { margin-top: 10px; }

.acc-setting { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 10px 8px; border-radius: 6px; }
.acc-setting:hover { background: var(--acc-chip); }
.acc-setting-text { min-width: 0; }
.acc-setting-label { font-weight: 600; font-size: .9375rem; }
.acc-switch { position: relative; width: 40px; height: 22px; flex: none; padding: 0; border: 0; border-radius: 999px; background: color-mix(in srgb, var(--nib-ink, #fff) 25%, transparent); cursor: pointer; transition: background .15s; }
.acc-switch.is-on { background: var(--acc-green); }
.acc-switch-knob { position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .15s; }
.acc-switch.is-on .acc-switch-knob { transform: translateX(18px); }
.acc-chip { border: 0; border-radius: 999px; padding: 8px 16px; background: var(--acc-chip); color: var(--acc-text); font-size: .875rem; cursor: pointer; }
.acc-chip:hover { background: var(--acc-chip-hover); }
.acc-chip.is-on { background: var(--acc-text); color: #000; }
.acc-chip.is-small { padding: 5px 12px; font-size: .8125rem; }
.acc-section { margin-bottom: 36px; }
.acc-section-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 14px; }
.acc-section-head h2 { font-size: 1.375rem; font-weight: 700; margin: 0; }
.acc-sorts { display: flex; gap: 6px; }
.acc-hint { color: var(--acc-sub); font-size: .8125rem; }
.acc-link { background: none; border: 0; color: var(--acc-sub); font-size: .8125rem; font-weight: 700; cursor: pointer; padding: 0; }
.acc-link:hover { color: var(--acc-text); text-decoration: underline; }
.acc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(164px, 1fr)); gap: 8px 4px; }
.acc-card { padding: 10px; border-radius: 6px; cursor: pointer; min-width: 0; }
.acc-card:hover { background: var(--acc-chip); }
.acc-cover { position: relative; aspect-ratio: 1; margin-bottom: 8px; border-radius: 6px; overflow: hidden; background: #282828; box-shadow: 0 8px 24px rgba(0,0,0,.35); }
.acc-cover.is-round { border-radius: 50%; }
.acc-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
.acc-ph { width: 100%; height: 100%; }
.acc-play { position: absolute; right: 8px; bottom: 8px; width: 44px; height: 44px; border-radius: 50%; border: 0; display: grid; place-items: center; background: var(--acc-green); color: #000; cursor: pointer; opacity: 0; transform: translateY(6px); transition: opacity .15s, transform .15s; box-shadow: 0 8px 16px rgba(0,0,0,.4); }
.acc-card:hover .acc-play, .acc-play:focus-visible { opacity: 1; transform: none; }
.acc-name { font-size: .9375rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.acc-sub { color: var(--acc-sub); font-size: .8125rem; margin-top: 2px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.acc-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 440px), 1fr)); gap: 40px clamp(32px, 4vw, 72px); align-items: start; }
.acc-col { min-width: 0; }
.acc-col-head { display: flex; align-items: baseline; gap: 8px; padding: 0 2px 10px; margin-bottom: 4px; border-bottom: 1px solid color-mix(in srgb, var(--nib-ink, #fff) 8%, transparent); }
.acc-col-head h2 { font-size: 1.125rem; font-weight: 700; margin: 0; }
.acc-count { color: var(--acc-sub); font-size: .8125rem; }
.acc-liked { position: relative; }
.acc-pin-x { position: absolute; top: 4px; left: 4px; width: 22px; height: 22px; border: 0; border-radius: 50%; background: rgba(0,0,0,.75); color: #fff; font-size: .95rem; line-height: 1; cursor: pointer; opacity: 0; transition: opacity .12s; z-index: 1; }
.acc-liked:hover .acc-pin-x, .acc-pin-x:focus-visible { opacity: 1; }
.acc-tidy { margin: 0 0 28px; padding: 18px 20px; border-radius: 10px; background: color-mix(in srgb, var(--nib-ink, #fff) 4%, transparent); border: 1px solid color-mix(in srgb, var(--nib-ink, #fff) 8%, transparent); }
.acc-tidy-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
.acc-tidy-head h2 { font-size: 1.125rem; font-weight: 700; margin: 0; }
.acc-tidy-group { margin-top: 14px; }
.acc-tidy-group h3 { font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--acc-sub); margin: 0 0 6px; }
.acc-tidy-row { display: flex; align-items: center; gap: 12px; padding: 6px 8px; border-radius: 6px; }
.acc-tidy-row:hover { background: var(--acc-chip); }
.acc-tidy-img { width: 40px; height: 40px; flex: none; border-radius: 4px; overflow: hidden; background: #282828; cursor: pointer; }
.acc-tidy-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.acc-tidy-text { flex: 1; min-width: 0; }
.acc-tidy-name { font-weight: 600; cursor: pointer; color: inherit; }
.acc-tidy-name:hover { text-decoration: underline; }
.acc-tidy-note { margin-top: 14px; }
.acc-refine { padding: 10px 8px 12px; border-radius: 6px; }
.acc-refine + .acc-refine { border-top: 1px solid color-mix(in srgb, var(--nib-ink, #fff) 6%, transparent); }
.acc-refine-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.acc-refine-name { flex: 0 1 260px; min-width: 140px; padding: 6px 10px; border-radius: 6px; border: 1px solid color-mix(in srgb, var(--nib-ink, #fff) 14%, transparent); background: var(--acc-chip); color: var(--acc-text); font: inherit; font-weight: 600; }
.acc-refine-name:focus { outline: none; border-color: var(--acc-green); }
.acc-refine-where { flex: 1; min-width: 120px; }
.acc-refine-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.acc-refine-pl { display: inline-flex; align-items: center; gap: 6px; max-width: 220px; padding: 3px 10px 3px 3px; border: 0; border-radius: 4px; background: var(--acc-chip); color: var(--acc-text); font-size: .8125rem; cursor: pointer; }
.acc-refine-pl:hover { background: var(--acc-chip-hover); }
.acc-refine-pl img, .acc-refine-noimg { width: 22px; height: 22px; flex: none; border-radius: 3px; object-fit: cover; background: #282828; }
.acc-refine-pl span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.acc-refine-pl.is-off { opacity: .4; text-decoration: line-through; }
.acc-slot { display: flex; align-items: center; gap: 14px; padding: 8px 10px 8px 8px; flex: 0 1 300px; min-width: 0; border-radius: 8px; border: 1.5px dashed color-mix(in srgb, var(--nib-ink, #fff) 22%, transparent); color: var(--acc-sub); cursor: help; }
.acc-slot.is-ready { border-color: var(--acc-green); color: var(--acc-text); }
.acc-slot.is-drop { border-style: solid; background: var(--acc-chip-hover); }
.acc-slot:hover { border-color: color-mix(in srgb, var(--nib-ink, #fff) 45%, transparent); color: var(--acc-text); }
.acc-slot-plus { width: 56px; height: 56px; flex: none; border-radius: 4px; display: grid; place-items: center; border: 1.5px dashed color-mix(in srgb, var(--nib-ink, #fff) 22%, transparent); font-size: 1.5rem; font-weight: 300; }
.acc-slot .acc-liked-title { color: inherit; }
.acc-update { background: rgba(30,215,96,.12); color: #c9f5da; }
.acc-update a { color: inherit; }
.acc-pin-hint { display: flex; align-items: center; max-width: 320px; padding: 10px 14px; border: 1px dashed color-mix(in srgb, var(--nib-ink, #fff) 20%, transparent); border-radius: 8px; color: var(--acc-sub); font-size: .8125rem; }
/* Une seule ligne, toujours : 3 cartes (2 épingles + Titres likés), qui rétrécissent au besoin. */
.acc-heroes { display: flex; gap: 12px; flex-wrap: nowrap; justify-content: flex-end; flex: 1 1 auto; min-width: 0; }
.acc-liked-art.is-season { background: linear-gradient(135deg, #b3541e, #f2c14e); overflow: hidden; }
.acc-liked-art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.acc-toolbar { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px 24px; margin-bottom: 18px; }
.acc-styles { display: flex; flex-wrap: wrap; gap: 6px; }
/* Ligne de filtres : menu Styles | Ambiances, séparateur, chips sur une ligne (+N pour le reste). */
.acc-chipbar { display: flex; align-items: flex-start; gap: 8px; flex: 1 1 auto; min-width: 0; }
.acc-chipbar > .acc-hint { align-self: center; }
.acc-chipbar-sep { flex: none; width: 1px; height: 18px; margin: 5px 2px 0; background: color-mix(in srgb, var(--nib-ink, #fff) 16%, transparent); }
.acc-fit { flex: 0 1 auto; min-width: 0; max-height: 28px; overflow: hidden; }
.acc-fit.is-open { max-height: none; }
.nib-chosen-first > * { order: 2; }
.nib-chosen-first > :first-child { order: 0; }
.nib-chosen-first > .is-on { order: 1; }
.acc-more-chip { flex: none; height: 28px; padding: 0 10px; border: 0; border-radius: 999px; background: none; color: var(--acc-sub); font: inherit; font-size: .8125rem; cursor: pointer; }
.acc-more-chip:hover { color: var(--acc-text); background: var(--acc-chip); }
.acc-more-chip.is-on { background: var(--acc-text); color: #000; }
.acc-dd { position: relative; flex: none; }
.acc-toolbar-end { display: flex; align-items: center; gap: 8px; flex: none; }
.acc-pick { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 50%; background: var(--acc-chip); color: var(--acc-sub); cursor: pointer; }
.acc-pick:hover { background: var(--acc-chip-hover); color: var(--acc-text); }
.acc-pick svg { transition: transform .35s cubic-bezier(.3, 1.4, .5, 1); }
.acc-pick:hover svg { transform: rotate(18deg); }
.acc-pick:active svg { transform: rotate(-60deg) scale(.9); transition-duration: .08s; }
@media (prefers-reduced-motion: reduce) { .acc-pick svg { transition: none; } }
.acc-search { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: 14px; background: var(--acc-chip); color: var(--acc-sub); cursor: text; }
.acc-search:hover, .acc-search:focus-within, .acc-search.is-on { background: var(--acc-chip-hover); color: var(--acc-text); }
.acc-search input { width: 120px; border: 0; outline: 0; padding: 0; background: none; color: var(--acc-text); font: inherit; font-size: .8125rem; transition: width .2s; }
.acc-search:focus-within input, .acc-search.is-on input { width: 180px; }
.acc-search input::placeholder { color: var(--acc-sub); }
.acc-search input::-webkit-search-cancel-button { display: none; }
.acc-dd-btn { display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 6px; border: 0; border-radius: 4px; background: none; color: var(--acc-sub); font: inherit; font-size: .8125rem; white-space: nowrap; cursor: pointer; }
.acc-dd-btn:hover, .acc-dd-btn[aria-expanded="true"] { color: var(--acc-text); }
.acc-axis { display: inline-flex; flex: none; height: 28px; box-sizing: border-box; padding: 2px; border-radius: 999px; background: var(--acc-chip); }
.acc-axis-opt { border: 0; border-radius: 999px; padding: 0 10px; background: none; color: var(--acc-sub); font: inherit; font-size: .75rem; font-weight: 700; cursor: pointer; }
.acc-axis-opt:hover { color: var(--acc-text); }
.acc-axis-opt.is-on { background: color-mix(in srgb, var(--nib-ink, #fff) 16%, transparent); color: var(--acc-text); }
.acc-dd-menu { position: absolute; top: calc(100% + 6px); left: 0; z-index: 20; min-width: 200px; padding: 4px; border-radius: 6px; background: #282828; box-shadow: 0 16px 24px rgba(0,0,0,.3), 0 6px 8px rgba(0,0,0,.2); }
.acc-dd.is-sort .acc-dd-menu { left: auto; right: 0; }
.acc-dd-opt { display: flex; align-items: center; justify-content: space-between; gap: 16px; width: 100%; padding: 10px 12px; border: 0; border-radius: 2px; background: none; color: color-mix(in srgb, var(--nib-ink, #fff) 90%, transparent); font: inherit; font-size: .875rem; text-align: left; white-space: nowrap; cursor: pointer; }
.acc-dd-opt:hover { background: color-mix(in srgb, var(--nib-ink, #fff) 10%, transparent); }
.acc-dd-opt.is-on { color: var(--acc-green); }
.acc-col-action { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; padding: 0; border: 0; background: none; color: var(--acc-sub); font: inherit; font-size: .8125rem; cursor: pointer; }
.acc-col-action:hover, .acc-col-action.is-on { color: var(--acc-text); }
.acc-schip { display: inline-flex; align-items: center; height: 28px; border: 0; border-radius: 999px; background: var(--acc-chip); color: var(--acc-text); font-size: .8125rem; padding: 0; cursor: pointer; }
button.acc-schip { padding: 5px 12px; }
.acc-schip:hover { background: var(--acc-chip-hover); }
.acc-schip.is-on { background: var(--acc-text); color: #000; }
.acc-subs { margin: -4px 0 18px; }
.acc-schip.is-sub { background: transparent; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--nib-ink, #fff) 16%, transparent); }
.acc-schip.is-sub:hover { background: var(--acc-chip); }
.acc-schip.is-sub.is-on { background: var(--acc-text); box-shadow: none; }
.acc-schip-label { background: none; border: 0; color: inherit; font: inherit; padding: 5px 12px 5px 6px; cursor: pointer; }
.acc-schip-label:first-child { padding-left: 12px; }
.acc-chip-n { margin-left: 6px; color: var(--acc-sub); font-variant-numeric: tabular-nums; }
.acc-schip.is-on .acc-chip-n { color: rgba(0,0,0,.55); }
.acc-schip-play { width: 22px; height: 22px; margin-left: 3px; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: var(--acc-sub); cursor: pointer; font-size: .7rem; }
.acc-schip-play svg { width: 11px; height: 11px; }
.acc-schip:hover .acc-schip-play, .acc-schip-play:focus-visible { background: var(--acc-green); color: #000; }
.acc-schip.is-on .acc-schip-play { color: #000; }
.acc-schip-play:disabled { opacity: .5; cursor: default; }
.acc-sort { background: none; border: 0; padding: 4px 8px; color: var(--acc-sub); font-size: .8125rem; cursor: pointer; border-radius: 4px; }
.acc-sort:hover { color: var(--acc-text); }
.acc-sort.is-on { color: var(--acc-text); font-weight: 700; }
.acc-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 16px 12px; padding: 6px 2px 0; }
.acc-tile { min-width: 0; cursor: pointer; }
.acc-tile-img { position: relative; aspect-ratio: 1; border-radius: 6px; overflow: hidden; background: #282828; box-shadow: 0 4px 12px rgba(0,0,0,.3); }
.acc-tile-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
.acc-tile:hover .acc-tile-img img { filter: brightness(.7); }
.acc-tile-n { position: absolute; left: 5px; bottom: 5px; min-width: 18px; padding: 1px 6px; border-radius: 999px; background: rgba(0,0,0,.75); color: #fff; font-size: .6875rem; font-weight: 700; text-align: center; font-variant-numeric: tabular-nums; }
.acc-tile-play { position: absolute; right: 6px; bottom: 6px; width: 32px; height: 32px; border: 0; border-radius: 50%; display: grid; place-items: center; background: var(--acc-green); color: #000; opacity: 0; transform: translateY(3px); transition: opacity .12s, transform .12s; cursor: pointer; }
.acc-tile-play svg { width: 14px; height: 14px; }
.acc-tile:hover .acc-tile-play, .acc-tile-play:focus-visible { opacity: 1; transform: none; }
.acc-tile-name { margin-top: 7px; font-size: .8125rem; font-weight: 600; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.acc-note { margin: -8px 0 16px; }
.acc-card.is-played .acc-cover img { opacity: .55; }
.acc-badge { position: absolute; left: 8px; top: 8px; padding: 2px 8px; border-radius: 999px; background: rgba(0,0,0,.75); color: #fff; font-size: .6875rem; font-weight: 700; }
.acc-remove { position: absolute; right: 6px; top: 6px; width: 26px; height: 26px; border: 0; border-radius: 50%; background: rgba(0,0,0,.7); color: #fff; font-size: 1rem; line-height: 1; cursor: pointer; opacity: 0; transition: opacity .12s; }
.acc-card:hover .acc-remove, .acc-remove:focus-visible { opacity: 1; }
.acc-back { display: inline-block; margin-bottom: 18px; font-size: .875rem; }
.acc-disco-head.is-empty { display: none; }
.acc-disco-head:not(.is-empty) { display: flex; align-items: center; gap: 20px; margin-bottom: 24px; }
.acc-disco-avatar { width: 112px; height: 112px; border-radius: 50%; object-fit: cover; box-shadow: 0 8px 24px rgba(0,0,0,.4); }
.acc-disco-kicker { font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: var(--acc-sub); }
.acc-disco-name { font-size: clamp(2rem, 4vw, 3.5rem); font-weight: 800; letter-spacing: -.02em; margin: 2px 0 6px; }
.acc-empty { color: var(--acc-sub); padding: 40px 0; }
.acc-liked[draggable="true"] { cursor: grab; }
.acc-liked.is-dragging { opacity: .4; }
.acc-liked.is-drop-before { box-shadow: inset 3px 0 0 var(--acc-green); }
.acc-liked.is-drop-after { box-shadow: inset -3px 0 0 var(--acc-green); }
.acc-liked.is-drop { background: var(--acc-chip-hover); box-shadow: inset 0 0 0 2px var(--acc-green); }
.acc-tile.is-drop .acc-tile-img::after { content: ""; position: absolute; inset: 0; border: 3px solid var(--acc-green); border-radius: inherit; pointer-events: none; }
.acc-tile.is-drop .acc-tile-img img { filter: brightness(.6); }
.acc-alert { margin-bottom: 20px; padding: 12px 16px; border-radius: 8px; background: rgba(245,158,11,.14); color: #fcd9a0; font-size: .875rem; line-height: 1.45; }
.acc-alert a { color: inherit; text-decoration: underline; }
.acc-more { display: flex; justify-content: center; margin-top: 16px; }
`;
