/**
 * SynVow 个人中心对话框
 */
import { $el, getToken, injectStyle, authedGet, postJson, putJson, escapeHtml } from "./dom.js";
import { showLoginDialog, clearAuthFile } from "./synvow_login.js";

const SUPPORT_WECHAT_ID = "manhualvren";
const UPGRADE_QR_SRC = "/extensions/Comfyui_SynVow_api/wx.png";
const ROLE_LABELS = {
    user: "普通用户",
    business: "企业用户",
    moderator: "管理员",
    admin: "超级管理员",
    super_admin: "超级管理员(系统)",
};

let profileDialog = null;

export function showProfileDialog() {
    if (profileDialog) {
        profileDialog.remove();
        profileDialog = null;
    }

    injectStyle("sv-profile-style", `
        .sv-profile-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.7); display:flex; justify-content:center; align-items:center; z-index:10001; }
        .sv-profile-dialog { background:linear-gradient(180deg,#1a2a3a,#0d1a24); border-radius:12px; padding:30px; box-sizing:border-box; width:700px; font-size:14px; color:#e2e8f0; max-width:94vw; max-height:86vh; overflow:auto; position:relative; }
        .sv-team { margin-top:16px; max-height:280px; overflow:auto; padding-top:12px; border-top:1px solid #334455; }
        .sv-team-head { color:#8899aa; font-size:14px; margin-bottom:10px; }
        .sv-team-line { display:flex; gap:8px; margin-bottom:10px; }
        .sv-team-input { width:160px; background:#0d1a24; border:1px solid #334455; border-radius:4px; padding:6px 10px; color:white; }
        .sv-team-table { width:100%; border-collapse:collapse; font-size:13px; }
        .sv-team-table th, .sv-team-table td { padding:8px 6px; border-bottom:1px solid #334455; text-align:left; white-space:nowrap; color:white; }
        .sv-team-table th { color:#8899aa; font-weight:normal; }
        .sv-team-ops { display:flex; flex-wrap:wrap; gap:6px; }
        .sv-team-note { margin-top:10px; color:#8899aa; font-size:12px; line-height:1.6; }
        .sv-team-yes { color:#22c55e; border-color:#22c55e; }
        .sv-team-no { color:#ef4444; border-color:#ef4444; }
        .sv-team-id { color:#2dd4bf; font-weight:700; }
        .sv-profile-title { color:#2dd4bf; font-size:18px; font-weight:bold; margin-bottom:20px; display:flex; align-items:center; gap:8px; }
        .sv-profile-close { position:absolute; top:16px; right:16px; background:none; border:none; color:#667788; font-size:24px; cursor:pointer; }
        .sv-profile-close:hover { color:white; }
        .sv-profile-loading { text-align:center; color:#667788; padding:40px; }
        .sv-profile-row { display:flex; align-items:center; margin-bottom:16px; flex-wrap:wrap; gap:8px; }
        .sv-profile-label { color:#8899aa; font-size:14px; }
        .sv-profile-value { color:white; font-size:14px; font-weight:bold; }
        .sv-profile-link { color:#2dd4bf; font-size:13px; cursor:pointer; }
        .sv-profile-link:hover { text-decoration:underline; }
        .sv-profile-muted { color:#8899aa; font-weight:normal; }
        .sv-profile-copy { width:14px; height:14px; cursor:pointer; color:#8899aa; flex-shrink:0; }
        .sv-profile-copy:hover { color:#2dd4bf; }
        .sv-profile-ml-auto { margin-left:auto; }
        .sv-profile-ml { margin-left:24px; }
        .sv-profile-id { margin-top:-10px; margin-bottom:12px; }
        .sv-profile-id .sv-profile-muted { font-size:13px; }
        .sv-currency-unit { font-size:10px; margin-left:4px; }
        .sv-profile-stat { text-align:left; margin-bottom:24px; padding:16px 20px; background:#1e3a4a; border-radius:8px; }
        .sv-profile-bindings { column-gap:16px; }
        .sv-profile-bindings > div { display:flex; align-items:center; gap:4px; }
        .sv-profile-bindings .sv-profile-value { margin-left:-4px; }
        #sv-balance-reminder { font-size:13px; color:#b5c4d2; }
        #sv-balance-reminder [role="switch"] { display:flex; align-items:center; box-sizing:border-box; width:30px; height:17px; padding:2px; border:0; border-radius:12px; background:#89939d; cursor:pointer; }
        #sv-balance-reminder [role="switch"]::before { content:""; width:13px; height:13px; border-radius:50%; background:white; }
        #sv-balance-reminder [aria-checked="true"] { background:#14b8a6; justify-content:flex-end; }
        #sv-balance-reminder .sv-team-input { width:96px; padding:3px 6px; font:inherit; }
        #sv-balance-reminder .sv-profile-link { background:none; border:0; padding:0; }
        #sv-balance-reminder button:disabled { opacity:.55; cursor:default; }
        .sv-profile-stat-label { color:#8899aa; font-size:12px; margin-bottom:4px; }
        .sv-profile-stat-value { color:#2dd4bf; font-size:18px; font-weight:bold; }
        .sv-profile-bind-status { padding:2px 8px; border-radius:999px; font-size:12px; }
        .sv-profile-bind-yes { background:#22c55e20; color:#22c55e; }
        .sv-profile-bind-no { background:#ef444420; color:#ef4444; }
        .sv-profile-btn { background:#1e3a4a; border:1px solid #334455; border-radius:4px; padding:6px 12px; color:white; font-size:13px; cursor:pointer; }
        .sv-profile-btn:hover { border-color:#2dd4bf; }
        .sv-profile-btn-danger { border-color:#ef4444; color:#ef4444; }
        .sv-profile-btn-danger:hover { background:#ef444420; }
        .sv-wechat-qr-modal { position:fixed; inset:0; background:rgba(0,0,0,0.8); display:flex; justify-content:center; align-items:center; z-index:10003; }
        .sv-wechat-qr-box { background:#1a2a3a; border-radius:12px; padding:24px; text-align:center; width:280px; }
        .sv-wechat-qr-title { color:#2dd4bf; font-size:16px; font-weight:bold; margin-bottom:16px; }
        .sv-wechat-qr-tip { color:#8899aa; font-size:13px; margin-bottom:16px; }
        .sv-wechat-qr-close { background:#1e3a4a; border:1px solid #334455; border-radius:4px; padding:6px 16px; color:white; font-size:13px; cursor:pointer; }
        .sv-role-tag { display:inline-flex; align-items:center; padding:3px 12px; border-radius:999px; font-size:13px; font-weight:500; }
        .sv-role-user { background:#f1f5f9; color:#64748b; }
        .sv-role-business { background:#f59e0b20; color:#fbbf24; }
        .sv-role-moderator { background:#eef4ff; color:#3b82f6; }
        .sv-role-admin { background:#fff1e0; color:#f59e0b; }
        .sv-role-super_admin { background:#f3e8ff; color:#9333ea; }
        .sv-upgrade-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.72); display:flex; justify-content:center; align-items:center; z-index:10004; }
        .sv-upgrade-card { position:relative; width:360px; padding:28px 28px 24px; border-radius:20px; background:#fff; text-align:center; }
        .sv-upgrade-head { display:flex; align-items:flex-start; gap:12px; text-align:left; margin-bottom:20px; padding-right:16px; }
        .sv-upgrade-icon { width:40px; height:40px; flex-shrink:0; }
        .sv-upgrade-title { font-size:18px; font-weight:700; color:#0f172a; line-height:1.3; }
        .sv-upgrade-sub { margin-top:6px; font-size:13px; line-height:1.55; color:#64748b; }
        .sv-upgrade-qr-wrap { width:188px; height:188px; margin:0 auto; padding:10px; border-radius:16px; background:linear-gradient(180deg,#f0fdf4,#fff); border:1px solid #d1fae5; box-sizing:border-box; }
        .sv-upgrade-qr { width:100%; height:100%; object-fit:contain; display:block; border-radius:8px; background:#fff; }
        .sv-upgrade-scan { margin-top:14px; font-size:14px; font-weight:600; color:#07c160; }
        .sv-upgrade-id { display:inline-flex; align-items:center; gap:6px; margin-top:8px; padding:6px 12px; border-radius:999px; background:#f0fdf4; color:#166534; font-size:13px; font-weight:600; }
        .sv-upgrade-id svg { width:16px; height:16px; }
    `);

    const contentDiv = $el("div", {}, [
        $el("div.sv-profile-loading", { textContent: "加载中..." })
    ]);

    profileDialog = $el("div.sv-profile-overlay", {}, [
        $el("div.sv-profile-dialog", {}, [
            $el("button.sv-profile-close", { textContent: "×", onclick: hideProfileDialog }),
            $el("div.sv-profile-title", { innerHTML: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:18px;height:18px"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> 个人中心` }),
            contentDiv
        ])
    ]);

    document.body.appendChild(profileDialog);

    // 加载数据
    loadProfile();

    async function loadProfile() {
        const token = getToken();
        if (!token) {
            profileDialog.remove();
            profileDialog = null;
            showLoginDialog();
            return;
        }

        let user = JSON.parse(localStorage.getItem("sv_user") || "{}");

        try {
            const [summaryRes, userRes] = await Promise.all([
                authedGet("/account/summary", token).catch(() => null),
                authedGet("/user/info", token).catch(() => null),
            ]);
            if (!contentDiv.isConnected || token !== getToken()) return;
            if (userRes?.code === 200 && userRes.data) {
                user = { ...user, ...userRes.data };
                localStorage.setItem("sv_user", JSON.stringify(user));
            }
            if (summaryRes?.code === 200 && summaryRes.data) {
                const summary = summaryRes.data;
                const userId = user.id || user.user_id || "";
                const displayName = user.nickname || user.phone_number || user.email || "用户";
                const roleKey = ROLE_LABELS[user.role] ? user.role : "user";
                const roleLabel = ROLE_LABELS[roleKey];
                const wechatBound = !!(user.wechat_openid || user.openid);
                const fmt = (v) => parseFloat(v ?? 0).toFixed(2);
                const copySvg = `<svg class="sv-profile-copy" id="sv-copy-id-btn" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;

                contentDiv.innerHTML = `
                    <div class="sv-profile-row">
                        <span class="sv-profile-label">账户昵称：</span>
                        <span class="sv-profile-value">${escapeHtml(displayName)}</span>
                        <span class="sv-profile-link" id="sv-edit-nickname-btn">修改昵称</span>
                        <span class="sv-profile-label sv-profile-ml">角色：</span>
                        <span class="sv-role-tag sv-role-${roleKey}">${escapeHtml(roleLabel)}</span>
                        ${roleKey === "user" ? `<span class="sv-profile-link" id="sv-upgrade-btn">升级了解</span>` : ""}
                        <span class="sv-profile-link sv-profile-btn-danger sv-profile-ml-auto" id="sv-logout-btn">退出登录</span>
                    </div>
                    <div class="sv-profile-row sv-profile-id">
                        <span class="sv-profile-label">用户ID：</span>
                        <span class="sv-profile-value sv-profile-muted">${userId || "-"}</span>
                        ${userId ? copySvg : ""}
                        <span class="sv-profile-label sv-profile-ml">密码管理</span>
                        <span class="sv-profile-link" id="sv-set-pwd-btn">设置密码</span>
                        <span class="sv-profile-link" id="sv-change-pwd-btn">修改密码</span>
                    </div>
                    <div class="sv-profile-stat">
                        <div class="sv-profile-stat-label">当前余额</div>
                        <div class="sv-profile-stat-value">${fmt(summary.current_balance ?? summary.balance)}<span class="sv-currency-unit">星币</span></div>
                    </div>
                    <div class="sv-profile-row sv-profile-bindings">
                        <div>
                            <span class="sv-profile-label">手机号：</span>
                            <span class="sv-profile-value">${escapeHtml(maskPhone(user.phone_number))}</span>
                            ${user.phone_number
                                ? `<span class="sv-profile-bind-status sv-profile-bind-yes">已绑定</span>`
                                : `<span class="sv-profile-bind-status sv-profile-bind-no">未绑定</span><span class="sv-profile-link" id="sv-bind-phone-btn">绑定</span>`
                            }
                        </div>
                        <div>
                            <span class="sv-profile-label">微信：</span>
                            ${wechatBound
                                ? `<span class="sv-profile-bind-status sv-profile-bind-yes">已绑定</span>`
                                : `<span class="sv-profile-bind-status sv-profile-bind-no">未绑定</span><span class="sv-profile-link" id="sv-bind-wechat-btn">绑定</span>`
                            }
                        </div>
                        <div>
                            <span class="sv-profile-label">邮箱：</span>
                            <span class="sv-profile-value">${escapeHtml(maskEmail(user.email))}</span>
                            ${user.email
                                ? `<span class="sv-profile-bind-status sv-profile-bind-yes">已绑定</span>`
                                : `<span class="sv-profile-bind-status sv-profile-bind-no">未绑定</span><span class="sv-profile-link" id="sv-bind-email-btn">绑定</span>`
                            }
                        </div>
                    </div>
                    <div class="sv-profile-row" id="sv-balance-reminder"></div>
                    <div id="sv-team-root"></div>
                `;

                renderReminder(contentDiv.querySelector("#sv-balance-reminder"), token, !!user.phone_number);
                document.getElementById('sv-edit-nickname-btn').onclick = () => showEditNicknameDialog(user.nickname || '');
                document.getElementById('sv-change-pwd-btn').onclick = () => {
                    if (!user.phone_number) { alert('请先绑定手机号码再修改密码'); return; }
                    showChangePasswordDialog();
                };
                document.getElementById('sv-set-pwd-btn').onclick = () => {
                    if (!user.phone_number) { alert('请先绑定手机号码再重置'); return; }
                    showSetPasswordDialog(user.phone_number);
                };
                const copyBtn = document.getElementById('sv-copy-id-btn');
                if (copyBtn) copyBtn.onclick = () => copyText(String(userId), 'ID已复制');
                const bindBtn = document.getElementById('sv-bind-phone-btn');
                if (bindBtn) bindBtn.onclick = () => showBindAccountDialog('phone');
                const bindEmailBtn = document.getElementById('sv-bind-email-btn');
                if (bindEmailBtn) bindEmailBtn.onclick = () => showBindAccountDialog('email');
                const bindWechatBtn = document.getElementById('sv-bind-wechat-btn');
                if (bindWechatBtn) bindWechatBtn.onclick = () => startWechatBind(token, user);
                const upgradeBtn = document.getElementById('sv-upgrade-btn');
                if (upgradeBtn) upgradeBtn.onclick = showUpgradeDialog;
                const logoutBtn = document.getElementById('sv-logout-btn');
                renderTeam(token);
                if (logoutBtn) logoutBtn.onclick = () => {
                    if (confirm('确定要退出登录吗？')) {
                        localStorage.removeItem('sv_token');
                        localStorage.removeItem('sv_refresh_token');
                        localStorage.removeItem('sv_user');
                        clearAuthFile();
                        hideProfileDialog();
                        window.synvowRefreshAccount?.();
                    }
                };
            } else {
                contentDiv.innerHTML = `<div class="sv-profile-loading">${summaryRes?.message || '获取信息失败'}</div>`;
            }
        } catch (e) {
            contentDiv.innerHTML = '<div class="sv-profile-loading">网络错误，请稍后重试</div>';
        }
    }

}

const TEAM_NOTE = "说明：按用户 ID 邀请。对方同意后默认成员自己扣费，主账号可以改成主账号扣费。主账号扣费只扣主账号余额，这时才显示总消耗。成员退出需要申请，主账号同意后才解除。同一人再次加入仍是原来的关系，已用额度保留。";

export function teamHasApply(data) {
    return data?.mine?.status === 1 || (data?.owned || []).some((row) => row.exit_requested);
}

function teamToast(msg, error) {
    const toast = document.createElement("div");
    toast.className = "sv-toast" + (error ? " error" : " success");
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function askTeam(title, id, before, after, run) {
    const overlay = document.createElement("div");
    overlay.className = "sv-profile-overlay";
    overlay.style.zIndex = "10005";
    overlay.innerHTML = `
        <div class="sv-profile-dialog" style="width:420px;">
            <div class="sv-profile-title">${escapeHtml(title)}</div>
            <div style="color:white;font-size:14px;line-height:1.6;margin-bottom:20px;">${escapeHtml(before)}<span class="sv-team-id">${escapeHtml(String(id))}</span>${escapeHtml(after)}</div>
            <div style="display:flex;justify-content:flex-end;gap:8px;">
                <button class="sv-profile-btn" id="sv-team-cancel">取消</button>
                <button class="sv-profile-btn" id="sv-team-ok" style="background:#2dd4bf;border-color:#2dd4bf;">确定</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector("#sv-team-cancel").onclick = () => overlay.remove();
    overlay.querySelector("#sv-team-ok").onclick = async () => {
        overlay.remove();
        await run();
    };
}

async function renderTeam(token) {
    const root = document.getElementById("sv-team-root");
    if (!root) return;
    let data = {};
    try {
        const res = await authedGet("/account/team", token);
        if (res.code !== 200) {
            root.innerHTML = `<div class="sv-team"><div class="sv-team-head">团队</div><div class="sv-team-note">${escapeHtml(res.message || "加载失败")}</div></div>`;
            return;
        }
        data = res.data || {};
        window.dispatchEvent(new CustomEvent("sv-team-apply", { detail: teamHasApply(data) }));
    } catch {
        root.innerHTML = `<div class="sv-team"><div class="sv-team-head">团队</div><div class="sv-team-note">加载失败</div></div>`;
        return;
    }
    const role = data.role || "independent";
    const mine = data.mine;
    const owned = data.owned || [];
    let body = `<div class="sv-team"><div class="sv-team-head">团队</div>`;
    if (role === "pending" && mine) {
        body += teamTable(["主账号", "状态", "操作"], [[
            mine.owner_id, "待同意",
            `<button class="sv-profile-btn sv-team-yes" data-act="accept">同意</button><button class="sv-profile-btn sv-team-no" data-act="reject">拒绝</button>`,
        ]], mine.id, mine.owner_id);
    } else if (role === "member" && mine) {
        body += teamTable(["主账号", "扣费方式", "已用额度", "操作"], [[
            mine.owner_id,
            mine.billing_mode === 2 ? "主账号" : "成员自己",
            mine.billing_mode === 2 ? mine.used_amount : "-",
            mine.exit_requested
                ? `<button class="sv-profile-btn" data-act="exit-cancel">取消退出申请</button>`
                : `<button class="sv-profile-btn sv-team-no" data-act="exit">申请退出</button>`,
        ]], mine.id, mine.owner_id);
    } else {
        body += `<div class="sv-team-line"><input class="sv-team-input" id="sv-team-invite" placeholder="用户 ID"><button class="sv-profile-btn" id="sv-team-invite-btn">邀请</button></div>`;
        if (owned.length) {
            body += `<table class="sv-team-table"><thead><tr><th>成员</th><th>状态</th><th>扣费方式</th><th>总消耗/本月/上个月</th><th>操作</th></tr></thead><tbody>`;
            for (const row of owned) {
                const joined = row.status === 2;
                const ownerPay = row.billing_mode === 2;
                const ops = joined
                    ? `<button class="sv-profile-btn" data-act="detail" data-member="${row.member_id}">详情</button>
                       <button class="sv-profile-btn" data-act="billing" data-mode="${ownerPay ? 1 : 2}">${ownerPay ? "改为成员扣费" : "改为主账号扣费"}</button>
                       ${row.exit_requested ? `<button class="sv-profile-btn sv-team-yes" data-act="exit-approve">同意退出</button><button class="sv-profile-btn sv-team-no" data-act="exit-reject">拒绝退出</button>` : ""}
                       <button class="sv-profile-btn sv-team-no" data-act="delete">删除</button>`
                    : `<button class="sv-profile-btn" data-act="cancel">取消邀请</button>`;
                body += `<tr data-id="${row.id}" data-user="${row.member_id}">
                    <td>${row.member_id}</td>
                    <td>${joined ? "已加入" : "待同意"}</td>
                    <td>${joined ? (ownerPay ? "主账号" : "成员自己") : "-"}</td>
                    <td>${joined && ownerPay ? `${row.used_amount}/${row.month_amount}/${row.last_month_amount}` : "-"}</td>
                    <td class="sv-team-ops">${ops}</td>
                </tr>`;
            }
            body += `</tbody></table>`;
        }
    }
    body += `<div class="sv-team-note">${TEAM_NOTE}</div></div>`;
    root.innerHTML = body;
    root.querySelector("#sv-team-invite-btn")?.addEventListener("click", async () => {
        const id = Number(root.querySelector("#sv-team-invite").value);
        if (!id) { teamToast("未查到该用户", true); return; }
        const res = await postJson("/account/team/invite", { user_id: id }, token);
        if (res.code !== 200) teamToast(res.message || "邀请失败", true);
        else renderTeam(token);
    });
    root.querySelectorAll("[data-act]").forEach((btn) => {
        btn.onclick = () => {
            const tr = btn.closest("tr");
            const id = Number(tr?.dataset.id || mine?.id);
            const user = Number(tr?.dataset.user || mine?.owner_id);
            const act = btn.dataset.act;
            if (act === "detail") { openTeamCharges(token, Number(btn.dataset.member)); return; }
            const text = {
                accept: ["同意邀请", "确定同意主账号 ", " 的邀请吗？"],
                reject: ["拒绝邀请", "确定拒绝主账号 ", " 的邀请吗？"],
                exit: ["申请退出", "确定向主账号 ", " 申请退出吗？"],
                "exit-cancel": ["取消退出申请", "确定取消向主账号 ", " 的退出申请吗？"],
                billing: ["修改扣费", "确定将用户 ", btn.dataset.mode === "2" ? " 改为主账号扣费吗？" : " 改为成员自己扣费吗？"],
                "exit-approve": ["同意退出", "确定同意用户 ", " 退出吗？"],
                "exit-reject": ["拒绝退出", "确定拒绝用户 ", " 的退出申请吗？"],
                delete: ["删除成员", "确定删除用户 ", " 吗？"],
                cancel: ["取消邀请", "确定取消对用户 ", " 的邀请吗？"],
            }[act];
            askTeam(text[0], user, text[1], text[2], async () => {
                const body = act === "billing" ? { mode: Number(btn.dataset.mode) } : {};
                const res = await postJson(`/account/team/${id}/${act}`, body, token);
                if (res.code !== 200) teamToast(res.message || "操作失败", true);
                else renderTeam(token);
            });
        };
    });
}

function teamTable(heads, rows, id, user) {
    const head = heads.map((item) => `<th>${item}</th>`).join("");
    const body = rows.map((cols) => `<tr data-id="${id}" data-user="${user}">${cols.map((col, i) => `<td${i === cols.length - 1 ? ' class="sv-team-ops"' : ""}>${col}</td>`).join("")}</tr>`).join("");
    return `<table class="sv-team-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

async function openTeamCharges(token, memberId, page = 1) {
    let box = document.getElementById("sv-team-charges");
    if (!box) {
        box = document.createElement("div");
        box.id = "sv-team-charges";
        box.className = "sv-profile-overlay";
        box.style.zIndex = "10005";
        document.body.appendChild(box);
    }
    const res = await authedGet(`/account/consumption-records?page=${page}&page_size=10&member_id=${memberId}`, token);
    const failed = !res || res.code !== 200;
    const list = failed ? [] : (res.data?.list || []);
    const total = failed ? 0 : Number(res.data?.total || 0);
    const pages = failed ? 1 : Number(res.data?.total_pages ?? (Math.ceil(total / 10) || 1));
    const rows = list.map((row) => {
        const amount = parseFloat(row.amount || 0);
        const shown = Number.isFinite(amount) && amount !== 0 ? `-¥${amount.toFixed(6)}` : "-";
        const time = new Date(row.created_at);
        const when = Number.isNaN(time.getTime()) ? String(row.created_at || "") : time.toLocaleString("zh-CN");
        return `<tr><td>${escapeHtml(when)}</td><td>${escapeHtml(row.custom_name || row.model_name || "-")}</td><td>${shown}</td></tr>`;
    }).join("");
    const body = failed
        ? `<div class="sv-team-note">${escapeHtml(res?.message || "加载失败")}</div>`
        : total === 0
            ? `<div class="sv-team-note">没有主账号支付的记录</div>`
            : `<table class="sv-team-table"><thead><tr><th>时间</th><th>模型</th><th>金额</th></tr></thead><tbody>${rows}</tbody></table>`;
    box.innerHTML = `
        <div class="sv-profile-dialog" style="width:640px;">
            <button class="sv-profile-close" type="button">×</button>
            <div class="sv-profile-title">成员 ${memberId} 的明细</div>
            ${body}
            ${pages > 1 ? `<div style="display:flex;justify-content:center;gap:12px;margin-top:12px;"><button class="sv-profile-btn" id="sv-charge-prev" ${page <= 1 ? "disabled" : ""}>上一页</button><span class="sv-profile-label">第 ${page}/${pages} 页，共 ${total} 条</span><button class="sv-profile-btn" id="sv-charge-next" ${page >= pages ? "disabled" : ""}>下一页</button></div>` : ""}
        </div>`;
    box.querySelector(".sv-profile-close").onclick = () => box.remove();
    box.querySelector("#sv-charge-prev")?.addEventListener("click", () => openTeamCharges(token, memberId, page - 1));
    box.querySelector("#sv-charge-next")?.addEventListener("click", () => openTeamCharges(token, memberId, page + 1));
}

export function hideProfileDialog() {
    if (profileDialog) profileDialog.style.display = "none";
}

function wechatIconSvg() {
    return `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="24" cy="24" r="24" fill="#07C160"/><path d="M19.5 14C14.25 14 10 17.58 10 22C10 24.17 11.08 26.13 12.83 27.55L12 31L15.83 29.17C17 29.5 18.25 29.67 19.5 29.67C19.67 29.67 19.83 29.67 20 29.63C19.67 28.79 19.5 27.92 19.5 27C19.5 22.58 23.58 19 28.5 19C28.83 19 29.17 19.04 29.5 19.08C28.5 16.08 24.33 14 19.5 14Z" fill="white"/><ellipse cx="15.5" cy="20.5" rx="1.5" ry="1.5" fill="#07C160"/><ellipse cx="23.5" cy="20.5" rx="1.5" ry="1.5" fill="#07C160"/><path d="M28.5 21C24.36 21 21 23.69 21 27C21 30.31 24.36 33 28.5 33C29.5 33 30.42 32.83 31.25 32.54L34.5 34L33.83 31.25C35.17 30.08 36 28.58 36 27C36 23.69 32.64 21 28.5 21Z" fill="white"/><ellipse cx="26" cy="26.5" rx="1.25" ry="1.25" fill="#07C160"/><ellipse cx="31" cy="26.5" rx="1.25" ry="1.25" fill="#07C160"/></svg>`;
}

function showUpgradeDialog() {
    const overlay = document.createElement("div");
    overlay.className = "sv-upgrade-overlay";
    overlay.innerHTML = `
        <div class="sv-upgrade-card">
            <button class="sv-profile-close" type="button" style="color:#94a3b8">×</button>
            <div class="sv-upgrade-head">
                <div class="sv-upgrade-icon">${wechatIconSvg()}</div>
                <div>
                    <div class="sv-upgrade-title">升级了解</div>
                    <div class="sv-upgrade-sub">添加客服微信，了解升级套餐及优惠政策。</div>
                </div>
            </div>
            <div class="sv-upgrade-qr-wrap">
                <img class="sv-upgrade-qr" src="${UPGRADE_QR_SRC}" alt="微信扫一扫">
            </div>
            <div class="sv-upgrade-scan">微信扫一扫</div>
            <div class="sv-upgrade-id">${wechatIconSvg()}<span>${escapeHtml(SUPPORT_WECHAT_ID)}</span></div>
        </div>
    `;
    const close = () => overlay.remove();
    overlay.querySelector(".sv-profile-close").onclick = close;
    document.body.appendChild(overlay);
}

async function startWechatBind(token, user) {
    const userId = user.id || user.user_id;
    if (!userId) { alert('无法获取用户信息，请重新登录'); return; }

    // 1. 获取绑定 URL
    let bindUrl, state;
    try {
        const data = await postJson("/auth/wechat/bind/url", { user_id: Number(userId) }, token);
        if (data.code !== 200 || !data.data) { alert(data.message || '获取微信授权链接失败'); return; }
        bindUrl = data.data.bind_url || data.data.login_url || data.data.url;
        state = data.data.state;
        if (!state) { try { state = new URL(bindUrl).searchParams.get('state'); } catch(e) {} }
        if (!bindUrl) { alert('返回数据中未找到授权链接'); return; }
    } catch(e) { alert('网络错误，请稍后重试'); return; }

    // 2. 用 iframe 内嵌微信扫码页（与登录流程一致）
    const iframeSrc = (() => {
        try {
            const u = new URL(bindUrl);
            const appid = u.searchParams.get("appid");
            const redirectUri = u.searchParams.get("redirect_uri");
            const st = u.searchParams.get("state");
            return `https://open.weixin.qq.com/connect/qrconnect?appid=${appid}&scope=snsapi_login&redirect_uri=${encodeURIComponent(redirectUri)}&state=${st}&login_type=jssdk&self_redirect=true&style=black`;
        } catch (_) { return bindUrl; }
    })();

    const qrModal = document.createElement('div');
    qrModal.className = 'sv-wechat-qr-modal';
    qrModal.innerHTML = `
        <div class="sv-wechat-qr-box">
            <div class="sv-wechat-qr-title">微信扫码绑定</div>
            <iframe class="sv-wechat-qr-iframe" src="${iframeSrc}" style="width:300px;height:400px;border:none;border-radius:8px;background:#fff;"></iframe>
            <div class="sv-wechat-qr-tip" id="sv-wechat-bind-tip">请使用微信扫码完成绑定</div>
            <button class="sv-wechat-qr-close" id="sv-wechat-qr-close-btn">取消</button>
        </div>
    `;
    document.body.appendChild(qrModal);

    let pollTimer = null;
    const stopPoll = () => { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } };
    document.getElementById('sv-wechat-qr-close-btn').onclick = () => { stopPoll(); qrModal.remove(); };

    // 3. 轮询绑定状态
    if (state) {
        pollTimer = setInterval(async () => {
            try {
                const data = await postJson("/auth/wechat/bind/status", { state }, token);
                if (data.code === 200) {
                    stopPoll();
                    qrModal.remove();
                    const u = JSON.parse(localStorage.getItem('sv_user') || '{}');
                    u.wechat_openid = data.data?.openid || 'bound';
                    localStorage.setItem('sv_user', JSON.stringify(u));
                    alert('微信绑定成功！');
                    hideProfileDialog();
                    showProfileDialog();
                }
            } catch(e) { /* 忽略轮询异常 */ }
        }, 2000);
        setTimeout(() => {
            if (pollTimer) {
                stopPoll();
                const tip = document.getElementById('sv-wechat-bind-tip');
                if (tip) tip.textContent = '二维码已过期，请关闭后重试';
            }
        }, 120000);
    }
}

function showEditNicknameDialog(currentNickname) {
    const modal = document.createElement('div');
    modal.className = 'sv-profile-overlay';
    modal.style.zIndex = '10002';
    modal.innerHTML = `
        <div class="sv-profile-dialog" style="width:400px;">
            <button class="sv-profile-close" id="sv-nickname-close">×</button>
            <div class="sv-profile-title">修改昵称</div>
            <input type="text" id="sv-nickname-input" class="sv-nickname-input" value="${currentNickname}" placeholder="请输入新昵称" style="width:100%;background:#1e3a4a;border:1px solid #334455;border-radius:8px;padding:12px;color:white;font-size:14px;box-sizing:border-box;margin-bottom:16px;">
            <div style="display:flex;gap:12px;justify-content:flex-end;">
                <button class="sv-profile-btn" id="sv-nickname-cancel">取消</button>
                <button class="sv-profile-btn" id="sv-nickname-submit" style="background:#2dd4bf;border-color:#2dd4bf;">确定</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => modal.remove();
    document.getElementById('sv-nickname-close').onclick = closeModal;
    document.getElementById('sv-nickname-cancel').onclick = closeModal;

    document.getElementById('sv-nickname-submit').onclick = async () => {
        const newNickname = document.getElementById('sv-nickname-input').value.trim();
        if (!newNickname) {
            alert('请输入昵称');
            return;
        }

        const token = getToken();
        try {
            const data = await putJson("/user/info", { nickname: newNickname }, token);
            if (data.code === 200) {
                // 更新本地存储的用户信息
                const user = JSON.parse(localStorage.getItem("sv_user") || "{}");
                user.nickname = newNickname;
                localStorage.setItem("sv_user", JSON.stringify(user));
                
                alert('昵称修改成功');
                closeModal();
                // 刷新个人中心
                hideProfileDialog();
                showProfileDialog();
            } else {
                alert(data.message || '修改失败');
            }
        } catch (e) {
            alert('网络错误，请稍后重试');
        }
    };
}

function showChangePasswordDialog() {
    const modal = document.createElement('div');
    modal.className = 'sv-profile-overlay';
    modal.style.zIndex = '10002';
    modal.innerHTML = `
        <div class="sv-profile-dialog" style="width:400px;">
            <button class="sv-profile-close" id="sv-pwd-close">×</button>
            <div class="sv-profile-title">修改密码</div>
            <div style="position:relative;margin-bottom:12px;">
                <input type="password" id="sv-old-pwd" placeholder="请输入旧密码" style="width:100%;background:#1e3a4a;border:1px solid #334455;border-radius:8px;padding:12px 40px 12px 12px;color:white;font-size:14px;box-sizing:border-box;">
                <span class="sv-pwd-eye" data-target="sv-old-pwd" style="position:absolute;right:12px;top:50%;transform:translateY(-50%);cursor:pointer;color:#667788;font-size:16px;">👁</span>
            </div>
            <div style="position:relative;margin-bottom:12px;">
                <input type="password" id="sv-new-pwd" placeholder="请输入新密码（至少6位）" style="width:100%;background:#1e3a4a;border:1px solid #334455;border-radius:8px;padding:12px 40px 12px 12px;color:white;font-size:14px;box-sizing:border-box;">
                <span class="sv-pwd-eye" data-target="sv-new-pwd" style="position:absolute;right:12px;top:50%;transform:translateY(-50%);cursor:pointer;color:#667788;font-size:16px;">👁</span>
            </div>
            <div style="position:relative;margin-bottom:4px;">
                <input type="password" id="sv-confirm-pwd" placeholder="请再次输入新密码" style="width:100%;background:#1e3a4a;border:1px solid #334455;border-radius:8px;padding:12px 40px 12px 12px;color:white;font-size:14px;box-sizing:border-box;">
                <span class="sv-pwd-eye" data-target="sv-confirm-pwd" style="position:absolute;right:12px;top:50%;transform:translateY(-50%);cursor:pointer;color:#667788;font-size:16px;">👁</span>
            </div>
            <div id="sv-pwd-hint" style="color:#ef4444;font-size:12px;min-height:18px;margin-bottom:12px;"></div>
            <div style="display:flex;gap:12px;justify-content:flex-end;">
                <button class="sv-profile-btn" id="sv-pwd-cancel">取消</button>
                <button class="sv-profile-btn" id="sv-pwd-submit" style="background:#2dd4bf;border-color:#2dd4bf;">确定修改</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => modal.remove();
    document.getElementById('sv-pwd-close').onclick = closeModal;
    document.getElementById('sv-pwd-cancel').onclick = closeModal;

    // 显示/隐藏密码切换
    modal.querySelectorAll('.sv-pwd-eye').forEach(eye => {
        eye.onclick = () => {
            const input = document.getElementById(eye.dataset.target);
            if (input.type === 'password') { input.type = 'text'; eye.style.color = '#2dd4bf'; }
            else { input.type = 'password'; eye.style.color = '#667788'; }
        };
    });

    const hintEl = document.getElementById('sv-pwd-hint');
    const newPwdEl = document.getElementById('sv-new-pwd');
    const confirmPwdEl = document.getElementById('sv-confirm-pwd');
    const checkMatch = () => {
        const n = newPwdEl.value, c = confirmPwdEl.value;
        if (c && n && n !== c) {
            hintEl.textContent = '两次输入的新密码不一致';
            confirmPwdEl.style.borderColor = '#ef4444';
        } else if (n && n.length < 6) {
            hintEl.textContent = '新密码至少6位';
            confirmPwdEl.style.borderColor = '#334455';
        } else {
            hintEl.textContent = '';
            confirmPwdEl.style.borderColor = '#334455';
        }
    };
    newPwdEl.oninput = checkMatch;
    confirmPwdEl.oninput = checkMatch;

    document.getElementById('sv-pwd-submit').onclick = async () => {
        const oldPwd = document.getElementById('sv-old-pwd').value;
        const newPwd = newPwdEl.value;
        const confirmPwd = confirmPwdEl.value;

        if (!oldPwd || !newPwd || !confirmPwd) { alert('请填写完整信息'); return; }
        if (newPwd.length < 6) { alert('新密码至少6位'); return; }
        if (newPwd !== confirmPwd) { alert('两次输入的新密码不一致'); return; }

        const token = getToken();
        try {
            const data = await postJson("/auth/change-password", { old_password: oldPwd, new_password: newPwd }, token);
            if (data.code === 200) {
                alert('密码修改成功');
                closeModal();
            } else {
                alert(data.message || '修改失败');
            }
        } catch (e) {
            alert('网络错误，请稍后重试');
        }
    };
}

async function renderReminder(row, token, bound) {
    let state, busy = false;
    const label = $el("span.sv-profile-label", { textContent: "余额提醒" });
    const hint = $el("span.sv-profile-muted", { role: "status" });
    const link = (textContent, onclick) => $el("button.sv-profile-link", { type: "button", textContent, onclick });
    const toggle = $el("button", {
        type: "button", role: "switch", "aria-label": "余额提醒", disabled: true,
        "aria-checked": "false", onclick: () => sync(!state.enabled),
    });
    if (!bound) {
        row.replaceChildren(label, toggle, "请先绑定手机号", link("绑定", () => showBindAccountDialog("phone")));
        return;
    }

    const path = "/account/balance-reminder";
    const current = () => row.isConnected && token === getToken();
    function draw(edit = false) {
        const { enabled, threshold, min, max, available } = state;
        toggle.disabled = edit;
        toggle.setAttribute("aria-checked", String(enabled));
        const value = edit ? $el("input.sv-team-input", {
            type: "number", min, max, step: "0.01", value: threshold, "aria-label": "余额低于",
        }) : $el("strong", { textContent: threshold.toFixed(2) });
        row.replaceChildren(label, toggle, "余额低于", value, "星币时短信提醒");
        if (edit) {
            const save = () => {
                const n = value.valueAsNumber;
                if (!Number.isFinite(n) || n < min || n > max || Number(n.toFixed(2)) !== n) {
                    hint.textContent = `请输入 ${min} 至 ${max} 之间的金额，最多两位小数`;
                    return;
                }
                return sync(true, n);
            };
            value.onkeydown = e => {
                if (e.key === "Enter") save();
                if (e.key === "Escape" && !busy) draw();
            };
            row.append(link("保存", save), link("取消", () => draw()));
            value.focus();
        } else if (enabled) {
            row.append(link("修改", () => draw(true)));
        }
        hint.textContent = available ? "" : "短信服务暂未启用，当前仅保存设置。";
        row.append(hint);
    }

    async function sync(enabled, threshold = state?.threshold) {
        if (busy || !current()) return;
        busy = true;
        const controls = row.querySelectorAll("input, button:not(:disabled)");
        controls.forEach(el => el.disabled = true);
        try {
            const res = enabled === undefined ? await authedGet(path, token)
                : await putJson(path, { enabled, threshold }, token);
            if (!current()) return;
            if (res?.code !== 200 || !res.data) throw new Error(res?.message || "余额提醒暂不可用");
            state = res.data;
            draw();
        } catch (error) {
            if (!current()) return;
            hint.textContent = error.message || "网络错误，请稍后重试";
            if (!state) row.replaceChildren(label, toggle, hint, link("重试", () => sync()));
        } finally {
            busy = false;
            controls.forEach(el => el.disabled = false);
        }
    }
    hint.textContent = "加载中…";
    row.replaceChildren(label, toggle, hint);
    await sync();
}

function maskPhone(phone) {
    const p = String(phone || "");
    if (!p) return "";
    return p.length >= 11 ? p.substring(0, 3) + "****" + p.substring(7) : p;
}

function maskEmail(email) {
    const v = String(email || "");
    if (!v) return "";
    const at = v.indexOf("@");
    if (at <= 0) return v;
    const local = v.slice(0, at);
    const domain = v.slice(at);
    if (local.length <= 2) return `${local[0] || ""}***${domain}`;
    if (local.length <= 4) return `${local.slice(0, 1)}***${local.slice(-1)}${domain}`;
    return `${local.slice(0, 3)}***${local.slice(-2)}${domain}`;
}

function copyText(text, okMsg) {
    if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(() => alert(okMsg)).catch(() => window.prompt("复制用户ID", text));
        return;
    }
    window.prompt("复制用户ID", text);
}

