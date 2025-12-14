import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { Resend } from "https://esm.sh/resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotificationRequest {
  userId: string;
  videoId: string;
  videoTitle: string;
  notificationType: "uploaded" | "reviewed" | "approved" | "rejected" | "live";
  rejectionReason?: string;
}

const getEmailTemplate = (type: string, data: NotificationRequest) => {
  const templates = {
    uploaded: {
      subject: `Video Upload Successful - ${data.videoTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #333;">Video Uploaded Successfully!</h1>
          <p>Hi there,</p>
          <p>Your video "<strong>${data.videoTitle}</strong>" has been successfully uploaded to our platform.</p>
          <p>Our team will review your video shortly. You'll receive another email once the review is complete.</p>
          <p style="color: #666; font-size: 14px; margin-top: 30px;">
            Thank you for contributing to our community!<br>
            The Video Platform Team
          </p>
        </div>
      `,
    },
    reviewed: {
      subject: `Video Under Review - ${data.videoTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #333;">Video Under Review</h1>
          <p>Hi there,</p>
          <p>Your video "<strong>${data.videoTitle}</strong>" is currently being reviewed by our moderation team.</p>
          <p>We'll notify you once the review is complete.</p>
          <p style="color: #666; font-size: 14px; margin-top: 30px;">
            The Video Platform Team
          </p>
        </div>
      `,
    },
    approved: {
      subject: `✅ Video Approved - ${data.videoTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #22c55e;">🎉 Video Approved!</h1>
          <p>Hi there,</p>
          <p>Great news! Your video "<strong>${data.videoTitle}</strong>" has been approved and is now live on our platform.</p>
          <p>Your content is now available for viewers to watch and enjoy.</p>
          <div style="margin: 30px 0;">
            <a href="${Deno.env.get("VITE_SUPABASE_URL")}/watch/${data.videoId}" 
               style="background-color: #22c55e; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              View Your Video
            </a>
          </div>
          <p style="color: #666; font-size: 14px; margin-top: 30px;">
            Congratulations!<br>
            The Video Platform Team
          </p>
        </div>
      `,
    },
    rejected: {
      subject: `❌ Video Rejected - ${data.videoTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #ef4444;">Video Not Approved</h1>
          <p>Hi there,</p>
          <p>Unfortunately, your video "<strong>${data.videoTitle}</strong>" was not approved for publication.</p>
          ${data.rejectionReason ? `
            <div style="background-color: #fee2e2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0;">
              <strong>Reason:</strong> ${data.rejectionReason}
            </div>
          ` : ""}
          <p>Please review our content guidelines and feel free to submit a new video that meets our standards.</p>
          <p style="color: #666; font-size: 14px; margin-top: 30px;">
            The Video Platform Team
          </p>
        </div>
      `,
    },
    live: {
      subject: `🔴 Video Now Live - ${data.videoTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #3b82f6;">🔴 Your Video is Live!</h1>
          <p>Hi there,</p>
          <p>Your video "<strong>${data.videoTitle}</strong>" is now live and available to all viewers on our platform.</p>
          <p>Share it with your audience and start getting views!</p>
          <div style="margin: 30px 0;">
            <a href="${Deno.env.get("VITE_SUPABASE_URL")}/watch/${data.videoId}" 
               style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              Watch Now
            </a>
          </div>
          <p style="color: #666; font-size: 14px; margin-top: 30px;">
            Good luck with your content!<br>
            The Video Platform Team
          </p>
        </div>
      `,
    },
  };

  return templates[type as keyof typeof templates];
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("Sending video notification...");

    // Get authorization token
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization header");
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Parse request body
    const notificationData: NotificationRequest = await req.json();
    const { userId, videoId, videoTitle, notificationType, rejectionReason } = notificationData;

    if (!userId || !videoId || !videoTitle || !notificationType) {
      throw new Error("Missing required fields: userId, videoId, videoTitle, or notificationType");
    }

    console.log(`Sending ${notificationType} notification for video ${videoId} to user ${userId}`);

    // Get user's email from auth.users
    const { data: { user }, error: userError } = await supabase.auth.admin.getUserById(userId);

    if (userError || !user?.email) {
      throw new Error(`Failed to get user email: ${userError?.message || "User not found"}`);
    }

    // Initialize Resend
    const resend = new Resend(Deno.env.get("RESEND_API_KEY")!);

    // Get email template
    const template = getEmailTemplate(notificationType, notificationData);

    if (!template) {
      throw new Error(`Invalid notification type: ${notificationType}`);
    }

    // Send email
    const emailResponse = await resend.emails.send({
      from: "Video Platform <onboarding@resend.dev>",
      to: [user.email],
      subject: template.subject,
      html: template.html,
    });

    console.log("Email sent successfully:", emailResponse);

    return new Response(
      JSON.stringify({
        success: true,
        response: emailResponse,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error sending notification:", error);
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
