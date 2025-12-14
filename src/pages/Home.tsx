import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Play, Clock, Eye, Bell, Search, Music, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";

interface Video {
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

interface Category {
  id: string;
  name: string;
  slug: string;
}

export default function Home() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [audios, setAudios] = useState<Audio[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [videosRes, audiosRes, categoriesRes] = await Promise.all([
      supabase
        .from("videos")
        .select("*, categories(name)")
        .eq("approval_status", "approved")
        .order("created_at", { ascending: false }),
      supabase
        .from("audios")
        .select("*, categories(name)")
        .eq("approval_status", "approved")
        .order("created_at", { ascending: false }),
      supabase.from("categories").select("*").order("name"),
    ]);

    if (!videosRes.error && videosRes.data) setVideos(videosRes.data);
    if (!audiosRes.error && audiosRes.data) setAudios(audiosRes.data);
    if (!categoriesRes.error && categoriesRes.data) setCategories(categoriesRes.data);
    setLoading(false);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const trendingVideos = videos.slice(0, 6);
  const videoStories = videos.slice(0, 9);
  const audioStories = audios.slice(0, 6);

  return (
    <Layout>
      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <h1 className="text-2xl font-bold bg-gradient-hero bg-clip-text text-transparent">OHTT</h1>
            <div className="flex items-center gap-3">
              <Link to="/notifications">
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
                  <Bell className="h-5 w-5" />
                </Button>
              </Link>
              <Link to="/search">
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
                  <Search className="h-5 w-5" />
                </Button>
              </Link>
            </div>
          </div>
        </header>

        <div className="container mx-auto px-4 py-6 space-y-8">
          {/* Trending Section */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-foreground">Trending</h2>
              <Link
                to="/videos"
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                See All <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            {loading ? (
              <div className="flex gap-4 overflow-hidden">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="min-w-[280px] aspect-[4/5] bg-muted rounded-lg animate-pulse" />
                ))}
              </div>
            ) : (
              <Carousel className="w-full">
                <CarouselContent className="-ml-4">
                  {trendingVideos.map((video) => (
                    <CarouselItem key={video.id} className="pl-4 basis-[280px] md:basis-[320px]">
                      <Link to={`/watch/${video.id}`}>
                        <Card className="overflow-hidden group border-0 bg-transparent">
                          <div className="relative aspect-[4/5] rounded-lg overflow-hidden bg-gradient-card">
                            {video.thumbnail_url ? (
                              <img
                                src={video.thumbnail_url}
                                alt={video.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-secondary">
                                <Play className="h-12 w-12 text-muted-foreground" />
                              </div>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent" />
                            <div className="absolute bottom-0 left-0 right-0 p-4">
                              <h3 className="font-semibold text-foreground line-clamp-2 mb-1">{video.title}</h3>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Eye className="h-3 w-3" />
                                {video.view_count} views
                              </div>
                            </div>
                            {video.is_premium && (
                              <Badge className="absolute top-3 right-3 bg-gradient-hero text-primary-foreground">
                                Premium
                              </Badge>
                            )}
                          </div>
                        </Card>
                      </Link>
                    </CarouselItem>
                  ))}
                </CarouselContent>
                <CarouselPrevious className="hidden md:flex -left-4" />
                <CarouselNext className="hidden md:flex -right-4" />
              </Carousel>
            )}
          </section>

          {/* Audio Stories Section */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-foreground">Audio Stories</h2>
              <Link
                to="/audios"
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                See All <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-3 gap-2 md:gap-4">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="aspect-square bg-muted rounded-md animate-pulse" />
                ))}
              </div>
            ) : audioStories.length === 0 ? (
              <Card className="p-6 text-center bg-secondary/50">
                <Music className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-muted-foreground text-sm">No audio stories yet</p>
              </Card>
            ) : (
              <div className="grid grid-cols-3 gap-2 md:gap-4">
                {audioStories.map((audio) => (
                  <Link key={audio.id} to={`/listen/${audio.id}`}>
                    <div className="relative aspect-square rounded-md overflow-hidden group bg-secondary">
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
                      <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      <div className="absolute bottom-0 left-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <p className="text-xs font-medium text-foreground line-clamp-2">{audio.title}</p>
                      </div>
                      {audio.duration && (
                        <div className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm px-1.5 py-0.5 rounded text-[10px] text-foreground">
                          {formatDuration(audio.duration)}
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Video Stories Section */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-foreground">Video Stories</h2>
              <Link
                to="/videos"
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                See All <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-3 gap-2 md:gap-4">
                {[...Array(9)].map((_, i) => (
                  <div key={i} className="aspect-square bg-muted rounded-md animate-pulse" />
                ))}
              </div>
            ) : videoStories.length === 0 ? (
              <Card className="p-6 text-center bg-secondary/50">
                <Play className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-muted-foreground text-sm">No video stories yet</p>
              </Card>
            ) : (
              <div className="grid grid-cols-3 gap-2 md:gap-4">
                {videoStories.map((video) => (
                  <Link key={video.id} to={`/watch/${video.id}`}>
                    <div className="relative aspect-square rounded-md overflow-hidden group bg-secondary">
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
                      <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                      <div className="absolute bottom-0 left-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <p className="text-xs font-medium text-foreground line-clamp-2">{video.title}</p>
                      </div>
                      {video.duration && (
                        <div className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm px-1.5 py-0.5 rounded text-[10px] text-foreground">
                          {formatDuration(video.duration)}
                        </div>
                      )}
                      {video.is_premium && (
                        <Badge className="absolute top-2 left-2 bg-gradient-hero text-primary-foreground text-[10px] px-1.5 py-0.5">
                          Premium
                        </Badge>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Genres Section */}
          <section className="pb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-foreground">Genres</h2>
            </div>

            {loading ? (
              <div className="flex flex-wrap gap-2">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-10 w-24 bg-muted rounded-full animate-pulse" />
                ))}
              </div>
            ) : categories.length === 0 ? (
              <p className="text-muted-foreground text-sm">No genres available</p>
            ) : (
              <div className="flex flex-wrap gap-2 md:gap-3">
                {categories.map((category) => (
                  <Link key={category.id} to={`/categories/${category.slug}`}>
                    <Badge
                      variant="secondary"
                      className="px-4 py-2 text-sm font-medium hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
                    >
                      {category.name}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </Layout>
  );
}
