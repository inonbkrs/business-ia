"use client";
import { StoreProvider } from "@/lib/store";
import Workspace from "@/components/Workspace";

export default function Page() {
  return (
    <StoreProvider>
      <Workspace />
    </StoreProvider>
  );
}
