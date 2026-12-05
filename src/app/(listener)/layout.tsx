
import type { ReactNode } from "react";
import ListenerPlayer from "@/components/listener/ListenerPlayer";

export default function ListenerLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      {children}
      <ListenerPlayer />
    </>
  );
}
