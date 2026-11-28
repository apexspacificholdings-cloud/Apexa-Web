/**
 * Copies text to the system clipboard across both HTTPS and non-secure HTTP environments.
 * Modern browsers restrict navigator.clipboard to Secure Contexts (HTTPS/localhost).
 * In HTTP environments (such as staging IP addresses), this helper gracefully falls back
 * to standard document.execCommand('copy') without throwing any runtime errors.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === 'undefined') return false

  // 1. Try modern navigator.clipboard if available in current security context
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to legacy fallback
    }
  }

  // 2. Cross-browser fallback for HTTP and older web engines
  try {
    const textArea = document.createElement('textarea')
    textArea.value = text
    textArea.setAttribute('readonly', '')
    textArea.style.position = 'fixed'
    textArea.style.left = '-999999px'
    textArea.style.top = '-999999px'
    textArea.style.opacity = '0'
    document.body.appendChild(textArea)
    textArea.focus()
    textArea.select()
    const success = document.execCommand('copy')
    document.body.removeChild(textArea)
    return success
  } catch (err) {
    console.warn('Fallback clipboard copy failed:', err)
    return false
  }
}
