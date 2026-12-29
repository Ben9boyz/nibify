// What plays between songs and isn't one: the DJ talking, an advert. It has no length, no album and no words to show, and
// the DJ's picture can't be read for its colours.
type On = { uri: string; artists: readonly { name: string }[] };

export const isTalk = (t: On | null | undefined): boolean => !!t && /^spotify:(?!track:|local:|episode:|chapter:)/.test(t.uri);
export const isDj = (t: On | null | undefined): boolean => isTalk(t) && /^DJ\b/.test(t!.artists[0]?.name ?? '');
