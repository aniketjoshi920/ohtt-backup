# AWS Lambda Setup for Video Transcoding

This guide walks you through setting up AWS Lambda with FFmpeg for multi-quality video transcoding.

## Prerequisites

- AWS Account with appropriate permissions
- AWS CLI installed and configured
- Node.js 20.x or later

## Step 1: Create IAM Role for Lambda

1. Go to AWS IAM Console → Roles → Create Role
2. Select "Lambda" as the trusted entity
3. Attach these policies:
   - `AmazonS3FullAccess` (or create custom policy with s3:GetObject, s3:PutObject)
   - `AWSLambdaSQSQueueExecutionRole`
   - `CloudWatchLogsFullAccess`

## Step 2: Create SQS Queue

1. Go to AWS SQS Console
2. Click "Create queue"
3. Choose "Standard" queue type
4. Name it: `video-transcode-queue`
5. Keep default settings
6. Click "Create queue"
7. **Copy the Queue URL** - you'll need this for the `AWS_SQS_QUEUE_URL` secret

## Step 3: Create Lambda Function

1. Go to AWS Lambda Console
2. Click "Create function"
3. Choose "Author from scratch"
4. Configuration:
   - **Name**: `video-transcode-lambda`
   - **Runtime**: Node.js 20.x
   - **Architecture**: x86_64
   - **Execution role**: Use the role created in Step 1

5. Click "Create function"

## Step 4: Configure Lambda Settings

### Basic Settings
1. Go to Configuration → General configuration
2. Edit:
   - **Memory**: 2048 MB
   - **Timeout**: 5 minutes (300 seconds)
   - **Ephemeral storage**: 2048 MB

### Environment Variables
1. Go to Configuration → Environment variables
2. Add:
   - `AWS_REGION`: your AWS region (e.g., `us-east-1`)
   - `AWS_S3_BUCKET_NAME`: your S3 bucket name
   - `AWS_CLOUDFRONT_URL`: (Optional) your CloudFront distribution URL
   - `SUPABASE_URL`: your Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY`: your Supabase service role key

## Step 5: Configure S3 Bucket CORS

**CRITICAL**: Your S3 bucket must have CORS configured to allow uploads from your Lovable app.

1. Go to S3 Console → Your bucket
2. Click on "Permissions" tab
3. Scroll to "Cross-origin resource sharing (CORS)"
4. Click "Edit"
5. Paste the following CORS configuration:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "POST", "GET"],
    "AllowedOrigins": ["https://*.lovable.app", "http://localhost:*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

6. Click "Save changes"

## Step 6: Add FFmpeg Layer

1. Go to Configuration → Layers
2. Click "Add a layer"
3. Choose "Specify an ARN"
4. Enter ARN based on your region:
   - **us-east-1**: `arn:aws:lambda:us-east-1:446751646399:layer:ffmpeg:5`
   - **us-west-2**: `arn:aws:lambda:us-west-2:446751646399:layer:ffmpeg:5`
   - **eu-west-1**: `arn:aws:lambda:eu-west-1:446751646399:layer:ffmpeg:5`
   - For other regions, replace the region code accordingly

5. Click "Add"

## Step 7: Deploy Lambda Code

### Option A: Using AWS Console

1. Go to Code tab in Lambda function
2. Delete the default `index.mjs` file
3. Create new file `index.js`
4. Copy code from `aws-lambda/transcode-video/index.js` in this project
5. Create new file `package.json`
6. Copy code from `aws-lambda/transcode-video/package.json`
7. Click "Deploy"

### Option B: Using AWS CLI

```bash
# Navigate to Lambda code directory
cd aws-lambda/transcode-video

# Install dependencies
npm install

# Create deployment package
zip -r function.zip .

# Upload to Lambda
aws lambda update-function-code \
  --function-name video-transcode-lambda \
  --zip-file fileb://function.zip

# Clean up
rm function.zip
```

## Step 8: Add SQS Trigger

1. Go to Configuration → Triggers
2. Click "Add trigger"
3. Select "SQS"
4. Choose the queue created in Step 2
5. Configuration:
   - **Batch size**: 1
   - **Batch window**: 0 seconds
6. Click "Add"

## Step 9: Test the Setup

### Test Event JSON
```json
{
  "Records": [
    {
      "body": "{\"videoId\":\"test-video-id\",\"s3Key\":\"videos/test-user/test-video.mp4\",\"userId\":\"test-user-id\",\"timestamp\":\"2025-01-01T00:00:00.000Z\"}"
    }
  ]
}
```

1. Go to Test tab
2. Create new test event with the JSON above (replace with real values)
3. Click "Test"
4. Check logs in CloudWatch to verify execution

## Step 10: Monitor and Debug

### CloudWatch Logs
- Navigate to Monitor → CloudWatch Logs
- View execution logs and errors
- Check FFmpeg output and processing progress

### Common Issues

**Issue**: FFmpeg not found
- **Solution**: Ensure FFmpeg layer is correctly added and compatible with your region

**Issue**: Timeout errors
- **Solution**: Increase timeout to 5 minutes and memory to 2048 MB or higher

**Issue**: Out of disk space
- **Solution**: Increase ephemeral storage to 2048 MB or 3072 MB

**Issue**: S3 access denied
- **Solution**: Verify IAM role has S3 read/write permissions

**Issue**: S3 upload fails with CORS error
- **Solution**: Configure S3 CORS as described in Step 5

## Cost Estimation

For 1000 video transcodes per month (2-minute videos, 4 qualities each):

- **Lambda**: ~$15-30 (depending on execution time)
- **S3 Storage**: ~$0.50 (for 10GB of videos)
- **Data Transfer**: ~$1-5 (depending on CloudFront usage)
- **SQS**: $0.40 (1000 requests)

**Total**: ~$17-36 per month

## Security Best Practices

1. Use VPC for Lambda if accessing private resources
2. Enable encryption at rest for S3 bucket
3. Use IAM roles with least privilege
4. Rotate Supabase service role key regularly
5. Enable CloudWatch alarms for failed executions

## Scaling Considerations

- **Concurrent executions**: Lambda can handle 1000 concurrent executions by default
- **SQS message visibility**: Adjust if processing takes longer than expected
- **Dead letter queue**: Set up DLQ for failed messages
- **Reserved concurrency**: Configure to limit concurrent executions if needed

## Next Steps

1. Test with a real video upload from your app
2. Monitor CloudWatch logs for the first few transcodes
3. Adjust quality settings in Lambda code if needed
4. Set up CloudWatch alarms for failures
5. Consider adding SNS notifications for completion
