import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/Layout";
import { AudioPlayer } from "@/components/AudioPlayer";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Eye, Calendar } from "lucide-react";

interface Audio {
  id: string;
  title: string;
  description: string;
  audio_url: string;
  thumbnail_url: string;
  duration: number;
  view_count: number;
  is_premium: boolean;
  created_at: string;
  categories: { name: string } | null;
}

export default function Listen() {
  const { id } = useParams<{ id: string }>();
  const [audio, setAudio] = useState<Audio | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      fetchAudio();
      incrementViewCount();
    }
  }, [id]);

  const fetchAudio = async () => {
    const { data, error } = await supabase
      .from("audios")
      .select("*, categories(name)")
      .eq("id", id)
      .maybeSingle();

    if (!error && data) {
      setAudio(data);
    }
    setLoading(false);
  };

  const incrementViewCount = async () => {
    await supabase.rpc("increment_audio_view_count", { audio_id: id });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  if (loading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-2xl mx-auto animate-pulse">
            <div className="aspect-square bg-muted rounded-lg mb-4" />
            <div className="h-8 bg-muted rounded mb-2" />
            <div className="h-4 bg-muted rounded w-1/2" />
          </div>
        </div>
      </Layout>
    );
  }

  if (!audio) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Card className="p-8 text-center max-w-md mx-auto">
            <p className="text-muted-foreground">Audio not found</p>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <AudioPlayer
          audioUrl={audio.audio_url}
          title={audio.title}
          thumbnailUrl={audio.thumbnail_url}
        />

        <Card className="max-w-2xl mx-auto mt-6">
          <CardContent className="p-6">
            <div className="flex items-center gap-4 mb-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Eye className="h-4 w-4" />
                {audio.view_count} plays
              </div>
              <div className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {formatDate(audio.created_at)}
              </div>
              {audio.categories && (
                <Badge variant="secondary">{audio.categories.name}</Badge>
              )}
              {audio.is_premium && (
                <Badge className="bg-gradient-hero">Premium</Badge>
              )}
            </div>

            {audio.description && (
              <div>
                <h3 className="font-semibold mb-2">Description</h3>
                <p className="text-muted-foreground whitespace-pre-wrap">
                  {audio.description}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}