function isValidMobile(phone) { return /^1\d{10}$/.test(phone); }
function isValidEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim()); }

function postAuth(path, body) {
    return postJson(path, body, getToken());
}

function openProfileModal(innerHtml) {
    const modal = document.createElement("div");
    modal.className = "sv-profile-overlay";
    modal.style.zIndex = "10002";
    modal.innerHTML = innerHtml;
    document.body.appendChild(modal);
    let timer = null;
    const close = () => { if (timer) clearInterval(timer); modal.remove(); };
    modal.querySelector(".sv-profile-close")?.addEventListener("click", close);
    return {
        modal,
        close,
        startCountdown(btn) {
            let n = 60;
            btn.disabled = true;
            btn.textContent = `${n}s`;
            timer = setInterval(() => {
                if (--n <= 0) {
                    clearInterval(timer);
                    timer = null;
                    btn.disabled = false;
                    btn.textContent = "发送验证码";
                } else {
                    btn.textContent = `${n}s`;
                }
            }, 1000);
        },
    };
}

function showBindAccountDialog(kind) {
    const isEmail = kind === "email";
    const { modal, close, startCountdown } = openProfileModal(`
        <div class="sv-profile-dialog" style="width:400px;">
            <button class="sv-profile-close">×</button>
            <div class="sv-profile-title">${isEmail ? "绑定邮箱" : "绑定手机号"}</div>
            <input type="text" id="sv-bind-account" placeholder="${isEmail ? "请输入邮箱" : "请输入手机号"}" ${isEmail ? "" : 'maxlength="11"'} style="width:100%;background:#1e3a4a;border:1px solid #334455;border-radius:8px;padding:12px;color:white;font-size:14px;box-sizing:border-box;margin-bottom:12px;">
            <div style="display:flex;gap:8px;margin-bottom:16px;">
                <input type="text" id="sv-bind-code" placeholder="验证码" style="flex:1;background:#1e3a4a;border:1px solid #334455;border-radius:8px;padding:12px;color:white;font-size:14px;box-sizing:border-box;">
                <button class="sv-profile-btn" id="sv-bind-send" style="white-space:nowrap;">发送验证码</button>
            </div>
            <div style="display:flex;gap:12px;justify-content:flex-end;">
                <button class="sv-profile-btn" id="sv-bind-cancel">取消</button>
                <button class="sv-profile-btn" id="sv-bind-submit" style="background:#2dd4bf;border-color:#2dd4bf;">确定绑定</button>
            </div>
        </div>
    `);
    modal.querySelector("#sv-bind-cancel").onclick = close;

    modal.querySelector("#sv-bind-send").onclick = async () => {
        const account = modal.querySelector("#sv-bind-account").value.trim();
        if (isEmail ? !isValidEmail(account) : !isValidMobile(account)) {
            alert(isEmail ? "请输入正确的邮箱" : "请输入正确的手机号");
            return;
        }
        try {
            const data = await postAuth(
                isEmail ? "/auth/send-email-code" : "/auth/send-code",
                isEmail ? { email: account } : { phone_number: account },
            );
            if (data.code === 200) {
                alert("验证码已发送");
                startCountdown(modal.querySelector("#sv-bind-send"));
            } else {
                alert(data.message || "发送失败");
            }
        } catch (e) {
            alert("网络错误，请稍后重试");
        }
    };

    modal.querySelector("#sv-bind-submit").onclick = async () => {
        const account = modal.querySelector("#sv-bind-account").value.trim();
        const code = modal.querySelector("#sv-bind-code").value.trim();
        if (isEmail ? !isValidEmail(account) : !isValidMobile(account)) {
            alert(isEmail ? "请输入正确的邮箱" : "请输入正确的手机号");
            return;
        }
        if (!code) { alert("请输入验证码"); return; }
        try {
            const data = await postAuth(
                isEmail ? "/user/bind-email" : "/user/bind-phone",
                isEmail ? { email: account, code } : { phone_number: account, code },
            );
            if (data.code === 200) {
                const user = JSON.parse(localStorage.getItem("sv_user") || "{}");
                if (isEmail) user.email = account;
                else user.phone_number = account;
                localStorage.setItem("sv_user", JSON.stringify(user));
                alert(isEmail ? "邮箱绑定成功" : "手机号绑定成功");
                close();
                hideProfileDialog();
                showProfileDialog();
            } else {
                alert(data.message || "绑定失败");
            }
        } catch (e) {
            alert("网络错误，请稍后重试");
        }
    };
}

