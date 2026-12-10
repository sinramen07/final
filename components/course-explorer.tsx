"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import {
  getCollegeEmoji,
  isGyoyangCoreCourse,
  isGyoyangPassNpCourse,
  isKmoocCourse,
  isOcuCourse,
  isOcuOrKmoocCourse,
  type CourseRow,
  type SelectedScope,
  type SidebarCollege,
} from "@/lib/courses";
import { computeCourseAnalytics } from "@/lib/course-analytics";
import { CourseSidebar } from "@/components/course-sidebar";
import { CourseAnalyticsCharts } from "@/components/course-analytics-charts";
import { AiAnalysisPanel } from "@/components/ai-analysis-panel";
import { CourseDetailDrawer } from "@/components/course-detail-drawer";
import {
  BarChartIcon,
  BookOpenIcon,
  ChevronRightIcon,
  CloseIcon,
  GlobeIcon,
  LayersIcon,
  MenuIcon,
  RotateCcwIcon,
  SearchIcon,
  SparklesIcon,
  UsersIcon,
} from "@/components/icons";

interface CourseExplorerProps {
  courses: CourseRow[];
  colleges: SidebarCollege[];
}

type SortKey =
  | "order"
  | "title"
  | "enrolledDesc"
  | "fillRateDesc"
  | "creditDesc";

const PAGE_SIZE = 50;

const CATEGORY_BADGE_MAP: Record<string, string> = {
  전공기초:
    "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25",
  전공핵심:
    "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  전공심화:
    "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25",
  기초교양:
    "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
  핵심교양:
    "bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25",
  심화교양:
    "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25",
};

const THEME_EVENT = "course-explorer-theme-change";

function subscribeTheme(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(THEME_EVENT, callback);
  media.addEventListener("change", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    media.removeEventListener("change", callback);
  };
}

function getThemeSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  const saved = localStorage.getItem("theme");
  if (saved === "dark") return true;
  if (saved === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function getServerThemeSnapshot(): boolean {
  return false;
}

export function CourseExplorer({ courses, colleges }: CourseExplorerProps) {
  const [selected, setSelected] = useState<SelectedScope>({ kind: "all" });
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [gradeFilter, setGradeFilter] = useState("ALL");
  const [gradingFilter, setGradingFilter] = useState("ALL");
  const [foreignOnly, setForeignOnly] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("order");
  const [page, setPage] = useState(1);
  const [activeCourse, setActiveCourse] = useState<CourseRow | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiRunNonce, setAiRunNonce] = useState(0);
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  const handleToggleTheme = () => {
    const next = !isDark;
    localStorage.setItem("theme", next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  // Base courses for the currently selected scope (before table search/filter)
  const scopedBaseCourses = useMemo(() => {
    return courses.filter((course) => {
      switch (selected.kind) {
        case "all":
          return true;
        case "college":
          return course["대학(원)"] === selected.college;
        case "department":
          return (
            course["대학(원)"] === selected.college &&
            course["학과(부)"] === selected.department
          );
        case "gyoyangCore":
          return isGyoyangCoreCourse(course);
        case "gyoyangPassNp":
          return isGyoyangPassNpCourse(course);
        case "ocuKmooc":
          if (selected.sub === "ocu") return isOcuCourse(course);
          if (selected.sub === "kmooc") return isKmoocCourse(course);
          return isOcuOrKmoocCourse(course);
        case "professor":
          return (course.담당교수 ?? "").trim() === selected.professor;
        case "keyword": {
          const kw = selected.query.trim().toLowerCase();
          const scopeHaystack = [
            course["대학(원)"],
            course["학과(부)"],
            course.교과목명,
            course["교과목명(영문)"],
            course.학수번호,
            course.담당교수,
            course.수업유형,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return scopeHaystack.includes(kw);
        }
      }
    });
  }, [courses, selected]);

  // Distinct filter options for current scope
  const filterOptions = useMemo(() => {
    const categories = new Set<string>();
    const grades = new Set<string>();
    const gradings = new Set<string>();
    for (const c of scopedBaseCourses) {
      if (c.이수구분) categories.add(c.이수구분);
      if (c.학년) grades.add(c.학년);
      if (c.성적평가) gradings.add(c.성적평가);
    }
    return {
      categories: Array.from(categories),
      grades: ["전학년", "1", "2", "3", "4"].filter((g) => grades.has(g)),
      gradings: Array.from(gradings),
    };
  }, [scopedBaseCourses]);

  // Filtered and sorted courses
  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = scopedBaseCourses.filter((course) => {
      if (categoryFilter !== "ALL" && course.이수구분 !== categoryFilter) {
        return false;
      }
      if (gradeFilter !== "ALL" && course.학년 !== gradeFilter) {
        return false;
      }
      if (gradingFilter !== "ALL" && course.성적평가 !== gradingFilter) {
        return false;
      }
      if (foreignOnly && course.원어강의 !== "Y") {
        return false;
      }
      if (availableOnly) {
        const cap = course.정원 ?? 0;
        const enr = course.수강 ?? 0;
        if (cap <= enr) return false;
      }
      if (q) {
        const haystack = [
          course.교과목명,
          course["교과목명(영문)"],
          course.학수번호,
          course.담당교수,
          course["학과(부)"],
          course.이수영역,
          course.강의실,
          course["시간표(시간)"],
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "order") return list;

    return [...list].sort((a, b) => {
      if (sortBy === "title") {
        return (a.교과목명 ?? "").localeCompare(b.교과목명 ?? "", "ko");
      }
      if (sortBy === "enrolledDesc") {
        return (b.수강 ?? 0) - (a.수강 ?? 0);
      }
      if (sortBy === "fillRateDesc") {
        const rateA = (a.정원 ?? 0) > 0 ? (a.수강 ?? 0) / (a.정원 ?? 1) : 0;
        const rateB = (b.정원 ?? 0) > 0 ? (b.수강 ?? 0) / (b.정원 ?? 1) : 0;
        return rateB - rateA;
      }
      if (sortBy === "creditDesc") {
        return (b.학점 ?? 0) - (a.학점 ?? 0);
      }
      return a.순번 - b.순번;
    });
  }, [
    scopedBaseCourses,
    categoryFilter,
    gradeFilter,
    gradingFilter,
    foreignOnly,
    availableOnly,
    searchQuery,
    sortBy,
  ]);

  const analytics = useMemo(
    () => computeCourseAnalytics(filteredCourses, courses, colleges),
    [filteredCourses, courses, colleges]
  );

  const { kpi } = analytics;

  const totalPages = Math.max(1, Math.ceil(filteredCourses.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedCourses = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCourses.slice(start, start + PAGE_SIZE);
  }, [filteredCourses, safePage]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    categoryFilter !== "ALL" ||
    gradeFilter !== "ALL" ||
    gradingFilter !== "ALL" ||
    foreignOnly ||
    availableOnly ||
    sortBy !== "order";

  const resetTableFilters = () => {
    setSearchQuery("");
    setCategoryFilter("ALL");
    setGradeFilter("ALL");
    setGradingFilter("ALL");
    setForeignOnly(false);
    setAvailableOnly(false);
    setSortBy("order");
  };

  const handleSelectScope = (scope: SelectedScope) => {
    setSelected(scope);
    setPage(1);
    resetTableFilters();
    if (scope.kind === "all") {
      setAiPanelOpen(false);
    }
  };

  const handleSelectCollegeFromChart = (collegeName: string) => {
    const nextScope: SelectedScope =
      selected.kind === "college" && selected.college === collegeName
        ? { kind: "all" }
        : { kind: "college", college: collegeName };
    handleSelectScope(nextScope);
  };

  const handleSelectCourseFromSidebar = (course: CourseRow) => {
    setActiveCourse(course);
  };

  const handleResetFilters = () => {
    resetTableFilters();
    setPage(1);
  };

  // Visibility flags aligned with requirements:
  // - 전체 개설강좌: 대학별 강좌 분석 요약 + 상세 강좌 정보 표시, AI 분석 미표시
  // - 대학(원) / 소속 학과 선택: AI 분석 + 해당 대학/학과 상세 강좌 정보 표시, 대학별 강좌 분석 요약 미표시
  // - 핵심교양 / 패스·논패스 교양 / OCU·K-MOOC / 교수·강의명 검색: 강좌 목록 + AI 분석 표시
  const canUseAiAnalysis = selected.kind !== "all";
  const showCollegeSummary = selected.kind === "all";
  const showCourseListSection = true;

  const selectedCollegeName: string | null =
    selected.kind === "college" || selected.kind === "department"
      ? selected.college
      : selected.kind === "gyoyangCore" ||
        selected.kind === "gyoyangPassNp" ||
        selected.kind === "ocuKmooc"
      ? "교양"
      : null;

  const selectedDepartmentName: string | null =
    selected.kind === "department"
      ? selected.department
      : selected.kind === "gyoyangCore"
      ? "핵심교양"
      : selected.kind === "gyoyangPassNp"
      ? "패스/논패스 교양"
      : selected.kind === "ocuKmooc"
      ? selected.sub === "ocu"
        ? "OCU"
        : selected.sub === "kmooc"
        ? "K-MOOC (케이묵)"
        : "OCU / K-MOOC"
      : null;

  const scopeMeta = useMemo(() => {
    switch (selected.kind) {
      case "all":
        return {
          title: "전체 개설강좌 분석",
          subtitle: `전체 ${colleges.length}개 대학(원) · ${courses.length.toLocaleString()}개 개설강좌 종합 대시보드`,
          label: "전체 대학",
          tableTitle: "상세 강좌 정보",
          tableSubtitle:
            "검색과 필터로 강좌를 좁혀보고, 행을 클릭해 30개 전체 상세 항목을 확인하세요.",
        };
      case "college":
        return {
          title: selected.college,
          subtitle: `${selected.college} 전체 소속 학과의 개설강좌 현황 및 인터랙티브 분석`,
          label: selected.college,
          tableTitle: `${selected.college} 상세 강좌 정보`,
          tableSubtitle: `${selected.college} 소속 개설 강좌만 표시됩니다. 검색과 필터로 강좌를 좁혀보고, 행을 클릭해 상세 정보를 확인하세요.`,
        };
      case "department":
        return {
          title: selected.department,
          subtitle: `${selected.college} 소속 ${selected.department}의 개설강좌 현황 및 인터랙티브 분석`,
          label: `${selected.college} › ${selected.department}`,
          tableTitle: `${selected.department} 상세 강좌 정보`,
          tableSubtitle: `${selected.college} ${selected.department} 개설 강좌만 표시됩니다. 행을 클릭해 30개 전체 상세 항목을 확인하세요.`,
        };
      case "gyoyangCore":
        return {
          title: "핵심교양",
          subtitle:
            "교양 영역 중 핵심교양 이수구분 강좌 목록 및 현황 분석 (행을 클릭해 상세 정보 확인)",
          label: "교양 › 핵심교양",
          tableTitle: "핵심교양 강좌 목록",
          tableSubtitle:
            "이수영역, 교과목명, 담당교수로 원하는 핵심교양 강좌를 바로 찾아보세요.",
        };
      case "gyoyangPassNp":
        return {
          title: "패스/논패스 교양",
          subtitle:
            "교양 영역 중 이수인정(P/NP) 성적평가 방식 강좌 목록 및 현황 분석",
          label: "교양 › 패스/논패스 교양",
          tableTitle: "패스/논패스 교양 강좌 목록",
          tableSubtitle:
            "이수인정(Pass/Non-Pass) 방식으로 평가되는 교양 강좌를 빠르게 찾아보세요.",
        };
      case "ocuKmooc": {
        const subTitle =
          selected.sub === "ocu"
            ? "OCU (열린사이버대학)"
            : selected.sub === "kmooc"
            ? "K-MOOC (케이묵)"
            : "OCU / K-MOOC";
        return {
          title: subTitle,
          subtitle:
            selected.sub === "ocu"
              ? "교양 영역 · 열린사이버대학(OCU) 원격 강좌 목록 및 현황 분석"
              : selected.sub === "kmooc"
              ? "교양 영역 · K-MOOC(케이묵) 온라인 공개 강좌 목록 및 현황 분석"
              : "교양 영역 · 열린사이버대학(OCU) 및 K-MOOC(케이묵) 강좌 통합 조회",
          label: `교양 › ${subTitle}`,
          tableTitle: `${subTitle} 강좌 목록`,
          tableSubtitle:
            "OCU 및 K-MOOC 개설 강좌의 수강인원, 평가방식, 학점 정보를 확인하세요.",
        };
      }
      case "professor":
        return {
          title: `${selected.professor} 교수 담당 강좌`,
          subtitle: `${selected.professor} 교수의 2026년 2학기 개설 강좌 목록 및 분석`,
          label: `교수 검색 › ${selected.professor}`,
          tableTitle: `${selected.professor} 교수 개설 강좌 목록`,
          tableSubtitle:
            "행을 클릭하면 강의실, 시간표, 수강 현황 등 30개 상세 정보를 확인할 수 있습니다.",
        };
      case "keyword":
        return {
          title: `"${selected.query}" 검색 결과`,
          subtitle: `대학·학과·강의명·교수명 통합 검색 결과 (${filteredCourses.length.toLocaleString()}강좌)`,
          label: `검색 결과 › ${selected.query}`,
          tableTitle: `"${selected.query}" 일치 강좌 목록`,
          tableSubtitle:
            "검색어와 일치하는 개설 강좌 목록입니다. 행을 클릭해 상세 정보를 확인하세요.",
        };
    }
  }, [selected, colleges.length, courses.length, filteredCourses.length]);

  const handleOpenAiAnalysis = () => {
    if (!canUseAiAnalysis) return;
    setAiPanelOpen(true);
    setAiRunNonce((n) => n + 1);
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Left Sidebar */}
      <CourseSidebar
        courses={courses}
        colleges={colleges}
        totalCount={courses.length}
        selected={selected}
        onSelect={handleSelectScope}
        onSelectCourse={handleSelectCourseFromSidebar}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Sticky Bar with Step-by-step Breadcrumb */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/95 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted lg:hidden"
                aria-label="사이드 메뉴 열기"
              >
                <MenuIcon className="h-4 w-4" />
              </button>

              {/* Step-by-step Breadcrumb */}
              <nav
                aria-label="소속대학 및 학과 경로"
                className="min-w-0 overflow-x-auto"
              >
                <ol className="flex items-center gap-1.5 whitespace-nowrap text-xs sm:text-sm">
                  <li className="flex items-center">
                    <button
                      type="button"
                      onClick={() => handleSelectScope({ kind: "all" })}
                      aria-current={selected.kind === "all" ? "page" : undefined}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors ${
                        selected.kind === "all"
                          ? "bg-accent font-semibold text-accent-foreground"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      <LayersIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>전체 대학</span>
                    </button>
                  </li>

                  {/* College / Gyoyang parent step */}
                  {(selected.kind === "college" ||
                    selected.kind === "department" ||
                    selected.kind === "gyoyangCore" ||
                    selected.kind === "gyoyangPassNp" ||
                    selected.kind === "ocuKmooc") && (
                    <>
                      <li
                        aria-hidden="true"
                        className="text-muted-foreground/70"
                      >
                        <ChevronRightIcon className="h-3.5 w-3.5" />
                      </li>
                      <li className="flex items-center">
                        <button
                          type="button"
                          onClick={() =>
                            handleSelectScope({
                              kind: "college",
                              college:
                                selected.kind === "college" ||
                                selected.kind === "department"
                                  ? selected.college
                                  : "교양",
                            })
                          }
                          aria-current={
                            selected.kind === "college" ? "page" : undefined
                          }
                          className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors ${
                            selected.kind === "college"
                              ? "bg-accent font-semibold text-accent-foreground"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          }`}
                        >
                          <span aria-hidden="true" className="text-sm leading-none">
                            {getCollegeEmoji(
                              selected.kind === "college" ||
                                selected.kind === "department"
                                ? selected.college
                                : "교양"
                            )}
                          </span>
                          <span className="hidden text-[10px] font-normal text-muted-foreground sm:inline">
                            소속대학
                          </span>
                          <span>
                            {selected.kind === "college" ||
                            selected.kind === "department"
                              ? selected.college
                              : "교양"}
                          </span>
                        </button>
                      </li>
                    </>
                  )}

                  {/* Department / Gyoyang sub-tab step */}
                  {(selected.kind === "department" ||
                    selected.kind === "gyoyangCore" ||
                    selected.kind === "gyoyangPassNp" ||
                    selected.kind === "ocuKmooc") && (
                    <>
                      <li
                        aria-hidden="true"
                        className="text-muted-foreground/70"
                      >
                        <ChevronRightIcon className="h-3.5 w-3.5" />
                      </li>
                      <li className="flex items-center">
                        <span
                          aria-current="page"
                          className="inline-flex items-center gap-1.5 rounded-md bg-primary/15 px-2.5 py-1 font-semibold text-primary"
                        >
                          <span className="hidden text-[10px] font-medium text-primary/75 sm:inline">
                            {selected.kind === "department" ? "학과" : "세부"}
                          </span>
                          <span>
                            {selected.kind === "department"
                              ? selected.department
                              : selected.kind === "gyoyangCore"
                              ? "핵심교양"
                              : selected.kind === "gyoyangPassNp"
                              ? "패스/논패스 교양"
                              : selected.sub === "ocu"
                              ? "OCU"
                              : selected.sub === "kmooc"
                              ? "K-MOOC (케이묵)"
                              : "OCU / K-MOOC"}
                          </span>
                        </span>
                      </li>
                    </>
                  )}

                  {/* Professor search step */}
                  {selected.kind === "professor" && (
                    <>
                      <li
                        aria-hidden="true"
                        className="text-muted-foreground/70"
                      >
                        <ChevronRightIcon className="h-3.5 w-3.5" />
                      </li>
                      <li className="flex items-center">
                        <span
                          aria-current="page"
                          className="inline-flex items-center gap-1.5 rounded-md bg-primary/15 px-2.5 py-1 font-semibold text-primary"
                        >
                          <UsersIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>교수: {selected.professor}</span>
                        </span>
                      </li>
                    </>
                  )}

                  {/* Keyword search step */}
                  {selected.kind === "keyword" && (
                    <>
                      <li
                        aria-hidden="true"
                        className="text-muted-foreground/70"
                      >
                        <ChevronRightIcon className="h-3.5 w-3.5" />
                      </li>
                      <li className="flex items-center">
                        <span
                          aria-current="page"
                          className="inline-flex items-center gap-1.5 rounded-md bg-primary/15 px-2.5 py-1 font-semibold text-primary"
                        >
                          <SearchIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>검색: &ldquo;{selected.query}&rdquo;</span>
                        </span>
                      </li>
                    </>
                  )}
                </ol>
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground md:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                2026년 2학기
              </span>
              <span className="hidden rounded-full bg-accent px-2.5 py-1 font-mono text-xs font-medium text-accent-foreground sm:inline-flex">
                {kpi.totalCourses.toLocaleString()}강좌
              </span>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 space-y-6 px-4 py-5 sm:px-6">
          {/* Scope Heading */}
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground sm:text-xl">
                {selectedCollegeName && (
                  <span aria-hidden="true" className="text-xl leading-none">
                    {getCollegeEmoji(selectedCollegeName)}
                  </span>
                )}
                <span>{scopeMeta.title}</span>
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {scopeMeta.subtitle}
              </p>
            </div>
            {canUseAiAnalysis && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectScope({ kind: "all" })}
                  className="h-8 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  전체 대학 보기
                </button>
                <button
                  type="button"
                  onClick={handleOpenAiAnalysis}
                  disabled={filteredCourses.length === 0}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/15 disabled:opacity-40"
                >
                  <SparklesIcon className="h-3.5 w-3.5" />
                  <span>{scopeMeta.label} AI 강의 분석</span>
                </button>
              </div>
            )}
          </div>

          {/* 1. 핵심 KPI 카드 */}
          <section
            aria-label="핵심 지표 요약"
            className="grid grid-cols-2 gap-3 xl:grid-cols-4"
          >
            <div className="rounded-lg border border-border bg-card p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>총 강좌수</span>
                <BookOpenIcon className="h-4 w-4 text-primary" />
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                  {kpi.totalCourses.toLocaleString()}
                </span>
                <span className="text-xs text-muted-foreground">강좌</span>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                평균 {kpi.avgCredits}학점 · 전체 {courses.length.toLocaleString()}강좌 중
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>총 수강인원</span>
                <UsersIcon className="h-4 w-4 text-primary" />
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                  {kpi.totalEnrolled.toLocaleString()}
                </span>
                <span className="text-xs text-muted-foreground">명</span>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                총 정원 {kpi.totalCapacity.toLocaleString()}명 · 마감{" "}
                {kpi.fullCount.toLocaleString()}강좌
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>평균 수강률</span>
                <BarChartIcon className="h-4 w-4 text-primary" />
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                  {kpi.avgFillRate}
                </span>
                <span className="text-xs text-muted-foreground">%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.min(kpi.avgFillRate, 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                강좌별 단순 평균 {kpi.courseAvgFillRate}%
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-4 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>원어 강의 비율</span>
                <GlobeIcon className="h-4 w-4 text-primary" />
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                  {kpi.foreignRatio}
                </span>
                <span className="text-xs text-muted-foreground">%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all"
                  style={{ width: `${Math.min(kpi.foreignRatio, 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                원어강의 {kpi.foreignCount.toLocaleString()}강좌 /{" "}
                {kpi.totalCourses.toLocaleString()}강좌
              </p>
            </div>
          </section>

          {/* 2. 인터랙티브 분석 그래프 섹션 */}
          <CourseAnalyticsCharts
            analytics={analytics}
            selectedCollege={selectedCollegeName}
            showCollegeSummary={showCollegeSummary}
            onSelectCollege={handleSelectCollegeFromChart}
          />

          {/* 3. 강좌 목록 섹션 (전체 개설강좌, 교양 세부 탭, OCU/K-MOOC, 교수/강의명 검색 시 표시; 대학/학과 선택 시 미표시) */}
          {showCourseListSection && (
            <section aria-label={scopeMeta.tableTitle} className="space-y-3">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <h3 className="text-base font-semibold text-foreground">
                    {scopeMeta.tableTitle}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {scopeMeta.tableSubtitle}
                  </p>
                </div>
                <span className="font-mono text-xs text-muted-foreground">
                  조회 결과 {filteredCourses.length.toLocaleString()}건
                </span>
              </div>

              {/* Search & Filter Toolbar */}
              <div className="rounded-lg border border-border bg-card p-3.5 shadow-2xs">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  {/* Search Input */}
                  <div className="relative flex-1 lg:max-w-md">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setPage(1);
                      }}
                      placeholder="교과목명, 학수번호, 담당교수, 이수영역, 강의실 검색..."
                      className="h-9 w-full rounded-md border border-input bg-background pr-8 pl-9 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setPage(1);
                        }}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label="검색어 지우기"
                      >
                        <CloseIcon className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Filter Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="이수구분 필터"
                      value={categoryFilter}
                      onChange={(e) => {
                        setCategoryFilter(e.target.value);
                        setPage(1);
                      }}
                      className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus:border-ring focus:outline-none"
                    >
                      <option value="ALL">이수구분: 전체</option>
                      {filterOptions.categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="학년 필터"
                      value={gradeFilter}
                      onChange={(e) => {
                        setGradeFilter(e.target.value);
                        setPage(1);
                      }}
                      className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus:border-ring focus:outline-none"
                    >
                      <option value="ALL">학년: 전체</option>
                      {filterOptions.grades.map((g) => (
                        <option key={g} value={g}>
                          {g === "전학년" ? "전학년" : `${g}학년`}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="성적평가 필터"
                      value={gradingFilter}
                      onChange={(e) => {
                        setGradingFilter(e.target.value);
                        setPage(1);
                      }}
                      className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus:border-ring focus:outline-none"
                    >
                      <option value="ALL">평가: 전체</option>
                      {filterOptions.gradings.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="정렬 기준"
                      value={sortBy}
                      onChange={(e) => {
                        setSortBy(e.target.value as SortKey);
                        setPage(1);
                      }}
                      className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus:border-ring focus:outline-none"
                    >
                      <option value="order">정렬: 순번순</option>
                      <option value="title">정렬: 교과목명순</option>
                      <option value="enrolledDesc">정렬: 수강인원 많은순</option>
                      <option value="fillRateDesc">정렬: 수강률 높은순</option>
                      <option value="creditDesc">정렬: 학점 높은순</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        setForeignOnly((v) => !v);
                        setPage(1);
                      }}
                      className={`h-9 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                        foreignOnly
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      원어강의
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAvailableOnly((v) => !v);
                        setPage(1);
                      }}
                      className={`h-9 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                        availableOnly
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      여석 있음
                    </button>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="inline-flex h-9 items-center gap-1 rounded-md border border-border bg-secondary px-2.5 text-xs font-medium text-secondary-foreground hover:bg-muted"
                      >
                        <RotateCcwIcon className="h-3.5 w-3.5" />
                        초기화
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Courses Data Table */}
              <div className="overflow-hidden rounded-lg border border-border bg-card shadow-2xs">
                <div className="custom-scrollbar overflow-x-auto">
                  <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border bg-muted/50 text-[11px] font-semibold text-muted-foreground">
                        <th className="w-14 px-3 py-2.5 text-center">순번</th>
                        <th className="w-28 px-3 py-2.5">학수번호</th>
                        <th className="min-w-[220px] px-3 py-2.5">교과목명</th>
                        <th className="w-28 px-3 py-2.5">이수구분 · 영역</th>
                        <th className="w-16 px-3 py-2.5 text-center">학년</th>
                        <th className="w-20 px-3 py-2.5 text-center">
                          학점/시수
                        </th>
                        <th className="w-24 px-3 py-2.5">담당교수</th>
                        <th className="min-w-[200px] px-3 py-2.5">
                          시간표 · 수업유형
                        </th>
                        <th className="w-32 px-3 py-2.5">수강 / 정원</th>
                        <th className="w-20 px-3 py-2.5 text-center">
                          성적평가
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {paginatedCourses.length === 0 ? (
                        <tr>
                          <td
                            colSpan={10}
                            className="px-4 py-14 text-center text-sm text-muted-foreground"
                          >
                            조건에 일치하는 개설강좌가 없습니다.
                          </td>
                        </tr>
                      ) : (
                        paginatedCourses.map((course) => {
                          const capacity = course.정원 ?? 0;
                          const enrolled = course.수강 ?? 0;
                          const pct =
                            capacity > 0
                              ? Math.min(
                                  Math.round((enrolled / capacity) * 100),
                                  100
                                )
                              : 0;
                          const isFull = capacity > 0 && enrolled >= capacity;
                          const badgeClass =
                            CATEGORY_BADGE_MAP[course.이수구분 ?? ""] ??
                            "bg-muted text-muted-foreground border-border";

                          return (
                            <tr
                              key={course.순번}
                              onClick={() => setActiveCourse(course)}
                              className="cursor-pointer transition-colors hover:bg-accent/45"
                            >
                              <td className="px-3 py-2.5 text-center font-mono text-[11px] text-muted-foreground">
                                {course.순번}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">
                                {course.학수번호 || "—"}
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-medium text-foreground">
                                    {course.교과목명 || "(미지정)"}
                                  </span>
                                  {course.원어강의 === "Y" && (
                                    <span className="shrink-0 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                                      원어
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                  <span className="shrink-0 font-medium text-foreground/70">
                                    {course["학과(부)"]}
                                  </span>
                                  {course["교과목명(영문)"] && <span>·</span>}
                                  {course["교과목명(영문)"] && (
                                    <span className="max-w-[220px] truncate">
                                      {course["교과목명(영문)"]}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={`inline-flex rounded border px-1.5 py-0.5 text-[11px] font-medium ${badgeClass}`}
                                >
                                  {course.이수구분 || "—"}
                                </span>
                                {course.이수영역 &&
                                  course.이수영역 !== course.이수구분 && (
                                    <div className="mt-0.5 truncate text-[10px] text-muted-foreground">
                                      {course.이수영역}
                                    </div>
                                  )}
                              </td>
                              <td className="px-3 py-2.5 text-center text-muted-foreground">
                                {course.학년 === "전학년"
                                  ? "전학년"
                                  : course.학년
                                  ? `${course.학년}학년`
                                  : "—"}
                              </td>
                              <td className="px-3 py-2.5 text-center font-mono text-foreground">
                                {course.학점 ?? 0} / {course.시수 ?? 0}
                              </td>
                              <td className="px-3 py-2.5 text-foreground">
                                {course.담당교수 || "—"}
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="max-w-[250px] truncate text-foreground">
                                  {course["시간표(시간)"] ||
                                    course.수업유형 ||
                                    "시간표 미지정"}
                                </div>
                                <div className="mt-0.5 max-w-[250px] truncate text-[11px] text-muted-foreground">
                                  {course.강의실 || course.수업유형 || "미지정"}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex items-center justify-between font-mono text-[11px]">
                                  <span
                                    className={
                                      isFull
                                        ? "font-semibold text-amber-600 dark:text-amber-400"
                                        : "text-foreground"
                                    }
                                  >
                                    {enrolled} / {capacity}
                                  </span>
                                  <span className="text-[10px] text-muted-foreground">
                                    {capacity > 0
                                      ? `${Math.round(
                                          (enrolled / capacity) * 100
                                        )}%`
                                      : "—"}
                                  </span>
                                </div>
                                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                  <div
                                    className={`h-full rounded-full ${
                                      isFull ? "bg-amber-500" : "bg-primary"
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-center text-[11px] text-muted-foreground">
                                {course.성적평가 || "—"}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Footer */}
                {filteredCourses.length > 0 && (
                  <div className="flex flex-col items-center justify-between gap-2 border-t border-border bg-muted/25 px-4 py-3 text-xs sm:flex-row">
                    <span className="text-muted-foreground">
                      전체{" "}
                      <strong className="font-mono text-foreground">
                        {filteredCourses.length.toLocaleString()}
                      </strong>
                      건 중{" "}
                      <span className="font-mono text-foreground">
                        {((safePage - 1) * PAGE_SIZE + 1).toLocaleString()}–
                        {Math.min(
                          safePage * PAGE_SIZE,
                          filteredCourses.length
                        ).toLocaleString()}
                      </span>
                      건 표시 (행을 클릭하면 상세 정보 확인)
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage(1)}
                        className="h-7 rounded border border-border bg-card px-2 text-xs text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                      >
                        처음
                      </button>
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="h-7 rounded border border-border bg-card px-2.5 text-xs text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                      >
                        이전
                      </button>
                      <span className="px-2 font-mono text-xs text-muted-foreground">
                        {safePage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() =>
                          setPage((p) => Math.min(totalPages, p + 1))
                        }
                        className="h-7 rounded border border-border bg-card px-2.5 text-xs text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                      >
                        다음
                      </button>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage(totalPages)}
                        className="h-7 rounded border border-border bg-card px-2 text-xs text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                      >
                        끝
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </main>

        {/* Footer */}
        <footer className="mt-auto border-t border-border bg-card/60 px-4 py-5 text-xs text-muted-foreground sm:px-6">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <div className="h-6 w-6 shrink-0 overflow-hidden rounded">
                <Image
                  src="/INU.png"
                  alt="인천대학교 로고"
                  width={24}
                  height={24}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-semibold text-foreground">전현욱</span>
                <span aria-hidden="true" className="text-border">
                  |
                </span>
                <span>2026년 2학기 개설강좌 분석 대시보드</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="https://www.inu.ac.kr"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
              >
                <GlobeIcon className="h-3.5 w-3.5 text-primary" />
                <span>인천대학교 홈페이지</span>
              </a>
              <a
                href="https://portal.inu.ac.kr"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
              >
                <LayersIcon className="h-3.5 w-3.5 text-primary" />
                <span>INU 포털</span>
              </a>
            </div>
          </div>
        </footer>
      </div>

      {/* AI Course Analysis Drawer */}
      <AiAnalysisPanel
        open={aiPanelOpen}
        runNonce={aiRunNonce}
        selectedCollege={selectedCollegeName}
        selectedDepartment={selectedDepartmentName}
        scopeLabel={scopeMeta.label}
        scopedCourses={filteredCourses}
        analytics={analytics}
        onClose={() => setAiPanelOpen(false)}
      />

      {/* Course Detail Slide-over Drawer */}
      <CourseDetailDrawer
        course={activeCourse}
        onClose={() => setActiveCourse(null)}
      />
    </div>
  );
}
