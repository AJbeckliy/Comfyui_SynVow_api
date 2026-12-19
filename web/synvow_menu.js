/**
 * SynVow 菜单按钮扩展 - 独立悬浮框
 */
import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";
import { $el, getToken, authedGet } from "./dom.js";
import { showLoginDialog, clearAuthFile } from "./synvow_login.js";
import { showRechargeDialog } from "./synvow_recharge.js";
import { showRechargeRecordsDialog } from "./synvow_recharge_records.js";
import { showConsumptionRecordsDialog } from "./synvow_consumption_records.js";
import { showProfileDialog, teamHasApply } from "./synvow_profile.js";
import { showModelPriceDialog } from "./synvow_model_price.js";
import { showInviteDialog } from "./synvow_invite.js";
import { checkAnnouncementUnread, showAnnouncementDialog } from "./synvow_announcement.js";

function loadPos() {
    try { return JSON.parse(localStorage.getItem("sv_float_pos") || "null"); } catch { return null; }
}
function savePos(x, y) {
    localStorage.setItem("sv_float_pos", JSON.stringify({ x, y }));
}

const LOW_BALANCE = 3;

function setBalanceDefault() {
    const el = document.getElementById("sv-main-balance");
    if (el) el.textContent = "0.00";
    applyLowBalance(false);
    setTeamDot(false);
}

function ownerPays(data) {
    const mine = data?.mine;
    return mine?.status === 2 && mine?.billing_mode === 2;
}

function setTeamDot(on) {
    document.querySelectorAll(".sv-team-dot").forEach((dot) => { dot.hidden = !on; });
}

function applyLowBalance(low) {
    const btn = document.getElementById("sv-main-btn");
    const warn = document.getElementById("sv-balance-warn");
    if (btn) {
        btn.classList.toggle("sv-balance-low", low);
        btn.title = low ? `余额低于 ${LOW_BALANCE} 星币，请及时充值` : "";
    }
    if (warn) warn.hidden = !low;
}

