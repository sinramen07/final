export interface CourseRow {
  순번: number;
  학기: string | null;
  "대학(원)": string | null;
  "학과(부)": string | null;
  학년: string | null;
  이수구분: string | null;
  이수영역: string | null;
  학수번호: string | null;
  교과목명: string | null;
  "교과목명(영문)": string | null;
  담당교수: string | null;
  소속: string | null;
  강의실: string | null;
  "시간표(교시)": string | null;
  "시간표(시간)": string | null;
  교시유형: string | null;
  학점: number | null;
  시수: number | null;
  이론: number | null;
  실습: number | null;
  정원: number | null;
  수강: number | null;
  "수강(남)": number | null;
  "수강(여)": number | null;
  재수강: number | null;
  수업구분: string | null;
  수업유형: string | null;
  집중이수제: string | null;
  성적평가: string | null;
  원어강의: string | null;
}

export interface SidebarDepartment {
  name: string;
  count: number;
}

export interface SidebarCollege {
  name: string;
  count: number;
  departments: SidebarDepartment[];
}

export type SelectedScope =
  | { kind: "all" }
  | { kind: "college"; college: string }
  | { kind: "department"; college: string; department: string }
  | { kind: "gyoyangCore" }
  | { kind: "gyoyangPassNp" }
  | { kind: "ocuKmooc"; sub: "all" | "ocu" | "kmooc" }
  | { kind: "professor"; professor: string }
  | { kind: "keyword"; query: string };

export function isGyoyangCoreCourse(course: CourseRow): boolean {
  return course["대학(원)"] === "교양" && course.이수구분 === "핵심교양";
}

export function isGyoyangPassNpCourse(course: CourseRow): boolean {
  return course["대학(원)"] === "교양" && course.성적평가 === "이수인정";
}

export function isOcuCourse(course: CourseRow): boolean {
  return course.수업유형 === "열린사이버대학(OCU)";
}

export function isKmoocCourse(course: CourseRow): boolean {
  return course.수업유형 === "K-MOOC";
}

export function isOcuOrKmoocCourse(course: CourseRow): boolean {
  return isOcuCourse(course) || isKmoocCourse(course);
}

export const COLLEGE_EMOJI_MAP: Record<string, string> = {
  교양: "📚",
  인문대학: "📖",
  자연과학대학: "🔬",
  사회과학대학: "🏛️",
  글로벌정경대학: "🌐",
  공과대학: "⚙️",
  정보기술대학: "💻",
  경영대학: "📊",
  예술체육대학: "🎨",
  사범대학: "🎓",
  도시과학대학: "🏙️",
  생명과학기술대학: "🧬",
  단과대구분없음: "🚢", // 동북아국제통상·스마트물류·IBE
  "단과대구분없음(법학)": "⚖️", // 법학부
  융합자유전공대학: "🧩",
};

export function getCollegeEmoji(collegeName: string): string {
  return COLLEGE_EMOJI_MAP[collegeName] ?? "🏫";
}

/**
 * final26 테이블의 행 배치 순서(순번 오름차순)를 그대로 유지하며
 * 대학(원) -> 소속 학과(부) 사이드 메뉴 트리를 생성합니다.
 * ('교양' 항목은 최상단으로 배치)
 */
export function buildSidebarHierarchy(courses: CourseRow[]): SidebarCollege[] {
  const collegeMap = new Map<
    string,
    { count: number; deptMap: Map<string, number> }
  >();

  for (const course of courses) {
    const collegeName = (course["대학(원)"] ?? "").trim() || "기타";
    const deptName = (course["학과(부)"] ?? "").trim() || "미지정";

    let collegeEntry = collegeMap.get(collegeName);
    if (!collegeEntry) {
      collegeEntry = { count: 0, deptMap: new Map() };
      collegeMap.set(collegeName, collegeEntry);
    }

    collegeEntry.count += 1;
    collegeEntry.deptMap.set(
      deptName,
      (collegeEntry.deptMap.get(deptName) ?? 0) + 1
    );
  }

  const list = Array.from(collegeMap.entries()).map(([name, entry]) => ({
    name,
    count: entry.count,
    departments: Array.from(entry.deptMap.entries()).map(
      ([deptName, count]) => ({
        name: deptName,
        count,
      })
    ),
  }));

  const gyoyangIdx = list.findIndex((item) => item.name === "교양");
  if (gyoyangIdx > 0) {
    const [gyoyang] = list.splice(gyoyangIdx, 1);
    list.unshift(gyoyang);
  }

  return list;
}
