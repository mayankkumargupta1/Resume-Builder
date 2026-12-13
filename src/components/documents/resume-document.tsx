import { Fragment, type CSSProperties, type ReactNode } from "react";

import { CitationText } from "@/components/citation";
import { publicationHref } from "@/lib/citation";
import { PhotoPosition, PhotoShape, type PaperSize, type ThemeLayout } from "@/lib/enums";
import { cn } from "@/lib/cn";
import { documentLabels } from "@/lib/document-labels";
import { documentLanguage } from "@/lib/document-language";
import type { ProfileData } from "@/lib/profile";
import { displayLink, resumeContent, type ResumeContent, type ResumeOptions } from "@/lib/resume-content";
import { normalizeResumeLayout, type ResumeSectionKey } from "@/lib/resume-layout";
import { skillLine } from "@/lib/skill-groups";
import { PHOTO_SHAPES, resolveTheme, type ThemeData } from "@/lib/themes";

import { Contact, ContactItemView, ContactLine, DocumentPage, DocumentSection, plainUnit, type UnitRenderer } from "./document-page";
import styles from "./document.module.css";

type ResumeDocumentProps = ResumeOptions & {
  theme: ThemeData;
  profile: ProfileData;
  paper: PaperSize;
  /** Overrides the theme's layout, e.g. a tailored resume in a single column. */
  layout?: ThemeLayout;
  /** The language it's written in (SET-7), for its headings too; without one, it's read from the text and the headings are English. */
  language?: string | null;
  /** Draws each tailored part; the preview's adds editing (E8-3). */
  renderUnit?: UnitRenderer;
};

/** Enough of a resume's own words to tell its script and direction. */
const sampleText = (content: ResumeContent) =>
  [
    content.name,
    content.headline,
    content.summary,
    ...content.experience.flatMap((role) => [role.role, ...role.bullets]),
    ...content.projects.flatMap((project) => [project.name, ...project.bullets]),
  ].join(" ");

/**
 * A resume (RES-1, RES-6, APP-4), the same markup for the preview and the
 * PDF. The base resume passes the profile alone; a tailored resume also
 * passes its units, which replace the profile's text.
 *
 * Sections without content are left out. Each tailored part is drawn by
 * `renderUnit` with its unit id, for editing it in place (E8-3).
 */
