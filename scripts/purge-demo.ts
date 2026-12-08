import { PrismaClient, Prisma } from "@prisma/client";
import { DEFAULT_SCORING_WEIGHTS } from "../src/lib/scoring/engine";

const prisma = new PrismaClient();

async function main() {
  const orgs = await prisma.organization.findMany();
  for (const org of orgs) {
    // Delete all demo records
    await prisma.$transaction([
      prisma.interview.deleteMany({ where: { organizationId: org.id, isDemo: true } }),
      prisma.commsQueue.deleteMany({ where: { organizationId: org.id, isDemo: true } }),
      prisma.notification.deleteMany({ where: { organizationId: org.id, isDemo: true } }),
      prisma.analyticsEvent.deleteMany({ where: { organizationId: org.id, isDemo: true } }),
      prisma.report.deleteMany({ where: { organizationId: org.id, isDemo: true } }),
      prisma.application.deleteMany({ where: { organizationId: org.id, isDemo: true } }),
      prisma.resume.deleteMany({ where: { organizationId: org.id, isDemo: true } }),
      prisma.candidate.deleteMany({ where: { organizationId: org.id, isDemo: true } }),
      prisma.job.deleteMany({ where: { organizationId: org.id, isDemo: true } }),
    ]);

    await prisma.organization.update({
      where: { id: org.id },
      data: {
        name: "TalentAI Enterprise",
        settingsJson: {
          defaultWeights: DEFAULT_SCORING_WEIGHTS,
          maxFileBytes: 10 * 1024 * 1024,
          allowedExtensions: [".pdf", ".docx", ".txt", ".png", ".jpg", ".jpeg"],
          dataRetentionDays: 365,
          autoSendAcknowledgment: false,
          highMatchThreshold: 85,
          demoModeEnabled: false,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  const emailRenames: Array<[string, string]> = [
    ["admin@talentai.demo", "admin@talentai.io"],
    ["hr@talentai.demo", "hr@talentai.io"],
    ["recruiter@talentai.demo", "recruiter@talentai.io"],
    ["viewer@talentai.demo", "viewer@talentai.io"],
  ];

  for (const [oldEmail, newEmail] of emailRenames) {
    const existing = await prisma.user.findUnique({ where: { email: oldEmail } });
    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { email: newEmail },
      });
    }
  }

  // Remove any E2E test artifacts
  await prisma.resume.deleteMany({ where: { candidate: { email: "jordan.tester@e2e.example" } } });
  await prisma.candidate.deleteMany({ where: { email: "jordan.tester@e2e.example" } });
  await prisma.notification.deleteMany({ where: { message: { contains: "Jordan Tester" } } });

  const remainingJobs = await prisma.job.count();
  const remainingCandidates = await prisma.candidate.count();
  const remainingResumes = await prisma.resume.count();
  const remainingApps = await prisma.application.count();
  console.log(
    `Demo purge complete. Remaining records -> Jobs: ${remainingJobs}, Candidates: ${remainingCandidates}, Resumes: ${remainingResumes}, Applications: ${remainingApps}`
  );
}

main()
  .catch((err) => {
    console.error("Failed to purge demo records:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
