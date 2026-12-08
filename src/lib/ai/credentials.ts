import prisma from "@/lib/db/prisma";
import { decryptSecrets } from "@/lib/security/encryption";

export async function getAnthropicCredentials(organizationId: string): Promise<{
  apiKey?: string;
  model: string;
}> {
  const integration = await prisma.integrationConfig.findUnique({
    where: {
      organizationId_provider: { organizationId, provider: "ANTHROPIC" },
    },
  });

  const cfg = (integration?.configJson || {}) as Record<string, string>;
  const secrets = decryptSecrets(integration?.encryptedSecrets);

  return {
    apiKey: secrets.apiKey || process.env.ANTHROPIC_API_KEY || undefined,
    model: cfg.model || process.env.ANTHROPIC_MODEL || "claude-sonnet-4-20250514",
  };
}
