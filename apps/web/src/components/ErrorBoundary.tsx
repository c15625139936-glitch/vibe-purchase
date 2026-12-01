// src/components/ErrorBoundary.tsx
import { Component, type ErrorInfo, type ReactNode } from "react";

interface IState { error: Error | null; }
export class ErrorBoundary extends Component<{ children: ReactNode }, IState> {
  override state = { error: null } as IState;
  static getDerivedStateFromError(error: Error): IState { return { error }; }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[App] ErrorBoundary caught", error, info);
  }
  override render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 64, textAlign: "center" }}>
          <h2 style={{ color: "#ff4d4f" }}>出错了</h2>
          <pre style={{ textAlign: "left", maxWidth: 480, margin: "16px auto", background: "#f0f0f0", padding: 16, borderRadius: 8, whiteSpace: "pre-wrap" }}>
            {this.state.error.message}
          </pre>
          <button onClick={() => this.setState({ error: null })}>重试</button>
        </div>
      );
    }
    return this.props.children;
  }
}
