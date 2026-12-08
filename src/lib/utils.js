import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatDate(date) {
  return Intl.DateTimeFormat("pt-BR", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}

export function readingTime(html) {
  const textOnly = html.replace(/<[^>]+>/g, "");
  const wordCount = textOnly.split(/\s+/).length;
  const readingTimeMinutes = (wordCount / 200 + 1).toFixed();
  return `${readingTimeMinutes} min de leitura`;
}

// As datas do frontmatter são lidas em UTC; formatar em outro fuso mudaria o mês.
export function formatMonth(date) {
  return date.toLocaleDateString("pt-BR", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function dateRange(startDate, endDate) {
  return `${formatMonth(startDate)} – ${endDate ? formatMonth(endDate) : "o momento"}`;
}

/** Duração contando o mês inicial e o final, como o LinkedIn faz. */
export function duration(startDate, endDate = new Date()) {
  const total =
    (endDate.getUTCFullYear() - startDate.getUTCFullYear()) * 12 +
    (endDate.getUTCMonth() - startDate.getUTCMonth()) + 1;
  const years = Math.floor(total / 12);
  const months = total % 12;

  return [
    years > 0 && `${years} ${years === 1 ? "ano" : "anos"}`,
    months > 0 && `${months} ${months === 1 ? "mês" : "meses"}`,
  ].filter(Boolean).join(" e ");
}

// Cargos atuais primeiro; depois, do término e início mais recentes para os mais antigos.
function byMostRecent(a, b) {
  const endA = a.dateEnd?.valueOf() ?? Number.MAX_SAFE_INTEGER;
  const endB = b.dateEnd?.valueOf() ?? Number.MAX_SAFE_INTEGER;
  return endB - endA || b.dateStart - a.dateStart;
}

export function groupByCompany(roles) {
  const companies = new Map();

  for (const role of [...roles].sort(byMostRecent)) {
    const group = companies.get(role.company);
    if (group) {
      group.roles.push(role);
      if (role.dateStart < group.dateStart) group.dateStart = role.dateStart;
    } else {
      companies.set(role.company, {
        company: role.company,
        dateStart: role.dateStart,
        dateEnd: role.dateEnd,
        roles: [role],
      });
    }
  }

  return [...companies.values()];
}
