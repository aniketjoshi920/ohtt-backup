import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { supabase } from "@/lib/supabase";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, Calendar } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { VideoPlayer } from "@/components/VideoPlayer";

interface Video {
  id: string;
  title: string;
  description: string;
  video_url: string;
  thumbnail_url: string;
  view_count: number;
  is_premium: boolean;
  created_at: string;
  quality_urls: Record<string, string> | null;
  categories: { name: string } | null;
  profiles: { username: string } | null;
}

export default function Watch() {
  const { id } = useParams();
  const [video, setVideo] = useState<Video | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string>("free");
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (id) {
      fetchVideo();
      fetchUserRole();
      incrementViewCount();
    }
  }, [id, user]);

  const fetchVideo = async () => {
    const { data, error } = await supabase
      .from("videos")
      .select("id, title, description, video_url, thumbnail_url, view_count, is_premium, created_at, category_id, uploader_id, quality_urls, categories(name)")
      .eq("id", id)
      .maybeSingle();

    if (!error && data) {
      // Fetch uploader separately
      const { data: profile } = await supabase
        .from("profiles")
        .select("username")
        .eq("id", data.uploader_id || "")
        .maybeSingle();

      let videoData = {
        ...data,
        profiles: profile,
      } as Video;

      // For premium videos, fetch URLs through secure edge function
      if (data.is_premium && user) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            const response = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-premium-video`,
              {
                method: "POST",
                headers: {
                  "Authorization": `Bearer ${session.access_token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ videoId: data.id }),
              }
            );

            if (response.ok) {
              const { video_url, thumbnail_url } = await response.json();
              videoData.video_url = video_url;
              videoData.thumbnail_url = thumbnail_url;
            } else {
              // If edge function fails, clear URLs for premium content
              videoData.video_url = "";
              videoData.thumbnail_url = "";
            }
          }
        } catch (err) {
          console.error("Error fetching premium video URLs:", err);
          videoData.video_url = "";
          videoData.thumbnail_url = "";
        }
      }

      setVideo(videoData);
    }
    setLoading(false);
  };

  const fetchUserRole = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .single();
    if (data) setUserRole(data.role);
  };

  const incrementViewCount = async () => {
    await supabase.rpc("increment_view_count", { video_id: id });
  };


  if (loading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <div className="aspect-video bg-muted animate-pulse rounded-lg" />
        </div>
      </Layout>
    );
  }

  if (!video) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">Video not found</p>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto space-y-6">
          {video.video_url ? (
            <VideoPlayer
              videoUrl={video.video_url}
              thumbnailUrl={video.thumbnail_url}
              title={video.title}
              qualityUrls={video.quality_urls || {}}
            />
          ) : (
            <div className="aspect-video bg-background rounded-lg overflow-hidden border border-border">
              <div className="w-full h-full flex items-center justify-center bg-muted">
                <p className="text-muted-foreground">
                  {video.is_premium ? "Premium subscription required to watch this video" : "Video not available"}
                </p>
              </div>
            </div>
          )}

          <Card className="border-border">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-3">
                    <h1 className="text-2xl font-bold">{video.title}</h1>
                    {video.is_premium && (
                      <Badge className="bg-gradient-hero">Premium</Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-4">
                    <div className="flex items-center gap-1">
                      <Eye className="h-4 w-4" />
                      {video.view_count} views
                    </div>
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {new Date(video.created_at).toLocaleDateString()}
                    </div>
                    {video.categories && (
                      <Badge variant="secondary">{video.categories.name}</Badge>
                    )}
                  </div>

                  {video.profiles && (
                    <p className="text-sm text-muted-foreground mb-4">
                      Uploaded by <span className="text-foreground font-medium">{video.profiles.username}</span>
                    </p>
                  )}

                  {video.description && (
                    <p className="text-muted-foreground">{video.description}</p>
                  )}
                </div>

              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
