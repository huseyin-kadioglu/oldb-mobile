/** Monday-start week used by the home strip and profile activity. */

export function toIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function mondayWeek(anchor = new Date()): string[] {
  const day = anchor.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + offset);
  const days: string[] = [];
  for (let index = 0; index < 7; index += 1) {
    const next = new Date(monday);
    next.setDate(monday.getDate() + index);
    days.push(toIso(next));
  }
  return days;
}

export function weekdayLetters(language?: string): string[] {
  return language?.startsWith('en')
    ? ['M', 'T', 'W', 'T', 'F', 'S', 'S']
    : ['P', 'S', 'Ç', 'P', 'C', 'C', 'P'];
}
