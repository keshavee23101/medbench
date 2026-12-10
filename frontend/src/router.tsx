import { createBrowserRouter } from "react-router-dom";
import { PublicLayout } from "./layouts/PublicLayout";
import { AppLayout } from "./layouts/AppLayout";
import { Home } from "./pages/Home";
import { Pricing } from "./pages/Pricing";
import { Login, Signup } from "./pages/Auth";
import { PublicGdm } from "./pages/PublicGdm";
import { AboutModel } from "./pages/AboutModel";
import { NotFound } from "./pages/NotFound";
import { Projects } from "./pages/app/Projects";
import { ProjectDashboard } from "./pages/app/ProjectDashboard";
import { ProjectPredict } from "./pages/app/ProjectPredict";
import { Team } from "./pages/app/Team";
import { Billing } from "./pages/app/Billing";
import { Audit } from "./pages/app/Audit";

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/pricing", element: <Pricing /> },
      { path: "/login", element: <Login /> },
      { path: "/signup", element: <Signup /> },
      { path: "/demo/gdm", element: <PublicGdm /> },
      { path: "/about-model", element: <AboutModel /> },
    ],
  },
  {
    path: "/app",
    element: <AppLayout />,
    children: [
      { index: true, element: <Projects /> },
      { path: "projects/:id", element: <ProjectDashboard /> },
      { path: "projects/:id/predict", element: <ProjectPredict /> },
      { path: "team", element: <Team /> },
      { path: "billing", element: <Billing /> },
      { path: "audit", element: <Audit /> },
    ],
  },
  { path: "*", element: <NotFound /> },
]);
