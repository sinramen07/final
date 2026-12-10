"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useCompletion } from "@ai-sdk/react";
import type { CourseRow } from "@/lib/courses";
import type { CourseAnalytics } from "@/lib/course-analytics";
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  RotateCcwIcon,
  SparklesIcon,
  SquareStopIcon,
} from "@/components/icons";

interface AiAnalysisPanelProps {
  open: boolean;
  runNonce: number;
  selectedCollege: string | null;
  selectedDepartment: string | null;
  scopeLabel: string;
  scopedCourses: CourseRow[];
  analytics: CourseAnalytics;
  onClose: () => void;
}

function buildDepartmentSummary(courses: CourseRow[]) {
  const deptMap = new Map<
    string,
    { count: number; enrolled: number; capacity: number; foreign: number }
  >();

  for (const c of courses) {
    const name = (c["학과(부)"] ?? "").trim() || "미지정";
    const acc = deptMap.get(name) ?? {
      count: 0,
      enrolled: 0,
      capacity: 0,
      foreign: 0,
    };
    acc.count += 1;
    acc.enrolled += c.수강 ?? 0;
    acc.capacity += c.정원 ?? 0;
    if (c.원어강의 === "Y") acc.foreign += 1;
    deptMap.set(name, acc);
  }

  return Array.from(deptMap.entries()).map(([name, acc]) => ({
    name,
    count: acc.count,
    totalEnrolled: acc.enrolled,
    totalCapacity: acc.capacity,
    avgFillRate:
      acc.capacity > 0
        ? Math.round((acc.enrolled / acc.capacity) * 1000) / 10
        : 0,
    foreignRatio:
      acc.count > 0 ? Math.round((acc.foreign / acc.count) * 1000) / 10 : 0,
  }));
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
}

function isTableStart(lines: string[], idx: number): boolean {
  const trimmed = lines[idx]?.trim() ?? "";
  return (
    trimmed.startsWith("|") &&
    idx + 1 < lines.length &&
    /^\|[\s:|-]+\|?$/.test(lines[idx + 1].trim())
  );
}

function isBlockStarter(lines: string[], idx: number): boolean {
  const trimmed = lines[idx]?.trim() ?? "";
  if (!trimmed) return true;
  if (trimmed.startsWith("```")) return true;
  if (/^-{3,}$/.test(trimmed) || /^\*{3,}$/.test(trimmed)) return true;
  if (
    trimmed.startsWith("# ") ||
    trimmed.startsWith("## ") ||
    trimmed.startsWith("### ")
  ) {
    return true;
  }
  if (trimmed.startsWith("> ")) return true;
  if (isTableStart(lines, idx)) return true;
  if (/^[-*]\s+/.test(trimmed)) return true;
  if (/^\d+\.\s+/.test(trimmed)) return true;
  return false;
}

function MarkdownPreview({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const startIdx = i;
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Strip accidental outer ```markdown fence if model emitted one
    if (trimmed.startsWith("```")) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^-{3,}$/.test(trimmed) || /^\*{3,}$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-4 border-border" />);
      i += 1;
      continue;
    }

    // Headings
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3
          key={`h3-${i}`}
          className="mt-4 mb-1.5 text-sm font-semibold text-foreground"
        >
          {renderInlineMarkdown(trimmed.slice(4))}
        </h3>
      );
      i += 1;
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2
          key={`h2-${i}`}
          className="mt-5 mb-2 border-b border-border/70 pb-1.5 text-base font-bold text-foreground"
        >
          {renderInlineMarkdown(trimmed.slice(3))}
        </h2>
      );
      i += 1;
      continue;
    }
    if (trimmed.startsWith("# ")) {
      blocks.push(
        <h1
          key={`h1-${i}`}
          className="mb-3 text-lg font-bold tracking-tight text-foreground"
        >
          {renderInlineMarkdown(trimmed.slice(2))}
        </h1>
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${startIdx}`}
          className="my-2.5 border-l-2 border-primary bg-accent/35 py-1.5 pr-3 pl-3 text-xs leading-relaxed text-foreground/90"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx}>{renderInlineMarkdown(ql)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Markdown Table
    if (isTableStart(lines, i)) {
      const parseRow = (rowStr: string) =>
        rowStr
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim());

      const headers = parseRow(trimmed);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseRow(lines[i]));
        i += 1;
      }

      blocks.push(
        <div
          key={`tbl-${startIdx}`}
          className="custom-scrollbar my-3 overflow-x-auto rounded-md border border-border"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                {headers.map((h, idx) => (
                  <th
                    key={idx}
                    className="px-2.5 py-2 font-semibold text-foreground"
                  >
                    {renderInlineMarkdown(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="hover:bg-muted/25">
                  {r.map((cell, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 text-foreground/90">
                      {renderInlineMarkdown(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul
          key={`ul-${startIdx}`}
          className="my-2 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-foreground/90"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${startIdx}`}
          className="my-2 list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-foreground/90"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Normal paragraph (guaranteed to consume at least one line)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length && !isBlockStarter(lines, i)) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p
        key={`p-${startIdx}`}
        className="my-2 text-[13px] leading-relaxed text-foreground/90"
      >
        {renderInlineMarkdown(paraLines.join(" "))}
      </p>
    );
  }

  return <div>{blocks}</div>;
}

