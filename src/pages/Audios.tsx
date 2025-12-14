import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Music, Clock, Eye } from "lucide-react";
import { Link } from "react-router-dom";

interface Audio {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  duration: number;
  view_count: number;
  is_premium: boolean;
  created_at: string;
  categories: { name: string } | null;
}

export default function Audios() {
  const [audios, setAudios] = useState<Audio[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAudios();
  }, []);

  const fetchAudios = async () => {
    const { data, error } = await supabase
      .from("audios")
      .select("*, categories(name)")
      .eq("approval_status", "approved")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setAudios(data);
    }
    setLoading(false);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">Trending Audios</h1>
          <p className="text-muted-foreground">Discover the latest MP3 tracks from creators</p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <Card key={i} className="overflow-hidden animate-pulse">
                <div className="aspect-square bg-muted" />
                <CardContent className="p-4">
                  <div className="h-4 bg-muted rounded mb-2" />
                  <div className="h-3 bg-muted rounded w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : audios.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">No audios yet. Be the first to upload!</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {audios.map((audio) => (
              <Link key={audio.id} to={`/listen/${audio.id}`}>
                <Card className="overflow-hidden group hover:shadow-glow transition-all duration-300 cursor-pointer border-border hover:border-primary/50">
                  <div className="relative aspect-square bg-gradient-card overflow-hidden">
                    {audio.thumbnail_url ? (
                      <img
                        src={audio.thumbnail_url}
                        alt={audio.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
                        <Music className="h-16 w-16 text-primary/50" />
                      </div>
                    )}
                    {audio.duration && (
                      <div className="absolute bottom-2 right-2 bg-background/90 backdrop-blur-sm px-2 py-1 rounded text-xs flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDuration(audio.duration)}
                      </div>
                    )}
                    {audio.is_premium && (
                      <Badge className="absolute top-2 right-2 bg-gradient-hero">
                        Premium
                      </Badge>
                    )}
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-semibold line-clamp-2 mb-1 group-hover:text-primary transition-colors">
                      {audio.title}
                    </h3>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        {audio.view_count}
                      </div>
                      {audio.categories && (
                        <Badge variant="secondary" className="text-xs">
                          {audio.categories.name}
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}