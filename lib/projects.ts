import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { remark } from "remark";
import html from "remark-html";
import { locales, type Locale } from "@/lib/i18n";

export type ProjectMeta = {
  slug: string;
  title: string;
  year: number;
  location: string;
  client: string;
  role: string;
  category: string;
  cover: string;
  gallery: string[];
  featured: boolean;
  summary: string;
};
export type Project = ProjectMeta & { html: string };

const DEFAULT_DIR = path.join(process.cwd(), "content/projects");

const stringFields = ["title", "location", "client", "role", "category", "cover", "summary"] as const;

export function getProjectSlugs(dir = DEFAULT_DIR): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

function readFile(dir: string, slug: string, locale: Locale) {
  const file = path.join(dir, slug, `${locale}.md`);
  if (!fs.existsSync(file)) {
    throw new Error(`Project "${slug}" is missing its ${locale} translation (${path.relative(process.cwd(), file)})`);
  }
  return matter(fs.readFileSync(file, "utf8"));
}

function toMeta(slug: string, locale: Locale, data: Record<string, unknown>): ProjectMeta {
  const fail = (field: string) => {
    throw new Error(`Project "${slug}" (${locale}) has a missing or invalid "${field}" field`);
  };
  for (const f of stringFields) if (typeof data[f] !== "string" || !(data[f] as string).trim()) fail(f);
  if (typeof data.year !== "number" || !Number.isInteger(data.year)) fail("year");
  if (!Array.isArray(data.gallery) || !data.gallery.every((g) => typeof g === "string")) fail("gallery");
  if (typeof data.featured !== "boolean") fail("featured");
  return { slug, ...(data as Omit<ProjectMeta, "slug">) };
}

/** Every project in one language, newest first. Throws if any project lacks any language. */
export function getAllProjects(locale: Locale, dir = DEFAULT_DIR): ProjectMeta[] {
  const slugs = getProjectSlugs(dir);
  // Check every translation exists so a gap fails the build, whichever language is being built.
  for (const slug of slugs) for (const l of locales) readFile(dir, slug, l);
  return slugs
    .map((slug) => toMeta(slug, locale, readFile(dir, slug, locale).data))
    .sort((a, b) => b.year - a.year || a.slug.localeCompare(b.slug));
}

export function getFeaturedProjects(locale: Locale, dir = DEFAULT_DIR): ProjectMeta[] {
  return getAllProjects(locale, dir).filter((p) => p.featured);
}

export function getCategories(locale: Locale, dir = DEFAULT_DIR): string[] {
  return [...new Set(getAllProjects(locale, dir).map((p) => p.category))];
}

export async function getProject(locale: Locale, slug: string, dir = DEFAULT_DIR): Promise<Project> {
  if (!getProjectSlugs(dir).includes(slug)) throw new Error(`Unknown project "${slug}"`);
  const { data, content } = readFile(dir, slug, locale);
  const meta = toMeta(slug, locale, data);
  const rendered = await remark().use(html).process(content);
  return { ...meta, html: String(rendered) };
}
