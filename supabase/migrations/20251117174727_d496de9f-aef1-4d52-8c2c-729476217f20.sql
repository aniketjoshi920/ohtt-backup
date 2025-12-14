-- Add approval status to videos table
DO $$ BEGIN
  CREATE TYPE approval_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE public.videos 
ADD COLUMN IF NOT EXISTS approval_status approval_status DEFAULT 'pending';

-- Update existing videos to approved
UPDATE public.videos 
SET approval_status = 'approved' 
WHERE approval_status IS NULL;

-- Add RLS policy for admins to update approval status
CREATE POLICY "Admins can update video approval status"
ON public.videos
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_roles.user_id = auth.uid() 
    AND user_roles.role = 'admin'::app_role
  )
);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_videos_approval_status ON public.videos(approval_status);

-- Update the existing "Videos are viewable by everyone" policy to only show approved videos to non-admins
DROP POLICY IF EXISTS "Videos are viewable by everyone" ON public.videos;

CREATE POLICY "Approved videos are viewable by everyone"
ON public.videos
FOR SELECT
USING (
  approval_status = 'approved'
  OR EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_roles.user_id = auth.uid() 
    AND user_roles.role = 'admin'::app_role
  )
  OR uploader_id = auth.uid()
);