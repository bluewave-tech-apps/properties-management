import i18n from './config'

/** Accepts any namespace-branded react-i18next `t` function. */
type AnyTFunction = (...args: never[]) => unknown

/**
 * Translate a Zod/form validation message when it is a `validation:*` key.
 * Falls back cleanly to the raw message for unmapped errors.
 */
export function translateValidationMessage(
  message: string | undefined,
  t?: AnyTFunction,
): string | undefined {
  if (!message) return undefined
  if (message.startsWith('validation:')) {
    const key = message.slice('validation:'.length)
    if (t) {
      return String((t as (k: string, opts?: { ns: string }) => unknown)(key, { ns: 'validation' }))
    }
    const tValidation = i18n.getFixedT(i18n.language || 'ar', 'validation')
    return String(tValidation(key as never, { defaultValue: message }))
  }
  return message
}
