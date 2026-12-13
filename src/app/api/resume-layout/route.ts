import { NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth";
import { loadSettings, saveSettings } from "@/lib/profile-store";
import type { ResumeLayoutConfig } from "@/lib/resume-layout";

export async function PATCH(req: Request) {
  try {
    const user = await getOptionalUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in to save layout." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      resumeLayout?: ResumeLayoutConfig;
      baseThemeId?: string;
      paper?: "A4" | "LETTER";
      language?: string | null;
    };

    const current = await loadSettings(user.id);
    const nextLayout = body.resumeLayout ?? current.resumeLayout;
    const includeReferences = nextLayout
      ? !nextLayout.hiddenSections.includes("references")
      : current.includeReferences;

    const updated = {
      ...current,
      ...(body.baseThemeId !== undefined ? { baseThemeId: body.baseThemeId } : {}),
      ...(body.paper !== undefined ? { paper: body.paper } : {}),
      ...(body.language !== undefined ? { language: body.language } : {}),
      ...(nextLayout !== undefined ? { resumeLayout: nextLayout } : {}),
      includeReferences,
    };

    await saveSettings(updated, user.id);
    return NextResponse.json({ success: true, settings: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to save resume layout." },
      { status: 500 }
    );
  }
}

