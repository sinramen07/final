import { google } from "@ai-sdk/google";
import { streamText } from "ai";
import { z } from "zod";

const AnalyzeRequestSchema = z.object({
  prompt: z.string().optional(),
  scopeLabel: z.string().min(1),
  college: z.string().nullable(),
  department: z.string().nullable(),
  kpi: z.object({
    totalCourses: z.number(),
    totalEnrolled: z.number(),
    totalCapacity: z.number(),
    avgFillRate: z.number(),
    courseAvgFillRate: z.number(),
    fullCount: z.number(),
    foreignCount: z.number(),
    foreignRatio: z.number(),
    avgCredits: z.number(),
  }),
  byCategory: z.array(
    z.object({
      name: z.string(),
      count: z.number(),
      ratio: z.number(),
      totalEnrolled: z.number(),
      avgEnrolled: z.number(),
      avgCapacity: z.number(),
      avgFillRate: z.number(),
    })
  ),
  byMethod: z.array(
    z.object({
      name: z.string(),
      count: z.number(),
      ratio: z.number(),
      totalEnrolled: z.number(),
    })
  ),
  byCredit: z.array(
    z.object({
      name: z.string(),
      count: z.number(),
      ratio: z.number(),
      totalEnrolled: z.number(),
    })
  ),
  topProfessors: z.array(
    z.object({
      name: z.string(),
      department: z.string(),
      count: z.number(),
      totalEnrolled: z.number(),
      avgEnrolled: z.number(),
      avgFillRate: z.number(),
    })
  ),
  byWeekday: z.array(
    z.object({
      day: z.string(),
      count: z.number(),
      ratio: z.number(),
      totalEnrolled: z.number(),
    })
  ),
  unscheduledCount: z.number(),
  byTimeSlot: z.array(
    z.object({
      label: z.string(),
      count: z.number(),
      ratio: z.number(),
      totalEnrolled: z.number(),
    })
  ),
  subUnitSummary: z
    .array(
      z.object({
        name: z.string(),
        count: z.number(),
        totalEnrolled: z.number(),
        totalCapacity: z.number(),
        avgFillRate: z.number(),
        foreignRatio: z.number(),
      })
    )
    .optional(),
  topEnrolledCourses: z
    .array(
      z.object({
        title: z.string(),
        department: z.string(),
        professor: z.string(),
        category: z.string(),
        enrolled: z.number(),
        capacity: z.number(),
        fillRate: z.number(),
      })
    )
    .optional(),
  highDemandCourses: z
    .array(
      z.object({
        title: z.string(),
        department: z.string(),
        professor: z.string(),
        enrolled: z.number(),
        capacity: z.number(),
        fillRate: z.number(),
      })
    )
    .optional(),
});

export async function POST(request: Request) {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return Response.json(
      { error: "GOOGLE_GENERATIVE_AI_API_KEY 환경 변수가 설정되어 있지 않습니다." },
      { status: 500 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "요청 JSON 형식이 올바르지 않습니다." },
      { status: 400 }
    );
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: "분석 요청 데이터가 올바르지 않습니다.",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const subUnitLabel =
    data.college === null
      ? "대학(원)별 요약"
      : data.department === null
      ? `${data.college} 소속 학과(부)별 요약`
      : null;

  const userPrompt = `다음은 2026년 2학기 개설강좌(${data.scopeLabel})의 실제 집계 데이터입니다.
반드시 아래 제공된 수치와 강좌명만 근거로 사용하여, 체계적이고 통찰력 있는 한국어 마크다운(Markdown) 분석 리포트를 작성하세요.

[분석 대상]
- 범위: ${data.scopeLabel}
- 소속대학: ${data.college ?? "전체 대학"}
- 소속학과: ${data.department ?? "전체 학과"}

[핵심 KPI]
${JSON.stringify(data.kpi, null, 2)}

[이수구분별 현황]
${JSON.stringify(data.byCategory, null, 2)}

[수업방법 유형 분포]
${JSON.stringify(data.byMethod, null, 2)}

[학점 구성 비율]
${JSON.stringify(data.byCredit, null, 2)}

[담당 교수별 강좌 수 TOP 8]
${JSON.stringify(data.topProfessors, null, 2)}

[요일별 수업 강좌 수] (시간표 미지정: ${data.unscheduledCount}건)
${JSON.stringify(data.byWeekday, null, 2)}

[수업 시간별 강좌 수]
${JSON.stringify(data.byTimeSlot, null, 2)}

${
  subUnitLabel && data.subUnitSummary?.length
    ? `[${subUnitLabel}]\n${JSON.stringify(data.subUnitSummary, null, 2)}`
    : ""
}

${
  data.topEnrolledCourses?.length
    ? `[수강인원 상위 강좌]\n${JSON.stringify(data.topEnrolledCourses, null, 2)}`
    : ""
}

${
  data.highDemandCourses?.length
    ? `[수강률 상위(높은 수요) 강좌]\n${JSON.stringify(data.highDemandCourses, null, 2)}`
    : ""
}

[작성 형식]
아래 목차를 정확히 따라 깔끔한 마크다운 문서로 작성하세요. 불필요한 인사말이나 코드펜스(\`\`\`markdown) 감싸기 없이 바로 제목(#)으로 시작하세요.

# ${data.scopeLabel} 2026년 2학기 강의 현황 AI 분석 리포트

## 1. 핵심 현황 요약
## 2. 이수구분 및 교육과정 구성 분석
## 3. 수업방법 및 학점 운영 특징
## 4. 요일·시간대 집중도 및 교수진 배정 분석
## 5. 수강 수요 및 주요 강좌 진단
## 6. 시사점 및 운영 제언`;

  const result = streamText({
    model: google("gemini-3.1-flash-lite-preview"),
    system:
      "당신은 대학 학사 운영 및 교육과정 데이터 분석 전문가입니다. 제공된 실제 통계 데이터에 기반해 정확하고 명료한 한국어 마크다운 리포트를 작성합니다. 없는 수치나 강좌명을 절대 지어내지 말고, 핵심 수치는 굵게(**숫자**) 강조하며 표(Markdown Table)와 불릿 포인트를 적절히 활용해 가독성 높게 정리하세요.",
    prompt: userPrompt,
    temperature: 0.3,
  });

  return result.toTextStreamResponse();
}
