/** Careers form options, shared by the website and the Worker (keep in one place). */
export const BRANCHES = ["Bath Lane, Leicester", "Western Road, Leicester"] as const;
/** Businesses with careers, and the branch each one hires for. */
export const CAREERS_BIZ = { londis: "Bath Lane, Leicester", western: "Western Road, Leicester" } as const;
export type CareersBiz = keyof typeof CAREERS_BIZ;
export const isCareersBiz = (v: unknown): v is CareersBiz => v === "londis" || v === "western";
export const CAREERS_NAME: Record<CareersBiz, string> = { londis: "Londis - Bath Lane", western: "Western Local" };
export const EMPLOYMENT = ["Full-time", "Part-time", "Temporary", "Flexible hours"] as const;
/** Choice on the register-interest form when no specific role fits. */
export const ANY_POSITION = "Any suitable position";

/** Role status: hiring = "Now hiring" (apply), interest = register interest only, closed = hidden. */
export const ROLE_STATUSES = ["hiring", "interest", "closed"] as const;
export type RoleStatus = (typeof ROLE_STATUSES)[number];
export const ROLE_STATUS_LABEL: Record<RoleStatus, string> = {
  hiring: "Now hiring",
  interest: "Register interest",
  closed: "Closed",
};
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
  status: RoleStatus;
  sort?: number;
};
