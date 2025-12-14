import { useEffect, useState, useRef } from "react";
import { Layout } from "@/components/Layout";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart3,
  Eye,
  Video as VideoIcon,
  TrendingUp,
  User,
  Clock,
  Upload as UploadIcon,
  Music,
} from "lucide-react";
import { useNavigate } from "react-router-dom";


interface VideoStats {
  id: string;
  title: string;
  view_count: number;
  thumbnail_url: string;
  duration: number;
  created_at: string;
}

interface AudioStats {
  id: string;
  title: string;
  view_count: number;
  thumbnail_url: string | null;
  duration: number | null;
  created_at: string;
}

interface Profile {
  username: string;
  avatar_url: string | null;
}

interface Category {
  id: string;
  name: string;
}

export default function Profile() {
  const [videos, setVideos] = useState<VideoStats[]>([]);
  const [audios, setAudios] = useState<AudioStats[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [totalViews, setTotalViews] = useState(0);
  const [totalWatchTime, setTotalWatchTime] = useState(0);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  // Video Upload form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [isPremium, setIsPremium] = useState(false);
  const [duration, setDuration] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [processVideo, setProcessVideo] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [qualityUrls, setQualityUrls] = useState<Record<string, string>>({});

  // Audio Upload form states
  const [audioTitle, setAudioTitle] = useState("");
  const [audioDescription, setAudioDescription] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [audioThumbnailUrl, setAudioThumbnailUrl] = useState("");
  const [audioCategoryId, setAudioCategoryId] = useState("");
  const [isAudioPremium, setIsAudioPremium] = useState(false);
  const [audioDuration, setAudioDuration] = useState("");
  const [audioUploadLoading, setAudioUploadLoading] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingAudioThumbnail, setUploadingAudioThumbnail] = useState(false);


  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      fetchProfile();
      fetchAnalytics();
      fetchAudios();
      fetchCategories();
    }
  }, [user]);

  const fetchProfile = async () => {
    if (!user) return;

    const { data } = await supabase.from("profiles").select("username, avatar_url").eq("id", user.id).single();

    if (data) {
      setProfile(data);
    }
  };

  const fetchAnalytics = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("videos")
      .select("id, title, view_count, thumbnail_url, duration, created_at")
      .eq("uploader_id", user.id)
      .order("view_count", { ascending: false });

    if (!error && data) {
      setVideos(data);
      setTotalViews(data.reduce((sum, video) => sum + video.view_count, 0));

      // Fetch watch time from video_analytics
      const { data: analyticsData } = await supabase
        .from("video_analytics")
        .select("watch_time")
        .in(
          "video_id",
          data.map((v) => v.id),
        );

      if (analyticsData) {
        setTotalWatchTime(analyticsData.reduce((sum, a) => sum + (a.watch_time || 0), 0));
      }
    }
    setLoading(false);
  };

  const fetchAudios = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("audios")
      .select("id, title, view_count, thumbnail_url, duration, created_at")
      .eq("uploader_id", user.id)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setAudios(data);
    }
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
    {
      title: "Total Watch Time",
      value: `${Math.round(totalWatchTime / 60)}m`,
      icon: Clock,
      gradient: "from-orange-500 to-red-500",
    },
  ];

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const fetchCategories = async () => {
    const { data } = await supabase.from("categories").select("*").order("name");
    if (data) setCategories(data);
  };

  const handleFileUpload = async (file: File, folder: string) => {
    if (!user) throw new Error("User not authenticated");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);
    formData.append("userId", user.id);

    const { data, error } = await supabase.functions.invoke("upload-to-s3", {
      body: formData,
    });

    if (error) throw error;
    return data.url;
  };



  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("video/")) {
      toast({
        title: "Invalid file",
        description: "Please upload a video file",
        variant: "destructive",
      });
      return;
    }

    setUploadingVideo(true);
    setProcessingProgress(0);

    try {
      if (processVideo) {
        // Multi-quality processing with Lambda
        toast({
          title: "Uploading video",
          description: "Preparing for multi-quality transcoding...",
        });

        // Step 1: Get presigned upload URL
        const { data: presignedData, error: presignedError } = await supabase.functions.invoke(
          "generate-presigned-upload",
          {
            body: {
              fileName: file.name,
              contentType: file.type || "video/mp4",
            },
          }
        );

        if (presignedError) throw presignedError;

        const { uploadUrl, s3Key, userId } = presignedData;

        // Step 2: Upload directly to S3 using presigned URL
        const uploadResponse = await fetch(uploadUrl, {
          method: "PUT",
          body: file,
          headers: {
            "Content-Type": file.type || "video/mp4",
          },
        });

        if (!uploadResponse.ok) {
          throw new Error(`S3 upload failed: ${uploadResponse.statusText}`);
        }

        // Step 3: Create video record in database (pending transcoding)
        const videoId = crypto.randomUUID();
        const { error: insertError } = await supabase.from("videos").insert({
          id: videoId,
          title: "Processing...",
          video_url: s3Key, // Store S3 key temporarily
          uploader_id: user!.id,
          is_premium: false,
        });

        if (insertError) throw insertError;

        // Step 4: Trigger Lambda transcoding job via SQS
        const { data: triggerData, error: triggerError } = await supabase.functions.invoke(
          "trigger-transcode-job",
          {
            body: {
              videoId,
              s3Key,
              userId,
            },
          }
        );

        if (triggerError) throw triggerError;

        // Step 5: Poll for transcoding completion
        toast({
          title: "Video uploaded",
          description: "Processing multiple quality versions... This may take a few minutes.",
        });

        // Set temporary URL
        setVideoUrl(s3Key);

        // Poll every 10 seconds for up to 5 minutes
        const maxAttempts = 30;
        let attempts = 0;
        const pollInterval = setInterval(async () => {
          attempts++;

          const { data: videoData, error: fetchError } = await supabase
            .from("videos")
            .select("quality_urls, video_url")
            .eq("id", videoId)
            .single();

          if (fetchError) {
            console.error("Error polling video status:", fetchError);
            clearInterval(pollInterval);
            return;
          }

          // Check if transcoding is complete (quality_urls populated)
          if (videoData?.quality_urls && Object.keys(videoData.quality_urls).length > 0) {
            clearInterval(pollInterval);
            setVideoUrl(videoData.video_url);
            setQualityUrls(videoData.quality_urls as Record<string, string>);
            toast({
              title: "Video processing complete",
              description: `All quality versions are ready: ${Object.keys(videoData.quality_urls).join(", ")}p.`,
            });
          } else if (attempts >= maxAttempts) {
            clearInterval(pollInterval);
            toast({
              title: "Processing timeout",
              description: "Video is still processing. Check back later.",
              variant: "destructive",
            });
          }
        }, 10000);
      } else {
        // Regular upload without processing
        const url = await handleFileUpload(file, "videos");
        setVideoUrl(url);
        setQualityUrls({});

        toast({
          title: "Success",
          description: "Video uploaded to S3 successfully",
        });
      }

      // Extract duration
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        setDuration(Math.round(video.duration).toString());
        URL.revokeObjectURL(video.src);
      };
      video.src = URL.createObjectURL(file);

    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploadingVideo(false);
      setProcessingProgress(0);
    }
  };

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file",
        description: "Please upload an image file",
        variant: "destructive",
      });
      return;
    }

    setUploadingThumbnail(true);
    try {
      const url = await handleFileUpload(file, "thumbnails");
      setThumbnailUrl(url);
      toast({
        title: "Success",
        description: "Thumbnail uploaded to S3 successfully",
      });
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploadingThumbnail(false);
    }
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "audio/mpeg" && !file.name.endsWith(".mp3")) {
      toast({
        title: "Invalid file",
        description: "Please upload an MP3 audio file",
        variant: "destructive",
      });
      return;
    }

    setUploadingAudio(true);
    try {
      const url = await handleFileUpload(file, "audios");
      setAudioUrl(url);
      toast({
        title: "Success",
        description: "Audio uploaded successfully",
      });

      // Extract duration
      const audio = document.createElement("audio");
      audio.preload = "metadata";
      audio.onloadedmetadata = () => {
        setAudioDuration(Math.round(audio.duration).toString());
        URL.revokeObjectURL(audio.src);
      };
      audio.src = URL.createObjectURL(file);
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleAudioThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file",
        description: "Please upload an image file",
        variant: "destructive",
      });
      return;
    }

    setUploadingAudioThumbnail(true);
    try {
      const url = await handleFileUpload(file, "thumbnails");
      setAudioThumbnailUrl(url);
      toast({
        title: "Success",
        description: "Thumbnail uploaded successfully",
      });
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploadingAudioThumbnail(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setUploadLoading(true);
    try {
      const { error } = await supabase.from("videos").insert({
        title,
        description,
        video_url: videoUrl,
        thumbnail_url: thumbnailUrl || null,
        category_id: categoryId || null,
        is_premium: isPremium,
        duration: duration ? parseInt(duration) : null,
        uploader_id: user.id,
        quality_urls: qualityUrls,
      });

      if (error) throw error;

      // Send email notification for upload
      try {
        const { data: { session } } = await supabase.auth.getSession();
        await supabase.functions.invoke("send-video-notification", {
          body: {
            userId: user.id,
            videoId: "", // Video ID not available immediately after insert
            videoTitle: title,
            notificationType: "uploaded",
          },
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
          },
        });
      } catch (emailError) {
        console.error("Failed to send email notification:", emailError);
      }

      toast({
        title: "Success!",
        description: "Your video has been uploaded successfully.",
      });

      // Reset form
      setTitle("");
      setDescription("");
      setVideoUrl("");
      setThumbnailUrl("");
      setCategoryId("");
      setIsPremium(false);
      setDuration("");
      setQualityUrls({});
      setProcessVideo(false);

      // Refresh videos list
      fetchAnalytics();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploadLoading(false);
    }
  };

  const handleAudioSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setAudioUploadLoading(true);
    try {
      const { error } = await supabase.from("audios").insert({
        title: audioTitle,
        description: audioDescription,
        audio_url: audioUrl,
        thumbnail_url: audioThumbnailUrl || null,
        category_id: audioCategoryId || null,
        is_premium: isAudioPremium,
        duration: audioDuration ? parseInt(audioDuration) : null,
        uploader_id: user.id,
      });

      if (error) throw error;

      toast({
        title: "Success!",
        description: "Your audio has been uploaded successfully.",
      });

      // Reset form
      setAudioTitle("");
      setAudioDescription("");
      setAudioUrl("");
      setAudioThumbnailUrl("");
      setAudioCategoryId("");
      setIsAudioPremium(false);
      setAudioDuration("");

      // Refresh audios list
      fetchAudios();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setAudioUploadLoading(false);
    }
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center gap-6 mb-8">
          <Avatar className="h-20 w-20">
            <AvatarImage src={profile?.avatar_url || undefined} />
            <AvatarFallback className="bg-gradient-hero text-primary-foreground text-2xl">
              {profile?.username?.[0]?.toUpperCase() || <User className="h-8 w-8" />}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-3xl font-bold">{profile?.username || "Loading..."}</h1>
            <p className="text-muted-foreground">{user?.email}</p>
          </div>
        </div>

        <Tabs defaultValue="analytics" className="space-y-6">
          <TabsList>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="videos">My Videos</TabsTrigger>
            <TabsTrigger value="audios">My Audios</TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
          </TabsList>

          <TabsContent value="analytics" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {stats.map((stat) => (
                <Card key={stat.title} className="border-border overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">{stat.title}</p>
                        <p className="text-2xl font-bold">{stat.value}</p>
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
                        className="flex items-center gap-4 p-4 rounded-lg hover:bg-accent transition-colors"
                      >
                        <img src={video.thumbnail_url} alt={video.title} className="w-32 h-20 object-cover rounded" />
                        <div className="flex-1">
                          <h3 className="font-medium">{video.title}</h3>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                            <span className="flex items-center gap-1">
                              <Eye className="h-3 w-3" />
                              {video.view_count} views
                            </span>
                            <span>•</span>
                            <span>{formatDate(video.created_at)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="videos" className="space-y-6">
            <Card className="border-border">
              <CardHeader>
                <CardTitle>All Videos</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...Array(6)].map((_, i) => (
                      <div key={i} className="h-48 bg-muted animate-pulse rounded" />
                    ))}
                  </div>
                ) : videos.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No videos uploaded yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {videos.map((video) => (
                      <Card key={video.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                        <div className="relative aspect-video">
                          <img src={video.thumbnail_url} alt={video.title} className="w-full h-full object-cover" />
                          {video.duration && (
                            <div className="absolute bottom-2 right-2 bg-black/75 text-white text-xs px-2 py-1 rounded">
                              {formatDuration(video.duration)}
                            </div>
                          )}
                        </div>
                        <CardContent className="p-4">
                          <h3 className="font-medium line-clamp-2">{video.title}</h3>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                            <Eye className="h-3 w-3" />
                            <span>{video.view_count} views</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="audios" className="space-y-6">
            <Card className="border-border">
              <CardHeader>
                <CardTitle>All Audios</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...Array(6)].map((_, i) => (
                      <div key={i} className="h-48 bg-muted animate-pulse rounded" />
                    ))}
                  </div>
                ) : audios.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No audios uploaded yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {audios.map((audio) => (
                      <Card key={audio.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                        <div className="relative aspect-square bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                          {audio.thumbnail_url ? (
                            <img src={audio.thumbnail_url} alt={audio.title} className="w-full h-full object-cover" />
                          ) : (
                            <Music className="h-16 w-16 text-white" />
                          )}
                          {audio.duration && (
                            <div className="absolute bottom-2 right-2 bg-black/75 text-white text-xs px-2 py-1 rounded">
                              {formatDuration(audio.duration)}
                            </div>
                          )}
                        </div>
                        <CardContent className="p-4">
                          <h3 className="font-medium line-clamp-2">{audio.title}</h3>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                            <Eye className="h-3 w-3" />
                            <span>{audio.view_count} plays</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="upload">
            <Card className="border-border">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-gradient-hero flex items-center justify-center">
                    <UploadIcon className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <div>
                    <CardTitle className="text-2xl">Upload Video</CardTitle>
                    <CardDescription>Share your content with the world</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="title">Video Title *</Label>
                    <Input
                      id="title"
                      placeholder="Enter video title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      placeholder="Describe your video"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={4}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="videoFile">Upload Video File *</Label>
                    
                    <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-card/50 mb-2">
                      <div className="space-y-0.5">
                        <Label htmlFor="processVideo" className="font-medium text-sm">
                          Enable Multi-Quality Processing
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Generate 1080p, 720p, 480p, and 360p versions (takes longer)
                        </p>
                      </div>
                      <Switch 
                        id="processVideo" 
                        checked={processVideo} 
                        onCheckedChange={setProcessVideo}
                        disabled={uploadingVideo}
                      />
                    </div>

                    <Input
                      id="videoFile"
                      type="file"
                      accept="video/*"
                      onChange={handleVideoUpload}
                      disabled={uploadingVideo}
                    />
                    {uploadingVideo && (
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">
                          {processVideo ? "Processing video with FFmpeg..." : "Uploading video to S3..."}
                        </p>
                        {processVideo && processingProgress > 0 && (
                          <div className="text-xs text-muted-foreground">
                            Progress: {processingProgress}%
                          </div>
                        )}
                      </div>
                    )}
                    {videoUrl && (
                      <div className="space-y-1">
                        <p className="text-xs text-green-600">✓ Video uploaded: {videoUrl.split("/").pop()}</p>
                        {Object.keys(qualityUrls).length > 0 && (
                          <p className="text-xs text-green-600">
                            ✓ Generated {Object.keys(qualityUrls).length} quality versions
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="thumbnailFile">Upload Thumbnail (optional)</Label>
                    <Input
                      id="thumbnailFile"
                      type="file"
                      accept="image/*"
                      onChange={handleThumbnailUpload}
                      disabled={uploadingThumbnail}
                    />
                    {uploadingThumbnail && (
                      <p className="text-xs text-muted-foreground">Uploading thumbnail to S3...</p>
                    )}
                    {thumbnailUrl && (
                      <p className="text-xs text-green-600">✓ Thumbnail uploaded: {thumbnailUrl.split("/").pop()}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="category">Category</Label>
                    <Select value={categoryId} onValueChange={setCategoryId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-lg border border-border bg-card/50">
                    <div className="space-y-0.5">
                      <Label htmlFor="premium" className="font-medium">
                        Premium Content
                      </Label>
                      <p className="text-sm text-muted-foreground">Only premium subscribers can download this video</p>
                    </div>
                    <Switch id="premium" checked={isPremium} onCheckedChange={setIsPremium} />
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={uploadLoading || uploadingVideo || uploadingThumbnail || !videoUrl}
                  >
                    {uploadLoading ? "Publishing..." : "Publish Video"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Audio Upload Card */}
            <Card className="border-border mt-6">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                    <Music className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-2xl">Upload Audio</CardTitle>
                    <CardDescription>Share your music or podcast (MP3 only)</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAudioSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="audioTitle">Audio Title *</Label>
                    <Input
                      id="audioTitle"
                      placeholder="Enter audio title"
                      value={audioTitle}
                      onChange={(e) => setAudioTitle(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="audioDescription">Description</Label>
                    <Textarea
                      id="audioDescription"
                      placeholder="Describe your audio"
                      value={audioDescription}
                      onChange={(e) => setAudioDescription(e.target.value)}
                      rows={4}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="audioFile">Upload Audio File (MP3 only) *</Label>
                    <Input
                      id="audioFile"
                      type="file"
                      accept="audio/mpeg,.mp3"
                      onChange={handleAudioUpload}
                      disabled={uploadingAudio}
                    />
                    {uploadingAudio && (
                      <p className="text-xs text-muted-foreground">Uploading audio...</p>
                    )}
                    {audioUrl && (
                      <p className="text-xs text-green-600">✓ Audio uploaded: {audioUrl.split("/").pop()}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="audioThumbnailFile">Upload Cover Image (optional)</Label>
                    <Input
                      id="audioThumbnailFile"
                      type="file"
                      accept="image/*"
                      onChange={handleAudioThumbnailUpload}
                      disabled={uploadingAudioThumbnail}
                    />
                    {uploadingAudioThumbnail && (
                      <p className="text-xs text-muted-foreground">Uploading cover image...</p>
                    )}
                    {audioThumbnailUrl && (
                      <p className="text-xs text-green-600">✓ Cover uploaded: {audioThumbnailUrl.split("/").pop()}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="audioCategory">Category</Label>
                    <Select value={audioCategoryId} onValueChange={setAudioCategoryId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-lg border border-border bg-card/50">
                    <div className="space-y-0.5">
                      <Label htmlFor="audioPremium" className="font-medium">
                        Premium Content
                      </Label>
                      <p className="text-sm text-muted-foreground">Only premium subscribers can access this audio</p>
                    </div>
                    <Switch id="audioPremium" checked={isAudioPremium} onCheckedChange={setIsAudioPremium} />
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={audioUploadLoading || uploadingAudio || uploadingAudioThumbnail || !audioUrl}
                  >
                    {audioUploadLoading ? "Publishing..." : "Publish Audio"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
