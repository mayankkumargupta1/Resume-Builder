"use client";

import { useState } from "react";
import {
  closestCenter,
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  GripVertical,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";

import { cn } from "@/lib/cn";
import { languageLevelLabel, type ProfileData } from "@/lib/profile";
import { skillGroups } from "@/lib/skill-groups";
import {
  CONTACT_LABELS,
  DEFAULT_CONTACT_ORDER,
  DEFAULT_SECTION_ORDER,
  normalizeResumeLayout,
  SECTION_LABELS,
  sortItemsForSidebar,
  type ContactFieldKey,
  type ReorderableSectionKey,
  type ResumeLayoutConfig,
  type ResumeSectionKey,
} from "@/lib/resume-layout";

type SectionItemSummary = { id: string; label: string; subSkills?: { id: string; name: string }[] };

const REORDERABLE_SECTIONS = new Set<ResumeSectionKey>([
  "experience",
  "projects",
  "education",
  "certifications",
  "skills",
  "languages",
  "references",
]);

function getSectionItems(profile: ProfileData, section: ReorderableSectionKey): SectionItemSummary[] {
  switch (section) {
    case "experience":
      return profile.experience.map((e) => ({
        id: e.id,
        label: [e.role, e.company].filter(Boolean).join(" · ") || "Untitled role",
      }));
    case "projects":
      return profile.projects.map((p) => ({
        id: p.id,
        label: p.name || "Untitled project",
      }));
    case "education":
      return profile.education.map((e) => ({
        id: e.id,
        label: [e.degree, e.school].filter(Boolean).join(" · ") || "Untitled degree",
      }));
    case "certifications": {
      const certs =
        profile.certifications && profile.certifications.length > 0
          ? profile.certifications
          : profile.publications || [];
      return certs
        .filter((c: any) => c.onResumes)
        .map((c: any) => ({
          id: c.id,
          label: c.name || c.citation?.replace(/\*\*/g, "") || "Certification",
        }));
    }
    case "skills":
      return skillGroups(profile.skills).map((g) => ({
        id: g.group.trim() || "__ungrouped__",
        label: g.group.trim() ? `${g.group} (${g.skills.length})` : `General (${g.skills.length})`,
        subSkills: g.skills.map((s) => ({ id: s.id, name: s.name })),
      }));
    case "languages":
      return profile.languages.map((l) => ({
        id: l.id,
        label: `${l.name}${l.level ? ` (${languageLevelLabel(l.level)})` : ""}`,
      }));
    case "references":
      return profile.references.map((r) => ({
        id: r.id,
        label: [r.name, r.company].filter(Boolean).join(" · ") || "Reference",
      }));
  }
}

function getSectionCount(profile: ProfileData, section: ResumeSectionKey): number {
  switch (section) {
    case "summary":
      return profile.basics.summary.trim() ? 1 : 0;
    case "experience":
      return profile.experience.length;
    case "projects":
      return profile.projects.length;
    case "education":
      return profile.education.length;
    case "certifications":
      return ((profile.certifications?.length ? profile.certifications : profile.publications) || []).filter(
        (c: any) => c.onResumes,
      ).length;
    case "skills":
      return profile.skills.length;
    case "languages":
      return profile.languages.length;
    case "references":
      return profile.references.length;
  }
}

function hasContactValue(profile: ProfileData, key: ContactFieldKey): boolean {
  const { basics } = profile;
  switch (key) {
    case "email":
      return Boolean(basics.email.trim());
    case "phone":
      return Boolean(basics.phone.trim());
    case "location":
      return Boolean(basics.city.trim() || basics.country.trim());
    case "website":
      return Boolean(basics.website.trim());
    case "linkedin":
      return Boolean(basics.linkedin.trim());
    case "github":
      return Boolean((basics.github ?? "").trim());
    case "age":
      return Boolean(basics.showAge && basics.dob.trim());
  }
}

export function ResumeSectionsSidebar({
  profile,
  layout,
  includeReferences = false,
  onChange,
  className,
}: {
  profile: ProfileData;
  layout?: ResumeLayoutConfig | null;
  includeReferences?: boolean;
  onChange: (next: ResumeLayoutConfig) => void;
  className?: string;
}) {
  const normalized = normalizeResumeLayout(layout, includeReferences);
  const [contactsOpen, setContactsOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<ResumeSectionKey>>(new Set());

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 5 } }),
  );

  const toggleSectionVisibility = (key: ResumeSectionKey) => {
    const hidden = new Set(normalized.hiddenSections);
    if (hidden.has(key)) hidden.delete(key);
    else hidden.add(key);
    onChange({ ...normalized, hiddenSections: Array.from(hidden) });
  };

  const moveSection = (from: number, to: number) => {
    if (to < 0 || to >= normalized.sectionOrder.length || from === to) return;
    onChange({
      ...normalized,
      sectionOrder: arrayMove(normalized.sectionOrder, from, to),
    });
  };

  const handleSectionDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = normalized.sectionOrder.indexOf(active.id as ResumeSectionKey);
    const to = normalized.sectionOrder.indexOf(over.id as ResumeSectionKey);
    if (from !== -1 && to !== -1) moveSection(from, to);
  };

  const toggleContactVisibility = (key: ContactFieldKey) => {
    const hidden = new Set(normalized.hiddenContacts);
    if (hidden.has(key)) hidden.delete(key);
    else hidden.add(key);
    onChange({ ...normalized, hiddenContacts: Array.from(hidden) });
  };

  const moveContact = (from: number, to: number) => {
    if (to < 0 || to >= normalized.contactOrder.length || from === to) return;
    onChange({
      ...normalized,
      contactOrder: arrayMove(normalized.contactOrder, from, to),
    });
  };

  const toggleItemVisibility = (section: ReorderableSectionKey, itemId: string) => {
    const prevHidden = normalized.hiddenItems?.[section] ?? [];
    const hidden = new Set(prevHidden);
    if (hidden.has(itemId)) hidden.delete(itemId);
    else hidden.add(itemId);
    onChange({
      ...normalized,
      hiddenItems: { ...normalized.hiddenItems, [section]: Array.from(hidden) },
    });
  };

  const moveItem = (section: ReorderableSectionKey, orderedIds: string[], from: number, to: number) => {
    if (to < 0 || to >= orderedIds.length || from === to) return;
    onChange({
      ...normalized,
      itemOrder: { ...normalized.itemOrder, [section]: arrayMove(orderedIds, from, to) },
    });
  };

  const toggleExpand = (key: ResumeSectionKey) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSkillVisibility = (skillId: string) => {
    const hidden = new Set(normalized.hiddenSkillIds ?? []);
    if (hidden.has(skillId)) hidden.delete(skillId);
    else hidden.add(skillId);
    onChange({ ...normalized, hiddenSkillIds: Array.from(hidden) });
  };

  const handleReset = () => {
    onChange({
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      hiddenSections: includeReferences ? [] : ["references"],
      contactOrder: [...DEFAULT_CONTACT_ORDER],
      hiddenContacts: [],
      itemOrder: {},
      hiddenItems: {},
      hiddenSkillIds: [],
      hideHeadline: false,
      hidePhoto: false,
      hideEntrySkills: false,
    });
  };

  const hiddenSkillSet = new Set(normalized.hiddenSkillIds ?? []);
  const visibleContacts = normalized.contactOrder.filter((key) => hasContactValue(profile, key));

  return (
    <aside
      aria-label="Resume sections and field ordering"
      className={cn(
        "flex w-full lg:w-[290px] shrink-0 flex-col gap-4 border-b lg:border-b-0 lg:border-r border-line bg-paper px-4 py-5 overflow-y-auto no-print",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <SlidersHorizontal className="size-3.5 text-primary" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
            Sections &amp; Fields
          </h2>
        </div>
        <button
          type="button"
          onClick={handleReset}
          title="Reset order and visibility to default"
          className="flex items-center gap-1 rounded-control px-2 py-1 text-[11px] font-medium text-muted hover:bg-hover hover:text-ink transition-colors cursor-pointer"
        >
          <RotateCcw className="size-3" />
          <span>Reset</span>
        </button>
      </div>

      <p className="text-[11px] leading-relaxed text-muted -mt-2">
        Drag or use arrows to reorder sections &amp; fields. Uncheck any section or field to hide it from this resume.
      </p>

      {/* Header Contact Fields & Elements */}
      <div className="rounded-card border border-line-card bg-card/80 shadow-xs">
        <button
          type="button"
          onClick={() => setContactsOpen((open) => !open)}
          className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-ink hover:bg-hover/50 rounded-card cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            {contactsOpen ? <ChevronDown className="size-3.5 text-muted" /> : <ChevronRight className="size-3.5 text-muted" />}
            <span>Header &amp; Contact Fields</span>
          </span>
          <span className="text-[11px] font-normal text-muted tabular-nums">
            {visibleContacts.filter((k) => !normalized.hiddenContacts.includes(k)).length}/{visibleContacts.length}
          </span>
        </button>
        {contactsOpen && (
          <div className="flex flex-col gap-1 border-t border-line px-2.5 py-2">
            <label className="flex items-center gap-2 rounded-control px-1.5 py-1 text-xs hover:bg-hover/60 cursor-pointer">
              <input
                type="checkbox"
                checked={!normalized.hideHeadline}
                onChange={() => onChange({ ...normalized, hideHeadline: !normalized.hideHeadline })}
                className="size-3.5 rounded accent-primary cursor-pointer"
              />
              <span className={cn(!normalized.hideHeadline ? "text-ink font-medium" : "text-muted line-through")}>
                Professional Headline
              </span>
            </label>
            {profile.photo && (
              <label className="flex items-center gap-2 rounded-control px-1.5 py-1 text-xs hover:bg-hover/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!normalized.hidePhoto}
                  onChange={() => onChange({ ...normalized, hidePhoto: !normalized.hidePhoto })}
                  className="size-3.5 rounded accent-primary cursor-pointer"
                />
                <span className={cn(!normalized.hidePhoto ? "text-ink font-medium" : "text-muted line-through")}>
                  Profile Photo
                </span>
              </label>
            )}
            <label className="flex items-center gap-2 rounded-control px-1.5 py-1 text-xs hover:bg-hover/60 cursor-pointer border-b border-line/60 pb-1.5 mb-0.5">
              <input
                type="checkbox"
                checked={!normalized.hideEntrySkills}
                onChange={() => onChange({ ...normalized, hideEntrySkills: !normalized.hideEntrySkills })}
                className="size-3.5 rounded accent-primary cursor-pointer"
              />
              <span className={cn(!normalized.hideEntrySkills ? "text-ink font-medium" : "text-muted line-through")}>
                Role &amp; Project Skill Tags
              </span>
            </label>
            {visibleContacts.length === 0 ? (
              <p className="px-1 py-1 text-[11px] text-muted">No contact fields filled in Profile yet.</p>
            ) : (
              normalized.contactOrder.map((key, idx) => {
                if (!hasContactValue(profile, key)) return null;
                const checked = !normalized.hiddenContacts.includes(key);
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-1.5 rounded-control px-1.5 py-1 text-xs hover:bg-hover/60"
                  >
                    <label className="flex flex-1 items-center gap-2 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleContactVisibility(key)}
                        className="size-3.5 rounded accent-primary cursor-pointer"
                      />
                      <span className={cn("truncate", checked ? "text-ink font-medium" : "text-muted line-through")}>
                        {CONTACT_LABELS[key]}
                      </span>
                    </label>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Move ${CONTACT_LABELS[key]} up`}
                        disabled={idx === 0}
                        onClick={() => moveContact(idx, idx - 1)}
                        className="rounded p-0.5 text-muted hover:text-ink disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="size-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${CONTACT_LABELS[key]} down`}
                        disabled={idx === normalized.contactOrder.length - 1}
                        onClick={() => moveContact(idx, idx + 1)}
                        className="rounded p-0.5 text-muted hover:text-ink disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="size-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Resume Sections Order & Toggle */}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleSectionDragEnd}>
        <SortableContext items={normalized.sectionOrder} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-1.5">
            {normalized.sectionOrder.map((key, index) => {
              const checked = !normalized.hiddenSections.includes(key);
              const totalCount = getSectionCount(profile, key);
              const isReorderable = REORDERABLE_SECTIONS.has(key);
              const rawItems = isReorderable ? getSectionItems(profile, key as ReorderableSectionKey) : [];
              const sortedItems = isReorderable
                ? sortItemsForSidebar(
                    rawItems,
                    (item) => item.id,
                    normalized.itemOrder?.[key as ReorderableSectionKey],
                  )
                : [];
              const hiddenItemSet = new Set(normalized.hiddenItems?.[key as ReorderableSectionKey] ?? []);
              const expanded = expandedSections.has(key);

              return (
                <SortableSectionRow
                  key={key}
                  id={key}
                  label={SECTION_LABELS[key]}
                  checked={checked}
                  countLabel={
                    isReorderable && sortedItems.length > 0
                      ? `${sortedItems.filter((i) => !hiddenItemSet.has(i.id)).length}/${sortedItems.length}`
                      : totalCount > 0
                        ? String(totalCount)
                        : "Empty"
                  }
                  empty={totalCount === 0}
                  canMoveUp={index > 0}
                  canMoveDown={index < normalized.sectionOrder.length - 1}
                  expandable={isReorderable && sortedItems.length > 0}
                  expanded={expanded}
                  onToggle={() => toggleSectionVisibility(key)}
                  onMoveUp={() => moveSection(index, index - 1)}
                  onMoveDown={() => moveSection(index, index + 1)}
                  onToggleExpand={() => toggleExpand(key)}
                >
                  {expanded && isReorderable && sortedItems.length > 0 && (
                    <div className="flex flex-col gap-1 border-t border-line/70 px-2.5 py-2 bg-surface/40">
                      {sortedItems.map((item, itemIdx) => {
                        const itemChecked = !hiddenItemSet.has(item.id);
                        const orderedIds = sortedItems.map((i) => i.id);
                        return (
                          <div key={item.id} className="flex flex-col gap-1">
                            <div className="flex items-center justify-between gap-1.5 rounded-control px-1.5 py-1 text-[11px] hover:bg-hover/60">
                              <label className="flex flex-1 items-center gap-1.5 min-w-0 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={itemChecked}
                                  onChange={() => toggleItemVisibility(key as ReorderableSectionKey, item.id)}
                                  className="size-3 rounded accent-primary cursor-pointer shrink-0"
                                />
                                <span className={cn("truncate", itemChecked ? "text-ink" : "text-muted line-through")}>
                                  {item.label}
                                </span>
                              </label>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  aria-label={`Move ${item.label} up`}
                                  disabled={itemIdx === 0}
                                  onClick={() =>
                                    moveItem(key as ReorderableSectionKey, orderedIds, itemIdx, itemIdx - 1)
                                  }
                                  className="rounded p-0.5 text-muted hover:text-ink disabled:opacity-25 cursor-pointer"
                                >
                                  <ArrowUp className="size-3" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Move ${item.label} down`}
                                  disabled={itemIdx === sortedItems.length - 1}
                                  onClick={() =>
                                    moveItem(key as ReorderableSectionKey, orderedIds, itemIdx, itemIdx + 1)
                                  }
                                  className="rounded p-0.5 text-muted hover:text-ink disabled:opacity-25 cursor-pointer"
                                >
                                  <ArrowDown className="size-3" />
                                </button>
                              </div>
                            </div>
                            {itemChecked && item.subSkills && item.subSkills.length > 0 && (
                              <div className="flex flex-wrap gap-1 pl-6 pr-1 pb-1">
                                {item.subSkills.map((skill) => {
                                  const skillVisible = !hiddenSkillSet.has(skill.id);
                                  return (
                                    <button
                                      key={skill.id}
                                      type="button"
                                      onClick={() => toggleSkillVisibility(skill.id)}
                                      className={cn(
                                        "rounded-full border px-1.5 py-0.5 text-[10px] transition-colors cursor-pointer",
                                        skillVisible
                                          ? "border-primary/30 bg-primary/10 text-ink hover:bg-primary/20"
                                          : "border-line bg-track/50 text-muted line-through hover:text-ink",
                                      )}
                                      title={skillVisible ? `Hide ${skill.name}` : `Show ${skill.name}`}
                                    >
                                      {skill.name}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </SortableSectionRow>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
    </aside>
  );
}

function SortableSectionRow({
  id,
  label,
  checked,
  countLabel,
  empty,
  canMoveUp,
  canMoveDown,
  expandable,
  expanded,
  onToggle,
  onMoveUp,
  onMoveDown,
  onToggleExpand,
  children,
}: {
  id: string;
  label: string;
  checked: boolean;
  countLabel: string;
  empty: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  expandable: boolean;
  expanded: boolean;
  onToggle: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleExpand: () => void;
  children?: React.ReactNode;
}) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, transform, transition, isDragging } =
    useSortable({ id });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "rounded-card border border-line-card bg-card shadow-xs transition-colors",
        isDragging && "relative z-20 opacity-90 shadow-menu border-primary/40",
        !checked && "opacity-70",
      )}
    >
      <div className="flex items-center gap-1.5 px-2 py-2">
        <button
          ref={setActivatorNodeRef}
          type="button"
          aria-label={`Drag ${label}`}
          className="cursor-grab active:cursor-grabbing rounded p-0.5 text-muted hover:text-ink touch-none"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-3.5" />
        </button>

        <input
          type="checkbox"
          aria-label={`Include ${label}`}
          checked={checked}
          onChange={onToggle}
          className="size-3.5 rounded accent-primary cursor-pointer shrink-0"
        />

        <button
          type="button"
          onClick={expandable ? onToggleExpand : onToggle}
          className="flex flex-1 items-center justify-between gap-1 min-w-0 text-left cursor-pointer"
        >
          <span className={cn("text-xs font-medium truncate", checked ? "text-ink" : "text-muted line-through")}>
            {label}
          </span>
          <span className={cn("text-[10px] tabular-nums shrink-0", empty ? "text-muted/60" : "text-muted")}>
            {countLabel}
          </span>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            aria-label={`Move ${label} up`}
            disabled={!canMoveUp}
            onClick={onMoveUp}
            className="rounded p-0.5 text-muted hover:text-ink disabled:opacity-25 cursor-pointer"
          >
            <ArrowUp className="size-3" />
          </button>
          <button
            type="button"
            aria-label={`Move ${label} down`}
            disabled={!canMoveDown}
            onClick={onMoveDown}
            className="rounded p-0.5 text-muted hover:text-ink disabled:opacity-25 cursor-pointer"
          >
            <ArrowDown className="size-3" />
          </button>
          {expandable && (
            <button
              type="button"
              aria-label={`Manage ${label} items`}
              onClick={onToggleExpand}
              className="rounded p-0.5 text-muted hover:text-ink cursor-pointer"
            >
              {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
            </button>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}

