import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Compass,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  LogIn,
  LogOut,
  ShieldCheck,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import AuthLayout from "./AuthLayout";
import type { AppIdentity } from "../../features/identity/identityClient";
import { GlassIconButton, SegmentedControl } from "../lumina/GlassPrimitives";

type IdentityMode = "login" | "register" | "recover" | "account" | "recovery";

type RegisterResult = {
  recoveryCode: string;
};

type IdentityDialogProps = {
  open: boolean;
  required: boolean;
  loading: boolean;
  identity: AppIdentity;
  onClose: () => void;
  onRegister: (nickname: string, password: string) => Promise<RegisterResult>;
  onLogin: (nickname: string, password: string) => Promise<void>;
  onRecover: (nickname: string, recoveryCode: string, password: string) => Promise<void>;
  onLoginDemo: () => Promise<void>;
  onLogout: () => Promise<void>;
};

const AUTH_TABS = [
  { value: "login" as const, label: "登录" },
  { value: "register" as const, label: "注册" },
];

export default function IdentityDialog({
  open,
  required,
  loading,
  identity,
  onClose,
  onRegister,
  onLogin,
  onRecover,
  onLoginDemo,
  onLogout,
}: IdentityDialogProps) {
  const initialMode = (): IdentityMode => (identity.authenticated ? "account" : "login");
  const [mode, setMode] = useState<IdentityMode>(initialMode);
  const [nickname, setNickname] = useState(identity.nickname);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [issuedCode, setIssuedCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const prevOpenRef = useRef(false);
  const prevAuthRef = useRef(identity.authenticated);
  const recoveryLockedRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    const authChanged = identity.authenticated !== prevAuthRef.current;
    prevOpenRef.current = open;
    prevAuthRef.current = identity.authenticated;
    if (!open) {
      recoveryLockedRef.current = false;
      return;
    }
    if (!justOpened && !authChanged) return;
    if (!justOpened && recoveryLockedRef.current) return;
    setMode(identity.authenticated ? "account" : "login");
    setNickname(identity.nickname);
    setPassword("");
    setConfirmPassword("");
    setRecoveryCode("");
    setIssuedCode("");
    setBusy(false);
    setError("");
    setCopied(false);
    setShowPassword(false);
  }, [open, identity.authenticated, identity.nickname]);

  if (!open) return null;

  const run = async (operation: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError("");
    try {
      await operation();
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : fallback);
    } finally {
      setBusy(false);
    }
  };

  const register = () => run(async () => {
    if (password !== confirmPassword) throw new Error("两次输入的密码不一致。");
    recoveryLockedRef.current = true;
    const result = await onRegister(nickname, password);
    if (result.recoveryCode) {
      setIssuedCode(result.recoveryCode);
      setMode("recovery");
    } else {
      recoveryLockedRef.current = false;
      onClose();
    }
  }, "账户创建失败，请重试。");

  const login = () => run(async () => {
    await onLogin(nickname, password);
    onClose();
  }, "登录失败，请重试。");

  const recover = () => run(async () => {
    if (password !== confirmPassword) throw new Error("两次输入的新密码不一致。");
    await onRecover(nickname, recoveryCode, password);
    onClose();
  }, "账户找回失败，请重试。");

  const loginDemo = () => run(async () => {
    await onLoginDemo();
    onClose();
  }, "访客体验暂时不可用。");

  const logout = () => run(async () => {
    recoveryLockedRef.current = false;
    await onLogout();
    setNickname("");
    setPassword("");
    setMode("login");
  }, "退出失败，请重试。");

  const copyCode = async () => {
    await navigator.clipboard.writeText(`${identity.nickname} ${issuedCode}`);
    setCopied(true);
  };

  const dialog = (
    <section
      className={`lg-glass identity-dialog ${required ? "identity-login-dialog" : ""}`}
      role={required ? undefined : "dialog"}
      aria-modal={required ? undefined : true}
      aria-labelledby="identity-title"
    >
      {!required && identity.authenticated ? (
        <div className="identity-dialog-close-wrap">
          <GlassIconButton label="关闭账户中心" tone="quiet" onClick={onClose}>
            <X size={17} />
          </GlassIconButton>
        </div>
      ) : null}

      {required && (mode === "login" || mode === "register") ? (
        <div className="auth-tabs-wrap">
          <SegmentedControl
            ariaLabel="账号操作"
            options={AUTH_TABS}
            value={mode}
            variant="underline"
            onChange={(next) => {
              if (busy) return;
              setMode(next);
              setError("");
              setShowPassword(false);
            }}
          />
        </div>
      ) : null}

      {mode === "login" ? (
        <form
          key="login"
          id="identity-login-panel"
          className="auth-panel"
          onSubmit={(event) => {
            event.preventDefault();
            void login();
          }}
        >
          {!required ? (
            <div className="identity-panel-head">
              <div className="identity-dialog-icon"><LogIn size={22} /></div>
              <span className="identity-eyebrow">KONGMING ACCOUNT</span>
            </div>
          ) : null}
          <h2 id="identity-title" className={required ? "auth-heading" : undefined}>登录孔明职配</h2>
          {!required ? <p className="identity-subtitle">欢迎回来，继续你的求职准备。</p> : null}

          <label className="identity-field">
            <span>昵称</span>
            <span className="identity-input auth-input ui-input-shell">
              <UserRound size={15} aria-hidden="true" />
              <input
                autoFocus
                autoComplete="username"
                value={nickname}
                maxLength={24}
                placeholder="请输入昵称"
                onChange={(event) => setNickname(event.target.value)}
              />
            </span>
          </label>

          <label className="identity-field">
            <span>密码</span>
            <span className="identity-input auth-input ui-input-shell">
              <LockKeyhole size={15} aria-hidden="true" />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                maxLength={128}
                placeholder="请输入密码"
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="identity-password-toggle"
                aria-label={showPassword ? "隐藏密码" : "显示密码"}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              </button>
            </span>
          </label>

          {error ? <p className="identity-error" role="alert">{error}</p> : null}

          <div className="identity-login-links">
            {!required ? <button type="button" onClick={() => { setMode("register"); setError(""); }}>创建账号</button> : <span />}
            <button type="button" onClick={() => { setMode("recover"); setError(""); }}>忘记密码</button>
          </div>

          <button type="submit" className="ui-btn ui-btn--primary ui-btn--lg identity-wide-action" disabled={busy || loading}>
            <span>{busy ? "正在登录" : "登录"}</span>
            {required ? <ArrowRight size={15} aria-hidden="true" /> : null}
          </button>

          {required ? <div className="identity-demo-divider"><span>或</span></div> : null}

          <button type="button" className="ui-btn ui-btn--quiet ui-btn--md identity-demo-action" onClick={() => void loginDemo()} disabled={busy || loading}>
            <Compass size={15} aria-hidden="true" />
            <span>{required ? "访客体验" : "以访客身份体验"}</span>
          </button>
        </form>
      ) : null}

      {mode === "register" ? (
        <form
          key="register"
          id="identity-register-panel"
          className="auth-panel"
          onSubmit={(event) => {
            event.preventDefault();
            void register();
          }}
        >
          {!required ? (
            <div className="identity-panel-head">
              <div className="identity-dialog-icon"><UserPlus size={22} /></div>
              <span className="identity-eyebrow">创建正式账号</span>
            </div>
          ) : null}
          <h2 id="identity-title" className={required ? "auth-heading" : undefined}>创建你的求职账号</h2>

          <label className="identity-field">
            <span>昵称</span>
            <span className="identity-input auth-input ui-input-shell">
              <UserRound size={15} aria-hidden="true" />
              <input
                autoFocus
                autoComplete="username"
                value={nickname}
                maxLength={24}
                placeholder="2–24 个字符"
                onChange={(event) => setNickname(event.target.value)}
              />
            </span>
          </label>

          <label className="identity-field">
            <span>设置密码</span>
            <span className="identity-input auth-input ui-input-shell">
              <LockKeyhole size={15} aria-hidden="true" />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                maxLength={128}
                placeholder="至少 8 个字符"
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="identity-password-toggle"
                aria-label={showPassword ? "隐藏密码" : "显示密码"}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              </button>
            </span>
          </label>

          <label className="identity-field">
            <span>确认密码</span>
            <span className="identity-input auth-input ui-input-shell">
              <ShieldCheck size={15} aria-hidden="true" />
              <input
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                maxLength={128}
                placeholder="再次输入密码"
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </span>
          </label>

          {error ? <p className="identity-error" role="alert">{error}</p> : null}

          {required ? (
            <>
              <button type="submit" className="ui-btn ui-btn--primary ui-btn--lg identity-wide-action" disabled={busy || loading}>
                <span>{busy ? "正在创建" : "注册"}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
              <div className="identity-demo-divider"><span>或</span></div>
              <button type="button" className="ui-btn ui-btn--quiet ui-btn--md identity-demo-action" onClick={() => void loginDemo()} disabled={busy || loading}>
                <Compass size={15} aria-hidden="true" />
                <span>访客体验</span>
              </button>
            </>
          ) : (
            <div className="identity-form-actions">
              <button type="button" className="ui-btn ui-btn--secondary ui-btn--md" onClick={() => setMode("login")}>返回登录</button>
              <button type="submit" className="ui-btn ui-btn--primary ui-btn--md" disabled={busy || loading}>{busy ? "正在创建" : "创建账号"}</button>
            </div>
          )}
        </form>
      ) : null}

      {mode === "recover" ? (
        <form
          className="auth-panel"
          onSubmit={(event) => {
            event.preventDefault();
            void recover();
          }}
        >
          <div className="identity-dialog-icon"><KeyRound size={22} /></div>
          <span className="identity-eyebrow">安全找回</span>
          <h2 id="identity-title">重置登录密码</h2>
          <p className="identity-subtitle">输入注册时保存的 6 位恢复码；重置后其他设备旧会话自动失效。</p>
          <label className="identity-field">
            <span>昵称</span>
            <span className="ui-input-shell">
              <input autoFocus autoComplete="username" value={nickname} maxLength={24} onChange={(event) => setNickname(event.target.value)} />
            </span>
          </label>
          <label className="identity-field">
            <span>6 位恢复码</span>
            <span className="ui-input-shell">
              <input value={recoveryCode} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" onChange={(event) => setRecoveryCode(event.target.value.replace(/\D/g, "").slice(0, 6))} />
            </span>
          </label>
          <label className="identity-field">
            <span>新密码</span>
            <span className="ui-input-shell">
              <input type="password" autoComplete="new-password" value={password} maxLength={128} placeholder="至少 8 个字符" onChange={(event) => setPassword(event.target.value)} />
            </span>
          </label>
          <label className="identity-field">
            <span>确认新密码</span>
            <span className="ui-input-shell">
              <input type="password" autoComplete="new-password" value={confirmPassword} maxLength={128} onChange={(event) => setConfirmPassword(event.target.value)} />
            </span>
          </label>
          {error ? <p className="identity-error" role="alert">{error}</p> : null}
          <div className="identity-form-actions">
            <button type="button" className="ui-btn ui-btn--secondary ui-btn--md" onClick={() => setMode("login")}>返回登录</button>
            <button type="submit" className="ui-btn ui-btn--primary ui-btn--md" disabled={busy || loading}>{busy ? "正在重置" : "重置并登录"}</button>
          </div>
        </form>
      ) : null}

      {mode === "recovery" ? (
        <div className="auth-panel">
          <div className="identity-dialog-icon is-success"><Check size={22} /></div>
          <span className="identity-eyebrow">账号创建成功</span>
          <h2 id="identity-title">请保存恢复信息</h2>
          <p className="identity-subtitle">恢复码只显示这一次；忘记密码时需同时输入昵称和恢复码。</p>
          <div className="identity-recovery-card">
            <span>{identity.nickname}</span>
            <strong className="tabular">{issuedCode}</strong>
            <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm" onClick={() => void copyCode()}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? "已复制" : "复制昵称和恢复码"}</span>
            </button>
          </div>
          <button type="button" className="ui-btn ui-btn--primary ui-btn--lg identity-wide-action" onClick={onClose}>
            我已保存，进入工作台
          </button>
        </div>
      ) : null}

      {mode === "account" ? (
        <div className="auth-panel">
          <div className="identity-dialog-icon"><UserRound size={22} /></div>
          <span className="identity-eyebrow">当前登录账号</span>
          <h2 id="identity-title">{identity.nickname}</h2>
          <p className="identity-subtitle">对话、简历分析、面试记录和成长计划均随账号保存。</p>
          <div className="identity-account-status">
            <ShieldCheck size={16} />
            <span>
              {identity.role === "admin" ? "管理员 · " : identity.accountKind === "user" ? "普通用户 · " : ""}
              {identity.accountKind === "demo" ? "访客身份 · 注册账号可跨设备登录" : "密码与恢复码保护已启用"}
            </span>
          </div>
          <div className="identity-account-actions">
            <button
              type="button"
              className="ui-btn ui-btn--secondary ui-btn--md"
              onClick={() => {
                setNickname(identity.nickname);
                setMode("recover");
              }}
              disabled={identity.accountKind === "demo"}
            >
              <KeyRound size={15} />
              <span>使用恢复码修改密码</span>
            </button>
            <button type="button" className="ui-btn ui-btn--danger ui-btn--md" onClick={() => void logout()} disabled={busy || loading}>
              <LogOut size={15} />
              <span>{busy ? "正在退出" : "退出当前账号"}</span>
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );

  return required ? <AuthLayout>{dialog}</AuthLayout> : <div className="ui-backdrop" role="presentation">{dialog}</div>;
}
