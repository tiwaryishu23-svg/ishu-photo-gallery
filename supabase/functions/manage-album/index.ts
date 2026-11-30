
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
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  try {
    const token = req.headers.get("Authorization") || "";

    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: token } } }
    );

    const { data: userData, error: authError } =
      await userClient.auth.getUser();

    if (authError || !userData.user)
      return json({ error: "Unauthorized" }, 401);

    const { data: admin } = await sb
      .from("admins")
      .select("user_id")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (!admin) return json({ error: "Admin access required" }, 403);

    const { action, album_id, name, password } = await req.json();

    if (!album_id || !action)
      return json({ error: "Missing fields" }, 400);

    if (action === "rename") {
      if (typeof name !== "string" || !name.trim())
        return json({ error: "Name required" }, 400);

      const { error } = await sb.from("albums")
        .update({ name: name.trim() })
        .eq("id", album_id);

      if (error) throw error;
      return json({ success: true });
    }

    if (action === "password") {
      if (typeof password !== "string" || password.length < 6)
        return json({ error: "Password must be 6+ characters" }, 400);

      const hash = await bcrypt.hash(password, 10);

      const { error } = await sb.from("albums")
        .update({ password_hash: hash })
        .eq("id", album_id);

      if (error) throw error;
      return json({ success: true });
    }

    if (action === "delete") {
      const { data: photos, error: photoError } = await sb
        .from("album_photos")
        .select("storage_path")
        .eq("album_id", album_id);

      if (photoError) throw photoError;

      const paths = (photos || []).map((p: any) => p.storage_path);

      if (paths.length) {
        const { error: storageError } = await sb.storage
          .from("gallery-private")
          .remove(paths);

        if (storageError) throw storageError;
      }

      const { error } = await sb.from("albums")
        .delete()
        .eq("id", album_id);

      if (error) throw error;
      return json({ success: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: String(e?.message || e) }, 500);
  }
});

