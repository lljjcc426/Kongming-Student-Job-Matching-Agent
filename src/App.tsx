import { lazy, Suspense, useEffect, useRef, useState } from "react";
import PageLoadingFallback from "./components/shared/PageLoadingFallback";
import IdentityDialog from "./components/identity/IdentityDialog";
import { ToastProvider } from "./components/lumina/ToastProvider";
import { useIdentity } from "./features/identity/useIdentity";
const AdminConsolePage = lazy(() => import("./pages/AdminConsolePage"));
const AccountWorkspace = lazy(() => import("./AccountWorkspace"));

function App() {
  const identity = useIdentity();
  const workspaceFlushRef = useRef<(() => Promise<boolean>) | null>(null);
  const [pathname, setPathname] = useState(window.location.pathname);
  const navigate = async (path: string) => {
    if (workspaceFlushRef.current && !await workspaceFlushRef.current()) return;
    window.history.pushState({}, "", path);
    setPathname(path);
  };
  const logout = async () => {
    if (workspaceFlushRef.current && !await workspaceFlushRef.current()) {
      throw new Error("工作区尚未保存，请重试保存后退出。");
    }
    await identity.logout();
  };
  useEffect(() => {
    const update = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  useEffect(() => {
    if (identity.loading) return;
    const target = !identity.identity.authenticated ? "/" : pathname === "/" ? identity.identity.role === "admin" ? "/console" : "/app" : pathname;
    if (target !== pathname) {
      window.history.replaceState({}, "", target);
      setPathname(target);
    }
  }, [identity.loading, identity.identity.authenticated, identity.identity.role, pathname]);

  return (
    <ToastProvider>
      {identity.identity.authenticated ? (
        pathname.startsWith("/console") ? identity.identity.role === "admin" ? (
          <Suspense fallback={<PageLoadingFallback />}><AdminConsolePage identity={identity.identity} onOpenProduct={() => navigate("/app")} onLogout={logout} /></Suspense>
        ) : <main className="console-denied"><h1>当前账号没有控制台权限</h1><button type="button" className="ui-btn ui-btn--primary ui-btn--md" onClick={() => navigate("/app")}>进入产品工作区</button></main> : (
          <Suspense fallback={<PageLoadingFallback />}><AccountWorkspace key={identity.identity.userId} identity={identity.identity} onOpenIdentity={identity.openDialog} onOpenConsole={() => navigate("/console")} onRegisterFlush={flush => { workspaceFlushRef.current = flush; }} /></Suspense>
        )
      ) : null}
      <IdentityDialog
        open={identity.dialogOpen || !identity.identity.authenticated}
        required={!identity.identity.authenticated}
        loading={identity.loading}
        identity={identity.identity}
        onClose={identity.closeDialog}
        onRegister={identity.register}
        onLogin={identity.login}
        onRecover={identity.recover}
        onLoginDemo={identity.loginDemo}
        onLogout={logout}
      />
    </ToastProvider>
  );
}

export default App;
