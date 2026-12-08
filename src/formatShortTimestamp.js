export function formatShortTimestamp(timestamp) {
  const date = new Date(timestamp);
  const months = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
  const days = ["Paz", "P.tesi", "Sal", "Çar", "Per", "Cum", "Cmt"];
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${date.getDate()} ${months[date.getMonth()]} ${days[date.getDay()]} ${hours}:${minutes}`;
}
