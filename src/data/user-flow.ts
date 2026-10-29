import type { NextpressContext } from "../config";
import { NextpressFetchError } from "./posts";

interface LoginParams {
  user_login: string | FormDataEntryValue | null;
  user_password: string | FormDataEntryValue | null;
  remember: string | boolean | FormDataEntryValue | null;
}

interface ResetParams {
  key: string | null;
  login: string | null;
  password: FormDataEntryValue | null;
}

interface RegisterParams {
  username: FormDataEntryValue | null;
  email: FormDataEntryValue | null;
  password: FormDataEntryValue | null;
}

interface GetMetaResponse {
  metaValue: any;
  success: boolean;
}

export function createUserFlowApi(ctx: NextpressContext) {
  const { apiUrl } = ctx;

  async function request(path: string, init: RequestInit) {
    const url = `${apiUrl}/wp-json/nextpress/${path}`;
    const response = await fetch(url, {
      next: { tags: ["users"] },
      cache: "no-store",
      credentials: "include",
      ...init,
    });

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    return response.json();
  }

  const jsonInit = (method: string, body: unknown): RequestInit => ({
    method,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });

  return {
    logout: () => request("logout", { method: "GET" }),
    postLogin: (params: LoginParams) => request("login", jsonInit("POST", params)),
    requestPasswordReset: (email: FormDataEntryValue | null) =>
      request("request-reset", jsonInit("POST", { email })),
    resetPassword: (params: ResetParams) =>
      request("reset-password", jsonInit("POST", params)),
    registerUser: (params: RegisterParams) =>
      request("register", jsonInit("POST", params)),
    getMeta: (userId: number, metaKey: string): Promise<GetMetaResponse> =>
      request(`get-meta/${userId}/${metaKey}`, { method: "GET" }),
    saveMeta: (userId: number, metaKey: string, metaValue: any) =>
      request("save-meta", jsonInit("POST", { userId, metaKey, metaValue })),
  };
}
