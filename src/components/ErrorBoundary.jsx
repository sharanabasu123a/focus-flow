import { Component } from "react";
import { RotateCcw, Sparkles } from "lucide-react";

export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Focus Flow could not render this screen.", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <main className="app-error"><span><Sparkles size={19} /></span><h1>A little reset might help.</h1><p>We hit a snag opening your focus space. Your saved progress is still here.</p><button className="button-primary" onClick={() => window.location.reload()}><RotateCcw size={15} /> Refresh Focus Flow</button></main>;
    }
    return this.props.children;
  }
}
