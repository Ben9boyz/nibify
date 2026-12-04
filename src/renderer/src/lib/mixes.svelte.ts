// Making a new mix, from anywhere (the sidebar's +, the Mixes page, "Add to mix ▸ New mix"): it opens with its
// name ready to type over.
import type { Mix } from '@shared/types'
import { createMix } from './library.svelte'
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
