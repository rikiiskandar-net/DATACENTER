import "server-only";

type VercelHealthState = "connected" | "not_configured" | "unavailable";

type VercelDeployment = {
  state: string;
  url?: string;
  createdAt?: number;
  created?: number;
  meta?: {
    githubCommitRef?: string;
    githubCommitSha?: string;
  };
};

export type VercelHealth = {
  state: VercelHealthState;
  projectName: string | null;
  latestProduction: {
    state: string;
    url: string | null;
    createdAt: number | null;
    branch: string | null;
    commit: string | null;
  } | null;
  recentProductionCount: number | null;
};

async function vercelGet<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`https://api.vercel.com${path}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(6_000),
  });

  if (!response.ok) {
    throw new Error(`Vercel API request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function getVercelHealth(): Promise<VercelHealth> {
  const token = process.env.VERCEL_TOKEN;
  const teamId = process.env.VERCEL_TEAM_ID;
  const projectId = process.env.VERCEL_PROJECT_ID;

  if (!token || !teamId || !projectId) {
    return {
      state: "not_configured",
      projectName: null,
      latestProduction: null,
      recentProductionCount: null,
    };
  }

  try {
    const teamQuery = `teamId=${encodeURIComponent(teamId)}`;
    const [project, deployments] = await Promise.all([
      vercelGet<{ name?: string }>(
        `/v9/projects/${encodeURIComponent(projectId)}?${teamQuery}`,
        token,
      ),
      vercelGet<{ deployments?: VercelDeployment[] }>(
        `/v6/deployments?projectId=${encodeURIComponent(projectId)}&target=production&limit=5&${teamQuery}`,
        token,
      ),
    ]);

    const recent = Array.isArray(deployments.deployments) ? deployments.deployments : [];
    const latest = recent[0];

    return {
      state: "connected",
      projectName: project.name ?? "DATACENTER",
      latestProduction: latest
        ? {
            state: latest.state || "UNKNOWN",
            url: latest.url ? `https://${latest.url.replace(/^https?:\/\//, "")}` : null,
            createdAt: typeof (latest.createdAt ?? latest.created) === "number" ? (latest.createdAt ?? latest.created)! : null,
            branch: latest.meta?.githubCommitRef ?? null,
            commit: latest.meta?.githubCommitSha?.slice(0, 12) ?? null,
          }
        : null,
      recentProductionCount: recent.length,
    };
  } catch {
    return {
      state: "unavailable",
      projectName: null,
      latestProduction: null,
      recentProductionCount: null,
    };
  }
}
