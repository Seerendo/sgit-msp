import type { Attributes, FieldSpec } from '../types/inventory.types';

export const MASK = '••••••';

export const isEmpty = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

/** Evalúa la dependencia de un campo condicional. `nameOf` traduce IDs de catálogo a nombres. */
export function conditionMet(field: FieldSpec, attrs: Attributes, nameOf: (id: string) => string | undefined): boolean {
  const c = field.condition;
  if (!c) return false;
  const ref = attrs[c.field];
  if (c.filled) return !isEmpty(ref);
  if (c.in) {
    const value = typeof ref === 'string' ? (nameOf(ref) ?? ref) : ref;
    return c.in.includes(String(value ?? ''));
  }
  return false;
}

export function isRequired(field: FieldSpec, attrs: Attributes, nameOf: (id: string) => string | undefined) {
  return field.required === 'yes' || (field.required === 'cond' && conditionMet(field, attrs, nameOf));
}

/** Valor legible de un atributo usando las etiquetas de catálogo que devuelve la API. */
export function displayValue(field: FieldSpec, value: unknown, labels: Record<string, string>): string {
  if (isEmpty(value)) return '—';
  if (value === MASK) return MASK;
  if (field.type === 'catalog') return labels[String(value)] ?? String(value);
  if (field.type === 'catalog-multi' && Array.isArray(value)) return value.map((v) => labels[String(v)] ?? String(v)).join(', ');
  if (field.type === 'answer') return ({ SI: 'Sí', NO: 'No', NA: 'No aplica' } as Record<string, string>)[String(value)] ?? String(value);
  return String(value);
}

/** Normaliza el formulario antes de enviarlo: números, vacíos y campos enmascarados. */
export function toPayload(fields: FieldSpec[], attrs: Attributes): Attributes {
  const out: Attributes = {};
  for (const f of fields) {
    const v = attrs[f.key];
    if (v === MASK) continue; // sin permiso sensible: la API conserva el valor
    if (isEmpty(v)) {
      out[f.key] = null;
      continue;
    }
    out[f.key] = f.type === 'number' || f.type === 'integer' ? Number(v) : typeof v === 'string' ? v.trim() : v;
  }
  return out;
}

/** Validación de interfaz (la API vuelve a validar todo). */
export function validateClient(fields: FieldSpec[], attrs: Attributes, nameOf: (id: string) => string | undefined): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const v = attrs[f.key];
    if (v === MASK) continue;
    if (isRequired(f, attrs, nameOf) && isEmpty(v)) errors[f.key] = 'Campo obligatorio';
    if (!isEmpty(v) && (f.type === 'number' || f.type === 'integer')) {
      const n = Number(v);
      if (Number.isNaN(n)) errors[f.key] = 'Debe ser numérico';
      else if (f.type === 'integer' && !Number.isInteger(n)) errors[f.key] = 'Debe ser un número entero';
      else if (f.min !== undefined && (f.exclusiveMin ? n <= f.min : n < f.min))
        errors[f.key] = f.exclusiveMin ? `Debe ser mayor que ${f.min}` : `Debe ser mayor o igual a ${f.min}`;
    }
    if (typeof v === 'string' && f.maxLength && v.length > f.maxLength) errors[f.key] = `Máximo ${f.maxLength} caracteres`;
  }
  return errors;
}
