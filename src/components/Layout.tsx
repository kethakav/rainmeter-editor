// src/components/Layout.tsx
import React from "react";
import CanvasRenderer from "./CanvasRenderer";
import { Toaster } from "./ui/toaster";
import { SidebarInset, SidebarProvider } from "./ui/sidebar";
import SidebarLeft from "./sidebar-left";
import { SidebarRight } from "./sidebar-right";
import { platform } from "@/platform";

const Layout: React.FC = () => {
  const { Dialogs } = platform;
  return (
    <SidebarProvider>
      <SidebarLeft />
      <SidebarInset>
        <CanvasRenderer />
      </SidebarInset>
      <SidebarRight />
      {Dialogs && <Dialogs />}
      <Toaster />
    </SidebarProvider>
    // <div className="flex flex-col h-screen">
    //   <Topbar />
    //   <div className="flex flex-col flex-1 overflow-hidden">
    //   <SidebarProvider>
    //     <div className="relative flex-1 overflow-hidden">

    //         <div className="absolute left-0 z-10">
    //           <Toolbar />
    //           <LayersSidebar />
    //         </div>
    //         <div className="absolute top-0 z-1">
    //           <CanvasRenderer />
    //           <SidebarTrigger />
    //         </div>
    //         {/* <div className="absolute right-0 z-10">
    //           <PropertiesSidebar />
    //         </div> */}
    //         <AppSidebar />

    //     </div>
    //     </SidebarProvider>
    //     <Toaster />
    //   </div>
    // </div>
  );
};

export default Layout;
