import {
  Candidate,
  EventType,
  RecruitmentEvent,
  StageType,
} from "./types";

// ==========================================
// 真实 Gemini API 接入说明
// ==========================================
/*
如何替换为真实 Gemini API：
1. 安装 SDK: npm install @google/generative-ai
2. 在此处引入: import { GoogleGenerativeAI } from "@google/generative-ai";
3. 替换 parseChatToRecruitmentData 函数逻辑：

export async function parseChatToRecruitmentData(text: string): Promise<{ candidates: Candidate[] }> {
  const genAI = new GoogleGenerativeAI(process.env.NEXT_PUBLIC_GEMINI_API_KEY!);
  const model = genAI.getGenerativeModel({
    model: "gemini-1.5-pro",
    generationConfig: { responseMimeType: "application/json" } // 强制输出 JSON
  });

  const prompt = `
    你是一个 HR 助理。请解析以下群聊天记录，提取招聘信息并严格按照以下 JSON Schema 输出。
    聊天记录: ${text}
    // ... 在此附上需要的 JSON 结构示例
  `;

  const result = await model.generateContent(prompt);
  const responseText = result.response.text();
  return JSON.parse(responseText);
}
*/

// ==========================================
// 演示用的 Mock AI 逻辑
// ==========================================
const extractOperator = (line: string) => line.split(/[：:]/)[0]?.trim() || "HR";

const extractContent = (line: string) => {
  const parts = line.split(/[：:]/);
  return parts.length > 1 ? parts.slice(1).join("：").trim() : line.trim();
};

const cleanPosition = (position: string | undefined) =>
  position?.replace(/岗位$/, "").replace(/\s+/g, "").trim() || "待确认岗位";

const getCurrentTime = () =>
  new Date().toLocaleString("zh-CN", {
    hour12: false,
  });

const inferEvent = (
  line: string,
  candidateName: string,
  fallbackOperator: string,
): RecruitmentEvent | null => {
  const content = extractContent(line);
  const operator = extractOperator(line) || fallbackOperator;
  const interviewer =
    content.match(/面试官\s*([^，。,.\s]+)/)?.[1]?.trim() || null;

  let eventType: EventType = "candidate_created";
  let stage: StageType = "新增候选人";
  let status = "已录入";
  let result: string | null = null;

  if (content.includes("放弃")) {
    eventType = "abandoned";
    stage = "已放弃";
    status = "候选人放弃";
    result = "放弃";
  } else if (content.includes("淘汰") || content.includes("流程结束")) {
    eventType = "rejected";
    stage = "已淘汰";
    status = "已淘汰";
    result = "淘汰";
  } else if (content.includes("入职")) {
    eventType = "onboarding_confirmed";
    stage = "已入职";
    status = "已入职";
    result = "入职";
  } else if (content.includes("Offer") && content.includes("确认")) {
    eventType = "offer_accepted";
    stage = "待入职";
    status = "Offer已确认";
    result = "通过";
  } else if (content.includes("Offer") || content.includes("offer")) {
    eventType = "offer_sent";
    stage = "Offer中";
    status = "Offer已发";
    result = null;
  } else if (
    content.includes("面结束") ||
    content.includes("完成一面") ||
    content.includes("完成二面") ||
    content.includes("二面通过") ||
    content.includes("一面通过")
  ) {
    eventType = "interview_completed";
    stage = "面试已完成";
    status = content.includes("通过") || content.includes("建议进入")
      ? "面试通过"
      : "面试完成";
    result = status;
  } else if (
    content.includes("一面约") ||
    content.includes("二面约") ||
    content.includes("面试官")
  ) {
    eventType = "interview_scheduled";
    stage = "面试已安排";
    status = content.includes("二面") ? "二面已约" : "一面已约";
  } else if (content.includes("笔试已完成") || content.includes("笔试成绩")) {
    eventType = "written_test_completed";
    stage = "笔试已完成";
    status = "笔试已完成";
    result = "通过";
  } else if (content.includes("笔试")) {
    eventType = "written_test_scheduled";
    stage = "笔试已安排";
    status = "笔试已约";
  }

  if (!content.includes(candidateName) && !content.includes("新增候选人")) {
    return null;
  }

  return {
    eventType,
    stage,
    status,
    eventTime: getCurrentTime(),
    operator,
    interviewer,
    writtenTestScore: Number(content.match(/成绩\s*(\d+)/)?.[1]) || null,
    interviewFeedback:
      eventType === "interview_completed" ? content.replace(candidateName, "") : null,
    result,
    note: content,
  };
};

export async function parseChatToRecruitmentData(
  text: string,
): Promise<{ candidates: Candidate[] }> {
  // 模拟网络延迟
  await new Promise((resolve) => setTimeout(resolve, 1500));

  // 如果没有输入内容，返回空
  if (!text.trim()) return { candidates: [] };

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const candidates: Candidate[] = lines
    .filter((line) => line.includes("新增候选人"))
    .map((line): Candidate => {
      const content = extractContent(line);
      const name = content.match(/新增候选人\s*([^，。,.\s]+)/)?.[1] || "待确认";
      const phone = content.match(/手机号\s*(1\d{10})/)?.[1] || null;
      const wechat = content.match(/微信\s*([A-Za-z0-9_-]+)/)?.[1] || null;
      const position = cleanPosition(
        content.match(/(?:投递|应聘)\s*([^，。,.\n]+)/)?.[1],
      );
      const source = content.match(/来源\s*([^，。,.\n]+)/)?.[1]?.trim() || "未知";
      const hrOwner = extractOperator(line);
      const events = lines
        .map((eventLine) => inferEvent(eventLine, name, hrOwner))
        .filter((event): event is RecruitmentEvent => Boolean(event));
      const latestEvent = events.at(-1);
      const fallbackEvent: RecruitmentEvent = {
        eventType: "candidate_created",
        stage: "新增候选人",
        status: "已录入",
        eventTime: getCurrentTime(),
        operator: hrOwner,
        interviewer: null,
        writtenTestScore: null,
        interviewFeedback: null,
        result: null,
        note: content,
      };

      return {
        id: crypto.randomUUID(),
        name,
        phone,
        wechat,
        position,
        source,
        hrOwner,
        currentStage: latestEvent?.stage || "新增候选人",
        currentStatus: latestEvent?.status || "已录入",
        aiConfidence: name === "待确认" ? 0.6 : 0.88,
        note: latestEvent?.note || content,
        lastUpdatedAt: new Date().toISOString(),
        events: events.length > 0 ? events : [fallbackEvent],
      };
    });

  return { candidates };
}