export function ResumeDocument({ theme, profile, paper, layout, language, renderUnit = plainUnit, ...options }: ResumeDocumentProps) {
  const resolved = resolveTheme(theme, layout);
  const labels = documentLabels(language);
  const content = resumeContent(profile, options, labels);
  const normalizedLayout = normalizeResumeLayout(options.layoutConfig, options.includeReferences);
  const hiddenSections = new Set(normalizedLayout.hiddenSections);
  const { lang, dir } = documentLanguage(language, sampleText(content));
  const { shape, position } = resolved.photo;
  const photo = (size: "header" | "sidebar", className?: string) =>
    content.photo && <ResumePhoto key="photo" src={content.photo} name={content.name} shape={shape} size={size} className={className} />;

  const skillsSection = !hiddenSections.has("skills") && content.skills && (
    <DocumentSection key="skills" title={resolved.otherSectionTitle ? "Other" : labels.skills}>
      {renderUnit({ id: "skills", children: <SkillLines text={content.skills} bullet={resolved.bulletSkills} /> })}
    </DocumentSection>
  );

  const languagesSection = !hiddenSections.has("languages") && content.languages && (
    <DocumentSection key="languages" title={labels.languages}>
      {renderUnit({
        id: "languages",
        children: resolved.bulletSkills ? (
          <ul className={styles.bullets}>
            <li>
              <strong className={styles.skillLabel}>{labels.languages}: </strong>
              <span>{content.languages}</span>
            </li>
          </ul>
        ) : (
          <p>{content.languages}</p>
        ),
      })}
    </DocumentSection>
  );

  const summarySection = !hiddenSections.has("summary") && content.summary && (
    <DocumentSection key="summary" title={labels.profile}>
      {renderUnit({
        id: "summary",
        children: (
          <p className={styles.summary}>
            <LinkedText text={content.summary} embedLinks={resolved.embedLinks} />
          </p>
        ),
      })}
    </DocumentSection>
  );
  const experienceSection = !hiddenSections.has("experience") && content.experience.length > 0 && (
      <DocumentSection key="experience" title={labels.experience}>
        {content.experience.map((role) => (
          <Fragment key={role.id}>
            {renderUnit({
              id: `experience:${role.id}`,
              className: styles.entry,
              head: (
                <EntryHead
                  title={role.role}
                  at={role.company}
                  location={role.location}
                  dates={role.dates}
                  timeline={resolved.timeline}
                  stacked={resolved.stackedEntries}
                  jake={resolved.jakeStyle}
                />
              ),
              children: (
                <>
                  {role.descriptor && (
                    <p className={styles.descriptor}>
                      <LinkedText text={role.descriptor} embedLinks={resolved.embedLinks} />
                    </p>
                  )}
                  {role.bullets.length > 0 && <BulletList bullets={role.bullets} embedLinks={resolved.embedLinks} />}
                  {!resolved.jakeStyle && role.skills.length > 0 && (
                    <p className={styles.entrySkills}>
                      <span className={styles.accent}>{`${labels.skills} · `}</span>
                      {role.skills.join(", ")}
                    </p>
                  )}
                </>
              ),
            })}
          </Fragment>
        ))}
      </DocumentSection>
    );
  const projectsSection = !hiddenSections.has("projects") && content.projects.length > 0 && (
      <DocumentSection key="projects" title={labels.projects}>
        {content.projects.map((project) => {
          const linkedName =
            resolved.embedLinks && project.href ? (
              <ExternalLink href={project.href} className={styles.embeddedLink}>
                {project.name}
              </ExternalLink>
            ) : (
              project.name
            );
          const linkNode =
            !resolved.embedLinks && project.link ? (
              project.href ? (
                <ExternalLink href={project.href} className={styles.link}>
                  <Contact>{project.link}</Contact>
                </ExternalLink>
              ) : (
                <Contact>{project.link}</Contact>
              )
            ) : undefined;

          return (
            <Fragment key={project.id}>
              {renderUnit({
                id: `project:${project.id}`,
                className: styles.entry,
                head: resolved.jakeStyle ? (
                  <div className={styles.entryHead}>
                    <p>
                      <span className={styles.entryTitle}>{linkedName}</span>
                      {linkNode && (
                        <>
                          {" — "}
                          {linkNode}
                        </>
                      )}
                      {project.skills.length > 0 && (
                        <>
                          {" | "}
                          <span className={styles.entryRole}>{project.skills.join(", ")}</span>
                        </>
                      )}
                    </p>
                    {project.dates && <span className={styles.dates}>{project.dates}</span>}
                  </div>
                ) : (
                  <EntryHead
                    title={linkedName}
                    at={linkNode}
                    dates={project.dates}
                    timeline={resolved.timeline}
                    stacked={resolved.stackedEntries}
                    primaryFirst
                  />
                ),
                children: (
                  <>
                    {project.bullets.length > 0 && <BulletList bullets={project.bullets} embedLinks={resolved.embedLinks} />}
                    {!resolved.jakeStyle && project.skills.length > 0 && (
                      <p className={styles.entrySkills}>
                        <span className={styles.accent}>{`${labels.skills} · `}</span>
                        {project.skills.join(", ")}
                      </p>
                    )}
                  </>
                ),
              })}
            </Fragment>
          );
        })}
      </DocumentSection>
    );
  const educationSection = !hiddenSections.has("education") && content.education.length > 0 && (
      <DocumentSection key="education" title={labels.education}>
        {content.education.map((entry) => (
          <Fragment key={entry.id}>
            {renderUnit({
              id: `education:${entry.id}`,
              className: styles.entry,
              head: (
                <EntryHead
                  title={entry.degree}
                  at={entry.school}
                  location={entry.location}
                  dates={entry.dates}
                  timeline={resolved.timeline}
                  stacked={resolved.stackedEntries}
                  jake={resolved.jakeStyle}
                  education
                />
              ),
              children: entry.notes && (
                resolved.stackedEntries ? (
                  <ul className={styles.bullets}>
                    {entry.notes.split("\n").filter(Boolean).map((bullet, index) => {
                      const cleanBullet = bullet.trimStart().replace(/^[•\-\*◦o]\s*/, "");
                      return (
                        <li key={index}>
                          <LinkedText text={cleanBullet} embedLinks={resolved.embedLinks} />
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className={styles.muted}>
                    <LinkedText text={entry.notes} embedLinks={resolved.embedLinks} />
                  </p>
                )
              ),
            })}
          </Fragment>
        ))}
      </DocumentSection>
    );
  const certificationsSection = !hiddenSections.has("certifications") && (content.certifications?.length > 0 || content.publications?.length > 0) && (
      <DocumentSection key="certifications" title={labels.certifications || labels.publications || "Certifications"}>
        {content.certifications && content.certifications.length > 0
          ? content.certifications.map((entry) => {
              const linkedCertName =
                resolved.embedLinks && entry.href ? (
                  <ExternalLink href={entry.href} className={styles.embeddedLink}>
                    {entry.name}
                  </ExternalLink>
                ) : (
                  entry.name
                );

              return (
                <Fragment key={entry.id}>
                  {renderUnit({
                    id: `certification:${entry.id}`,
                    className: styles.entry,
                    head: (
                      <EntryHead
                        title={linkedCertName}
                        at={entry.issuer}
                        dates={entry.dates}
                        timeline={resolved.timeline}
                        stacked={resolved.stackedEntries}
                        jake={resolved.jakeStyle}
                        primaryFirst
                      />
                    ),
                    children:
                      !resolved.embedLinks && entry.link ? (
                        <p className={styles.muted}>
                          {entry.href ? (
                            <ExternalLink href={entry.href} className={styles.link}>
                              <Contact>{entry.link}</Contact>
                            </ExternalLink>
                          ) : (
                            <span className={styles.link}>
                              <Contact>{entry.link}</Contact>
                            </span>
                          )}
                        </p>
                      ) : null,
                  })}
                </Fragment>
              );
            })
          : content.publications.map((entry) => (
              <Fragment key={entry.id}>
                {renderUnit({
                  id: `publication:${entry.id}`,
                  className: styles.publication,
                  children: (
                    <p>
                      <CitationText text={entry.citation} />
                      {entry.link && (
                        <>
                          {" "}
                          {entry.href ? (
                            <ExternalLink
                              href={entry.href}
                              className={resolved.embedLinks ? styles.embeddedLink : styles.link}
                            >
                              {resolved.embedLinks ? (
                                entry.link.startsWith("doi.org") ? "[DOI]" : "[Link]"
                              ) : (
                                <Contact>{entry.link}</Contact>
                              )}
                            </ExternalLink>
                          ) : (
                            <span className={styles.link}>
                              <Contact>{entry.link}</Contact>
                            </span>
                          )}
                        </>
                      )}
                    </p>
                  ),
                })}
              </Fragment>
            ))}
      </DocumentSection>
    );
  const referencesSection = !hiddenSections.has("references") && content.references.length > 0 && (
      <DocumentSection key="references" title={labels.references}>
        <div className={styles.references}>
          {content.references.map((reference) => (
            <div key={reference.id}>
              <p className={styles.entryTitle}>{reference.name}</p>
              {reference.role && <p className={styles.muted}>{reference.role}</p>}
              {reference.contact && <p>{reference.contact}</p>}
            </div>
          ))}
        </div>
      </DocumentSection>
    );

  const sectionMap: Partial<Record<ResumeSectionKey, ReactNode>> = {
    summary: summarySection,
    experience: experienceSection,
    projects: projectsSection,
    education: educationSection,
    certifications: certificationsSection,
    skills: skillsSection,
    languages: languagesSection,
    references: referencesSection,
  };

  const SIDEBAR_KEYS = new Set<ResumeSectionKey>(["skills", "languages"]);

  const sidebar = [
    position === PhotoPosition.SIDEBAR && photo("sidebar"),
    resolved.split && content.contactEntries.length > 0 && (
      <DocumentSection key="contact" title={labels.contact}>
        <ul className={styles.contactList}>
          {content.contactEntries.map((item, index) => (
            <li key={index}>
              <ContactItemView item={item} embedLinks={resolved.embedLinks} />
            </li>
          ))}
        </ul>
      </DocumentSection>
    ),
    ...normalizedLayout.sectionOrder
      .filter((key) => SIDEBAR_KEYS.has(key))
      .map((key) => sectionMap[key])
      .filter(Boolean),
  ].filter(Boolean);

  const main = normalizedLayout.sectionOrder
    .filter((key) => !resolved.split || !SIDEBAR_KEYS.has(key))
    .map((key) => sectionMap[key])
    .filter(Boolean);

  // Reading order matches what you see: the sidebar comes first in sidebar
  // layouts (and keeps its column even when empty) unless it's at the end of
  // the line, and its sections follow the main ones in a single column.
  const columns = !resolved.split
    ? [main].filter((sections) => sections.length > 0)
    : resolved.sidebarEnd
      ? [main, sidebar]
      : [sidebar, main];
  // A tinted sidebar is drawn as a panel, unless there's nothing in it.
  const panel = resolved.tintedSidebar && sidebar.length > 0 ? sidebar : null;

  const title = (
    <>
      <h1 className={styles.name}>{content.name}</h1>
      {content.headline &&
        renderUnit({
          id: "headline",
          children: <p className={styles.headline}>{content.headline}</p>,
        })}
      {!resolved.split && content.contactEntries.length > 0 && (
        <ContactLine
          items={content.contactEntries}
          separator={resolved.pipeContacts ? " | " : undefined}
          embedLinks={resolved.embedLinks}
        />
      )}
    </>
  );
  // A photo beside the name puts the name, headline and contacts in a block of their own.
  const beside = content.photo && (position === PhotoPosition.HEADER_START || position === PhotoPosition.HEADER_END);

  return (
    <DocumentPage theme={resolved} paper={paper} lang={lang} dir={dir} label="Resume">
      <header className={cn(styles.header, beside && styles.headerWithPhoto)}>
        {position === PhotoPosition.ABOVE_NAME && photo("header", styles.photoAbove)}
        {position === PhotoPosition.HEADER_START && photo("header")}
        {beside ? <div className={styles.headerText}>{title}</div> : title}
        {position === PhotoPosition.HEADER_END && photo("header")}
      </header>
      <div className={styles.columns}>
        {columns.map((sections, index) => (
          <div key={index} className={cn(styles.column, sections === panel && styles.sidebarPanel)}>
            {sections}
          </div>
        ))}
      </div>
    </DocumentPage>
  );
}

const SHAPE_CLASSES: Record<PhotoShape, string | undefined> = {
  [PhotoShape.CIRCLE]: styles.photoCircle,
  [PhotoShape.ROUNDED]: styles.photoRounded,
  [PhotoShape.SQUARE]: undefined,
  [PhotoShape.PORTRAIT]: undefined,
};

/** The profile photo (#224) in the theme's shape, at its size in the header or the sidebar. */
function ResumePhoto({ src, name, shape, size, className }: { src: string; name: string; shape: PhotoShape; size: "header" | "sidebar"; className?: string }) {
  const { width, height } = PHOTO_SHAPES[shape][size];
  return (
    // A data URL drawn as it is, in the preview and in the PDF: there's nothing for next/image to optimise.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={name}
      className={cn(styles.photo, SHAPE_CLASSES[shape], className)}
      style={{ "--photo-width": width, "--photo-height": height } as CSSProperties}
    />
  );
}

/** "Sep 2015 – May 2018" that, in a narrow column, only wraps after the dash. */
const breakAfterDash = (dates: string) =>
  dates
    .split(" – ")
    .map((part) => part.replaceAll(" ", " "))
    .join(" – ");

function ExternalLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  );
}

const PROSE_LINK_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'")\]])/gi;

function shortLinkLabel(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes("github.com/")) return "GitHub";
  if (lower.includes("linkedin.com/")) return "LinkedIn";
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return displayLink(url);
  }
}

