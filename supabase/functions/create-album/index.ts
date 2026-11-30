
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import bcrypt from "https://esm.sh/bcryptjs@2.4.3";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (data: any, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const supabaseAdmin = () =>
  createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

async function isAdmin(req: Request, sb: any) {
  const token = req.headers.get("Authorization") || "";

  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: token } } }
  );

  const { data: { user }, error } = await userClient.auth.getUser();

  if (error || !user) return false;

  const { data } = await sb
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  return !!data;
}

const slugify = (s: string) =>
  s.toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "album";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: cors });

  if (req.method !== "POST")
    return json({ error: "POST required" }, 405);

  try {
    const sb = supabaseAdmin();

    if (!await isAdmin(req, sb))
      return json({ error: "Unauthorized" }, 401);

    const { name, password } = await req.json();

    if (!name?.trim() || !password || password.length < 6)
      return json({ error: "Name and password (6+ chars) required" }, 400);

    let slug = slugify(name);
    const suffix = crypto.randomUUID().slice(0, 6);

    const { data: existing } = await sb
      .from("albums")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();

    if (existing) slug += `-${suffix}`;

    const hash = await bcrypt.hash(password, 10);

    const { data, error } = await sb
      .from("albums")
      .insert({
        name: name.trim(),
        slug,
        password_hash: hash,
      })
      .select("id,slug")
      .single();

    if (error) throw error;

    return json({
      album_id: data.id,
      slug: data.slug,
    });

  } catch (e) {
    return json({ error: String(e?.message || e) }, 500);
  }
});

