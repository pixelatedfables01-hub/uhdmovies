'use client';

import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  errorStr: string;
  isChunkLoadError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorStr: "",
    isChunkLoadError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    const errorStr = (error?.message || error?.toString() || "");
    const stackStr = error?.stack || "";
    const isExtensionError = errorStr.includes('Cannot set property fetch') ||
                             errorStr.includes('chrome-extension://') ||
                             stackStr.includes('chrome-extension://') ||
                             errorStr.includes('eppiocemhmnlbhjplcgkofciiegomcon');

    if (isExtensionError) {
      // Do not crash UI for 3rd-party extension errors
      return { hasError: false, errorStr: "", isChunkLoadError: false };
    }

    const isChunkLoadError = error?.name === 'ChunkLoadError' || 
                             error?.message?.includes('Failed to fetch dynamically imported module') || 
                             error?.message?.includes('Importing a module script failed');
    return { hasError: true, errorStr: error.toString() + "\n" + error.stack, isChunkLoadError };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const errorStr = (error?.message || error?.toString() || "");
    const stackStr = error?.stack || "";
    if (
      errorStr.includes('Cannot set property fetch') ||
      errorStr.includes('chrome-extension://') ||
      stackStr.includes('chrome-extension://') ||
      errorStr.includes('eppiocemhmnlbhjplcgkofciiegomcon')
    ) {
      return;
    }

    console.error("Uncaught error:", error, errorInfo);
    
    // Check for vite dynamic import failure
    const isChunkLoadError = error?.name === 'ChunkLoadError' || 
                             error?.message?.includes('Failed to fetch dynamically imported module') || 
                             error?.message?.includes('Importing a module script failed');
                             
    if (isChunkLoadError) {
      const reloadKey = 'vite_dynamic_import_reload';
      const lastReloadStr = sessionStorage.getItem(reloadKey);
      const lastReload = parseInt(lastReloadStr || '0', 10);
      const now = Date.now();
      
      // If we haven't reloaded recently, reload the page automatically once.
      if (!lastReloadStr || (now - lastReload > 10000)) {
        sessionStorage.setItem(reloadKey, now.toString());
        window.location.reload();
      }
    }
  }

  public render() {
    if (this.state.hasError) {
      if (this.state.isChunkLoadError) {
        return (
          <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-4 bg-[#111111] text-gray-200">
            <h1 className="text-3xl font-bold mb-4 font-sans tracking-tight">App Update Available</h1>
            <p className="text-gray-400 mb-8 max-w-md">
              A new version of the app has been deployed. Please refresh the page to load the latest resources.
            </p>
            <button 
              onClick={() => window.location.reload()}
              className="bg-green-700 hover:bg-green-600 text-white px-8 py-3 rounded-full font-bold text-lg transition-transform hover:scale-105"
            >
              Reload Page
            </button>
          </div>
        );
      }

      return (
        <div style={{ color: "red", padding: "20px", background: "black", zIndex: 9999, position: "fixed", inset: 0 }}>
          <h1>React Crashed</h1>
          <pre style={{ whiteSpace: "pre-wrap" }}>{this.state.errorStr}</pre>
          <button 
            onClick={() => window.location.reload()}
            style={{ marginTop: "20px", padding: "10px 20px", background: "white", color: "black", border: "none", cursor: "pointer" }}
          >
            Reload App
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
