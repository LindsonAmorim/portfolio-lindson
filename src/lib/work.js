import { getCollection } from "astro:content";
import { groupByCompany } from "@lib/utils";

/** Experiências publicadas, agrupadas por empresa, da mais recente para a mais antiga. */
export async function getWorkTimeline() {
  const entries = await getCollection("work", ({ data }) => !data.draft);

  const roles = await Promise.all(
    entries.map(async (entry) => {
      const { Content } = await entry.render();
      return { ...entry.data, Content, hasContent: entry.body.trim() !== "" };
    })
  );

  return groupByCompany(roles);
}
