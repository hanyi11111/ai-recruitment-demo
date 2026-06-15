export type EventType =
  | "candidate_created"
  | "written_test_scheduled"
  | "written_test_completed"
  | "interview_scheduled"
  | "interview_completed"
  | "offer_sent"
  | "offer_accepted"
  | "onboarding_confirmed"
  | "rejected"
  | "abandoned";

export type StageType =
  | "新增候选人"
  | "待沟通"
  | "笔试待安排"
  | "笔试已安排"
  | "笔试已完成"
  | "面试待安排"
  | "面试已安排"
  | "面试已完成"
  | "Offer中"
  | "待入职"
  | "已入职"
  | "已淘汰"
  | "已放弃";

export interface RecruitmentEvent {
  id?: string;
  candidateId?: string;
  eventType: EventType;
  stage: StageType;
  status: string;
  eventTime: string;
  operator: string;
  interviewer: string | null;
  writtenTestScore: number | null;
  interviewFeedback: string | null;
  result: string | null;
  note: string;
  createdAt?: string;
}

export interface Candidate {
  id: string;
  name: string;
  phone: string | null;
  wechat: string | null;
  position: string;
  source: string;
  hrOwner: string;
  currentStage: StageType;
  currentStatus: string;
  lastUpdatedAt: string;
  aiConfidence: number;
  note: string;
  events: RecruitmentEvent[];
}
