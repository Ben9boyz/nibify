// The songs a playlist has more than once: the very same one, or the same title by the same artist (the single and the
// album's). A live or remastered one says so in its title, and is another song.

interface Song {
  uri: string;
  name: string;
  artists: { name: string }[];
}

/** those songs, every copy, each beside its others in the playlist's order; and how many different songs they are */
export function doubles<S extends Song>(songs: readonly S[]): { songs: S[]; count: number } {
  const groups = new Map<string, S[]>();
  const byUri = new Map<string, S[]>();
  for (const s of songs) {
    // (a song Spotify gives no name or artist for is only the same as itself)
    const said = s.name && s.artists[0]?.name ? `${s.name}\n${s.artists[0].name}`.toLocaleLowerCase() : s.uri;
    const group = byUri.get(s.uri) ?? groups.get(said) ?? [];
    group.push(s);
    byUri.set(s.uri, group);
    if (!groups.has(said)) groups.set(said, group);
  }
  const more = [...new Set(groups.values())].filter((g) => g.length > 1);
  return { songs: more.flat(), count: more.length };
}
