/** Careers form options, shared by the website and the Worker (keep in one place). */
export const BRANCHES = ["Bath Lane, Leicester"] as const;
export const EMPLOYMENT = ["Full-time", "Part-time", "Either"] as const;
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const RIGHT_TO_WORK = ["Yes", "No"] as const;
export const STATUSES = [
  "new",
  "reviewing",
  "shortlisted",
  "interview",
  "offered",
  "hired",
  "rejected",
  "withdrawn",
] as const;
export type CandidateStatus = (typeof STATUSES)[number];
/** Days candidate records are kept: registered interest, and applications after a final decision. */
export const RETENTION_DAYS = 183;
export const CV_MAX_MB = 5;

export type Vacancy = {
  id: number;
  title: string;
  employment: string;
  location: string;
  summary: string;
  duties: string[];
  status: "open" | "closed";
  sort?: number;
};
