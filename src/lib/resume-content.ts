import type { Unit } from "@/lib/application-data";
import { ageLabel, ENGLISH_LABELS, languagesLine, type DocumentLabels } from "@/lib/document-labels";
import { publicationHref, publicationLink } from "@/lib/citation";
import { ageOn, formatDateRange, resumePublications, type Basics, type ProfileData } from "@/lib/profile";
import { inEditorOrder, skillGroups, skillsText } from "@/lib/skill-groups";
import { applyItemOrder, normalizeResumeLayout, type ResumeLayoutConfig } from "@/lib/resume-layout";

// What a resume shows, worked out from the profile (the base resume) or from
// a tailored document's units, so the renderer only has to lay it out.

export type ContactEntry = {
  kind: "email" | "phone" | "location" | "website" | "linkedin" | "github" | "age";
  text: string;
  href?: string | null;
  /** Short label used when links are embedded inside text. */
  label?: string;
};

export type ResumeContent = {
  name: string;
  headline: string;
  /** The profile photo's data URL, or null when the resume has none (#224). */
  photo: string | null;
  /** Email, phone, "City, Country", website, LinkedIn, GitHub and "Age N", whichever are filled in. */
  contacts: string[];
  /** Structured contact items with URLs and short embedded-link labels. */
  contactEntries: ContactEntry[];
  summary: string;
  experience: {
    id: string;
    role: string;
    company: string;
    location: string;
    /** A line about the company or the role (#257), as written; never tailored. */
    descriptor: string;
    dates: string;
    bullets: string[];
    /** The skills used in the role (RES-6). */
    skills: string[];
  }[];
  /** Projects (PRO-13), laid out like roles. */
  projects: {
    id: string;
    name: string;
    /** "github.com/jane/tidewater", without "https://". */
    link: string;
    /** Resolved http(s) URL for clicking, or null. */
    href: string | null;
    dates: string;
    bullets: string[];
    skills: string[];
  }[];
  education: { id: string; degree: string; school: string; location: string; dates: string; notes: string }[];
  /** Certifications in the profile's order. */
  certifications: {
    id: string;
    name: string;
    issuer: string;
    dates: string;
    link: string;
    href: string | null;
  }[];
  /** Legacy alias for backward compatibility */
  publications: {
    id: string;
    /** As written, with **bold** and *italic*. */
    citation: string;
    /** "doi.org/10.1038/…", without "https://". */
    link: string;
    /** What the link opens, or null when it isn't a web address. */
    href: string | null;
  }[];
  /** "Figma · User research · …" */
  skills: string;
  /** "Dutch: Native · English: Fluent (C2)" */
  languages: string;
  references: { id: string; name: string; role: string; contact: string }[];
};

export type ResumeOptions = {
  /** A tailored document's units; they replace the profile's text (APP-4). */
  units?: Unit[];
  /** Settings → "Include references" (SET-9). */
  includeReferences?: boolean;
  /** An application's Photo switch (#224); null or left out follows the profile's "Show on resumes". */
  showPhoto?: boolean | null;
  /** For "Age N"; defaults to now. */
  today?: Date;
  /** User-configured section ordering, visibility, contact ordering, and item ordering. */
  layoutConfig?: ResumeLayoutConfig;
};

/** The separator between contact details on one line. */
export const CONTACT_SEPARATOR = "  ·  ";

/** Structured contact details in the order the resume header lists them. */
export function structuredContacts(
  basics: Basics,
  today = new Date(),
  labels = ENGLISH_LABELS,
  layoutConfig?: ResumeLayoutConfig,
): ContactEntry[] {
  const age = basics.showAge ? ageOn(basics.dob, today) : null;
  const email = basics.email.trim();
  const phone = basics.phone.trim();
  const location = [basics.city, basics.country].map((part) => part.trim()).filter(Boolean).join(", ");
  const website = basics.website.trim();
  const linkedin = basics.linkedin.trim();
  const github = (basics.github ?? "").trim();

  const byKey: Partial<Record<ContactEntry["kind"], ContactEntry>> = {};
  if (email) byKey.email = { kind: "email", text: email, href: `mailto:${email}`, label: email };
  if (phone) byKey.phone = { kind: "phone", text: phone };
  if (location) byKey.location = { kind: "location", text: location };
  if (website) byKey.website = { kind: "website", text: displayLink(website), href: publicationHref(website), label: "Website" };
  if (linkedin) byKey.linkedin = { kind: "linkedin", text: displayLink(linkedin), href: publicationHref(linkedin), label: "LinkedIn" };
  if (github) byKey.github = { kind: "github", text: displayLink(github), href: publicationHref(github), label: "GitHub" };
  if (age !== null) byKey.age = { kind: "age", text: ageLabel(age, labels) };

  const layout = normalizeResumeLayout(layoutConfig);
  const hidden = new Set(layout.hiddenContacts);
  return layout.contactOrder
    .filter((key) => !hidden.has(key))
    .flatMap((key) => (byKey[key] ? [byKey[key]!] : []));
}

