// Making a new mix, from anywhere (the sidebar's +, the Mixes page, "Add to mix ▸ New mix"): it opens with its
// name ready to type over. Putting songs on a mix (menu, drop) and burning the queue to one.
import type { Mix, QueueItem } from '@shared/types'
import { addSongsToMix, createMix, library } from './library.svelte'
import { go } from './nav.svelte'
import { say } from './toast.svelte'
import { freshName, songsLabel } from './format'

/** the mix whose name should open for editing when its page shows */
export const naming = $state({ uri: null as string | null })

export async function newMix(): Promise<Mix | null> {
  const made = await createMix('New mix')
  if (typeof made === 'string') {
    say(made)
    return null
  }
  naming.uri = made.uri
  go({ kind: 'mix', id: made.id })
  return made
}

/** When only some songs went on: how many, and niben's own words for why not. */
const partly = (added: number, of: number, mixName: string, error: string): string =>
  of === 1 ? error : `${added === 0 ? 'Nothing went' : `Only ${added} of ${of} songs went`} on ${mixName}. ${error}`

/** Put songs (in order) on a mix, and say how it went. */
export async function putOnMix(mix: { uri: string; name: string }, songs: readonly QueueItem[]): Promise<void> {
  if (songs.length === 0) return
  const { added, error } = await addSongsToMix(mix.uri, songs.map((s) => s.uri))
  say(error ? partly(added, songs.length, mix.name, error) : `${songsLabel(songs)} added to ${mix.name}`)
}

/** Burning the queue to a CD: how far it has come. */
export const burning = $state({ done: 0, of: 0, active: false })

/** Burn to CD: the songs waiting in the queue, in order, become a new mix ("Burned 5 Dec", or "Burned 5 Dec (2)"
 *  for a second one that day), which then opens with its name ready to change. The queue itself stays as it was.
 *  If Spotify stops taking songs partway, the mix still opens, and the message says how many are on it.
 *  Returns whether a mix was made (and opened). */
export async function burn(items: QueueItem[]): Promise<boolean> {
  if (burning.active || items.length === 0) return false
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(Date.now())
  const name = freshName(`Burned ${day}`, (library.mixes ?? []).map((m) => m.name))
  Object.assign(burning, { done: 0, of: items.length, active: true })
  try {
    const made = await createMix(name)
    if (typeof made === 'string') {
      say(made)
      return false
    }
    const { added, error } = await addSongsToMix(
      made.uri,
      items.map((i) => i.uri),
      (n) => (burning.done = n),
    )
    say(error ? partly(added, items.length, made.name, error) : `Burned ${items.length} songs to ${made.name}`)
    naming.uri = made.uri
    go({ kind: 'mix', id: made.id })
    return true
  } finally {
    burning.active = false
  }
}
