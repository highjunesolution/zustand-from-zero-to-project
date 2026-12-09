export interface AdminSummary {
  totalEmployees: number;
  reportName: string;
}

export async function getAdminSummaryApi(): Promise<AdminSummary> {
  const response = await fetch("/api/admin/summary", {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  if (response.status === 401) {
    throw new Error("Authentication required");
  }

  if(response.status === 403) {
    throw new Error("Permission denied");
  }

  if(!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  const data = (await response.json()) as AdminSummary;

  return data
}
