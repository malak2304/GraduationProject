import { Outlet } from "react-router-dom";
import Navbar from "../Navbar/Navbar";
import { NotificationsProvider } from "../../context/NotificationsContext";
import NotificationToast from "../Notifications/NotificationToast";

export default function Layout() {
  return (
    <NotificationsProvider>
      <div className="relative min-h-screen">
        <Navbar />
        <main className="w-full">
          <Outlet />
        </main>
        {/* Real-time in-app banner for incoming notifications */}
        <NotificationToast />
      </div>
    </NotificationsProvider>
  );
}
