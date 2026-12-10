import type { CourseRow, SidebarCollege } from "@/lib/courses";

export interface AnalyticsKPI {
  totalCourses: number;
  totalEnrolled: number;
  totalCapacity: number;
  avgFillRate: number;
  courseAvgFillRate: number;
  fullCount: number;
  foreignCount: number;
  foreignRatio: number;
  avgCredits: number;
}

export interface CategoryStat {
  name: string;
  count: number;
  ratio: number;
  totalEnrolled: number;
  avgEnrolled: number;
  avgCapacity: number;
  avgFillRate: number;
}

export interface MethodStat {
  name: string;
  count: number;
  ratio: number;
  totalEnrolled: number;
  extraSummary?: string;
}

export interface CreditStat {
  credit: number;
  name: string;
  count: number;
  ratio: number;
  totalEnrolled: number;
}

export interface ProfessorStat {
  name: string;
  department: string;
  count: number;
  totalEnrolled: number;
  avgEnrolled: number;
  avgFillRate: number;
}

export interface WeekdayStat {
  day: string;
  count: number;
  ratio: number;
  totalEnrolled: number;
}

export interface TimeSlotStat {
  hour: number;
  label: string;
  count: number;
  ratio: number;
  totalEnrolled: number;
}

export interface CollegeSummaryStat {
  name: string;
  departmentCount: number;
  count: number;
  totalEnrolled: number;
  totalCapacity: number;
  avgFillRate: number;
  foreignCount: number;
  foreignRatio: number;
  avgCredits: number;
}

export interface CourseAnalytics {
  kpi: AnalyticsKPI;
  byCategory: CategoryStat[];
  byMethod: MethodStat[];
  byCredit: CreditStat[];
  topProfessors: ProfessorStat[];
  byWeekday: WeekdayStat[];
  unscheduledCount: number;
  byTimeSlot: TimeSlotStat[];
  collegeSummary: CollegeSummaryStat[];
}

const CATEGORY_ORDER = [
  "전공기초",
  "전공핵심",
  "전공심화",
  "기초교양",
  "핵심교양",
  "심화교양",
];

const WEEKDAYS = ["월", "화", "수", "목", "금", "토"] as const;

const round1 = (value: number) => Math.round(value * 10) / 10;

