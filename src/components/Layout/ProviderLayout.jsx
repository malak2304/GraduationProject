import { Outlet } from "react-router-dom";
import ProviderNavbar from "../ProviderNavbar/ProviderNavbar";
import { NotificationsProvider } from "../../context/NotificationsContext";
import NotificationToast from "../Notifications/NotificationToast";

export default function ProviderLayout() {
  return (
    <NotificationsProvider>
      <div className="relative min-h-screen">
        <ProviderNavbar />
        <main className="w-full">
          <Outlet />
        </main>
        {/* Real-time in-app banner for incoming notifications */}
        <NotificationToast />
      </div>
    </NotificationsProvider>
  );
}
