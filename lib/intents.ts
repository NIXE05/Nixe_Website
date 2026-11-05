/**
 * The one list of reasons a visitor can give for writing in. Server-safe (no
 * "use client"), because the contact API route validates against it as well
 * as the form rendering it. Add an entry here and the <select>, the client
 * helpers in lib/intent.ts and the server whitelist all follow.
 */
export const INTENTS = [
  { value: "consultation", label: "Consultation" },
  { value: "cybersecurity", label: "Cybersecurity" },
  { value: "ai", label: "AI Consulting" },
  { value: "applications", label: "Applications" },
  { value: "websites", label: "Websites" },
  { value: "regia", label: "Regia Demo" },
  { value: "pico", label: "Pico Support" },
  { value: "other", label: "Other" },
] as const;

export type IntentValue = (typeof INTENTS)[number]["value"];

export const INTENT_VALUES: readonly IntentValue[] = INTENTS.map((i) => i.value);

export function intentLabel(value: string): string {
  return INTENTS.find((i) => i.value === value)?.label ?? "Enquiry";
}
