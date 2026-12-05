// Making a new mix, from anywhere (the sidebar's +, the Mixes page, "Add to mix ▸ New mix"): it opens with its
// name ready to type over.
import type { Mix, QueueItem } from '@shared/types'
import { addToMix, createMix } from './library.svelte'
import { go } from './nav.svelte'
import { say } from './toast.svelte'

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

/** Burning the queue to a CD: how far it has come (null when not burning). */
export const burning = $state({ done: 0, of: 0, active: false })

/** Burn to CD: the queue, in order, becomes a new mix ("Burned 5 Dec"), which then opens with its name ready to
 *  change. The queue itself stays as it was. */
export async function burn(items: QueueItem[]): Promise<boolean> {
  if (burning.active || items.length === 0) return false
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(Date.now())
  Object.assign(burning, { done: 0, of: items.length, active: true })
  try {
    const made = await createMix(`Burned ${day}`)
    if (typeof made === 'string') {
      say(made)
      return false
    }
    for (const item of items) {
      const error = await addToMix(made.uri, item.uri)
      if (error) {
        say(error)
        return false
      }
      burning.done += 1
    }
    say(`Burned ${items.length} songs to ${made.name}`)
    naming.uri = made.uri
    go({ kind: 'mix', id: made.id })
    return true
  } finally {
    burning.active = false
  }
}
