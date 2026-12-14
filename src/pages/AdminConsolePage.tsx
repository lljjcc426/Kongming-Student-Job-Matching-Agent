import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Cpu,
  Database,
  ExternalLink,
  FileClock,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  UserRound,
  Users,
  Zap,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ProductAvatar from "../components/brand/ProductAvatar";
import WorkbenchShell from "../components/layout/WorkbenchShell";
import { GlassButton, GlassIconButton, GlassInput, StatusBadge } from "../components/lumina/GlassPrimitives";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { AppIdentity } from "../features/identity/identityClient";
import {
  changeAccount,
  loadAccounts,
  loadAudit,
  loadOverview,
  loadRequests,
  type AccountRow,
  type AuditRow,
  type Overview,
  type PageResult,
  type RequestRow,
} from "../features/admin/adminClient";

type View = "overview" | "requests" | "users" | "audit";

const VIEWS = [
  { id: "overview" as const, label: "运行概览", icon: LayoutDashboard },
  { id: "requests" as const, label: "调用记录", icon: Activity },
  { id: "users" as const, label: "用户管理", icon: Users },
  { id: "audit" as const, label: "操作审计", icon: FileClock },
];

const num = (value: number | null) => (value || 0).toLocaleString("zh-CN");
const fmtDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
    : "—";
const fmtBytes = (value: number) =>
  value >= 1024 ** 3 ? `${(value / 1024 ** 3).toFixed(1)} GB` : `${(value / 1024 ** 2).toFixed(1)} MB`;
const fmtDuration = (value: number) => (value >= 1000 ? `${(value / 1000).toFixed(2)} s` : `${Math.round(value)} ms`);
const ACTION_NAMES: Record<string, string> = {
  "account.role": "设置账号角色",
  "account.disable": "停用账号",
  "account.enable": "恢复账号",
  "account.revoke-sessions": "撤销登录会话",
};

function Empty({ children }: { children: string }) {
  return (
    <div className="console-empty">
      <Database size={24} />
      <p>{children}</p>
    </div>
  );
}

