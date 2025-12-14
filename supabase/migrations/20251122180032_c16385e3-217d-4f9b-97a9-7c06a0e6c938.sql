-- Add quality_urls column to store multiple video quality URLs
ALTER TABLE public.videos 
ADD COLUMN quality_urls JSONB DEFAULT '{}'::jsonb;

-- Add comment for documentation
COMMENT ON COLUMN public.videos.quality_urls IS 'Stores URLs for different video qualities. Example: {"1080": "url1", "720": "url2", "480": "url3", "360": "url4"}';

-- Add index for better query performance on quality_urls
CREATE INDEX idx_videos_quality_urls ON public.videos USING gin(quality_urls);