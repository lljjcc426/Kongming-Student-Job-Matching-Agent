import { ArrowRight, Check, Compass, Copy, Eye, EyeOff, KeyRound, LockKeyhole, LogIn, LogOut, ShieldCheck, UserPlus, UserRound, X } from "../shared/KongmingIcons";
import { useEffect, useState } from "react";
import AuthLayout from "./AuthLayout";
import type { AppIdentity } from "../../features/identity/identityClient";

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
  const initialMode = (): IdentityMode => identity.authenticated
    ? "account"
    : "login";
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

  useEffect(() => {
    if (!open) return;
    setMode(initialMode());
    setNickname(identity.nickname);
    setPassword("");
    setConfirmPassword("");
    setRecoveryCode("");
    setIssuedCode("");
    setBusy(false);
    setError("");
    setCopied(false);
    setShowPassword(false);
  }, [open]);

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
    const result = await onRegister(nickname, password);
    if (result.recoveryCode) {
      setIssuedCode(result.recoveryCode);
      setMode("recovery");
    } else {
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
    await onLogout();
    setNickname("");
    setPassword("");
    setMode("login");
  }, "退出失败，请重试。");

  const copyCode = async () => {
    await navigator.clipboard.writeText(`${identity.nickname} ${issuedCode}`);
    setCopied(true);
  };

  const closeButton = !required && identity.authenticated ? (
    <button type="button" className="identity-dialog-close" onClick={onClose} aria-label="关闭账户中心">
      <X size={18} />
    </button>
  ) : null;

  const content = (
      <section className={`identity-dialog ${required ? "identity-login-dialog" : ""}`} role={required ? undefined : "dialog"} aria-modal={required ? undefined : true} aria-labelledby="identity-title">
        {closeButton}
        {required && (mode === "login" || mode === "register") ? <div className="auth-tabs" role="tablist" aria-label="账号操作"><button id="identity-login-tab" type="button" role="tab" aria-controls="identity-login-panel" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} disabled={busy} onClick={() => { setMode("login"); setError(""); setShowPassword(false); }}>登录</button><button id="identity-register-tab" type="button" role="tab" aria-controls="identity-register-panel" aria-selected={mode === "register"} className={mode === "register" ? "active" : ""} disabled={busy} onClick={() => { setMode("register"); setError(""); setShowPassword(false); }}>注册</button></div> : null}

        {mode === "login" ? (
          <form key="login" id="identity-login-panel" className="auth-panel" role={required ? "tabpanel" : undefined} aria-labelledby={required ? "identity-login-tab" : undefined} onSubmit={(event) => { event.preventDefault(); void login(); }}>
            {!required ? <><div className="identity-dialog-icon"><LogIn size={28} /></div><span className="identity-eyebrow">KONGMING ACCOUNT</span></> : null}
            <h2 id="identity-title" className={required ? "auth-screen-reader" : undefined}>登录孔明职配</h2>
            {!required ? <p>欢迎回来，继续你的求职准备。</p> : null}
            <label className="identity-field">
              <span>昵称</span>
              <span className={required ? "identity-input" : undefined}>{required ? <UserRound aria-hidden="true" /> : null}<input autoFocus autoComplete="username" value={nickname} maxLength={24} placeholder="请输入昵称" onChange={(event) => setNickname(event.target.value)} /></span>
            </label>
            <label className="identity-field">
              <span>密码</span>
              <span className={required ? "identity-input" : undefined}>{required ? <LockKeyhole aria-hidden="true" /> : null}<input type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} maxLength={128} placeholder="请输入密码" onChange={(event) => setPassword(event.target.value)} />{required ? <button type="button" className="identity-password-toggle" aria-label={showPassword ? "隐藏密码" : "显示密码"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</button> : null}</span>
            </label>
            {error ? <p className="identity-error" role="alert">{error}</p> : null}
            <div className="identity-login-links">
              {!required ? <button type="button" onClick={() => { setMode("register"); setError(""); }}>创建账号</button> : null}
              <button type="button" onClick={() => { setMode("recover"); setError(""); }}>忘记密码</button>
            </div>
            <button type="submit" className="identity-wide-action" disabled={busy || loading}>{busy ? "正在登录" : "登录"}{required ? <ArrowRight aria-hidden="true" /> : null}</button>
            {!required ? <div className="identity-demo-divider"><span>快速体验</span></div> : null}
            <button type="button" className="identity-demo-action" onClick={() => void loginDemo()} disabled={busy || loading}>
              {required ? <Compass aria-hidden="true" /> : <UserRound size={18} />} {required ? "访客体验" : "以访客身份体验"}
              {!required ? <small>独立体验空间 · 无需注册</small> : null}
            </button>
          </form>
        ) : null}

        {mode === "register" ? (
          <form key="register" id="identity-register-panel" className="auth-panel" role={required ? "tabpanel" : undefined} aria-labelledby={required ? "identity-register-tab" : undefined} onSubmit={(event) => { event.preventDefault(); void register(); }}>
            {!required ? <><div className="identity-dialog-icon"><UserPlus size={28} /></div><span className="identity-eyebrow">创建正式账号</span></> : null}
            <h2 id="identity-title" className={required ? "auth-screen-reader" : undefined}>创建你的求职账号</h2>
            {!required ? <p>账号用于跨设备保存个人记录，并生成用于找回密码的 6 位恢复码。</p> : null}
            <label className="identity-field">
              <span>昵称</span>
              <span className={required ? "identity-input" : undefined}>{required ? <UserRound aria-hidden="true" /> : null}<input autoFocus autoComplete="username" value={nickname} maxLength={24} placeholder={required ? "2–24 个字符" : "例如：小孔明"} onChange={(event) => setNickname(event.target.value)} /></span>
              {!required ? <small>2–24 个字符，昵称不可与其他用户重复。</small> : null}
            </label>
            <label className="identity-field">
              <span>设置密码</span>
              <span className={required ? "identity-input" : undefined}>{required ? <LockKeyhole aria-hidden="true" /> : null}<input type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} maxLength={128} placeholder="至少 8 个字符" onChange={(event) => setPassword(event.target.value)} />{required ? <button type="button" className="identity-password-toggle" aria-label={showPassword ? "隐藏密码" : "显示密码"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</button> : null}</span>
              {!required ? <small>请勿使用 123456、12345678 等常见弱密码。</small> : null}
            </label>
            <label className="identity-field">
              <span>确认密码</span>
              <span className={required ? "identity-input" : undefined}>{required ? <ShieldCheck aria-hidden="true" /> : null}<input type="password" autoComplete="new-password" value={confirmPassword} maxLength={128} placeholder="再次输入密码" onChange={(event) => setConfirmPassword(event.target.value)} /></span>
            </label>
            {error ? <p className="identity-error" role="alert">{error}</p> : null}
            {required ? <button type="submit" className="identity-wide-action" disabled={busy || loading}>{busy ? "正在创建" : "注册"}<ArrowRight aria-hidden="true" /></button> : <div className="identity-form-actions">
              <button type="button" className="secondary" onClick={() => setMode("login")}>返回登录</button>
              <button type="submit" className="primary" disabled={busy || loading}>{busy ? "正在创建" : "创建账号"}</button>
            </div>}
            {required ? <button type="button" className="identity-demo-action" onClick={() => void loginDemo()} disabled={busy || loading}><Compass aria-hidden="true" />访客体验</button> : null}
          </form>
        ) : null}

        {mode === "recover" ? (
          <form onSubmit={(event) => { event.preventDefault(); void recover(); }}>
            <div className="identity-dialog-icon"><KeyRound size={28} /></div>
            <span className="identity-eyebrow">安全找回</span>
            <h2 id="identity-title">重置登录密码</h2>
            <p>输入注册时保存的恢复码。重置后，其他设备上的旧会话会自动失效。</p>
            <label className="identity-field"><span>昵称</span><input autoFocus autoComplete="username" value={nickname} maxLength={24} onChange={(event) => setNickname(event.target.value)} /></label>
            <label className="identity-field"><span>6 位恢复码</span><input value={recoveryCode} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" onChange={(event) => setRecoveryCode(event.target.value.replace(/\D/g, "").slice(0, 6))} /></label>
            <label className="identity-field"><span>新密码</span><input type="password" autoComplete="new-password" value={password} maxLength={128} placeholder="至少 8 个字符" onChange={(event) => setPassword(event.target.value)} /></label>
            <label className="identity-field"><span>确认新密码</span><input type="password" autoComplete="new-password" value={confirmPassword} maxLength={128} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
            {error ? <p className="identity-error" role="alert">{error}</p> : null}
            <div className="identity-form-actions">
              <button type="button" className="secondary" onClick={() => setMode("login")}>返回登录</button>
              <button type="submit" className="primary" disabled={busy || loading}>{busy ? "正在重置" : "重置并登录"}</button>
            </div>
          </form>
        ) : null}

        {mode === "recovery" ? (
          <>
            <div className="identity-dialog-icon success"><Check size={28} /></div>
            <span className="identity-eyebrow">账号创建成功</span>
            <h2 id="identity-title">请保存恢复信息</h2>
            <p>恢复码只显示这一次。忘记密码时，需要同时输入昵称和恢复码。</p>
            <div className="identity-recovery-card">
              <span>{identity.nickname}</span>
              <strong>{issuedCode}</strong>
              <button type="button" onClick={() => void copyCode()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "已复制" : "复制昵称和恢复码"}</button>
            </div>
            <p className="identity-security-note">请勿将恢复码发送给他人。</p>
            <button type="button" className="identity-wide-action" onClick={onClose}>我已保存，进入工作台</button>
          </>
        ) : null}

        {mode === "account" ? (
          <>
            <div className="identity-dialog-icon"><UserRound size={28} /></div>
            <span className="identity-eyebrow">当前登录账号</span>
            <h2 id="identity-title">{identity.nickname}</h2>
            <p>对话、面试记录和成长计划随账号保存，登录后可继续使用。</p>
            <div className="identity-account-status"><ShieldCheck size={18} />{identity.role === "admin" ? "管理员 · " : identity.accountKind === "user" ? "普通用户 · " : ""} {identity.accountKind === "demo" ? "访客身份 · 注册账号可跨设备登录" : "密码与恢复码保护已启用"}</div>
            <div className="identity-account-actions">
              <button type="button" onClick={() => { setNickname(identity.nickname); setMode("recover"); }} disabled={identity.accountKind === "demo"}><KeyRound size={18} />使用恢复码修改密码</button>
              <button type="button" onClick={() => void logout()} disabled={busy || loading}><LogOut size={18} />{busy ? "正在退出" : "退出当前账号"}</button>
            </div>
          </>
        ) : null}
      </section>
  );
  return required ? <AuthLayout>{content}</AuthLayout> : <div className="identity-dialog-backdrop" role="presentation">{content}</div>;
}