function Pagination({ data, onPage }: { data: { total: number; page: number; pageSize: number }; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  return (
    <div className="console-pagination">
      <span>共 {num(data.total)} 条记录</span>
      <div className="flex items-center gap-2">
        <GlassIconButton label="上一页" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>
          <ChevronLeft size={15} />
        </GlassIconButton>
        <span className="tabular">{data.page} / {pages}</span>
        <GlassIconButton label="下一页" disabled={data.page >= pages} onClick={() => onPage(data.page + 1)}>
          <ChevronRight size={15} />
        </GlassIconButton>
      </div>
    </div>
  );
}

export default function AdminConsolePage({
  identity,
  onOpenProduct,
  onLogout,
}: {
  identity: AppIdentity;
  onOpenProduct: () => void;
  onLogout: () => Promise<void>;
}) {
  const [view, setView] = useState<View>("overview");
  const [range, setRange] = useState("24h");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [accounts, setAccounts] = useState<PageResult<AccountRow> | null>(null);
  const [requests, setRequests] = useState<PageResult<RequestRow> | null>(null);
  const [audit, setAudit] = useState<PageResult<AuditRow> | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("user");
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingUser, setPendingUser] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");

  const current = VIEWS.find((item) => item.id === view)!;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (view === "overview") setOverview(await loadOverview(range));
      if (view === "users") setAccounts(await loadAccounts(page, query, kind));
      if (view === "requests") setRequests(await loadRequests(page, failed));
      if (view === "audit") setAudit(await loadAudit(page));
      setUpdatedAt(new Date().toISOString());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "控制台数据读取失败。");
    } finally {
      setLoading(false);
    }
  }, [view, range, page, query, kind, failed]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (view !== "overview") return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [refresh, view]);

  const manage = async (account: AccountRow, action: string) => {
    const label = action === "disable"
      ? "停用该账号并撤销其登录会话"
      : action === "enable"
        ? "恢复该账号的访问权限"
        : "撤销该账号的全部登录会话";
    if (!window.confirm(`确认${label}？`)) return;
    setPendingUser(account.userId);
    setNotice("");
    try {
      await changeAccount(account.userId, action);
      setNotice("账号状态已更新。");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "账号操作失败。");
    } finally {
      setPendingUser("");
    }
  };

  return (
    <WorkbenchShell
      nav={({ expanded, toggleExpanded, closeMobileNav }) => (
        <nav className="app-nav" aria-label="控制台导航">
          <div className="nav-top-row">
            <a href="/console" className="nav-brand" aria-label="孔明职配 服务控制台" data-tooltip="服务控制台">
              <ProductAvatar compact />
              <span className="brand-meta">
                <span className="brand-name">孔明职配</span>
                <small>服务控制台</small>
              </span>
            </a>
            <button
              type="button"
              className="nav-rail-toggle"
              aria-label={expanded ? "收起导航栏" : "展开导航栏"}
              title={expanded ? "收起导航栏" : "展开导航栏"}
              onClick={toggleExpanded}
            >
              {expanded ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>
          </div>

          <div className="nav-list">
            {VIEWS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={id === view ? "active" : ""}
                aria-label={label}
                data-tooltip={label}
                onClick={() => {
                  setView(id);
                  setPage(1);
                  setNotice("");
                  closeMobileNav();
                }}
              >
                <Icon size={17} />
                <span className="nav-item-label">{label}</span>
              </button>
            ))}
          </div>

          <div className="nav-footer">
            <button
              type="button"
              className="nav-console"
              aria-label="打开产品工作区"
              data-tooltip="打开产品工作区"
              onClick={() => {
                closeMobileNav();
                onOpenProduct();
              }}
            >
              <ExternalLink size={16} />
              <span className="nav-console-label">打开产品工作区</span>
            </button>

            <div className="nav-identity" data-tooltip={`${identity.nickname} · 管理员`} title={`${identity.nickname} · 管理员`}>
              <span className="nav-identity-avatar">
                <UserRound size={15} />
              </span>
              <span className="nav-identity-text">
                <strong>{identity.nickname}</strong>
                <small><ShieldCheck size={10} /> 管理员</small>
              </span>
            </div>

            <button
              type="button"
              className="nav-console"
              aria-label="退出控制台"
              data-tooltip="退出控制台"
              onClick={() => {
                closeMobileNav();
                void onLogout();
              }}
            >
              <LogOut size={16} />
              <span className="nav-console-label">退出控制台</span>
            </button>
          </div>
        </nav>
      )}
      header={{
        rootLabel: "服务控制台",
        title: current.label,
        actions: (
          <>
            <StatusBadge tone="success" dot>运行中</StatusBadge>
            {view === "overview" ? (
              <select aria-label="统计范围" className="entry-select" value={range} onChange={(e) => setRange(e.target.value)}>
                <option value="24h">最近 24 小时</option>
                <option value="7d">最近 7 天</option>
              </select>
            ) : null}
            <GlassButton
              tone="secondary"
              size="sm"
              busy={loading}
              icon={<RefreshCw size={14} />}
              disabled={loading}
              onClick={() => void refresh()}
            >
              {loading ? "读取中" : "刷新数据"}
            </GlassButton>
          </>
        ),
      }}
    >
      <section className="console-workspace" aria-label={current.label}>
        <div className="console-main-content">

          {error ? (
            <div className="console-alert" role="alert">
              <CircleAlert size={16} />
              <span>{error}</span>
              <GlassButton tone="secondary" size="sm" onClick={onOpenProduct}>返回产品</GlassButton>
            </div>
          ) : null}
          {notice ? <div className="console-notice" role="status"><Check size={16} />{notice}</div> : null}

          {view === "overview" && overview ? (
            <>
              <div className="console-stat-grid">
                {(() => {
                  const successRate = overview.summary.requests
                    ? (overview.summary.successful / overview.summary.requests) * 100
                    : null;
                  const rateTone =
                    successRate === null
                      ? ""
                      : successRate < 90 || overview.summary.serverErrors > 0
                        ? "is-danger"
                        : successRate < 97
                          ? "is-warning"
                          : "is-good";
                  return [
                    { label: "接口请求", value: num(overview.summary.requests), detail: `${num(overview.summary.inFlight)} 处理中`, icon: Activity, tone: "" },
                    { label: "模型调用", value: num(overview.summary.modelCalls), detail: `${num(overview.summary.meteredCalls)} 返回用量`, icon: Zap, tone: "" },
                    { label: "Token 用量", value: num(overview.summary.totalTokens), detail: `入 ${num(overview.summary.inputTokens)} / 出 ${num(overview.summary.outputTokens)}`, icon: Cpu, tone: "" },
                    {
                      label: "请求成功率",
                      value: successRate !== null ? `${successRate.toFixed(1)}%` : "—",
                      detail: `5xx ${num(overview.summary.serverErrors)} · 4xx ${num(overview.summary.clientErrors)}`,
                      icon: ShieldCheck,
                      tone: rateTone,
                    },
                  ];
                })().map(({ label, value, detail, icon: Icon, tone }) => (
                  <article className={`lg-glass console-stat-card ${tone}`.trim()} key={label}>
                    <div><span>{label}</span><Icon size={15} /></div>
                    <strong className="tabular">{value}</strong>
                    <small>{detail}</small>
                  </article>
                ))}
              </div>

              <section className="lg-glass console-card">
                <div className="glass-card-head">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 15, display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Activity size={15} />
                      <span>请求趋势</span>
                    </h2>
                  </div>
                  <div className="console-chart-meta">
                    <span className="console-legend-item"><i style={{ background: "#007aff" }} /> 请求量</span>
                    <span className="console-legend-item"><i style={{ background: "#d97706" }} /> 错误请求</span>
                    <span className="console-chart-sep" aria-hidden="true" />
                    <span className="inline-flex items-center gap-1"><Clock3 size={12} /> 平均 {fmtDuration(overview.summary.averageMs)}</span>
                    <span>P95 {fmtDuration(overview.summary.p95Ms)}</span>
                  </div>
                </div>
                <div className="console-chart">
                  <ResponsiveContainer width="100%" height={192}>
                    <AreaChart data={overview.trend} margin={{ top: 10, right: 20, left: -18, bottom: 0 }}>
                      <defs>
                        <linearGradient id="requests-fill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#007aff" stopOpacity={0.22} />
                          <stop offset="100%" stopColor="#007aff" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} stroke="rgba(15,23,42,0.06)" strokeDasharray="3 5" />
                      <XAxis
                        dataKey="time"
                        tickFormatter={(v: string) => {
                          const dt = new Date(v);
                          if (range === "7d") return dt.toLocaleString("zh-CN", { month: "2-digit", day: "2-digit" });
                          const hm = dt.toLocaleString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
                          return dt.getHours() <= 1 ? `${dt.toLocaleString("zh-CN", { month: "2-digit", day: "2-digit" })} ${hm}` : hm;
                        }}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={36}
                        tick={{ fontSize: 10, fill: "#64748b" }}
                      />
                      <YAxis tickLine={false} axisLine={false} allowDecimals={false} tick={{ fontSize: 10, fill: "#64748b" }} />
                      <Tooltip labelFormatter={(v) => fmtDate(String(v))} />
                      <Area name="请求量" type="monotone" dataKey="requests" stroke="#007aff" strokeWidth={2} fill="url(#requests-fill)" isAnimationActive={false} />
                      <Area name="错误请求" type="monotone" dataKey="errors" stroke="#d97706" strokeWidth={1.5} fill="transparent" isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <div className="console-two-columns">
                <section className="lg-glass console-card">
                  <div className="glass-card-head">
                    <strong><Server size={15} /> 服务状态</strong>
                  </div>
                  <div className="console-service-list">
                    {overview.services.map((s) => (
                      <div key={s.id} className="console-service-row">
                        <div>
                          <strong>{s.name}</strong>
                          <small>{s.detail}</small>
                        </div>
                        <StatusBadge tone={s.state === "healthy" ? "success" : s.state === "configured" ? "info" : "neutral"} dot>
                          {s.state === "healthy" ? "运行正常" : s.state === "configured" ? "已配置" : "未配置"}
                        </StatusBadge>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="lg-glass console-card">
                  <div className="glass-card-head">
                    <strong><Database size={15} /> 资源与业务统计</strong>
                  </div>
                  <div className="console-count-grid">
                    <div><strong className="tabular">{num(overview.accounts.registered)}</strong><span>正式账号</span></div>
                    <div><strong className="tabular">{num(overview.accounts.guests)}</strong><span>访客</span></div>
                    <div><strong className="tabular">{num(overview.storage.messages)}</strong><span>消息</span></div>
                    <div><strong className="tabular">{num(overview.storage.interviews)}</strong><span>面试</span></div>
                    <div><strong className="tabular">{num(overview.storage.growthPlans)}</strong><span>成长计划</span></div>
                    <div><strong className="tabular">{fmtBytes(overview.resources.processMemoryBytes)}</strong><span>应用内存</span></div>
                  </div>
                  <div className="console-host-summary">
                    <span>主机配置：{overview.resources.cpuCount} 核处理器</span>
                    <span>可用磁盘：{fmtBytes(overview.resources.diskFreeBytes)}</span>
                  </div>
                </section>
              </div>

              <section className="lg-glass ui-table-shell">
                <div className="ui-table-toolbar"><strong>接口分布</strong></div>
                {overview.endpoints.length ? (
                  <div className="ui-table-scroll">
                    <table className="ui-table">
                      <thead><tr><th>接口</th><th>请求次数</th><th>错误次数</th><th>平均耗时</th></tr></thead>
                      <tbody>
                        {overview.endpoints.map((row) => (
                          <tr key={row.route}>
                            <td className="console-mono">{row.route}</td>
                            <td className="tabular">{num(row.requests)}</td>
                            <td className="tabular">{num(row.errors)}</td>
                            <td className="tabular">{fmtDuration(row.averageMs)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <Empty>尚无接口调用记录。</Empty>}
              </section>
            </>
          ) : null}

          {view === "users" ? (
            <section className="lg-glass ui-table-shell">
              <div className="ui-table-toolbar">
                <form className="console-search-form flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); setQuery(search); setPage(1); }}>
                  <GlassInput
                    size="sm"
                    icon={<Search size={14} />}
                    aria-label="搜索账号昵称"
                    placeholder="搜索账号昵称"
                    value={search}
                    clearable
                    clearLabel="清空"
                    className="w-[220px]"
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <GlassButton type="submit" tone="secondary" size="sm">搜索</GlassButton>
                </form>
                <select value={kind} className="entry-select" aria-label="账号类型" onChange={(e) => { setKind(e.target.value); setPage(1); }}>
                  <option value="user">正式账号</option>
                  <option value="demo">访客身份</option>
                  <option value="all">全部账号</option>
                </select>
              </div>
              {accounts?.rows.length ? (
                <>
                  <div className="ui-table-scroll">
                    <table className="ui-table">
                      <thead><tr><th>账号</th><th>角色</th><th>状态</th><th>最近登录</th><th>会话</th><th>模型调用</th><th>操作</th></tr></thead>
                      <tbody>
                        {accounts.rows.map((account) => (
                          <tr key={account.userId}>
                            <td>
                              <strong>{account.nickname}</strong>
                              <small className="console-cell-sub">{account.accountKind === "demo" ? `访客 · ${account.userId.slice(-8)}` : `注册于 ${fmtDate(account.createdAt)}`}</small>
                            </td>
                            <td>
                              <StatusBadge tone={account.role === "admin" ? "success" : "neutral"}>
                                {account.role === "admin" ? "管理员" : account.accountKind === "demo" ? "访客" : "普通用户"}
                              </StatusBadge>
                            </td>
                            <td>
                              <StatusBadge tone={account.status === "active" ? "success" : "warning"}>
                                {account.status === "active" ? "正常" : "已停用"}
                              </StatusBadge>
                            </td>
                            <td className="tabular">{fmtDate(account.lastLoginAt)}</td>
                            <td className="tabular">{account.activeSessions}</td>
                            <td className="tabular">{num(account.modelCalls)}</td>
                            <td>
                              {account.role === "admin" ? (
                                <StatusBadge tone="neutral">服务器维护</StatusBadge>
                              ) : (
                                <div className="flex items-center gap-2 flex-wrap">
                                  <GlassButton
                                    tone="secondary"
                                    size="sm"
                                    className="!h-7 !px-3 !text-[12px] !shadow-none"
                                    disabled={Boolean(pendingUser)}
                                    onClick={() => void manage(account, account.status === "active" ? "disable" : "enable")}
                                  >
                                    {account.status === "active" ? "停用" : "恢复"}
                                  </GlassButton>
                                  <GlassButton
                                    tone="secondary"
                                    size="sm"
                                    className="!h-7 !px-3 !text-[12px] !shadow-none"
                                    disabled={Boolean(pendingUser)}
                                    onClick={() => void manage(account, "revoke-sessions")}
                                  >
                                    撤销会话
                                  </GlassButton>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination data={accounts} onPage={setPage} />
                </>
              ) : !loading ? <Empty>没有符合条件的账号。</Empty> : null}
            </section>
          ) : null}

          {view === "requests" ? (
            <section className="lg-glass ui-table-shell">
              <div className="ui-table-toolbar">
                <div>
                  <h2 style={{ margin: 0, fontSize: 15 }}>接口调用记录</h2>
                </div>
                <label className="console-checkbox">
                  <input type="checkbox" checked={failed} onChange={(e) => { setFailed(e.target.checked); setPage(1); }} />
                  <span>仅看错误</span>
                </label>
              </div>
              {requests?.rows.length ? (
                <>
                  <div className="ui-table-scroll">
                    <table className="ui-table">
                      <thead><tr><th>时间</th><th>接口 / 任务</th><th>状态</th><th>耗时</th><th>模型</th><th>输入 / 输出 Token</th></tr></thead>
                      <tbody>
                        {requests.rows.map((row) => (
                          <tr key={row.id}>
                            <td className="tabular">{fmtDate(row.occurredAt)}</td>
                            <td>
                              <span className="console-mono">{row.route}</span>
                              <small className="console-cell-sub">{row.task || row.method}</small>
                            </td>
                            <td><StatusBadge tone={row.status < 400 ? "success" : row.status < 500 ? "warning" : "danger"}>{row.status}</StatusBadge></td>
                            <td className="tabular">{fmtDuration(row.durationMs)}</td>
                            <td>{row.model || "—"}</td>
                            <td className="tabular">
                              {row.inputTokens === null ? "—" : (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                  <ArrowDownLeft size={12} />{num(row.inputTokens)}
                                  <ArrowUpRight size={12} />{num(row.outputTokens)}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination data={requests} onPage={setPage} />
                </>
              ) : !loading ? <Empty>尚无符合条件的调用记录。</Empty> : null}
            </section>
          ) : null}

          {view === "audit" ? (
            <section className="lg-glass ui-table-shell">
              <div className="ui-table-toolbar"><strong>管理操作记录</strong></div>
              {audit?.rows.length ? (
                <>
                  <div className="ui-table-scroll">
                    <table className="ui-table">
                      <thead><tr><th>时间</th><th>操作人</th><th>操作</th><th>目标账号</th><th>详情</th></tr></thead>
                      <tbody>
                        {audit.rows.map((row) => (
                          <tr key={row.id}>
                            <td className="tabular">{fmtDate(row.occurredAt)}</td>
                            <td>{row.actor}</td>
                            <td>{ACTION_NAMES[row.action] || row.action}</td>
                            <td>{row.target}</td>
                            <td>{row.detail === "admin" ? "授予管理员" : row.detail === "user" ? "设为普通用户" : row.detail || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination data={audit} onPage={setPage} />
                </>
              ) : !loading ? <Empty>尚无管理操作记录。</Empty> : null}
            </section>
          ) : null}

          <footer className="console-footer">
            <span>孔明职配 · 服务控制台</span>
            <span>{updatedAt ? `最近更新 ${fmtDate(updatedAt)}` : "等待数据"}</span>
          </footer>
        </div>
      </section>
    </WorkbenchShell>
  );
}