/** Contact details in the order the resume header lists them. */
export function contactItems(basics: Basics, today = new Date(), labels = ENGLISH_LABELS): string[] {
  return structuredContacts(basics, today, labels).map((item) => item.text);
}

/** A link as a resume shows it: "https://www.example.com/x/" is "example.com/x". */
export const displayLink = (link: string) =>
  link
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "");

const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0);

/** What the resume shows, with its dates and levels in the words of `labels`. */
export function resumeContent(
  profile: ProfileData,
  { units, includeReferences = false, showPhoto, today = new Date(), layoutConfig }: ResumeOptions = {},
  labels: DocumentLabels = ENGLISH_LABELS,
): ResumeContent {
  const { basics } = profile;
  const dates = { locale: labels.locale, present: labels.present };
  const layout = normalizeResumeLayout(layoutConfig, includeReferences);
  const hiddenSections = new Set(layout.hiddenSections);
  const hiddenSkillSet = new Set(layout.hiddenSkillIds ?? []);
  const visibleSkills = profile.skills.filter((skill) => !hiddenSkillSet.has(skill.id));
  const skillNames = new Map(visibleSkills.map((skill) => [skill.id, skill.name]));
  const showReferences = !hiddenSections.has("references");

  const experience = (entry: ProfileData["experience"][number], bullets: string) => ({
    id: entry.id,
    role: entry.role.trim(),
    company: entry.company.trim(),
    location: entry.location ? entry.location.trim() : "",
    descriptor: entry.descriptor.trim(),
    dates: formatDateRange(entry, dates),
    bullets: lines(bullets),
    skills: layout.hideEntrySkills ? [] : entry.skillIds.flatMap((id) => skillNames.get(id) ?? []),
  });
  const project = (entry: ProfileData["projects"][number], bullets: string) => ({
    id: entry.id,
    name: entry.name.trim(),
    link: displayLink(entry.link),
    href: publicationHref(entry.link),
    dates: formatDateRange(entry, dates),
    bullets: lines(bullets),
    skills: layout.hideEntrySkills ? [] : entry.skillIds.flatMap((id) => skillNames.get(id) ?? []),
  });
  const certification = (entry: any) => {
    const rawName = entry.name || (entry.citation ? entry.citation.replace(/\*\*/g, "").split(" — ")[0] : "");
    const rawIssuer = entry.issuer || (entry.citation && entry.citation.includes(" — ") ? entry.citation.replace(/\*\*/g, "").split(" — ")[1]?.replace(/\s*\([^)]+\)$/, "") : "");
    const rawDate = entry.issueDate || entry.dates || "";
    return {
      id: entry.id,
      name: rawName.trim(),
      issuer: rawIssuer.trim(),
      dates: rawDate.trim(),
      link: displayLink(publicationLink(entry.link || "")),
      href: publicationHref(entry.link || ""),
    };
  };
  const publication = (entry: any, citation: string) => {
    const c = certification(entry);
    return {
      id: entry.id,
      citation: citation || (c.issuer ? `**${c.name}** — ${c.issuer}` : c.name),
      link: c.link,
      href: c.href,
    };
  };
  const education = (entry: ProfileData["education"][number], notes: string) => ({
    id: entry.id,
    degree: entry.degree.trim(),
    school: entry.school.trim(),
    location: (entry as any).location ? (entry as any).location.trim() : "",
    dates: formatDateRange(entry, dates),
    notes: notes.trim(),
  });

  const orderedExperienceEntries = applyItemOrder(
    profile.experience,
    (e) => e.id,
    layout.itemOrder?.experience,
    layout.hiddenItems?.experience,
  );
  const orderedProjectEntries = applyItemOrder(
    profile.projects,
    (p) => p.id,
    layout.itemOrder?.projects,
    layout.hiddenItems?.projects,
  );
  const orderedEducationEntries = applyItemOrder(
    profile.education,
    (e) => e.id,
    layout.itemOrder?.education,
    layout.hiddenItems?.education,
  );

  const rawCerts = (profile.certifications && profile.certifications.length > 0)
    ? profile.certifications
    : (profile.publications || []);
  const activeCertList = applyItemOrder(
    (rawCerts as any[]).filter((c) => c.onResumes && ((c.name && c.name.trim()) || (c.citation && c.citation.trim()))),
    (c) => c.id,
    layout.itemOrder?.certifications,
    layout.hiddenItems?.certifications,
  );
  const renderedCerts = activeCertList.map(certification);

  const orderedSkillGroups = applyItemOrder(
    skillGroups(inEditorOrder(visibleSkills)),
    (g) => g.group.trim() || "__ungrouped__",
    layout.itemOrder?.skills,
    layout.hiddenItems?.skills,
  );
  const renderedSkillsText = skillsText(orderedSkillGroups.flatMap((g) => g.skills));

  const orderedLanguageEntries = applyItemOrder(
    profile.languages,
    (l) => l.id,
    layout.itemOrder?.languages,
    layout.hiddenItems?.languages,
  );
  const renderedLanguagesText = languagesLine(orderedLanguageEntries, labels);

  const orderedReferenceEntries = applyItemOrder(
    profile.references,
    (r) => r.id,
    layout.itemOrder?.references,
    layout.hiddenItems?.references,
  );

  const contactEntries = structuredContacts(basics, today, labels, layout);
  const content: ResumeContent = {
    name: basics.name.trim() || "Your name",
    headline: layout.hideHeadline ? "" : basics.headline.trim(),
    photo: !layout.hidePhoto && profile.photo && (showPhoto ?? profile.photo.onResumes) ? profile.photo.src : null,
    contacts: contactEntries.map((item) => item.text),
    contactEntries,
    summary: basics.summary.trim(),
    experience: orderedExperienceEntries.map((entry) => experience(entry, entry.bullets)),
    projects: orderedProjectEntries.map((entry) => project(entry, entry.bullets)),
    education: orderedEducationEntries.map((entry) => education(entry, entry.notes)),
    certifications: renderedCerts,
    publications: renderedCerts.map((c) => ({
      id: c.id,
      citation: c.issuer ? `**${c.name}** — ${c.issuer}${c.dates ? ` (${c.dates})` : ""}` : c.name,
      link: c.link,
      href: c.href,
    })),
    // A line per group, as Profile → Skills shows them (#280).
    skills: renderedSkillsText,
    languages: renderedLanguagesText,
    references: showReferences
      ? orderedReferenceEntries.map((reference) => ({
          id: reference.id,
          name: reference.name.trim(),
          role: [reference.relation, reference.company].map((part) => part.trim()).filter(Boolean).join(", "),
          contact: [reference.email, reference.phone].map((part) => part.trim()).filter(Boolean).join(" · "),
        }))
      : [],
  };

  if (units) {
    // A tailored resume only customizes the profile headline and summary;
    // all skills, experiences, projects, education, and certifications remain 100% present and authentic.
    const text = (id: string) => units.find((unit) => unit.id === id)?.text;

    const headlineText = text("headline");
    if (!layout.hideHeadline && headlineText && headlineText.trim()) {
      content.headline = headlineText.trim();
    }
    const summaryText = text("summary");
    if (summaryText && summaryText.trim()) {
      content.summary = summaryText.trim();
    }

    content.skills = renderedSkillsText;
    const langText = text("languages");
    content.languages =
      orderedLanguageEntries.length === 0
        ? ""
        : langText && langText.trim()
          ? langText.trim()
          : renderedLanguagesText;

    content.experience = orderedExperienceEntries.map((entry) => {
      const tailored = text(`experience:${entry.id}`);
      return experience(entry, tailored !== undefined ? tailored : entry.bullets);
    });

    content.projects = orderedProjectEntries.map((entry) => {
      const tailored = text(`project:${entry.id}`);
      return project(entry, tailored !== undefined ? tailored : entry.bullets);
    });

    content.education = orderedEducationEntries.map((entry) => {
      const tailored = text(`education:${entry.id}`);
      return education(entry, tailored !== undefined ? tailored : entry.notes);
    });

    // Certifications remain authentic and present across all tailored resumes
    content.certifications = renderedCerts;
    content.publications = renderedCerts.map((c) => ({
      id: c.id,
      citation: c.issuer ? `**${c.name}** — ${c.issuer}${c.dates ? ` (${c.dates})` : ""}` : c.name,
      link: c.link,
      href: c.href,
    }));
  }

  return content;
}
