import { describe, expect, it } from "vitest";
import {
  applicantEmail,
  businessEmail,
  checkCv,
  makeRef,
  validateCandidate,
  validateCandidateUpdate,
  validateVacancy,
} from "./careers";

const app = {
  kind: "application",
  vacancyId: "1",
  name: "John Smith",
  email: "John@Example.com",
  phone: "07700 900123",
  location: "Bath Lane, Leicester",
  employment: "Part-time",
  days: "Mon,Tue,Funday,Mon",
  times: "Evenings",
  experience: "2 years",
  rightToWork: "Yes",
  consent: "yes",
  website: "",
};

describe("validateCandidate", () => {
  it("accepts an application and cleans the days", () => {
    const r = validateCandidate(app);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.days).toBe("Mon, Tue");
      expect(r.value.email).toBe("john@example.com");
      expect(r.value.vacancyId).toBe(1);
    }
  });
  it("requires consent, a known branch, days and right to work", () => {
    expect(validateCandidate({ ...app, consent: "" }).ok).toBe(false);
    expect(validateCandidate({ ...app, location: "London" }).ok).toBe(false);
    expect(validateCandidate({ ...app, days: "" }).ok).toBe(false);
    expect(validateCandidate({ ...app, rightToWork: "" }).ok).toBe(false);
    expect(validateCandidate({ ...app, vacancyId: "x" }).ok).toBe(false);
  });
  it("registered interest needs job preferences, not a vacancy", () => {
    const r = validateCandidate({ ...app, kind: "interest", vacancyId: "", position: "Weekend shifts" });
    expect(r.ok && r.value.vacancyId).toBe(null);
    expect(validateCandidate({ ...app, kind: "interest", position: "" }).ok).toBe(false);
  });
  it("treats the hidden field as spam", () => {
    const r = validateCandidate({ ...app, website: "x" });
    expect(!r.ok && r.spam).toBe(true);
  });
});

describe("checkCv", () => {
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
  it("accepts a real PDF", () => expect(checkCv("cv.pdf", 1000, pdf).ok).toBe(true));
  it("rejects a renamed file, wrong type and big files", () => {
    expect(checkCv("cv.pdf", 1000, new Uint8Array([0x4d, 0x5a])).ok).toBe(false);
    expect(checkCv("cv.exe", 1000, pdf).ok).toBe(false);
    expect(checkCv("cv.pdf", 6 * 1024 * 1024, pdf).ok).toBe(false);
  });
});

describe("emails", () => {
  const r = validateCandidate({ ...app, additional: "<b>hi</b>" });
  if (!r.ok) throw new Error();
  const c = { ...r.value, position: "Store Assistant" };
  it("business email has reference, secure CV note and escapes HTML", () => {
    const e = businessEmail(c, makeRef("application", 124), "https://x/admin", true, "Londis - Bath Lane");
    expect(e.subject).toBe("New Career Application - Store Assistant (APP-000124)");
    expect(e.text).toContain("sign-in required");
    expect(e.html).not.toContain("<b>hi</b>");
  });
  it("applicant email uses fixed wording", () => {
    const e = applicantEmail(c, "APP-000124", "Londis - Bath Lane");
    expect(e.subject).toBe("Thank you for your application");
    expect(e.text).toContain("Hi John,");
    expect(e.text).not.toContain("<b>");
  });
});

describe("admin validation", () => {
  it("status, notes and interview date", () => {
    expect(validateCandidateUpdate({ status: "shortlisted" }).ok).toBe(true);
    expect(validateCandidateUpdate({ status: "deleted" }).ok).toBe(false);
    expect(validateCandidateUpdate({ interviewAt: "2026-12-10T14:30" }).ok).toBe(true);
    expect(validateCandidateUpdate({ interviewAt: "next week" }).ok).toBe(false);
  });
  it("vacancies", () => {
    const v = {
      title: "Night Assistant",
      employmentTypes: ["Part-time", "Temporary", "Bogus"],
      location: "Bath Lane, Leicester",
      duties: ["Tills"],
      status: "interest",
    };
    const r = validateVacancy(v);
    expect(r.ok && r.value.employment).toBe("Part-time, Temporary");
    expect(r.ok && r.value.status).toBe("interest");
    expect(validateVacancy({ ...v, employmentTypes: [] }).ok).toBe(false);
    expect(validateVacancy({ ...v, title: "" }).ok).toBe(false);
    expect(validateVacancy({ ...v, location: "Mars" }).ok).toBe(false);
  });
});
