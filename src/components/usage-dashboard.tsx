"use client";

import { useState } from "react";
import {
  Activity,
  Cpu,
  RefreshCw,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileSearch,
  UploadCloud,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { TokenUsageSummaryData } from "@/lib/db";

const OPERATION_LABELS: Record<string, { label: string; icon: typeof Sparkles }> = {
  curate_resume: { label: "Resume Tailoring", icon: Sparkles },
  analyze_job: { label: "Job Description Analysis", icon: FileSearch },
  parse_cv: { label: "CV Import & Parsing", icon: UploadCloud },
  other: { label: "Other AI Call", icon: Cpu },
};

const TIMEFRAMES = [
  { label: "All time", value: "all" },
  { label: "Last 30 days", value: "30" },
  { label: "Last 7 days", value: "7" },
  { label: "Today", value: "1" },
];

function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

function formatDateTime(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function UsageDashboard({
  initialSummary,
  isAdmin,
}: {
  initialSummary: TokenUsageSummaryData;
  isAdmin: boolean;
}) {
  const [summary, setSummary] = useState<TokenUsageSummaryData>(initialSummary);
  const [timeframe, setTimeframe] = useState<string>("all");
  const [selectedUserId, setSelectedUserId] = useState<string>("all");
  const [loading, setLoading] = useState(false);

  const loadUsage = async (nextTimeframe = timeframe, nextUserId = selectedUserId) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nextTimeframe !== "all") params.set("days", nextTimeframe);
      if (isAdmin && nextUserId !== "all") params.set("userId", nextUserId);
      const res = await fetch(`/api/usage?${params.toString()}`);
      const data = await res.json();
      if (data.success && data.summary) {
        setSummary(data.summary);
      }
    } finally {
      setLoading(false);
    }
  };

  const { totals, todayTotals, byModel, byOperation, byUser, recentLogs } = summary;
  const maxModelTokens = Math.max(1, ...byModel.map((m) => m.totalTokens));

  return (
    <div className="flex flex-1 flex-col min-w-0 bg-paper">
      <PageHeader
        title="Model & Token Usage"
        description={
          isAdmin
            ? "Complete system-wide audit log of every LLM request, model, and token consumed across all accounts."
            : "Exact audit trail of every AI call, model used, and prompt/completion token consumed."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-control border border-line-card bg-card p-0.5">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.value}
                  type="button"
                  onClick={() => {
                    setTimeframe(tf.value);
                    loadUsage(tf.value, selectedUserId);
                  }}
                  className={cn(
                    "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    timeframe === tf.value
                      ? "bg-primary text-on-primary font-semibold"
                      : "text-muted hover:text-ink"
                  )}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            {isAdmin && byUser.length > 0 && (
              <select
                aria-label="Filter by account"
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  loadUsage(timeframe, e.target.value);
                }}
                className="h-8 rounded-control border border-line-card bg-card px-2.5 text-xs text-ink"
              >
                <option value="all">All accounts</option>
                {byUser.map((u) => (
                  <option key={u.userId} value={u.userId}>
                    {u.userName || u.userEmail || u.userId}
                  </option>
                ))}
              </select>
            )}

            <Button
              variant="secondary"
              size="sm"
              disabled={loading}
              onClick={() => loadUsage(timeframe, selectedUserId)}
              className="flex items-center gap-1.5"
            >
              <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
              <span>Refresh</span>
            </Button>
          </div>
        }
      />

      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-8 pt-2 pb-24">
        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-card border border-line-card bg-card p-5 shadow-xs flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Total Tokens</span>
              <Activity className="size-4 text-primary" />
            </div>
            <div className="font-serif text-3xl font-bold tabular-nums text-ink">
              {formatNumber(totals.totalTokens)}
            </div>
            <div className="text-xs text-muted">
              Today: <span className="font-medium text-ink tabular-nums">{formatNumber(todayTotals.totalTokens)}</span>
              {totals.costUsd > 0 && (
                <>
                  {" · "}
                  <span className="font-medium text-ink">${totals.costUsd.toFixed(4)}</span>
                </>
              )}
            </div>
          </div>

          <div className="rounded-card border border-line-card bg-card p-5 shadow-xs flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Input (Prompt) Tokens</span>
              <ArrowUpRight className="size-4 text-accent" />
            </div>
            <div className="font-serif text-3xl font-bold tabular-nums text-ink">
              {formatNumber(totals.promptTokens)}
            </div>
            <div className="text-xs text-muted">
              {totals.cachedTokens > 0
                ? `${formatNumber(totals.cachedTokens)} cached`
                : "Sent in prompts & system context"}
            </div>
          </div>

          <div className="rounded-card border border-line-card bg-card p-5 shadow-xs flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Output (Completion) Tokens</span>
              <ArrowDownLeft className="size-4 text-success" />
            </div>
            <div className="font-serif text-3xl font-bold tabular-nums text-ink">
              {formatNumber(totals.completionTokens)}
            </div>
            <div className="text-xs text-muted">
              {totals.reasoningTokens > 0
                ? `${formatNumber(totals.reasoningTokens)} reasoning`
                : "Generated responses & JSON"}
            </div>
          </div>

          <div className="rounded-card border border-line-card bg-card p-5 shadow-xs flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Tracked AI Calls</span>
              <Cpu className="size-4 text-primary" />
            </div>
            <div className="font-serif text-3xl font-bold tabular-nums text-ink">
              {formatNumber(totals.calls)}
            </div>
            <div className="text-xs text-muted">
              <span className="text-success font-medium">{totals.exactCalls} exact</span>
              {totals.estimatedCalls > 0 && (
                <>
                  {" · "}
                  <span>{totals.estimatedCalls} estimated</span>
                </>
              )}
              {totals.failedCalls > 0 && (
                <>
                  {" · "}
                  <span className="text-danger">{totals.failedCalls} failed</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Breakdown by Model & Operation */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-card border border-line-card bg-card p-6 shadow-xs flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="size-4 text-primary" />
                <h2 className="font-serif text-lg font-semibold text-ink">Consumption by Model</h2>
              </div>
              <span className="text-xs text-muted">{byModel.length} model{byModel.length === 1 ? "" : "s"}</span>
            </div>

            {byModel.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">
                No AI calls recorded in this timeframe yet. Tailor a job or import a CV to see model & token usage.
              </p>
            ) : (
              <div className="flex flex-col gap-3.5">
                {byModel.map((m) => {
                  const pct = Math.max(3, Math.round((m.totalTokens / maxModelTokens) * 100));
                  return (
                    <div key={`${m.provider}:${m.model}`} className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-semibold text-ink truncate">{m.model}</span>
                          <span className="rounded bg-track px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted">
                            {m.provider}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-muted tabular-nums">
                          <span>{m.calls} call{m.calls === 1 ? "" : "s"}</span>
                          <span>{formatNumber(m.promptTokens)} in</span>
                          <span>{formatNumber(m.completionTokens)} out</span>
                          <span className="font-semibold text-ink">{formatNumber(m.totalTokens)} total</span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-track">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-card border border-line-card bg-card p-6 shadow-xs flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-accent" />
                <h2 className="font-serif text-lg font-semibold text-ink">By Feature</h2>
              </div>
            </div>

            {byOperation.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No operations recorded yet.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {byOperation.map((op) => {
                  const meta = OPERATION_LABELS[op.operation] || OPERATION_LABELS.other;
                  const Icon = meta.icon;
                  return (
                    <div
                      key={op.operation}
                      className="flex items-center justify-between rounded-control border border-line bg-surface/60 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="size-4 text-primary shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-semibold text-ink truncate">{meta.label}</span>
                          <span className="text-[11px] text-muted">
                            {op.calls} call{op.calls === 1 ? "" : "s"} · {formatNumber(op.promptTokens)} in / {formatNumber(op.completionTokens)} out
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-ink shrink-0">
                        {formatNumber(op.totalTokens)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Admin: Per-user usage table */}
        {isAdmin && byUser.length > 0 && (
          <div className="rounded-card border border-line-card bg-card p-6 shadow-xs flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Users className="size-4 text-primary" />
                <h2 className="font-serif text-lg font-semibold text-ink">Usage by Account</h2>
              </div>
              <span className="text-xs text-muted">{byUser.length} account{byUser.length === 1 ? "" : "s"}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-2 pr-4">Account</th>
                    <th className="py-2 px-3 text-right">Calls</th>
                    <th className="py-2 px-3 text-right">Prompt</th>
                    <th className="py-2 px-3 text-right">Completion</th>
                    <th className="py-2 px-3 text-right">Total Tokens</th>
                    <th className="py-2 pl-3 text-right">Last Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {byUser.map((u) => (
                    <tr key={u.userId}>
                      <td className="py-2.5 pr-4">
                        <div className="font-medium text-ink">{u.userName}</div>
                        {u.userEmail && <div className="text-[11px] text-muted">{u.userEmail}</div>}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-muted">{formatNumber(u.calls)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-muted">{formatNumber(u.promptTokens)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-muted">{formatNumber(u.completionTokens)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-ink">{formatNumber(u.totalTokens)}</td>
                      <td className="py-2.5 pl-3 text-right text-muted">{formatDateTime(u.lastUsedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Detailed Audit Log */}
        <div className="rounded-card border border-line-card bg-card p-6 shadow-xs flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-primary" />
              <h2 className="font-serif text-lg font-semibold text-ink">Request Audit Log</h2>
            </div>
            <span className="text-xs text-muted">Latest {recentLogs.length} requests</span>
          </div>

          {recentLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No tracked AI requests yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-2 pr-3">Time</th>
                    {isAdmin && <th className="py-2 px-3">Account</th>}
                    <th className="py-2 px-3">Operation</th>
                    <th className="py-2 px-3">Model</th>
                    <th className="py-2 px-3 text-right">Input</th>
                    <th className="py-2 px-3 text-right">Output</th>
                    <th className="py-2 px-3 text-right">Total</th>
                    <th className="py-2 px-3 text-right">Latency</th>
                    <th className="py-2 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {recentLogs.map((log) => {
                    const opLabel = OPERATION_LABELS[log.operation]?.label ?? log.operation;
                    return (
                      <tr key={log.id} className="hover:bg-hover/40">
                        <td className="py-2.5 pr-3 whitespace-nowrap text-muted">{formatDateTime(log.createdAt)}</td>
                        {isAdmin && (
                          <td className="py-2.5 px-3 whitespace-nowrap text-ink">
                            {log.userName || log.userEmail || "System"}
                          </td>
                        )}
                        <td className="py-2.5 px-3 whitespace-nowrap text-ink font-medium">{opLabel}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="font-mono text-ink">{log.model}</span>
                          <span className="ml-1.5 rounded bg-track px-1 py-0.5 text-[10px] uppercase text-muted">
                            {log.provider}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-muted">{formatNumber(log.promptTokens)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-muted">{formatNumber(log.completionTokens)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-ink">
                          {formatNumber(log.totalTokens)}
                          {log.estimated && (
                            <span className="ml-1 text-[10px] font-normal text-muted" title="Provider did not return usage metadata; estimated from character count">
                              (est)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-muted">
                          {log.durationMs > 0 ? `${(log.durationMs / 1000).toFixed(1)}s` : "—"}
                        </td>
                        <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                          {log.status === "success" ? (
                            <span className="inline-flex items-center gap-1 text-success">
                              <CheckCircle2 className="size-3.5" />
                              <span>OK</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-danger">
                              <AlertTriangle className="size-3.5" />
                              <span>Error</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

