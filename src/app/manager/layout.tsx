
import { MusicPlayerProvider } from "@/components/MusicPlayerProvider";

export default function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MusicPlayerProvider>
      {children}
    </MusicPlayerProvider>
  );
}
