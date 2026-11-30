import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import bcrypt from "https://esm.sh/bcryptjs@2.4.3";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (data: any, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: cors });

  if (req.method !== "POST")
    return json({ error: "POST required" }, 405);

  try {
    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { name, password } = await req.json();

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof password !== "string" ||
      password.length < 6
    ) {
      return json({ error: "Invalid name or password" }, 400);
    }

    const slug =
      name.trim().toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) +
      "-" +
      crypto.randomUUID().slice(0, 6);

    const uploadToken = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);
    const tokenHash = await bcrypt.hash(uploadToken, 10);

    const { data, error } = await sb
      .from("albums")
      .insert({
        name: name.trim(),
        slug,
        password_hash: passwordHash,
        upload_token_hash: tokenHash,
      })
      .select("id,slug")
      .single();

    if (error) throw error;

    return json({
      album_id: data.id,
      slug: data.slug,
      upload_token: uploadToken,
    });
  } catch (e) {
    return json({ error: String(e?.message || e) }, 500);
  }
});
