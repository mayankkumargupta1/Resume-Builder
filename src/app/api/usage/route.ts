import { NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth";
import { getTokenUsageSummary } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const user = await getOptionalUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please sign in to view token usage." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const daysParam = searchParams.get("days");
    const filterUserId = searchParams.get("userId");
    const limitParam = Number(searchParams.get("limit") || 100);

    const parsedDays =
      daysParam && daysParam !== "all" ? Number(daysParam) : null;
    const days =
      parsedDays !== null && Number.isFinite(parsedDays) && parsedDays > 0
        ? parsedDays
        : null;

    const isAdmin = user.role === "admin";
    const scopedUserId = isAdmin
      ? filterUserId && filterUserId !== "all"
        ? filterUserId
        : undefined
      : user.id;

    const summary = await getTokenUsageSummary({
      userId: scopedUserId,
      isAdmin,
      days,
      limit: Number.isFinite(limitParam) ? limitParam : 100,
    });

    return NextResponse.json({
      success: true,
      isAdmin,
      summary,
    });
  } catch (error: any) {
    console.error("Usage API error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load token usage." },
      { status: 500 }
    );
  }
}

