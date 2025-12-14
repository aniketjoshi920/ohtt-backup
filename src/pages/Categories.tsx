import { useEffect, useState } from "react";
import { Layout } from "@/components/Layout";
import { supabase } from "@/lib/supabase";
import { Card, CardContent } from "@/components/ui/card";
import { Grid3x3, Video } from "lucide-react";
import { Link } from "react-router-dom";

interface Category {
  id: string;
  name: string;
  description: string;
  video_count: number;
}

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    const { data: categoriesData } = await supabase
      .from("categories")
      .select("*")
      .order("name");

    if (categoriesData) {
      const categoriesWithCount = await Promise.all(
        categoriesData.map(async (cat) => {
          const { count } = await supabase
            .from("videos")
            .select("*", { count: "exact", head: true })
            .eq("category_id", cat.id);
          return { ...cat, video_count: count || 0 };
        })
      );
      setCategories(categoriesWithCount);
    }
    setLoading(false);
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="h-10 w-10 rounded-lg bg-gradient-hero flex items-center justify-center">
            <Grid3x3 className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Categories</h1>
            <p className="text-muted-foreground">Browse videos by category</p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6">
                  <div className="h-6 bg-muted rounded mb-2" />
                  <div className="h-4 bg-muted rounded w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : categories.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">No categories available yet.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((category) => (
              <Link key={category.id} to={`/category/${category.id}`}>
                <Card className="border-border hover:border-primary/50 hover:shadow-glow transition-all duration-300 cursor-pointer group">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="text-xl font-semibold group-hover:text-primary transition-colors">
                        {category.name}
                      </h3>
                      <div className="h-10 w-10 rounded-lg bg-gradient-hero flex items-center justify-center">
                        <Video className="h-5 w-5 text-primary-foreground" />
                      </div>
                    </div>
                    {category.description && (
                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                        {category.description}
                      </p>
                    )}
                    <p className="text-sm text-muted-foreground">
                      {category.video_count} {category.video_count === 1 ? "video" : "videos"}
                    </p>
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
