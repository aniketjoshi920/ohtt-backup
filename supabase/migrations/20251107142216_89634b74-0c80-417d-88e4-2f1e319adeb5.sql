-- Add function to increment view count
CREATE OR REPLACE FUNCTION increment_view_count(video_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.videos
  SET view_count = view_count + 1
  WHERE id = video_id;
END;
$$;