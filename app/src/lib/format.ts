const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
export const longDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
export const weekday = (iso: string) => DAYS[new Date(iso).getDay()];
export const time = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();
export const dayLabel = (iso: string) => (isToday(iso) ? `Hoy · ${longDate(iso)}` : `${weekday(iso)} · ${longDate(iso)}`);
export const minutesSince = (iso: string) => Math.max(0, Math.round((Date.now() - +new Date(iso)) / 60000));
