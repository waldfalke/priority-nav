import { en } from "./en"
import { es } from "./es"
import { ru } from "./ru"
import { de } from "./de"
import { ar } from "./ar"
import { zh } from "./zh"

const content = { en, ru, de, ar, "zh-CN": zh, es }
export type Locale = keyof typeof content
export const languages: Record<Locale, string> = {
  en: "English", ru: "Русский", de: "Deutsch", ar: "العربية", "zh-CN": "简体中文", es: "Español",
}

const requested = new URLSearchParams(location.search).get("lang")
export const locale: Locale = requested === "zh" ? "zh-CN"
  : requested && Object.hasOwn(content, requested) ? requested as Locale : "en"
export const copy = content[locale]
export const direction = locale === "ar" ? "rtl" : "ltr"

export function applyDocumentLanguage() {
  document.documentElement.lang = locale
  document.documentElement.dir = direction
  document.title = "Priority Nav · " + copy.home
}

export function linkWithLanguage(href: string) {
  const url = new URL(href, location.href)
  if (locale !== "en") url.searchParams.set("lang", locale)
  return url.href
}
