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
import { GlassCard } from "@/components/liquid-glass/glass-card";
import { GlassButton, GlassIconButton, GlassInput, SegmentedControl } from "../lumina/GlassPrimitives";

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

const AUTH_INPUT_OPTICS = {
  shadow: 0.65,
  shadowSoftness: 3.2,
  shadowOffset: 1,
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
        <div className="auth-tabs-wrap border-b-0 pb-1">
          <SegmentedControl
            ariaLabel="账号操作"
            options={AUTH_TABS}
            value={mode}
            variant="pill"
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
            </div>
          ) : null}
          <h2 id="identity-title" className={required ? "auth-heading" : undefined}>登录孔明职配</h2>

          <div className="identity-field">
            <span>昵称</span>
            <GlassInput
              autoFocus
              autoComplete="username"
              value={nickname}
              maxLength={24}
              size="lg"
              aria-label="昵称"
              aria-invalid={error ? true : undefined}
              placeholder="请输入昵称"
              optics={AUTH_INPUT_OPTICS}
              icon={<UserRound size={15} aria-hidden="true" />}
              clearable
              clearLabel="清空"
              onChange={(event) => setNickname(event.target.value)}
            />
          </div>

          <div className="identity-field">
            <span>密码</span>
            <GlassInput
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              maxLength={128}
              size="lg"
              aria-label="密码"
              aria-invalid={error ? true : undefined}
              placeholder="请输入密码"
              optics={AUTH_INPUT_OPTICS}
              icon={<LockKeyhole size={15} aria-hidden="true" />}
              clearable={false}
              trailing={(
                <button
                  type="button"
                  className="identity-password-toggle"
                  aria-label={showPassword ? "隐藏密码" : "显示密码"}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                </button>
              )}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          {error ? <p className="identity-error" role="alert">{error}</p> : null}

          <div className="identity-login-links">
            {!required ? <button type="button" onClick={() => { setMode("register"); setError(""); }}>创建账号</button> : <span />}
            <button type="button" onClick={() => { setMode("recover"); setError(""); }}>忘记密码</button>
          </div>

          <GlassButton
            type="submit"
            tone="primary"
            size="lg"
            busy={busy || loading}
            disabled={busy || loading}
            icon={required ? <ArrowRight size={15} aria-hidden="true" /> : undefined}
            iconPosition="end"
            className="identity-wide-action w-full justify-center"
          >
            {busy ? "正在登录" : "登录"}
          </GlassButton>

          {required ? <div className="identity-demo-divider"><span>或</span></div> : null}

          <GlassButton
            tone="quiet"
            size="md"
            icon={<Compass size={15} aria-hidden="true" />}
            className="identity-demo-action w-full justify-center"
            onClick={() => void loginDemo()}
            disabled={busy || loading}
          >
            {required ? "访客体验" : "以访客身份体验"}
          </GlassButton>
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
            </div>
          ) : null}
          <h2 id="identity-title" className={required ? "auth-heading" : undefined}>创建你的求职账号</h2>

          <div className="identity-field">
            <span>昵称</span>
            <GlassInput
              autoFocus
              autoComplete="username"
              value={nickname}
              maxLength={24}
              size="lg"
              aria-label="昵称"
              aria-invalid={error ? true : undefined}
              placeholder="2–24 个字符"
              icon={<UserRound size={15} aria-hidden="true" />}
              clearable
              clearLabel="清空"
              onChange={(event) => setNickname(event.target.value)}
            />
          </div>

          <div className="identity-field">
            <span>设置密码</span>
            <GlassInput
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              maxLength={128}
              size="lg"
              aria-label="设置密码"
              aria-invalid={error ? true : undefined}
              placeholder="至少 8 个字符"
              icon={<LockKeyhole size={15} aria-hidden="true" />}
              clearable={false}
              trailing={(
                <button
                  type="button"
                  className="identity-password-toggle"
                  aria-label={showPassword ? "隐藏密码" : "显示密码"}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                </button>
              )}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <div className="identity-field">
            <span>确认密码</span>
            <GlassInput
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              maxLength={128}
              size="lg"
              aria-label="确认密码"
              aria-invalid={error ? true : undefined}
              placeholder="再次输入密码"
              icon={<ShieldCheck size={15} aria-hidden="true" />}
              clearable={false}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </div>

          {error ? <p className="identity-error" role="alert">{error}</p> : null}

          {required ? (
            <>
              <GlassButton
                type="submit"
                tone="primary"
                size="lg"
                busy={busy || loading}
                disabled={busy || loading}
                icon={<ArrowRight size={15} aria-hidden="true" />}
                iconPosition="end"
                className="identity-wide-action w-full justify-center"
              >
                {busy ? "正在创建" : "注册"}
              </GlassButton>
              <div className="identity-demo-divider"><span>或</span></div>
              <GlassButton
                tone="quiet"
                size="md"
                icon={<Compass size={15} aria-hidden="true" />}
                className="identity-demo-action w-full justify-center"
                onClick={() => void loginDemo()}
                disabled={busy || loading}
              >
                访客体验
              </GlassButton>
            </>
          ) : (
            <div className="identity-form-actions flex items-center justify-end gap-2">
              <GlassButton tone="secondary" size="md" onClick={() => setMode("login")}>返回登录</GlassButton>
              <GlassButton type="submit" tone="primary" size="md" busy={busy || loading} disabled={busy || loading}>
                {busy ? "正在创建" : "创建账号"}
              </GlassButton>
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
          <h2 id="identity-title">重置登录密码</h2>
          <p className="identity-subtitle">需提供昵称与注册时的 6 位恢复码</p>
          <div className="identity-field">
            <span>昵称</span>
            <GlassInput
              autoFocus
              autoComplete="username"
              value={nickname}
              maxLength={24}
              size="md"
              aria-label="昵称"
              clearable
              clearLabel="清空"
              onChange={(event) => setNickname(event.target.value)}
            />
          </div>
          <div className="identity-field">
            <span>6 位恢复码</span>
            <GlassInput
              value={recoveryCode}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              size="md"
              aria-label="6 位恢复码"
              placeholder="000000"
              clearable
              clearLabel="清空"
              onChange={(event) => setRecoveryCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </div>
          <div className="identity-field">
            <span>新密码</span>
            <GlassInput
              type="password"
              autoComplete="new-password"
              value={password}
              maxLength={128}
              size="md"
              aria-label="新密码"
              placeholder="至少 8 个字符"
              clearable={false}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <div className="identity-field">
            <span>确认新密码</span>
            <GlassInput
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              maxLength={128}
              size="md"
              aria-label="确认新密码"
              clearable={false}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </div>
          {error ? <p className="identity-error" role="alert">{error}</p> : null}
          <div className="identity-form-actions flex items-center justify-end gap-2">
            <GlassButton tone="secondary" size="md" onClick={() => setMode("login")}>返回登录</GlassButton>
            <GlassButton type="submit" tone="primary" size="md" busy={busy || loading} disabled={busy || loading}>
              {busy ? "正在重置" : "重置并登录"}
            </GlassButton>
          </div>
        </form>
      ) : null}

      {mode === "recovery" ? (
        <div className="auth-panel">
          <div className="identity-dialog-icon is-success"><Check size={22} /></div>
          <h2 id="identity-title">请保存恢复信息</h2>
          <p className="identity-subtitle">恢复码仅显示一次，请妥善保存</p>
          <GlassCard material="tinted" className="identity-recovery-card flex flex-col items-center gap-2.5 rounded-2xl p-5">
            <span>{identity.nickname}</span>
            <strong className="tabular">{issuedCode}</strong>
            <GlassButton
              tone="secondary"
              size="sm"
              icon={copied ? <Check size={14} /> : <Copy size={14} />}
              onClick={() => void copyCode()}
            >
              {copied ? "已复制" : "复制昵称和恢复码"}
            </GlassButton>
          </GlassCard>
          <GlassButton tone="primary" size="lg" className="identity-wide-action w-full justify-center" onClick={onClose}>
            我已保存，进入工作台
          </GlassButton>
        </div>
      ) : null}

      {mode === "account" ? (
        <div className="auth-panel">
          <div className="identity-dialog-icon"><UserRound size={22} /></div>
          <h2 id="identity-title">{identity.nickname}</h2>
          <div className="identity-account-status">
            <ShieldCheck size={16} />
            <span>
              {identity.role === "admin" ? "管理员 · " : identity.accountKind === "user" ? "普通用户 · " : ""}
              {identity.accountKind === "demo" ? "访客身份 · 注册账号可跨设备登录" : "密码与恢复码保护已启用"}
            </span>
          </div>
          <div className="identity-account-actions flex flex-col gap-2">
            <GlassButton
              tone="secondary"
              size="md"
              icon={<KeyRound size={15} />}
              className="w-full justify-center"
              onClick={() => {
                setNickname(identity.nickname);
                setMode("recover");
              }}
              disabled={identity.accountKind === "demo"}
            >
              使用恢复码修改密码
            </GlassButton>
            <GlassButton
              tone="danger"
              size="md"
              icon={<LogOut size={15} />}
              className="w-full justify-center"
              busy={busy || loading}
              onClick={() => void logout()}
              disabled={busy || loading}
            >
              {busy ? "正在退出" : "退出当前账号"}
            </GlassButton>
          </div>
        </div>
      ) : null}
    </section>
  );

  return required ? <AuthLayout>{dialog}</AuthLayout> : <div className="ui-backdrop" role="presentation">{dialog}</div>;
}
