import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { SQSClient, SendMessageCommand } from "https://esm.sh/@aws-sdk/client-sqs@3.470.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("Triggering transcode job...");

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
    const { videoId, s3Key, userId } = await req.json();

    if (!videoId || !s3Key || !userId) {
      throw new Error("Missing required fields: videoId, s3Key, or userId");
    }

    console.log(`Triggering transcode for video ${videoId}, S3 key: ${s3Key}`);

    // Initialize SQS client
    const sqsClient = new SQSClient({
      region: Deno.env.get("AWS_REGION")!,
      credentials: {
        accessKeyId: Deno.env.get("AWS_ACCESS_KEY_ID")!,
        secretAccessKey: Deno.env.get("AWS_SECRET_ACCESS_KEY")!,
      },
    });

    // Send simplified message to SQS (Lambda gets config from env vars)
    const message = {
      videoId,
      s3Key,
      userId,
      timestamp: new Date().toISOString(),
    };

    const command = new SendMessageCommand({
      QueueUrl: Deno.env.get("AWS_SQS_QUEUE_URL")!,
      MessageBody: JSON.stringify(message),
    });

    const response = await sqsClient.send(command);

    console.log("Transcode job queued successfully:", response.MessageId);

    return new Response(
      JSON.stringify({
        success: true,
        status: "queued",
        messageId: response.MessageId,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error triggering transcode job:", error);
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
