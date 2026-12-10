"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getCollegeEmoji } from "@/lib/courses";
import type {
  CategoryStat,
  CollegeSummaryStat,
  CourseAnalytics,
  CreditStat,
  MethodStat,
  ProfessorStat,
  TimeSlotStat,
  WeekdayStat,
} from "@/lib/course-analytics";

interface CourseAnalyticsChartsProps {
  analytics: CourseAnalytics;
  selectedCollege: string | null;
  showCollegeSummary: boolean;
  onSelectCollege: (college: string) => void;
}

const CHART_PALETTE = [
  "#10b981", // emerald-500
  "#0ea5e9", // sky-500
  "#8b5cf6", // violet-500
  "#f59e0b", // amber-500
  "#14b8a6", // teal-500
  "#ec4899", // pink-500
  "#6366f1", // indigo-500
  "#64748b", // slate-500
];

const CATEGORY_COLORS: Record<string, string> = {
  전공기초: "#0ea5e9",
  전공핵심: "#10b981",
  전공심화: "#8b5cf6",
  기초교양: "#f59e0b",
  핵심교양: "#14b8a6",
  심화교양: "#f43f5e",
};

interface CustomTooltipProps<T> {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: T;
    value?: number;
    name?: string;
  }>;
}

function TooltipShell({
  title,
  subtitle,
  rows,
  footer,
}: {
  title: string;
  subtitle?: string;
  rows: Array<{ label: string; value: string; accent?: boolean }>;
  footer?: string;
}) {
  return (
    <div className="min-w-[175px] rounded-lg border border-border bg-popover/95 px-3 py-2.5 text-xs text-popover-foreground shadow-lg backdrop-blur-sm">
      <div className="font-semibold text-foreground">{title}</div>
      {subtitle && (
        <div className="mt-0.5 text-[11px] text-muted-foreground">
          {subtitle}
        </div>
      )}
      <div className="mt-2 space-y-1 border-t border-border/70 pt-1.5">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-4"
          >
            <span className="text-[11px] text-muted-foreground">
              {row.label}
            </span>
            <span
              className={`font-mono text-[11px] font-semibold ${
                row.accent ? "text-primary" : "text-foreground"
              }`}
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>
      {footer && (
        <div className="mt-1.5 border-t border-border/60 pt-1 text-[10px] text-muted-foreground">
          {footer}
        </div>
      )}
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  badge,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col rounded-lg border border-border bg-card p-4 shadow-2xs ${className}`}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-foreground">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {subtitle}
            </p>
          )}
        </div>
        {badge && (
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
            {badge}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function EmptyChart({ message = "표시할 데이터가 없습니다." }: { message?: string }) {
  return (
    <div className="flex h-56 items-center justify-center rounded-md bg-muted/30 text-xs text-muted-foreground">
      {message}
    </div>
  );
}

function CategoryCountTooltip({ active, payload }: CustomTooltipProps<CategoryStat>) {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const item = payload[0].payload;
  return (
    <TooltipShell
      title={item.name}
      rows={[
        { label: "강좌 수", value: `${item.count.toLocaleString()}강좌`, accent: true },
        { label: "구성 비율", value: `${item.ratio}%` },
        { label: "총 수강인원", value: `${item.totalEnrolled.toLocaleString()}명` },
        { label: "평균 수강률", value: `${item.avgFillRate}%` },
      ]}
    />
  );
}

function CategoryAvgTooltip({ active, payload }: CustomTooltipProps<CategoryStat>) {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const item = payload[0].payload;
  return (
    <TooltipShell
      title={item.name}
      rows={[
        { label: "평균 수강인원", value: `${item.avgEnrolled}명`, accent: true },
        { label: "평균 정원", value: `${item.avgCapacity}명` },
        { label: "총 수강인원", value: `${item.totalEnrolled.toLocaleString()}명` },
        { label: "강좌 수", value: `${item.count.toLocaleString()}강좌` },
      ]}
    />
  );
}

function MethodTooltip({ active, payload }: CustomTooltipProps<MethodStat>) {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const item = payload[0].payload;
  return (
    <TooltipShell
      title={item.name}
      rows={[
        { label: "강좌 수", value: `${item.count.toLocaleString()}강좌`, accent: true },
        { label: "구성 비율", value: `${item.ratio}%` },
        { label: "총 수강인원", value: `${item.totalEnrolled.toLocaleString()}명` },
      ]}
      footer={item.extraSummary ? `포함: ${item.extraSummary}` : undefined}
    />
  );
}

function CreditTooltip({ active, payload }: CustomTooltipProps<CreditStat>) {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const item = payload[0].payload;
  return (
    <TooltipShell
      title={item.name}
      rows={[
        { label: "강좌 수", value: `${item.count.toLocaleString()}강좌`, accent: true },
        { label: "구성 비율", value: `${item.ratio}%` },
        { label: "총 수강인원", value: `${item.totalEnrolled.toLocaleString()}명` },
      ]}
    />
  );
}

function ProfessorTooltip({ active, payload }: CustomTooltipProps<ProfessorStat>) {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const item = payload[0].payload;
  return (
    <TooltipShell
      title={item.name}
      subtitle={`소속: ${item.department}`}
      rows={[
        { label: "담당 강좌 수", value: `${item.count.toLocaleString()}강좌`, accent: true },
        { label: "총 수강인원", value: `${item.totalEnrolled.toLocaleString()}명` },
        { label: "강좌당 평균 수강", value: `${item.avgEnrolled}명` },
        { label: "평균 수강률", value: `${item.avgFillRate}%` },
      ]}
    />
  );
}

function WeekdayTooltip({ active, payload }: CustomTooltipProps<WeekdayStat>) {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const item = payload[0].payload;
  return (
    <TooltipShell
      title={item.day}
      rows={[
        { label: "수업 강좌 수", value: `${item.count.toLocaleString()}강좌`, accent: true },
        { label: "시간표 등록 대비", value: `${item.ratio}%` },
        { label: "총 수강인원", value: `${item.totalEnrolled.toLocaleString()}명` },
      ]}
    />
  );
}

function TimeSlotTooltip({ active, payload }: CustomTooltipProps<TimeSlotStat>) {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const item = payload[0].payload;
  return (
    <TooltipShell
      title={`${item.label}대 진행 강좌`}
      rows={[
        { label: "진행 강좌 수", value: `${item.count.toLocaleString()}강좌`, accent: true },
        { label: "시간표 등록 대비", value: `${item.ratio}%` },
        { label: "총 수강인원", value: `${item.totalEnrolled.toLocaleString()}명` },
      ]}
    />
  );
}

function CollegeSummaryTooltip({
  active,
  payload,
}: CustomTooltipProps<CollegeSummaryStat>) {
  if (!active || !payload?.length || !payload[0].payload) return null;
  const item = payload[0].payload;
  return (
    <TooltipShell
      title={item.name}
      subtitle={`소속 학과(부) ${item.departmentCount}개`}
      rows={[
        { label: "총 강좌 수", value: `${item.count.toLocaleString()}강좌`, accent: true },
        {
          label: "총 수강 / 정원",
          value: `${item.totalEnrolled.toLocaleString()} / ${item.totalCapacity.toLocaleString()}명`,
        },
        { label: "평균 수강률", value: `${item.avgFillRate}%` },
        {
          label: "원어 강의",
          value: `${item.foreignCount}강좌 (${item.foreignRatio}%)`,
        },
        { label: "평균 학점", value: `${item.avgCredits}학점` },
      ]}
      footer="막대를 클릭하면 해당 대학으로 이동합니다"
    />
  );
}

export function CourseAnalyticsCharts({
  analytics,
  selectedCollege,
  showCollegeSummary,
  onSelectCollege,
}: CourseAnalyticsChartsProps) {
  const {
    byCategory,
    byMethod,
    byCredit,
    topProfessors,
    byWeekday,
    unscheduledCount,
    byTimeSlot,
    collegeSummary,
  } = analytics;

  const axisTickStyle = {
    fontSize: 11,
    fill: "var(--muted-foreground)",
  };

  return (
    <div className="space-y-4">
      {/* Row 1: 이수구분별 강좌수 & 이수구분별 평균 수강인원 */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard
          title="이수구분별 강좌수"
          subtitle="마우스를 올려 이수구분별 강좌 수와 비중을 확인하세요"
          badge={`${byCategory.length}개 구분`}
        >
          {byCategory.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 480, height: 256 }}
              >
                <BarChart
                  data={byCategory}
                  margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="name"
                    tick={axisTickStyle}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={axisTickStyle}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    content={<CategoryCountTooltip />}
                    cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  />
                  <Bar
                    dataKey="count"
                    name="강좌 수"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  >
                    {byCategory.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={
                          CATEGORY_COLORS[entry.name] ??
                          CHART_PALETTE[idx % CHART_PALETTE.length]
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="이수구분별 평균 수강인원"
          subtitle="강좌당 평균 수강인원 및 정원 대비 충원 현황"
          badge="단위: 명"
        >
          {byCategory.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 480, height: 256 }}
              >
                <BarChart
                  data={byCategory}
                  margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="name"
                    tick={axisTickStyle}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={axisTickStyle}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<CategoryAvgTooltip />}
                    cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  />
                  <Bar
                    dataKey="avgEnrolled"
                    name="평균 수강인원"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </section>

      {/* Row 2: 수업방법 유형 분포 & 학점 구성 비율 */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard
          title="수업방법 유형 분포"
          subtitle="수업유형별 개설 강좌 수 및 비중"
          badge={`상위 ${byMethod.length}개`}
        >
          {byMethod.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="h-68 w-full min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 480, height: 272 }}
              >
                <BarChart
                  data={byMethod}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 6, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    type="number"
                    tick={axisTickStyle}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={126}
                    tick={axisTickStyle}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<MethodTooltip />}
                    cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  />
                  <Bar
                    dataKey="count"
                    name="강좌 수"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={22}
                  >
                    {byMethod.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="학점 구성 비율"
          subtitle="학점별 개설 강좌 비중 (도넛 조각에 마우스를 올려보세요)"
          badge={`${byCredit.length}개 학점 단위`}
        >
          {byCredit.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="grid h-68 grid-cols-1 items-center gap-3 sm:grid-cols-12">
              <div className="h-56 w-full min-w-0 sm:col-span-7 sm:h-full">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  initialDimension={{ width: 260, height: 250 }}
                >
                  <PieChart>
                    <Pie
                      data={byCredit}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={92}
                      paddingAngle={2.5}
                      stroke="var(--card)"
                      strokeWidth={2}
                    >
                      {byCredit.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CreditTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 sm:col-span-5">
                {byCredit.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between rounded-md border border-border/60 bg-muted/25 px-2.5 py-1.5 text-xs"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            CHART_PALETTE[idx % CHART_PALETTE.length],
                        }}
                      />
                      <span className="truncate font-medium text-foreground">
                        {item.name}
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 font-mono text-[11px] text-muted-foreground">
                      <strong className="text-foreground">
                        {item.count.toLocaleString()}
                      </strong>
                      건 ({item.ratio}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ChartCard>
      </section>

      {/* Row 3: 담당 교수별 강좌 수(TOP 8), 요일별 수업 강좌 수, 수업 시간별 강좌 수 */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard
          title="담당 교수별 강좌 수 (TOP 8)"
          subtitle="담당 강좌 수 기준 상위 8명"
          badge={`TOP ${topProfessors.length}`}
        >
          {topProfessors.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="h-68 w-full min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 320, height: 272 }}
              >
                <BarChart
                  data={topProfessors}
                  layout="vertical"
                  margin={{ top: 4, right: 18, left: 4, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    type="number"
                    tick={axisTickStyle}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={84}
                    tick={axisTickStyle}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<ProfessorTooltip />}
                    cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  />
                  <Bar
                    dataKey="count"
                    name="담당 강좌 수"
                    fill="#0ea5e9"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="요일별 수업 강좌 수"
          subtitle={
            unscheduledCount > 0
              ? `시간표 등록 강좌 기준 (미지정 ${unscheduledCount.toLocaleString()}건 제외)`
              : "요일별 수업 개설 분포 (중복 요일 각각 집계)"
          }
          badge="월~토"
        >
          <div className="h-68 w-full min-w-0">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              initialDimension={{ width: 320, height: 272 }}
            >
              <BarChart
                data={byWeekday}
                margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="day"
                  tick={axisTickStyle}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={axisTickStyle}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  content={<WeekdayTooltip />}
                  cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                />
                <Bar
                  dataKey="count"
                  name="강좌 수"
                  fill="#8b5cf6"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="수업 시간별 강좌 수"
          subtitle="강의 진행 시간 기준 시간대별 강좌 수 분포"
          badge={
            byTimeSlot.length > 0
              ? `${byTimeSlot[0].label}~${byTimeSlot[byTimeSlot.length - 1].label}`
              : undefined
          }
        >
          {byTimeSlot.length === 0 ? (
            <EmptyChart />
          ) : (
            <div className="h-68 w-full min-w-0">
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 320, height: 272 }}
              >
                <BarChart
                  data={byTimeSlot}
                  margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="label"
                    tick={axisTickStyle}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={axisTickStyle}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    content={<TimeSlotTooltip />}
                    cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  />
                  <Bar
                    dataKey="count"
                    name="진행 강좌 수"
                    fill="#10b981"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </section>

      {/* Row 4: 대학별 강좌 분석 요약 (전체 개설강좌 화면에서만 표시) */}
      {showCollegeSummary && (
      <ChartCard
        title="대학별 강좌 분석 요약"
        subtitle="final26 데이터 배치 순서 · 막대(강좌 수)와 선(평균 수강률 %)을 클릭하거나 마우스를 올려 상세 수치를 확인하세요"
        badge={`${collegeSummary.length}개 대학(원)`}
      >
        <div className="h-72 w-full min-w-0">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            initialDimension={{ width: 960, height: 288 }}
          >
            <ComposedChart
              data={collegeSummary}
              margin={{ top: 10, right: 10, left: -10, bottom: 42 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border)"
              />
              <XAxis
                dataKey="name"
                interval={0}
                angle={-26}
                textAnchor="end"
                height={58}
                tick={{ fontSize: 10.5, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tick={axisTickStyle}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 120]}
                tickFormatter={(v) => `${v}%`}
                tick={axisTickStyle}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<CollegeSummaryTooltip />}
                cursor={{ fill: "var(--muted)", opacity: 0.4 }}
              />
              <Bar
                yAxisId="left"
                dataKey="count"
                name="강좌 수"
                radius={[5, 5, 0, 0]}
                maxBarSize={32}
                className="cursor-pointer"
                onClick={(data) => {
                  const name = (data as { name?: string })?.name;
                  if (name) onSelectCollege(name);
                }}
              >
                {collegeSummary.map((entry) => {
                  const isActive = selectedCollege === entry.name;
                  return (
                    <Cell
                      key={entry.name}
                      fill={
                        isActive
                          ? "#10b981"
                          : selectedCollege
                          ? "#94a3b8"
                          : "#10b981"
                      }
                      fillOpacity={
                        isActive ? 1 : selectedCollege ? 0.45 : 0.85
                      }
                    />
                  );
                })}
              </Bar>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgFillRate"
                name="평균 수강률"
                stroke="#f59e0b"
                strokeWidth={2.2}
                dot={{ r: 3.5, fill: "#f59e0b", stroke: "var(--card)", strokeWidth: 1.5 }}
                activeDot={{ r: 5.5, fill: "#f59e0b", stroke: "var(--card)", strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Compact College Summary Table */}
        <div className="custom-scrollbar mt-4 overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-[11px] font-semibold text-muted-foreground">
                <th className="px-3 py-2">대학(원)</th>
                <th className="px-3 py-2 text-right">학과 수</th>
                <th className="px-3 py-2 text-right">총 강좌수</th>
                <th className="px-3 py-2 text-right">총 수강인원</th>
                <th className="px-3 py-2 text-right">총 정원</th>
                <th className="px-3 py-2 text-right">평균 수강률</th>
                <th className="px-3 py-2 text-right">원어강의 비율</th>
                <th className="px-3 py-2 text-right">평균 학점</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {collegeSummary.map((row) => {
                const isSelected = selectedCollege === row.name;
                return (
                  <tr
                    key={row.name}
                    onClick={() => onSelectCollege(row.name)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-accent/70 font-semibold text-accent-foreground"
                        : "hover:bg-muted/40"
                    }`}
                  >
                    <td className="px-3 py-2 font-medium text-foreground">
                      <span className="flex items-center gap-2">
                        {isSelected && (
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        )}
                        <span aria-hidden="true" className="text-sm leading-none">
                          {getCollegeEmoji(row.name)}
                        </span>
                        <span>{row.name}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                      {row.departmentCount}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-foreground">
                      {row.count.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-foreground">
                      {row.totalEnrolled.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                      {row.totalCapacity.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-primary">
                      {row.avgFillRate}%
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                      {row.foreignRatio}% ({row.foreignCount})
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                      {row.avgCredits}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ChartCard>
      )}
    </div>
  );
}
