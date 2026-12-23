import { Component, type ReactNode } from "react";
export class AppErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <main className="recovery-screen">
          <section className="dashboard-panel">
            <p className="eyebrow">LET’S GET YOU BACK ON TRACK</p>
            <h1>This page couldn’t open.</h1>
            <p>
              A refresh usually resolves an interrupted update. Your saved preview
              activity stays on this device.
            </p>
            <button
              className="button-primary"
              onClick={() => window.location.reload()}
            >
              Reload workspace
            </button>
            <a className="button-secondary" href="/dashboard">
              Return to overview
            </a>
          </section>
        </main>
      );
    return this.props.children;
  }
}
