// Validates sign-in details and opens the correct page after authentication.
import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthCard from "./AuthCard";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { inputCls, labelCls } from "../../components/forms/inputStyles";
import { login } from "../../services/authService";
import { useAuth } from "../../hooks/useAuth";
import { homeFor } from "../../routes/RoleRoute";

const schema = z.object({ email: z.string().min(1, "Email is required"), password: z.string().min(1, "Password is required") });
type Values = z.infer<typeof schema>;

// Takes no props and returns the sign-in form or redirects an active session.
export default function Login() {
  const { session, profile, loading } = useAuth();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });

  if (!loading && session && profile) return <Navigate to={homeFor(profile.role)} replace />;

  // Receives validated sign-in fields and shows a readable error if login fails.
  const onSubmit = async (v: Values) => {
    setError("");
    try { await login(v.email, v.password); }
    catch (e) {
      const m = (e as Error).message ?? "";
      setError(/invalid login credentials/i.test(m) ? "Wrong email or password." : m || "Could not sign in. Please try again.");
    }
  };

  return (
    <AuthCard title="Sign in" subtitle="Administrators, instructors and students">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className={labelCls}>Email</label>
          <input type="email" autoComplete="username" className={inputCls} {...register("email")} />
          {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
        </div>
        <div>
          <label className={labelCls}>Password</label>
          <input type="password" autoComplete="current-password" className={inputCls} {...register("password")} />
          {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
        </div>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" disabled={isSubmitting} className="w-full justify-center">{isSubmitting ? "Signing in…" : "Sign in"}</Button>
      </form>
      <p className="mt-4 text-xs text-slate-500">
        Students and instructors sign in with <b>surname-firstname@nwssu.com</b> (lower case, no spaces) and the password given by the school.
        You can change your password and email after signing in. Forgot your password? Ask an administrator to reset it.
      </p>
    </AuthCard>
  );
}
