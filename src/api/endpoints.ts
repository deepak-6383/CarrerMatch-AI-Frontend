/** One typed function per backend endpoint used by the UI. */
import { request } from './client'
import type {
  AgentReply,
  AgentThreadDetail,
  AgentThreadSummary,
  ApplicationCreate,
  ApplicationDetail,
  ApplicationOut,
  ApplicationStatus,
  ApplicationUpdate,
  AskRequest,
  DashboardData,
  AssistantAnswer,
  DatabaseHealthResponse,
  HealthResponse,
  InterviewCreate,
  InterviewDetail,
  InterviewSummary,
  JobDescriptionCreate,
  JobDescriptionDetail,
  JobDescriptionSummary,
  LLMHealthResponse,
  MatchDetail,
  MatchSummary,
  ResumeAnalysisOut,
  ResumeDetail,
  ResumeSummary,
} from './types'

const id = (value: string) => encodeURIComponent(value)

export const api = {
  health: {
    app: () => request<HealthResponse>('/health'),
    database: () => request<DatabaseHealthResponse>('/health/db', { acceptStatuses: [503] }),
    llm: () => request<LLMHealthResponse>('/llm/health', { acceptStatuses: [503] }),
  },

  dashboard: () => request<DashboardData>('/dashboard'),
  resumes: {
    list: () => request<ResumeSummary[]>('/resumes'),
    get: (resumeId: string) => request<ResumeDetail>(`/resumes/${id(resumeId)}`),
    upload: (file: File) => {
      const form = new FormData()
      form.append('file', file)
      return request<ResumeDetail>('/resumes', { method: 'POST', body: form })
    },
    reparse: (resumeId: string) => request<ResumeDetail>(`/resumes/${id(resumeId)}/parse`, { method: 'POST' }),
    remove: (resumeId: string) => request<void>(`/resumes/${id(resumeId)}`, { method: 'DELETE' }),
    analysis: (resumeId: string) => request<ResumeAnalysisOut>(`/resumes/${id(resumeId)}/analysis`),
    analyze: (resumeId: string) =>
      request<ResumeAnalysisOut>(`/resumes/${id(resumeId)}/analysis`, { method: 'POST' }),
  },

  jobs: {
    list: () => request<JobDescriptionSummary[]>('/job-descriptions'),
    get: (jobId: string) => request<JobDescriptionDetail>(`/job-descriptions/${id(jobId)}`),
    create: (payload: JobDescriptionCreate) =>
      request<JobDescriptionDetail>('/job-descriptions', { method: 'POST', body: payload }),
    reparse: (jobId: string) =>
      request<JobDescriptionDetail>(`/job-descriptions/${id(jobId)}/parse`, { method: 'POST' }),
    remove: (jobId: string) => request<void>(`/job-descriptions/${id(jobId)}`, { method: 'DELETE' }),
  },

  matches: {
    list: () => request<MatchSummary[]>('/matches'),
    get: (matchId: string) => request<MatchDetail>(`/matches/${id(matchId)}`),
    compute: (resumeId: string, jobId: string) =>
      request<MatchDetail>('/matches', {
        method: 'POST',
        body: { resume_id: resumeId, job_description_id: jobId },
      }),
    remove: (matchId: string) => request<void>(`/matches/${id(matchId)}`, { method: 'DELETE' }),
  },

  assistant: {
    ask: (payload: AskRequest) => request<AssistantAnswer>('/assistant/ask', { method: 'POST', body: payload }),
  },

  agent: {
    chat: (message: string, threadId: string | null) =>
      request<AgentReply>('/agent/chat', { method: 'POST', body: { message, thread_id: threadId } }),
    confirm: (threadId: string, approved: boolean) =>
      request<AgentReply>(`/agent/threads/${id(threadId)}/confirm`, { method: 'POST', body: { approved } }),
    threads: () => request<AgentThreadSummary[]>('/agent/threads'),
    thread: (threadId: string) => request<AgentThreadDetail>(`/agent/threads/${id(threadId)}`),
    removeThread: (threadId: string) => request<void>(`/agent/threads/${id(threadId)}`, { method: 'DELETE' }),
  },

  applications: {
    list: (status?: ApplicationStatus) =>
      request<ApplicationOut[]>(status ? `/applications?status=${id(status)}` : '/applications'),
    get: (applicationId: string) => request<ApplicationDetail>(`/applications/${id(applicationId)}`),
    create: (payload: ApplicationCreate) =>
      request<ApplicationDetail>('/applications', { method: 'POST', body: payload }),
    update: (applicationId: string, payload: ApplicationUpdate) =>
      request<ApplicationDetail>(`/applications/${id(applicationId)}`, { method: 'PATCH', body: payload }),
    changeStatus: (applicationId: string, status: ApplicationStatus, note: string | null) =>
      request<ApplicationDetail>(`/applications/${id(applicationId)}/status`, {
        method: 'POST',
        body: { status, note },
      }),
    remove: (applicationId: string) => request<void>(`/applications/${id(applicationId)}`, { method: 'DELETE' }),
  },
  interviews: {
    list: (resumeId?: string) =>
      request<InterviewSummary[]>(resumeId ? `/interviews?resume_id=${id(resumeId)}` : '/interviews'),
    get: (interviewId: string) => request<InterviewDetail>(`/interviews/${id(interviewId)}`),
    create: (payload: InterviewCreate) => request<InterviewDetail>('/interviews', { method: 'POST', body: payload }),
    retry: (interviewId: string) => request<InterviewDetail>(`/interviews/${id(interviewId)}/retry`, { method: 'POST' }),
    answer: (interviewId: string, questionId: string, answer: string) =>
      request<InterviewDetail>(`/interviews/${id(interviewId)}/questions/${id(questionId)}/answer`, {
        method: 'PUT',
        body: { answer },
      }),
    remove: (interviewId: string) => request<void>(`/interviews/${id(interviewId)}`, { method: 'DELETE' }),
  },
}
