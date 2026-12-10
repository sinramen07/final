import { Suspense } from "react";
import { buildSidebarHierarchy } from "@/lib/courses";
import { fetchAllCourses } from "@/lib/courses-server";
import { CourseExplorer } from "@/components/course-explorer";

async function CourseExplorerSection() {
  const { courses, error } = await fetchAllCourses();

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md rounded-lg border border-destructive/40 bg-card p-6 shadow-sm">
          <h1 className="text-base font-semibold text-foreground">
            데이터를 불러오지 못했습니다
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Supabase <code className="font-mono">final26</code> 테이블 조회 중
            오류가 발생했습니다.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs text-destructive">
            {error}
          </pre>
        </div>
      </main>
    );
  }

  const colleges = buildSidebarHierarchy(courses);

  return <CourseExplorer courses={courses} colleges={colleges} />;
}

function CourseExplorerFallback() {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden h-screen w-72 shrink-0 border-r border-sidebar-border bg-sidebar p-4 lg:block">
        <div className="h-8 w-36 animate-pulse rounded-md bg-muted" />
        <div className="mt-4 h-8 w-full animate-pulse rounded-md bg-muted" />
        <div className="mt-5 space-y-2.5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className="h-6 w-full animate-pulse rounded-md bg-muted/70"
            />
          ))}
        </div>
      </aside>
      <main className="flex-1 p-6">
        <div className="h-7 w-48 animate-pulse rounded-md bg-muted" />
        <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-lg border border-border bg-card"
            />
          ))}
        </div>
        <div className="mt-5 h-96 animate-pulse rounded-lg border border-border bg-card" />
      </main>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<CourseExplorerFallback />}>
      <CourseExplorerSection />
    </Suspense>
  );
}
