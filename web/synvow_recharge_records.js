/**
 * SynVow 充值记录 + 开票
 */
import { $el, getToken, injectStyle, authedGet, postJson, putJson, fmtTime, paginationCss, escapeHtml } from "./dom.js";
import { showLoginDialog } from "./synvow_login.js";

let recordsDialog = null;
let currentPage = 1;
let view = "list";

const STATUS_MAP = {
    1: { text: "待支付", color: "#f59e0b" },
    2: { text: "已支付", color: "#22c55e" },
    3: { text: "已过期", color: "#6b7280" },
    4: { text: "已取消", color: "#ef4444" },
};
const PAYMENT_MAP = {
    wechat: "微信", wxpay: "微信支付", alipay: "支付宝", phppay: "PHP支付",
    "z-alipay": "支付宝", "z-wechat": "微信", "收益转入": "收益转入",
};
const INVOICE_COLOR = { "申请中": "#f59e0b", "已开票": "#22c55e", "已驳回": "#ef4444", "已取消": "#6b7280" };

function invoiceTag(text) {
    if (!text || text === "-") return "-";
    const color = INVOICE_COLOR[text] || "#8899aa";
    return `<span class="sv-records-status" style="background:${color}20;color:${color}">${escapeHtml(text)}</span>`;
}

function rejectTip(reason) {
    return reason
        ? `<button class="sv-inv-reject" title="${escapeHtml(reason)}">!</button>`
        : "";
}

