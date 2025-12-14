import { useEffect, useState } from "react";
import { Layout } from "@/components/Layout";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, Eye, Video as VideoIcon, TrendingUp } from "lucide-react";

interface VideoStats {
  id: string;
  title: string;
  view_count: number;
  thumbnail_url: string;
}

export default function Analytics() {
  const [videos, setVideos] = useState<VideoStats[]>([]);
  const [totalViews, setTotalViews] = useState(0);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      fetchAnalytics();
    }
  }, [user]);

  const fetchAnalytics = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("videos")
      .select("id, title, view_count, thumbnail_url")
      .eq("uploader_id", user.id)
      .order("view_count", { ascending: false });

    if (!error && data) {
      setVideos(data);
      setTotalViews(data.reduce((sum, video) => sum + video.view_count, 0));
    }
    setLoading(false);
  };

  const stats = [
    {
      title: "Total Videos",
      value: videos.length,
      icon: VideoIcon,
      gradient: "from-blue-500 to-cyan-500",
    },
    {
      title: "Total Views",
      value: totalViews,
      icon: Eye,
      gradient: "from-purple-500 to-pink-500",
    },
    {
      title: "Avg Views per Video",
      value: videos.length > 0 ? Math.round(totalViews / videos.length) : 0,
      icon: TrendingUp,
      gradient: "from-green-500 to-emerald-500",
    },
  ];

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="h-10 w-10 rounded-lg bg-gradient-hero flex items-center justify-center">
            <BarChart3 className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Analytics Dashboard</h1>
            <p className="text-muted-foreground">Track your video performance</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {stats.map((stat) => (
            <Card key={stat.title} className="border-border overflow-hidden">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">{stat.title}</p>
                    <p className="text-3xl font-bold">{stat.value}</p>
                  </div>
                  <div
                    className={`h-12 w-12 rounded-lg bg-gradient-to-br ${stat.gradient} flex items-center justify-center`}
                  >
                    <stat.icon className="h-6 w-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="border-border">
          <CardHeader>
            <CardTitle>Video Performance</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-20 bg-muted animate-pulse rounded" />
                ))}
              </div>
            ) : videos.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No videos uploaded yet. Upload your first video to see analytics!
              </p>
            ) : (
              <div className="space-y-4">
                {videos.map((video) => (
                  <div
                    key={video.id}
                    className="flex items-center gap-4 p-4 rounded-lg border border-border hover:border-primary/50 transition-colors"
                  >
                    <div className="h-16 w-24 bg-gradient-card rounded overflow-hidden shrink-0">
                      {video.thumbnail_url ? (
                        <img
                          src={video.thumbnail_url}
                          alt={video.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <VideoIcon className="h-6 w-6 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold truncate">{video.title}</h3>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                        <Eye className="h-4 w-4" />
                        {video.view_count} views
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
