-- Create audios table for MP3 files
CREATE TABLE public.audios (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  audio_url TEXT NOT NULL,
  thumbnail_url TEXT,
  duration INTEGER,
  category_id UUID REFERENCES public.categories(id),
  uploader_id UUID NOT NULL,
  is_premium BOOLEAN DEFAULT false,
  view_count INTEGER DEFAULT 0,
  approval_status approval_status DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.audios ENABLE ROW LEVEL SECURITY;

-- RLS Policies (same pattern as videos)
CREATE POLICY "Approved audios are viewable by everyone" 
ON public.audios 
FOR SELECT 
USING (
  (approval_status = 'approved'::approval_status) 
  OR (EXISTS (SELECT 1 FROM user_roles WHERE user_roles.user_id = auth.uid() AND user_roles.role = 'admin'::app_role))
  OR (uploader_id = auth.uid())
);

CREATE POLICY "Users can create audios" 
ON public.audios 
FOR INSERT 
WITH CHECK (auth.uid() = uploader_id);

CREATE POLICY "Users can update their own audios" 
ON public.audios 
FOR UPDATE 
USING (auth.uid() = uploader_id);

CREATE POLICY "Admins can update audio approval status" 
ON public.audios 
FOR UPDATE 
USING (EXISTS (SELECT 1 FROM user_roles WHERE user_roles.user_id = auth.uid() AND user_roles.role = 'admin'::app_role));

CREATE POLICY "Users can delete their own audios" 
ON public.audios 
FOR DELETE 
USING (auth.uid() = uploader_id);

-- Trigger for updated_at
CREATE TRIGGER update_audios_updated_at
BEFORE UPDATE ON public.audios
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();

-- Function to increment audio view count
CREATE OR REPLACE FUNCTION public.increment_audio_view_count(audio_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.audios
  SET view_count = view_count + 1
  WHERE id = audio_id;
END;
$$;