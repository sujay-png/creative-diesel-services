"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import genset from "@/assets/genset.png";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(authError.message);
        toast.error(authError.message);
        return;
      }
      toast.success("Signed in");
      router.push("/customers");
      router.refresh();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to sign in";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-svh grid-rows-[auto_1fr] lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      <section className="flex flex-col overflow-hidden bg-[#023e8a] px-6 pt-6 text-white lg:px-12 lg:pt-11 dark:bg-[#0a2a5e]">
        <p className="text-base font-semibold lg:text-lg">
          Creative Diesel
          <span className="block text-[13px] font-normal text-[#c9daf3]">
            Services and Consultancy
          </span>
        </p>
        <h2 className="mt-4 max-w-[13em] text-[22px] leading-tight font-semibold tracking-tight text-balance lg:mt-14 lg:text-[34px]">
          Mahindra Powerol sales, service and spares
        </h2>
        <p className="mt-3 hidden max-w-lg text-sm leading-relaxed text-[#c9daf3] lg:block">
          Serving Dakshina Kannada, Udupi, Uttara Kannada and Chikmagalur since
          2006.
        </p>
        <div className="relative mt-auto flex justify-center pt-2 lg:pt-5">
          {/* The floor the generator stands on */}
          <div className="absolute -inset-x-12 bottom-0 h-8 bg-black/20 lg:h-16" />
          <Image
            src={genset}
            alt="Mahindra Powerol diesel generator"
            priority
            className="relative mb-1.5 h-auto max-h-[150px] w-auto max-w-full object-contain lg:mb-3.5 lg:max-h-[46vh]"
          />
        </div>
      </section>

      <main className="flex items-start justify-center px-6 py-9 lg:items-center">
        <div className="w-full max-w-[352px]">
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Customers, services and quotations
          </p>
          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="Enter email"
                className="h-10.5 px-3"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="********"
                  className="h-10.5 px-3 pr-11"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="h-10.5 w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
