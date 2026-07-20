import { getCloudAccount } from "@/lib/data/gateways";
import { DeployWizard } from "@/components/deploy-wizard";

export default async function DeployPage() {
  const account = await getCloudAccount("render");

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Deploy a gateway</h1>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        Spin up your own kiro-gateway in your own free Render account. We never
        store your Kiro or AWS credentials — only an encrypted Render API token
        so we can manage the gateway for you.
      </p>
      <div className="mt-6">
        <DeployWizard
          initiallyConnected={Boolean(account)}
          accountLabel={account?.account_label ?? null}
        />
      </div>
    </div>
  );
}
