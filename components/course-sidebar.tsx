"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  getCollegeEmoji,
  isGyoyangCoreCourse,
  isGyoyangPassNpCourse,
  isKmoocCourse,
  isOcuCourse,
  type CourseRow,
  type SelectedScope,
  type SidebarCollege,
} from "@/lib/courses";
import {
  BookOpenIcon,
  CloseIcon,
  LayersIcon,
  MoonIcon,
  SearchIcon,
  SunIcon,
  UsersIcon,
} from "@/components/icons";

interface CourseSidebarProps {
  courses: CourseRow[];
  colleges: SidebarCollege[];
  totalCount: number;
  selected: SelectedScope;
  onSelect: (scope: SelectedScope) => void;
  onSelectCourse: (course: CourseRow) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function CourseSidebar({
  courses,
  colleges,
  totalCount,
  selected,
  onSelect,
  onSelectCourse,
  isDark,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}: CourseSidebarProps) {
  const [menuQuery, setMenuQuery] = useState("");

  // Counts for special tabs (교양 하위 & OCU/K-MOOC)
  const specialCounts = useMemo(() => {
    let gyoyangCore = 0;
    let gyoyangPassNp = 0;
    let ocu = 0;
    let kmooc = 0;

    for (const c of courses) {
      if (isGyoyangCoreCourse(c)) gyoyangCore += 1;
      if (isGyoyangPassNpCourse(c)) gyoyangPassNp += 1;
      if (isOcuCourse(c)) ocu += 1;
      if (isKmoocCourse(c)) kmooc += 1;
    }

    return {
      gyoyangCore,
      gyoyangPassNp,
      ocu,
      kmooc,
      ocuKmoocTotal: ocu + kmooc,
    };
  }, [courses]);

  const normalizedQuery = menuQuery.trim().toLowerCase();

  // 1) 대학 · 학과 필터링
  const filteredColleges = useMemo(() => {
    if (!normalizedQuery) return colleges;

    return colleges
      .map((college) => {
        const collegeMatches = college.name
          .toLowerCase()
          .includes(normalizedQuery);

        if (college.name === "교양") {
          const specialMatches =
            "핵심교양".includes(normalizedQuery) ||
            "패스/논패스 교양".includes(normalizedQuery) ||
            "패스".includes(normalizedQuery) ||
            "논패스".includes(normalizedQuery) ||
            "p/np".includes(normalizedQuery) ||
            "이수인정".includes(normalizedQuery) ||
            "ocu".includes(normalizedQuery) ||
            "열린사이버대학".includes(normalizedQuery) ||
            "k-mooc".includes(normalizedQuery) ||
            "kmooc".includes(normalizedQuery) ||
            "케이묵".includes(normalizedQuery);
          if (collegeMatches || specialMatches) return college;
          return null;
        }

        const matchedDepts = college.departments.filter((dept) =>
          dept.name.toLowerCase().includes(normalizedQuery)
        );
        if (collegeMatches) return college;
        if (matchedDepts.length > 0) {
          return { ...college, departments: matchedDepts };
        }
        return null;
      })
      .filter((item): item is SidebarCollege => item !== null);
  }, [colleges, normalizedQuery]);

  // 2) 강의명 · 교수명 실시간 검색 결과
  const searchMatches = useMemo(() => {
    if (!normalizedQuery) {
      return {
        professors: [] as Array<{
          name: string;
          department: string;
          count: number;
        }>,
        matchedCourses: [] as CourseRow[],
        totalMatchedCourses: 0,
      };
    }

    const profMap = new Map<string, { department: string; count: number }>();
    const matchedCourses: CourseRow[] = [];

    for (const c of courses) {
      const prof = (c.담당교수 ?? "").trim();
      const title = (c.교과목명 ?? "").trim();
      const engTitle = (c["교과목명(영문)"] ?? "").trim();
      const code = (c.학수번호 ?? "").trim();

      if (prof && prof.toLowerCase().includes(normalizedQuery)) {
        const existing = profMap.get(prof);
        if (existing) {
          existing.count += 1;
        } else {
          profMap.set(prof, {
            department: (c.소속 ?? c["학과(부)"] ?? "").trim() || "—",
            count: 1,
          });
        }
      }

      if (
        title.toLowerCase().includes(normalizedQuery) ||
        engTitle.toLowerCase().includes(normalizedQuery) ||
        code.toLowerCase().includes(normalizedQuery)
      ) {
        matchedCourses.push(c);
      }
    }

    const professors = Array.from(profMap.entries())
      .map(([name, info]) => ({ name, ...info }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      professors,
      matchedCourses: matchedCourses.slice(0, 8),
      totalMatchedCourses: matchedCourses.length,
    };
  }, [courses, normalizedQuery]);

  const handleSelect = (scope: SelectedScope) => {
    onSelect(scope);
    onCloseMobile();
  };

  const handleSelectCourseItem = (course: CourseRow) => {
    onSelectCourse(course);
    onCloseMobile();
  };

  const isAllSelected = selected.kind === "all";
  const hasAnySearchResults =
    filteredColleges.length > 0 ||
    searchMatches.professors.length > 0 ||
    searchMatches.totalMatchedCourses > 0;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand / Header */}
      <div className="flex items-center justify-between border-b border-sidebar-border px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="h-8 w-8 shrink-0 overflow-hidden rounded-md shadow-2xs">
            <Image
              src="/INU.png"
              alt="인천대학교 로고"
              width={32}
              height={32}
              className="h-full w-full object-cover"
              priority
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight text-foreground">
              개설강좌 조회
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            title={isDark ? "라이트 모드로 전환" : "다크 모드로 전환"}
            aria-label={isDark ? "라이트 모드로 전환" : "다크 모드로 전환"}
          >
            {isDark ? (
              <SunIcon className="h-4 w-4" />
            ) : (
              <MoonIcon className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:hidden"
            aria-label="사이드바 닫기"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Unified Search: 대학 · 학과 · 강의명 · 교수명 */}
      <div className="border-b border-sidebar-border px-3 py-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = menuQuery.trim();
            if (trimmed) {
              handleSelect({ kind: "keyword", query: trimmed });
            }
          }}
        >
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              placeholder="대학·학과·강의명·교수명 검색..."
              className="h-8 w-full rounded-md border border-input bg-card pr-7 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none"
            />
            {menuQuery && (
              <button
                type="button"
                onClick={() => setMenuQuery("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="검색어 초기화"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Navigation Tree */}
      <nav
        aria-label="대학 및 학과 사이드 메뉴"
        className="custom-scrollbar flex-1 overflow-y-auto px-2.5 py-3"
      >
        {/* All Courses */}
        <button
          type="button"
          onClick={() => handleSelect({ kind: "all" })}
          className={`mb-3 flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors ${
            isAllSelected
              ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
              : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            <LayersIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">전체 개설강좌</span>
          </span>
          <span className="ml-2 shrink-0 rounded-full bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground ring-1 ring-border/70">
            {totalCount.toLocaleString()}
          </span>
        </button>

        {/* Live Search Matches for Professors & Courses */}
        {normalizedQuery &&
          (searchMatches.professors.length > 0 ||
            searchMatches.totalMatchedCourses > 0) && (
            <div className="mb-4 space-y-3 rounded-lg border border-sidebar-border bg-card/70 p-2.5">
              {/* Matched Professors */}
              {searchMatches.professors.length > 0 && (
                <div>
                  <div className="mb-1 flex items-center justify-between px-1">
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
                      <UsersIcon className="h-3 w-3 text-primary" />
                      교수명 검색 결과
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {searchMatches.professors.length}명
                    </span>
                  </div>
                  <ul className="space-y-0.5">
                    {searchMatches.professors.map((prof) => {
                      const isActive =
                        selected.kind === "professor" &&
                        selected.professor === prof.name;
                      return (
                        <li key={prof.name}>
                          <button
                            type="button"
                            onClick={() =>
                              handleSelect({
                                kind: "professor",
                                professor: prof.name,
                              })
                            }
                            className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                              isActive
                                ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
                                : "text-foreground hover:bg-sidebar-accent/70"
                            }`}
                          >
                            <span className="min-w-0 truncate">
                              <span className="font-medium">{prof.name}</span>
                              <span
                                className={`ml-1.5 text-[10px] ${
                                  isActive
                                    ? "text-sidebar-primary-foreground/80"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {prof.department}
                              </span>
                            </span>
                            <span
                              className={`ml-2 shrink-0 font-mono text-[10px] ${
                                isActive
                                  ? "text-sidebar-primary-foreground/85"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {prof.count}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Matched Courses */}
              {searchMatches.totalMatchedCourses > 0 && (
                <div>
                  <div className="mb-1 flex items-center justify-between px-1">
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
                      <BookOpenIcon className="h-3 w-3 text-primary" />
                      강의명 검색 결과
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {searchMatches.totalMatchedCourses}건
                    </span>
                  </div>
                  <ul className="space-y-0.5">
                    {searchMatches.matchedCourses.map((course) => (
                      <li key={course.순번}>
                        <button
                          type="button"
                          onClick={() => handleSelectCourseItem(course)}
                          className="flex w-full flex-col rounded-md px-2 py-1.5 text-left transition-colors hover:bg-sidebar-accent/70"
                        >
                          <span className="truncate text-xs font-medium text-foreground">
                            {course.교과목명}
                          </span>
                          <span className="truncate text-[10px] text-muted-foreground">
                            {course.담당교수 || "—"} ·{" "}
                            {course["학과(부)"] || "—"}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() =>
                      handleSelect({
                        kind: "keyword",
                        query: menuQuery.trim(),
                      })
                    }
                    className="mt-1.5 w-full rounded-md bg-sidebar-accent px-2 py-1.5 text-center text-[11px] font-semibold text-sidebar-accent-foreground transition-colors hover:bg-sidebar-primary hover:text-sidebar-primary-foreground"
                  >
                    &ldquo;{menuQuery.trim()}&rdquo; 전체 검색 결과 보기
                  </button>
                </div>
              )}
            </div>
          )}

        <div className="mb-1.5 flex items-center justify-between px-2.5">
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground">
            대학(원) · 소속 학과(부)
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            {filteredColleges.length}개 영역
          </span>
        </div>

        {!hasAnySearchResults ? (
          <p className="px-2.5 py-6 text-center text-xs text-muted-foreground">
            일치하는 대학, 학과, 강의 또는 교수가 없습니다.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredColleges.map((college) => {
              const isCollegeSelected =
                selected.kind === "college" &&
                selected.college === college.name;

              const isGyoyang = college.name === "교양";

              return (
                <div key={college.name} className="space-y-0.5">
                  {/* College Header (Clickable) */}
                  <button
                    type="button"
                    onClick={() =>
                      handleSelect({
                        kind: "college",
                        college: college.name,
                      })
                    }
                    className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs font-semibold transition-colors ${
                      isCollegeSelected
                        ? "bg-sidebar-accent text-sidebar-accent-foreground"
                        : "text-foreground/90 hover:bg-sidebar-accent/50 hover:text-foreground"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="shrink-0 text-sm leading-none"
                      >
                        {getCollegeEmoji(college.name)}
                      </span>
                      <span className="truncate">{college.name}</span>
                    </span>
                    <span className="ml-2 shrink-0 font-mono text-[10px] font-normal text-muted-foreground">
                      {college.count}
                    </span>
                  </button>

                  {/* Sub-items - Always Expanded */}
                  {isGyoyang ? (
                    <ul className="ml-3.5 space-y-0.5 border-l border-sidebar-border pl-2.5">
                      <li>
                        <button
                          type="button"
                          onClick={() => handleSelect({ kind: "gyoyangCore" })}
                          className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                            selected.kind === "gyoyangCore"
                              ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground shadow-2xs"
                              : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-foreground"
                          }`}
                        >
                          <span className="truncate">핵심교양</span>
                          <span
                            className={`ml-2 shrink-0 font-mono text-[10px] ${
                              selected.kind === "gyoyangCore"
                                ? "text-sidebar-primary-foreground/85"
                                : "text-muted-foreground"
                            }`}
                          >
                            {specialCounts.gyoyangCore}
                          </span>
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() =>
                            handleSelect({ kind: "gyoyangPassNp" })
                          }
                          className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                            selected.kind === "gyoyangPassNp"
                              ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground shadow-2xs"
                              : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-foreground"
                          }`}
                        >
                          <span className="truncate">패스/논패스 교양</span>
                          <span
                            className={`ml-2 shrink-0 font-mono text-[10px] ${
                              selected.kind === "gyoyangPassNp"
                                ? "text-sidebar-primary-foreground/85"
                                : "text-muted-foreground"
                            }`}
                          >
                            {specialCounts.gyoyangPassNp}
                          </span>
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() =>
                            handleSelect({ kind: "ocuKmooc", sub: "ocu" })
                          }
                          className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                            selected.kind === "ocuKmooc" &&
                            selected.sub === "ocu"
                              ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground shadow-2xs"
                              : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-foreground"
                          }`}
                        >
                          <span className="truncate">OCU</span>
                          <span
                            className={`ml-2 shrink-0 font-mono text-[10px] ${
                              selected.kind === "ocuKmooc" &&
                              selected.sub === "ocu"
                                ? "text-sidebar-primary-foreground/85"
                                : "text-muted-foreground"
                            }`}
                          >
                            {specialCounts.ocu}
                          </span>
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() =>
                            handleSelect({ kind: "ocuKmooc", sub: "kmooc" })
                          }
                          className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                            selected.kind === "ocuKmooc" &&
                            selected.sub === "kmooc"
                              ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground shadow-2xs"
                              : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-foreground"
                          }`}
                        >
                          <span className="truncate">K-MOOC (케이묵)</span>
                          <span
                            className={`ml-2 shrink-0 font-mono text-[10px] ${
                              selected.kind === "ocuKmooc" &&
                              selected.sub === "kmooc"
                                ? "text-sidebar-primary-foreground/85"
                                : "text-muted-foreground"
                            }`}
                          >
                            {specialCounts.kmooc}
                          </span>
                        </button>
                      </li>
                    </ul>
                  ) : (
                    <ul className="ml-3.5 space-y-0.5 border-l border-sidebar-border pl-2.5">
                      {college.departments.map((dept) => {
                        const isDeptSelected =
                          selected.kind === "department" &&
                          selected.college === college.name &&
                          selected.department === dept.name;

                        return (
                          <li key={`${college.name}::${dept.name}`}>
                            <button
                              type="button"
                              onClick={() =>
                                handleSelect({
                                  kind: "department",
                                  college: college.name,
                                  department: dept.name,
                                })
                              }
                              className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                                isDeptSelected
                                  ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground shadow-2xs"
                                  : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-foreground"
                              }`}
                            >
                              <span className="truncate">{dept.name}</span>
                              <span
                                className={`ml-2 shrink-0 font-mono text-[10px] ${
                                  isDeptSelected
                                    ? "text-sidebar-primary-foreground/85"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {dept.count}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden h-screen w-72 shrink-0 border-r border-sidebar-border lg:sticky lg:top-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-sidebar-border shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
