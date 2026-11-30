import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import AuthCard from "./AuthCard";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { inputCls, labelCls } from "../../components/forms/inputStyles";
import { registerStudent } from "../../services/authService";

const schema = z.object({
  studentNumber: z.string().trim().min(3, "Enter your student number"),
  email: z.string().email("Enter your school email"),
  password: z.string().min(8, "At least 8 characters"),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
type Values = z.infer<typeof schema>;

export default function StudentRegister() {
  const nav = useNavigate();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (v: Values) => {
    setError("");
    try {
      await registerStudent(v.studentNumber, v.email, v.password);
      nav("/", { replace: true });   // already signed in; HomeRedirect sends the student to their dashboard
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <AuthCard title="Student registration" subtitle="Enter your student number and school email exactly as on the official roster. You can change your email later after signing in.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {([
          ["studentNumber", "Student number", "text"],
          ["email", "School email", "email"],
          ["password", "Password", "password"],
          ["confirm", "Confirm password", "password"],
        ] as const).map(([name, label, type]) => (
          <div key={name}>
            <label className={labelCls}>{label}</label>
            <input type={type} className={inputCls} autoComplete={type === "password" ? "new-password" : undefined} {...register(name)} />
            {errors[name] && <p className="mt-1 text-xs text-red-600">{errors[name]?.message}</p>}
          </div>
        ))}
        {error && <Alert>{error}</Alert>}
        <Button type="submit" disabled={isSubmitting} className="w-full justify-center">{isSubmitting ? "Creating account…" : "Create account"}</Button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">Already registered? <Link to="/login" className="text-teal-700 hover:underline">Sign in</Link></p>
    </AuthCard>
  );
}
