import { defineCollection, z } from "astro:content";

const blog = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    draft: z.boolean().optional()
  }),
});

const work = defineCollection({
  type: "content",
  schema: z.object({
    company: z.string(),
    role: z.string(),
    dateStart: z.coerce.date(),
    // Sem dateEnd = cargo atual
    dateEnd: z.coerce.date().optional(),
    employment: z.string().optional(),
    location: z.string().optional(),
    workplace: z.string().optional(),
    skills: z.array(z.string()).default([]),
    draft: z.boolean().optional(),
  }),
});

const projects = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    description: z.string(),
    // Projetos pessoais usam date; os de empresa usam company + order
    date: z.coerce.date().optional(),
    company: z.string().optional(),
    order: z.number().default(0),
    stack: z.array(z.string()).default([]),
    draft: z.boolean().optional(),
    demoURL: z.string().optional(),
    demoLabel: z.string().default("demo"),
    repoURL: z.string().optional()
  }).refine((project) => project.date || project.company, {
    message: "Informe date (projeto pessoal) ou company (projeto de empresa)",
  }),
});

export const collections = { blog, work, projects };