function showSetPasswordDialog(phone) {
    const { modal, close, startCountdown } = openProfileModal(`
        <div class="sv-profile-dialog" style="width:400px;">
            <button class="sv-profile-close">×</button>
            <div class="sv-profile-title">设置密码</div>
            <input type="text" value="${escapeHtml(maskPhone(phone))}" readonly style="width:100%;background:#1e3a4a;border:1px solid #334455;border-radius:8px;padding:12px;color:#8899aa;font-size:14px;box-sizing:border-box;margin-bottom:12px;">
            <input type="password" id="sv-setpwd-new" placeholder="请输入新密码（至少6位）" style="width:100%;background:#1e3a4a;border:1px solid #334455;border-radius:8px;padding:12px;color:white;font-size:14px;box-sizing:border-box;margin-bottom:12px;">
            <input type="password" id="sv-setpwd-confirm" placeholder="请再次输入新密码" style="width:100%;background:#1e3a4a;border:1px solid #334455;border-radius:8px;padding:12px;color:white;font-size:14px;box-sizing:border-box;margin-bottom:12px;">
            <div style="display:flex;gap:8px;margin-bottom:8px;">
                <input type="text" id="sv-setpwd-code" placeholder="验证码" style="flex:1;background:#1e3a4a;border:1px solid #334455;border-radius:8px;padding:12px;color:white;font-size:14px;box-sizing:border-box;">
                <button class="sv-profile-btn" id="sv-setpwd-send" style="white-space:nowrap;">发送验证码</button>
            </div>
            <div id="sv-setpwd-hint" style="color:#ef4444;font-size:12px;min-height:18px;margin-bottom:12px;"></div>
            <div style="display:flex;gap:12px;justify-content:flex-end;">
                <button class="sv-profile-btn" id="sv-setpwd-cancel">取消</button>
                <button class="sv-profile-btn" id="sv-setpwd-submit" style="background:#2dd4bf;border-color:#2dd4bf;">确定设置</button>
            </div>
        </div>
    `);
    modal.querySelector("#sv-setpwd-cancel").onclick = close;
    const hintEl = modal.querySelector("#sv-setpwd-hint");
    const newEl = modal.querySelector("#sv-setpwd-new");
    const confirmEl = modal.querySelector("#sv-setpwd-confirm");
    const checkMatch = () => {
        hintEl.textContent = (confirmEl.value && newEl.value && newEl.value !== confirmEl.value)
            ? "两次输入的新密码不一致" : "";
    };
    newEl.oninput = checkMatch;
    confirmEl.oninput = checkMatch;

    modal.querySelector("#sv-setpwd-send").onclick = async () => {
        try {
            const data = await postAuth("/auth/send-code", { phone_number: phone });
            if (data.code === 200) {
                alert("验证码已发送");
                startCountdown(modal.querySelector("#sv-setpwd-send"));
            } else {
                alert(data.message || "发送失败");
            }
        } catch (e) {
            alert("网络错误，请稍后重试");
        }
    };

    modal.querySelector("#sv-setpwd-submit").onclick = async () => {
        const code = modal.querySelector("#sv-setpwd-code").value.trim();
        const newPwd = newEl.value;
        if (!code) { alert("请输入验证码"); return; }
        if (newPwd.length < 6) { alert("新密码至少6位"); return; }
        if (newPwd !== confirmEl.value) { alert("两次输入的新密码不一致"); return; }
        try {
            const data = await postAuth("/auth/reset-password", {
                phone_number: phone, code, new_password: newPwd,
            });
            if (data.code === 200) {
                alert("密码设置成功");
                close();
            } else {
                alert(data.message || "修改失败");
            }
        } catch (e) {
            alert("网络错误，请稍后重试");
        }
    };
}
