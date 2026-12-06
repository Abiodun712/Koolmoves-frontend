import { Routes, Route, Navigate } from "react-router-dom";
import OfflineBanner from "./components/OfflineBanner";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Signup from "./pages/Signup";
import HomeDashboard from "./pages/HomeDashboard";
import Profile from "./pages/Profile";
import Support from "./pages/Support";
import AirFreightPlaceholder from "./pages/AirFreightPlaceholder";
import SeaFreightPlaceholder from "./pages/SeaFreightPlaceholder";
import AdminDashboard from "./components/AdminDashboard";
import AdminBanks from "./components/AdminBanks";
import AdminAirFreight from "./components/AdminAirFreight";
import AdminSeaFreight from "./components/AdminSeaFreight";
import AdminShippingRequests from "./components/AdminShippingRequests";
import AdminTelegram from "./components/AdminTelegram";
import AdminRegistrations from "./components/AdminRegistrations";
import AdminVisits from "./components/AdminVisits";
import { SitePageViewRecorder } from "./components/SitePageViewRecorder";
import UserDashboard from "./components/UserDashboard";
import { UserAppLayout } from "./components/UserAppNav";
import { RequireAuth, RequireAdmin } from "./components/RouteGuards";
import { RecoveryGate } from "./components/RecoveryGate";
import { AIR_PATH, EXCHANGE_PATH, SEA_PATH } from "./lib/customerRoutes";
import { publicMarketingRoutes } from "./seo/PublicMarketingRoutes";
import SeoRouteSync from "./seo/SeoRouteSync";

export default function App() {
  return (
    <>
      <OfflineBanner />
      <RecoveryGate />
      <SeoRouteSync />
      <SitePageViewRecorder />
      <Routes>
      {publicMarketingRoutes()}
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/auth/confirm" element={<ResetPassword />} />
      <Route path="/signup" element={<Signup />} />

      <Route
        element={
          <RequireAuth>
            <UserAppLayout />
          </RequireAuth>
        }
      >
        <Route path="/home" element={<HomeDashboard />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/support" element={<Support />} />
        <Route path="/exchange" element={<UserDashboard />} />
        <Route path="/dashboard" element={<Navigate to={EXCHANGE_PATH} replace />} />
        <Route path="/air" element={<AirFreightPlaceholder />} />
        <Route path="/air-freight" element={<Navigate to={AIR_PATH} replace />} />
        <Route path="/sea" element={<SeaFreightPlaceholder />} />
        <Route path="/sea-freight" element={<Navigate to={SEA_PATH} replace />} />
      </Route>

      <Route
        path="/admin"
        element={
          <RequireAdmin>
            <AdminDashboard />
          </RequireAdmin>
        }
      />

      <Route
        path="/admin/banks"
        element={
          <RequireAdmin>
            <AdminBanks />
          </RequireAdmin>
        }
      />

      <Route
        path="/admin/air-freight"
        element={
          <RequireAdmin>
            <AdminAirFreight />
          </RequireAdmin>
        }
      />

      <Route
        path="/admin/sea-freight"
        element={
          <RequireAdmin>
            <AdminSeaFreight />
          </RequireAdmin>
        }
      />

      <Route
        path="/admin/shipping-requests"
        element={
          <RequireAdmin>
            <AdminShippingRequests />
          </RequireAdmin>
        }
      />

      <Route
        path="/admin/telegram"
        element={
          <RequireAdmin>
            <AdminTelegram />
          </RequireAdmin>
        }
      />

      <Route
        path="/admin/registrations"
        element={
          <RequireAdmin>
            <AdminRegistrations />
          </RequireAdmin>
        }
      />

      <Route
        path="/admin/visits"
        element={
          <RequireAdmin>
            <AdminVisits />
          </RequireAdmin>
        }
      />
    </Routes>
    </>
  );
}