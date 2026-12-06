import type { FormLocale } from "./validation";

type Kind = "validation" | "unauthenticated" | "forbidden" | "notFound" | "conflict" | "rateLimited" | "unavailable" | "unexpected";
const copy = {
  ar: { validation: "راجع البيانات المدخلة.", field: "القيمة المدخلة غير صحيحة.", unauthenticated: "يجب تسجيل الدخول.", forbidden: "لا تملك صلاحية لهذا الإجراء.", notFound: "المورد غير متاح.", conflict: "تغيرت البيانات. أعد تحميلها قبل المحاولة.", rateLimited: "طلبات كثيرة. حاول لاحقًا.", unavailable: "الخدمة غير متاحة حاليًا. حاول لاحقًا.", unexpected: "تعذر إكمال الطلب." },
  en: { validation: "Review the entered information.", field: "Enter a valid value.", unauthenticated: "Sign in to continue.", forbidden: "You do not have permission for this action.", notFound: "The resource is unavailable.", conflict: "The data changed. Reload before trying again.", rateLimited: "Too many requests. Try again later.", unavailable: "The service is currently unavailable. Try again later.", unexpected: "The request could not be completed." },
} as const;
type Dict = Record<string, unknown>;
function record(value: unknown): value is Dict {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function own(value: Dict, key: string): unknown {
  return Object.hasOwn(value, key) ? value[key] : undefined;
}
function classify(status: number): Kind {
  switch (status) {
    case 401: return "unauthenticated";
    case 403: return "forbidden";
    case 404: return "notFound";
    case 409: return "conflict";
    case 422: return "validation";
    case 429: return "rateLimited";
    default: return status >= 500 && status <= 599 ? "unavailable" : "unexpected";
  }
}
export type FormProblem<Field extends string> = {
  kind: Kind;
  message: string;
  fieldErrors: Partial<Record<Field, string>>;
  hasUnmappedErrors: boolean;
};

// Presentation only. Never trust response payload to grant access or expose raw detail,
// user input, field names, trace IDs, SQL errors or unknown extension data to the client.
export function mapFormProblem<const Fields extends readonly string[]>(
  status: number, contentType: string | null, body: unknown, fields: Fields, locale: FormLocale,
): FormProblem<Fields[number]> {
  const text = copy[locale];
  const kind = classify(status);
  const fieldErrors = Object.create(null) as Partial<Record<Fields[number], string>>;
  let hasUnmappedErrors = false;
  if (kind === "validation") {
    const valid = contentType?.split(";")[0].trim().toLowerCase() === "application/problem+json"
      && record(body) && own(body, "status") === 422
      && ["type", "title", "detail", "instance"].every(key => typeof own(body, key) === "string");
    if (valid && record(body)) {
      const allowed = new Set<string>(fields);
      // Laravel currently returns both aliases. Union field keys, but never copy raw messages.
      for (const key of ["errors", "invalidParams"]) {
        const errors = own(body, key);
        if (errors === undefined) continue;
        if (!record(errors)) { hasUnmappedErrors = true; continue; }
        for (const field of Object.keys(errors)) {
          const messages = own(errors, field);
          if (!allowed.has(field) || ["__proto__", "constructor", "prototype"].includes(field)
            || !Array.isArray(messages) || !messages.length || !messages.every(m => typeof m === "string" && m.trim().length > 0)) {
            hasUnmappedErrors = true;
            continue;
          }
          fieldErrors[field as Fields[number]] = text.field;
        }
      }
    }
    if (!Object.keys(fieldErrors).length) hasUnmappedErrors = true;
  }
  return { kind, message: text[kind], fieldErrors, hasUnmappedErrors };
}
