// src/App.jsx
import { useEffect, useState } from "react";
import Home from "./Home";
import AddLoco from "./AddLoco";
import Login from "./Login";
import { supabase } from "./supabase";

export default function App() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "INITIAL_SESSION") {
        setSession((current) => current === undefined ? nextSession : current);
      } else {
        setSession(nextSession);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  if (session === undefined) {
    return <main className="login-screen" role="status">Oturum kontrol ediliyor…</main>;
  }
  if (!session) return <Login />;

  return <AuthenticatedApp key={session.user.id} />;
}

function AuthenticatedApp() {
  const [screen, setScreen] = useState("home");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  async function handleSignOut() {
    setSignOutError("");
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setSignOutError("Çıkış yapılamadı. Lütfen tekrar deneyin.");
    } finally {
      setSigningOut(false);
    }
  }

  if (screen === "add") return <AddLoco onBack={() => setScreen("home")} />;

  return (
    <div className="home-screen">
      <div className="session-controls">
        <button type="button" onClick={handleSignOut} disabled={signingOut}>
          {signingOut ? "Çıkış yapılıyor…" : "Çıkış yap"}
        </button>
        {signOutError && <p role="alert">{signOutError}</p>}
      </div>
      <Home />

      <button
        onClick={() => setScreen("add")}
        aria-label="Lokomotif ekle"
        style={{
          position: "fixed",
          bottom: "calc(var(--home-tab-bar-space) + 16px)",
          right: "max(20px, env(safe-area-inset-right))",
          width: "60px",
          height: "60px",
          padding: "0",
          borderRadius: "50%",
          fontSize: "28px",
          fontWeight: "bold",
          backgroundColor: "#FF6B35",
          color: "white",
          border: "none",
          boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "all 0.3s",
          zIndex: 1100
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "scale(1.1)";
          e.currentTarget.style.boxShadow = "0 6px 16px rgba(0,0,0,0.4)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "scale(1)";
          e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.3)";
        }}
      >
        +
      </button>
    </div>
  );
}
