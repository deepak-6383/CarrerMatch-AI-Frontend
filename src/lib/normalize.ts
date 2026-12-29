/**
 * Fill in defaults for AI-extracted data.
 *
 * The OpenAPI schema marks fields that have backend defaults as optional (the same schema
 * describes request bodies). The backend normally sends them all, but these helpers make
 * the UI safe even for older or partial records.
 */
import type { JobDescriptionData, ResumeData } from '../api/types'

const list = <T>(value: T[] | null | undefined): T[] => value ?? []
const text = (value: string | null | undefined): string | null => value ?? null

export function normalizeResume(data: ResumeData) {
  return {
    contact: {
      full_name: text(data.contact?.full_name),
      email: text(data.contact?.email),
      phone: text(data.contact?.phone),
      location: text(data.contact?.location),
      links: list(data.contact?.links),
    },
    summary: text(data.summary),
    skills: { technical: list(data.skills?.technical), soft: list(data.skills?.soft) },
    experience: list(data.experience).map((role) => ({
      job_title: text(role.job_title),
      company: text(role.company),
      location: text(role.location),
      start_date: text(role.start_date),
      end_date: text(role.end_date),
      highlights: list(role.highlights),
    })),
    education: list(data.education).map((item) => ({
      degree: text(item.degree),
      field_of_study: text(item.field_of_study),
      institution: text(item.institution),
      start_date: text(item.start_date),
      end_date: text(item.end_date),
      grade: text(item.grade),
    })),
    projects: list(data.projects).map((project) => ({
      name: text(project.name),
      description: text(project.description),
      technologies: list(project.technologies),
    })),
    certifications: list(data.certifications).map((cert) => ({
      name: text(cert.name),
      issuer: text(cert.issuer),
      date: text(cert.date),
    })),
  }
}

export type NormalizedResume = ReturnType<typeof normalizeResume>

export function normalizeJob(data: JobDescriptionData) {
  return {
    location: text(data.location),
    experience: {
      min_years: data.experience?.min_years ?? null,
      max_years: data.experience?.max_years ?? null,
      description: text(data.experience?.description),
    },
    mandatory_skills: list(data.mandatory_skills),
    preferred_skills: list(data.preferred_skills),
    education_requirements: list(data.education_requirements),
    responsibilities: list(data.responsibilities),
    technical_qualifications: list(data.technical_qualifications),
  }
}

export type NormalizedJob = ReturnType<typeof normalizeJob>
