const dateTime = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short' });
const date = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium' });

export const formatDateTime = (v?: string | null) => (v ? dateTime.format(new Date(v)) : '—');
export const formatDate = (v?: string | null) => (v ? date.format(new Date(v.length === 10 ? `${v}T00:00:00` : v)) : '—');
export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ');
