"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Swal from "sweetalert2";

export default function DashboardRedirect() {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      router.replace("/signin");
      return;
    }

    const goToRoleDashboard = () => {
      if (user.role === "admin") {
        router.replace("/dashboard/admin");
      } else if (user.role === "vendor") {
        router.replace("/dashboard/vendor");
      } else {
        router.replace("/dashboard/customer");
      }
    };

    let intendedRole: string | null = null;
    try {
      intendedRole = sessionStorage.getItem("google_intended_role");
      if (intendedRole) {
        sessionStorage.removeItem("google_intended_role");
      }
    } catch {}

    if (intendedRole && intendedRole !== user.role) {
      const existingLabel = user.role.charAt(0).toUpperCase() + user.role.slice(1);
      const intendedLabel = intendedRole.charAt(0).toUpperCase() + intendedRole.slice(1);

      Swal.fire({
        icon: "info",
        title: `Google Account Already Used for ${existingLabel}`,
        text: `This Google account (${user.email}) is already registered as a ${existingLabel}. Please use another Google account for ${intendedLabel}, or continue to your ${existingLabel} dashboard.`,
        showCancelButton: true,
        confirmButtonColor: "#16A34A",
        cancelButtonColor: "#6B7280",
        confirmButtonText: `Continue as ${existingLabel}`,
        cancelButtonText: "Use Another Account",
      }).then(async (result) => {
        if (result.isConfirmed) {
          goToRoleDashboard();
        } else {
          await logout();
          router.replace(`/signup?role=${intendedRole}`);
        }
      });
      return;
    }

    goToRoleDashboard();
  }, [user, isLoading, router, logout]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-emerald-600"></div>
    </div>
  );
}
