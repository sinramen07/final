"use client";

import { useEffect } from "react";
import type { CourseRow } from "@/lib/courses";
import { CloseIcon } from "@/components/icons";

interface CourseDetailDrawerProps {
  course: CourseRow | null;
  onClose: () => void;
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  const display =
    value === null || value === undefined || value === "" ? "—" : String(value);

  return (
    <div className="rounded-md border border-border/70 bg-muted/35 px-3 py-2">
      <dt className="text-[11px] font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-xs font-medium text-foreground break-words">
        {display}
      </dd>
    </div>
  );
}

export function CourseDetailDrawer({
  course,
  onClose,
}: CourseDetailDrawerProps) {
  useEffect(() => {
    if (!course) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [course, onClose]);

  if (!course) return null;

  const capacity = course.정원 ?? 0;
  const enrolled = course.수강 ?? 0;
  const male = course["수강(남)"] ?? 0;
  const female = course["수강(여)"] ?? 0;
  const retake = course.재수강 ?? 0;
  const fillRate = capacity > 0 ? Math.round((enrolled / capacity) * 100) : 0;
  const malePct = enrolled > 0 ? Math.round((male / enrolled) * 100) : 0;
  const femalePct = enrolled > 0 ? 100 - malePct : 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="강좌 상세 정보"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-card text-card-foreground shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                #{course.순번}
              </span>
              {course.학수번호 && (
                <span className="rounded bg-accent px-1.5 py-0.5 font-mono text-[11px] font-medium text-accent-foreground">
                  {course.학수번호}
                </span>
              )}
              {course.이수구분 && (
                <span className="rounded border border-border px-1.5 py-0.5 text-[11px] text-foreground">
                  {course.이수구분}
                </span>
              )}
              {course.원어강의 === "Y" && (
                <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                  원어강의
                </span>
              )}
            </div>
            <h2 className="mt-2 text-base font-semibold leading-snug text-foreground">
              {course.교과목명 || "(교과목명 없음)"}
            </h2>
            {course["교과목명(영문)"] && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {course["교과목명(영문)"]}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="상세 패널 닫기"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Enrollment Overview */}
          <section className="rounded-lg border border-border bg-background p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-foreground">
                수강 현황
              </span>
              <span className="font-mono text-xs font-semibold text-foreground">
                {enrolled} / {capacity}명 ({fillRate}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full transition-all ${
                  enrolled >= capacity && capacity > 0
                    ? "bg-amber-500"
                    : "bg-primary"
                }`}
                style={{ width: `${Math.min(fillRate, 100)}%` }}
              />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-md bg-muted/50 px-2 py-1.5">
                <div className="text-[11px] text-muted-foreground">남</div>
                <div className="font-mono text-xs font-semibold text-foreground">
                  {male}명 ({malePct}%)
                </div>
              </div>
              <div className="rounded-md bg-muted/50 px-2 py-1.5">
                <div className="text-[11px] text-muted-foreground">여</div>
                <div className="font-mono text-xs font-semibold text-foreground">
                  {female}명 ({femalePct}%)
                </div>
              </div>
              <div className="rounded-md bg-muted/50 px-2 py-1.5">
                <div className="text-[11px] text-muted-foreground">재수강</div>
                <div className="font-mono text-xs font-semibold text-foreground">
                  {retake}명
                </div>
              </div>
            </div>
          </section>

          {/* Basic Info */}
          <section>
            <h3 className="mb-2 text-xs font-semibold text-muted-foreground">
              기본 정보
            </h3>
            <dl className="grid grid-cols-2 gap-2">
              <DetailItem label="대학(원)" value={course["대학(원)"]} />
              <DetailItem label="학과(부)" value={course["학과(부)"]} />
              <DetailItem label="학년" value={course.학년} />
              <DetailItem label="학기" value={course.학기} />
              <DetailItem label="담당교수" value={course.담당교수} />
              <DetailItem label="교수 소속" value={course.소속} />
              <DetailItem label="이수구분" value={course.이수구분} />
              <DetailItem label="이수영역" value={course.이수영역} />
            </dl>
          </section>

          {/* Schedule & Location */}
          <section>
            <h3 className="mb-2 text-xs font-semibold text-muted-foreground">
              시간표 및 강의실
            </h3>
            <dl className="grid grid-cols-1 gap-2">
              <DetailItem label="강의실" value={course.강의실} />
              <DetailItem label="시간표(교시)" value={course["시간표(교시)"]} />
              <DetailItem label="시간표(시간)" value={course["시간표(시간)"]} />
            </dl>
          </section>

          {/* Credits & Type */}
          <section>
            <h3 className="mb-2 text-xs font-semibold text-muted-foreground">
              학점 및 수업 방식
            </h3>
            <dl className="grid grid-cols-2 gap-2">
              <DetailItem
                label="학점 / 시수"
                value={`${course.학점 ?? 0}학점 / ${course.시수 ?? 0}시간`}
              />
              <DetailItem
                label="이론 / 실습"
                value={`이론 ${course.이론 ?? 0} · 실습 ${course.실습 ?? 0}`}
              />
              <DetailItem label="교시유형" value={course.교시유형} />
              <DetailItem label="성적평가" value={course.성적평가} />
              <DetailItem label="수업구분" value={course.수업구분} />
              <DetailItem label="수업유형" value={course.수업유형} />
              <DetailItem label="집중이수제" value={course.집중이수제} />
              <DetailItem
                label="원어강의"
                value={course.원어강의 === "Y" ? "예 (Y)" : "아니오 (N)"}
              />
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
