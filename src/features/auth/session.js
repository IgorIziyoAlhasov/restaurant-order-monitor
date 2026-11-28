import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { demoStaff } from "./policy";
import { liveConfig, authenticate, loadStaff } from "./supabase";

const name = "rom_session";
const liveName = "rom_live_session";
const ttl = 8 * 60 * 60;
const sessions = (globalThis.__romDemoSessions ??= new Map());

export function demoEnabled() {
  return process.env.ROM_DEMO_MODE === "1";
}

export async function currentStaff() {
  if (!demoEnabled()) {
    const config = liveConfig();
    if (!config) return null;
    try {
      const key = (await cookies()).get(liveName)?.value;
      const session = sessions.get(key);
      if (!session?.providerToken || session.expires <= Date.now()) {
        sessions.delete(key);
        return null;
      }
      return await loadStaff(config, session.providerToken);
    } catch {
      return null;
    }
  }
  const token = (await cookies()).get(name)?.value;
  const session = sessions.get(token);
  if (!session || session.expires <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return demoStaff.find((staff) => staff.id === session.id) ?? null;
}

export async function signInLive(email, password) {
  const config = liveConfig();
  if (!config) return false;
  try {
    const session = await authenticate(config, email, password);
    if (!session || !(await loadStaff(config, session.token))) return false;
    await signOut();
    const key = randomBytes(32).toString("hex");
    for (const [key, previous] of sessions) {
      if (previous.expires <= Date.now()) sessions.delete(key);
    }
    sessions.set(key, {
      providerToken: session.token,
      expires: Date.now() + session.ttl * 1000,
    });
    (await cookies()).set(liveName, key, {
      httpOnly: true,
      sameSite: "strict",
      secure:
        process.env.NODE_ENV === "production" ||
        process.env.ROM_SECURE_COOKIES === "1",
      path: "/",
      maxAge: session.ttl,
    });
    return true;
  } catch {
    return false;
  }
}

export async function signIn(id) {
  if (!demoEnabled() || !demoStaff.some((staff) => staff.id === id))
    return false;
  await signOut();
  const token = randomBytes(32).toString("hex");
  for (const [key, session] of sessions) {
    if (session.expires <= Date.now()) sessions.delete(key);
  }
  sessions.set(token, { id, expires: Date.now() + ttl * 1000 });
  (await cookies()).set(name, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.ROM_SECURE_COOKIES === "1",
    path: "/",
    maxAge: ttl,
  });
  return true;
}

export async function signOut() {
  const jar = await cookies();
  sessions.delete(jar.get(name)?.value);
  sessions.delete(jar.get(liveName)?.value);
  jar.delete(name);
  jar.delete(liveName);
}