/** Renders prose with markdown `[label](url)` links and bare `http(s)://...` URLs as clickable links. */
function LinkedText({ text, embedLinks }: { text: string; embedLinks: boolean }) {
  const parts: ReactNode[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(PROSE_LINK_RE)) {
    const start = match.index ?? 0;
    if (start > lastIndex) parts.push(text.slice(lastIndex, start));

    const label = match[1];
    const rawUrl = match[2] ?? match[3];
    const href = rawUrl ? publicationHref(rawUrl) : null;

    if (href) {
      const display = label ?? (embedLinks ? shortLinkLabel(href) : displayLink(rawUrl));
      parts.push(
        <ExternalLink key={`${start}-${href}`} href={href} className={styles.embeddedLink}>
          {display}
        </ExternalLink>,
      );
    } else {
      parts.push(match[0]);
    }
    lastIndex = start + match[0].length;
  }

  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts.length === 0 ? text : <>{parts}</>;
}

/**
 * Formats a list of bullets with support for nested sub-bullets.
 */
function BulletList({ bullets, embedLinks }: { bullets: string[]; embedLinks: boolean }) {
  return (
    <ul className={styles.bullets}>
      {bullets.map((bullet, index) => {
        const isSub =
          bullet.startsWith("  ") ||
          bullet.startsWith("\t") ||
          bullet.trimStart().startsWith("◦") ||
          bullet.trimStart().startsWith("o ");
        const text = bullet.trimStart().replace(/^[•\-\*◦o]\s*/, "");
        return (
          <li key={index} className={cn(isSub && styles.subBullet)}>
            <LinkedText text={text} embedLinks={embedLinks} />
          </li>
        );
      })}
    </ul>
  );
}