export function computeCourseAnalytics(
  scopedCourses: CourseRow[],
  allCourses: CourseRow[],
  colleges: SidebarCollege[]
): CourseAnalytics {
  const totalCourses = scopedCourses.length;
  let totalEnrolled = 0;
  let totalCapacity = 0;
  let fullCount = 0;
  let foreignCount = 0;
  let totalCredits = 0;
  let fillRateSum = 0;
  let fillRateValidCount = 0;

  // Aggregators
  const categoryMap = new Map<
    string,
    { count: number; enrolled: number; capacity: number }
  >();
  const methodMap = new Map<string, { count: number; enrolled: number }>();
  const creditMap = new Map<number, { count: number; enrolled: number }>();
  const profMap = new Map<
    string,
    { department: string; count: number; enrolled: number; capacity: number }
  >();
  const weekdayMap = new Map<string, { count: number; enrolled: number }>(
    WEEKDAYS.map((d) => [d, { count: 0, enrolled: 0 }])
  );
  const hourMap = new Map<number, { count: number; enrolled: number }>();
  let unscheduledCount = 0;

  for (const c of scopedCourses) {
    const enrolled = c.수강 ?? 0;
    const capacity = c.정원 ?? 0;
    const credit = c.학점 ?? 0;

    totalEnrolled += enrolled;
    totalCapacity += capacity;
    totalCredits += credit;

    if (capacity > 0) {
      fillRateSum += (enrolled / capacity) * 100;
      fillRateValidCount += 1;
      if (enrolled >= capacity) fullCount += 1;
    }
    if (c.원어강의 === "Y") {
      foreignCount += 1;
    }

    // 1) 이수구분
    const category = (c.이수구분 ?? "").trim() || "기타";
    const catAcc = categoryMap.get(category) ?? {
      count: 0,
      enrolled: 0,
      capacity: 0,
    };
    catAcc.count += 1;
    catAcc.enrolled += enrolled;
    catAcc.capacity += capacity;
    categoryMap.set(category, catAcc);

    // 2) 수업방법(수업유형)
    const method = (c.수업유형 ?? "").trim() || "미지정";
    const mAcc = methodMap.get(method) ?? { count: 0, enrolled: 0 };
    mAcc.count += 1;
    mAcc.enrolled += enrolled;
    methodMap.set(method, mAcc);

    // 3) 학점
    const crAcc = creditMap.get(credit) ?? { count: 0, enrolled: 0 };
    crAcc.count += 1;
    crAcc.enrolled += enrolled;
    creditMap.set(credit, crAcc);

    // 4) 담당교수
    const prof = (c.담당교수 ?? "").trim();
    if (prof) {
      const pAcc = profMap.get(prof) ?? {
        department: (c.소속 ?? c["학과(부)"] ?? "").trim() || "—",
        count: 0,
        enrolled: 0,
        capacity: 0,
      };
      pAcc.count += 1;
      pAcc.enrolled += enrolled;
      pAcc.capacity += capacity;
      profMap.set(prof, pAcc);
    }

    // 5) 요일 및 시간대
    const timeStr = (c["시간표(시간)"] ?? "").trim();
    if (!timeStr) {
      unscheduledCount += 1;
    } else {
      const uniqueDays = new Set<string>();
      for (const match of timeStr.matchAll(/([월화수목금토])\(/g)) {
        uniqueDays.add(match[1]);
      }
      for (const day of uniqueDays) {
        const dAcc = weekdayMap.get(day);
        if (dAcc) {
          dAcc.count += 1;
          dAcc.enrolled += enrolled;
        }
      }

      const uniqueHours = new Set<number>();
      for (const match of timeStr.matchAll(
        /\((\d{2}):(\d{2})~(\d{2}):(\d{2})\)/g
      )) {
        const startHour = Number(match[1]);
        const endHour = Number(match[3]);
        const endMinute = Number(match[4]);
        const lastHour =
          endMinute === 0 ? Math.max(startHour, endHour - 1) : endHour;

        for (let h = startHour; h <= lastHour; h += 1) {
          uniqueHours.add(h);
        }
      }
      for (const hour of uniqueHours) {
        const hAcc = hourMap.get(hour) ?? { count: 0, enrolled: 0 };
        hAcc.count += 1;
        hAcc.enrolled += enrolled;
        hourMap.set(hour, hAcc);
      }
    }
  }

  const kpi: AnalyticsKPI = {
    totalCourses,
    totalEnrolled,
    totalCapacity,
    avgFillRate:
      totalCapacity > 0 ? round1((totalEnrolled / totalCapacity) * 100) : 0,
    courseAvgFillRate:
      fillRateValidCount > 0 ? round1(fillRateSum / fillRateValidCount) : 0,
    fullCount,
    foreignCount,
    foreignRatio:
      totalCourses > 0 ? round1((foreignCount / totalCourses) * 100) : 0,
    avgCredits: totalCourses > 0 ? round1(totalCredits / totalCourses) : 0,
  };

  // 이수구분별 통계
  const byCategory: CategoryStat[] = Array.from(categoryMap.entries())
    .sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a[0]);
      const ib = CATEGORY_ORDER.indexOf(b[0]);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return b[1].count - a[1].count;
    })
    .map(([name, acc]) => ({
      name,
      count: acc.count,
      ratio: totalCourses > 0 ? round1((acc.count / totalCourses) * 100) : 0,
      totalEnrolled: acc.enrolled,
      avgEnrolled: acc.count > 0 ? round1(acc.enrolled / acc.count) : 0,
      avgCapacity: acc.count > 0 ? round1(acc.capacity / acc.count) : 0,
      avgFillRate:
        acc.capacity > 0 ? round1((acc.enrolled / acc.capacity) * 100) : 0,
    }));

  // 수업방법 유형 분포 (상위 7개 + 기타)
  const sortedMethods = Array.from(methodMap.entries()).sort(
    (a, b) => b[1].count - a[1].count
  );
  const topMethods = sortedMethods.slice(0, 7);
  const restMethods = sortedMethods.slice(7);

  const byMethod: MethodStat[] = topMethods.map(([name, acc]) => ({
    name,
    count: acc.count,
    ratio: totalCourses > 0 ? round1((acc.count / totalCourses) * 100) : 0,
    totalEnrolled: acc.enrolled,
  }));

  if (restMethods.length > 0) {
    const restCount = restMethods.reduce((sum, [, a]) => sum + a.count, 0);
    const restEnrolled = restMethods.reduce((sum, [, a]) => sum + a.enrolled, 0);
    byMethod.push({
      name: `기타 (${restMethods.length}종)`,
      count: restCount,
      ratio: totalCourses > 0 ? round1((restCount / totalCourses) * 100) : 0,
      totalEnrolled: restEnrolled,
      extraSummary: restMethods
        .slice(0, 4)
        .map(([n, a]) => `${n} ${a.count}건`)
        .join(", "),
    });
  }

  // 학점 구성 비율
  const byCredit: CreditStat[] = Array.from(creditMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([credit, acc]) => ({
      credit,
      name: `${credit}학점`,
      count: acc.count,
      ratio: totalCourses > 0 ? round1((acc.count / totalCourses) * 100) : 0,
      totalEnrolled: acc.enrolled,
    }));

  // 담당 교수별 강좌 수 TOP 8
  const topProfessors: ProfessorStat[] = Array.from(profMap.entries())
    .sort((a, b) => {
      if (b[1].count !== a[1].count) return b[1].count - a[1].count;
      return b[1].enrolled - a[1].enrolled;
    })
    .slice(0, 8)
    .map(([name, acc]) => ({
      name,
      department: acc.department,
      count: acc.count,
      totalEnrolled: acc.enrolled,
      avgEnrolled: acc.count > 0 ? round1(acc.enrolled / acc.count) : 0,
      avgFillRate:
        acc.capacity > 0 ? round1((acc.enrolled / acc.capacity) * 100) : 0,
    }));

  // 요일별 수업 강좌 수
  const scheduledTotal = Math.max(1, totalCourses - unscheduledCount);
  const byWeekday: WeekdayStat[] = WEEKDAYS.map((day) => {
    const acc = weekdayMap.get(day) ?? { count: 0, enrolled: 0 };
    return {
      day: `${day}요일`,
      count: acc.count,
      ratio: round1((acc.count / scheduledTotal) * 100),
      totalEnrolled: acc.enrolled,
    };
  });

  // 수업 시간별 강좌 수
  const presentHours = Array.from(hourMap.keys()).sort((a, b) => a - b);
  const minHour = presentHours.length > 0 ? Math.min(9, presentHours[0]) : 9;
  const maxHour =
    presentHours.length > 0
      ? Math.max(18, presentHours[presentHours.length - 1])
      : 18;

  const byTimeSlot: TimeSlotStat[] = [];
  for (let h = minHour; h <= maxHour; h += 1) {
    const acc = hourMap.get(h);
    if (!acc && (h < 9 || h > 19)) continue;
    const count = acc?.count ?? 0;
    const enrolled = acc?.enrolled ?? 0;
    byTimeSlot.push({
      hour: h,
      label: `${String(h).padStart(2, "0")}시`,
      count,
      ratio: round1((count / scheduledTotal) * 100),
      totalEnrolled: enrolled,
    });
  }

  // 대학별 강좌 분석 요약 (전체 final26 기준, final26 배치 순서 유지)
  const collegeAccMap = new Map<
    string,
    {
      count: number;
      enrolled: number;
      capacity: number;
      foreign: number;
      credits: number;
    }
  >();

  for (const c of allCourses) {
    const collegeName = (c["대학(원)"] ?? "").trim() || "기타";
    const acc = collegeAccMap.get(collegeName) ?? {
      count: 0,
      enrolled: 0,
      capacity: 0,
      foreign: 0,
      credits: 0,
    };
    acc.count += 1;
    acc.enrolled += c.수강 ?? 0;
    acc.capacity += c.정원 ?? 0;
    if (c.원어강의 === "Y") acc.foreign += 1;
    acc.credits += c.학점 ?? 0;
    collegeAccMap.set(collegeName, acc);
  }

  const collegeSummary: CollegeSummaryStat[] = colleges.map((col) => {
    const acc = collegeAccMap.get(col.name) ?? {
      count: 0,
      enrolled: 0,
      capacity: 0,
      foreign: 0,
      credits: 0,
    };
    return {
      name: col.name,
      departmentCount: col.departments.length,
      count: acc.count,
      totalEnrolled: acc.enrolled,
      totalCapacity: acc.capacity,
      avgFillRate:
        acc.capacity > 0 ? round1((acc.enrolled / acc.capacity) * 100) : 0,
      foreignCount: acc.foreign,
      foreignRatio:
        acc.count > 0 ? round1((acc.foreign / acc.count) * 100) : 0,
      avgCredits: acc.count > 0 ? round1(acc.credits / acc.count) : 0,
    };
  });

  return {
    kpi,
    byCategory,
    byMethod,
    byCredit,
    topProfessors,
    byWeekday,
    unscheduledCount,
    byTimeSlot,
    collegeSummary,
  };
}
