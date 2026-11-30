import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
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

const schema = z.object({ email: z.string().email("Enter a valid email"), password: z.string().min(1, "Password is required") });
type Values = z.infer<typeof schema>;

export default function Login() {
  const { session, profile, loading } = useAuth();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });

  if (!loading && session && profile) return <Navigate to={homeFor(profile.role)} replace />;

  const onSubmit = async (v: Values) => {
    setError("");
    try { await login(v.email, v.password); }
    catch {
      setError("Invalid email or password.");
    }
  };

  return (
    <AuthCard title="Sign in" subtitle="Administrators, instructors and students">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className={labelCls}>Email</label>
          <input type="email" autoComplete="email" className={inputCls} {...register("email")} />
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
      <p className="mt-4 text-xs text-slate-500">First time? Sign in with the email and temporary password given to you. You'll be asked to choose your own password right after.</p>
      <div className="mt-3 text-sm">
        <Link to="/reset-password" className="text-teal-700 hover:underline">Forgot password?</Link>
        <span className="ml-2 text-xs text-slate-500">(Can't receive the email? Ask an administrator to reset it.)</span>
      </div>
    </AuthCard>
  );
}
