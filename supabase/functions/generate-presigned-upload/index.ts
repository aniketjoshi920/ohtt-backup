import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { S3Client } from "https://deno.land/x/s3_lite_client@0.7.0/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("Generating presigned upload URL...");

    // Get authorization token
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization header");
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify user authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (authError || !user) {
      throw new Error("Unauthorized");
    }

    // Parse request body
    const { fileName, contentType } = await req.json();

    if (!fileName) {
      throw new Error("Missing required field: fileName");
    }

    console.log(`Generating presigned URL for user ${user.id}, file: ${fileName}`);

    // Initialize S3 client
    const s3Client = new S3Client({
      endPoint: "s3.amazonaws.com",
      port: 443,
      useSSL: true,
      region: Deno.env.get("AWS_REGION")!,
      accessKey: Deno.env.get("AWS_ACCESS_KEY_ID")!,
      secretKey: Deno.env.get("AWS_SECRET_ACCESS_KEY")!,
      bucket: Deno.env.get("AWS_S3_BUCKET_NAME")!,
      pathStyle: false,
    });

    // Generate S3 key
    const timestamp = Date.now();
    const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const s3Key = `videos/${user.id}/${timestamp}_${sanitizedFileName}`;

    // Generate presigned URL (expires in 1 hour)
    const presignedUrl = await s3Client.getPresignedUrl(
      "PUT",
      s3Key,
      {
        expirySeconds: 3600,
        parameters: {
          "Content-Type": contentType || "video/mp4",
        },
      }
    );

    console.log("Presigned URL generated successfully");

    return new Response(
      JSON.stringify({
        success: true,
        uploadUrl: presignedUrl,
        s3Key: s3Key,
        userId: user.id,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error generating presigned URL:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
    return new Response(
      JSON.stringify({
        success: false,
        error: errorMessage,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
