import { Navigate, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardPage from "./pages/DashboardPage";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import BioProfileEditorPage from "./pages/BioProfileEditorPage";
import PublicBioPage from "./pages/PublicBioPage";
import RedirectHandlerPage from "./pages/RedirectHandlerPage";
import RegisterPage from "./pages/RegisterPage";
import BusinessPlanPage from "./pages/plans/BusinessPlanPage";
import ContactSalesPage from "./pages/plans/ContactSalesPage";
import EnterprisePlanPage from "./pages/plans/EnterprisePlanPage";
import FreePlanPage from "./pages/plans/FreePlanPage";
import ProPlanPage from "./pages/plans/ProPlanPage";
import StarterPlanPage from "./pages/plans/StarterPlanPage";
import AnalyticsPage from "./pages/platform/AnalyticsPage";
import AutomationPage from "./pages/platform/AutomationPage";
import ApiPage from "./pages/platform/ApiPage";
import BulkAutomationPage from "./pages/platform/BulkAutomationPage";
import QrGeneratorPage from "./pages/platform/QrGeneratorPage";
import SecurityPage from "./pages/platform/SecurityPage";
import SmartLinkCreationPage from "./pages/platform/SmartLinkCreationPage";
import LinkInBioPage from "./pages/platform/LinkInBioPage";
import DocumentationPage from "./pages/resources/DocumentationPage";
import SupportPage from "./pages/resources/SupportPage";
import UpdatesPage from "./pages/resources/UpdatesPage";
import DevelopersSolutionsPage from "./pages/solutions/DevelopersSolutionsPage";
import EnterpriseSolutionsPage from "./pages/solutions/EnterpriseSolutionsPage";
import MarketingPage from "./pages/solutions/MarketingPage";
import AdminPage from "./pages/AdminPage";

function App() {
  const withNavbar = (page) => (
    <>
      <Navbar />
      {page}
    </>
  );

  return (
    <div className="min-h-screen bg-black text-white">
      <Routes>
        <Route path="/" element={withNavbar(<HomePage />)} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/platform/smart-link-creation"
          element={
            <ProtectedRoute>
              {withNavbar(<SmartLinkCreationPage />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="/platform/analytics"
          element={
            <ProtectedRoute>
              {withNavbar(<AnalyticsPage />)}
            </ProtectedRoute>
          }
        />
        <Route path="/platform/qr-generator" element={withNavbar(<QrGeneratorPage />)} />
        <Route path="/platform/api" element={withNavbar(<ApiPage />)} />
        <Route
          path="/platform/bulk"
          element={
            <ProtectedRoute>
              {withNavbar(<BulkAutomationPage />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="/platform/automation"
          element={
            <ProtectedRoute>
              {withNavbar(<AutomationPage />)}
            </ProtectedRoute>
          }
        />
        <Route path="/platform/security" element={withNavbar(<SecurityPage />)} />
        <Route path="/platform/link-in-bio" element={withNavbar(<LinkInBioPage />)} />
        <Route path="/solutions/marketing" element={withNavbar(<MarketingPage />)} />
        <Route path="/solutions/enterprise" element={withNavbar(<EnterpriseSolutionsPage />)} />
        <Route path="/solutions/developers" element={withNavbar(<DevelopersSolutionsPage />)} />
        <Route path="/plans/free" element={withNavbar(<FreePlanPage />)} />
        <Route path="/plans/starter" element={withNavbar(<StarterPlanPage />)} />
        <Route path="/plans/pro" element={withNavbar(<ProPlanPage />)} />
        <Route path="/plans/business" element={withNavbar(<BusinessPlanPage />)} />
        <Route path="/plans/enterprise" element={withNavbar(<EnterprisePlanPage />)} />
        <Route path="/plans/contact-sales" element={withNavbar(<ContactSalesPage />)} />
        <Route path="/resources/documentation" element={withNavbar(<DocumentationPage />)} />
        <Route path="/resources/support" element={withNavbar(<SupportPage />)} />
        <Route path="/resources/updates" element={withNavbar(<UpdatesPage />)} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              {withNavbar(<DashboardPage />)}
            </ProtectedRoute>
          }
        />
        <Route path="/admin" element={<ProtectedRoute>{withNavbar(<AdminPage />)}</ProtectedRoute>} />
        <Route path="/bio-editor" element={<ProtectedRoute>{withNavbar(<BioProfileEditorPage />)}</ProtectedRoute>} />
        <Route path="/bio/:username" element={<PublicBioPage />} />
        <Route path="/404" element={<NotFoundPage />} />
        <Route path="/:shortcode" element={<RedirectHandlerPage />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
    </div>
  );
}

export default App;