export function AiAnalysisPanel({
  open,
  runNonce,
  selectedCollege,
  selectedDepartment,
  scopeLabel,
  scopedCourses,
  analytics,
  onClose,
}: AiAnalysisPanelProps) {
  const [viewMode, setViewMode] = useState<"preview" | "raw">("preview");
  const [copied, setCopied] = useState(false);
  const [analyzedScopeLabel, setAnalyzedScopeLabel] = useState<string>("");
  const lastRunNonceRef = useRef<number>(0);

  const { completion, complete, isLoading, error, stop } = useCompletion({
    api: "/api/analyze",
    streamProtocol: "text",
    throttle: 50,
  });

  const triggerAnalysis = useCallback(() => {
    const subUnitSummary =
      selectedCollege === null
        ? analytics.collegeSummary.map((c) => ({
            name: c.name,
            count: c.count,
            totalEnrolled: c.totalEnrolled,
            totalCapacity: c.totalCapacity,
            avgFillRate: c.avgFillRate,
            foreignRatio: c.foreignRatio,
          }))
        : selectedDepartment === null
        ? buildDepartmentSummary(scopedCourses)
        : undefined;

    const topEnrolledCourses = [...scopedCourses]
      .sort((a, b) => (b.수강 ?? 0) - (a.수강 ?? 0))
      .slice(0, 5)
      .map((c) => ({
        title: c.교과목명 ?? "(미지정)",
        department: c["학과(부)"] ?? "—",
        professor: c.담당교수 ?? "—",
        category: c.이수구분 ?? "—",
        enrolled: c.수강 ?? 0,
        capacity: c.정원 ?? 0,
        fillRate:
          (c.정원 ?? 0) > 0
            ? Math.round(((c.수강 ?? 0) / (c.정원 ?? 1)) * 1000) / 10
            : 0,
      }));

    const highDemandCourses = [...scopedCourses]
      .filter((c) => (c.정원 ?? 0) >= 10)
      .sort((a, b) => {
        const rA = (a.수강 ?? 0) / (a.정원 ?? 1);
        const rB = (b.수강 ?? 0) / (b.정원 ?? 1);
        return rB - rA;
      })
      .slice(0, 5)
      .map((c) => ({
        title: c.교과목명 ?? "(미지정)",
        department: c["학과(부)"] ?? "—",
        professor: c.담당교수 ?? "—",
        enrolled: c.수강 ?? 0,
        capacity: c.정원 ?? 0,
        fillRate:
          (c.정원 ?? 0) > 0
            ? Math.round(((c.수강 ?? 0) / (c.정원 ?? 1)) * 1000) / 10
            : 0,
      }));

    setAnalyzedScopeLabel(scopeLabel);

    void complete(scopeLabel, {
      body: {
        scopeLabel,
        college: selectedCollege,
        department: selectedDepartment,
        kpi: analytics.kpi,
        byCategory: analytics.byCategory,
        byMethod: analytics.byMethod.map(
          ({ name, count, ratio, totalEnrolled }) => ({
            name,
            count,
            ratio,
            totalEnrolled,
          })
        ),
        byCredit: analytics.byCredit.map(
          ({ name, count, ratio, totalEnrolled }) => ({
            name,
            count,
            ratio,
            totalEnrolled,
          })
        ),
        topProfessors: analytics.topProfessors,
        byWeekday: analytics.byWeekday,
        unscheduledCount: analytics.unscheduledCount,
        byTimeSlot: analytics.byTimeSlot.map(
          ({ label, count, ratio, totalEnrolled }) => ({
            label,
            count,
            ratio,
            totalEnrolled,
          })
        ),
        subUnitSummary,
        topEnrolledCourses,
        highDemandCourses,
      },
    });
  }, [
    analytics,
    complete,
    scopeLabel,
    scopedCourses,
    selectedCollege,
    selectedDepartment,
  ]);

  useEffect(() => {
    if (open && runNonce > 0 && runNonce !== lastRunNonceRef.current) {
      lastRunNonceRef.current = runNonce;
      const timer = window.setTimeout(() => {
        triggerAnalysis();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [open, runNonce, triggerAnalysis]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const cleanMarkdown = completion
    .replace(/^```(?:markdown|md)?\s*\n?/i, "")
    .replace(/\n?```\s*$/i, "")
    .trim();

  const handleDownloadMarkdown = () => {
    if (!cleanMarkdown) return;
    const today = new Date().toISOString().slice(0, 10);
    const safeScope = (analyzedScopeLabel || scopeLabel)
      .replace(/[<>:"/\\|?*›\s]+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "");
    const fileName = `AI_강의분석_${safeScope || "전체"}_${today}.md`;

    const blob = new Blob([`${cleanMarkdown}\n`], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    if (!cleanMarkdown) return;
    try {
      await navigator.clipboard.writeText(cleanMarkdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI 강의 분석 리포트"
        className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-border bg-card text-card-foreground shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                <SparklesIcon className="h-3 w-3" />
                Gemini 3.1 Flash-Lite
              </span>
              {isLoading ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                  분석 생성 중...
                </span>
              ) : cleanMarkdown ? (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  분석 완료
                </span>
              ) : null}
            </div>
            <h2 className="mt-2 truncate text-base font-bold text-foreground">
              AI 강의 현황 분석 · {analyzedScopeLabel || scopeLabel}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              총 {analytics.kpi.totalCourses.toLocaleString()}강좌 · 수강{" "}
              {analytics.kpi.totalEnrolled.toLocaleString()}명 · 평균 수강률{" "}
              {analytics.kpi.avgFillRate}%
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="AI 분석 패널 닫기"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-5 py-2.5">
          {/* Preview / Raw MD Toggle */}
          <div className="inline-flex rounded-md border border-border bg-background p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                viewMode === "preview"
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              미리보기
            </button>
            <button
              type="button"
              onClick={() => setViewMode("raw")}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                viewMode === "raw"
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              원본 MD
            </button>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            {isLoading ? (
              <button
                type="button"
                onClick={stop}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-2.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/15"
              >
                <SquareStopIcon className="h-3.5 w-3.5" />
                생성 중지
              </button>
            ) : (
              <button
                type="button"
                onClick={triggerAnalysis}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                <RotateCcwIcon className="h-3.5 w-3.5" />
                다시 분석
              </button>
            )}

            <button
              type="button"
              disabled={!cleanMarkdown}
              onClick={handleCopy}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-40"
            >
              {copied ? (
                <>
                  <CheckIcon className="h-3.5 w-3.5 text-primary" />
                  복사됨
                </>
              ) : (
                <>
                  <CopyIcon className="h-3.5 w-3.5" />
                  복사
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!cleanMarkdown || isLoading}
              onClick={handleDownloadMarkdown}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-2xs transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              MD 다운로드
            </button>
          </div>
        </div>

        {/* Report Body */}
        <div className="custom-scrollbar flex-1 overflow-y-auto px-5 py-5">
          {error && (
            <div className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive">
              <div className="font-semibold">
                AI 분석 요청 중 오류가 발생했습니다.
              </div>
              <p className="mt-1 opacity-90">{error.message}</p>
            </div>
          )}

          {isLoading && !cleanMarkdown && (
            <div className="space-y-3 py-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <SparklesIcon className="h-4 w-4 animate-pulse text-primary" />
                <span>
                  Gemini 3.1 Flash-Lite가 {scopeLabel} 강의 현황을 분석하고
                  있습니다...
                </span>
              </div>
              <div className="h-6 w-2/3 animate-pulse rounded bg-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-muted/70" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-muted/70" />
              <div className="mt-4 h-28 w-full animate-pulse rounded-lg bg-muted/50" />
              <div className="h-4 w-4/5 animate-pulse rounded bg-muted/70" />
            </div>
          )}

          {cleanMarkdown &&
            (viewMode === "preview" ? (
              <article className="max-w-none">
                <MarkdownPreview content={cleanMarkdown} />
              </article>
            ) : (
              <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">
                {cleanMarkdown}
              </pre>
            ))}
        </div>
      </div>
    </div>
  );
}
