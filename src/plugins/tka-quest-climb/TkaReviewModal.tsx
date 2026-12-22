import React, {useState} from 'react';
import {
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  Star,
  XCircle,
} from 'lucide-react';
import {MathTextRenderer, VisualMediaRenderer} from '../../sdk';
import {
  TKA_ADAPTER_LABELS,
  createEmptyDraft,
  formatCorrectAnswerSummary,
  formatStudentAnswerSummary,
  type TkaGameState,
  type TkaSessionSummary,
} from './engine';

interface TkaReviewPanelProps {
  state: TkaGameState;
  summary: TkaSessionSummary;
  isOnline: boolean;
}

type ReviewFilter = 'all' | 'needs_review';

export const TkaReviewPanel: React.FC<TkaReviewPanelProps> = ({
  state,
  summary,
  isOnline,
}) => {
  const [reviewOpen, setReviewOpen] = useState(false);
  const [filter, setFilter] = useState<ReviewFilter>('all');

  const reviewItems = state.questions.map((question, idx) => {
    const evaluation = state.evaluations[question.id];
    const draft =
      evaluation?.draftSnapshot ??
      state.drafts[question.id] ??
      createEmptyDraft(question);
    const accuracy = evaluation ? evaluation.itemAccuracy : 0;
    const isPerfect = evaluation ? evaluation.isPerfect : false;
    const isRagu = state.raguIds.includes(question.id);
    return {question, idx, evaluation, draft, accuracy, isPerfect, isRagu};
  });

  const needsReviewCount = reviewItems.filter((item) => !item.isPerfect).length;
  const visibleItems =
    filter === 'needs_review'
      ? reviewItems.filter((item) => !item.isPerfect)
      : reviewItems;

  return (
    <div className="flex flex-col gap-4">
      {/* ================================================================= */}
      {/* RAPOR KEKUATAN PER TIPE SOAL (OFFICIAL SCORE 0-100 & STARS)       */}
      {/* ================================================================= */}
      <section
        data-testid="tka-rapor-card"
        className="rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`h-7 w-7 sm:h-8 sm:w-8 ${
                    idx <= summary.stars
                      ? 'fill-[#F59E0B] text-[#D97706]'
                      : 'text-[#CBD5E1]'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A] sm:text-lg">
                Rapor Skor TKA: <span className="tabular-nums">{summary.tkaScore}/100</span>
              </h2>
              <p className="text-xs text-[#475569]">
                {summary.stars} Bintang · {summary.perfectCount} tepat penuh ·{' '}
                {summary.partialCount} parsial · {summary.wrongCount} perlu diulang
                {summary.raguCount > 0 ? ` · ${summary.raguCount} Ragu-Ragu` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="tka-open-review"
            onClick={() => setReviewOpen((prev) => !prev)}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1E40AF] sm:text-sm whitespace-nowrap"
          >
            <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
            <span>Bedah Pembahasan Soal</span>
            {reviewOpen ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Strength per Question Type */}
        <div className="mt-4">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#334155]">
            <BarChart3 className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>Rapor Kekuatan per Tipe Soal</span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {summary.strengthByType.map((metric) => {
              const barColor =
                metric.averageAccuracyPercent >= 80
                  ? 'bg-[#059669]'
                  : metric.averageAccuracyPercent >= 55
                    ? 'bg-[#0284C7]'
                    : 'bg-[#D97706]';

              return (
                <div
                  key={metric.adapterKind}
                  data-testid={`tka-strength-${metric.adapterKind}`}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#0F172A]">
                      {metric.label}
                    </span>
                    <span className="font-bold tabular-nums text-[#1D4ED8]">
                      {metric.averageAccuracyPercent}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{width: `${metric.averageAccuracyPercent}%`}}
                    />
                  </div>
                  <div className="mt-1.5 text-[11px] tabular-nums text-[#64748B]">
                    {metric.perfectCount}/{metric.questionCount} soal tepat penuh
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* BEDAH PEMBAHASAN SOAL (ALL vs NEEDS REVIEW)                       */}
      {/* ================================================================= */}
      {reviewOpen && (
        <section
          data-testid="tka-review-list"
          className="rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A] sm:text-lg">
                Bedah Pembahasan Soal
              </h3>
              <p className="text-xs text-[#475569]">
                Bandingkan jawabanmu dengan kunci resmi dan pelajari pembahasannya.
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-[#F1F5F9] p-1">
              <button
                type="button"
                data-testid="tka-filter-all"
                onClick={() => setFilter('all')}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filter === 'all'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Semua Soal ({reviewItems.length})
              </button>
              <button
                type="button"
                data-testid="tka-filter-needs-review"
                onClick={() => setFilter('needs_review')}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filter === 'needs_review'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Perlu Diulang ({needsReviewCount})
              </button>
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <div className="py-8 text-center text-sm font-semibold text-[#047857]">
              Luar biasa! Tidak ada soal yang perlu diulang pada sesi ini.
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-4">
              {visibleItems.map(({question, idx, draft, accuracy, isPerfect, isRagu}) => {
                const studentLines = formatStudentAnswerSummary(question, draft);
                const correctLines = formatCorrectAnswerSummary(question);
                const pct = Math.round(accuracy * 100);
                const hasVisual =
                  question.visualType !== 'none' &&
                  Boolean(question.visualContent.trim());

                return (
                  <article
                    key={question.id}
                    data-testid={`tka-review-item-${idx}`}
                    className={`rounded-xl border p-4 ${
                      isPerfect
                        ? 'border-[#A7F3D0] bg-[#F0FDF4]'
                        : 'border-[#CBD5E1] bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 font-bold text-[#0F172A]">
                        <span className="tabular-nums">Soal #{idx + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#1D4ED8]">
                          {TKA_ADAPTER_LABELS[question.adapterKind]}
                        </span>
                        {isRagu && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#B45309]">
                              <Flag className="h-3 w-3" aria-hidden="true" />
                              Ragu-Ragu
                            </span>
                          </>
                        )}
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                          isPerfect
                            ? 'text-[#047857]'
                            : pct > 0
                              ? 'text-[#0284C7]'
                              : 'text-[#BE123C]'
                        }`}
                      >
                        {isPerfect ? (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Akurasi {pct}%</span>
                      </span>
                    </div>

                    <div className="mt-2 break-words text-sm font-semibold leading-relaxed text-[#0F172A]">
                      <MathTextRenderer text={question.pertanyaan} />
                    </div>

                    {hasVisual && (
                      <div className="mt-3">
                        <VisualMediaRenderer
                          visualType={question.visualType}
                          visualContent={question.visualContent}
                          isOnline={isOnline}
                          alt={`Media soal nomor ${idx + 1}`}
                          size="sm"
                        />
                      </div>
                    )}

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#E2E8F0] bg-white p-3">
                        <div className="text-[11px] font-bold text-[#475569]">
                          Jawaban Siswa
                        </div>
                        <ul className="mt-1 space-y-1 text-xs font-medium text-[#0F172A]">
                          {studentLines.map((line, i) => (
                            <li key={i} className="break-words">
                              <MathTextRenderer text={line} />
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-lg border border-[#A7F3D0] bg-white p-3">
                        <div className="text-[11px] font-bold text-[#047857]">
                          Kunci Benar
                        </div>
                        <ul className="mt-1 space-y-1 text-xs font-medium text-[#064E3B]">
                          {correctLines.map((line, i) => (
                            <li key={i} className="break-words">
                              <MathTextRenderer text={line} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {question.pembahasan && (
                      <div className="mt-3 rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs leading-relaxed text-[#334155]">
                        <div className="font-bold text-[#0F172A]">Pembahasan</div>
                        <div className="mt-1 break-words">
                          <MathTextRenderer text={question.pembahasan} />
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