export function showRechargeRecordsDialog() {
    if (recordsDialog) { recordsDialog.remove(); recordsDialog = null; }
    currentPage = 1;
    view = "list";

    injectStyle("sv-records-style", `
        .sv-records-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.7); display:flex; justify-content:center; align-items:center; z-index:10001; }
        .sv-records-dialog { background:linear-gradient(180deg,#1a2a3a,#0d1a24); border-radius:12px; padding:30px; width:980px; max-width:94vw; max-height:80vh; position:relative; display:flex; flex-direction:column; }
        .sv-records-title { color:#2dd4bf; font-size:18px; font-weight:bold; margin-bottom:16px; display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
        .sv-records-tab { background:none; border:none; color:#8899aa; font-size:15px; cursor:pointer; padding:0; }
        .sv-records-tab.active { color:#2dd4bf; }
        .sv-records-actions { margin-left:auto; display:flex; gap:8px; }
        .sv-records-action { background:#1e3a4a; border:1px solid #334455; border-radius:4px; padding:4px 10px; color:white; font-size:12px; cursor:pointer; }
        .sv-records-action:hover { border-color:#2dd4bf; }
        .sv-records-close { position:absolute; top:16px; right:16px; background:none; border:none; color:#667788; font-size:24px; cursor:pointer; }
        .sv-records-table { width:100%; border-collapse:collapse; }
        .sv-records-table th { background:#1e3a4a; color:#8899aa; font-size:12px; font-weight:normal; padding:12px 8px; text-align:left; white-space:nowrap; }
        .sv-records-table td { color:white; font-size:13px; padding:12px 8px; border-bottom:1px solid #334455; white-space:nowrap; }
        .sv-records-table tr:hover td { background:#1e3a4a; }
        .sv-records-status { padding:4px 8px; border-radius:4px; font-size:12px; }
        .sv-records-empty,.sv-records-loading { text-align:center; color:#667788; padding:40px; }
        .sv-records-content { flex:1; overflow-y:auto; margin-bottom:16px; }
        .sv-inv-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.55); display:flex; justify-content:center; align-items:center; z-index:10005; }
        .sv-inv-box { background:#132533; border-radius:12px; padding:20px; width:520px; max-width:92vw; max-height:80vh; display:flex; flex-direction:column; overflow:hidden; }
        .sv-inv-title { color:#2dd4bf; font-size:16px; font-weight:700; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-shrink:0; }
        .sv-inv-body { flex:1; min-height:0; overflow-y:auto; }
        .sv-inv-body .sv-records-table thead th { position:sticky; top:0; z-index:1; }
        .sv-inv-line { display:flex; align-items:center; gap:8px; margin-bottom:10px; color:#cde; }
        .sv-inv-line input { flex:1; background:#0d1a24; border:1px solid #334455; border-radius:6px; color:white; padding:8px 10px; }
        .sv-inv-line input[readonly] { color:#8899aa; }
        .sv-inv-foot { display:flex; justify-content:flex-end; gap:8px; align-items:center; margin-top:12px; flex-wrap:wrap; flex-shrink:0; }
        .sv-inv-note { color:#8899aa; font-size:12px; width:100%; }
        .sv-inv-sum { font-size:13px; }
        .sv-inv-sum.enough { color:#22c55e; }
        .sv-inv-sum.low { color:#f59e0b; }
        .sv-inv-err { color:#ef4444; font-size:12px; margin-right:auto; }
        .sv-inv-primary { background:#2dd4bf; border:none; border-radius:6px; padding:8px 14px; color:#042; font-weight:700; cursor:pointer; }
        .sv-inv-primary:disabled { opacity:.45; cursor:not-allowed; }
        .sv-inv-btn { background:#1e3a4a; border:1px solid #334455; border-radius:6px; padding:6px 12px; color:white; cursor:pointer; }
        .sv-inv-reject { margin-left:6px; color:#ef4444; cursor:pointer; border:none; background:none; }
    ` + paginationCss("sv-records"));

    const contentDiv = $el("div.sv-records-content", {}, [$el("div.sv-records-loading", { textContent: "加载中..." })]);
    const prevBtn = $el("button.sv-records-page-btn", { textContent: "上一页", onclick: () => loadPage(currentPage - 1) });
    const nextBtn = $el("button.sv-records-page-btn", { textContent: "下一页", onclick: () => loadPage(currentPage + 1) });
    const pageInfo = $el("span.sv-records-page-info", { textContent: "第 1 页" });
    const tabList = $el("button.sv-records-tab.active", { textContent: "充值明细", onclick: () => switchView("list") });
    const tabHistory = $el("button.sv-records-tab", { textContent: "开票记录", onclick: () => switchView("history") });

    recordsDialog = $el("div.sv-records-overlay", {}, [
        $el("div.sv-records-dialog", {}, [
            $el("button.sv-records-close", { textContent: "×", onclick: hideRecordsDialog }),
            $el("div.sv-records-title", {}, [
                tabList, tabHistory,
                $el("div.sv-records-actions", {}, [
                    $el("button.sv-records-action", { textContent: "申请发票", onclick: openApply }),
                    $el("button.sv-records-action", { textContent: "发票信息", onclick: openProfile }),
                ]),
            ]),
            contentDiv,
            $el("div.sv-records-pagination", {}, [prevBtn, pageInfo, nextBtn]),
        ]),
    ]);
    document.body.appendChild(recordsDialog);
    loadPage(1);

    function switchView(next) {
        view = next;
        tabList.classList.toggle("active", view === "list");
        tabHistory.classList.toggle("active", view === "history");
        currentPage = 1;
        loadPage(1);
    }

    async function loadPage(page) {
        page = Math.max(1, parseInt(page) || 1);
        const token = getToken();
        if (!token) { showLoginDialog(); return; }
        contentDiv.innerHTML = '<div class="sv-records-loading">加载中...</div>';
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        try {
            if (view === "history") await loadInvoices(token, page);
            else await loadRecharges(token, page);
        } catch {
            contentDiv.innerHTML = '<div class="sv-records-empty">网络错误，请稍后重试</div>';
        }
    }

    function setPager(page, total, totalPages) {
        currentPage = page;
        pageInfo.textContent = `第 ${currentPage} / ${totalPages} 页，共 ${total} 条`;
        prevBtn.disabled = currentPage <= 1;
        nextBtn.disabled = currentPage >= totalPages;
    }

    async function loadRecharges(token, page) {
        const data = await authedGet(`/account/recharge-records?page=${page}&per_page=10`, token);
        if (data.code !== 200 || !data.data) {
            contentDiv.innerHTML = `<div class="sv-records-empty">${data.message || "获取记录失败"}</div>`;
            return;
        }
        const items = data.data.list || data.data.items || [];
        const total = data.data.total || 0;
        const totalPages = data.data.total_pages || Math.ceil(total / 10) || 1;
        if (!items.length) contentDiv.innerHTML = '<div class="sv-records-empty">暂无充值记录</div>';
        else {
            contentDiv.innerHTML = `<table class="sv-records-table"><thead><tr>
                <th>时间</th><th>金额</th><th>赠送</th><th>支付方式</th><th>状态</th><th>订单号</th><th>开票时间</th><th>开票状态</th>
            </tr></thead><tbody>${items.map((item) => {
                const status = STATUS_MAP[item.status] || { text: "未知", color: "#6b7280" };
                const gift = parseFloat(item.gift || 0);
                const inv = item.invoice_status || "-";
                const reject = inv === "已驳回" ? rejectTip(item.reject_reason) : "";
                return `<tr>
                    <td>${fmtTime(item.created_at)}</td>
                    <td>¥${parseFloat(item.amount).toFixed(2)}</td>
                    <td>${gift > 0 ? `¥${gift.toFixed(2)}` : "-"}</td>
                    <td>${PAYMENT_MAP[item.payment_type] || item.payment_type || "-"}</td>
                    <td><span class="sv-records-status" style="background:${status.color}20;color:${status.color}">${status.text}</span></td>
                    <td>${item.order_no || "-"}</td>
                    <td>${item.invoiced_at || "-"}</td>
                    <td>${invoiceTag(inv)}${reject}</td>
                </tr>`;
            }).join("")}</tbody></table>`;
        }
        setPager(data.data.current_page || page, total, totalPages);
    }

    async function loadInvoices(token, page) {
        const data = await authedGet(`/account/invoices?page=${page}&page_size=10`, token);
        if (data.code !== 200 || !data.data) {
            contentDiv.innerHTML = `<div class="sv-records-empty">${data.message || "获取开票记录失败"}</div>`;
            return;
        }
        const items = data.data.list || [];
        const total = data.data.total || 0;
        const totalPages = data.data.total_pages || Math.ceil(total / 10) || 1;
        if (!items.length) contentDiv.innerHTML = '<div class="sv-records-empty">暂无开票记录</div>';
        else {
            contentDiv.innerHTML = `<table class="sv-records-table"><thead><tr>
                <th>时间</th><th>金额</th><th>开票状态</th><th>开票时间</th><th>操作</th>
            </tr></thead><tbody>${items.map((row) => {
                const statusText = row.status_text || "-";
                const reject = statusText === "已驳回" ? rejectTip(row.reject_reason) : "";
                const cancel = Number(row.status) === 1
                    ? `<button class="sv-records-action" data-cancel="${row.id}">取消</button>` : "-";
                return `<tr>
                    <td>${fmtTime(row.created_at)}</td>
                    <td>¥${parseFloat(row.amount || 0).toFixed(2)}</td>
                    <td>${invoiceTag(statusText)}${reject}</td>
                    <td>${row.invoiced_on || "-"}</td>
                    <td>${cancel}</td>
                </tr>`;
            }).join("")}</tbody></table>`;
            contentDiv.querySelectorAll("[data-cancel]").forEach((btn) => {
                btn.onclick = async () => {
                    const res = await postJson(`/account/invoices/${btn.dataset.cancel}/cancel`, {}, token);
                    if (res.code !== 200) { alert(res.message || "取消失败"); return; }
                    loadPage(currentPage);
                };
            });
        }
        setPager(data.data.page || page, total, totalPages);
    }

    async function openProfile() {
        const token = getToken();
        if (!token) { showLoginDialog(); return; }
        const res = await authedGet("/account/invoice-profile", token);
        const data = res?.data || {};
        let editing = !(data.company_name && data.tax_no && data.email);
        const box = popup("发票信息管理");
        const body = box.querySelector(".sv-inv-body");
        const foot = box.querySelector(".sv-inv-foot");
        const fields = [
            ["company_name", "公司名称", data.company_name || ""],
            ["tax_no", "纳税识别号", data.tax_no || ""],
            ["email", "邮箱", data.email || ""],
        ];
        const inputs = {};
        const render = () => {
            body.innerHTML = "";
            for (const [key, label, val] of fields) {
                const input = $el("input", { value: inputs[key]?.value ?? val, readOnly: !editing });
                inputs[key] = input;
                body.appendChild($el("label.sv-inv-line", {}, [document.createTextNode(label), input]));
            }
            foot.innerHTML = "";
            const err = $el("span.sv-inv-err");
            foot.appendChild(err);
            if (editing) {
                foot.appendChild($el("button.sv-inv-btn", { textContent: "取消", onclick: () => box.remove() }));
                foot.appendChild($el("button.sv-inv-primary", {
                    textContent: "保存",
                    onclick: async () => {
                        const company_name = inputs.company_name.value.trim();
                        const tax_no = inputs.tax_no.value.trim();
                        const email = inputs.email.value.trim();
                        if (!company_name || !tax_no || !email) { err.textContent = "请填写完整"; return; }
                        if (!confirm(`确认保存？\n公司：${company_name}\n税号：${tax_no}\n邮箱：${email}`)) return;
                        const save = await putJson("/account/invoice-profile", { company_name, tax_no, email }, token);
                        if (save.code !== 200) { err.textContent = save.message || "保存失败"; return; }
                        box.remove();
                    },
                }));
            } else {
                foot.appendChild($el("button.sv-inv-primary", {
                    textContent: "编辑",
                    onclick: () => { editing = true; render(); },
                }));
            }
        };
        render();
    }

    async function openApply() {
        const token = getToken();
        if (!token) { showLoginDialog(); return; }
        const res = await authedGet("/account/invoice-eligible", token);
        if (res.code !== 200) { alert(res.message || "加载可开票订单失败"); return; }
        const eligible = Array.isArray(res.data?.list) ? res.data.list : [];
        const minAmount = Number(res.data?.min_amount) > 0 ? Number(res.data.min_amount) : 100;
        const box = popup("申请发票");
        const body = box.querySelector(".sv-inv-body");
        const foot = box.querySelector(".sv-inv-foot");
        if (!Array.isArray(eligible) || !eligible.length) {
            body.innerHTML = '<div class="sv-records-empty">暂无可开票充值</div>';
            return;
        }
        const selected = new Set();
        const sumEl = $el("span.sv-inv-sum.low");
        const err = $el("span.sv-inv-err");
        const note = $el("div.sv-inv-note", { textContent: `实付合计需达到 ¥${minAmount.toFixed(2)} 才能提交` });
        const submit = $el("button.sv-inv-primary", {
            textContent: "提交申请", disabled: true,
            onclick: async () => {
                const save = await postJson("/account/invoices", { recharge_ids: [...selected] }, token);
                if (save.code !== 200) { err.textContent = save.message || "提交失败"; return; }
                box.remove();
                if (view === "history") loadPage(1);
                else switchView("history");
            },
        });
        const updateSum = () => {
            let sum = 0;
            for (const row of eligible) if (selected.has(row.id)) sum += parseFloat(row.amount || 0);
            sumEl.textContent = `已选 ¥${sum.toFixed(2)}`;
            sumEl.className = `sv-inv-sum ${sum >= minAmount ? "enough" : "low"}`;
            submit.disabled = sum < minAmount;
        };
        const table = document.createElement("table");
        table.className = "sv-records-table";
        table.innerHTML = `<thead><tr><th><input type="checkbox" id="sv-inv-all"></th><th>时间</th><th>金额</th><th>订单号</th></tr></thead><tbody></tbody>`;
        const tbody = table.querySelector("tbody");
        const rowChecks = [];
        for (const row of eligible) {
            const tr = document.createElement("tr");
            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.onchange = () => { if (cb.checked) selected.add(row.id); else selected.delete(row.id); updateSum(); };
            rowChecks.push(cb);
            tr.appendChild(document.createElement("td")).appendChild(cb);
            tr.appendChild(Object.assign(document.createElement("td"), { textContent: fmtTime(row.created_at) }));
            tr.appendChild(Object.assign(document.createElement("td"), { textContent: `¥${parseFloat(row.amount || 0).toFixed(2)}` }));
            tr.appendChild(Object.assign(document.createElement("td"), { textContent: row.order_no || "-" }));
            tbody.appendChild(tr);
        }
        body.appendChild(table);
        foot.append(err, sumEl, note, submit);
        table.querySelector("#sv-inv-all").onchange = (e) => {
            selected.clear();
            rowChecks.forEach((cb, i) => {
                cb.checked = e.target.checked;
                if (cb.checked) selected.add(eligible[i].id);
            });
            updateSum();
        };
        updateSum();
    }

    function popup(title) {
        const overlay = $el("div.sv-inv-overlay", {}, [
            $el("div.sv-inv-box", {}, [
                $el("div.sv-inv-title", {}, [
                    document.createTextNode(title),
                    $el("button.sv-records-close", { textContent: "×", style: { position: "static", fontSize: "20px" }, onclick: () => overlay.remove() }),
                ]),
                $el("div.sv-inv-body"),
                $el("div.sv-inv-foot"),
            ]),
        ]);
        recordsDialog.appendChild(overlay);
        return overlay.querySelector(".sv-inv-box");
    }
}

export function hideRecordsDialog() {
    if (recordsDialog) recordsDialog.style.display = "none";
}
