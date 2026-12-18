import { ApiHttpError } from "./ApiHttpError";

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
    throw new ApiHttpError(401, "Session expired");
  }

  if(response.status === 403) {
    throw new ApiHttpError(403, "Permission denied");
  }

  if(!response.ok) {
    throw new ApiHttpError(
      response.status,
      "Unable to load admin summary"
    )
  }

  const data = (await response.json()) as AdminSummary;

  return data
}
