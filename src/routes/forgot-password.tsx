import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { requestCustomerPasswordReset, confirmCustomerPasswordReset } from "@/lib/password-reset.functions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogoLockup } from "@/components/brand/Logo";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/errors";
import { openWhatsApp } from "@/lib/whatsapp";
import { ArrowLeft, MessageCircle } from "lucide-react";

const SUPPORT_WHATSAPP = "+233500229352";

export const Route = createFileRoute("/forgot-password")({
  ssr: false,
  component: ForgotPasswordPage,
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Reset your password — NDL Ghana" },
      { name: "description", content: "Reset the password on your NDL Ghana customer account." },
    ],
  }),
});

function ForgotPasswordPage() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const requestReset = useServerFn(requestCustomerPasswordReset);
  const confirmReset = useServerFn(confirmCustomerPasswordReset);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [done, setDone] = useState(false);

  async function onConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!submitted) return;
    setLoading(true);
    try {
      await confirmReset({ data: { phone: submitted, code, newPassword } });
      setDone(true);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await requestReset({ data: { phone } });
      setSubmitted(res.phone);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function contactSupport() {
    const message = submitted
      ? `Hi NDL Ghana, I need to reset the password on my account. My phone number is ${submitted}.`
      : "Hi NDL Ghana, I need to reset the password on my account.";
    openWhatsApp(SUPPORT_WHATSAPP, message);
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <LogoLockup />
        </div>
        <Link
          to="/auth"
          search={{ mode: "signin" } as never}
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-brand-navy"
        >
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
        <Card className="p-6">
          <h1 className="font-display text-2xl font-extrabold text-brand-navy">
            Reset your password
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter the phone number on your NDL account. We'll send a 6-digit code to that number by
            SMS within a minute.
          </p>

          {!submitted ? (
            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <div>
                <Label htmlFor="phone">Phone number</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+233 …"
                  required
                  className="h-11"
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="h-11 w-full bg-brand-orange hover:bg-brand-orange/90"
              >
                {loading ? "Submitting…" : "Continue"}
              </Button>
            </form>
          ) : (
            <div className="mt-6 space-y-4">
              {done ? (
                <>
                  <div className="rounded-md border bg-muted/40 p-4 text-sm">
                    <div className="font-semibold text-brand-navy">Password changed</div>
                    <p className="mt-1 text-muted-foreground">Sign in with your new password.</p>
                  </div>
                  <Button asChild className="h-11 w-full bg-brand-orange hover:bg-brand-orange/90">
                    <Link to="/auth" search={{ mode: "signin" } as never}>Go to sign in</Link>
                  </Button>
                </>
              ) : (
                <form onSubmit={onConfirm} className="space-y-4">
                  <div className="rounded-md border bg-muted/40 p-4 text-sm">
                    <div className="font-semibold text-brand-navy">Check your phone</div>
                    <p className="mt-1 text-muted-foreground">
                      If <span className="font-mono">{submitted}</span> is registered with NDL, an SMS
                      with a 6-digit code is on its way. Your current password keeps working until you
                      finish here.
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="code">Code from SMS</Label>
                    <Input id="code" inputMode="numeric" maxLength={6} value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required className="h-11" />
                  </div>
                  <div>
                    <Label htmlFor="newPassword">New password</Label>
                    <Input id="newPassword" type="password" minLength={6} value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)} required className="h-11" />
                  </div>
                  <Button type="submit" disabled={loading} className="h-11 w-full bg-brand-orange hover:bg-brand-orange/90">
                    {loading ? "Saving…" : "Set new password"}
                  </Button>
                </form>
              )}
              <Button onClick={contactSupport} variant="outline" className="h-11 w-full">
                <MessageCircle className="mr-2 h-5 w-5" /> No SMS? Ask us on WhatsApp
              </Button>
            </div>
          )}

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Staff members: use "Continue with Google" on the sign-in page.
          </p>
        </Card>
      </div>
    </div>
  );
}
