import React from "react";
import { AuthForm } from "../components/auth/AuthForm";
import { AuthLayout } from "../components/auth/AuthLayout";

export const SignupPage: React.FC = () => (
  <AuthLayout
    title="Create your account"
    lead="Three quick questions follow, so the app can match its guidance to how you invest."
    line={
      <>
        Start with a receipt, <span className="text-accent-secondary">not a tip.</span>
      </>
    }
  >
    <AuthForm mode="signup" />
  </AuthLayout>
);
