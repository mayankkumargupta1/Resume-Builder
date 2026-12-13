import type { Metadata } from "next";
import { getAuthenticatedUserIdForPage, loadProfile, loadThemes, loadSettings } from "@/lib/profile-store";
import { getTailoredDraftById } from "@/lib/db";
import { ResumeWorkspace } from "@/components/resume-workspace";
import { PaperSize } from "@/lib/enums";

export const metadata: Metadata = {
  title: "Base resume & Themes · Resume Pipeline",
};

export const dynamic = "force-dynamic";

export default async function ResumePage({
  searchParams,
}: {
  searchParams: Promise<{ draftId?: string }>;
}) {
  const uid = await getAuthenticatedUserIdForPage();
  const resolvedParams = await searchParams;
  const draftId = resolvedParams?.draftId;

  const draft = draftId ? await getTailoredDraftById(uid, draftId, true) : null;
  const targetUserId = draft ? draft.user_id : uid;

  const profile = await loadProfile(targetUserId);
  const themes = await loadThemes(targetUserId);
  const settings = await loadSettings(targetUserId);

  const effectiveThemeId = draft?.theme_id || settings.baseThemeId || "editorial";
  const effectivePaper = (draft?.paper || settings.paper) === "A4" ? PaperSize.A4 : PaperSize.LETTER;
  const effectiveLanguage =
    draft && draft.language !== undefined && draft.language !== null
      ? draft.language
      : settings.language;
  const effectiveLayout = draft?.layout ?? settings.resumeLayout ?? null;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <ResumeWorkspace
        profile={profile}
        themes={themes}
        baseThemeId={effectiveThemeId}
        paper={effectivePaper}
        includeReferences={settings.includeReferences}
        language={effectiveLanguage}
        initialLayout={effectiveLayout}
        tailoredDraftId={draft?.id ?? null}
        tailoredUnits={draft?.units ?? null}
        tailoredTarget={draft ? { title: draft.title, company: draft.company } : null}
      />
    </div>
  );
}
