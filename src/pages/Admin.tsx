import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CheckCircle, XCircle, Clock, Eye, Shield, Video as VideoIcon, Music } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUserRole } from "@/hooks/useUserRole";
import { Navigate } from "react-router-dom";

interface Video {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  view_count: number;
  is_premium: boolean;
  approval_status: string;
  created_at: string;
  uploader_id: string;
}

interface Audio {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string | null;
  view_count: number;
  is_premium: boolean;
  approval_status: string;
  created_at: string;
  uploader_id: string;
}

export default function Admin() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [audios, setAudios] = useState<Audio[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("pending");
  const [contentType, setContentType] = useState<"videos" | "audios">("videos");
  const { toast } = useToast();
  const { isAdmin, loading: roleLoading } = useUserRole();

  useEffect(() => {
    if (!roleLoading) {
      fetchVideos();
      fetchAudios();
    }
  }, [roleLoading]);

  const fetchVideos = async () => {
    const { data, error } = await supabase
      .from("videos")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setVideos(data);
    }
    setLoading(false);
  };

  const fetchAudios = async () => {
    const { data, error } = await supabase
      .from("audios")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setAudios(data);
    }
  };

  const handleApproveVideo = async (videoId: string) => {
    const video = videos.find((v) => v.id === videoId);
    if (!video) return;

    const { error } = await supabase
      .from("videos")
      .update({ approval_status: "approved" })
      .eq("id", videoId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to approve video",
        variant: "destructive",
      });
      return;
    }

    // Send email notification
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await supabase.functions.invoke("send-video-notification", {
        body: {
          userId: video.uploader_id,
          videoId: video.id,
          videoTitle: video.title,
          notificationType: "approved",
        },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
    } catch (emailError) {
      console.error("Failed to send email notification:", emailError);
    }

    toast({
      title: "Success",
      description: "Video approved successfully",
    });
    fetchVideos();
  };

  const handleRejectVideo = async (videoId: string) => {
    const video = videos.find((v) => v.id === videoId);
    if (!video) return;

    const { error } = await supabase
      .from("videos")
      .update({ approval_status: "rejected" })
      .eq("id", videoId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to reject video",
        variant: "destructive",
      });
      return;
    }

    // Send email notification
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await supabase.functions.invoke("send-video-notification", {
        body: {
          userId: video.uploader_id,
          videoId: video.id,
          videoTitle: video.title,
          notificationType: "rejected",
          rejectionReason: "This video does not meet our content guidelines.",
        },
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      });
    } catch (emailError) {
      console.error("Failed to send email notification:", emailError);
    }

    toast({
      title: "Success",
      description: "Video rejected successfully",
    });
    fetchVideos();
  };

  const handleApproveAudio = async (audioId: string) => {
    const { error } = await supabase
      .from("audios")
      .update({ approval_status: "approved" })
      .eq("id", audioId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to approve audio",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: "Audio approved successfully",
    });
    fetchAudios();
  };

  const handleRejectAudio = async (audioId: string) => {
    const { error } = await supabase
      .from("audios")
      .update({ approval_status: "rejected" })
      .eq("id", audioId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to reject audio",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Success",
      description: "Audio rejected successfully",
    });
    fetchAudios();
  };

  if (roleLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-primary">Loading...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  const pendingVideos = videos.filter((v) => v.approval_status === "pending");
  const approvedVideos = videos.filter((v) => v.approval_status === "approved");
  const rejectedVideos = videos.filter((v) => v.approval_status === "rejected");

  const pendingAudios = audios.filter((a) => a.approval_status === "pending");
  const approvedAudios = audios.filter((a) => a.approval_status === "approved");
  const rejectedAudios = audios.filter((a) => a.approval_status === "rejected");

  const VideoTable = ({ videos }: { videos: Video[] }) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Thumbnail</TableHead>
          <TableHead>Title</TableHead>
          <TableHead>Uploader ID</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Views</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {videos.length === 0 ? (
          <TableRow>
            <TableCell colSpan={7} className="text-center text-muted-foreground">
              No videos found
            </TableCell>
          </TableRow>
        ) : (
          videos.map((video) => (
            <TableRow key={video.id}>
              <TableCell>
                <img
                  src={video.thumbnail_url || "/placeholder.svg"}
                  alt={video.title}
                  className="w-16 h-9 object-cover rounded"
                />
              </TableCell>
              <TableCell className="font-medium max-w-xs truncate">
                {video.title}
              </TableCell>
              <TableCell className="font-mono text-xs truncate max-w-[100px]">
                {video.uploader_id.substring(0, 8)}...
              </TableCell>
              <TableCell>
                {video.is_premium ? (
                  <Badge variant="secondary">Premium</Badge>
                ) : (
                  <Badge variant="outline">Free</Badge>
                )}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-1">
                  <Eye className="h-3 w-3" />
                  {video.view_count}
                </div>
              </TableCell>
              <TableCell>
                {video.approval_status === "pending" && (
                  <Badge variant="outline" className="gap-1">
                    <Clock className="h-3 w-3" />
                    Pending
                  </Badge>
                )}
                {video.approval_status === "approved" && (
                  <Badge variant="default" className="gap-1">
                    <CheckCircle className="h-3 w-3" />
                    Approved
                  </Badge>
                )}
                {video.approval_status === "rejected" && (
                  <Badge variant="destructive" className="gap-1">
                    <XCircle className="h-3 w-3" />
                    Rejected
                  </Badge>
                )}
              </TableCell>
              <TableCell>
                <div className="flex gap-2">
                  {video.approval_status !== "approved" && (
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => handleApproveVideo(video.id)}
                      className="gap-1"
                    >
                      <CheckCircle className="h-3 w-3" />
                      Approve
                    </Button>
                  )}
                  {video.approval_status !== "rejected" && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleRejectVideo(video.id)}
                      className="gap-1"
                    >
                      <XCircle className="h-3 w-3" />
                      Reject
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );

  const AudioTable = ({ audios }: { audios: Audio[] }) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Thumbnail</TableHead>
          <TableHead>Title</TableHead>
          <TableHead>Uploader ID</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Views</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {audios.length === 0 ? (
          <TableRow>
            <TableCell colSpan={7} className="text-center text-muted-foreground">
              No audios found
            </TableCell>
          </TableRow>
        ) : (
          audios.map((audio) => (
            <TableRow key={audio.id}>
              <TableCell>
                <img
                  src={audio.thumbnail_url || "/placeholder.svg"}
                  alt={audio.title}
                  className="w-16 h-9 object-cover rounded"
                />
              </TableCell>
              <TableCell className="font-medium max-w-xs truncate">
                {audio.title}
              </TableCell>
              <TableCell className="font-mono text-xs truncate max-w-[100px]">
                {audio.uploader_id.substring(0, 8)}...
              </TableCell>
              <TableCell>
                {audio.is_premium ? (
                  <Badge variant="secondary">Premium</Badge>
                ) : (
                  <Badge variant="outline">Free</Badge>
                )}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-1">
                  <Eye className="h-3 w-3" />
                  {audio.view_count}
                </div>
              </TableCell>
              <TableCell>
                {audio.approval_status === "pending" && (
                  <Badge variant="outline" className="gap-1">
                    <Clock className="h-3 w-3" />
                    Pending
                  </Badge>
                )}
                {audio.approval_status === "approved" && (
                  <Badge variant="default" className="gap-1">
                    <CheckCircle className="h-3 w-3" />
                    Approved
                  </Badge>
                )}
                {audio.approval_status === "rejected" && (
                  <Badge variant="destructive" className="gap-1">
                    <XCircle className="h-3 w-3" />
                    Rejected
                  </Badge>
                )}
              </TableCell>
              <TableCell>
                <div className="flex gap-2">
                  {audio.approval_status !== "approved" && (
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => handleApproveAudio(audio.id)}
                      className="gap-1"
                    >
                      <CheckCircle className="h-3 w-3" />
                      Approve
                    </Button>
                  )}
                  {audio.approval_status !== "rejected" && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleRejectAudio(audio.id)}
                      className="gap-1"
                    >
                      <XCircle className="h-3 w-3" />
                      Reject
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <Shield className="h-8 w-8 text-primary" />
            <h1 className="text-4xl font-bold">Admin Portal</h1>
          </div>
          <p className="text-muted-foreground">
            Manage and moderate video and audio content
          </p>
        </div>

        {/* Content Type Selector */}
        <div className="flex gap-4 mb-6">
          <Button
            variant={contentType === "videos" ? "default" : "outline"}
            onClick={() => setContentType("videos")}
            className="gap-2"
          >
            <VideoIcon className="h-4 w-4" />
            Videos
          </Button>
          <Button
            variant={contentType === "audios" ? "default" : "outline"}
            onClick={() => setContentType("audios")}
            className="gap-2"
          >
            <Music className="h-4 w-4" />
            Audios
          </Button>
        </div>

        {contentType === "videos" ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Pending Videos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{pendingVideos.length}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Approved Videos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{approvedVideos.length}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Rejected Videos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{rejectedVideos.length}</div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <CardHeader>
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="pending">
                      Pending ({pendingVideos.length})
                    </TabsTrigger>
                    <TabsTrigger value="approved">
                      Approved ({approvedVideos.length})
                    </TabsTrigger>
                    <TabsTrigger value="rejected">
                      Rejected ({rejectedVideos.length})
                    </TabsTrigger>
                  </TabsList>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="animate-pulse text-muted-foreground">
                        Loading videos...
                      </div>
                    </div>
                  ) : (
                    <>
                      <TabsContent value="pending">
                        <VideoTable videos={pendingVideos} />
                      </TabsContent>
                      <TabsContent value="approved">
                        <VideoTable videos={approvedVideos} />
                      </TabsContent>
                      <TabsContent value="rejected">
                        <VideoTable videos={rejectedVideos} />
                      </TabsContent>
                    </>
                  )}
                </CardContent>
              </Tabs>
            </Card>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Pending Audios
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{pendingAudios.length}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Approved Audios
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{approvedAudios.length}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Rejected Audios
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{rejectedAudios.length}</div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <CardHeader>
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="pending">
                      Pending ({pendingAudios.length})
                    </TabsTrigger>
                    <TabsTrigger value="approved">
                      Approved ({approvedAudios.length})
                    </TabsTrigger>
                    <TabsTrigger value="rejected">
                      Rejected ({rejectedAudios.length})
                    </TabsTrigger>
                  </TabsList>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="animate-pulse text-muted-foreground">
                        Loading audios...
                      </div>
                    </div>
                  ) : (
                    <>
                      <TabsContent value="pending">
                        <AudioTable audios={pendingAudios} />
                      </TabsContent>
                      <TabsContent value="approved">
                        <AudioTable audios={approvedAudios} />
                      </TabsContent>
                      <TabsContent value="rejected">
                        <AudioTable audios={rejectedAudios} />
                      </TabsContent>
                    </>
                  )}
                </CardContent>
              </Tabs>
            </Card>
          </>
        )}
      </div>
    </Layout>
  );
}