import React from "react";
import { AuthForm } from "../components/auth/AuthForm";
import { AuthLayout } from "../components/auth/AuthLayout";

export const LoginPage: React.FC = () => (
  <AuthLayout
    title="Log in"
    lead="Log in with the email you signed up with."
    line={
      <>
        Welcome back. <span className="text-accent-secondary">Pick up where you left off.</span>
      </>
    }
  >
    <AuthForm mode="login" />
  </AuthLayout>
);
