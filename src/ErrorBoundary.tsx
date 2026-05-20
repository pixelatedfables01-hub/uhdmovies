import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  errorStr: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorStr: ""
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorStr: error.toString() + "\n" + error.stack };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    // Check for vite dynamic import failure
    if (error.message?.includes('Failed to fetch dynamically imported module') || error.message?.includes('Importing a module script failed')) {
      const reloadKey = 'vite_dynamic_import_reload';
      const reloaded = sessionStorage.getItem(reloadKey);
      if (!reloaded) {
        sessionStorage.setItem(reloadKey, 'true');
        window.location.reload();
      }
    }
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{ color: "red", padding: "20px", background: "black", zIndex: 9999, position: "fixed", inset: 0 }}>
          <h1>React Crashed</h1>
          <pre style={{ whiteSpace: "pre-wrap" }}>{this.state.errorStr}</pre>
        </div>
      );
    }

    return this.props.children;
  }
}
