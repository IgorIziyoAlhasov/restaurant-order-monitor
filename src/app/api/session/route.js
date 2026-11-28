import { signIn, signInLive, signOut } from "../../../features/auth/session";

export async function POST(request) {
  if (
    request.headers.get("origin") !==
    new URL(request.url).protocol + "//" + request.headers.get("host")
  )
    return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  const success = body?.id
    ? await signIn(body.id)
    : await signInLive(body?.email, body?.password);
  return new Response(null, { status: success ? 204 : 403 });
}

export async function DELETE(request) {
  if (
    request.headers.get("origin") !==
    new URL(request.url).protocol + "//" + request.headers.get("host")
  )
    return new Response(null, { status: 403 });
  await signOut();
  return new Response(null, { status: 204 });
}
