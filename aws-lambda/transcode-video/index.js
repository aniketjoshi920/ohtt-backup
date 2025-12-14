/**
 * AWS Lambda Function for Video Transcoding with FFmpeg
 * 
 * SETUP INSTRUCTIONS:
 * 
 * 1. Create Lambda Function:
 *    - Runtime: Node.js 20.x
 *    - Memory: 2048 MB
 *    - Timeout: 5 minutes (300 seconds)
 *    - Ephemeral storage: 2048 MB
 * 
 * 2. Add FFmpeg Layer:
 *    - Go to Lambda -> Layers -> Add layer
 *    - Choose "Specify an ARN"
 *    - ARN: arn:aws:lambda:us-east-1:446751646399:layer:ffmpeg:5
 *    - (Replace us-east-1 with your region if different)
 * 
 * 3. Environment Variables (set in Lambda configuration):
 *    - AWS_REGION (already available)
 *    - AWS_S3_BUCKET_NAME
 *    - AWS_CLOUDFRONT_URL (optional)
 *    - SUPABASE_URL (your Supabase project URL)
 *    - SUPABASE_SERVICE_ROLE_KEY (for updating videos table)
 * 
 * 4. IAM Permissions (attach to Lambda execution role):
 *    - S3: s3:GetObject, s3:PutObject
 *    - SQS: sqs:ReceiveMessage, sqs:DeleteMessage, sqs:GetQueueAttributes
 *    - CloudWatch: logs:CreateLogGroup, logs:CreateLogStream, logs:PutLogEvents
 * 
 * 5. SQS Trigger:
 *    - Create SQS queue (Standard or FIFO)
 *    - Add SQS as trigger for this Lambda
 *    - Batch size: 1 (process one video at a time)
 * 
 * 6. Deploy this code to Lambda
 */

const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { createClient } = require('@supabase/supabase-js');
const { spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');

// Quality configurations
const QUALITY_CONFIGS = {
  '1080': { resolution: '1920:1080', bitrate: '4000k', suffix: '1080p' },
  '720': { resolution: '1280:720', bitrate: '2000k', suffix: '720p' },
  '480': { resolution: '854:480', bitrate: '1000k', suffix: '480p' },
  '360': { resolution: '640:360', bitrate: '600k', suffix: '360p' },
};

const s3Client = new S3Client({ region: process.env.AWS_REGION });

exports.handler = async (event) => {
  console.log('Lambda triggered:', JSON.stringify(event, null, 2));

  try {
    // Parse SQS message
    const record = event.Records[0];
    const message = JSON.parse(record.body);
    const { videoId, s3Key, userId } = message;

    // Get configuration from environment variables
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucketName = process.env.AWS_S3_BUCKET_NAME;
    const cloudFrontUrl = process.env.AWS_CLOUDFRONT_URL;

    console.log(`Processing video ${videoId} from S3 key: ${s3Key}`);

    // Initialize Supabase client
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Download input video from S3
    const inputPath = `/tmp/input_${Date.now()}.mp4`;
    await downloadFromS3(bucketName, s3Key, inputPath);

    console.log('Video downloaded, starting transcoding...');

    const qualityUrls = {};

    // Process each quality
    for (const [quality, config] of Object.entries(QUALITY_CONFIGS)) {
      console.log(`Processing ${config.suffix}...`);

      const outputPath = `/tmp/output_${quality}_${Date.now()}.mp4`;

      try {
        // Run FFmpeg
        await runFFmpeg(inputPath, outputPath, config);

        // Upload to S3
        const baseKey = s3Key.replace(/\.[^/.]+$/, ''); // Remove extension
        const outputKey = `${baseKey}_${config.suffix}.mp4`;
        await uploadToS3(bucketName, outputKey, outputPath);

        // Generate URL
        const url = cloudFrontUrl
          ? `${cloudFrontUrl}/${outputKey}`
          : `https://${bucketName}.s3.amazonaws.com/${outputKey}`;

        qualityUrls[quality] = url;

        // Clean up output file
        await fs.unlink(outputPath);

        console.log(`Successfully processed ${config.suffix}: ${url}`);
      } catch (error) {
        console.error(`Failed to process ${config.suffix}:`, error);
        // Continue with other qualities
      }
    }

    // Clean up input file
    await fs.unlink(inputPath);

    // Update Supabase with quality URLs
    const { error: updateError } = await supabase
      .from('videos')
      .update({ quality_urls: qualityUrls })
      .eq('id', videoId);

    if (updateError) {
      console.error('Error updating Supabase:', updateError);
      throw updateError;
    }

    console.log('Video processing completed successfully');

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        videoId,
        qualityUrls,
      }),
    };
  } catch (error) {
    console.error('Error processing video:', error);
    throw error; // Let Lambda retry
  }
};

async function downloadFromS3(bucket, key, outputPath) {
  const command = new GetObjectCommand({ Bucket: bucket, Key: key });
  const response = await s3Client.send(command);
  const stream = response.Body;
  const chunks = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  await fs.writeFile(outputPath, Buffer.concat(chunks));
}

async function uploadToS3(bucket, key, filePath) {
  const fileContent = await fs.readFile(filePath);
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: fileContent,
    ContentType: 'video/mp4',
    CacheControl: 'max-age=31536000',
  });

  await s3Client.send(command);
}

function runFFmpeg(inputPath, outputPath, config) {
  return new Promise((resolve, reject) => {
    const args = [
      '-i', inputPath,
      '-vf', `scale=${config.resolution}:force_original_aspect_ratio=decrease,pad=${config.resolution}:(ow-iw)/2:(oh-ih)/2`,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '23',
      '-b:v', config.bitrate,
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      '-y',
      outputPath,
    ];

    console.log('Running FFmpeg:', args.join(' '));

    const ffmpeg = spawn('ffmpeg', args);

    let stderr = '';

    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
      // Log progress periodically
      if (data.toString().includes('time=')) {
        console.log(data.toString().trim());
      }
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        console.error('FFmpeg stderr:', stderr);
        reject(new Error(`FFmpeg exited with code ${code}`));
      }
    });

    ffmpeg.on('error', (error) => {
      reject(error);
    });
  });
}
