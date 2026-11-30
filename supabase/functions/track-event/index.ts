
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

    const { album_id, event_type, visitor_name } = await req.json();

    const allowed = ["visit", "unlock", "download"];

    if (!album_id || !allowed.includes(event_type))
      return json({ error: "Invalid event" }, 400);

    const { data: album } = await sb
      .from("albums")
      .select("id")
      .eq("id", album_id)
      .maybeSingle();

    if (!album)
      return json({ error: "Album not found" }, 404);

    const name =
      typeof visitor_name === "string"
        ? visitor_name.trim().slice(0, 100)
        : null;

    const { error } = await sb.from("album_events").insert({
      album_id,
      event_type,
      visitor_name: name || null,
    });

    if (error) throw error;

    return json({ success: true });
  } catch (e) {
    return json({ error: String(e?.message || e) }, 500);
  }
});

