import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Alert, Button, Card, Field, Input } from "../components/ui";
import { useAuth } from "../lib/auth";
import { ApiError } from "../lib/api";

const loginSchema = z.object({ email: z.email("Enter a valid email"), password: z.string().min(1, "Enter your password") });
const signupSchema = z.object({
  organisation_name: z.string().trim().min(2, "Enter your organisation's name"),
  name: z.string().trim().min(1, "Enter your name"),
  email: z.email("Enter a valid work email"),
  password: z.string().min(8, "Use at least 8 characters"),
});

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-6 text-center text-2xl font-bold">{title}</h1>
      <Card>{children}</Card>
    </div>
  );
}

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/app";
  const [err, setErr] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  const onSubmit = async (v: z.infer<typeof loginSchema>) => {
    setErr(null);
    try {
      await login(v.email, v.password);
      nav(from, { replace: true });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Login failed");
    }
  };
  return (
    <Shell title="Log in to MedBench">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {err && <Alert tone="error">{err}</Alert>}
        <Field id="email" label="Work email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" invalid={!!errors.email} {...register("email")} /></Field>
        <Field id="password" label="Password" error={errors.password?.message}><Input id="password" type="password" autoComplete="current-password" invalid={!!errors.password} {...register("password")} /></Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>Log in</Button>
        <p className="text-center text-sm text-slate-600">New to MedBench? <Link className="font-semibold text-brand-700" to="/signup">Create an account</Link></p>
      </form>
    </Shell>
  );
}

export function Signup() {
  const { signup } = useAuth();
  const nav = useNavigate();
  const [err, setErr] = useState<{ msg: string; dup: boolean } | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof signupSchema>>({ resolver: zodResolver(signupSchema) });
  const onSubmit = async (v: z.infer<typeof signupSchema>) => {
    setErr(null);
    try {
      await signup(v);
      nav("/app", { replace: true });
    } catch (e) {
      setErr({ msg: e instanceof Error ? e.message : "Sign-up failed", dup: e instanceof ApiError && e.status === 409 });
    }
  };
  return (
    <Shell title="Create your organisation">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {err && <Alert tone="error">{err.msg} {err.dup && <Link className="font-semibold underline" to="/login">Log in</Link>}</Alert>}
        <Field id="organisation_name" label="Organisation name" error={errors.organisation_name?.message}><Input id="organisation_name" autoComplete="organization" invalid={!!errors.organisation_name} {...register("organisation_name")} /></Field>
        <Field id="name" label="Your name" error={errors.name?.message}><Input id="name" autoComplete="name" invalid={!!errors.name} {...register("name")} /></Field>
        <Field id="email" label="Work email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" invalid={!!errors.email} {...register("email")} /></Field>
        <Field id="password" label="Password" hint="At least 8 characters" error={errors.password?.message}><Input id="password" type="password" autoComplete="new-password" invalid={!!errors.password} {...register("password")} /></Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
        <p className="text-center text-sm text-slate-600">Already have an account? <Link className="font-semibold text-brand-700" to="/login">Log in</Link></p>
      </form>
    </Shell>
  );
}
