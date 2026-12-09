import { formatShortDate, shortMonths } from "./formatShortTimestamp.js";

export const taskReminderPattern = /(\((?:Hatırlatma|Tarih):\s*(\d{1,2} [^\s)]+ [^\s)]+(?: \d{4})?)\))/g;

const istanbulDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" });

export function istanbulDateKey(date = new Date()) {
  return istanbulDate.format(date);
}

export function formatReminderDate(dateKey) {
  return formatShortDate(new Date(`${dateKey}T12:00:00`));
}

export function resolveReminderDate(label, savedDates, referenceDate) {
  const [day, month, , explicitYear] = label.split(" ");
  const monthIndex = shortMonths.indexOf(month);
  if (monthIndex < 0) return null;

  if (explicitYear) {
    const monthNumber = String(monthIndex + 1).padStart(2, "0");
    const dateKey = `${explicitYear}-${monthNumber}-${day.padStart(2, "0")}`;
    return formatReminderDate(dateKey) === label.slice(0, -5) ? dateKey : null;
  }

  const savedDate = savedDates?.find((date) => formatReminderDate(date) === label);
  if (savedDate) return savedDate;

  // Older reminders stored a day, month and weekday without a year.
  const anchor = new Date(`${referenceDate}T12:00:00`);
  let closestDate = null;
  let closestDistance = Infinity;
  for (let year = anchor.getFullYear() - 7; year <= anchor.getFullYear() + 7; year++) {
    const candidate = new Date(year, monthIndex, Number(day), 12);
    if (formatShortDate(candidate) !== label) continue;

    const distance = Math.abs(candidate - anchor);
    if (distance >= closestDistance) continue;
    closestDistance = distance;
    closestDate = [
      String(year).padStart(4, "0"),
      String(monthIndex + 1).padStart(2, "0"),
      day.padStart(2, "0"),
    ].join("-");
  }
  return closestDate;
}
