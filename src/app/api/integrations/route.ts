import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { decryptSecrets, maskSecret } from "@/lib/security/encryption";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const configs = await prisma.integrationConfig.findMany({
    where: { organizationId: auth.user.organizationId },
    orderBy: { provider: "asc" },
  });

  // Never expose raw secrets in API responses
  const safeConfigs = configs.map((c) => {
    const decrypted = decryptSecrets(c.encryptedSecrets);
    const secretHints: Record<string, string> = {};
    for (const [k, v] of Object.entries(decrypted)) {
      secretHints[k] = maskSecret(v);
    }
    // Also reflect env-var presence for Anthropic and N8N without exposing values
    const hasEnvAnthropic = c.provider === "ANTHROPIC" && Boolean(process.env.ANTHROPIC_API_KEY);
    const hasEnvN8n =
      c.provider === "N8N" &&
      Boolean(process.env.N8N_BASE_URL && process.env.N8N_WEBHOOK_API_KEY);

    return {
      id: c.id,
      provider: c.provider,
      displayName: c.displayName,
      category: c.category,
      status: c.status,
      enabled: c.enabled,
      configJson: c.configJson,
      hasSecrets: Object.keys(decrypted).length > 0 || hasEnvAnthropic || hasEnvN8n,
      secretHints,
      lastTestedAt: c.lastTestedAt,
      lastError: c.lastError,
      updatedAt: c.updatedAt,
    };
  });

  return NextResponse.json({ integrations: safeConfigs });
}
