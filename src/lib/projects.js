import { getCollection } from "astro:content";

/** Projetos publicados: primeiro os de empresa (por order), depois os pessoais (mais recentes antes). */
export async function getProjects() {
  const projects = await getCollection("projects", ({ data }) => !data.draft);
  const company = projects
    .filter(({ data }) => data.company)
    .sort((a, b) => a.data.order - b.data.order);
  const personal = projects
    .filter(({ data }) => !data.company)
    .sort((a, b) => b.data.date - a.data.date);

  return { company, personal };
}
