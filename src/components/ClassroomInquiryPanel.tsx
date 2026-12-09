import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';

interface InquiryActivity {
  id: string;
  title: string;
  stageLabel: string;
  operationGuide?: string;
  studentQuestion: string;
  followUpComparison?: string;
  teacherExplanation?: string;
}

const INQUIRY_ACTIVITIES: InquiryActivity[] = [
  {
    id: 'activity-1',
    title: '활동 1. 경계 예상하기',
    stageLabel: '관찰 → 예상 → 비교',
    operationGuide:
      '기간을 ‘최근 30일’, 최소 규모를 ‘2.5 이상’, 깊이 구간을 ‘전체’로 두고 ‘판 경계 표시’는 꺼짐 상태로 관찰합니다.',
    studentQuestion:
      '지진이 모여 있는 곳은 어떤 모양인가? 이 분포를 보고 판 경계를 어디에 그릴 수 있을까?',
    followUpComparison:
      '먼저 지진 분포만으로 판 경계를 예상해 본 뒤, ‘판 경계 표시’를 켜고 예상한 위치와 실제 판 경계를 비교해 보세요.',
  },
  {
    id: 'activity-2',
    title: '활동 2. 예외 찾기',
    stageLabel: '관찰 → 비교 → 설명',
    operationGuide: '‘판 경계 표시’를 켜고 지도를 확대해 경계선 안팎을 살펴봅니다.',
    studentQuestion: '모든 지진이 표시된 판 경계선 위에 있는가?',
    teacherExplanation:
      '판 내부 지진도 있으며 경계 모델의 단순화, 위치 추정과 지도 축척의 영향도 함께 고려해야 합니다.',
  },
  {
    id: 'activity-3',
    title: '활동 3. 깊이 비교하기',
    stageLabel: '관찰 → 비교 → 설명',
    operationGuide:
      '‘판 경계 표시’를 켜고 수렴 경계(짙은 붉은 실선) 주변에서 깊이 구간 필터를 바꿔 봅니다.',
    studentQuestion: '얕은 지진과 깊은 지진은 같은 곳에 분포하는가?',
    teacherExplanation:
      '섭입 지역에서 깊이 분포를 비교할 수 있지만, 최근 자료에 깊은 지진이 충분하지 않을 수 있습니다. 원하는 패턴이 보이지 않는 경우도 관찰 결과로 기록합니다.',
  },
  {
    id: 'activity-4',
    title: '활동 4. 규모 조건 바꾸기',
    stageLabel: '관찰 → 비교 → 설명',
    operationGuide:
      '같은 기간을 유지한 채 최소 규모를 ‘2.5 이상’과 ‘4.5 이상’으로 바꾸어 비교합니다.',
    studentQuestion: '조건을 바꾸니 무엇이 보이고 무엇이 사라지는가?',
    teacherExplanation:
      '필터 조건은 우리가 관찰하는 자료의 범위를 바꿉니다.',
  },
  {
    id: 'activity-5',
    title: '활동 5. 자료의 한계 찾기',
    stageLabel: '비교 → 설명',
    studentQuestion:
      '오늘 화면만으로 어느 지역이 가장 안전한지 또는 다음 지진이 어디서 날지 알 수 있는가?',
    teacherExplanation:
      '짧은 기간의 사건 분포만으로 안전도나 미래 지진을 판단할 수 없습니다.',
  },
];

export default function ClassroomInquiryPanel() {
  const [openExplanations, setOpenExplanations] = useState<
    Record<string, boolean>
  >({});

  const toggleExplanation = (id: string) => {
    setOpenExplanations((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <section
      aria-labelledby="classroom-inquiry-heading"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:p-6"
    >
      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-2 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-sky-700">
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>탐구 흐름: 관찰 → 예상 → 비교 → 설명</span>
          </div>

          <h2
            id="classroom-inquiry-heading"
            className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
          >
            수업에서 탐구하기
          </h2>

          <p className="max-w-3xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            각 활동에 적힌 조작 안내에 따라 위 필터와 판 경계 표시를 직접 바꾸며
            학생용 질문을 먼저 탐구한 뒤, 필요할 때 교사용 해설을 펼쳐 확인하세요.
          </p>
        </header>

        <ol className="divide-y divide-slate-200">
          {INQUIRY_ACTIVITIES.map((activity) => {
            const isOpen = Boolean(openExplanations[activity.id]);
            const panelId = `${activity.id}-teacher-explanation`;

            return (
              <li
                key={activity.id}
                className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                    {activity.title}
                  </h3>
                  <span className="text-xs font-medium text-slate-500">
                    {activity.stageLabel}
                  </span>
                </div>

                {activity.operationGuide && (
                  <div className="flex flex-col gap-0.5 text-xs sm:text-sm">
                    <span className="font-semibold text-slate-600">
                      조작 안내 (관찰 준비)
                    </span>
                    <p className="leading-relaxed text-slate-700">
                      {activity.operationGuide}
                    </p>
                  </div>
                )}

                <div className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50/80 px-3.5 py-3">
                  <span className="text-xs font-semibold text-sky-800">
                    학생용 질문
                  </span>
                  <p className="text-sm font-medium leading-relaxed text-slate-900">
                    {activity.studentQuestion}
                  </p>
                  {activity.followUpComparison && (
                    <p className="pt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                      비교 활동: {activity.followUpComparison}
                    </p>
                  )}
                </div>

                {activity.teacherExplanation && (
                  <div className="flex flex-col items-start gap-2">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleExplanation(activity.id)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>
                        {isOpen ? '교사용 해설 접기' : '교사용 해설 펼치기'}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                    </button>

                    {isOpen && (
                      <div
                        id={panelId}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-3"
                      >
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-semibold text-slate-600">
                            교사용 해설 (설명)
                          </span>
                          <p className="text-xs leading-relaxed text-slate-800 sm:text-sm">
                            {activity.teacherExplanation}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
