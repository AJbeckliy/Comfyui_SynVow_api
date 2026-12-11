/**
 * SynVow 邀请有礼
 */
import { $el, getToken, injectStyle, authedGet, postJson, fmtTime, paginationCss, escapeHtml } from "./dom.js";
import { showLoginDialog } from "./synvow_login.js";

let inviteDialog = null;
let tab = "invites";
let page = 1;
const pageSize = 10;

const APPLY_COLOR = { "申请中": "#f59e0b", "已提现": "#22c55e", "已转入": "#22c55e", "已驳回": "#ef4444" };

export function showInviteDialog() {
    if (inviteDialog) { inviteDialog.remove(); inviteDialog = null; }
    tab = "invites";
    page = 1;

    injectStyle("sv-invite-style", `
        .sv-invite-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.7); display:flex; justify-content:center; align-items:center; z-index:10001; }
        .sv-invite-dialog { background:linear-gradient(180deg,#1a2a3a,#0d1a24); border-radius:12px; padding:28px; width:920px; max-width:94vw; max-height:86vh; position:relative; display:flex; flex-direction:column; }
        .sv-invite-close { position:absolute; top:14px; right:14px; background:none; border:none; color:#667788; font-size:24px; cursor:pointer; }
        .sv-invite-title { color:#2dd4bf; font-size:18px; font-weight:700; margin-bottom:8px; }
        .sv-invite-rule { color:#8899aa; font-size:12px; margin-bottom:14px; }
        .sv-invite-head { display:flex; gap:16px; flex-wrap:wrap; margin-bottom:14px; }
        .sv-invite-share { flex:1; min-width:280px; display:flex; flex-direction:column; gap:8px; }
        .sv-invite-bar { display:flex; gap:8px; align-items:center; background:#102938; border:1px solid #334455; border-radius:8px; padding:8px 10px; color:#cde; font-size:13px; }
        .sv-invite-bar strong { color:#2dd4bf; word-break:break-all; }
        .sv-invite-side { min-width:220px; display:flex; flex-direction:column; gap:10px; }
        .sv-invite-earn { color:white; font-size:14px; }
        .sv-invite-earn strong { color:#2dd4bf; font-size:18px; }
        .sv-invite-actions { display:flex; gap:8px; flex-wrap:wrap; }
        .sv-invite-btn { background:#1e3a4a; border:1px solid #334455; border-radius:6px; padding:6px 10px; color:white; cursor:pointer; font-size:12px; }
        .sv-invite-btn:hover { border-color:#2dd4bf; }
        .sv-invite-btn:disabled { opacity:.45; cursor:not-allowed; }
        .sv-invite-tabs { display:flex; gap:12px; margin-bottom:10px; }
        .sv-invite-tab { background:none; border:none; color:#8899aa; cursor:pointer; font-size:14px; }
        .sv-invite-tab.active { color:#2dd4bf; font-weight:700; }
        .sv-invite-content { flex:1; overflow:auto; margin-bottom:12px; }
        .sv-invite-empty { text-align:center; color:#667788; padding:36px; }
        .sv-invite-table { width:100%; border-collapse:collapse; }
        .sv-invite-table th { background:#1e3a4a; color:#8899aa; font-size:12px; font-weight:normal; padding:10px 8px; text-align:left; }
        .sv-invite-table td { color:white; font-size:13px; padding:10px 8px; border-bottom:1px solid #334455; }
        .sv-invite-status { padding:3px 8px; border-radius:4px; font-size:12px; }
        .sv-invite-err { color:#ef4444; font-size:12px; min-height:18px; margin-bottom:6px; }
        .sv-invite-pop { position:fixed; inset:0; background:rgba(0,0,0,.55); display:flex; justify-content:center; align-items:center; z-index:10006; }
        .sv-invite-box { background:#132533; border-radius:12px; padding:20px; width:420px; max-width:92vw; max-height:80vh; overflow:auto; }
        .sv-invite-line { display:flex; align-items:center; gap:8px; margin-bottom:10px; color:#cde; }
        .sv-invite-line input { flex:1; background:#0d1a24; border:1px solid #334455; border-radius:6px; color:white; padding:8px 10px; }
        .sv-invite-line input[readonly] { color:#8899aa; }
        .sv-invite-primary { background:#2dd4bf; border:none; border-radius:6px; padding:8px 14px; color:#042; font-weight:700; cursor:pointer; }
        .sv-invite-primary:disabled { opacity:.45; cursor:not-allowed; }
        .sv-invite-foot { display:flex; justify-content:flex-end; gap:8px; align-items:center; margin-top:12px; flex-wrap:wrap; }
        .sv-invite-confirm { position:fixed; inset:0; background:rgba(0,0,0,.45); display:flex; justify-content:center; align-items:center; z-index:10007; }
        .sv-invite-confirm-box { background:#1a2a3a; border-radius:10px; padding:18px; width:360px; max-width:90vw; color:#cde; }
        .sv-invite-confirm-box .sv-invite-title { font-size:15px; margin-bottom:12px; }
        .sv-invite-confirm-rows { font-size:13px; line-height:1.8; margin-bottom:14px; }
        .sv-invite-confirm-rows span { color:#8899aa; margin-right:8px; }
    ` + paginationCss("sv-invite"));

    const rule = $el("div.sv-invite-rule", { textContent: "加载中..." });
    const share = $el("div.sv-invite-share");
    const earn = $el("div.sv-invite-earn", { innerHTML: "累计收益 <strong>0.00</strong>" });
    const content = $el("div.sv-invite-content", {}, [$el("div.sv-invite-empty", { textContent: "加载中..." })]);
    const errLine = $el("div.sv-invite-err");
    const prevBtn = $el("button.sv-invite-page-btn", { textContent: "上一页", onclick: () => loadTab(tab, page - 1) });
    const nextBtn = $el("button.sv-invite-page-btn", { textContent: "下一页", onclick: () => loadTab(tab, page + 1) });
    const pageInfo = $el("span.sv-invite-page-info");
    const tabs = {
        invites: $el("button.sv-invite-tab.active", { textContent: "邀请记录", onclick: () => selectTab("invites") }),
        earnings: $el("button.sv-invite-tab", { textContent: "收益记录", onclick: () => selectTab("earnings") }),
        applies: $el("button.sv-invite-tab", { textContent: "提/转记录", onclick: () => selectTab("applies") }),
    };
    let summary = null;

    inviteDialog = $el("div.sv-invite-overlay", {}, [
        $el("div.sv-invite-dialog", {}, [
            $el("button.sv-invite-close", { textContent: "×", onclick: hideInviteDialog }),
            $el("div.sv-invite-title", { textContent: "邀请码" }),
            rule,
            $el("div.sv-invite-head", {}, [
                share,
                $el("div.sv-invite-side", {}, [
                    earn,
                    $el("div.sv-invite-actions", {}, [
                        $el("button.sv-invite-btn", { textContent: "转为余额", onclick: () => openAmount("convert") }),
                        $el("button.sv-invite-btn", { textContent: "申请提现", onclick: () => openAmount("withdraw") }),
                        $el("button.sv-invite-btn", { textContent: "收款账户", onclick: openAccount }),
                    ]),
                ]),
            ]),
            $el("div.sv-invite-tabs", {}, [tabs.invites, tabs.earnings, tabs.applies]),
            content,
            errLine,
            $el("div.sv-invite-pagination", {}, [prevBtn, pageInfo, nextBtn]),
        ]),
    ]);
    document.body.appendChild(inviteDialog);
    reload().catch((e) => { errLine.textContent = e.message || "加载失败"; });

    async function reload() {
        const token = requireToken();
        const s = await authedGet("/user/referral/summary", token);
        if (s.code !== 200) throw new Error(s.message || "加载推广信息失败");
        summary = s.data || {};
        const rate = summary.rate ?? "";
        rule.textContent = `被邀请人充值，将获得 ${rate}% 收益，可提现/转为余额。`;
        earn.innerHTML = `累计收益 <strong>${Number(summary.available || 0).toFixed(2)}</strong>`;
        const link = summary.link || `https://synvow.com/?ref=${summary.referral_code || ""}`;
        share.replaceChildren(
            bar("推广码：", summary.referral_code || "-"),
            bar("邀请链接：", link),
        );
        await loadTab(tab, 1);
    }

    function bar(label, value) {
        return $el("div.sv-invite-bar", {}, [
            $el("span", {}, [document.createTextNode(label), $el("strong", { textContent: String(value) })]),
            $el("button.sv-invite-btn", { textContent: "复制", onclick: () => copy(value) }),
        ]);
    }

    function selectTab(name) {
        tab = name;
        Object.entries(tabs).forEach(([k, el]) => el.classList.toggle("active", k === name));
        loadTab(name, 1).catch((e) => { errLine.textContent = e.message || "加载失败"; });
    }

    async function loadTab(name = tab, next = page) {
        const token = requireToken();
        next = Math.max(1, next);
        const path = name === "invites" ? "invites" : name === "earnings" ? "earnings" : "applies";
        const res = await authedGet(`/user/referral/${path}?page=${next}&page_size=${pageSize}`, token);
        if (res.code !== 200) throw new Error(res.message || "加载失败");
        const data = res.data || {};
        const list = data.list || [];
        page = data.page || next;
        const total = data.total || 0;
        const totalPages = data.total_pages || Math.ceil(total / pageSize) || 1;
        pageInfo.textContent = `第 ${page} / ${totalPages} 页，共 ${total} 条`;
        prevBtn.disabled = page <= 1;
        nextBtn.disabled = page >= totalPages;
        if (!list.length) {
            content.innerHTML = '<div class="sv-invite-empty">暂无记录</div>';
            return;
        }
        if (name === "invites") {
            content.innerHTML = table(["邀请时间", "用户昵称", "用户 ID"], list.map((row) => [
                fmtTime(row.created_at), escapeHtml(row.nickname || "-"), row.user_id || "-",
            ]));
        } else if (name === "earnings") {
            content.innerHTML = table(["购买时间", "被邀请人 ID", "订单号", "收益金额", "锁定截止时间"], list.map((row) => [
                fmtTime(row.created_at), row.invitee_id || "-", escapeHtml(row.order_no || "-"), row.amount ?? "-", fmtTime(row.lock_until),
            ]));
        } else {
            content.innerHTML = table(["日期", "单号", "类型", "金额", "状态"], list.map((row) => {
                const color = APPLY_COLOR[row.status] || "#8899aa";
                const tip = row.status === "已驳回" && row.reject_reason
                    ? ` <button class="sv-invite-btn" title="${escapeHtml(row.reject_reason)}">!</button>` : "";
                return [
                    fmtTime(row.created_at), escapeHtml(row.apply_no || "-"), escapeHtml(row.kind || "-"), row.amount ?? "-",
                    `<span class="sv-invite-status" style="background:${color}20;color:${color}">${escapeHtml(row.status || "-")}</span>${tip}`,
                ];
            }));
        }
        errLine.textContent = "";
    }

    function table(heads, rows) {
        return `<table class="sv-invite-table"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
            <tbody>${rows.map((cols) => `<tr>${cols.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }

    function openAmount(kind) {
        if (!summary) return;
        if (kind === "withdraw" && !summary.account) {
            openAccount();
            return;
        }
        const available = Number(summary.available || 0);
        const minWithdraw = Number(summary.min_withdraw ?? 100);
        const amountInput = $el("input", { value: "" });
        const errEl = $el("span.sv-invite-err");
        const box = $el("div.sv-invite-pop", {}, [
            $el("div.sv-invite-box", {}, [
                $el("div.sv-invite-title", { textContent: kind === "withdraw" ? "申请提现" : "转为余额" }),
                $el("div.sv-invite-line", {}, [
                    document.createTextNode(kind === "withdraw" ? "可提现金额 " : "可转金额 "),
                    $el("strong", { textContent: available.toFixed(2), style: { color: "#2dd4bf" } }),
                    $el("button.sv-invite-btn", { textContent: "全部填入", onclick: () => { amountInput.value = available.toFixed(2); } }),
                ]),
                $el("label.sv-invite-line", {}, [document.createTextNode("金额"), amountInput]),
                $el("div.sv-invite-rule", {
                    textContent: kind === "withdraw"
                        ? `提现最低 ${minWithdraw} 元，提交后等待打款。`
                        : "该金额将进入赠送额度，不能再提现。",
                }),
                $el("div.sv-invite-foot", {}, [
                    errEl,
                    $el("button.sv-invite-btn", { textContent: "取消", onclick: () => box.remove() }),
                    $el("button.sv-invite-primary", {
                        textContent: "确定", disabled: available <= 0,
                        onclick: async () => {
                            const value = Number(amountInput.value);
                            if (!(value > 0) || value > available + 1e-9) { errEl.textContent = "金额无效"; return; }
                            if (kind === "withdraw" && value + 1e-9 < minWithdraw) { errEl.textContent = `最低 ${minWithdraw}`; return; }
                            const token = requireToken();
                            const path = kind === "withdraw" ? "/user/referral/withdraw" : "/user/referral/convert";
                            const res = await postJson(path, { amount: value }, token);
                            if (res.code !== 200) { errEl.textContent = res.message || "操作失败"; return; }
                            box.remove();
                            await reload();
                            if (kind === "convert") window.synvowRefreshAccount?.();
                        },
                    }),
                ]),
            ]),
        ]);
        inviteDialog.appendChild(box);
    }

    function openAccount() {
        if (!summary) return;
        const account = summary.account || null;
        let editing = !account;
        const form = { real_name: "", bank_card: "", bank_branch: "" };
        const fields = [
            ["real_name", "姓名"],
            ["bank_card", "银行卡号"],
            ["bank_branch", "收款银行"],
        ];
        const box = $el("div.sv-invite-pop");
        const errEl = $el("span.sv-invite-err");

        const render = () => {
            const bodyKids = fields.map(([key, label]) => {
                const value = editing ? form[key] : (account?.[key] || "");
                const input = $el("input", {
                    value,
                    readOnly: !editing,
                    oninput: editing ? (e) => { form[key] = e.target.value; } : undefined,
                });
                return $el("label.sv-invite-line", {}, [document.createTextNode(label), input]);
            });
            const footKids = [errEl, $el("button.sv-invite-btn", {
                textContent: editing && account ? "取消" : "关闭",
                onclick: () => {
                    if (editing && account) { editing = false; errEl.textContent = ""; render(); }
                    else box.remove();
                },
            })];
            if (editing) {
                footKids.push($el("button.sv-invite-primary", {
                    textContent: "保存",
                    onclick: () => {
                        if (!form.real_name.trim()) { errEl.textContent = "请填写姓名"; return; }
                        if (!form.bank_card.trim()) { errEl.textContent = "请填写银行卡号"; return; }
                        if (!form.bank_branch.trim()) { errEl.textContent = "请填写收款银行"; return; }
                        showConfirm(form, async () => {
                            const token = requireToken();
                            const res = await postJson("/user/referral/account", {
                                real_name: form.real_name.trim(),
                                bank_card: form.bank_card.trim(),
                                bank_branch: form.bank_branch.trim(),
                            }, token);
                            if (res.code !== 200) { errEl.textContent = res.message || "保存失败"; return; }
                            box.remove();
                            await reload();
                        });
                    },
                }));
            } else {
                footKids.push($el("button.sv-invite-primary", {
                    textContent: "编辑",
                    onclick: () => { editing = true; form.real_name = ""; form.bank_card = ""; form.bank_branch = ""; errEl.textContent = ""; render(); },
                }));
            }
            box.replaceChildren($el("div.sv-invite-box", {}, [
                $el("div.sv-invite-title", { textContent: "收款账户" }),
                ...bodyKids,
                $el("div.sv-invite-foot", {}, footKids),
            ]));
        };
        render();
        inviteDialog.appendChild(box);
    }

    function showConfirm(form, onOk) {
        const confirm = $el("div.sv-invite-confirm", {}, [
            $el("div.sv-invite-confirm-box", {}, [
                $el("div.sv-invite-title", { textContent: "确认保存收款账户" }),
                $el("div.sv-invite-confirm-rows", {
                    innerHTML: `<div><span>姓名</span>${escapeHtml(form.real_name.trim())}</div>
                        <div><span>银行卡号</span>${escapeHtml(form.bank_card.trim())}</div>
                        <div><span>收款银行</span>${escapeHtml(form.bank_branch.trim())}</div>`,
                }),
                $el("div.sv-invite-foot", {}, [
                    $el("button.sv-invite-btn", { textContent: "取消", onclick: () => confirm.remove() }),
                    $el("button.sv-invite-primary", {
                        textContent: "确定",
                        onclick: async () => { confirm.remove(); await onOk(); },
                    }),
                ]),
            ]),
        ]);
        inviteDialog.appendChild(confirm);
    }

    function requireToken() {
        const token = getToken();
        if (!token) { showLoginDialog(); throw new Error("请先登录"); }
        return token;
    }
}

async function copy(text) {
    try { await navigator.clipboard.writeText(String(text || "")); } catch {}
}

export function hideInviteDialog() {
    if (inviteDialog) inviteDialog.style.display = "none";
}
