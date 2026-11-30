import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Loader2, Mail, Lock, User, ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

type AuthMode = "signin" | "signup" | "forgot";

const Auth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signUp, signIn } = useAuth();
  
  // Get the page to return to after auth (passed via state, or fallback to referrer/index)
  const from = (location.state as { from?: string })?.from || "/";
  
  const handleGoBack = () => {
    // If we have browser history beyond this page, go back
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      // Otherwise go to the stored "from" location or index
      navigate(from);
    }
  };
  
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    try {
      const { error, redirected } = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      
      if (redirected) return;
      
      if (error) {
        toast.error(error.message);
        return;
      }
      
      toast.success("Signed in with Google");
      navigate("/browse");
    } catch (err) {
      toast.error("Failed to sign in with Google");
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email.trim()) {
      toast.error("Please enter your email address");
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success("Check your email for the reset link");
      setMode("signin");
      resetForm();
    } catch (err) {
      toast.error("Failed to send reset email");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email.trim() || !password.trim()) {
      toast.error("Please fill in all fields");
      return;
    }

    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setIsLoading(true);

    try {
      if (mode === "signup") {
        const { error } = await signUp(email, password, displayName || undefined);
        if (error) {
          toast.error(error.message);
        } else {
          toast.success("Account created");
          navigate("/browse");
        }
      } else {
        const { error } = await signIn(email, password);
        if (error) {
          toast.error(error.message);
        } else {
          toast.success("Welcome back");
          navigate("/browse");
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setEmail("");
    setPassword("");
    setDisplayName("");
  };

  const toggleMode = () => {
    setMode(mode === "signin" ? "signup" : "signin");
    resetForm();
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Left side - Image/Branding */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-3/5 relative bg-muted">
        {/* Background pattern */}
        <div 
          className="absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse at 30% 20%, hsl(var(--brass) / 0.15) 0%, transparent 50%),
              radial-gradient(ellipse at 70% 80%, hsl(var(--brass) / 0.1) 0%, transparent 40%),
              linear-gradient(135deg, hsl(var(--background)) 0%, hsl(var(--muted)) 100%)
            `,
          }}
        />
        
        {/* Vinyl decoration */}
        <div className="absolute inset-0 flex items-center justify-center opacity-20">
          <div className="w-[500px] h-[500px] rounded-full border border-border" />
          <div className="absolute w-[400px] h-[400px] rounded-full border border-border" />
          <div className="absolute w-[300px] h-[300px] rounded-full border border-border" />
          <div className="absolute w-[200px] h-[200px] rounded-full border border-border" />
          <div className="absolute w-[100px] h-[100px] rounded-full bg-foreground/5" />
        </div>

        {/* Content overlay */}
        <div className="relative z-10 flex flex-col justify-between p-12">
          <div>
            <button
              onClick={handleGoBack}
              className="text-link flex items-center gap-2 text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-caption">Back</span>
            </button>
          </div>
          
          <div className="space-y-6">
            <h2 className="font-serif text-4xl xl:text-5xl text-foreground">
              Sound Index
            </h2>
            <p className="text-body text-muted-foreground max-w-md leading-relaxed">
              A catalog of shared listening rooms. Create, curate, and experience 
              music together with intention.
            </p>
            <div className="space-y-0 pt-4 border-t border-border max-w-sm">
              <div className="metadata-row">
                <span className="metadata-label">Format</span>
                <span className="metadata-value">Digital Archive</span>
              </div>
              <div className="metadata-row">
                <span className="metadata-label">Access</span>
                <span className="metadata-value">Members Only</span>
              </div>
            </div>
          </div>

          <div>
            <span className="font-caption text-muted-foreground text-sm">
              Shared listening experience | built by{" "}
              <a 
                href="https://keish.studio" 
                target="_blank" 
                rel="noopener noreferrer"
                className="hover:text-foreground transition-colors"
              >
                KEISH Design Studio
              </a>
              {" "}⋆˚꩜｡
            </span>
          </div>
        </div>
      </div>

      {/* Right side - Auth Form */}
      <div className="flex-1 flex flex-col">
        {/* Mobile header */}
        <header className="lg:hidden px-6 py-4 border-b border-border">
          <button
            onClick={handleGoBack}
            className="text-link flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-caption">Back</span>
          </button>
        </header>

        <div className="flex-1 flex items-center justify-center p-6 sm:p-8 lg:p-12">
          <div className="w-full max-w-sm space-y-8">
            {/* Header */}
            <div className="text-center lg:text-left">
              <h1 className="font-serif text-heading text-foreground mb-2">
                {mode === "signin" ? "Sign In" : mode === "signup" ? "Create Account" : "Reset Password"}
              </h1>
              <p className="text-caption text-muted-foreground">
                {mode === "signin" 
                  ? "Welcome back to Sound Index" 
                  : mode === "signup"
                  ? "Join the listening community"
                  : "We'll send you a reset link"}
              </p>
            </div>

            {mode === "forgot" ? (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 bg-background border-border"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn-outline w-full justify-center"
                  disabled={isLoading}
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send Reset Link"}
                </button>

                <button
                  type="button"
                  onClick={() => setMode("signin")}
                  className="text-link text-caption text-muted-foreground w-full text-center"
                >
                  Back to sign in
                </button>
              </form>
            ) : (
              <>
                {/* Google Sign In */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isGoogleLoading}
                  className="btn-outline w-full justify-center"
                >
                  {isGoogleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path
                        fill="currentColor"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="currentColor"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="currentColor"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="currentColor"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                  )}
                  Continue with Google
                </button>

                {/* Divider */}
                <div className="relative">
                  <hr className="rule" />
                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background px-3 text-caption text-muted-foreground">
                    or
                  </span>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === "signup" && (
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        type="text"
                        placeholder="Display name (optional)"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="pl-10 bg-background border-border"
                      />
                    </div>
                  )}

                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      type="email"
                      placeholder="Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10 bg-background border-border"
                      required
                    />
                  </div>

                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      type="password"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 bg-background border-border"
                      required
                      minLength={6}
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn-outline w-full justify-center"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : mode === "signin" ? (
                      "Sign In"
                    ) : (
                      "Create Account"
                    )}
                  </button>
                </form>

                {/* Forgot password */}
                {mode === "signin" && (
                  <div className="text-center">
                    <button
                      onClick={() => setMode("forgot")}
                      className="text-link text-caption text-muted-foreground"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                {/* Toggle mode */}
                <div className="text-center border-t border-border pt-6">
                  <p className="text-caption text-muted-foreground">
                    {mode === "signin" ? "Don't have an account?" : "Already have an account?"}{" "}
                    <button onClick={toggleMode} className="text-link text-foreground">
                      {mode === "signin" ? "Sign up" : "Sign in"}
                    </button>
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Auth;
