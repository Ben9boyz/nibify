// A short note at the bottom of the window ("Link copied"), read out to screen readers too.
export const toast = $state({ text: '' })

let timer: ReturnType<typeof setTimeout> | undefined
export function say(text: string): void {
  toast.text = text
  clearTimeout(timer)
  timer = setTimeout(() => (toast.text = ''), 2600)
}
