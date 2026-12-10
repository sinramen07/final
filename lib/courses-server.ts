import { createClient } from "@/lib/supabase/server";
import type { CourseRow } from "@/lib/courses";

const PAGE_SIZE = 1000;

export async function fetchAllCourses(): Promise<{
  courses: CourseRow[];
  error: string | null;
}> {
  const supabase = await createClient();

  const { count, error: countError } = await supabase
    .from("final26")
    .select("순번", { count: "exact", head: true });

  if (countError) {
    return { courses: [], error: countError.message };
  }

  const total = count ?? 0;
  if (total === 0) {
    return { courses: [], error: null };
  }

  const pageCount = Math.ceil(total / PAGE_SIZE);
  const requests = Array.from({ length: pageCount }, (_, index) => {
    const from = index * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    return supabase
      .from("final26")
      .select("*")
      .order("순번", { ascending: true })
      .range(from, to);
  });

  const results = await Promise.all(requests);
  const allCourses: CourseRow[] = [];

  for (const res of results) {
    if (res.error) {
      return { courses: [], error: res.error.message };
    }
    if (res.data) {
      allCourses.push(...(res.data as CourseRow[]));
    }
  }

  return { courses: allCourses, error: null };
}
