export function liveConfig(env = process.env) {
  if (
    !env.ROM_SUPABASE_URL ||
    !env.ROM_SUPABASE_ANON_KEY ||
    env.ROM_DEMO_MODE === "1"
  )
    return null;
  try {
    const url = new URL(env.ROM_SUPABASE_URL);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      return null;
    return { url: url.origin, key: env.ROM_SUPABASE_ANON_KEY };
  } catch {
    return null;
  }
}

export async function supabaseRequest(
  config,
  path,
  token,
  options = {},
  request = fetch,
) {
  const response = await request(config.url + path, {
    ...options,
    headers: {
      apikey: config.key,
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...options.headers,
    },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return null;
  if (response.status === 204) return true;
  return response.json();
}

export async function authenticate(config, email, password, request = fetch) {
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password ||
    email.length > 320 ||
    password.length > 1024
  )
    return null;
  const result = await supabaseRequest(
    config,
    "/auth/v1/token?grant_type=password",
    null,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password }),
    },
    request,
  );
  if (
    !result ||
    typeof result.access_token !== "string" ||
    !Number.isFinite(result.expires_in) ||
    result.expires_in <= 0
  )
    return null;
  return { token: result.access_token, ttl: Math.min(result.expires_in, 3600) };
}

export async function loadStaff(config, token, request = fetch) {
  if (!token) return null;
  const user = await supabaseRequest(
    config,
    "/auth/v1/user",
    token,
    {},
    request,
  );
  if (!user?.id) return null;
  const rows = await supabaseRequest(
    config,
    "/rest/v1/rop_staff_memberships?select=location_id,role,rop_staff_locations(id,name)&user_id=eq." +
      encodeURIComponent(user.id),
    token,
    {},
    request,
  );
  if (!Array.isArray(rows)) return null;
  const memberships = rows.filter(
    (row) =>
      ["manager", "kitchen"].includes(row.role) &&
      typeof row.location_id === "string" &&
      row.rop_staff_locations?.id === row.location_id &&
      typeof row.rop_staff_locations.name === "string",
  );
  if (!memberships.length) return null;
  return {
    id: user.id,
    name: user.email ?? "Staff",
    memberships: memberships.map((row) => ({
      id: row.location_id,
      name: row.rop_staff_locations.name,
      role: row.role,
    })),
    locations: memberships.map((row) => row.location_id),
    live: true,
  };
}