app.registerExtension({
    name: "SynVow.MenuButton",

    async setup() {
        if (document.getElementById("synvow-float")) return;

        const style = document.createElement("style");
        style.textContent = `
            #synvow-float {
                position: fixed; z-index: 99999;
                display: flex; align-items: center;
                background: #2a2a2a; border-radius: 10px;
                box-shadow: 0 6px 20px rgba(0,0,0,0.55);
                padding: 6px 10px; gap: 8px;
                user-select: none;
            }
            .sv-drag-handle {
                display: grid; grid-template-columns: repeat(3, 3px); gap: 2.5px;
                padding: 3px 5px; cursor: grab; opacity: 0.3; flex-shrink: 0;
                transition: opacity 0.2s;
            }
            .sv-drag-handle:active { cursor: grabbing; }
            .sv-drag-handle:hover { opacity: 0.6; }
            .sv-drag-handle span { width:2.5px; height:2.5px; border-radius:50%; background:#fff; display:block; }
            .sv-main-btn {
                background: #4a9eff; color: white; border: none;
                padding: 7px 10px; font-size: 12px; font-weight: bold; cursor: pointer;
                display: flex; align-items: center; gap: 5px; min-width: 72px;
                border-radius: 6px; position: relative; overflow: hidden;
            }
            .sv-main-btn::after {
                content:''; position:absolute; top:-100%; left:-100%; width:200%; height:200%;
                background:linear-gradient(135deg,transparent 40%,rgba(255,255,255,0.4) 50%,transparent 60%);
                animation: sv-shine 5s infinite;
            }
            @keyframes sv-shine { 0%{top:-100%;left:-100%} 50%,100%{top:100%;left:100%} }
            .sv-main-btn:hover { filter: brightness(1.15); }
            .sv-main-label { font-size: 12px; }
            .sv-main-balance { font-size: 14px; min-width: 32px; text-align:left; display:inline-block; }
            .sv-balance-warn {
                position: absolute; top: -5px; right: -6px; z-index: 2;
                width: 12px; height: 12px; border-radius: 50%;
                background: #f5222d; color: #fff; font-size: 10px; font-weight: 700;
                line-height: 12px; text-align: center; pointer-events: none;
            }
            .sv-balance-low .sv-main-balance { animation: sv-balance-blink 2s ease-in-out infinite; }
            @keyframes sv-balance-blink { 50% { opacity: 0.25; } }
            /* 登录状态按钮 */
            .sv-user-btn {
                background: #3a3a3a; color: white; border: none;
                padding: 7px 13px; font-size: 13px; cursor: pointer;
                border-radius: 6px; display: flex; align-items: center; gap: 6px;
                position: relative;
            }
            .sv-user-btn:hover { background: #484848; }
            .sv-user-icon { font-size: 14px; line-height: 1; }
            .sv-team-dot {
                position: absolute; top: 2px; right: 2px; width: 7px; height: 7px;
                border-radius: 50%; background: #ef4444; box-shadow: 0 0 0 1.5px #2a2a2a;
            }
            .sv-dropdown-item .sv-team-dot { position: static; margin-left: 6px; box-shadow: none; }
            .sv-announcement-btn {
                background: #3a3a3a; color: #ddd; border: none;
                padding: 7px 11px; font-size: 13px; cursor: pointer;
                border-radius: 6px; position: relative;
            }
            .sv-announcement-btn:hover { background: #484848; color: white; }
            .sv-announcement-dot {
                position: absolute; top: 2px; right: 2px; width: 7px; height: 7px;
                border-radius: 50%; background: #ef4444; box-shadow: 0 0 0 1.5px #2a2a2a;
            }
            /* 下拉通用 */
            .sv-dropdown {
                position: absolute; top: calc(100% + 6px);
                background: #333; border-radius: 6px; min-width: 140px;
                box-shadow: 0 4px 16px rgba(0,0,0,0.45); z-index: 100000; display: none;
            }
            .sv-dropdown.show { display: block; }
            .sv-dropdown-item {
                padding: 9px 14px; cursor: pointer; color: white; font-size: 13px;
                display: flex; align-items: center; gap: 8px;
            }
            #sv-user-menu .sv-dropdown-item:last-child { color: #ff6b6b; }
            .sv-dropdown-item:hover { background: #444; }
            .sv-dropdown-item:first-child { border-radius: 6px 6px 0 0; }
            .sv-dropdown-item:last-child  { border-radius: 0 0 6px 6px; }
            .sv-divider { height:1px; background:#444; margin:2px 0; }
        `;
        document.head.appendChild(style);

        const svIcon = `<img src="/extensions/Comfyui_SynVow_api/xb_icon.svg" style="width:18px;height:18px;pointer-events:none">`;

        const dragHandle = $el("div.sv-drag-handle", {}, Array.from({ length: 9 }, () => $el("span")));

        const mainBtn = $el("button.sv-main-btn", { id: "sv-main-btn" });
        mainBtn.innerHTML = svIcon;
        mainBtn.appendChild($el("span.sv-main-balance", { id: "sv-main-balance", textContent: "0.00" }));
        const balanceWarn = $el("span.sv-balance-warn", { id: "sv-balance-warn", textContent: "!" });
        balanceWarn.hidden = true;

        const mainMenu = $el("div.sv-dropdown", { id: "sv-main-menu" });
        mainMenu.style.left = "0";
        const mainBtnWrap = $el("div", { style: "position:relative" }, [mainBtn, balanceWarn, mainMenu]);

        const userIcon = $el("span.sv-user-icon", { innerHTML: `<svg viewBox="0 0 24 24" width="16" height="16" style="vertical-align:middle"><circle cx="12" cy="8" r="4" fill="#4a9eff"/><path d="M4 20c0-4 4-7 8-7s8 3 8 7" fill="#2dd4bf"/></svg>` });
        const userLabel = document.createTextNode(
            (() => {
                if (!getToken()) return "未登录";
                try { return JSON.parse(localStorage.getItem("sv_user") || "null")?.nickname || "已登录"; } catch { return "已登录"; }
            })()
        );
        const userBtn = $el("button.sv-user-btn", { id: "sv-user-btn" }, [
            userIcon,
            $el("span.sv-team-dot", { hidden: true }),
        ]);
        userBtn.appendChild(userLabel);

        const accountAction = (open) => () => {
            hideMenus();
            if (getToken()) open();
            else showLoginDialog();
        };

        function menuItem(label, path, onclick, ...extras) {
            const item = $el("div.sv-dropdown-item", { onclick, innerHTML:
                `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
            });
            item.append(label, ...extras);
            return item;
        }

        const rechargeItem = () => menuItem("充值星币", "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v10M7 12h10", accountAction(showRechargeDialog));
        const consumptionItem = () => menuItem("消费记录", "M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21zM9 8h6M9 13h5", accountAction(showConsumptionRecordsDialog));

        mainMenu.append(
            rechargeItem(),
            menuItem("刷新余额", "M21 3v6h-6M3 21v-6h6M3 10a9 9 0 0 1 15-5l3 4M21 14a9 9 0 0 1-15 5l-3-4", () => {
                hideMenus();
                window.synvowRefreshAccount?.();
            }),
            consumptionItem()
        );

        const userMenu = $el("div.sv-dropdown", { id: "sv-user-menu" }, [
            menuItem("个人中心", "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2",
                accountAction(showProfileDialog), $el("span.sv-team-dot", { hidden: true })),
            rechargeItem(),
            menuItem("充值记录", "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2", accountAction(showRechargeRecordsDialog)),
            consumptionItem(),
            menuItem("邀请有礼", "M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C1 8 6-4 12 8C23 8 18-4 12 8", accountAction(showInviteDialog)),
            menuItem("模型价格", "M3 3h9l10 10-9 9L3 12zM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0", accountAction(showModelPriceDialog)),
            $el("div.sv-divider"),
            menuItem("退出登录", "M10 3H4v18h6M10 12h12M17 7l5 5-5 5", () => {
                hideMenus();
                if (confirm("确定要退出登录吗？")) {
                    localStorage.removeItem("sv_token");
                    localStorage.removeItem("sv_refresh_token");
                    localStorage.removeItem("sv_user");
                    userLabel.nodeValue = "未登录";
                    userIcon.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" style="vertical-align:middle"><circle cx="12" cy="8" r="4" fill="#666"/><path d="M4 20c0-4 4-7 8-7s8 3 8 7" fill="#888"/></svg>`;
                    setBalanceDefault();
                    clearAuthFile();
                }
            })
        ]);
        userMenu.style.right = "0";
        userMenu.style.overflowY = "auto";

        const userBtnWrap = $el("div", { style: "position:relative" }, [userBtn, userMenu]);
        const announcementBtn = $el("button.sv-announcement-btn", {
            id: "sv-announcement-btn",
            textContent: "公告",
            onclick: () => {
                hideMenus();
                showAnnouncementDialog(announcementBtn);
            },
        });

        const float = $el("div", { id: "synvow-float" }, [
            dragHandle, mainBtnWrap, userBtnWrap, announcementBtn
        ]);
        document.body.appendChild(float);

        const pos = loadPos();
        if (pos) {
            float.style.left = pos.x + "px";
            float.style.top  = pos.y + "px";
        } else {
            requestAnimationFrame(() => {
                float.style.left = (window.innerWidth - float.offsetWidth - 16) + "px";
                float.style.top  = "16px";
            });
        }

        let dragging = false, ox = 0, oy = 0, moved = false;
        dragHandle.addEventListener("mousedown", (e) => {
            dragging = true; moved = false;
            ox = e.clientX - float.getBoundingClientRect().left;
            oy = e.clientY - float.getBoundingClientRect().top;
            e.preventDefault();
        });
        document.addEventListener("mousemove", (e) => {
            if (!dragging) return;
            moved = true;
            let nx = Math.max(0, Math.min(e.clientX - ox, window.innerWidth  - float.offsetWidth));
            let ny = Math.max(0, Math.min(e.clientY - oy, window.innerHeight - float.offsetHeight));
            float.style.left = nx + "px";
            float.style.top  = ny + "px";
        });
        document.addEventListener("mouseup", () => {
            if (dragging) { dragging = false; if (moved) savePos(parseInt(float.style.left), parseInt(float.style.top)); }
        });

        function hideMenus() {
            mainMenu.classList.remove("show");
            userMenu.classList.remove("show");
        }

        mainBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            mainMenu.classList.toggle("show");
            userMenu.classList.remove("show");
        });

        userBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (getToken()) {
                if (userMenu.classList.toggle("show")) {
                    const rect = userBtnWrap.getBoundingClientRect();
                    const below = window.innerHeight - rect.bottom;
                    const above = below < userMenu.scrollHeight + 6 && rect.top > below;
                    userMenu.style.top = above ? "auto" : "calc(100% + 6px)";
                    userMenu.style.bottom = above ? "calc(100% + 6px)" : "auto";
                    userMenu.style.maxHeight = ((above ? rect.top : below) - 10) + "px";
                }
                mainMenu.classList.remove("show");
            } else {
                hideMenus();
                showLoginDialog();
            }
        });

        document.addEventListener("click", hideMenus);

        let refreshing = null;
        const refreshBalance = async (allowRefresh = true) => {
            const token = getToken();
            const mainBalanceEl = document.getElementById("sv-main-balance");
            if (!token) {
                setBalanceDefault();
                return;
            }
            try {
                const [res, team] = await Promise.all([
                    fetch("/sv_api/account/balance", { headers: { "Authorization": "Bearer " + token } }).then((r) => r.json()),
                    authedGet("/account/team", token).catch(() => null),
                ]);
                if (token !== getToken()) return;
                if (team?.code === 200) setTeamDot(teamHasApply(team.data));
                if (res.code === 200) {
                    const balance = parseFloat(res.data?.balance ?? res.data?.account?.balance ?? 0);
                    if (mainBalanceEl) mainBalanceEl.textContent = " " + balance.toFixed(2);
                    applyLowBalance(!(team?.code === 200 && ownerPays(team.data)) && Number.isFinite(balance) && balance < LOW_BALANCE);
                } else if (res.code === 401) {
                    const refreshToken = localStorage.getItem("sv_refresh_token");
                    if (allowRefresh && refreshToken) {
                        refreshing ??= fetch("/sv_api/auth/refresh", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ refresh_token: refreshToken }),
                        }).then(r => r.json()).finally(() => { refreshing = null; });
                        const result = await refreshing;
                        if (token !== getToken()) return;
                        if (result.code === 200 && result.data?.access_token) {
                            localStorage.setItem("sv_token", result.data.access_token);
                            if (result.data.refresh_token) localStorage.setItem("sv_refresh_token", result.data.refresh_token);
                            localStorage.setItem("sv_expires_at", String(result.data.local_expires_at));
                            await refreshUserInfo();
                            return refreshBalance(false);
                        }
                        if (![401, 403].includes(result.code)) return;
                    }
                    localStorage.removeItem("sv_token");
                    localStorage.removeItem("sv_refresh_token");
                    localStorage.removeItem("sv_user");
                    clearAuthFile();
                    userLabel.nodeValue = "未登录";
                    setBalanceDefault();
                }
            } catch(e) {
                console.error("[SynVow] 余额请求失败:", e);
            }
        };

        const refreshUserInfo = async () => {
            const token = getToken();
            if (!token) {
                userLabel.nodeValue = "未登录";
                return;
            }
            try {
                const res = await fetch("/sv_api/user/info", { headers: { "Authorization": "Bearer " + token } });
                const data = await res.json();
                if (token !== getToken()) return;
                if (data.code === 200 && data.data) {
                    localStorage.setItem("sv_user", JSON.stringify(data.data));
                    userLabel.nodeValue = data.data?.nickname || data.data?.username || data.data?.phone_number || "已登录";
                }
            } catch(e) {
                console.error("[SynVow] 用户信息请求失败:", e);
            }
        };

        const resetAccountUI = () => {
            userLabel.nodeValue = "未登录";
            setBalanceDefault();
        };

        window.synvowRefreshAccount = async () => {
            if (!getToken()) {
                resetAccountUI();
                return;
            }
            await refreshUserInfo();
            await refreshBalance();
        };

        window.addEventListener("sv-team-apply", (event) => setTeamDot(Boolean(event.detail)));
        api.addEventListener("synvow_refresh_balance", () => {
            window.synvowRefreshAccount?.();
        });

        if (getToken()) {
            setTimeout(() => window.synvowRefreshAccount?.(), 0);
        }
        checkAnnouncementUnread(announcementBtn);
    }
});
