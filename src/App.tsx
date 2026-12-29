import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import SarahAiWidget from "./components/SarahAiWidget";
import VisitorTracker from "./components/VisitorTracker";

// Lazy-loaded route chunks for fast initial load
const Home = lazy(() => import("./pages/Home"));
const Songs = lazy(() => import("./pages/Song"));
const UploadSong = lazy(() => import("./pages/SongUpload"));
const SongViewer = lazy(() => import("./pages/SongViewer"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Verify = lazy(() => import("./pages/Verify"));
const SongList = lazy(() => import("./authorizedPages/Home"));
const DashboardLayout = lazy(() => import("./Dashboard/DashboardLayout"));
const DashboardHome = lazy(() => import("./Dashboard/DashboardHome"));
const DashboardSongs = lazy(() => import("./Dashboard/DashboardSongs"));
const DashboardReperitories = lazy(() => import("./Dashboard/DashboardReperitories"));
const CreateRepertoire = lazy(() => import("./pages/dashboard/CreateRepertoire"));
const EditRepertoire = lazy(() => import("./pages/dashboard/EditRepertoire"));
const EditSong = lazy(() => import("./pages/dashboard/EditSong"));
const RepertoireViewer = lazy(() => import("./pages/RepertoireViewer"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Profile = lazy(() => import("./Dashboard/Profile"));
const AdminDashboard = lazy(() => import("./Dashboard/AdminDashboard"));

function RouteLoader() {
  return (
    <div className="min-h-screen bg-[#f8f5f0] flex flex-col items-center justify-center gap-3">
      <div className="w-10 h-10 border-[2.5px] border-gray-200 border-t-red-600 rounded-full animate-spin" />
      <p className="text-gray-400 text-[11px] uppercase tracking-[.2em]">Loading…</p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <VisitorTracker />
      <Suspense fallback={<RouteLoader />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/songs" element={<Songs />} />
          <Route path="/songs/:id" element={<SongViewer />} />
          <Route
            path="/upload"
            element={
              <ProtectedRoute>
                <UploadSong />
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/auth/verify/:user_id" element={<Verify />} />

          {/* Authorized routes */}
          <Route path="/song_list" element={<SongList />} />

          {/* Public repertoire viewer — no auth needed */}
          <Route path="/repertoire/:id" element={<RepertoireViewer />} />

          {/* Dashboard routes */}
          <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
            <Route index element={<DashboardHome />} />
            <Route path="/dashboard/songs" element={<DashboardSongs />} />
            <Route path="/dashboard/upload" element={<UploadSong />} />
            <Route path="/dashboard/repertoires" element={<DashboardReperitories />} />
            <Route path="/dashboard/create_repertoires" element={<CreateRepertoire />} />
            <Route path="/dashboard/edit_repertoire/:id" element={<EditRepertoire />} />
            <Route path="/dashboard/edit_song/:id" element={<EditSong />} />
            <Route path="/dashboard/profile" element={<Profile />} />
            <Route path="/dashboard/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <SarahAiWidget />
    </BrowserRouter>
  );
}
