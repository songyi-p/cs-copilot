import { auth } from "@/utils/auth";
import { listAgents } from "@/app/api/_server/ticket-service";
import { DemoLogin } from "@/components/auth/DemoLogin";
import { Dashboard } from "@/components/dashboard/Dashboard";

export default async function Home() {
  const session = await auth();

  if (!session?.user.agentId) {
    try {
      return <DemoLogin agents={await listAgents()} />;
    } catch (error) {
      console.error("Failed to load demo agents", error);
      return <DemoLogin agents={[]} agentsLoadFailed />;
    }
  }

  return (
    <Dashboard
      currentAgent={{
        agentId: session.user.agentId,
        name: session.user.name ?? "데모 상담사",
        role: session.user.role,
      }}
    />
  );
}
