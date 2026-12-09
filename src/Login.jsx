import { useState } from "react";
import { supabase } from "./supabase";

export default function Login() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);

    setMessage("");
    setPending(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: fields.get("email").trim(),
        password: fields.get("password"),
      });
      if (error?.code === "invalid_credentials") {
        setMessage("E-posta adresi veya şifre hatalı.");
      } else if (error?.code === "email_not_confirmed") {
        setMessage("Giriş yapmak için e-posta adresinizi doğrulayın.");
      } else if (error) {
        throw error;
      }
    } catch {
      setMessage("Giriş yapılamadı. Lütfen tekrar deneyin.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="login-screen">
      <form className="login-form" onSubmit={handleSubmit}>
        <h1>LokoTakip</h1>
        <label htmlFor="login-email">E-posta</label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          defaultValue="depo@tcdd.net"
          required
        />
        <label htmlFor="login-password">Şifre</label>
        <input id="login-password" name="password" type="password" autoComplete="current-password" required />
        {message && <p role="alert">{message}</p>}
        <button type="submit" disabled={pending}>{pending ? "Giriş yapılıyor…" : "Giriş yap"}</button>
      </form>
    </main>
  );
}
