export const DEFAULT_SECTION_ORDER = [
  "summary",
  "experience",
  "projects",
  "education",
  "certifications",
  "skills",
  "languages",
  "references",
] as const;

export type ResumeSectionKey = (typeof DEFAULT_SECTION_ORDER)[number];

export const DEFAULT_CONTACT_ORDER = [
  "email",
  "phone",
  "location",
  "website",
  "linkedin",
  "github",
  "age",
] as const;

export type ContactFieldKey = (typeof DEFAULT_CONTACT_ORDER)[number];

export type ReorderableSectionKey =
  | "experience"
  | "projects"
  | "education"
  | "certifications"
  | "skills"
  | "languages"
  | "references";

export type ResumeLayoutConfig = {
  sectionOrder: ResumeSectionKey[];
  hiddenSections: ResumeSectionKey[];
  contactOrder: ContactFieldKey[];
  hiddenContacts: ContactFieldKey[];
  itemOrder?: Partial<Record<ReorderableSectionKey, string[]>>;
  hiddenItems?: Partial<Record<ReorderableSectionKey, string[]>>;
  hiddenSkillIds?: string[];
  hideHeadline?: boolean;
  hidePhoto?: boolean;
  hideEntrySkills?: boolean;
};

export const SECTION_LABELS: Record<ResumeSectionKey, string> = {
  summary: "Summary",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  certifications: "Certifications",
  skills: "Skills",
  languages: "Languages",
  references: "References",
};

export const CONTACT_LABELS: Record<ContactFieldKey, string> = {
  email: "Email",
  phone: "Phone",
  location: "Location",
  website: "Website",
  linkedin: "LinkedIn",
  github: "GitHub",
  age: "Age",
};

const SECTION_SET = new Set<string>(DEFAULT_SECTION_ORDER);
const CONTACT_SET = new Set<string>(DEFAULT_CONTACT_ORDER);

function normalizeOrder<T extends string>(
  raw: readonly string[] | undefined,
  defaults: readonly T[],
  valid: Set<string>,
): T[] {
  const seen = new Set<T>();
  const result: T[] = [];
  if (Array.isArray(raw)) {
    for (const key of raw) {
      if (valid.has(key) && !seen.has(key as T)) {
        seen.add(key as T);
        result.push(key as T);
      }
    }
  }
  for (const key of defaults) {
    if (!seen.has(key)) {
      seen.add(key);
      result.push(key);
    }
  }
  return result;
}

export function normalizeResumeLayout(
  raw?: Partial<ResumeLayoutConfig> | null,
  includeReferences = false,
): ResumeLayoutConfig {
  const sectionOrder = normalizeOrder(raw?.sectionOrder, DEFAULT_SECTION_ORDER, SECTION_SET);
  const contactOrder = normalizeOrder(raw?.contactOrder, DEFAULT_CONTACT_ORDER, CONTACT_SET);

  const hiddenSections: ResumeSectionKey[] = Array.isArray(raw?.hiddenSections)
    ? Array.from(new Set(raw.hiddenSections.filter((k): k is ResumeSectionKey => SECTION_SET.has(k))))
    : includeReferences
      ? []
      : ["references"];

  const hiddenContacts: ContactFieldKey[] = Array.isArray(raw?.hiddenContacts)
    ? Array.from(new Set(raw.hiddenContacts.filter((k): k is ContactFieldKey => CONTACT_SET.has(k))))
    : [];

  const hiddenSkillIds = Array.isArray(raw?.hiddenSkillIds)
    ? Array.from(new Set(raw.hiddenSkillIds.filter((id): id is string => typeof id === "string")))
    : [];

  return {
    sectionOrder,
    hiddenSections,
    contactOrder,
    hiddenContacts,
    itemOrder: raw?.itemOrder ? { ...raw.itemOrder } : {},
    hiddenItems: raw?.hiddenItems ? { ...raw.hiddenItems } : {},
    hiddenSkillIds,
    hideHeadline: Boolean(raw?.hideHeadline),
    hidePhoto: Boolean(raw?.hidePhoto),
    hideEntrySkills: Boolean(raw?.hideEntrySkills),
  };
}

/** Reorders and filters items according to saved itemOrder & hiddenItems without dropping newly added entries. */
export function applyItemOrder<T>(
  items: readonly T[],
  getId: (item: T) => string,
  order?: readonly string[],
  hidden?: readonly string[],
): T[] {
  const hiddenSet = new Set(hidden ?? []);
  const visible = items.filter((item) => !hiddenSet.has(getId(item)));
  if (!order || order.length === 0) return visible;

  const rank = new Map<string, number>();
  order.forEach((id, index) => rank.set(id, index));

  return [...visible].sort((a, b) => {
    const ra = rank.get(getId(a));
    const rb = rank.get(getId(b));
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return 0;
  });
}

/** Orders all items (including hidden ones) for display in the sidebar manager. */
export function sortItemsForSidebar<T>(
  items: readonly T[],
  getId: (item: T) => string,
  order?: readonly string[],
): T[] {
  if (!order || order.length === 0) return [...items];
  const rank = new Map<string, number>();
  order.forEach((id, index) => rank.set(id, index));
  return [...items].sort((a, b) => {
    const ra = rank.get(getId(a));
    const rb = rank.get(getId(b));
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return 0;
  });
}

