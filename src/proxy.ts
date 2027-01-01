import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const URL_NAME = "NEXT_PUBLIC_SUPABASE_URL", KEY_NAME = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";

/**
 * Renews the session before a signed-in request is answered. This is the only place on the server that does it,
 * because a refresh token works once. It does not decide who may see what: every route checks that itself.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env[URL_NAME], key = process.env[KEY_NAME];
  if (!url || !key || !request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return response;
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // Keeps shared caches from storing one person's session for another
        Object.entries(headers ?? {}).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });
  // Nothing may run between creating the client and this call
  await supabase.auth.getClaims();
  return response;
}

export const config = { matcher: ["/api/developers", "/api/profile", "/api/open-posts", "/api/projects/:path*"] };
