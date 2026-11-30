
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

    const { slug, password } = await req.json();

    if (!slug || !password)
      return json({ error: "Slug and password required" }, 400);

    const { data: album, error } = await sb
      .from("albums")
      .select("id,name,slug,password_hash")
      .eq("slug", slug)
      .single();

    if (error || !album)
      return json({ error: "Album not found" }, 404);

    const valid = await bcrypt.compare(password, album.password_hash);

    if (!valid)
      return json({ error: "Incorrect password" }, 401);

    const { data: photos, error: photoError } = await sb
      .from("album_photos")
      .select("id,storage_path,original_name,created_at")
      .eq("album_id", album.id)
      .order("created_at", { ascending: false });

    if (photoError) throw photoError;

    const signedPhotos = await Promise.all(
      (photos || []).map(async (photo: any) => {
        const { data: signed } = await sb.storage
          .from("gallery-private")
          .createSignedUrl(photo.storage_path, 3600);

        return {
          id: photo.id,
          name: photo.original_name,
          url: signed?.signedUrl || null,
        };
      })
    );

    return json({
      success: true,
      album: {
        id: album.id,
        name: album.name,
        slug: album.slug,
      },
      photos: signedPhotos,
    });
  } catch (e) {
    return json({ error: String(e?.message || e) }, 500);
  }
});

