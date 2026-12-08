export const shortMonths = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

export function formatShortDate(date) {
  const days = ["Paz", "P.tesi", "Sal", "Çar", "Per", "Cum", "Cmt"];
  return `${date.getDate()} ${shortMonths[date.getMonth()]} ${days[date.getDay()]}`;
}

export function formatShortTimestamp(timestamp) {
  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${formatShortDate(date)} ${hours}:${minutes}`;
}
