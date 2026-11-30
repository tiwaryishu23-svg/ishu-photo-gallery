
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

    const { album_id, upload_token, filename, file_base64 } = await req.json();

    if (!album_id || !upload_token || !filename || !file_base64)
      return json({ error: "Missing fields" }, 400);

    const { data: album, error: albumError } = await sb
      .from("albums")
      .select("id,upload_token_hash")
      .eq("id", album_id)
      .single();

    if (albumError || !album)
      return json({ error: "Album not found" }, 404);

    const { default: bcrypt } = await import("https://esm.sh/bcryptjs@2.4.3");

    const valid = await bcrypt.compare(
      upload_token,
      album.upload_token_hash || ""
    );

    if (!valid)
      return json({ error: "Invalid upload token" }, 403);

    const bytes = Uint8Array.from(atob(file_base64), c => c.charCodeAt(0));

    if (bytes.length > 10 * 1024 * 1024)
      return json({ error: "File too large (10MB max)" }, 413);

    const ext = filename.split(".").pop()?.replace(/[^a-z0-9]/gi, "") || "jpg";
    const path = `${album_id}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await sb.storage
      .from("gallery-private")
      .upload(path, bytes, {
        contentType: "image/jpeg",
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { error: dbError } = await sb
      .from("album_photos")
      .insert({
        album_id,
        storage_path: path,
        original_name: filename,
      });

    if (dbError) {
      await sb.storage.from("gallery-private").remove([path]);
      throw dbError;
    }

    return json({ success: true, path });
  } catch (e) {
    return json({ error: String(e?.message || e) }, 500);
  }
});

