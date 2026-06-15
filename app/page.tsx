"use client";

import { useEffect, useState } from "react";
import { Candidate } from "@/lib/types";
import { parseChatToRecruitmentData } from "@/lib/ai";

const SAMPLE_TEXT = `王HR：新增候选人张三，投递 Java 后端工程师，来源 Boss直聘，手机号 13800000000。
王HR：张三笔试安排在明天下午 3 点，题目是后端基础和数据库。
王HR：张三笔试已完成，成绩 82 分，可以进入一面。
王HR：张三一面约在周五下午 2 点，面试官李经理。
李经理：张三一面结束，基础不错，项目经验一般，建议进入二面。
王HR：张三二面约在下周一上午 10 点，面试官 CTO。
CTO：张三二面通过，可以发 Offer。
王HR：张三 Offer 已发，薪资 18K，等待确认。`;

export default function RecruitmentDashboard() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(
    null,
  );
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = window.localStorage.getItem("ai_hr_data");

      if (saved) {
        try {
          setCandidates(JSON.parse(saved) as Candidate[]);
        } catch {
          window.localStorage.removeItem("ai_hr_data");
        }
      }

      setHasHydrated(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (hasHydrated) {
      window.localStorage.setItem("ai_hr_data", JSON.stringify(candidates));
    }
  }, [candidates, hasHydrated]);

  const isOverdue = (lastUpdated: string) => {
    const diffTime = Math.abs(
      new Date().getTime() - new Date(lastUpdated).getTime(),
    );
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 3;
  };

  const handleParse = async () => {
    if (!inputText) return;
    setLoading(true);
    try {
      const parsedData = await parseChatToRecruitmentData(inputText);

      setCandidates((prev) => {
        const newData = [...prev];
        parsedData.candidates.forEach((aiCandidate) => {
          const existIndex = newData.findIndex(
            (candidate) =>
              candidate.name === aiCandidate.name &&
              candidate.position === aiCandidate.position,
          );

          if (existIndex >= 0) {
            newData[existIndex] = {
              ...newData[existIndex],
              currentStage: aiCandidate.currentStage,
              currentStatus: aiCandidate.currentStatus,
              lastUpdatedAt: new Date().toISOString(),
              aiConfidence: aiCandidate.aiConfidence,
              note: aiCandidate.note,
              events: [...newData[existIndex].events, ...aiCandidate.events],
            };
          } else {
            newData.push({
              ...aiCandidate,
              id: crypto.randomUUID(),
              lastUpdatedAt: new Date().toISOString(),
            });
          }
        });
        return newData;
      });
      setInputText("");
    } catch (error) {
      console.error("AI 解析失败:", error);
      alert("解析失败，请检查控制台");
    } finally {
      setLoading(false);
    }
  };

  const stats = {
    total: candidates.length,
    pendingWritten: candidates.filter(
      (candidate) => candidate.currentStage === "笔试待安排",
    ).length,
    interviewing: candidates.filter((candidate) =>
      candidate.currentStage.includes("面试"),
    ).length,
    offering: candidates.filter(
      (candidate) => candidate.currentStage === "Offer中",
    ).length,
    onboarded: candidates.filter(
      (candidate) => candidate.currentStage === "已入职",
    ).length,
    rejected: candidates.filter(
      (candidate) =>
        candidate.currentStage === "已淘汰" ||
        candidate.currentStage === "已放弃",
    ).length,
  };

  if (!hasHydrated) return null;

  return (
    <div className="min-h-screen bg-gray-50 p-6 font-sans text-gray-800">
      <header className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          AI 招聘流程助手
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          自动解析企业微信群聊，更新候选人全流程生命周期
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-3">
          <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <h2 className="mb-3 font-semibold">聊天记录输入</h2>
            <textarea
              className="h-64 w-full resize-none rounded-lg border border-gray-200 p-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="在此粘贴企业微信群内的招聘沟通记录..."
              value={inputText}
              onChange={(event) => setInputText(event.target.value)}
            />

            <div className="mt-4 flex flex-col gap-2">
              <button
                onClick={handleParse}
                disabled={loading}
                className="w-full rounded-lg bg-blue-600 py-2 font-medium text-white transition hover:bg-blue-700 disabled:bg-blue-300"
              >
                {loading ? "AI 解析中..." : "AI 解析并更新数据"}
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => setInputText(SAMPLE_TEXT)}
                  className="flex-1 rounded-lg bg-gray-100 py-2 text-sm text-gray-700 transition hover:bg-gray-200"
                >
                  加载示例
                </button>
                <button
                  onClick={() => {
                    if (confirm("确认清空所有系统数据吗？")) {
                      setCandidates([]);
                      localStorage.removeItem("ai_hr_data");
                    }
                  }}
                  className="flex-1 rounded-lg bg-red-50 py-2 text-sm text-red-600 transition hover:bg-red-100"
                >
                  清空数据
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-9">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-6">
            {[
              { label: "候选人总数", val: stats.total, color: "text-blue-600" },
              {
                label: "笔试待安排",
                val: stats.pendingWritten,
                color: "text-orange-500",
              },
              {
                label: "面试中",
                val: stats.interviewing,
                color: "text-purple-600",
              },
              {
                label: "Offer中",
                val: stats.offering,
                color: "text-yellow-600",
              },
              {
                label: "已入职",
                val: stats.onboarded,
                color: "text-green-600",
              },
              { label: "已流失", val: stats.rejected, color: "text-gray-500" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-gray-100 bg-white p-4 text-center shadow-sm"
              >
                <div className={`text-2xl font-bold ${stat.color}`}>
                  {stat.val}
                </div>
                <div className="mt-1 text-xs text-gray-500">{stat.label}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="mb-4 font-semibold">招聘转化漏斗</h3>
            <div className="flex items-center justify-between gap-2">
              {["新增候选人", "笔试", "面试", "Offer", "入职"].map(
                (step, idx, arr) => (
                  <div key={step} className="contents">
                    <div className="relative flex h-8 flex-1 items-center justify-center overflow-hidden rounded bg-blue-100 text-xs font-medium text-blue-800">
                      <div
                        className="absolute left-0 top-0 h-full bg-blue-200"
                        style={{ width: `${Math.max(20, 100 - idx * 20)}%` }}
                      />
                      <span className="relative">{step}</span>
                    </div>
                    {idx < arr.length - 1 && (
                      <span className="shrink-0 text-gray-300">→</span>
                    )}
                  </div>
                ),
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 p-4">
              <h3 className="font-semibold">实时候选人列表</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="p-4 font-medium">姓名</th>
                    <th className="p-4 text-center font-medium">岗位</th>
                    <th className="p-4 text-center font-medium">阶段 / 状态</th>
                    <th className="p-4 font-medium">HR</th>
                    <th className="p-4 font-medium">AI 诊断</th>
                    <th className="p-4 text-center font-medium">最后更新</th>
                    <th className="p-4 text-center font-medium">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {candidates.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="p-8 text-center text-gray-400"
                      >
                        暂无数据，请在左侧解析记录
                      </td>
                    </tr>
                  ) : (
                    candidates.map((candidate) => (
                      <tr
                        key={candidate.id}
                        className="transition hover:bg-gray-50"
                      >
                        <td className="p-4 font-medium">{candidate.name}</td>
                        <td className="p-4 text-center">
                          {candidate.position}
                          <span className="block text-xs text-gray-400">
                            {candidate.source}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <span className="inline-block rounded bg-blue-50 px-2 py-1 text-xs text-blue-700">
                            {candidate.currentStage}
                          </span>
                          <span className="mt-1 block text-xs text-gray-500">
                            {candidate.currentStatus}
                          </span>
                        </td>
                        <td className="p-4 text-gray-600">
                          {candidate.hrOwner}
                        </td>
                        <td className="p-4">
                          <div className="flex flex-col items-start gap-1">
                            {candidate.aiConfidence < 0.75 && (
                              <span className="rounded border border-yellow-200 bg-yellow-100 px-2 py-0.5 text-[10px] font-medium text-yellow-700">
                                需人工确认 (
                                {(candidate.aiConfidence * 100).toFixed(0)}%)
                              </span>
                            )}
                            {isOverdue(candidate.lastUpdatedAt) && (
                              <span className="rounded border border-red-200 bg-red-100 px-2 py-0.5 text-[10px] font-medium text-red-700">
                                跟进超时
                              </span>
                            )}
                            {candidate.aiConfidence >= 0.75 &&
                              !isOverdue(candidate.lastUpdatedAt) && (
                                <span className="text-xs text-green-500">
                                  正常流转
                                </span>
                              )}
                          </div>
                        </td>
                        <td className="p-4 text-center text-xs text-gray-500">
                          {new Date(candidate.lastUpdatedAt).toLocaleString()}
                        </td>
                        <td className="p-4 text-center">
                          <button
                            onClick={() => setSelectedCandidate(candidate)}
                            className="text-sm font-medium text-blue-600 hover:text-blue-800"
                          >
                            查看时间线
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {selectedCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h3 className="text-lg font-bold">
                  {selectedCandidate.name} 的招聘追踪
                </h3>
                <p className="text-sm text-gray-500">
                  应聘：{selectedCandidate.position} | 状态：
                  {selectedCandidate.currentStage}
                </p>
              </div>
              <button
                onClick={() => setSelectedCandidate(null)}
                className="text-xl text-gray-400 hover:text-gray-600"
              >
                x
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="relative ml-3 space-y-6 border-l-2 border-gray-100">
                {selectedCandidate.events.map((event, idx) => (
                  <div
                    key={`${event.eventType}-${idx}`}
                    className="relative pl-6"
                  >
                    <div className="absolute -left-[9px] top-1 h-4 w-4 rounded-full border-4 border-white bg-blue-500 shadow" />
                    <div className="rounded-lg border border-gray-100 bg-gray-50 p-3">
                      <div className="mb-1 flex items-start justify-between">
                        <span className="text-sm font-semibold text-gray-800">
                          {event.stage} - {event.status}
                        </span>
                        <span className="text-xs text-gray-400">
                          {event.eventTime}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">{event.note}</p>
                      {event.interviewer && (
                        <p className="mt-2 text-xs text-gray-500">
                          面试官: {event.interviewer}
                        </p>
                      )}
                      <p className="mt-2 border-t border-gray-200 pt-2 text-xs text-gray-400">
                        记录人: {event.operator}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
