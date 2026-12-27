import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CourseOS",
    short_name: "CourseOS",
    description: "Turn your playlists into progress.",
    start_url: "/today",
    display: "standalone",
    background_color: "#f6f4ee",
    theme_color: "#c8451f",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
