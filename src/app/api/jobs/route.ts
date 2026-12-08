import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { createAndAnalyzeJob } from "@/services/job.service";

const CreateJobSchema = z.object({
  jobId: z.string().optional(),
  title: z.string().min(2),
  department: z.string().min(2),
  hiringManager: z.string().min(2),
  location: z.string().min(2),
  employmentType: z.string().default("Full-time"),
  description: z.string().min(20),
  responsibilities: z.array(z.string()).default([]),
  mandatorySkills: z.array(z.string()).default([]),
  preferredSkills: z.array(z.string()).default([]),
  minExperienceYears: z.number().min(0).default(0),
  experienceDomain: z.string().optional(),
  educationRequirements: z
    .object({
      min_level: z.string().nullable().optional(),
      fields: z.array(z.string()).optional(),
      equivalent_experience_allowed: z.boolean().optional(),
    })
    .optional(),
  requiredCertifications: z.array(z.string()).default([]),
  optionalRequirements: z.array(z.string()).default([]),
  applicationDeadline: z.string().nullable().optional(),
  weights: z
    .object({
      required_skills: z.number().min(0).max(100).optional(),
      preferred_skills: z.number().min(0).max(100).optional(),
      relevant_experience: z.number().min(0).max(100).optional(),
      projects: z.number().min(0).max(100).optional(),
      certifications: z.number().min(0).max(100).optional(),
      qualifications: z.number().min(0).max(100).optional(),
    })
    .optional(),
  recruiterOwner: z.string().optional(),
  status: z.enum(["ACTIVE", "DRAFT", "PAUSED", "CLOSED", "ARCHIVED"]).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.trim();
  const mode = searchParams.get("mode"); // "demo" | "production" | "all"

  const where: Record<string, unknown> = {
    organizationId: auth.user.organizationId,
    jobId: { not: "JOB-UNASSIGNED" },
  };
  if (status && status !== "ALL") where.status = status;
  if (mode === "demo") where.isDemo = true;
  if (mode === "production") where.isDemo = false;
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { department: { contains: search, mode: "insensitive" } },
      { jobId: { contains: search, mode: "insensitive" } },
      { location: { contains: search, mode: "insensitive" } },
    ];
  }

  const jobs = await prisma.job.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: { applications: true, interviews: true },
      },
    },
  });

  return NextResponse.json({ jobs });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = CreateJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid job payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await createAndAnalyzeJob({
      organizationId: auth.user.organizationId,
      actor: {
        userId: auth.user.userId,
        name: auth.user.name,
        email: auth.user.email,
      },
      input: parsed.data,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("Create job error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create job." },
      { status: 500 }
    );
  }
}
