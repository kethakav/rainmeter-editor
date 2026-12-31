// src/components/Layout.tsx
import React from "react";
import CanvasRenderer from "./CanvasRenderer";
import { Toaster } from "./ui/toaster";
import { SidebarProvider } from "./ui/sidebar";
import SidebarLeft from "./sidebar-left";
import { SidebarRight } from "./sidebar-right";
import { platform } from "@/platform";

// The canvas fills the window; the panels and bars float over it.
const Layout: React.FC = () => {
  const { Dialogs } = platform;
  return (
    <SidebarProvider>
      <SidebarLeft />
      <CanvasRenderer />
      <SidebarRight />
      {Dialogs && <Dialogs />}
      <Toaster />
    </SidebarProvider>
  );
};

export default Layout;