/**
 * "Senior Product Designer, Northwind Logistics" with the dates at the end of
 * the line, or before it in a timeline column (the dates come first then, so
 * they float into the column next to the title).
 *
 * For stacked/corporate themes:
 * Row 1: Company/Org (bold) <---> Dates (bold)
 * Row 2: Title/Role (italic) <---> Location (regular)
 *
 * For Jake's Resume:
 * Experience: Row 1: Role (bold) <---> Dates; Row 2: Company (italic) <---> Location (italic)
 * Education:  Row 1: School (bold) <---> Location; Row 2: Degree (italic) <---> Dates (italic)
 */
function EntryHead({
  title,
  at,
  location,
  dates,
  timeline,
  stacked,
  jake,
  education,
  primaryFirst,
}: {
  title: ReactNode;
  at?: ReactNode;
  location?: ReactNode;
  dates: string;
  timeline: boolean;
  stacked?: boolean;
  jake?: boolean;
  education?: boolean;
  primaryFirst?: boolean;
}) {
  const datesSpan = dates && (
    <span className={cn(styles.dates, stacked && !jake && styles.datesBold)}>
      {timeline ? breakAfterDash(dates) : dates}
    </span>
  );

  if (stacked) {
    if (jake) {
      if (education) {
        return (
          <div className={styles.stackedEntryHead}>
            <div className={styles.entryRow}>
              <span className={styles.entryCompany}>{at || title}</span>
              {location ? <span className={styles.entryLocation}>{location}</span> : datesSpan}
            </div>
            {(at || (location && datesSpan)) && (
              <div className={styles.entryRowSub}>
                <span className={styles.entryRole}>{at ? title : null}</span>
                {location && dates ? <span className={styles.entryRole}>{dates}</span> : null}
              </div>
            )}
          </div>
        );
      }

      const primary = primaryFirst ? title : title || at;
      const secondary = primaryFirst ? at : title ? at : null;
      return (
        <div className={styles.stackedEntryHead}>
          <div className={styles.entryRow}>
            <span className={styles.entryCompany}>{primary}</span>
            {datesSpan}
          </div>
          {(secondary || location) && (
            <div className={styles.entryRowSub}>
              {secondary ? <span className={styles.entryRole}>{secondary}</span> : <span />}
              {location && <span className={cn(styles.entryLocation, styles.entryRole)}>{location}</span>}
            </div>
          )}
        </div>
      );
    }

    const org = primaryFirst ? title : at || title;
    const roleOrDegree = primaryFirst ? at : at ? title : null;

    return (
      <div className={styles.stackedEntryHead}>
        <div className={styles.entryRow}>
          <span className={styles.entryCompany}>{org}</span>
          {datesSpan}
        </div>
        {(roleOrDegree || location) && (
          <div className={styles.entryRowSub}>
            {roleOrDegree ? <span className={styles.entryRole}>{roleOrDegree}</span> : <span />}
            {location && <span className={styles.entryLocation}>{location}</span>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.entryHead}>
      {timeline && datesSpan}
      <p>
        <span className={styles.entryTitle}>{title}</span>
        {at && (
          <>
            {title && ", "}
            {at}
          </>
        )}
        {location && (
          <span className={styles.muted}>
            {" · "}
            {location}
          </span>
        )}
      </p>
      {!timeline && datesSpan}
    </div>
  );
}

/** The Skills section: a line per group, led by the group's name (#280). */
function SkillLines({ text, bullet }: { text: string; bullet?: boolean }) {
  const items = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (bullet) {
    return (
      <ul className={styles.bullets}>
        {items.map((line, index) => {
          const { label, text: skills } = skillLine(line);
          return (
            <li key={index}>
              {label ? (
                <>
                  <strong className={styles.skillLabel}>{label}: </strong>
                  <span>{skills}</span>
                </>
              ) : (
                <span>{skills}</span>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  return items.map((line, index) => {
    const { label, text: skills } = skillLine(line);
    return (
      <p key={index} className={styles.skillLine}>
        {label && <strong className={styles.skillLabel}>{label}: </strong>}
        {skills}
      </p>
    );
  });
}
