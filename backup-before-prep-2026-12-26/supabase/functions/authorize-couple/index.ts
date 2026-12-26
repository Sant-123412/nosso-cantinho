import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

const members = {
  ingrid: { displayName: "Ingrid", memberSlot: 1 },
  murilo: { displayName: "Murilo", memberSlot: 2 },
} as const;

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function equalSecret(left: string, right: string) {
  const encoder = new TextEncoder();
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  return difference === 0;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply(405, { error: "Método não permitido." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const coupleId = Deno.env.get("COUPLE_ID");
  const sharedPassword = Deno.env.get("COUPLE_SHARED_PASSWORD");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !coupleId || !sharedPassword) {
    return reply(503, { error: "A função de acesso ainda não está configurada." });
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply(401, { error: "Sessão anônima ausente." });

  const anonymousClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: authData, error: authError } = await anonymousClient.auth.getUser();
  if (authError || !authData.user?.is_anonymous) return reply(401, { error: "Sessão de acesso inválida." });

  let input: { username?: unknown; password?: unknown };
  try {
    input = await request.json();
  } catch {
    return reply(400, { error: "Dados inválidos." });
  }
  const username = typeof input.username === "string" ? input.username.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (username.length > 32 || password.length > 256) return reply(401, { error: "Usuário ou senha incorretos." });
  const member = members[username as keyof typeof members];

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const clientIp = request.headers.get("cf-connecting-ip")
    || request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || authData.user.id;
  const rateKey = await sha256(`${sharedPassword}:${clientIp}`);
  const { data: attemptAllowed, error: rateError } = await serviceClient.rpc("consume_couple_login_attempt", { target_key_hash: rateKey });
  if (rateError) return reply(503, { error: "Não foi possível validar o acesso agora." });
  if (!attemptAllowed) return reply(429, { error: "Muitas tentativas. Aguarde 15 minutos e tente novamente." });

  if (!member || !equalSecret(password, sharedPassword)) return reply(401, { error: "Usuário ou senha incorretos." });

  const { error: accessError } = await serviceClient.from("couple_access").upsert({
    auth_user_id: authData.user.id,
    couple_id: coupleId,
    member_slot: member.memberSlot,
    display_name: member.displayName,
  }, { onConflict: "auth_user_id" });
  if (accessError) return reply(500, { error: "Não foi possível liberar este aparelho para o espaço." });

  return reply(200, { displayName: member.displayName });
});
