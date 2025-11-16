import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import PuzzleEditor from "./pages/PuzzleEditor";
import PuzzleViewer from "./pages/PuzzleViewer";
import Search from "./pages/Search";

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/puzzle/new"} component={PuzzleEditor} />
      <Route path={"/puzzle/:id"} component={PuzzleEditor} />
      <Route path={"/puzzle/:id/view"} component={PuzzleViewer} />
      <Route path={"/search"} component={Search} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
