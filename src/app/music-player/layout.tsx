
import { MusicPlayerProvider } from "@/components/MusicPlayerProvider";

export default function MusicPlayerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MusicPlayerProvider>{children}</MusicPlayerProvider>;
}
