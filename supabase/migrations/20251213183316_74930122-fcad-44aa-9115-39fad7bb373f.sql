-- Create notifications table for tracking new content uploads
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('new_video', 'new_audio')),
  content_id UUID NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users can view their own notifications
CREATE POLICY "Users can view their own notifications"
ON public.notifications
FOR SELECT
USING (auth.uid() = user_id);

-- Users can update their own notifications (mark as read)
CREATE POLICY "Users can update their own notifications"
ON public.notifications
FOR UPDATE
USING (auth.uid() = user_id);

-- System can insert notifications (via trigger)
CREATE POLICY "Allow insert for authenticated users"
ON public.notifications
FOR INSERT
WITH CHECK (true);

-- Create function to notify all users when new content is approved
CREATE OR REPLACE FUNCTION public.notify_on_content_approval()
RETURNS TRIGGER AS $$
DECLARE
  content_title TEXT;
  uploader_name TEXT;
  user_record RECORD;
BEGIN
  -- Only trigger when status changes to approved
  IF NEW.approval_status = 'approved' AND (OLD.approval_status IS NULL OR OLD.approval_status != 'approved') THEN
    -- Get uploader name
    SELECT username INTO uploader_name FROM public.profiles WHERE id = NEW.uploader_id;
    
    -- Get content title
    content_title := NEW.title;
    
    -- Insert notification for all users except the uploader
    FOR user_record IN SELECT id FROM public.profiles WHERE id != NEW.uploader_id LOOP
      INSERT INTO public.notifications (user_id, type, content_id, title, message)
      VALUES (
        user_record.id,
        CASE WHEN TG_TABLE_NAME = 'videos' THEN 'new_video' ELSE 'new_audio' END,
        NEW.id,
        content_title,
        COALESCE(uploader_name, 'Someone') || ' uploaded a new ' || 
        CASE WHEN TG_TABLE_NAME = 'videos' THEN 'video' ELSE 'audio' END || 
        '. Click to ' || CASE WHEN TG_TABLE_NAME = 'videos' THEN 'watch' ELSE 'listen' END || ' now!'
      );
    END LOOP;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create triggers for videos and audios
CREATE TRIGGER notify_on_video_approval
AFTER UPDATE ON public.videos
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_content_approval();

CREATE TRIGGER notify_on_audio_approval
AFTER UPDATE ON public.audios
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_content_approval();