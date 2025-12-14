import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { S3Client } from "https://deno.land/x/s3_lite_client@0.7.0/mod.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.80.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Starting S3 upload process');
    
    // Verify authentication
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      throw new Error('Unauthorized: No authorization header provided');
    }

    // Create Supabase client with user's token to verify authentication
    const supabaseAuth = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    // Verify the user is authenticated
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser();

    if (authError || !user) {
      console.error('Authentication failed:', authError?.message);
      throw new Error('Unauthorized: Invalid or missing authentication token');
    }

    console.log(`Authenticated user: ${user.id}`);
    
    const formData = await req.formData();
    const file = formData.get('file') as File;
    const folder = (formData.get('folder') as string) || 'videos';
    const userId = formData.get('userId') as string;

    if (!file) {
      throw new Error('No file provided');
    }

    if (!userId) {
      throw new Error('User ID is required');
    }

    // Verify the userId matches the authenticated user
    if (user.id !== userId) {
      console.error(`User ID mismatch: authenticated=${user.id}, provided=${userId}`);
      throw new Error('Unauthorized: User ID mismatch');
    }

    console.log(`Uploading file: ${file.name}, size: ${file.size}, type: ${file.type} for user: ${userId}`);

    // Get username from profiles table
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('username')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    const username = profile.username;
    console.log(`Username: ${username}`);

    const region = Deno.env.get('AWS_REGION')!;
    const bucketName = Deno.env.get('AWS_S3_BUCKET_NAME')!;
    const endpoint = region.includes('us-east-1') 
      ? 's3.amazonaws.com' 
      : `s3.${region}.amazonaws.com`;
    
    console.log(`S3 Configuration - Bucket: ${bucketName}, Region: ${region}, Endpoint: ${endpoint}`);

    const s3Client = new S3Client({
      endPoint: endpoint,
      port: 443,
      useSSL: true,
      region: region,
      accessKey: Deno.env.get('AWS_ACCESS_KEY_ID')!,
      secretKey: Deno.env.get('AWS_SECRET_ACCESS_KEY')!,
      bucket: bucketName,
    });

    // Generate unique filename organized by username/folder structure
    const timestamp = Date.now();
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const key = `${username}/${folder}/${timestamp}_${sanitizedName}`;

    // Convert file to ArrayBuffer
    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);

    console.log(`Uploading to S3: ${key}`);

    await s3Client.putObject(key, uint8Array, {
      metadata: {
        'Content-Type': file.type,
      },
    });

    // Use CloudFront URL if configured, otherwise use direct S3 URL
    const cloudFrontUrl = Deno.env.get('AWS_CLOUDFRONT_URL');
    const fileUrl = cloudFrontUrl && cloudFrontUrl !== '1234'
      ? `https://${cloudFrontUrl}/${key}`
      : `https://${bucketName}.s3.${region}.amazonaws.com/${key}`;
    
    console.log(`File uploaded successfully: ${fileUrl}`);

    return new Response(
      JSON.stringify({ url: fileUrl, key }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error uploading to S3:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    const errorDetails = {
      error: errorMessage,
      hint: 'Check AWS IAM permissions: s3:PutObject and s3:PutObjectAcl are required',
      bucket: Deno.env.get('AWS_S3_BUCKET_NAME'),
      region: Deno.env.get('AWS_REGION')
    };
    console.error('Error details:', errorDetails);
    return new Response(
      JSON.stringify(errorDetails),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
