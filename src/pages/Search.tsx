import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Play, Music, Search as SearchIcon, ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface Video {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  duration: number;
  view_count: number;
  is_premium: boolean;
}

interface Audio {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  duration: number;
  view_count: number;
  is_premium: boolean;
}

export default function Search() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [videos, setVideos] = useState<Video[]>([]);
  const [audios, setAudios] = useState<Audio[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("all");

  useEffect(() => {
    if (query.length >= 2) {
      const debounce = setTimeout(() => {
        searchContent();
      }, 300);
      return () => clearTimeout(debounce);
    } else {
      setVideos([]);
      setAudios([]);
    }
  }, [query]);

  const searchContent = async () => {
    setLoading(true);
    const [videosRes, audiosRes] = await Promise.all([
      supabase
        .from("videos")
        .select("*")
        .eq("approval_status", "approved")
        .ilike("title", `%${query}%`)
        .limit(20),
      supabase
        .from("audios")
        .select("*")
        .eq("approval_status", "approved")
        .ilike("title", `%${query}%`)
        .limit(20),
    ]);

    if (!videosRes.error && videosRes.data) setVideos(videosRes.data);
    if (!audiosRes.error && audiosRes.data) setAudios(audiosRes.data);
    setLoading(false);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const filteredVideos = activeTab === "all" || activeTab === "videos" ? videos : [];
  const filteredAudios = activeTab === "all" || activeTab === "audios" ? audios : [];

  return (
    <Layout>
      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="relative flex-1">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search videos and audios..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-10 bg-secondary border-0"
                  autoFocus
                />
              </div>
            </div>
          </div>
        </header>

        <div className="container mx-auto px-4 py-6">
          {query.length >= 2 && (
            <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="all">
                  All ({videos.length + audios.length})
                </TabsTrigger>
                <TabsTrigger value="videos">
                  Videos ({videos.length})
                </TabsTrigger>
                <TabsTrigger value="audios">
                  Audios ({audios.length})
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="aspect-square bg-muted rounded-lg animate-pulse" />
              ))}
            </div>
          ) : query.length < 2 ? (
            <div className="text-center py-20">
              <SearchIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">Start typing to search...</p>
            </div>
          ) : filteredVideos.length === 0 && filteredAudios.length === 0 ? (
            <div className="text-center py-20">
              <SearchIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No results found for "{query}"</p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Videos Results */}
              {filteredVideos.length > 0 && (
                <section>
                  <h2 className="text-lg font-semibold mb-4 text-foreground">Videos</h2>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {filteredVideos.map((video) => (
                      <Link key={video.id} to={`/watch/${video.id}`}>
                        <Card className="overflow-hidden group border-0 bg-transparent">
                          <div className="relative aspect-square rounded-lg overflow-hidden bg-secondary">
                            {video.thumbnail_url ? (
                              <img
                                src={video.thumbnail_url}
                                alt={video.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <Play className="h-8 w-8 text-muted-foreground" />
                              </div>
                            )}
                            {video.duration && (
                              <div className="absolute bottom-2 right-2 bg-background/80 backdrop-blur-sm px-1.5 py-0.5 rounded text-xs text-foreground">
                                {formatDuration(video.duration)}
                              </div>
                            )}
                            {video.is_premium && (
                              <Badge className="absolute top-2 left-2 bg-gradient-hero text-primary-foreground text-xs">
                                Premium
                              </Badge>
                            )}
                          </div>
                          <div className="p-2">
                            <p className="text-sm font-medium text-foreground line-clamp-2">{video.title}</p>
                          </div>
                        </Card>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {/* Audio Results */}
              {filteredAudios.length > 0 && (
                <section>
                  <h2 className="text-lg font-semibold mb-4 text-foreground">Audios</h2>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {filteredAudios.map((audio) => (
                      <Link key={audio.id} to={`/listen/${audio.id}`}>
                        <Card className="overflow-hidden group border-0 bg-transparent">
                          <div className="relative aspect-square rounded-lg overflow-hidden bg-secondary">
                            {audio.thumbnail_url ? (
                              <img
                                src={audio.thumbnail_url}
                                alt={audio.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <Music className="h-8 w-8 text-muted-foreground" />
                              </div>
                            )}
                            {audio.duration && (
                              <div className="absolute bottom-2 right-2 bg-background/80 backdrop-blur-sm px-1.5 py-0.5 rounded text-xs text-foreground">
                                {formatDuration(audio.duration)}
                              </div>
                            )}
                            {audio.is_premium && (
                              <Badge className="absolute top-2 left-2 bg-gradient-hero text-primary-foreground text-xs">
                                Premium
                              </Badge>
                            )}
                          </div>
                          <div className="p-2">
                            <p className="text-sm font-medium text-foreground line-clamp-2">{audio.title}</p>
                          </div>
                        </Card>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
