import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/rbac";
import { intakeResumeUpload } from "@/services/resume.service";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "RECRUITER");
  if (!auth.ok) return auth.response;

  try {
    const formData = await req.formData();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);
    const singleFile = formData.get("file");
    if (singleFile instanceof File) {
      files.push(singleFile);
    }

    if (files.length === 0) {
      return NextResponse.json(
        { error: "At least one resume file is required." },
        { status: 400 }
      );
    }

    const jobDbId = (formData.get("jobId") as string | null) || null;
    const candidateEmail = (formData.get("candidateEmail") as string | null) || null;
    const candidateName = (formData.get("candidateName") as string | null) || null;
    const sourceChannel = (formData.get("sourceChannel") as string | null) || "MANUAL_UPLOAD";
    const recruiterOwner = (formData.get("recruiterOwner") as string | null) || auth.user.email;

    const results = [];
    for (const file of files) {
      try {
        const arrayBuf = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        const res = await intakeResumeUpload({
          organizationId: auth.user.organizationId,
          actor: {
            userId: auth.user.userId,
            name: auth.user.name,
            email: auth.user.email,
          },
          jobDbId: jobDbId && jobDbId !== "UNASSIGNED" ? jobDbId : null,
          filename: file.name,
          mimeType: file.type || "application/octet-stream",
          buffer,
          candidateEmail: files.length === 1 ? candidateEmail : null,
          candidateName: files.length === 1 ? candidateName : null,
          sourceChannel,
          recruiterOwner,
        });
        results.push({
          filename: file.name,
          ok: true,
          duplicateSkipped: res.duplicateSkipped,
          applicationId: res.application.id,
          applicationCode: res.application.applicationId,
          resumeId: "resume" in res && res.resume ? res.resume.id : res.application.resumeId,
          duplicateStatus: res.application.duplicateStatus,
          message: "message" in res ? res.message : "Queued for extraction & deterministic scoring",
        });
      } catch (fileErr) {
        results.push({
          filename: file.name,
          ok: false,
          error: fileErr instanceof Error ? fileErr.message : "Upload failed",
        });
      }
    }

    const anyOk = results.some((r) => r.ok);
    return NextResponse.json(
      { results },
      { status: anyOk ? 201 : 400 }
    );
  } catch (err) {
    console.error("Resume upload error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Resume upload failed." },
      { status: 500 }
    );
  }
}
